import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseExotelEvent,
  createExotelMediaFrame,
  createExotelClearEvent,
  createExotelBridgeSession
} from '../src/index.mjs';

test('parseExotelEvent, createExotelMediaFrame, and createExotelClearEvent round-trip PCM8k frames', () => {
  const pcm8k = Buffer.alloc(320, 0x01);
  const frame = createExotelMediaFrame('ex-stream-1', pcm8k);
  assert.equal(frame.event, 'media');
  assert.equal(frame.stream_sid, 'ex-stream-1');

  const parsed = parseExotelEvent(JSON.stringify(frame));
  assert.equal(parsed.event, 'media');
  assert.equal(parsed.streamSid, 'ex-stream-1');
  assert.deepEqual(parsed.audioPcm8k, pcm8k);

  assert.deepEqual(createExotelClearEvent('ex-stream-1'), {
    event: 'clear',
    stream_sid: 'ex-stream-1'
  });
});

test('createExotelBridgeSession resamples 8k PCM16 to 16k for STT, streams pcm_8000 TTS, and clears on barge-in', async () => {
  const stt = [];
  const outbound = [];
  let capturedBody = null;

  const session = createExotelBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.alloc(320, 0x02));
            controller.close();
          }
        }),
        { status: 200 }
      );
    },
    sendToStt: (e) => stt.push(e),
    sendToCarrier: (e) => outbound.push(e)
  });

  session.handleCarrierEvent({
    event: 'start',
    stream_sid: 'ex-1',
    start: { stream_sid: 'ex-1', call_sid: 'call-ex-1' }
  });
  // 160 samples at 8kHz = 320 bytes -> 320 samples at 16kHz = 640 bytes
  session.handleCarrierEvent({
    event: 'media',
    stream_sid: 'ex-1',
    media: { payload: Buffer.alloc(320, 0).toString('base64') }
  });
  assert.equal(stt[0].sample_rate, 16000);
  assert.equal(stt[1].length, 640);

  const res = await session.speak('Namaste from Giggy');
  assert.equal(res.chunksSent, 1);
  assert.equal(capturedBody.output_format, 'pcm_8000');
  assert.equal(outbound[0].stream_sid, 'ex-1');

  const bargeSession = createExotelBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.alloc(160, 0));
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
  bargeSession.handleCarrierEvent({ event: 'start', stream_sid: 'ex-barge', start: {} });
  const p = bargeSession.speak('Speaking');
  await new Promise((r) => setTimeout(r, 10));
  bargeSession.bargeIn();
  const bargeRes = await p;
  assert.equal(bargeRes.aborted, true);
  assert.deepEqual(outbound.at(-1), { event: 'clear', stream_sid: 'ex-barge' });
});
