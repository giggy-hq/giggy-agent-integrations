# @giggy-integrations/zapier

Giggy Voice Agent Zapier webhook trigger and action templates, linking to the existing `giggy-examples/zapier` integration (App ID `253603`).

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Related Existing Integration

- Directory: `giggy-examples/zapier`
- Zapier App ID: `253603`

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ZAPIER_WEBHOOK_URL` | For live triggers | — | Default Zapier Catch Hook URL |
| `ZAPIER_APP_ID` | No | `253603` | Giggy Zapier App ID |
| `GIGGY_WEBHOOK_SECRET` | Recommended | — | HMAC-SHA256 secret for `x-giggy-signature` |
| `PORT` | No | `8790` | HTTP server port |

## Usage

```js
import { createZapierToolKit } from '@giggy-integrations/zapier';

const kit = createZapierToolKit({
  defaultWebhookUrl: process.env.ZAPIER_WEBHOOK_URL
});

const server = kit.createHttpServer({
  webhookSecret: process.env.GIGGY_WEBHOOK_SECRET
});
server.listen(Number(process.env.PORT || 8790));
```

## Tools

- `trigger_zap_webhook` — POST a normalized Giggy Voice Agent event to a Zapier Catch Hook URL
- `subscribe_zap_hook` — Register a REST Hook subscription for a Giggy event type
- `unsubscribe_zap_hook` — Remove a REST Hook subscription by ID
- `normalize_giggy_event` — Convert a raw Giggy event into Zapier-flat trigger fields

## Tests

```bash
npm test
```
