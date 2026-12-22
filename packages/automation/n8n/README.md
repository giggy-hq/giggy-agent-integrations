# @giggy-integrations/n8n

Giggy Voice Agent n8n webhook trigger and External Brain workflow blueprint, linking to the verified community node `n8n-nodes-giggy`.

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Related Existing Integration

- Verified n8n community node: `n8n-nodes-giggy`
- Exportable workflow blueprint: [`n8n-voice-agent-workflow.json`](./n8n-voice-agent-workflow.json)

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `N8N_WEBHOOK_URL` | For live triggers | — | Target n8n Webhook node URL |
| `N8N_WEBHOOK_TOKEN` | No | — | Optional Bearer token sent to n8n |
| `GIGGY_WEBHOOK_SECRET` | Recommended | — | HMAC-SHA256 secret for `x-giggy-signature` |
| `PORT` | No | `8791` | HTTP server port |

## Usage

```js
import { createN8nToolKit, buildN8nWorkflowBlueprint } from '@giggy-integrations/n8n';

const kit = createN8nToolKit({
  defaultWebhookUrl: process.env.N8N_WEBHOOK_URL,
  webhookToken: process.env.N8N_WEBHOOK_TOKEN
});

const blueprint = buildN8nWorkflowBlueprint({
  webhookPath: 'giggy-voice-agent'
});
```

## Tools

- `trigger_n8n_webhook` — Forward a Giggy Voice Agent event to an n8n Webhook node
- `send_external_brain_callback` — Return a spoken reply payload to an n8n External Brain response node
- `get_workflow_blueprint` — Return the exportable n8n workflow JSON referencing `n8n-nodes-giggy`

## Tests

```bash
npm test
```
