import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createAirtableToolKit({
  apiKey = process.env.AIRTABLE_API_KEY || '',
  baseId = process.env.AIRTABLE_BASE_ID || 'appExampleBaseId',
  baseUrl = process.env.AIRTABLE_BASE_URL || 'https://api.airtable.com/v0',
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanBase = `${baseUrl.replace(/\/+$/, '')}/${encodeURIComponent(baseId)}`;
  const headers = () => ({
    authorization: `Bearer ${apiKey}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'airtable_query_records',
      description: 'List or filter records from an Airtable table.',
      inputSchema: {
        type: 'object',
        properties: {
          table: { type: 'string', description: 'Table name or ID' },
          filter_by_formula: { type: 'string', description: 'Optional Airtable formula filter' },
          max_records: { type: 'number', description: 'Maximum records to return' }
        },
        required: ['table']
      },
      async execute({ table, filter_by_formula, max_records = 25 }) {
        const params = new URLSearchParams({ maxRecords: String(max_records) });
        if (filter_by_formula) params.set('filterByFormula', filter_by_formula);
        return providerFetch(
          `${cleanBase}/${encodeURIComponent(table)}?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'airtable_create_record',
      description: 'Create a new record in an Airtable table.',
      inputSchema: {
        type: 'object',
        properties: {
          table: { type: 'string', description: 'Table name or ID' },
          fields: { type: 'object', description: 'Record field values map' }
        },
        required: ['table', 'fields']
      },
      async execute({ table, fields }) {
        return providerFetch(
          `${cleanBase}/${encodeURIComponent(table)}`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ fields })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'airtable_update_record',
      description: 'Update an existing record in an Airtable table.',
      inputSchema: {
        type: 'object',
        properties: {
          table: { type: 'string', description: 'Table name or ID' },
          record_id: { type: 'string', description: 'Airtable record ID' },
          fields: { type: 'object', description: 'Fields to update' }
        },
        required: ['table', 'record_id', 'fields']
      },
      async execute({ table, record_id, fields }) {
        return providerFetch(
          `${cleanBase}/${encodeURIComponent(table)}/${encodeURIComponent(record_id)}`,
          {
            method: 'PATCH',
            headers: headers(),
            body: JSON.stringify({ fields })
          },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      const table = payload.metadata?.table || 'CallLogs';
      const recordId = payload.metadata?.record_id;
      const fields = {
        SessionId: sessionId,
        Summary: payload.summary || `Giggy voice session ${sessionId} completed.`
      };
      if (recordId) {
        return providerFetch(
          `${cleanBase}/${encodeURIComponent(table)}/${encodeURIComponent(recordId)}`,
          { method: 'PATCH', headers: headers(), body: JSON.stringify({ fields }) },
          fetchImpl
        );
      }
      return providerFetch(
        `${cleanBase}/${encodeURIComponent(table)}`,
        { method: 'POST', headers: headers(), body: JSON.stringify({ fields }) },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/airtable',
    version: '1.0.0',
    provider: 'airtable',
    tools,
    webhookHandlers
  });
}
