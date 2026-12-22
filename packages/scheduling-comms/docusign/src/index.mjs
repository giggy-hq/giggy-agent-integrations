import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createDocusignToolKit({
  accessToken = process.env.DOCUSIGN_ACCESS_TOKEN,
  accountId = process.env.DOCUSIGN_ACCOUNT_ID,
  basePath = process.env.DOCUSIGN_BASE_PATH || 'https://demo.docusign.net/restapi',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const accountBase = () => {
    if (!accessToken || !accountId) {
      throw new Error('DocuSign accessToken and accountId are required');
    }
    return `${basePath.replace(/\/$/, '')}/v2.1/accounts/${encodeURIComponent(accountId)}`;
  };

  const headers = (contentType) => {
    const h = { Authorization: `Bearer ${accessToken}` };
    if (contentType) h['Content-Type'] = contentType;
    return h;
  };

  const tools = [
    defineTool({
      name: 'docusign_list_templates',
      description: 'List DocuSign eSignature templates for the configured account.',
      inputSchema: {
        type: 'object',
        properties: {
          searchText: { type: 'string' },
          count: { type: 'number' }
        },
        required: []
      },
      execute: async ({ searchText, count = 20 }) => {
        const qs = new URLSearchParams({ count: String(count) });
        if (searchText) qs.set('search_text', searchText);
        const res = await providerFetch(
          `${accountBase()}/templates?${qs.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return { templates: res.envelopeTemplates || [] };
      }
    }),
    defineTool({
      name: 'docusign_create_envelope_from_template',
      description: 'Create and send (or save as draft) a DocuSign envelope from a template.',
      inputSchema: {
        type: 'object',
        properties: {
          templateId: { type: 'string' },
          emailSubject: { type: 'string' },
          signerEmail: { type: 'string' },
          signerName: { type: 'string' },
          roleName: { type: 'string' },
          status: { type: 'string' }
        },
        required: ['templateId', 'emailSubject', 'signerEmail', 'signerName']
      },
      execute: async ({
        templateId,
        emailSubject,
        signerEmail,
        signerName,
        roleName = 'Signer',
        status = 'sent'
      }) => {
        return providerFetch(
          `${accountBase()}/envelopes`,
          {
            method: 'POST',
            headers: headers('application/json'),
            body: JSON.stringify({
              templateId,
              emailSubject,
              status,
              templateRoles: [{ email: signerEmail, name: signerName, roleName }]
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'docusign_get_envelope_status',
      description: 'Get the current status of a DocuSign envelope by envelopeId.',
      inputSchema: {
        type: 'object',
        properties: {
          envelopeId: { type: 'string' }
        },
        required: ['envelopeId']
      },
      execute: async ({ envelopeId }) => {
        const res = await providerFetch(
          `${accountBase()}/envelopes/${encodeURIComponent(envelopeId)}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return {
          envelopeId: res.envelopeId || envelopeId,
          status: res.status,
          emailSubject: res.emailSubject,
          sentDateTime: res.sentDateTime,
          completedDateTime: res.completedDateTime
        };
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      return { recorded: true, sessionId: payload.session_id || null, provider: 'docusign' };
    }
  };

  return createToolKit({
    name: 'giggy-docusign-toolkit',
    version: '1.0.0',
    provider: 'docusign',
    tools,
    webhookHandlers
  });
}
