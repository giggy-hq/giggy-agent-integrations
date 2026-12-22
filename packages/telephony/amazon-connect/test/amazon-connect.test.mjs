import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildConnectContactFlow,
  handleConnectLambdaEvent,
  createConnectGiggyBridge
} from '../src/index.mjs';

test('buildConnectContactFlow produces valid Amazon Connect flow JSON', () => {
  const flow = buildConnectContactFlow({
    name: 'Giggy Support Flow',
    lambdaArn: 'arn:aws:lambda:us-east-1:123456789012:function:giggy-bridge',
    fallbackQueueArn: 'arn:aws:connect:us-east-1:123456789012:instance/abc/queue/def'
  });
  assert.equal(flow.Version, '2019-10-30');
  assert.equal(flow.StartAction, 'start-media-streaming');
  assert.ok(flow.Actions.some((a) => a.Type === 'InvokeLambdaFunction'));
  assert.ok(flow.Actions.some((a) => a.Type === 'TransferContactToQueue'));
  assert.throws(() => buildConnectContactFlow({ lambdaArn: 'invalid-arn' }), /Lambda ARN/);
});

test('handleConnectLambdaEvent extracts metadata and validates optional HMAC', async () => {
  const event = {
    Details: {
      ContactData: {
        ContactId: 'cnt-101',
        InstanceARN: 'arn:aws:connect:us-east-1:123456789012:instance/inst-1',
        CustomerEndpoint: { Address: '+15550100111' },
        SystemEndpoint: { Address: '+15550100222' },
        MediaStreams: {
          Customer: { Audio: { StreamARN: 'arn:aws:kinesisvideo:us-east-1:123456789012:stream/s1' } }
        }
      },
      Parameters: {}
    }
  };

  const res = await handleConnectLambdaEvent(event, {
    bridgeWsUrl: 'wss://bridge.example.com/connect',
    voiceId: 'voice_1',
    onCallStart: async (info) => ({ giggyTenant: info.customerPhone })
  });
  assert.equal(res.giggyStatus, 'ready');
  assert.equal(res.giggyContactId, 'cnt-101');
  assert.equal(res.giggyTenant, '+15550100111');

  const secret = 'test-hmac-secret';
  const bad = await handleConnectLambdaEvent(event, { signatureSecret: secret });
  assert.equal(bad.giggyStatus, 'unauthorized');

  const sig = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify({ contactId: 'cnt-101', instanceArn: event.Details.ContactData.InstanceARN }))
    .digest('hex');
  event.Details.Parameters.giggySignature = sig;
  const good = await handleConnectLambdaEvent(event, { signatureSecret: secret });
  assert.equal(good.giggyStatus, 'ready');
});

test('createConnectGiggyBridge starts STT, resamples KVS audio, and streams TTS', async () => {
  let startMsg = null;
  let pushedPcm = null;
  const outAudio = [];
  const mockFetch = async () => new Response(new Uint8Array([0x10, 0x20, 0x30]), { status: 200 });

  const bridge = createConnectGiggyBridge({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    contactId: 'cnt-202',
    streamArn: 'arn:aws:kinesisvideo:us-east-1:123:stream/test',
    onSttStart: ({ startMessage }) => { startMsg = startMessage; },
    onSttAudio: (buf) => { pushedPcm = buf; },
    sendAudio: (chunk) => { outAudio.push(chunk); },
    fetchImpl: mockFetch
  });

  await bridge.start();
  assert.equal(startMsg.metadata.provider, 'amazon-connect');

  const pcm8k = Buffer.alloc(320); // 160 samples
  await bridge.pushKvsPcm8k(pcm8k);
  assert.equal(pushedPcm.length, 640); // resampled to 16kHz (320 samples * 2 bytes)

  const spoke = await bridge.speak('Hello Connect');
  assert.equal(spoke.totalBytes, 3);
  assert.equal(outAudio.length, 1);

  const mulaw = bridge.convertPcmToMulaw(pcm8k);
  assert.equal(mulaw.length, 160);
});
