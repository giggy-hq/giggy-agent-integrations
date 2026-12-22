# Partner Marketplace Submission Packs

This directory holds ready-to-paste copy, capability summaries, security disclosures, and submission checklists for the 8 priority Giggy partner marketplaces.

## Submission Tracker

| Marketplace | Integration ID | Package Path | Reference Artifact | Current Repo Status | Listing Status | Submission Pack |
| --- | --- | --- | --- | --- | --- | --- |
| Zapier App Directory | `zapier` | `packages/automation/zapier` | App ID `253603`, `giggy-examples/zapier` | `contract-tested` | Not submitted | [zapier.md](./zapier.md) |
| n8n Verified Nodes / Templates | `n8n` | `packages/automation/n8n` | `n8n-nodes-giggy`, `n8n-voice-agent-workflow.json` | `contract-tested` | Not submitted (community node separate) | [n8n.md](./n8n.md) |
| Make App / Blueprints | `make` | `packages/automation/make` | `giggy-examples/make`, `make-voice-agent-blueprint.json` | `contract-tested` | Not submitted (check platform pause) | [make.md](./make.md) |
| Twilio Showcase | `twilio` | `packages/telephony/twilio` | Media Streams `ulaw_8000` bridge | `contract-tested` | Not submitted | [twilio-showcase.md](./twilio-showcase.md) |
| HubSpot App Marketplace | `hubspot` | `packages/scheduling-comms/hubspot` | CRM v3 MCP & webhook toolkit | `contract-tested` | Not submitted | [hubspot-marketplace.md](./hubspot-marketplace.md) |
| Shopify App Store | `shopify` | `packages/retail/shopify` | Admin & Storefront GraphQL toolkit | `contract-tested` | Not submitted | [shopify-app-store.md](./shopify-app-store.md) |
| Salesforce AppExchange | `salesforce` | `packages/crm/salesforce` | REST API v60.0 SOQL & Task toolkit | `contract-tested` | Not submitted | [salesforce-appexchange.md](./salesforce-appexchange.md) |
| Genesys AppFoundry | `genesys` | `packages/telephony/genesys` | AudioHook WebSocket & BYOC SIP adapter | `contract-tested` | Not submitted | [genesys-appfoundry.md](./genesys-appfoundry.md) |

## Shared Rules Before Submitting

1. Complete live qualification using [qualification-playbook.md](../qualification-playbook.md) before submitting any listing that requires a live demo account or test call.
2. Never claim `live-verified` or `partner-listed` status in listing copy before verification evidence is recorded.
3. Run `node scripts/validate-catalog.mjs` from the repository root after editing any submission file to verify compliance with Giggy Design & Content Systems rules (zero em dashes, zero banned hype words, zero internal version strings, canonical `voice_id` and speech terminology).
4. Redact all API keys, webhook secrets, and test customer PII from review credentials, screenshots, and screencasts.
