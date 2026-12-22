# @giggy-integrations/zendesk

Giggy Voice Agent integration toolkit for the Zendesk Support API v2.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `zendesk_get_ticket` — Retrieve a Zendesk ticket by ID.
- `zendesk_search_tickets` — Search Zendesk tickets using Zendesk search query syntax.
- `zendesk_create_ticket` — Create a new support ticket.
- `zendesk_add_comment` — Add a public or internal comment to an existing ticket.

## Environment Variables

- `ZENDESK_SUBDOMAIN` — Zendesk account subdomain.
- `ZENDESK_EMAIL` — Agent email used for API token auth.
- `ZENDESK_API_TOKEN` — Zendesk API token.
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createZendeskToolKit } from '@giggy-integrations/zendesk';

const kit = createZendeskToolKit({
  subdomain: process.env.ZENDESK_SUBDOMAIN,
  email: process.env.ZENDESK_EMAIL,
  apiToken: process.env.ZENDESK_API_TOKEN
});

const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'zendesk_get_ticket', arguments: { ticket_id: 101 } }
});
```
