# @giggy-integrations/genesys

Genesys Cloud **AudioHook** WebSocket protocol adapter and BYOC SIP trunking helper for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live enterprise CCaaS qualification separate)

## Architecture

1. Genesys Cloud AudioHook opens a WebSocket stream sending JSON control frames (`open`, `ping`, `close`, `pause`, `resumed`, `dtmf`) and binary PCMU (`audio/pcmu`, 8 kHz) audio frames.
2. `createGenesysAudioHookSession()` decodes inbound PCMU 8 kHz frames to linear16 16 kHz for Giggy STT and streams Giggy `ulaw_8000` TTS audio back as binary frames with barge-in cancellation.
3. `buildGenesysByocSipConfig()` generates BYOC Cloud SIP trunk configuration for direct SIP media routing.

## Exports

- `parseAudioHookMessage(raw)` — parses AudioHook JSON control frames or binary PCMU frames.
- `createAudioHookOpenedResponse(options)` — builds the protocol `opened` handshake response selecting PCMU 8 kHz.
- `createAudioHookPong(options)` — builds the `pong` keepalive response.
- `createAudioHookDisconnect(options)` — builds a graceful `disconnect` control message.
- `buildGenesysByocSipConfig(options)` — builds Genesys BYOC SIP trunk configuration.
- `createGenesysAudioHookSession(options)` — stateful session handler managing sequence numbers, PCMU/PCM16 transcoding, Giggy STT start metadata, and Giggy `ulaw_8000` TTS playback with barge-in.

## Environment Variables

See `.env.example` for all required placeholders.

## Testing

```bash
node --test test/genesys.test.mjs
```
