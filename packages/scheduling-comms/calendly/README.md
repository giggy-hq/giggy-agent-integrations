# @giggy-integrations/calendly

Calendly API v2 integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `calendly_list_event_types` — List event types for a Calendly user URI.
- `calendly_get_available_times` — Fetch open slots for an event type within a time window.
- `calendly_create_scheduling_link` — Create a single-use or multi-use scheduling link.
- `calendly_list_scheduled_events` — List scheduled events for a user URI.

## Environment Variables

- `CALENDLY_ACCESS_TOKEN` — Calendly personal access token or OAuth bearer token.
- `CALENDLY_USER_URI` — Default Calendly user URI.
- `CALENDLY_API_BASE_URL` — Optional override (default `https://api.calendly.com`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createCalendlyToolKit } from '@giggy-integrations/calendly';

const kit = createCalendlyToolKit({
  accessToken: process.env.CALENDLY_ACCESS_TOKEN,
  userUri: process.env.CALENDLY_USER_URI
});

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'calendly_list_event_types', arguments: {} }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
