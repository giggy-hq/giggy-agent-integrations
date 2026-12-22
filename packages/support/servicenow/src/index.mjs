import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createServiceNowToolKit({
  instanceUrl = process.env.SERVICENOW_INSTANCE_URL || 'https://example.service-now.com',
  username = process.env.SERVICENOW_USERNAME || '',
  password = process.env.SERVICENOW_PASSWORD || '',
  bearerToken = process.env.SERVICENOW_BEARER_TOKEN || '',
  fetchImpl = globalThis.fetch
} = {}) {
  const baseUrl = `${instanceUrl.replace(/\/+$/, '')}/api/now/table`;
  const headers = () => ({
    authorization: bearerToken
      ? `Bearer ${bearerToken}`
      : `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
    'content-type': 'application/json',
    accept: 'application/json'
  });

  const tools = [
    defineTool({
      name: 'servicenow_get_incident',
      description: 'Get a ServiceNow incident by sys_id or incident number.',
      inputSchema: {
        type: 'object',
        properties: {
          sys_id: { type: 'string', description: 'ServiceNow incident sys_id' },
          number: { type: 'string', description: 'Incident number (e.g. INC0010001)' }
        },
        required: []
      },
      async execute({ sys_id, number }) {
        if (sys_id) {
          return providerFetch(
            `${baseUrl}/incident/${encodeURIComponent(sys_id)}`,
            { method: 'GET', headers: headers() },
            fetchImpl
          );
        }
        if (number) {
          const params = new URLSearchParams({ sysparm_query: `number=${number}`, sysparm_limit: '1' });
          return providerFetch(
            `${baseUrl}/incident?${params.toString()}`,
            { method: 'GET', headers: headers() },
            fetchImpl
          );
        }
        throw new Error('Provide either sys_id or number');
      }
    }),
    defineTool({
      name: 'servicenow_create_incident',
      description: 'Create a new incident record in ServiceNow.',
      inputSchema: {
        type: 'object',
        properties: {
          short_description: { type: 'string', description: 'Brief incident summary' },
          description: { type: 'string', description: 'Detailed description' },
          caller_id: { type: 'string', description: 'Caller sys_id or username' },
          urgency: { type: 'string', description: 'Urgency (1=High, 2=Medium, 3=Low)' },
          impact: { type: 'string', description: 'Impact (1=High, 2=Medium, 3=Low)' }
        },
        required: ['short_description']
      },
      async execute({ short_description, description, caller_id, urgency, impact }) {
        return providerFetch(
          `${baseUrl}/incident`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              short_description,
              ...(description ? { description } : {}),
              ...(caller_id ? { caller_id } : {}),
              ...(urgency ? { urgency } : {}),
              ...(impact ? { impact } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'servicenow_update_incident',
      description: 'Update an existing ServiceNow incident by sys_id.',
      inputSchema: {
        type: 'object',
        properties: {
          sys_id: { type: 'string', description: 'ServiceNow incident sys_id' },
          state: { type: 'string', description: 'Incident state value' },
          work_notes: { type: 'string', description: 'Internal work notes to append' },
          comments: { type: 'string', description: 'Customer-visible comments to append' }
        },
        required: ['sys_id']
      },
      async execute({ sys_id, state, work_notes, comments }) {
        return providerFetch(
          `${baseUrl}/incident/${encodeURIComponent(sys_id)}`,
          {
            method: 'PATCH',
            headers: headers(),
            body: JSON.stringify({
              ...(state ? { state } : {}),
              ...(work_notes ? { work_notes } : {}),
              ...(comments ? { comments } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'servicenow_lookup_user',
      description: 'Look up a ServiceNow user in sys_user by email, user_name, or phone.',
      inputSchema: {
        type: 'object',
        properties: {
          email: { type: 'string', description: 'User email address' },
          user_name: { type: 'string', description: 'ServiceNow user_name' },
          phone: { type: 'string', description: 'User phone number' }
        },
        required: []
      },
      async execute({ email, user_name, phone }) {
        const clauses = [];
        if (email) clauses.push(`email=${email}`);
        if (user_name) clauses.push(`user_name=${user_name}`);
        if (phone) clauses.push(`phone=${phone}`);
        if (clauses.length === 0) {
          throw new Error('Provide at least one of email, user_name, or phone');
        }
        const params = new URLSearchParams({ sysparm_query: clauses.join('^OR'), sysparm_limit: '10' });
        return providerFetch(
          `${baseUrl}/sys_user?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      const summary = payload.summary || `Giggy voice session ${sessionId} completed.`;
      const sysId = payload.metadata?.incident_sys_id;
      if (sysId) {
        return providerFetch(
          `${baseUrl}/incident/${encodeURIComponent(sysId)}`,
          {
            method: 'PATCH',
            headers: headers(),
            body: JSON.stringify({ work_notes: `Giggy Call (${sessionId}): ${summary}` })
          },
          fetchImpl
        );
      }
      return providerFetch(
        `${baseUrl}/incident`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ short_description: `Giggy Voice Session: ${sessionId}`, description: summary })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/servicenow',
    version: '1.0.0',
    provider: 'servicenow',
    tools,
    webhookHandlers
  });
}
