import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTwimlStreamResponse,
  parseTwilioMediaEvent,
  createTwilioMediaFrame,
  createTwilioClearEvent,
  createTwilioBridgeSession
} from '../src/index.mjs';

function makeMockTtsFetch(chunks, captured = {}) {
  return async (url, init) => {
    captured.url = url;
    captured.body = JSON.parse(init.body);
    captured.headers = init.headers;
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(chunk);
        }
        controller.close();
      }
    });
    return new Response(stream, { status: 200 });
  };
}

test('buildTwimlStreamResponse generates valid escaped TwiML with parameters', () => {
  const xml = buildTwimlStreamResponse({
    streamUrl: 'wss://bridge.example.com/twilio?a=1&b=2',
    track: 'inbound_track',
    parameters: { agent_id: 'ag_123', locale: 'en-US' }
  });
  assert.match(xml, /<Response>/);
  assert.match(xml, /<Connect>/);
  assert.match(xml, /url="wss:\/\/bridge\.example\.com\/twilio\?a=1&amp;b=2"/);
  assert.match(xml, /track="inbound_track"/);
  assert.match(xml, /<Parameter name="agent_id" value="ag_123" \/>/);
});

test('parseTwilioMediaEvent decodes start, media, clear, and stop events', () => {
  const start = parseTwilioMediaEvent(
    JSON.stringify({
      event: 'start',
      streamSid: 'MZ123',
      start: { streamSid: 'MZ123', callSid: 'CA456', customParameters: { env: 'test' } }
    })
  );
  assert.equal(start.event, 'start');
  assert.equal(start.streamSid, 'MZ123');
  assert.equal(start.callSid, 'CA456');

  const rawMulaw = Buffer.from([0xff, 0x7f, 0x00, 0x80]);
  const media = parseTwilioMediaEvent(
    JSON.stringify({
      event: 'media',
      streamSid: 'MZ123',
      media: { payload: rawMulaw.toString('base64'), timestamp: '100' }
    })
  );
  assert.equal(media.event, 'media');
  assert.deepEqual(media.audioMulaw, rawMulaw);

  assert.deepEqual(createTwilioMediaFrame('MZ123', rawMulaw), {
    event: 'media',
    streamSid: 'MZ123',
    media: { payload: rawMulaw.toString('base64') }
  });
  assert.deepEqual(createTwilioClearEvent('MZ123'), { event: 'clear', streamSid: 'MZ123' });
});

test('createTwilioBridgeSession transcodes inbound mulaw to 16k PCM, streams ulaw_8000 TTS, and handles barge-in', async () => {
  const carrierEvents = [];
  const sttEvents = [];
  const captured = {};

  const session = createTwilioBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: makeMockTtsFetch([Buffer.from([1, 2, 3]), Buffer.from([4, 5, 6])], captured),
    sendToCarrier: (e) => carrierEvents.push(e),
    sendToStt: (e) => sttEvents.push(e)
  });

  session.handleCarrierEvent(
    JSON.stringify({ event: 'start', streamSid: 'MZ999', start: { callSid: 'CA999' } })
  );
  assert.equal(sttEvents[0].type, 'start');
  assert.equal(sttEvents[0].sample_rate, 16000);

  // 80 bytes of 8 kHz μ-law -> 80 samples -> 160 samples at 16 kHz -> 320 bytes PCM16
  const mulaw80 = Buffer.alloc(80, 0xff);
  session.handleCarrierEvent(
    JSON.stringify({ event: 'media', streamSid: 'MZ999', media: { payload: mulaw80.toString('base64') } })
  );
  assert.ok(Buffer.isBuffer(sttEvents[1]));
  assert.equal(sttEvents[1].length, 320);

  const speakPromise = session.speak('Hello from Giggy');
  const res = await speakPromise;
  assert.equal(res.chunksSent, 2);
  assert.equal(captured.body.output_format, 'ulaw_8000');
  assert.equal(carrierEvents.length, 2);
  assert.equal(carrierEvents[0].event, 'media');
  assert.equal(carrierEvents[0].streamSid, 'MZ999');

  // Test barge-in clears playback on active turn
  const slowSession = createTwilioBridgeSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    fetchImpl: async (_url, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([1, 2]));
            init.signal.addEventListener('abort', () => {
              try {
                controller.close();
              } catch {
                // already closed
              }
            });
          }
        }),
        { status: 200 }
      ),
    sendToCarrier: (e) => carrierEvents.push(e),
    sendToStt: () => {}
  });
  slowSession.handleCarrierEvent(
    JSON.stringify({ event: 'start', streamSid: 'MZ_BARGE', start: { callSid: 'CA_BARGE' } })
  );
  const bargePromise = slowSession.speak('Long response');
  await new Promise((r) => setTimeout(r, 15));
  slowSession.handleSttMessage({ type: 'speech_started' });
  const bargeRes = await bargePromise;
  assert.equal(bargeRes.aborted, true);
  assert.deepEqual(carrierEvents.at(-1), { event: 'clear', streamSid: 'MZ_BARGE' });
});
