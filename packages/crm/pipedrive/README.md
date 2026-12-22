# @giggy-integrations/pipedrive

Giggy Voice Agent integration toolkit for the Pipedrive API v2.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `pipedrive_find_person` — Search for a person record by name, email, or phone.
- `pipedrive_create_deal` — Create a new deal in Pipedrive.
- `pipedrive_add_call_activity` — Log a call activity on a deal or person.
- `pipedrive_add_note` — Add a note to a deal or person.

## Environment Variables

- `PIPEDRIVE_API_TOKEN` — Pipedrive API token.
- `PIPEDRIVE_BASE_URL` — API base URL (default `https://api.pipedrive.com/api/v2`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createPipedriveToolKit } from '@giggy-integrations/pipedrive';

const kit = createPipedriveToolKit({ apiToken: process.env.PIPEDRIVE_API_TOKEN });
const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'pipedrive_find_person', arguments: { term: 'Ada' } }
});
```
