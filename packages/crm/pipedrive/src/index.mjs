import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createPipedriveToolKit({
  apiToken = process.env.PIPEDRIVE_API_TOKEN || '',
  baseUrl = process.env.PIPEDRIVE_BASE_URL || 'https://api.pipedrive.com/api/v2',
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const headers = () => ({
    'x-api-token': apiToken,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'pipedrive_find_person',
      description: 'Search for a Person in Pipedrive by name, email, or phone.',
      inputSchema: {
        type: 'object',
        properties: {
          term: { type: 'string', description: 'Search term' },
          limit: { type: 'number', description: 'Maximum results to return' }
        },
        required: ['term']
      },
      async execute({ term, limit = 10 }) {
        const params = new URLSearchParams({ term, limit: String(limit) });
        return providerFetch(
          `${cleanBase}/persons/search?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'pipedrive_create_deal',
      description: 'Create a new Deal in Pipedrive.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Deal title' },
          value: { type: 'number', description: 'Deal value' },
          currency: { type: 'string', description: 'Currency code (e.g. USD)' },
          person_id: { type: 'number', description: 'Associated Person ID' },
          org_id: { type: 'number', description: 'Associated Organization ID' }
        },
        required: ['title']
      },
      async execute({ title, value, currency, person_id, org_id }) {
        return providerFetch(
          `${cleanBase}/deals`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              title,
              ...(value !== undefined ? { value } : {}),
              ...(currency ? { currency } : {}),
              ...(person_id !== undefined ? { person_id } : {}),
              ...(org_id !== undefined ? { org_id } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'pipedrive_add_call_activity',
      description: 'Log a call activity in Pipedrive.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Call subject' },
          note: { type: 'string', description: 'Call notes or summary' },
          deal_id: { type: 'number', description: 'Associated Deal ID' },
          person_id: { type: 'number', description: 'Associated Person ID' },
          done: { type: 'boolean', description: 'Whether the call is completed' }
        },
        required: ['subject']
      },
      async execute({ subject, note, deal_id, person_id, done = true }) {
        return providerFetch(
          `${cleanBase}/activities`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              subject,
              type: 'call',
              done,
              ...(note ? { note } : {}),
              ...(deal_id !== undefined ? { deal_id } : {}),
              ...(person_id !== undefined ? { person_id } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'pipedrive_add_note',
      description: 'Add a note to a Deal or Person in Pipedrive.',
      inputSchema: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'Note content' },
          deal_id: { type: 'number', description: 'Associated Deal ID' },
          person_id: { type: 'number', description: 'Associated Person ID' }
        },
        required: ['content']
      },
      async execute({ content, deal_id, person_id }) {
        return providerFetch(
          `${cleanBase}/notes`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              content,
              ...(deal_id !== undefined ? { deal_id } : {}),
              ...(person_id !== undefined ? { person_id } : {})
            })
          },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      return providerFetch(
        `${cleanBase}/activities`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            subject: `Giggy Call: ${sessionId}`,
            type: 'call',
            done: true,
            note: payload.summary || `Giggy voice session ${sessionId} completed.`,
            ...(payload.metadata?.deal_id !== undefined ? { deal_id: payload.metadata.deal_id } : {}),
            ...(payload.metadata?.person_id !== undefined ? { person_id: payload.metadata.person_id } : {})
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/pipedrive',
    version: '1.0.0',
    provider: 'pipedrive',
    tools,
    webhookHandlers
  });
}
