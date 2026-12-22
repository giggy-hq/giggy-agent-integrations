# Zapier App Directory Submission Pack

- **Integration ID:** `zapier`
- **Package:** `packages/automation/zapier` (`@giggy-integrations/zapier`)
- **Existing Reference:** App ID `253603`, `giggy-examples/zapier`
- **Category:** Automation
- **Portal:** https://developer.zapier.com/

## Verification Status

`contract-tested`. All automated unit tests and HMAC-SHA256 webhook signature checks pass in CI against mocked responses. Live Zap trigger qualification via `npm run live:smoke -- --only=zapier` is separate and must be completed before marking `live-verified` or submitting for public directory review.

## Short Description

Connect Giggy Voice Agents and Giggy Speech API events to Zapier Catch Hooks and REST Hooks using HMAC-SHA256 verified webhooks.

## Long Description

The Giggy Zapier integration (App ID `253603`, paired with `giggy-examples/zapier`) routes real-time Giggy Voice Agent lifecycle events into Zapier workflows. Teams can trigger Zaps when a call starts, completes, or produces a structured post-call payload, then forward normalized flat fields to downstream CRMs, ticketing tools, spreadsheets, or messaging apps.

Giggy exposes Voice Agent webhook triggers alongside its Text to Speech (TTS) and Speech to Text (STT) API capabilities (`https://api.giggy.ai/v1`). Incoming payloads include an `x-giggy-signature` header verified with HMAC-SHA256 so Zaps only process authentic events from your Giggy account.

## Supported Capabilities

- `trigger_zap_webhook`: POST a normalized Giggy Voice Agent event to a Zapier Catch Hook URL.
- `subscribe_zap_hook`: Register a REST Hook subscription for a selected Giggy event type.
- `unsubscribe_zap_hook`: Remove a REST Hook subscription by ID.
- `normalize_giggy_event`: Convert raw Giggy event JSON into flat Zapier trigger fields.
- Compatibility with existing Giggy Zapier App ID `253603` and `giggy-examples/zapier` templates.

## Authentication, Privacy & Security Summary

- **Authentication:** Giggy API key (for Giggy account actions) and Zapier Catch Hook or REST Hook URLs (`ZAPIER_WEBHOOK_URL`, `ZAPIER_APP_ID`).
- **Webhook Integrity:** HMAC-SHA256 signature verification via `GIGGY_WEBHOOK_SECRET` on the `x-giggy-signature` header.
- **Data Handling:** Forwards only the Voice Agent event metadata configured by the account owner (such as call status, timestamps, transcript summary, and custom variables). No card numbers or raw payment secrets are processed.
- **Secret Storage:** Credentials are never logged by the toolkit and are passed via environment variables.

## Submission Checklist

- [ ] Confirm App ID `253603` ownership and active status in the Zapier Developer Platform.
- [ ] Reconcile triggers and actions in `giggy-examples/zapier` with `packages/automation/zapier`.
- [ ] Run `npm run live:smoke -- --only=zapier` with a live Zapier Catch Hook URL and `GIGGY_WEBHOOK_SECRET`.
- [ ] Test subscribe, trigger, and unsubscribe flows for REST Hooks in a test Zap.
- [ ] Provide a dedicated reviewer Giggy API key with test credits and clear setup instructions.
- [ ] Upload app icon, privacy policy URL, support email, and sample payload JSON.
- [ ] Submit for Zapier App Directory review and record approval URL in `integrations.json` only after approval.
