# Giggy Agent Integrations: Live Qualification Playbook

This playbook defines the step-by-step process to advance all 37 integrations in `giggy-agent-integrations` from local contract tests to live sandbox verification and partner marketplace listings.

## Verification Tiers

Every integration tracks a single canonical status in `integrations.json`. Do not promote an integration until all exit criteria for the target tier pass and are recorded with dated evidence.

| Status | Definition | Required Evidence | Billable Usage |
| --- | --- | --- | --- |
| `contract-tested` | Automated unit, protocol, codec, and HMAC-SHA256 webhook signature tests pass in CI against mocked provider responses. | Green `npm run check` (`validate`, `audit:secrets`, `test`). | Zero credits. |
| `live-verified` | Real credentials tested against the provider sandbox or test account for at least one end-to-end round trip (API call, webhook delivery, External Brain stream, or bidirectional audio stream). | Timestamped log from `npm run live:smoke -- --only=<id>` with redacted secrets, recorded response status, and credit/latency check. | Low (sandbox/test credits only). |
| `partner-listed` | Approved and published on the provider's official marketplace, directory, or community catalog (where applicable). | Public listing URL, partner app ID, and passing review screenshot or confirmation email. | Ongoing per partner review requirements. |

Current repository status: **37 of 37 integrations are `contract-tested`**. Zero are promoted to `live-verified` or `partner-listed` in `integrations.json` until the checks below are completed.

## Prerequisites

1. Node.js 22+ installed and dependencies installed with `npm install --ignore-scripts`.
2. Baseline repository checks passing: `npm run check`.
3. A dedicated Giggy test API key (`GIGGY_API_KEY`) and test `voice_id` (`GIGGY_VOICE_ID`) configured in a local, git-ignored `.env` file. Never commit live credentials.
4. For telephony and webhook tests, a public HTTPS/WSS tunnel (such as Cloudflare Tunnel or ngrok) forwarding to the local bridge port.
5. Note on smoke runner: each command below uses the canonical live qualification invocation `npm run live:smoke -- --only=<id>` against the provider's `.env.example` variables. Confirm the `live:smoke` script is added to your local runner or execute the equivalent package smoke check before recording `live-verified` status.

## Rules for Honest Reporting

- Keep `contract-tested`, `live-verified`, and `partner-listed` strictly separate in docs, PR descriptions, and marketplace listings.
- Never claim carrier certification, marketplace approval, or zero-error production SLAs before verification evidence exists.
- Redact tokens, webhook secrets, account SIDs, and caller PII from all qualification logs.
- Use canonical Giggy terminology: `Text to Speech` (TTS), `Speech to Text` (STT), `Streaming`, `Fast`, `Batch`, `credits`, `API key`, and `voice_id`.

---

## Phase 1: Automation & Core External Brain Inference (7 Integrations)

Goal: Qualify low-risk webhook automation and OpenAI-compatible External Brain (Mode B) SSE providers first. These require no phone numbers or enterprise contracts.

| ID | Category | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- | --- |
| `zapier` | Automation | https://developer.zapier.com/ (App ID `253603`) | `ZAPIER_WEBHOOK_URL`, `ZAPIER_APP_ID`, `GIGGY_WEBHOOK_SECRET`, `PORT` | `npm run live:smoke -- --only=zapier` |
| `n8n` | Automation | https://docs.n8n.io/integrations/creating-nodes/ (pairs with `n8n-nodes-giggy`) | `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_TOKEN`, `GIGGY_WEBHOOK_SECRET`, `PORT` | `npm run live:smoke -- --only=n8n` |
| `make` | Automation | https://developers.make.com/ (check platform pause status before new app submission) | `MAKE_WEBHOOK_URL`, `MAKE_EXAMPLE_REFERENCE`, `GIGGY_WEBHOOK_SECRET`, `PORT` | `npm run live:smoke -- --only=make` |
| `groq-cloud` | Inference Provider | https://console.groq.com/keys | `GROQ_API_KEY`, `GROQ_BASE_URL`, `GROQ_MODEL`, `GIGGY_BRAIN_SECRET`, `PORT` | `npm run live:smoke -- --only=groq-cloud` |
| `together-ai` | Inference Provider | https://api.together.xyz/settings/api-keys | `TOGETHER_API_KEY`, `TOGETHER_BASE_URL`, `TOGETHER_MODEL`, `GIGGY_BRAIN_SECRET`, `PORT` | `npm run live:smoke -- --only=together-ai` |
| `sambanova-cloud` | Inference Provider | https://cloud.sambanova.ai/apis | `SAMBANOVA_API_KEY`, `SAMBANOVA_BASE_URL`, `SAMBANOVA_MODEL`, `GIGGY_BRAIN_SECRET`, `PORT` | `npm run live:smoke -- --only=sambanova-cloud` |
| `cloudflare-workers` | Inference Provider | https://dash.cloudflare.com/ | `GIGGY_API_KEY`, `GIGGY_API_BASE`, `GIGGY_WEBHOOK_SECRET`, `UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY`, `WORKERS_AI_MODEL` | `npm run live:smoke -- --only=cloudflare-workers` |

Phase 1 exit check:
- Automation: each webhook delivers a signed `x-giggy-signature` payload and receives HTTP `2xx`.
- Inference: each External Brain endpoint returns a valid SSE stream (`data: [DONE]`) with measurable time-to-first-token (TTFT).

---

## Phase 2: Self-Serve Telephony & Direct SIP (6 Integrations)

Goal: Verify bidirectional audio streaming, G.711/PCM16 transcoding, Giggy Streaming STT/TTS (`ulaw_8000` or `pcm_16000`), and caller barge-in cancellation on live test calls.

| ID | Category | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- | --- |
| `twilio` | Contact Center & Telephony | https://console.twilio.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_STREAM_WS_URL`, `PORT` | `npm run live:smoke -- --only=twilio` |
| `telnyx` | Contact Center & Telephony | https://portal.telnyx.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `TELNYX_API_KEY`, `TELNYX_STREAM_WS_URL`, `PORT` | `npm run live:smoke -- --only=telnyx` |
| `vonage` | Contact Center & Telephony | https://dashboard.nexmo.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `VONAGE_APPLICATION_ID`, `VONAGE_PRIVATE_KEY_PATH`, `VONAGE_WS_URI`, `PORT` | `npm run live:smoke -- --only=vonage` |
| `plivo` | Contact Center & Telephony | https://console.plivo.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `PLIVO_AUTH_ID`, `PLIVO_AUTH_TOKEN`, `PLIVO_STREAM_WS_URL`, `PORT` | `npm run live:smoke -- --only=plivo` |
| `sip-trunking` | Contact Center & Telephony | https://cloud.livekit.io/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `SIP_TRUNK_ID`, `SIP_TRUNK_ADDRESS`, `SIP_ALLOWED_NUMBERS`, `SIP_AUTH_USERNAME`, `SIP_AUTH_PASSWORD` | `npm run live:smoke -- --only=sip-trunking` |
| `exotel` | Contact Center & Telephony | https://my.exotel.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `EXOTEL_ACCOUNT_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_AGENTSTREAM_WS_URL`, `PORT` | `npm run live:smoke -- --only=exotel` |

Phase 2 exit check:
- Inbound caller audio reaches Giggy STT and produces transcripts.
- Outbound Giggy TTS audio plays clearly to the caller in the carrier's native format.
- Interrupting mid-sentence cancels active TTS playback and emits the provider clear event without dropped audio frames.

---

## Phase 3: CRM, Support, Data, Payments, Retail, Scheduling & Comms (18 Integrations)

Goal: Verify MCP JSON-RPC 2.0 tool execution, OpenAI function-tool schemas, and HMAC-SHA256 verified post-call webhook sync against developer sandboxes or test accounts.

### CRM (5)

| ID | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- |
| `hubspot` | https://developers.hubspot.com/ | `HUBSPOT_ACCESS_TOKEN`, `HUBSPOT_API_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=hubspot` |
| `salesforce` | https://developer.salesforce.com/signup | `SALESFORCE_INSTANCE_URL`, `SALESFORCE_ACCESS_TOKEN`, `SALESFORCE_API_VERSION`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=salesforce` |
| `zoho` | https://api-console.zoho.com/ | `ZOHO_ACCESS_TOKEN`, `ZOHO_REGION`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=zoho` |
| `pipedrive` | https://developers.pipedrive.com/ | `PIPEDRIVE_API_TOKEN`, `PIPEDRIVE_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=pipedrive` |
| `monday` | https://developer.monday.com/ | `MONDAY_API_TOKEN`, `MONDAY_API_ENDPOINT`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=monday` |

### Forms & Customer Support (3)

| ID | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- |
| `jotform` | https://api.jotform.com/docs/ | `JOTFORM_API_KEY`, `JOTFORM_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=jotform` |
| `zendesk` | https://developer.zendesk.com/ | `ZENDESK_SUBDOMAIN`, `ZENDESK_EMAIL`, `ZENDESK_API_TOKEN`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=zendesk` |
| `servicenow` | https://developer.servicenow.com/ | `SERVICENOW_INSTANCE_URL`, `SERVICENOW_USERNAME`, `SERVICENOW_PASSWORD`, `SERVICENOW_BEARER_TOKEN`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=servicenow` |

### Data Platforms (2)

| ID | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- |
| `asana` | https://app.asana.com/0/my-apps | `ASANA_ACCESS_TOKEN`, `ASANA_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=asana` |
| `airtable` | https://airtable.com/create/tokens | `AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID`, `AIRTABLE_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=airtable` |

### Payments & Retail (2)

| ID | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- |
| `stripe` | https://dashboard.stripe.com/test/apikeys | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_API_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=stripe` |
| `shopify` | https://partners.shopify.com/ | `SHOPIFY_SHOP_DOMAIN`, `SHOPIFY_ADMIN_ACCESS_TOKEN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_API_VERSION`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=shopify` |

### Scheduling & Communication (6)

| ID | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- |
| `supabase` | https://supabase.com/dashboard | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SESSION_LOG_TABLE`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=supabase` |
| `slack` | https://api.slack.com/apps | `SLACK_BOT_TOKEN`, `SLACK_DEFAULT_CHANNEL`, `SLACK_API_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=slack` |
| `mailchimp` | https://us1.admin.mailchimp.com/account/api/ | `MAILCHIMP_API_KEY`, `MAILCHIMP_SERVER_PREFIX`, `MAILCHIMP_DEFAULT_LIST_ID`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=mailchimp` |
| `calendly` | https://developer.calendly.com/ | `CALENDLY_ACCESS_TOKEN`, `CALENDLY_USER_URI`, `CALENDLY_API_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=calendly` |
| `calcom` | https://app.cal.com/settings/developer/api-keys | `CALCOM_API_KEY`, `CALCOM_API_BASE_URL`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=calcom` |
| `docusign` | https://developers.docusign.com/ | `DOCUSIGN_ACCESS_TOKEN`, `DOCUSIGN_ACCOUNT_ID`, `DOCUSIGN_BASE_PATH`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=docusign` |

Note: `hubspot` is grouped under CRM above because it serves CRM and contact workflows in partner reviews, even though its package path is `packages/scheduling-comms/hubspot`.

Phase 3 exit check:
- Each MCP tool executes cleanly against a sandbox or test account with least-privilege scopes.
- Signed Giggy post-call webhooks (`x-giggy-signature`) verify with `GIGGY_WEBHOOK_SECRET` and return HTTP `2xx`.

---

## Phase 4: Enterprise CCaaS & Enterprise Data Platform (6 Integrations)

Goal: Complete qualification for providers requiring partner sandbox provisioning, enterprise BYOC SIP trunks, or stack-scoped authentication tokens.

| ID | Category | Developer Portal / Sandbox | Required `.env` Variables | Qualification Command |
| --- | --- | --- | --- | --- |
| `genesys` | Contact Center & Telephony | https://developer.genesys.cloud/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GENESYS_AUDIOHOOK_API_KEY`, `GENESYS_AUDIOHOOK_CLIENT_SECRET`, `GENESYS_BYOC_SIP_DOMAIN`, `GENESYS_REGION` | `npm run live:smoke -- --only=genesys` |
| `amazon-connect` | Contact Center & Telephony | https://console.aws.amazon.com/connect/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `AWS_REGION`, `CONNECT_INSTANCE_ID`, `CONNECT_KVS_STREAM_PREFIX`, `GIGGY_BRIDGE_WS_URL`, `CONNECT_WEBHOOK_SECRET` | `npm run live:smoke -- --only=amazon-connect` |
| `five9` | Contact Center & Telephony | https://webapps.five9.com/assets/files/for_customers/documentation/apis/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `FIVE9_SIP_DOMAIN`, `FIVE9_WEBHOOK_SECRET`, `FIVE9_API_BASE_URL`, `FIVE9_API_TOKEN`, `FIVE9_DEFAULT_SKILL` | `npm run live:smoke -- --only=five9` |
| `nice` | Contact Center & Telephony | https://developer.niceincontact.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `NICE_CXONE_SIP_DOMAIN`, `NICE_VAH_WEBHOOK_SECRET`, `NICE_CXONE_API_BASE_URL`, `NICE_CXONE_ACCESS_TOKEN`, `NICE_DEFAULT_SKILL_ID` | `npm run live:smoke -- --only=nice` |
| `ozonetel` | Contact Center & Telephony | https://developer.ozonetel.com/ | `GIGGY_API_KEY`, `GIGGY_VOICE_ID`, `GIGGY_API_BASE`, `GIGGY_STT_WS_URL`, `OZONETEL_API_KEY`, `OZONETEL_STREAM_WS_URL`, `PORT` | `npm run live:smoke -- --only=ozonetel` |
| `palantir-foundry` | Data Platform | https://www.palantir.com/docs/foundry/api/ | `FOUNDRY_HOSTNAME`, `FOUNDRY_TOKEN`, `FOUNDRY_ONTOLOGY_RID`, `GIGGY_WEBHOOK_SECRET` | `npm run live:smoke -- --only=palantir-foundry` |

Phase 4 exit check:
- CCaaS: AudioHook, Lambda/KVS, IVA/Studio, or CloudAgent handshake succeeds, audio round-trips cleanly, and agent-handoff/disconnect events terminate cleanly.
- Palantir Foundry: Ontology REST API v2 search, retrieval, and action execution succeed against a non-production ontology RID.

## Total Coverage Reconciliation

| Phase | Count | Integration IDs |
| --- | --- | --- |
| Phase 1 | 7 | `zapier`, `n8n`, `make`, `groq-cloud`, `together-ai`, `sambanova-cloud`, `cloudflare-workers` |
| Phase 2 | 6 | `twilio`, `telnyx`, `vonage`, `plivo`, `sip-trunking`, `exotel` |
| Phase 3 | 18 | `hubspot`, `salesforce`, `zoho`, `pipedrive`, `monday`, `jotform`, `zendesk`, `servicenow`, `asana`, `airtable`, `stripe`, `shopify`, `supabase`, `slack`, `mailchimp`, `calendly`, `calcom`, `docusign` |
| Phase 4 | 6 | `genesys`, `amazon-connect`, `five9`, `nice`, `ozonetel`, `palantir-foundry` |
| **Total** | **37** | All 37 entries in `integrations.json` |

## Updating Status After Qualification

1. Re-run `npm run check` to confirm zero regressions in catalog validation, secret auditing, and unit tests.
2. Update the single integration's `status` field in `integrations.json` from `"contract-tested"` to `"live-verified"` (or `"partner-listed"` once publicly approved).
3. Attach the redacted smoke log and portal verification timestamp in the pull request description.
4. Confirm zero em dashes, zero banned words, and canonical terminology before merging.
