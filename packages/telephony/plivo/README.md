# @giggy-integrations/plivo

Plivo XML `<Stream>` bidirectional WebSocket adapter for Giggy Voice Agents using Giggy live STT and native `ulaw_8000` streaming TTS.

Status: Contract-tested (mocked responses; live carrier qualification separate)

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Return `buildPlivoStreamXml({ streamUrl })` from your Plivo Answer URL endpoint.
3. Connect your WebSocket server at `PLIVO_STREAM_WS_URL` to `createPlivoBridgeSession(...)`.

## Codec & Audio Pipeline

- **Carrier format:** `audio/x-mulaw;rate=8000`, base64-encoded JSON frames (`media` inbound, `playAudio` outbound).
- **Inbound:** μ-law → 8 kHz PCM16 → resampled to 16 kHz PCM16 → Giggy live STT.
- **Outbound:** Giggy `ulaw_8000` streaming TTS → `createPlivoPlayAudioEvent(...)`.
- **Barge-in:** Aborts active TTS and sends `createPlivoClearAudioEvent(streamId)`.

## Verification

```bash
npm test
```
