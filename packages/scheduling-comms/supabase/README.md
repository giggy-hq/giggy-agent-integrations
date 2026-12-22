# @giggy-integrations/supabase

Supabase PostgREST & pgvector RAG integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `supabase_query_table` — Query rows from a PostgREST table with optional select, filter, and limit.
- `supabase_insert_row` — Insert a row into a PostgREST table.
- `supabase_match_knowledge` — Call a pgvector RPC (`match_documents` by default) for RAG retrieval.

## Environment Variables

- `SUPABASE_URL` — Project URL (e.g. `https://example-project.supabase.co`).
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key for server-side requests.
- `SUPABASE_SESSION_LOG_TABLE` — Table used by the `session.completed` logger (default `giggy_sessions`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createSupabaseToolKit } from '@giggy-integrations/supabase';

const kit = createSupabaseToolKit({
  url: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY
});

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'supabase_query_table', arguments: { table: 'contacts', limit: 5 } }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
