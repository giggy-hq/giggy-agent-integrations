# @giggy-integrations/monday

Giggy Voice Agent integration toolkit for the Monday.com GraphQL API v2.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `monday_query_items` — Query items from a Monday.com board using GraphQL.
- `monday_create_item` — Create an item on a board with optional column values.
- `monday_update_columns` — Update multiple column values on an existing item.
- `monday_add_update` — Add a text update/comment to an existing item.

## Environment Variables

- `MONDAY_API_TOKEN` — Monday.com API token.
- `MONDAY_API_ENDPOINT` — GraphQL endpoint (default `https://api.monday.com/v2`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createMondayToolKit } from '@giggy-integrations/monday';

const kit = createMondayToolKit({ apiToken: process.env.MONDAY_API_TOKEN });
const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'monday_query_items', arguments: { board_id: '123456' } }
});
```
