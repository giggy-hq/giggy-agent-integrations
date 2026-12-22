import {
  defineTool,
  createToolKit,
  providerFetch,
  signGiggyWebhook,
  verifyGiggyWebhook,
  validateInput
} from '@giggy-integrations/core-tools';

export const ZAPIER_APP_ID = '253603';
export const ZAPIER_APP_REFERENCE = Object.freeze({
  appId: ZAPIER_APP_ID,
  examplePath: 'giggy-examples/zapier',
  platform: 'zapier'
});

export function normalizeZapierSubscription(input = {}) {
  return {
    id: input.id || `sub_${Date.now()}`,
    targetUrl: String(input.targetUrl || input.hookUrl || '').trim(),
    event: String(input.event || 'session.completed').trim(),
    appId: ZAPIER_APP_ID,
    active: input.active !== false
  };
}

export function normalizeZapierTriggerPayload(event = {}) {
  const sessionId = event.session_id || event.sessionId || event.call_id || null;
  return {
    id: event.id || `${event.event || 'session.completed'}:${sessionId || 'unknown'}`,
    event: event.event || 'session.completed',
    session_id: sessionId,
    agent_id: event.agent_id || event.agentId || null,
    caller_number: event.caller_number || event.from || null,
    transcript: typeof event.transcript === 'string' ? event.transcript : '',
    summary: typeof event.summary === 'string' ? event.summary : '',
    duration_seconds: typeof event.duration_seconds === 'number' ? event.duration_seconds : 0,
    timestamp: event.timestamp || new Date().toISOString(),
    zapier_app_id: ZAPIER_APP_ID
  };
}

export function createZapierToolKit({
  defaultWebhookUrl = process.env.ZAPIER_WEBHOOK_URL,
  fetchImpl = globalThis.fetch,
  subscriptions = new Map()
} = {}) {
  const tools = [
    defineTool({
      name: 'trigger_zap_webhook',
      description: 'Send a normalized Giggy Voice Agent payload to a Zapier Catch Hook URL.',
      inputSchema: {
        type: 'object',
        properties: {
          webhookUrl: { type: 'string' },
          event: { type: 'string' },
          sessionId: { type: 'string' },
          summary: { type: 'string' },
          transcript: { type: 'string' }
        },
        required: ['event']
      },
      async execute(args) {
        const target = args.webhookUrl || defaultWebhookUrl;
        if (!target) {
          throw new Error('webhookUrl or defaultWebhookUrl is required');
        }
        const payload = normalizeZapierTriggerPayload({
          event: args.event,
          session_id: args.sessionId,
          summary: args.summary,
          transcript: args.transcript
        });
        const response = await providerFetch(
          target,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload)
          },
          fetchImpl
        );
        return { delivered: true, target, payload, response };
      }
    }),
    defineTool({
      name: 'subscribe_zap_hook',
      description: 'Register a Zapier REST Hook subscription for Giggy Voice Agent events.',
      inputSchema: {
        type: 'object',
        properties: {
          targetUrl: { type: 'string' },
          event: { type: 'string' }
        },
        required: ['targetUrl']
      },
      async execute(args) {
        const sub = normalizeZapierSubscription(args);
        subscriptions.set(sub.id, sub);
        return sub;
      }
    }),
    defineTool({
      name: 'unsubscribe_zap_hook',
      description: 'Remove an existing Zapier REST Hook subscription by ID.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      },
      async execute(args) {
        const removed = subscriptions.delete(args.id);
        return { id: args.id, removed };
      }
    }),
    defineTool({
      name: 'normalize_giggy_event',
      description: 'Normalize a Giggy Voice Agent webhook event into Zapier trigger fields.',
      inputSchema: {
        type: 'object',
        properties: {
          event: { type: 'string' },
          sessionId: { type: 'string' },
          callerNumber: { type: 'string' },
          summary: { type: 'string' },
          transcript: { type: 'string' }
        },
        required: ['event']
      },
      async execute(args) {
        return normalizeZapierTriggerPayload({
          event: args.event,
          session_id: args.sessionId,
          caller_number: args.callerNumber,
          summary: args.summary,
          transcript: args.transcript
        });
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => normalizeZapierTriggerPayload(payload),
    'call.started': async (payload) => normalizeZapierTriggerPayload(payload),
    'tool.invoked': async (payload) => normalizeZapierTriggerPayload(payload),
    '*': async (payload) => normalizeZapierTriggerPayload(payload)
  };

  return createToolKit({
    name: '@giggy-integrations/zapier',
    version: '1.0.0',
    provider: 'zapier',
    tools,
    webhookHandlers
  });
}

export { signGiggyWebhook, verifyGiggyWebhook, validateInput };
