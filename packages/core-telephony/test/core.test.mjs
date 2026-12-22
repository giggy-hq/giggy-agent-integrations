import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mulawToPcm16,
  pcm16ToMulaw,
  resamplePcm16,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController
} from '../src/index.mjs';

test('G.711 u-law round-trip preserves silence and approximate amplitude', () => {
  const pcm = Buffer.alloc(8);
  pcm.writeInt16LE(0, 0);
  pcm.writeInt16LE(4000, 2);
  pcm.writeInt16LE(-4000, 4);
  pcm.writeInt16LE(16000, 6);

  const mulaw = pcm16ToMulaw(pcm);
  assert.equal(mulaw.length, 4);
  const back = mulawToPcm16(mulaw);
  assert.equal(back.length, 8);
  assert.ok(Math.abs(back.readInt16LE(0)) < 16);
  assert.ok(Math.abs(back.readInt16LE(2) - 4000) < 256);
  assert.ok(Math.abs(back.readInt16LE(4) + 4000) < 256);
});

test('resamplePcm16 converts 8kHz to 16kHz cleanly', () => {
  const pcm8k = Buffer.alloc(160); // 80 samples (10ms at 8kHz)
  const pcm16k = resamplePcm16(pcm8k, 8000, 16000);
  assert.equal(pcm16k.length, 320); // 160 samples (10ms at 16kHz)
});

test('streamGiggyTts sends canonical Giggy V25 streaming ulaw_8000 request', async () => {
  let captured;
  const mockFetch = async (url, init) => {
    captured = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(new Uint8Array([0xff, 0x7f, 0x80]), { status: 200 });
  };

  const chunks = [];
  for await (const c of streamGiggyTts({
    apiKey: 'giggy_sk_test',
    voiceId: '00000000-0000-0000-0000-000000000001',
    text: 'Hello caller',
    outputFormat: 'ulaw_8000',
    fetchImpl: mockFetch
  })) {
    chunks.push(c);
  }

  assert.equal(captured.url, 'https://api.giggy.ai/v1/text-to-speech');
  assert.equal(captured.headers['xi-api-key'], 'giggy_sk_test');
  assert.equal(captured.body.mode, 'streaming');
  assert.equal(captured.body.output_format, 'ulaw_8000');
  assert.equal(Buffer.concat(chunks).length, 3);
});

test('createCallTurnController aborts previous playback on barge-in', () => {
  const cleared = [];
  const ctrl = createCallTurnController({ onClearPlayback: (e) => cleared.push(e) });
  const t1 = ctrl.beginPlayback();
  assert.equal(t1.signal.aborted, false);
  ctrl.interrupt('caller_spoke');
  assert.equal(t1.signal.aborted, true);
  assert.equal(cleared.length, 1);
  assert.equal(cleared[0].reason, 'caller_spoke');
});

test('buildGiggySttStartMessage puts privacy last with defaults false', () => {
  const msg = buildGiggySttStartMessage({ sampleRate: 16000 });
  const keys = Object.keys(msg);
  assert.equal(keys[keys.length - 1], 'privacy');
  assert.equal(msg.privacy.content_retention_12h, false);
  assert.equal(msg.privacy.compute_eea_adequate_only, false);
});
