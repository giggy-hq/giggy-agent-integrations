import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTexmlStreamResponse,
  parseTelnyxEvent,
  createTelnyxMediaFrame,
  createTelnyxBridgeSession
} from '../src/index.mjs';

test('buildTexmlStreamResponse generates TeXML Connect Stream XML', () => {
  const xml = buildTexmlStreamResponse({
    streamUrl: 'wss://bridge.example.com/telnyx',
    bidirectionalMode: 'rtp',
    bidirectionalCodec: 'PCMU',
    parameters: { campaign: 'support' }
  });
  assert.match(xml, /<Response>/);
  assert.match(xml, /bidirectionalMode="rtp"/);
  assert.match(xml, /bidirectionalCodec="PCMU"/);
  assert.match(xml, /<Parameter name="campaign" value="support" \/>/);
});

test('parseTelnyxEvent and createTelnyxMediaFrame round-trip PCMU frames', () => {
  const mulaw = Buffer.from([0x10, 0x20, 0x30, 0x40]);
  const frame = createTelnyxMediaFrame('tx-stream-1', mulaw);
  assert.equal(frame.event, 'media');
  assert.equal(frame.stream_id, 'tx-stream-1');

  const parsed = parseTelnyxEvent(JSON.stringify(frame));
  assert.equal(parsed.event, 'media');
  assert.equal(parsed.streamId, 'tx-stream-1');
  assert.deepEqual(parsed.audioMulaw, mulaw);
});

test('createTelnyxBridgeSession handles live STT forwarding, ulaw_8000 TTS, and clear on barge-in', async () => {
  const outbound = [];
  const stt = [];
  let capturedBody = null;

  const session = createTelnyxBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([0xaa, 0xbb]));
            controller.close();
          }
        }),
        { status: 200 }
      );
    },
    sendToCarrier: (e) => outbound.push(e),
    sendToStt: (e) => stt.push(e)
  });

  session.handleCarrierEvent({
    event: 'start',
    stream_id: 'tx-1',
    start: { call_control_id: 'cc-1' }
  });
  assert.equal(stt[0].type, 'start');
  assert.equal(stt[0].sample_rate, 16000);

  session.handleCarrierEvent({
    event: 'media',
    stream_id: 'tx-1',
    media: { payload: Buffer.alloc(40, 0x7f).toString('base64') }
  });
  assert.equal(stt[1].length, 160);

  const res = await session.speak('Welcome');
  assert.equal(res.chunksSent, 1);
  assert.equal(capturedBody.output_format, 'ulaw_8000');
  assert.equal(outbound[0].stream_id, 'tx-1');

  // Verify barge-in emits clear when playback is active
  const bargeSession = createTelnyxBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([0x01]));
            init.signal.addEventListener('abort', () => {
              try {
                controller.close();
              } catch {
                // closed
              }
            });
          }
        }),
        { status: 200 }
      ),
    sendToCarrier: (e) => outbound.push(e),
    sendToStt: () => {}
  });
  bargeSession.handleCarrierEvent({ event: 'start', stream_id: 'tx-barge', start: {} });
  const p = bargeSession.speak('Speaking');
  await new Promise((r) => setTimeout(r, 10));
  bargeSession.bargeIn();
  const bargeRes = await p;
  assert.equal(bargeRes.aborted, true);
  assert.deepEqual(outbound.at(-1), { event: 'clear', stream_id: 'tx-barge' });
});
