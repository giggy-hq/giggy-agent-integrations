import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlivoStreamXml,
  parsePlivoEvent,
  createPlivoPlayAudioEvent,
  createPlivoClearAudioEvent,
  createPlivoBridgeSession
} from '../src/index.mjs';

test('buildPlivoStreamXml builds bidirectional Plivo Stream XML', () => {
  const xml = buildPlivoStreamXml({
    streamUrl: 'wss://bridge.example.com/plivo?k=1&v=2',
    extraHeaders: 'x-tenant=acme'
  });
  assert.match(xml, /bidirectional="true"/);
  assert.match(xml, /keepCallAlive="true"/);
  assert.match(xml, /contentType="audio\/x-mulaw;rate=8000"/);
  assert.match(xml, /wss:\/\/bridge\.example\.com\/plivo\?k=1&amp;v=2/);
});

test('parsePlivoEvent, createPlivoPlayAudioEvent, and createPlivoClearAudioEvent work', () => {
  const mulaw = Buffer.from([1, 2, 3, 4]);
  const playEvt = createPlivoPlayAudioEvent(mulaw);
  assert.equal(playEvt.event, 'playAudio');
  assert.equal(playEvt.media.contentType, 'audio/x-mulaw');
  assert.equal(playEvt.media.sampleRate, 8000);
  assert.equal(playEvt.media.payload, mulaw.toString('base64'));

  const clearEvt = createPlivoClearAudioEvent('plv-1');
  assert.deepEqual(clearEvt, { event: 'clearAudio', streamId: 'plv-1' });

  const mediaEvt = parsePlivoEvent(
    JSON.stringify({ event: 'media', streamId: 'plv-1', media: { payload: mulaw.toString('base64') } })
  );
  assert.deepEqual(mediaEvt.audioMulaw, mulaw);
});

test('createPlivoBridgeSession streams ulaw_8000 TTS and emits clearAudio on barge-in', async () => {
  const outbound = [];
  const stt = [];
  let capturedBody = null;

  const session = createPlivoBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([9, 8, 7]));
            controller.close();
          }
        }),
        { status: 200 }
      );
    },
    sendToCarrier: (e) => outbound.push(e),
    sendToStt: (e) => stt.push(e)
  });

  session.handleCarrierEvent({ event: 'start', start: { streamId: 'plv-99', callId: 'call-99' } });
  session.handleCarrierEvent({
    event: 'media',
    streamId: 'plv-99',
    media: { payload: Buffer.alloc(80, 0xff).toString('base64') }
  });
  assert.equal(stt[1].length, 320);

  const res = await session.speak('Hello Plivo');
  assert.equal(res.chunksSent, 1);
  assert.equal(capturedBody.output_format, 'ulaw_8000');
  assert.equal(outbound[0].event, 'playAudio');

  // Barge-in test
  const bargeSession = createPlivoBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([1]));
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
  bargeSession.handleCarrierEvent({ event: 'start', start: { streamId: 'plv-barge' } });
  const p = bargeSession.speak('Long turn');
  await new Promise((r) => setTimeout(r, 10));
  bargeSession.bargeIn();
  const bargeRes = await p;
  assert.equal(bargeRes.aborted, true);
  assert.deepEqual(outbound.at(-1), { event: 'clearAudio', streamId: 'plv-barge' });
});
