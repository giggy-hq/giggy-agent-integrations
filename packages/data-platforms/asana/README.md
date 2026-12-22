# @giggy-integrations/asana

Giggy Voice Agent integration toolkit for the Asana REST API v1.0.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `asana_list_tasks` — List tasks in an Asana project.
- `asana_create_task` — Create a new task in Asana.
- `asana_update_task` — Update fields on an existing task.
- `asana_add_comment` — Add a comment story to a task.

## Environment Variables

- `ASANA_ACCESS_TOKEN` — Asana personal access token or OAuth token.
- `ASANA_BASE_URL` — API base URL (default `https://app.asana.com/api/1.0`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createAsanaToolKit } from '@giggy-integrations/asana';

const kit = createAsanaToolKit({ accessToken: process.env.ASANA_ACCESS_TOKEN });
const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'asana_list_tasks', arguments: { project_gid: '120001' } }
});
```
