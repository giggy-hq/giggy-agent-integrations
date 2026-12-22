# @giggy-integrations/telnyx

Telnyx Media Streaming WebSocket and TeXML adapter for Giggy Voice Agents using Giggy live STT and native `ulaw_8000` (PCMU) streaming TTS.

Status: Contract-tested (mocked responses; live carrier qualification separate)

## Setup

1. Copy `.env.example` to `.env` and populate placeholders with your credentials.
2. Configure your Telnyx TeXML Application webhook to return `buildTexmlStreamResponse({ streamUrl })`.
3. Attach your WebSocket server at `TELNYX_STREAM_WS_URL` to `createTelnyxBridgeSession(...)`.

## Codec & Audio Pipeline

- **Carrier format:** G.711 μ-law (`PCMU`), 8 kHz, mono, base64-encoded inside JSON `media` frames.
- **Inbound:** μ-law → 8 kHz PCM16 → resampled to 16 kHz PCM16 → Giggy live STT.
- **Outbound:** Giggy `ulaw_8000` streaming TTS → base64 Telnyx `media` frames keyed by `stream_id`.
- **Barge-in:** Aborts the active TTS stream and emits `{ event: 'clear', stream_id }`.

## Verification

```bash
npm test
```
