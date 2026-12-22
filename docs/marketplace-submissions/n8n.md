# n8n Verified Node & Workflow Template Submission Pack

- **Integration ID:** `n8n`
- **Package:** `packages/automation/n8n` (`@giggy-integrations/n8n`)
- **Existing Reference:** Verified community node `n8n-nodes-giggy` and exportable blueprint `packages/automation/n8n/n8n-voice-agent-workflow.json`
- **Category:** Automation
- **Portal:** https://docs.n8n.io/integrations/creating-nodes/

## Verification Status

`contract-tested`. Automated unit tests and signature checks pass in CI against mocked responses. The paired `n8n-nodes-giggy` package is referenced separately; live workflow execution via `npm run live:smoke -- --only=n8n` must be recorded before claiming `live-verified` status for this toolkit.

## Short Description

Connect Giggy Voice Agents to n8n webhooks and External Brain callbacks, pairing with the `n8n-nodes-giggy` node and exportable `n8n-voice-agent-workflow.json` blueprint.

## Long Description

The Giggy n8n integration routes Voice Agent lifecycle webhooks into n8n workflows and supports External Brain (Mode B) callback responses for custom spoken replies. Teams can import the included `n8n-voice-agent-workflow.json` blueprint to start from a working webhook trigger, run custom logic or CRM lookups, and return a spoken response payload back to the active call.

It pairs directly with the verified `n8n-nodes-giggy` community node for Giggy Text to Speech (TTS), Speech to Text (STT), and voice management (`voice_id`) using a standard Giggy API key.

## Supported Capabilities

- `trigger_n8n_webhook`: Forward a Giggy Voice Agent event to an n8n Webhook node.
- `send_external_brain_callback`: Return a spoken reply payload to an n8n External Brain response node.
- `get_workflow_blueprint`: Export the `n8n-voice-agent-workflow.json` workflow blueprint referencing `n8n-nodes-giggy`.
- Optional Bearer token authentication header (`N8N_WEBHOOK_TOKEN`) for n8n Webhook nodes.

## Authentication, Privacy & Security Summary

- **Authentication:** Optional Bearer token (`N8N_WEBHOOK_TOKEN`) for outbound requests to n8n, plus Giggy API key inside `n8n-nodes-giggy` credentials.
- **Webhook Integrity:** HMAC-SHA256 verification using `GIGGY_WEBHOOK_SECRET` and the `x-giggy-signature` header.
- **Data Handling:** Runs inside the customer's self-hosted or n8n Cloud instance. Only event payloads configured for the webhook are sent.
- **Secret Storage:** No credentials are embedded in `n8n-voice-agent-workflow.json`.

## Submission Checklist

- [ ] Verify `n8n-nodes-giggy` npm package version matches current Giggy API endpoints (`https://api.giggy.ai/v1`).
- [ ] Import `packages/automation/n8n/n8n-voice-agent-workflow.json` into a clean n8n instance and confirm zero credential leaks or broken node references.
- [ ] Run `npm run live:smoke -- --only=n8n` against a live n8n Webhook node.
- [ ] Test both post-call webhook forwarding and External Brain callback payload formatting.
- [ ] Submit workflow template documentation and screenshots to the n8n template library.
- [ ] Record final public template URL and update `integrations.json` only after approval.
