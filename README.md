# Giggy Agent Integrations

[![CI](https://github.com/giggy-hq/giggy-agent-integrations/actions/workflows/ci.yml/badge.svg)](https://github.com/giggy-hq/giggy-agent-integrations/actions/workflows/ci.yml)

Official integration suite for **Giggy Voice Agents** and the **Giggy Speech API** (`https://api.giggy.ai/v1` and `wss://api.giggy.ai/v1/audio/transcriptions`), covering **37 integrations across 9 categories** built on 3 shared zero-dependency Node.js 22+ cores.

## Shared Cores

| Package | Purpose |
| --- | --- |
| [`packages/core-external-brain`](packages/core-external-brain/) | Giggy Voice Agents **External Brain (Mode B)** OpenAI-compatible SSE & Simple Stream server |
| [`packages/core-telephony`](packages/core-telephony/) | G.711 μ-law / PCM16 codecs, resampling, barge-in turn controller, and Giggy V25 streaming STT/TTS (`ulaw_8000`, `alaw_8000`, `pcm_8000`, `pcm_16000`, `pcm_24000`) |
| [`packages/core-tools`](packages/core-tools/) | Stateless MCP JSON-RPC 2.0 tool server, OpenAI function-tool exporter, and HMAC-SHA256 verified Giggy lifecycle webhook receiver |

## All 37 Integrations

### Automation (3)
- [Zapier](packages/automation/zapier/) — Voice Agent webhook triggers, action payloads, and Zapier templates
- [n8n](packages/automation/n8n/) — Voice Agent webhook trigger & External Brain workflow blueprint (pairs with [`n8n-nodes-giggy`](https://github.com/giggy-ai/n8n-nodes-giggy))
- [Make](packages/automation/make/) — Voice Agent scenario blueprints & webhook receiver

### Contact Center & Telephony (11)
- [SIP Trunking](packages/telephony/sip-trunking/) — LiveKit SIP inbound/outbound trunking + Giggy STT/TTS configuration kit
- [Twilio](packages/telephony/twilio/) — Twilio Media Streams bidirectional voice-agent bridge (`ulaw_8000`)
- [Telnyx](packages/telephony/telnyx/) — Telnyx TeXML & Media Streaming WebSocket bridge (`ulaw_8000`)
- [Vonage](packages/telephony/vonage/) — Vonage NCCO & Audio Connector WebSocket bridge (native 16 kHz PCM16)
- [Plivo](packages/telephony/plivo/) — Plivo XML `<Stream>` bidirectional WebSocket bridge (`ulaw_8000`)
- [Exotel](packages/telephony/exotel/) — Exotel AgentStream WebSocket bridge (8 kHz PCM16)
- [Ozonetel](packages/telephony/ozonetel/) — Ozonetel CloudAgent WebSocket streaming adapter
- [Genesys](packages/telephony/genesys/) — Genesys Cloud AudioHook WebSocket protocol adapter + BYOC SIP helper
- [Amazon Connect](packages/telephony/amazon-connect/) — Contact Flow, AWS Lambda handler, SAM template, and Giggy bridge
- [Five9](packages/telephony/five9/) — Five9 BYOC SIP config + IVA/Studio webhook & agent-handoff adapter
- [NiCE](packages/telephony/nice/) — NiCE CXone SIP/BYOC + Studio Virtual Agent Hub webhook & transfer adapter

### CRM (5)
- [Salesforce](packages/crm/salesforce/) — Contact lookup, lead/case creation, call activity logging
- [Zoho](packages/crm/zoho/) — Region-aware Zoho CRM v6 search, upsert lead, call logging, deal updates
- [Pipedrive](packages/crm/pipedrive/) — Person lookup, deal creation, call activity & note logging
- [Monday.com](packages/crm/monday/) — GraphQL item queries, creation, column updates, voice updates
- [Jotform](packages/crm/jotform/) — Form submission inbound webhook → Giggy Voice Agent context pre-population

### Customer Support & CX (2)
- [Zendesk](packages/support/zendesk/) — Ticket lookup, search, creation, comments, post-call sync
- [ServiceNow](packages/support/servicenow/) — Table API incident lookup, creation, updates, user lookup

### Data Platform (3)
- [Asana](packages/data-platforms/asana/) — Task listing, creation, updates, and voice comments
- [Palantir Foundry](packages/data-platforms/palantir-foundry/) — Ontology REST API v2 object search, retrieval, and action execution
- [Airtable](packages/data-platforms/airtable/) — Record query, creation, updates, and voice knowledge-base lookup

### Inference Provider (4)
- [Groq Cloud](packages/inference/groq-cloud/) — Ultra-low-latency External Brain SSE adapter (`llama-3.3-70b-versatile`)
- [Together AI](packages/inference/together-ai/) — External Brain SSE adapter (`Llama-3.3-70B-Instruct-Turbo`)
- [SambaNova Cloud](packages/inference/sambanova-cloud/) — External Brain SSE adapter (`Meta-Llama-3.3-70B-Instruct`)
- [Cloudflare Workers](packages/inference/cloudflare-workers/) — Edge External Brain + Giggy TTS/STT & HMAC webhook gateway (`wrangler.jsonc`)

### Payment (1)
- [Stripe](packages/payments/stripe/) — PCI-safe voice commerce (Checkout Sessions, Payment Links, invoice lookup; never collects raw card data)

### Retail (1)
- [Shopify](packages/retail/shopify/) — Product search, inventory check, order status, cart links, return notes

### Scheduling & Communication (7)
- [Supabase](packages/scheduling-comms/supabase/) — PostgREST queries, inserts, pgvector RAG lookup, post-call logging
- [Slack](packages/scheduling-comms/slack/) — Channel messages, user lookup, Block Kit call summaries
- [Mailchimp](packages/scheduling-comms/mailchimp/) — Member upsert, tagging, post-call follow-up triggers
- [Calendly](packages/scheduling-comms/calendly/) — Event types, availability lookup, scheduling links
- [Cal.com](packages/scheduling-comms/calcom/) — Slot lookup, end-to-end voice booking, reschedule, cancel
- [DocuSign](packages/scheduling-comms/docusign/) — Template listing, envelope creation from template, status tracking
- [HubSpot](packages/scheduling-comms/hubspot/) — Contact search/upsert, tickets, call engagement logging, deal updates

## Quick Verification

Requires **Node.js 22+**. All automated tests use mocked provider responses and spend zero credits.

```bash
npm install --ignore-scripts
npm run check
```

## Verification Status

Every package in this repository is **contract-tested** (automated unit/protocol/codec/signature tests pass in CI without making billable API calls). Live carrier, sandbox, or third-party marketplace qualification is tracked separately per provider.

## License

MIT
