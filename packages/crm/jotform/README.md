# @giggy-integrations/jotform

Giggy Voice Agent integration toolkit for Jotform inbound webhooks and REST API.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Exports & Tools

- `createJotformToolKit(options)` — Returns a `@giggy-integrations/core-tools` toolkit.
- `parseJotformWebhookToAgentContext(payload)` — Normalizes a Jotform webhook payload (`rawRequest` JSON string or `answers` object) into structured Giggy Voice Agent context.
- `jotform_get_submission` — Fetch a single Jotform submission by `submission_id`.
- `jotform_list_form_submissions` — List submissions for a given `form_id`.

## Environment Variables

- `JOTFORM_API_KEY` — Jotform API key.
- `JOTFORM_BASE_URL` — API base URL (default `https://api.jotform.com`).
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createJotformToolKit, parseJotformWebhookToAgentContext } from '@giggy-integrations/jotform';

const agentContext = parseJotformWebhookToAgentContext(jotformWebhookPayload);
const kit = createJotformToolKit({ apiKey: process.env.JOTFORM_API_KEY });
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'jotform_get_submission', arguments: { submission_id: '5551234' } }
});
```
