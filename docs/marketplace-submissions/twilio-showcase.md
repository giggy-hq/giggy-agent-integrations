# Twilio Showcase Submission Pack

- **Integration ID:** `twilio`
- **Package:** `packages/telephony/twilio` (`@giggy-integrations/twilio`)
- **Category:** Contact Center & Telephony
- **Portal:** https://console.twilio.com/ (Twilio Partner Showcase: https://www.twilio.com/en-us/partner-showcase)

## Verification Status

`contract-tested`. Automated unit, codec, and barge-in turn tests pass in CI against mocked frames. Live carrier qualification on a Twilio phone number via `npm run live:smoke -- --only=twilio` is required before claiming `live-verified` or submitting to the Twilio Showcase.

## Short Description

Bidirectional Twilio Media Streams WebSocket bridge for Giggy Voice Agents using Giggy Streaming STT and native `ulaw_8000` Text to Speech (TTS) with caller barge-in.

## Long Description

The Giggy Twilio integration connects Twilio Programmable Voice phone numbers to Giggy Voice Agents over Twilio Media Streams. Inbound caller audio arrives as 8 kHz G.711 μ-law (`mulaw`) base64 frames, is decoded and resampled to 16 kHz PCM16 for Giggy Streaming Speech to Text (STT), and drives agent turn handling.

Outbound Giggy Text to Speech (TTS) audio streams natively in `ulaw_8000` with zero outbound transcoding and is emitted directly as Twilio `media` frames. When a caller interrupts mid-sentence, the bridge cancels the active TTS stream and sends a Twilio `clear` event for the active `streamSid`.

## Supported Capabilities

- `buildTwimlStreamResponse({ streamUrl, parameters })`: Generate TwiML connecting incoming calls to the WebSocket bridge.
- `createTwilioBridgeSession(...)`: Stateful bidirectional Media Streams session handler.
- Native outbound `ulaw_8000` Streaming TTS playback with no transcoding overhead.
- Inbound `mulaw` 8 kHz to 16 kHz PCM16 resampling for Giggy Streaming STT (`wss://api.giggy.ai/v1/audio/transcriptions`).
- Caller barge-in detection sending Twilio `clear` events to stop buffered playback.

## Authentication, Privacy & Security Summary

- **Authentication:** `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `TWILIO_ACCOUNT_SID`, and `TWILIO_AUTH_TOKEN` supplied via environment variables.
- **Transport:** Encrypted HTTPS webhooks and WSS Media Streams (`TWILIO_STREAM_WS_URL`, `GIGGY_STT_WS_URL`).
- **Data Handling:** Processes real-time voice audio solely for the active call session. No audio frames or credentials are persisted by the bridge package.
- **Secret Storage:** No hardcoded tokens; `.env` is excluded from version control.

## Submission Checklist

- [ ] Provision a Twilio test phone number and verify inbound/outbound Media Streams WSS connectivity.
- [ ] Run `npm run live:smoke -- --only=twilio` and record a live call log (with redacted SIDs and tokens).
- [ ] Verify TwiML webhook signature validation on the public HTTP endpoint.
- [ ] Test caller barge-in mid-sentence and confirm `clear` event stops playback cleanly.
- [ ] Prepare architecture diagram, short demo recording, privacy policy URL, and support contact.
- [ ] Submit to Twilio Showcase and update `integrations.json` only after partner approval.
