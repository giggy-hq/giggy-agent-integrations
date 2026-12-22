import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVonageNcco,
  parseVonageFrame,
  createVonageBridgeSession
} from '../src/index.mjs';

test('buildVonageNcco builds connect websocket action with audio/l16;rate=16000', () => {
  const ncco = buildVonageNcco({
    wsUri: 'wss://bridge.example.com/vonage',
    headers: { 'x-call-role': 'support' },
    greeting: 'Connecting you now.'
  });
  assert.equal(ncco.length, 2);
  assert.equal(ncco[0].action, 'talk');
  assert.equal(ncco[1].action, 'connect');
  assert.equal(ncco[1].endpoint[0]['content-type'], 'audio/l16;rate=16000');
  assert.equal(ncco[1].endpoint[0].headers['x-call-role'], 'support');
});

test('parseVonageFrame distinguishes binary PCM16 audio and JSON metadata', () => {
  const pcm = Buffer.alloc(640, 1);
  const audioFrame = parseVonageFrame(pcm);
  assert.equal(audioFrame.kind, 'audio');
  assert.equal(audioFrame.sampleRate, 16000);
  assert.strictEqual(audioFrame.audioPcm16, pcm);

  const meta = parseVonageFrame(JSON.stringify({ event: 'websocket:connected', 'content-type': 'audio/l16;rate=16000' }));
  assert.equal(meta.kind, 'event');
  assert.equal(meta.event, 'websocket:connected');
});

test('createVonageBridgeSession passes native 16 kHz PCM16 without transcoding and streams pcm_16000 TTS', async () => {
  const stt = [];
  const outbound = [];
  let cleared = 0;
  let capturedBody = null;

  const session = createVonageBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.alloc(640, 2));
            controller.close();
          }
        }),
        { status: 200 }
      );
    },
    sendToStt: (e) => stt.push(e),
    sendToCarrier: (chunk) => outbound.push(chunk),
    onClearPlayback: () => {
      cleared += 1;
    }
  });

  const inboundPcm = Buffer.alloc(640, 5);
  session.handleCarrierFrame(inboundPcm);
  assert.equal(stt[0].type, 'start');
  assert.equal(stt[0].sample_rate, 16000);
  assert.strictEqual(stt[1], inboundPcm);

  const res = await session.speak('Hello Vonage');
  assert.equal(res.chunksSent, 1);
  assert.equal(capturedBody.output_format, 'pcm_16000');
  assert.equal(outbound[0].length, 640);
  assert.equal(cleared, 0);
});
