import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createHubspotToolKit({
  accessToken = process.env.HUBSPOT_ACCESS_TOKEN,
  apiBaseUrl = process.env.HUBSPOT_API_BASE_URL || 'https://api.hubapi.com',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');
  const headers = (contentType = 'application/json') => {
    if (!accessToken) throw new Error('HubSpot accessToken is required');
    const h = { Authorization: `Bearer ${accessToken}` };
    if (contentType) h['Content-Type'] = contentType;
    return h;
  };

  const searchContacts = async ({ email, query, limit = 5 }) => {
    const body = {
      limit,
      properties: ['email', 'firstname', 'lastname', 'phone', 'company']
    };
    if (email) {
      body.filterGroups = [
        { filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }
      ];
    } else if (query) {
      body.query = query;
    }
    const res = await providerFetch(
      `${baseUrl}/crm/v3/objects/contacts/search`,
      { method: 'POST', headers: headers(), body: JSON.stringify(body) },
      fetchImpl
    );
    return { contacts: res.results || [] };
  };

  const logCall = async ({ title, body, direction = 'INBOUND', durationMs = 0, status = 'COMPLETED', contactId }) => {
    const payload = {
      properties: {
        hs_timestamp: new Date().toISOString(),
        hs_call_title: title,
        hs_call_body: body,
        hs_call_direction: direction,
        hs_call_duration: String(durationMs),
        hs_call_status: status
      }
    };
    if (contactId) {
      payload.associations = [
        {
          to: { id: String(contactId) },
          types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 194 }]
        }
      ];
    }
    return providerFetch(
      `${baseUrl}/crm/v3/objects/calls`,
      { method: 'POST', headers: headers(), body: JSON.stringify(payload) },
      fetchImpl
    );
  };

  const tools = [
    defineTool({
      name: 'hubspot_search_contacts',
      description: 'Search HubSpot CRM v3 contacts by email or keyword query.',
      inputSchema: {
        type: 'object',
        properties: {
          email: { type: 'string' },
          query: { type: 'string' },
          limit: { type: 'number' }
        },
        required: []
      },
      execute: searchContacts
    }),
    defineTool({
      name: 'hubspot_upsert_contact',
      description: 'Create or update a HubSpot contact matched by email address.',
      inputSchema: {
        type: 'object',
        properties: {
          email: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          phone: { type: 'string' },
          company: { type: 'string' },
          properties: { type: 'object' }
        },
        required: ['email']
      },
      execute: async ({ email, firstName, lastName, phone, company, properties = {} }) => {
        const merged = { ...properties, email };
        if (firstName !== undefined) merged.firstname = firstName;
        if (lastName !== undefined) merged.lastname = lastName;
        if (phone !== undefined) merged.phone = phone;
        if (company !== undefined) merged.company = company;

        const existing = await searchContacts({ email, limit: 1 });
        if (existing.contacts.length > 0) {
          const contactId = existing.contacts[0].id;
          const updated = await providerFetch(
            `${baseUrl}/crm/v3/objects/contacts/${encodeURIComponent(contactId)}`,
            { method: 'PATCH', headers: headers(), body: JSON.stringify({ properties: merged }) },
            fetchImpl
          );
          return { action: 'updated', contact: updated };
        }
        const created = await providerFetch(
          `${baseUrl}/crm/v3/objects/contacts`,
          { method: 'POST', headers: headers(), body: JSON.stringify({ properties: merged }) },
          fetchImpl
        );
        return { action: 'created', contact: created };
      }
    }),
    defineTool({
      name: 'hubspot_create_ticket',
      description: 'Create a HubSpot support ticket.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          content: { type: 'string' },
          hsPipeline: { type: 'string' },
          hsPipelineStage: { type: 'string' },
          priority: { type: 'string' },
          contactId: { type: 'string' }
        },
        required: ['subject']
      },
      execute: async ({ subject, content = '', hsPipeline = '0', hsPipelineStage = '1', priority = 'MEDIUM', contactId }) => {
        const payload = {
          properties: {
            subject,
            content,
            hs_pipeline: hsPipeline,
            hs_pipeline_stage: hsPipelineStage,
            hs_ticket_priority: priority
          }
        };
        if (contactId) {
          payload.associations = [
            {
              to: { id: String(contactId) },
              types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 16 }]
            }
          ];
        }
        return providerFetch(
          `${baseUrl}/crm/v3/objects/tickets`,
          { method: 'POST', headers: headers(), body: JSON.stringify(payload) },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'hubspot_log_call_engagement',
      description: 'Log a completed voice call engagement in HubSpot CRM v3.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          body: { type: 'string' },
          direction: { type: 'string' },
          durationMs: { type: 'number' },
          status: { type: 'string' },
          contactId: { type: 'string' }
        },
        required: ['title', 'body']
      },
      execute: logCall
    }),
    defineTool({
      name: 'hubspot_update_deal',
      description: 'Update properties on a HubSpot CRM v3 deal.',
      inputSchema: {
        type: 'object',
        properties: {
          dealId: { type: 'string' },
          properties: { type: 'object' }
        },
        required: ['dealId', 'properties']
      },
      execute: async ({ dealId, properties }) => {
        return providerFetch(
          `${baseUrl}/crm/v3/objects/deals/${encodeURIComponent(dealId)}`,
          { method: 'PATCH', headers: headers(), body: JSON.stringify({ properties }) },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      const logged = await logCall({
        title: `Giggy Voice Session ${payload.session_id || payload.sessionId || ''}`.trim(),
        body: payload.summary || 'Session completed.',
        durationMs: typeof payload.duration_seconds === 'number' ? payload.duration_seconds * 1000 : 0,
        contactId: payload.contact_id || payload.contactId
      });
      return { logged: true, callId: logged.id || null };
    }
  };

  return createToolKit({
    name: 'giggy-hubspot-toolkit',
    version: '1.0.0',
    provider: 'hubspot',
    tools,
    webhookHandlers
  });
}
