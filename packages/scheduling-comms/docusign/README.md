# @giggy-integrations/docusign

DocuSign eSignature REST API v2.1 integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `docusign_list_templates` — List available eSignature templates in the account.
- `docusign_create_envelope_from_template` — Create and optionally send an envelope from a template.
- `docusign_get_envelope_status` — Retrieve the current status of an envelope.

## Environment Variables

- `DOCUSIGN_ACCESS_TOKEN` — DocuSign OAuth bearer token.
- `DOCUSIGN_ACCOUNT_ID` — DocuSign API Account ID.
- `DOCUSIGN_BASE_PATH` — REST base path (default `https://demo.docusign.net/restapi`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createDocusignToolKit } from '@giggy-integrations/docusign';

const kit = createDocusignToolKit({
  accessToken: process.env.DOCUSIGN_ACCESS_TOKEN,
  accountId: process.env.DOCUSIGN_ACCOUNT_ID
});

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'docusign_list_templates', arguments: {} }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
