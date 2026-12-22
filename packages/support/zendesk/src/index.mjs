import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createZendeskToolKit({
  subdomain = process.env.ZENDESK_SUBDOMAIN || 'example',
  email = process.env.ZENDESK_EMAIL || '',
  apiToken = process.env.ZENDESK_API_TOKEN || '',
  fetchImpl = globalThis.fetch
} = {}) {
  const baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
  const auth = Buffer.from(`${email}/token:${apiToken}`).toString('base64');
  const headers = () => ({
    authorization: `Basic ${auth}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'zendesk_get_ticket',
      description: 'Fetch a Zendesk support ticket by numeric ID.',
      inputSchema: {
        type: 'object',
        properties: {
          ticket_id: { type: 'number', description: 'Zendesk ticket ID' }
        },
        required: ['ticket_id']
      },
      async execute({ ticket_id }) {
        return providerFetch(
          `${baseUrl}/tickets/${encodeURIComponent(ticket_id)}.json`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zendesk_search_tickets',
      description: 'Search Zendesk tickets using a query string.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Zendesk search query (e.g. type:ticket status:open)' }
        },
        required: ['query']
      },
      async execute({ query }) {
        const params = new URLSearchParams({ query });
        return providerFetch(
          `${baseUrl}/search.json?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zendesk_create_ticket',
      description: 'Create a new Zendesk support ticket.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Ticket subject' },
          body: { type: 'string', description: 'Initial comment body' },
          priority: { type: 'string', description: 'Ticket priority (low, normal, high, urgent)' },
          requester_email: { type: 'string', description: 'Optional requester email' }
        },
        required: ['subject', 'body']
      },
      async execute({ subject, body, priority, requester_email }) {
        return providerFetch(
          `${baseUrl}/tickets.json`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              ticket: {
                subject,
                comment: { body },
                ...(priority ? { priority } : {}),
                ...(requester_email ? { requester: { email: requester_email } } : {})
              }
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zendesk_add_comment',
      description: 'Add a comment to an existing Zendesk ticket.',
      inputSchema: {
        type: 'object',
        properties: {
          ticket_id: { type: 'number', description: 'Zendesk ticket ID' },
          body: { type: 'string', description: 'Comment text' },
          is_public: { type: 'boolean', description: 'Whether comment is visible to requester' }
        },
        required: ['ticket_id', 'body']
      },
      async execute({ ticket_id, body, is_public = false }) {
        return providerFetch(
          `${baseUrl}/tickets/${encodeURIComponent(ticket_id)}.json`,
          {
            method: 'PUT',
            headers: headers(),
            body: JSON.stringify({
              ticket: {
                comment: { body, public: is_public }
              }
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
      const summary = payload.summary || `Giggy voice session ${sessionId} completed.`;
      const ticketId = payload.metadata?.ticket_id;
      if (ticketId) {
        return providerFetch(
          `${baseUrl}/tickets/${encodeURIComponent(ticketId)}.json`,
          {
            method: 'PUT',
            headers: headers(),
            body: JSON.stringify({
              ticket: { comment: { body: `Giggy Call (${sessionId}): ${summary}`, public: false } }
            })
          },
          fetchImpl
        );
      }
      return providerFetch(
        `${baseUrl}/tickets.json`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            ticket: {
              subject: `Giggy Voice Session: ${sessionId}`,
              comment: { body: summary }
            }
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/zendesk',
    version: '1.0.0',
    provider: 'zendesk',
    tools,
    webhookHandlers
  });
}
