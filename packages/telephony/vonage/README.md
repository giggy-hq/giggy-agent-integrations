# @giggy-integrations/vonage

Vonage Voice API NCCO and Audio Connector WebSocket bridge for Giggy Voice Agents using native 16 kHz linear PCM16 binary frames without unnecessary transcoding.

Status: Contract-tested (mocked responses; live carrier qualification separate)

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Return the NCCO array from `buildVonageNcco({ wsUri, headers })` from your Vonage Answer URL webhook.
3. Attach your WebSocket server at `VONAGE_WS_URI` to `createVonageBridgeSession(...)`.

## Codec & Audio Pipeline

- **Carrier format:** `audio/l16;rate=16000` (raw binary 16 kHz signed 16-bit LE PCM frames).
- **Inbound:** Binary PCM16 frames pass straight through to Giggy live STT (`sample_rate: 16000`) with zero transcoding or resampling.
- **Outbound:** Giggy `pcm_16000` streaming TTS chunks pass straight through to Vonage as binary PCM16 frames.
- **Barge-in:** Aborts the active TTS stream and invokes `onClearPlayback`.

## Verification

```bash
npm test
```
