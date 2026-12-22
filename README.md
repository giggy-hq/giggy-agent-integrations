# Giggy Agent Integrations

[![CI](https://github.com/giggy-hq/giggy-agent-integrations/actions/workflows/ci.yml/badge.svg)](https://github.com/giggy-hq/giggy-agent-integrations/actions/workflows/ci.yml)

Official integration suite for **Giggy Voice Agents** and the **Giggy Speech API** (`https://api.giggy.ai/v1` and `wss://api.giggy.ai/v1/audio/transcriptions`), covering **37 integrations across 9 categories** built on 3 shared zero-dependency Node.js 22+ cores.

## Shared Cores

| Package | Purpose |
| --- | --- |
| [`core-external-brain`](packages/core-external-brain/) | Giggy Voice Agents **External Brain (Mode B)** OpenAI-compatible SSE and Simple Stream server |
| [`core-telephony`](packages/core-telephony/) | G.711 μ-law / PCM16 codecs, resampling, barge-in turn controller, and Giggy Streaming STT/TTS (`ulaw_8000`, `alaw_8000`, `pcm_8000`, `pcm_16000`, `pcm_24000`) |
| [`core-tools`](packages/core-tools/) | Stateless MCP JSON-RPC 2.0 tool server, OpenAI function-tool exporter, and HMAC-SHA256 verified Giggy lifecycle webhook receiver |

## All 37 Integrations

### Automation (3)
- [Zapier](packages/automation/zapier/): Voice Agent webhook triggers, action payloads, and Zapier templates
- [n8n](packages/automation/n8n/): Voice Agent webhook trigger and External Brain workflow blueprint (pairs with [`n8n-nodes-giggy`](https://github.com/giggy-ai/n8n-nodes-giggy))
- [Make](packages/automation/make/): Voice Agent scenario blueprints and webhook receiver

### Contact Center & Telephony (11)
- [SIP Trunking](packages/telephony/sip-trunking/): LiveKit SIP inbound/outbound trunking and Giggy STT/TTS configuration kit
- [Twilio](packages/telephony/twilio/): Twilio Media Streams bidirectional voice-agent bridge (`ulaw_8000`)
- [Telnyx](packages/telephony/telnyx/): Telnyx TeXML and Media Streaming WebSocket bridge (`ulaw_8000`)
- [Vonage](packages/telephony/vonage/): Vonage NCCO and Audio Connector WebSocket bridge (native 16 kHz PCM16)
- [Plivo](packages/telephony/plivo/): Plivo XML `<Stream>` bidirectional WebSocket bridge (`ulaw_8000`)
- [Exotel](packages/telephony/exotel/): Exotel AgentStream WebSocket bridge (8 kHz PCM16)
- [Ozonetel](packages/telephony/ozonetel/): Ozonetel CloudAgent WebSocket streaming adapter
- [Genesys](packages/telephony/genesys/): Genesys Cloud AudioHook WebSocket protocol adapter and BYOC SIP helper
- [Amazon Connect](packages/telephony/amazon-connect/): Contact Flow, AWS Lambda handler, SAM template, and Giggy bridge
- [Five9](packages/telephony/five9/): Five9 BYOC SIP config, IVA/Studio webhook, and agent-handoff adapter
- [NiCE](packages/telephony/nice/): NiCE CXone SIP/BYOC and Studio Virtual Agent Hub webhook and transfer adapter

### CRM (5)
- [Salesforce](packages/crm/salesforce/): Contact lookup, lead/case creation, and call activity logging
- [Zoho](packages/crm/zoho/): Region-aware Zoho CRM v6 search, upsert lead, call logging, and deal updates
- [Pipedrive](packages/crm/pipedrive/): Person lookup, deal creation, call activity, and note logging
- [Monday.com](packages/crm/monday/): GraphQL item queries, creation, column updates, and voice updates
- [Jotform](packages/crm/jotform/): Form submission inbound webhook to pre-populate Giggy Voice Agent context

### Customer Support & CX (2)
- [Zendesk](packages/support/zendesk/): Ticket lookup, search, creation, comments, and post-call sync
- [ServiceNow](packages/support/servicenow/): Table API incident lookup, creation, updates, and user lookup

### Data Platform (3)
- [Asana](packages/data-platforms/asana/): Task listing, creation, updates, and voice comments
- [Palantir Foundry](packages/data-platforms/palantir-foundry/): Ontology REST API v2 object search, retrieval, and action execution
- [Airtable](packages/data-platforms/airtable/): Record query, creation, updates, and voice knowledge-base lookup

### Inference Provider (4)
- [Groq Cloud](packages/inference/groq-cloud/): Low-latency External Brain SSE adapter (`llama-3.3-70b-versatile`)
- [Together AI](packages/inference/together-ai/): External Brain SSE adapter (`Llama-3.3-70B-Instruct-Turbo`)
- [SambaNova Cloud](packages/inference/sambanova-cloud/): External Brain SSE adapter (`Meta-Llama-3.3-70B-Instruct`)
- [Cloudflare Workers](packages/inference/cloudflare-workers/): Edge External Brain, Giggy TTS/STT proxy, and HMAC webhook gateway (`wrangler.jsonc`)

### Payment (1)
- [Stripe](packages/payments/stripe/): PCI-safe Checkout Sessions, Payment Links, and invoice lookup (never collects card numbers)

### Retail (1)
- [Shopify](packages/retail/shopify/): Product search, inventory check, order status, cart links, and return notes

### Scheduling & Communication (7)
- [Supabase](packages/scheduling-comms/supabase/): PostgREST queries, inserts, pgvector RAG lookup, and post-call logging
- [Slack](packages/scheduling-comms/slack/): Channel messages, user lookup, and Block Kit call summaries
- [Mailchimp](packages/scheduling-comms/mailchimp/): Member upsert, tagging, and post-call follow-up triggers
- [Calendly](packages/scheduling-comms/calendly/): Event types, availability lookup, and scheduling links
- [Cal.com](packages/scheduling-comms/calcom/): Slot lookup, end-to-end voice booking, reschedule, and cancel
- [DocuSign](packages/scheduling-comms/docusign/): Template listing, envelope creation from template, and status tracking
- [HubSpot](packages/scheduling-comms/hubspot/): Contact search/upsert, tickets, call engagement logging, and deal updates

## Quick Verification

Requires **Node.js 22+**. All automated tests use mocked provider responses and spend zero credits.

```bash
npm install --ignore-scripts
npm run check
```

## Going Live & Distribution

- **Live Qualification Harness:** Copy `.env.example` to `.env`, add credentials for any provider, and run `npm run live:smoke -- --list` or `npm run live:smoke -- --only=groq-cloud,stripe --update-catalog`.
- **Qualification Playbook:** [docs/qualification-playbook.md](docs/qualification-playbook.md) (all 37 sandbox URLs, env vars, and commands)
- **Deployment Kits:** [deploy/README.md](deploy/README.md) (Docker, Docker Compose, Cloudflare Workers, Amazon Connect SAM, LiveKit SIP)
- **Partner Marketplace Submission Packs:** [docs/marketplace-submissions/README.md](docs/marketplace-submissions/README.md) (Zapier, n8n, Make, Twilio, HubSpot, Shopify, Salesforce, Genesys)

## Verification Status

Every package in this repository is **contract-tested** (automated unit, protocol, codec, and signature tests pass in CI without making billable API calls). Live carrier, sandbox, or third-party marketplace qualification is tracked separately per provider.

## License

MIT
