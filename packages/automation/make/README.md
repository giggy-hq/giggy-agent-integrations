# @giggy-integrations/make

Giggy Voice Agent Make scenario blueprint and webhook adapter, linking to the existing `giggy-examples/make` integration.

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Related Existing Integration

- Directory: `giggy-examples/make`
- Exportable scenario blueprint: [`make-voice-agent-blueprint.json`](./make-voice-agent-blueprint.json)

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MAKE_WEBHOOK_URL` | For live triggers | — | Default Make Custom Webhook URL |
| `MAKE_EXAMPLE_REFERENCE` | No | `giggy-examples/make` | Reference path to existing Make example |
| `GIGGY_WEBHOOK_SECRET` | Recommended | — | HMAC-SHA256 secret for `x-giggy-signature` |
| `PORT` | No | `8792` | HTTP server port |

## Usage

```js
import { createMakeToolKit, buildMakeScenarioBlueprint } from '@giggy-integrations/make';

const kit = createMakeToolKit({
  defaultWebhookUrl: process.env.MAKE_WEBHOOK_URL
});

const blueprint = buildMakeScenarioBlueprint({
  scenarioName: 'Giggy Voice Agent Follow-Up'
});
```

## Tools

- `trigger_make_webhook` — POST a normalized Giggy Voice Agent event to a Make Custom Webhook
- `normalize_make_payload` — Convert a raw Giggy event into flat Make scenario fields
- `get_make_blueprint` — Return the exportable Make scenario blueprint JSON

## Tests

```bash
npm test
```
