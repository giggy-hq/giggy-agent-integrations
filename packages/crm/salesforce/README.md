# @giggy-integrations/salesforce

Giggy Voice Agent integration toolkit for the Salesforce REST API.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `salesforce_lookup_contact` — Look up a Contact via SOQL by `email`, `phone`, or `name`.
- `salesforce_create_lead` — Create a Salesforce Lead record.
- `salesforce_create_case` — Create a Salesforce Case record.
- `salesforce_log_call_activity` — Log a completed call as a Salesforce Task (`TaskSubtype: 'Call'`).

## Environment Variables

- `SALESFORCE_INSTANCE_URL` — Salesforce instance URL (e.g. `https://your-instance.my.salesforce.com`).
- `SALESFORCE_ACCESS_TOKEN` — OAuth bearer access token.
- `SALESFORCE_API_VERSION` — REST API version (default `v60.0`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createSalesforceToolKit } from '@giggy-integrations/salesforce';

const kit = createSalesforceToolKit({
  instanceUrl: process.env.SALESFORCE_INSTANCE_URL,
  accessToken: process.env.SALESFORCE_ACCESS_TOKEN
});

// OpenAI function tools (External Brain / LiveKit / Pipecat)
const openaiTools = kit.listOpenAITools();

// MCP JSON-RPC
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'salesforce_lookup_contact', arguments: { email: 'ada@example.com' } }
});

// Signed Giggy post-session webhook
const webhookRes = await kit.handleGiggyWebhook({
  rawBody,
  signatureHeader,
  secret: process.env.GIGGY_WEBHOOK_SECRET
});
```
