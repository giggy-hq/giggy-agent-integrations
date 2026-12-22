# Make App & Blueprints Submission Pack

- **Integration ID:** `make`
- **Package:** `packages/automation/make` (`@giggy-integrations/make`)
- **Existing Reference:** `giggy-examples/make` and exportable blueprint `packages/automation/make/make-voice-agent-blueprint.json`
- **Category:** Automation
- **Portal:** https://developers.make.com/

## Verification Status

`contract-tested`. Automated unit tests pass in CI against mocked responses. Live scenario verification via `npm run live:smoke -- --only=make` is separate.

> **Platform pause check:** Before starting a new public Make App review submission, confirm in the Make Developer Portal whether public custom app submissions are currently open or paused. If public app intake is paused, publish and maintain `make-voice-agent-blueprint.json` and `giggy-examples/make` as customer-importable scenario blueprints using Custom Webhooks in the interim.

## Short Description

Route Giggy Voice Agent events into Make scenarios with normalized webhook payloads and the importable `make-voice-agent-blueprint.json` scenario template.

## Long Description

The Giggy Make integration (paired with `giggy-examples/make`) connects Giggy Voice Agents to Make Custom Webhooks. Teams can import `make-voice-agent-blueprint.json` to capture call lifecycle events, normalize nested JSON into flat scenario fields, and route follow-up actions to CRMs, email tools, databases, or Slack channels.

Webhook payloads support HMAC-SHA256 verification so scenarios only act on events signed by your Giggy account.

## Supported Capabilities

- `trigger_make_webhook`: POST a normalized Giggy Voice Agent event to a Make Custom Webhook URL (`MAKE_WEBHOOK_URL`).
- `normalize_make_payload`: Convert a raw Giggy event into flat Make scenario fields.
- `get_make_blueprint`: Export the `make-voice-agent-blueprint.json` scenario blueprint JSON.
- Compatible with `giggy-examples/make` reference setups.

## Authentication, Privacy & Security Summary

- **Authentication:** Make Custom Webhook URL (`MAKE_WEBHOOK_URL`) and optional Giggy API key for follow-up Giggy API calls.
- **Webhook Integrity:** HMAC-SHA256 signature verification via `GIGGY_WEBHOOK_SECRET` and `x-giggy-signature`.
- **Data Handling:** Sends only the Voice Agent event fields configured by the account owner. No secrets or credentials are included in blueprint JSON files.

## Submission Checklist

- [ ] Check Make Developer Portal for current public app submission pause status before filing a formal app listing.
- [ ] Reconcile `giggy-examples/make` with `packages/automation/make` and validate `make-voice-agent-blueprint.json` imports cleanly in a Make test workspace.
- [ ] Run `npm run live:smoke -- --only=make` against a live Make Custom Webhook URL.
- [ ] Verify flat field mapping in Make router and downstream modules.
- [ ] Confirm privacy policy, support URL, and logo assets meet Make partner guidelines if submitting a public app.
- [ ] Record outcome (blueprint-only vs. approved public app) without claiming `partner-listed` until approved.
