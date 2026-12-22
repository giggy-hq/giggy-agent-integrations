import {
  defineTool,
  createToolKit,
  providerFetch,
  signGiggyWebhook,
  verifyGiggyWebhook,
  validateInput
} from '@giggy-integrations/core-tools';

export const N8N_COMMUNITY_NODE = 'n8n-nodes-giggy';
export const N8N_REFERENCE = Object.freeze({
  packageName: N8N_COMMUNITY_NODE,
  blueprintFile: 'n8n-voice-agent-workflow.json',
  platform: 'n8n'
});

export function buildN8nWorkflowBlueprint({
  name = 'Giggy Voice Agent - External Brain & Webhook Workflow',
  webhookPath = 'giggy-voice-agent'
} = {}) {
  return {
    name,
    nodes: [
      {
        id: 'webhook-trigger',
        name: 'Giggy Webhook Trigger',
        type: 'n8n-nodes-base.webhook',
        typeVersion: 2,
        position: [240, 300],
        parameters: { httpMethod: 'POST', path: webhookPath, responseMode: 'responseNode' }
      },
      {
        id: 'giggy-node',
        name: 'Giggy Speech Action (n8n-nodes-giggy)',
        type: `${N8N_COMMUNITY_NODE}.giggy`,
        typeVersion: 1,
        position: [560, 300],
        parameters: { resource: 'voiceAgent', operation: 'respond' }
      },
      {
        id: 'respond-webhook',
        name: 'Respond to Giggy',
        type: 'n8n-nodes-base.respondToWebhook',
        typeVersion: 1,
        position: [840, 300],
        parameters: { respondWith: 'json' }
      }
    ],
    connections: {
      'Giggy Webhook Trigger': {
        main: [[{ node: 'Giggy Speech Action (n8n-nodes-giggy)', type: 'main', index: 0 }]]
      },
      'Giggy Speech Action (n8n-nodes-giggy)': {
        main: [[{ node: 'Respond to Giggy', type: 'main', index: 0 }]]
      }
    },
    meta: {
      communityNode: N8N_COMMUNITY_NODE,
      templateSource: '@giggy-integrations/n8n'
    }
  };
}

export function createN8nToolKit({
  defaultWebhookUrl = process.env.N8N_WEBHOOK_URL,
  webhookToken = process.env.N8N_WEBHOOK_TOKEN,
  fetchImpl = globalThis.fetch
} = {}) {
  const buildHeaders = () => ({
    'content-type': 'application/json',
    ...(webhookToken ? { authorization: `Bearer ${webhookToken}` } : {})
  });

  const tools = [
    defineTool({
      name: 'trigger_n8n_webhook',
      description: 'Forward a Giggy Voice Agent event payload to an n8n Webhook node.',
      inputSchema: {
        type: 'object',
        properties: {
          webhookUrl: { type: 'string' },
          event: { type: 'string' },
          sessionId: { type: 'string' },
          transcript: { type: 'string' }
        },
        required: ['event']
      },
      async execute(args) {
        const target = args.webhookUrl || defaultWebhookUrl;
        if (!target) throw new Error('webhookUrl or defaultWebhookUrl is required');
        const payload = {
          event: args.event,
          session_id: args.sessionId || null,
          transcript: args.transcript || '',
          community_node: N8N_COMMUNITY_NODE,
          timestamp: new Date().toISOString()
        };
        const response = await providerFetch(
          target,
          { method: 'POST', headers: buildHeaders(), body: JSON.stringify(payload) },
          fetchImpl
        );
        return { delivered: true, target, payload, response };
      }
    }),
    defineTool({
      name: 'send_external_brain_callback',
      description: 'Send a structured External Brain spoken reply back to an n8n callback URL.',
      inputSchema: {
        type: 'object',
        properties: {
          callbackUrl: { type: 'string' },
          sessionId: { type: 'string' },
          reply: { type: 'string' }
        },
        required: ['callbackUrl', 'reply']
      },
      async execute(args) {
        const payload = {
          session_id: args.sessionId || null,
          reply: args.reply,
          source: N8N_COMMUNITY_NODE
        };
        const response = await providerFetch(
          args.callbackUrl,
          { method: 'POST', headers: buildHeaders(), body: JSON.stringify(payload) },
          fetchImpl
        );
        return { ok: true, response };
      }
    }),
    defineTool({
      name: 'get_workflow_blueprint',
      description: 'Return an exportable n8n workflow blueprint referencing n8n-nodes-giggy.',
      inputSchema: {
        type: 'object',
        properties: {
          webhookPath: { type: 'string' }
        },
        required: []
      },
      async execute(args) {
        return buildN8nWorkflowBlueprint({ webhookPath: args.webhookPath });
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => ({
      forwarded: true,
      event: 'session.completed',
      communityNode: N8N_COMMUNITY_NODE,
      sessionId: payload.session_id || null
    }),
    'call.escalated': async (payload) => ({
      forwarded: true,
      event: 'call.escalated',
      communityNode: N8N_COMMUNITY_NODE,
      sessionId: payload.session_id || null
    }),
    '*': async (payload) => ({
      forwarded: true,
      event: payload.event || 'unknown',
      communityNode: N8N_COMMUNITY_NODE
    })
  };

  return createToolKit({
    name: '@giggy-integrations/n8n',
    version: '1.0.0',
    provider: 'n8n',
    tools,
    webhookHandlers
  });
}

export { signGiggyWebhook, verifyGiggyWebhook, validateInput };
