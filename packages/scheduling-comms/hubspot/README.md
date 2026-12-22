# @giggy-integrations/hubspot

HubSpot CRM v3 integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `hubspot_search_contacts` — Search contacts by email or query string.
- `hubspot_upsert_contact` — Create or update a contact by email.
- `hubspot_create_ticket` — Create a support ticket optionally associated with a contact.
- `hubspot_log_call_engagement` — Log a voice call engagement optionally associated with a contact.
- `hubspot_update_deal` — Update deal properties by `dealId`.

## Environment Variables

- `HUBSPOT_ACCESS_TOKEN` — HubSpot Private App access token.
- `HUBSPOT_API_BASE_URL` — Optional override (default `https://api.hubapi.com`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createHubspotToolKit } from '@giggy-integrations/hubspot';

const kit = createHubspotToolKit({ accessToken: process.env.HUBSPOT_ACCESS_TOKEN });

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'hubspot_search_contacts', arguments: { email: 'ada@example.com' } }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
