# @giggy-integrations/palantir-foundry

Giggy Voice Agent integration toolkit for the Palantir Foundry Ontology REST API v2.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `foundry_search_objects` — Search Ontology objects of a given type using a structured filter.
- `foundry_get_object` — Retrieve a single Ontology object by object type and primary key.
- `foundry_execute_action` — Apply an Ontology action with parameters.

## Environment Variables

- `FOUNDRY_HOSTNAME` — Foundry stack hostname (e.g. `your-stack.palantirfoundry.com`).
- `FOUNDRY_TOKEN` — Foundry bearer token.
- `FOUNDRY_ONTOLOGY_RID` — Target Ontology RID.
- `GIGGY_WEBHOOK_SECRET` — HMAC-SHA256 secret used to verify Giggy webhooks.

## Usage

```js
import { createPalantirFoundryToolKit } from '@giggy-integrations/palantir-foundry';

const kit = createPalantirFoundryToolKit({
  hostname: process.env.FOUNDRY_HOSTNAME,
  token: process.env.FOUNDRY_TOKEN,
  ontologyRid: process.env.FOUNDRY_ONTOLOGY_RID
});

const tools = kit.listOpenAITools();
const rpcRes = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'foundry_get_object', arguments: { object_type: 'Customer', primary_key: 'cust_1' } }
});
```
