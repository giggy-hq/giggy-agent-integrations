# @giggy-integrations/zoho

Giggy Voice Agent integration toolkit for Zoho CRM API v6 with region-aware endpoints (`us`, `eu`, `in`).

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `zoho_search_records` — Search records in a Zoho CRM module by criteria or word.
- `zoho_upsert_lead` — Upsert a Lead record in Zoho CRM.
- `zoho_log_call` — Log a call activity in Zoho CRM.
- `zoho_update_deal` — Update fields on an existing Deal record.

## Environment Variables

- `ZOHO_ACCESS_TOKEN` — Zoho OAuth access token.
- `ZOHO_REGION` — Region key: `us`, `eu`, or `in` (default `us`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createZohoToolKit } from '@giggy-integrations/zoho';

const kit = createZohoToolKit({
  accessToken: process.env.ZOHO_ACCESS_TOKEN,
  region: process.env.ZOHO_REGION || 'us'
});

const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'zoho_search_records', arguments: { module: 'Leads', email: 'ada@example.com' } }
});
```
