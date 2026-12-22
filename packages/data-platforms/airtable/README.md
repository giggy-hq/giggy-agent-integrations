# @giggy-integrations/airtable

Giggy Voice Agent integration toolkit for the Airtable Web API v0.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `airtable_query_records` — Query records from an Airtable table with optional `filter_by_formula`.
- `airtable_create_record` — Create a new record in an Airtable table.
- `airtable_update_record` — Update fields on an existing record by `record_id`.

## Environment Variables

- `AIRTABLE_API_KEY` — Airtable personal access token.
- `AIRTABLE_BASE_ID` — Default Airtable base ID.
- `AIRTABLE_BASE_URL` — API base URL (default `https://api.airtable.com/v0`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createAirtableToolKit } from '@giggy-integrations/airtable';

const kit = createAirtableToolKit({
  apiKey: process.env.AIRTABLE_API_KEY,
  baseId: process.env.AIRTABLE_BASE_ID
});

const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'airtable_query_records', arguments: { table: 'Contacts' } }
});
```
