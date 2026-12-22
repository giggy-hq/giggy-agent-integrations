import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

const REGION_BASE_URLS = {
  us: 'https://www.zohoapis.com/crm/v6',
  eu: 'https://www.zohoapis.eu/crm/v6',
  in: 'https://www.zohoapis.in/crm/v6'
};

export function createZohoToolKit({
  accessToken = process.env.ZOHO_ACCESS_TOKEN || '',
  region = process.env.ZOHO_REGION || 'us',
  fetchImpl = globalThis.fetch
} = {}) {
  const normalizedRegion = String(region).toLowerCase();
  const baseUrl = REGION_BASE_URLS[normalizedRegion];
  if (!baseUrl) {
    throw new Error(`Unsupported Zoho region: ${region}. Use one of: us, eu, in`);
  }

  const headers = () => ({
    authorization: `Zoho-oauthtoken ${accessToken}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'zoho_search_records',
      description: 'Search Zoho CRM records in a module by criteria, email, phone, or keyword.',
      inputSchema: {
        type: 'object',
        properties: {
          module: { type: 'string', description: 'Zoho module name (e.g. Leads, Contacts, Deals)' },
          criteria: { type: 'string', description: 'Zoho search criteria expression' },
          email: { type: 'string', description: 'Filter by email address' },
          phone: { type: 'string', description: 'Filter by phone number' },
          word: { type: 'string', description: 'Free-text search word' }
        },
        required: ['module']
      },
      async execute({ module, criteria, email, phone, word }) {
        const params = new URLSearchParams();
        if (criteria) params.set('criteria', criteria);
        else if (email) params.set('email', email);
        else if (phone) params.set('phone', phone);
        else if (word) params.set('word', word);
        else throw new Error('Provide one of criteria, email, phone, or word');
        return providerFetch(
          `${baseUrl}/${encodeURIComponent(module)}/search?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zoho_upsert_lead',
      description: 'Upsert a Lead record in Zoho CRM.',
      inputSchema: {
        type: 'object',
        properties: {
          last_name: { type: 'string', description: 'Lead last name' },
          first_name: { type: 'string', description: 'Lead first name' },
          company: { type: 'string', description: 'Lead company' },
          email: { type: 'string', description: 'Lead email address' },
          phone: { type: 'string', description: 'Lead phone number' },
          duplicate_check_fields: { type: 'array', description: 'Fields used for duplicate check (default ["Email"])' }
        },
        required: ['last_name']
      },
      async execute({ last_name, first_name, company, email, phone, duplicate_check_fields = ['Email'] }) {
        return providerFetch(
          `${baseUrl}/Leads/upsert`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              data: [
                {
                  Last_Name: last_name,
                  ...(first_name ? { First_Name: first_name } : {}),
                  ...(company ? { Company: company } : {}),
                  ...(email ? { Email: email } : {}),
                  ...(phone ? { Phone: phone } : {})
                }
              ],
              duplicate_check_fields
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zoho_log_call',
      description: 'Log a call record in Zoho CRM.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Call subject' },
          call_type: { type: 'string', description: 'Inbound or Outbound' },
          call_duration: { type: 'string', description: 'Call duration (e.g. 02:30)' },
          description: { type: 'string', description: 'Call summary or notes' },
          who_id: { type: 'string', description: 'Related Contact or Lead ID' }
        },
        required: ['subject', 'call_type']
      },
      async execute({ subject, call_type, call_duration, description, who_id }) {
        return providerFetch(
          `${baseUrl}/Calls`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              data: [
                {
                  Subject: subject,
                  Call_Type: call_type,
                  ...(call_duration ? { Call_Duration: call_duration } : {}),
                  ...(description ? { Description: description } : {}),
                  ...(who_id ? { Who_Id: who_id } : {})
                }
              ]
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'zoho_update_deal',
      description: 'Update an existing Deal in Zoho CRM.',
      inputSchema: {
        type: 'object',
        properties: {
          deal_id: { type: 'string', description: 'Zoho Deal ID' },
          stage: { type: 'string', description: 'Updated deal stage' },
          amount: { type: 'number', description: 'Updated deal amount' },
          description: { type: 'string', description: 'Updated deal description' }
        },
        required: ['deal_id']
      },
      async execute({ deal_id, stage, amount, description }) {
        return providerFetch(
          `${baseUrl}/Deals/${encodeURIComponent(deal_id)}`,
          {
            method: 'PUT',
            headers: headers(),
            body: JSON.stringify({
              data: [
                {
                  ...(stage ? { Stage: stage } : {}),
                  ...(amount !== undefined ? { Amount: amount } : {}),
                  ...(description ? { Description: description } : {})
                }
              ]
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
        `${baseUrl}/Calls`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            data: [
              {
                Subject: `Giggy Call: ${sessionId}`,
                Call_Type: payload.direction === 'outbound' ? 'Outbound' : 'Inbound',
                Description: payload.summary || `Giggy voice session ${sessionId} completed.`
              }
            ]
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/zoho',
    version: '1.0.0',
    provider: 'zoho',
    tools,
    webhookHandlers
  });
}
