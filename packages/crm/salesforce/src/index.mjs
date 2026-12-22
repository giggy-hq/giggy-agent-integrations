import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

function escapeSoql(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function createSalesforceToolKit({
  instanceUrl = process.env.SALESFORCE_INSTANCE_URL || 'https://example.my.salesforce.com',
  accessToken = process.env.SALESFORCE_ACCESS_TOKEN || '',
  apiVersion = process.env.SALESFORCE_API_VERSION || 'v60.0',
  fetchImpl = globalThis.fetch
} = {}) {
  const baseUrl = `${instanceUrl.replace(/\/+$/, '')}/services/data/${apiVersion}`;
  const headers = () => ({
    authorization: `Bearer ${accessToken}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'salesforce_lookup_contact',
      description: 'Look up a Salesforce Contact by email, phone, or name using SOQL.',
      inputSchema: {
        type: 'object',
        properties: {
          email: { type: 'string', description: 'Contact email address' },
          phone: { type: 'string', description: 'Contact phone number' },
          name: { type: 'string', description: 'Contact full or partial name' }
        },
        required: []
      },
      async execute({ email, phone, name }) {
        const clauses = [];
        if (email) clauses.push(`Email = '${escapeSoql(email)}'`);
        if (phone) clauses.push(`Phone = '${escapeSoql(phone)}'`);
        if (name) clauses.push(`Name LIKE '%${escapeSoql(name)}%'`);
        if (clauses.length === 0) {
          throw new Error('Provide at least one of email, phone, or name');
        }
        const soql = `SELECT Id, FirstName, LastName, Email, Phone, AccountId FROM Contact WHERE ${clauses.join(' OR ')} LIMIT 10`;
        const url = `${baseUrl}/query?q=${encodeURIComponent(soql)}`;
        return providerFetch(url, { method: 'GET', headers: headers() }, fetchImpl);
      }
    }),
    defineTool({
      name: 'salesforce_create_lead',
      description: 'Create a new Lead record in Salesforce.',
      inputSchema: {
        type: 'object',
        properties: {
          last_name: { type: 'string', description: 'Lead last name' },
          company: { type: 'string', description: 'Lead company name' },
          first_name: { type: 'string', description: 'Lead first name' },
          email: { type: 'string', description: 'Lead email address' },
          phone: { type: 'string', description: 'Lead phone number' },
          description: { type: 'string', description: 'Optional notes' }
        },
        required: ['last_name', 'company']
      },
      async execute({ last_name, company, first_name, email, phone, description }) {
        return providerFetch(
          `${baseUrl}/sobjects/Lead`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              LastName: last_name,
              Company: company,
              ...(first_name ? { FirstName: first_name } : {}),
              ...(email ? { Email: email } : {}),
              ...(phone ? { Phone: phone } : {}),
              ...(description ? { Description: description } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'salesforce_create_case',
      description: 'Create a support Case record in Salesforce.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Case subject' },
          description: { type: 'string', description: 'Case details' },
          priority: { type: 'string', description: 'Case priority (Low, Medium, High)' },
          origin: { type: 'string', description: 'Case origin (default Phone)' },
          contact_id: { type: 'string', description: 'Associated Salesforce Contact Id' }
        },
        required: ['subject']
      },
      async execute({ subject, description, priority, origin = 'Phone', contact_id }) {
        return providerFetch(
          `${baseUrl}/sobjects/Case`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              Subject: subject,
              Origin: origin,
              ...(description ? { Description: description } : {}),
              ...(priority ? { Priority: priority } : {}),
              ...(contact_id ? { ContactId: contact_id } : {})
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'salesforce_log_call_activity',
      description: 'Log a voice call activity as a completed Salesforce Task.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Call subject line' },
          description: { type: 'string', description: 'Call summary or transcript excerpt' },
          who_id: { type: 'string', description: 'Contact or Lead Id' },
          what_id: { type: 'string', description: 'Account, Opportunity, or Case Id' },
          duration_seconds: { type: 'number', description: 'Call duration in seconds' }
        },
        required: ['subject']
      },
      async execute({ subject, description, who_id, what_id, duration_seconds }) {
        return providerFetch(
          `${baseUrl}/sobjects/Task`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              Subject: subject,
              TaskSubtype: 'Call',
              Status: 'Completed',
              ...(description ? { Description: description } : {}),
              ...(who_id ? { WhoId: who_id } : {}),
              ...(what_id ? { WhatId: what_id } : {}),
              ...(duration_seconds !== undefined ? { CallDurationInSeconds: duration_seconds } : {})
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
      return providerFetch(
        `${baseUrl}/sobjects/Task`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            Subject: `Giggy Call: ${sessionId}`,
            TaskSubtype: 'Call',
            Status: 'Completed',
            Description: summary,
            ...(payload.metadata?.who_id ? { WhoId: payload.metadata.who_id } : {}),
            ...(payload.metadata?.what_id ? { WhatId: payload.metadata.what_id } : {}),
            ...(typeof payload.duration_seconds === 'number'
              ? { CallDurationInSeconds: payload.duration_seconds }
              : {})
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/salesforce',
    version: '1.0.0',
    provider: 'salesforce',
    tools,
    webhookHandlers
  });
}
