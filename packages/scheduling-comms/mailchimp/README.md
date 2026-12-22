# @giggy-integrations/mailchimp

Mailchimp Marketing API v3 integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `mailchimp_upsert_member` — Add or update an audience member (`PUT /3.0/lists/{list_id}/members/{hash}`).
- `mailchimp_tag_member` — Add active/inactive tags to an audience member.
- `mailchimp_get_member` — Retrieve a member record by email address.

## Environment Variables

- `MAILCHIMP_API_KEY` — Mailchimp API key.
- `MAILCHIMP_SERVER_PREFIX` — Data center prefix (e.g. `us1`, `us21`).
- `MAILCHIMP_DEFAULT_LIST_ID` — Optional default Mailchimp audience/list ID.
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createMailchimpToolKit } from '@giggy-integrations/mailchimp';

const kit = createMailchimpToolKit({
  apiKey: process.env.MAILCHIMP_API_KEY,
  serverPrefix: process.env.MAILCHIMP_SERVER_PREFIX,
  defaultListId: process.env.MAILCHIMP_DEFAULT_LIST_ID
});

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'mailchimp_get_member', arguments: { email: 'ada@example.com' } }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
