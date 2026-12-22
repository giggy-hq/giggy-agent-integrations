# @giggy-integrations/ozonetel

Ozonetel CloudAgent WebSocket streaming adapter for Giggy Voice Agents handling 8 kHz audio (`pcm_8000` or `ulaw_8000`) with Giggy live STT and streaming TTS.

Status: Contract-tested (mocked responses; live carrier qualification separate)

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Return `buildOzonetelXml({ streamUrl, encoding })` from your Ozonetel CloudAgent webhook endpoint.
3. Attach your WebSocket server at `OZONETEL_STREAM_WS_URL` to `createOzonetelBridgeSession(...)`.

## Codec & Audio Pipeline

- **Carrier format:** 8 kHz mono audio (`pcm_8000` linear16 default, or `ulaw_8000`) base64-encoded inside JSON `media` frames.
- **Inbound:** Decoded to 8 kHz PCM16 (if `ulaw_8000`, via `mulawToPcm16`), resampled to 16 kHz PCM16 → Giggy live STT.
- **Outbound:** Giggy streaming TTS in the matching 8 kHz format (`pcm_8000` or `ulaw_8000`).
- **Barge-in:** Aborts active TTS and sends `{ event: 'clear', streamId }`.

## Verification

```bash
npm test
```
