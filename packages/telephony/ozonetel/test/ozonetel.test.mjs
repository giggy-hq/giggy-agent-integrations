import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOzonetelXml,
  parseOzonetelEvent,
  createOzonetelMediaFrame,
  createOzonetelBridgeSession
} from '../src/index.mjs';

test('buildOzonetelXml outputs CloudAgent stream XML with codec mapping', () => {
  const pcmXml = buildOzonetelXml({ streamUrl: 'wss://bridge.example.com/ozonetel', encoding: 'pcm_8000' });
  assert.match(pcmXml, /codec="linear16"/);
  assert.match(pcmXml, /sampleRate="8000"/);

  const ulawXml = buildOzonetelXml({ streamUrl: 'wss://bridge.example.com/ozonetel', encoding: 'ulaw_8000' });
  assert.match(ulawXml, /codec="mulaw"/);
});

test('parseOzonetelEvent and createOzonetelMediaFrame round-trip frames', () => {
  const audio = Buffer.from([10, 20, 30, 40]);
  const frame = createOzonetelMediaFrame('oz-1', audio);
  assert.equal(frame.event, 'media');
  assert.equal(frame.streamId, 'oz-1');

  const parsed = parseOzonetelEvent(JSON.stringify(frame));
  assert.equal(parsed.streamId, 'oz-1');
  assert.deepEqual(parsed.audioBytes, audio);
});

test('createOzonetelBridgeSession handles 8k audio -> 16k STT, streaming TTS, and barge-in clear', async () => {
  const stt = [];
  const outbound = [];
  let capturedBody = null;

  const session = createOzonetelBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    encoding: 'ulaw_8000',
    fetchImpl: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([0x11, 0x22]));
            controller.close();
          }
        }),
        { status: 200 }
      );
    },
    sendToStt: (e) => stt.push(e),
    sendToCarrier: (e) => outbound.push(e)
  });

  session.handleCarrierEvent({ event: 'start', streamId: 'oz-99', ucid: 'ucid-1', start: { encoding: 'ulaw_8000' } });
  session.handleCarrierEvent({
    event: 'media',
    streamId: 'oz-99',
    media: { payload: Buffer.alloc(80, 0xff).toString('base64') }
  });
  assert.equal(stt[0].sample_rate, 16000);
  assert.equal(stt[1].length, 320);

  const res = await session.speak('Hello Ozonetel');
  assert.equal(res.chunksSent, 1);
  assert.equal(capturedBody.output_format, 'ulaw_8000');
  assert.equal(outbound[0].streamId, 'oz-99');

  const bargeSession = createOzonetelBridgeSession({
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
  bargeSession.handleCarrierEvent({ event: 'start', streamId: 'oz-barge', start: {} });
  const p = bargeSession.speak('Speaking');
  await new Promise((r) => setTimeout(r, 10));
  bargeSession.bargeIn();
  const bargeRes = await p;
  assert.equal(bargeRes.aborted, true);
  assert.deepEqual(outbound.at(-1), { event: 'clear', streamId: 'oz-barge' });
});
