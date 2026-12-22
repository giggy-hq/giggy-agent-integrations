# HubSpot App Marketplace Submission Pack

- **Integration ID:** `hubspot`
- **Package:** `packages/scheduling-comms/hubspot` (`@giggy-integrations/hubspot`)
- **Category:** Scheduling & Communication (CRM v3 workflows)
- **Portal:** https://developers.hubspot.com/

## Verification Status

`contract-tested`. Automated MCP JSON-RPC, OpenAI function-tool, and HMAC-SHA256 webhook signature tests pass in CI against mocked HubSpot responses. Live sandbox verification via `npm run live:smoke -- --only=hubspot` is required before submitting for HubSpot App Marketplace review.

## Short Description

Connect Giggy Voice Agents to HubSpot CRM v3 to search and upsert contacts, create tickets, log call engagements, and update deals during or after calls.

## Long Description

The Giggy HubSpot integration exposes HubSpot CRM v3 actions as both MCP JSON-RPC 2.0 tools and OpenAI-compatible function tools for Giggy Voice Agents. Agents can look up callers before answering, create or update contact records by email, open support tickets associated with a contact, update deal properties, and log completed call engagements after the conversation ends.

Post-call lifecycle webhooks from Giggy are verified with HMAC-SHA256 (`x-giggy-signature`) before writing back to HubSpot.

## Supported Capabilities

- `hubspot_search_contacts`: Search contacts by email or query string.
- `hubspot_upsert_contact`: Create or update a contact record by email.
- `hubspot_create_ticket`: Create a support ticket, optionally associated with a contact.
- `hubspot_log_call_engagement`: Log a voice call engagement, optionally associated with a contact.
- `hubspot_update_deal`: Update deal properties by `dealId`.
- Stateless MCP JSON-RPC 2.0 server and OpenAI tool schema export (`listOpenAITools()`).

## Authentication, Privacy & Security Summary

- **Authentication:** HubSpot Private App access token (`HUBSPOT_ACCESS_TOKEN`) for self-hosted deployments; migrate to OAuth 2.0 with least-privilege scopes for public marketplace distribution.
- **Webhook Integrity:** HMAC-SHA256 verification using `GIGGY_WEBHOOK_SECRET` and `x-giggy-signature`.
- **Data Handling:** Reads and writes only the CRM objects (contacts, tickets, calls, deals) required for configured voice workflows. No payment card data is stored.
- **Secret Storage:** Tokens are injected via environment variables and excluded from logs.

## Submission Checklist

- [ ] Create a HubSpot Developer Test Account and configure minimum required CRM scopes.
- [ ] Run `npm run live:smoke -- --only=hubspot` to verify contact search, upsert, ticket creation, call logging, and deal updates.
- [ ] Implement OAuth 2.0 install/uninstall flow if distributing as a multi-tenant public HubSpot Marketplace app.
- [ ] Confirm data privacy policy, terms of service, and support URLs are published.
- [ ] Complete HubSpot App Marketplace listing form, screenshots, and reviewer test instructions.
- [ ] Record public marketplace URL in `integrations.json` only after approval.
