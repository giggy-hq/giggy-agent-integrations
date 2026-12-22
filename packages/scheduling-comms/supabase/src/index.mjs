import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createSupabaseToolKit({
  url = process.env.SUPABASE_URL,
  serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY,
  sessionLogTable = process.env.SUPABASE_SESSION_LOG_TABLE || 'giggy_sessions',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = (url || '').replace(/\/$/, '');
  const headers = (extra = {}) => {
    if (!baseUrl || !serviceRoleKey) {
      throw new Error('Supabase url and serviceRoleKey are required');
    }
    return {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...extra
    };
  };

  const insertRow = async (table, row) => {
    return providerFetch(
      `${baseUrl}/rest/v1/${encodeURIComponent(table)}`,
      {
        method: 'POST',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify(row)
      },
      fetchImpl
    );
  };

  const tools = [
    defineTool({
      name: 'supabase_query_table',
      description: 'Query rows from a Supabase PostgREST table.',
      inputSchema: {
        type: 'object',
        properties: {
          table: { type: 'string' },
          select: { type: 'string' },
          filter: { type: 'string' },
          limit: { type: 'number' }
        },
        required: ['table']
      },
      execute: async ({ table, select = '*', filter, limit = 20 }) => {
        const qs = new URLSearchParams({ select, limit: String(limit) });
        const suffix = filter ? `&${filter.replace(/^\?|^&/, '')}` : '';
        const rows = await providerFetch(
          `${baseUrl}/rest/v1/${encodeURIComponent(table)}?${qs.toString()}${suffix}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return { rows: Array.isArray(rows) ? rows : [rows] };
      }
    }),
    defineTool({
      name: 'supabase_insert_row',
      description: 'Insert a JSON row into a Supabase PostgREST table.',
      inputSchema: {
        type: 'object',
        properties: {
          table: { type: 'string' },
          row: { type: 'object' }
        },
        required: ['table', 'row']
      },
      execute: async ({ table, row }) => {
        const inserted = await insertRow(table, row);
        return { inserted };
      }
    }),
    defineTool({
      name: 'supabase_match_knowledge',
      description: 'Run pgvector similarity search via a Supabase RPC function.',
      inputSchema: {
        type: 'object',
        properties: {
          queryEmbedding: { type: 'array' },
          matchCount: { type: 'number' },
          matchThreshold: { type: 'number' },
          rpcName: { type: 'string' }
        },
        required: ['queryEmbedding']
      },
      execute: async ({
        queryEmbedding,
        matchCount = 5,
        matchThreshold = 0.75,
        rpcName = 'match_documents'
      }) => {
        const matches = await providerFetch(
          `${baseUrl}/rest/v1/rpc/${encodeURIComponent(rpcName)}`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              query_embedding: queryEmbedding,
              match_count: matchCount,
              match_threshold: matchThreshold
            })
          },
          fetchImpl
        );
        return { matches: Array.isArray(matches) ? matches : [] };
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      const record = {
        session_id: payload.session_id || payload.sessionId || null,
        summary: payload.summary || null,
        outcome: payload.outcome || null,
        payload
      };
      const inserted = await insertRow(sessionLogTable, record);
      return { logged: true, table: sessionLogTable, inserted };
    }
  };

  return createToolKit({
    name: 'giggy-supabase-toolkit',
    version: '1.0.0',
    provider: 'supabase',
    tools,
    webhookHandlers
  });
}
