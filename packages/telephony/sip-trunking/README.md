# @giggy-integrations/sip-trunking

Universal LiveKit SIP Trunking + Giggy STT/TTS configuration and provisioning kit aligned with customer-project LiveKit orchestration.

Status: Contract-tested (mocked responses; live enterprise CCaaS qualification separate)

## Architecture

1. Inbound/outbound carrier SIP trunks connect to your LiveKit SIP endpoint over TLS/SRTP or UDP/TCP.
2. LiveKit SIP dispatch rules route incoming calls into isolated rooms (`call-<number>-<random>` or custom prefix) with optional agent metadata.
3. `createSipAgentConfig()` generates the Giggy STT WebSocket start frame, Giggy streaming TTS parameters, and LiveKit room/SIP settings.

## Exports

- `validateSipUri(uri)` — validates `sip:` / `sips:` URIs and parses scheme, user, host, port, and transport.
- `buildInboundTrunkConfig(options)` — builds a LiveKit inbound SIP trunk configuration payload.
- `buildOutboundTrunkConfig(options)` — builds a LiveKit outbound SIP trunk configuration payload.
- `buildDispatchRuleConfig(options)` — builds a LiveKit SIP dispatch rule (`individual` or `direct`).
- `createSipAgentConfig(options)` — produces combined LiveKit + Giggy STT/TTS runtime configuration.

## Environment Variables

See `.env.example` for all required placeholders:
- `GIGGY_API_KEY`, `GIGGY_VOICE_ID`
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `SIP_TRUNK_ID`, `SIP_TRUNK_ADDRESS`, `SIP_ALLOWED_NUMBERS`, `SIP_AUTH_USERNAME`, `SIP_AUTH_PASSWORD`

## Testing

```bash
node --test test/sip-trunking.test.mjs
```
