# @giggy-integrations/exotel

Exotel AgentStream bidirectional WebSocket bridge for Giggy Voice Agents handling 8 kHz linear PCM16 audio with 16 kHz Giggy live STT and `pcm_8000` streaming TTS.

Status: Contract-tested (mocked responses; live carrier qualification separate)

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Configure your Exotel Voicebot/AgentStream applet to connect to `EXOTEL_AGENTSTREAM_WS_URL`.
3. Pass WebSocket messages into `createExotelBridgeSession(...)`.

## Codec & Audio Pipeline

- **Carrier format:** Linear PCM16 (`slin`), 8 kHz, mono, base64-encoded inside JSON `media` frames keyed by `stream_sid`.
- **Inbound:** 8 kHz PCM16 resampled to 16 kHz PCM16 via `resamplePcm16` → Giggy live STT.
- **Outbound:** Giggy `pcm_8000` streaming TTS → Exotel `media` frames.
- **Barge-in:** Aborts active TTS and sends `{ event: 'clear', stream_sid }`.

## Verification

```bash
npm test
```
