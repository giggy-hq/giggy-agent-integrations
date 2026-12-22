import crypto from 'node:crypto';

export const GIGGY_API_BASE = 'https://api.giggy.ai/v1';
export const GIGGY_STT_WS_URL = 'wss://api.giggy.ai/v1/audio/transcriptions';

const MULAW_BIAS = 0x84;
const MULAW_CLIP = 32635;

export function linearToMulawSample(sample) {
  let sign = (sample >> 8) & 0x80;
  let mag = sign ? -sample : sample;
  if (mag > MULAW_CLIP) mag = MULAW_CLIP;
  mag += MULAW_BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (mag & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1) {
    // find highest bit
  }
  const mantissa = (mag >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

export function mulawToLinearSample(uVal) {
  const inverted = ~uVal & 0xff;
  const sign = inverted & 0x80;
  const exponent = (inverted >> 4) & 0x07;
  const mantissa = inverted & 0x0f;
  let sample = ((mantissa << 3) + MULAW_BIAS) << exponent;
  sample -= MULAW_BIAS;
  return sign ? -sample : sample;
}

export function mulawToPcm16(mulawBytes) {
  const input = mulawBytes instanceof Uint8Array ? mulawBytes : Buffer.from(mulawBytes);
  const out = Buffer.alloc(input.length * 2);
  for (let i = 0; i < input.length; i++) {
    out.writeInt16LE(mulawToLinearSample(input[i]), i * 2);
  }
  return out;
}

export function pcm16ToMulaw(pcmBuffer) {
  const buf = Buffer.isBuffer(pcmBuffer) ? pcmBuffer : Buffer.from(pcmBuffer);
  const sampleCount = Math.floor(buf.length / 2);
  const out = Buffer.alloc(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = linearToMulawSample(buf.readInt16LE(i * 2));
  }
  return out;
}

export function resamplePcm16(pcmBuffer, fromRate, toRate) {
  const buf = Buffer.isBuffer(pcmBuffer) ? pcmBuffer : Buffer.from(pcmBuffer);
  if (fromRate === toRate || buf.length < 2) return Buffer.from(buf);
  const inSamples = Math.floor(buf.length / 2);
  const outSamples = Math.max(1, Math.round((inSamples * toRate) / fromRate));
  const out = Buffer.alloc(outSamples * 2);
  const ratio = (inSamples - 1) / Math.max(1, outSamples - 1);

  for (let i = 0; i < outSamples; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = buf.readInt16LE(idx * 2);
    const s1 = buf.readInt16LE(Math.min(idx + 1, inSamples - 1) * 2);
    const val = Math.max(-32768, Math.min(32767, Math.round(s0 + (s1 - s0) * frac)));
    out.writeInt16LE(val, i * 2);
  }
  return out;
}

export async function* streamGiggyTts({
  apiKey,
  voiceId,
  text,
  outputFormat = 'ulaw_8000',
  baseUrl = GIGGY_API_BASE,
  idempotencyKey = crypto.randomUUID(),
  signal,
  fetchImpl = globalThis.fetch
}) {
  if (!apiKey) throw new Error('GIGGY_API_KEY is required');
  if (!voiceId) throw new Error('GIGGY_VOICE_ID is required');
  if (!text || !String(text).trim()) throw new Error('text must be non-empty');

  const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/text-to-speech`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey
    },
    body: JSON.stringify({
      text: String(text),
      voice_id: voiceId,
      model_id: 'giggyspeech',
      mode: 'streaming',
      output_format: outputFormat
    }),
    signal
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Giggy TTS failed (${res.status}): ${detail.slice(0, 200)}`);
  }

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value && value.length > 0) yield Buffer.from(value);
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 0) yield buf;
  }
}

export function buildGiggySttStartMessage({
  sampleRate = 16000,
  endpointing = 'external',
  metadata = {},
  privacy = { content_retention_12h: false, compute_eea_adequate_only: false }
} = {}) {
  return {
    type: 'start',
    encoding: 'linear16',
    sample_rate: sampleRate,
    channels: 1,
    options: { endpointing },
    metadata,
    privacy
  };
}

export function createCallTurnController({ onClearPlayback } = {}) {
  let activeAbort = null;
  let turnId = 0;

  return {
    beginPlayback() {
      this.interrupt('new_turn');
      turnId += 1;
      activeAbort = new AbortController();
      return { turnId, signal: activeAbort.signal };
    },
    interrupt(reason = 'caller_barge_in') {
      if (activeAbort && !activeAbort.signal.aborted) {
        activeAbort.abort(reason);
        if (typeof onClearPlayback === 'function') {
          onClearPlayback({ turnId, reason });
        }
      }
      activeAbort = null;
    },
    get currentTurnId() {
      return turnId;
    }
  };
}

export function verifyHmacSignature({ payload, signature, secret, algorithm = 'sha256', encoding = 'hex' }) {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac(algorithm, secret).update(payload).digest(encoding);
  const a = Buffer.from(String(signature));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
