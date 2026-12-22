# @giggy-integrations/servicenow

Giggy Voice Agent integration toolkit for the ServiceNow Table API.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `servicenow_get_incident` — Retrieve an incident by `sys_id` or `number`.
- `servicenow_create_incident` — Create a new incident record.
- `servicenow_update_incident` — Update an existing incident by `sys_id`.
- `servicenow_lookup_user` — Look up a user in `sys_user` by email, user name, or phone.

## Environment Variables

- `SERVICENOW_INSTANCE_URL` — ServiceNow instance URL.
- `SERVICENOW_USERNAME` — Username for Basic Auth.
- `SERVICENOW_PASSWORD` — Password for Basic Auth.
- `SERVICENOW_BEARER_TOKEN` — Optional OAuth bearer token (takes precedence over Basic Auth).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createServiceNowToolKit } from '@giggy-integrations/servicenow';

const kit = createServiceNowToolKit({
  instanceUrl: process.env.SERVICENOW_INSTANCE_URL,
  username: process.env.SERVICENOW_USERNAME,
  password: process.env.SERVICENOW_PASSWORD
});

const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'servicenow_get_incident', arguments: { number: 'INC0010001' } }
});
```
