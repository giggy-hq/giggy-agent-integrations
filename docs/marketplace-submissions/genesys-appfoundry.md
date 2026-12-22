# Genesys AppFoundry Submission Pack

- **Integration ID:** `genesys`
- **Package:** `packages/telephony/genesys` (`@giggy-integrations/genesys`)
- **Category:** Contact Center & Telephony
- **Portal:** https://developer.genesys.cloud/ (AppFoundry: https://appfoundry.genesys.com/)

## Verification Status

`contract-tested`. Automated AudioHook protocol, PCMU/PCM16 transcoding, sequence-number, and barge-in tests pass in CI against mocked frames. Live Genesys Cloud sandbox qualification via `npm run live:smoke -- --only=genesys` and AppFoundry partner review are required before listing.

## Short Description

Genesys Cloud AudioHook WebSocket adapter and BYOC SIP trunking helper connecting Genesys Cloud calls to Giggy Voice Agents with Streaming STT and `ulaw_8000` TTS.

## Long Description

The Giggy Genesys integration implements the Genesys Cloud AudioHook WebSocket protocol (`open`, `ping`, `close`, `pause`, `resumed`, `dtmf`) alongside a BYOC Cloud SIP configuration helper. Inbound binary PCMU (`audio/pcmu`, 8 kHz) frames are decoded to linear16 16 kHz PCM for Giggy Streaming Speech to Text (STT), and outbound Giggy Text to Speech (TTS) streams back in native `ulaw_8000` with caller barge-in cancellation.

The session handler manages protocol sequence numbers, keepalive `pong` responses, and clean `disconnect` signaling back to Genesys Cloud.

## Supported Capabilities

- `parseAudioHookMessage(raw)`: Parse AudioHook JSON control frames and binary PCMU audio frames.
- `createAudioHookOpenedResponse(options)`: Build the protocol `opened` handshake selecting PCMU 8 kHz.
- `createAudioHookPong(options)`: Build keepalive `pong` responses.
- `createAudioHookDisconnect(options)`: Build graceful `disconnect` control messages.
- `buildGenesysByocSipConfig(options)`: Generate BYOC Cloud SIP trunk configuration.
- `createGenesysAudioHookSession(options)`: Stateful session handler with PCMU/PCM16 transcoding, Giggy STT start metadata, and `ulaw_8000` TTS playback with barge-in.

## Authentication, Privacy & Security Summary

- **Authentication:** `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GENESYS_AUDIOHOOK_API_KEY`, `GENESYS_AUDIOHOOK_CLIENT_SECRET`, `GENESYS_BYOC_SIP_DOMAIN`, and `GENESYS_REGION` injected via environment variables.
- **Transport:** Encrypted WSS for AudioHook streams and Giggy STT (`wss://api.giggy.ai/v1/audio/transcriptions`), plus TLS/SRTP recommended for BYOC SIP.
- **Data Handling:** Audio streams in memory for the duration of the active call session; no call recordings or secrets are persisted by the adapter.

## Submission Checklist

- [ ] Provision a Genesys Cloud developer org with AudioHook Monitor enabled.
- [ ] Configure `GENESYS_AUDIOHOOK_API_KEY` and `GENESYS_AUDIOHOOK_CLIENT_SECRET` and verify HTTP signature checks on the WebSocket upgrade.
- [ ] Run `npm run live:smoke -- --only=genesys` against a live AudioHook test call and confirm clean `opened`, `ping`/`pong`, audio round-trip, barge-in, and `disconnect` frames.
- [ ] Validate BYOC SIP configuration helper output with Genesys Cloud trunk settings.
- [ ] Prepare AppFoundry partner questionnaire, architecture diagram, privacy policy, and support SLA documentation.
- [ ] Submit to Genesys AppFoundry and update `integrations.json` only after partner approval.
