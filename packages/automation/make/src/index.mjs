import {
  defineTool,
  createToolKit,
  providerFetch,
  signGiggyWebhook,
  verifyGiggyWebhook,
  validateInput
} from '@giggy-integrations/core-tools';

export const MAKE_EXAMPLE_REFERENCE = 'giggy-examples/make';
export const MAKE_REFERENCE = Object.freeze({
  examplePath: MAKE_EXAMPLE_REFERENCE,
  blueprintFile: 'make-voice-agent-blueprint.json',
  platform: 'make'
});

export function normalizeMakeWebhookPayload(event = {}) {
  return {
    event: event.event || 'session.completed',
    session_id: event.session_id || event.sessionId || null,
    agent_id: event.agent_id || event.agentId || null,
    caller_number: event.caller_number || event.callerNumber || null,
    summary: typeof event.summary === 'string' ? event.summary : '',
    transcript: typeof event.transcript === 'string' ? event.transcript : '',
    timestamp: event.timestamp || new Date().toISOString(),
    source: MAKE_EXAMPLE_REFERENCE
  };
}

export function buildMakeScenarioBlueprint({
  scenarioName = 'Giggy Voice Agent - Post-Call Webhook Scenario',
  hookName = 'giggy_voice_agent_events'
} = {}) {
  return {
    name: scenarioName,
    flow: [
      {
        id: 1,
        module: 'gateway:CustomWebHook',
        version: 1,
        parameters: { hook: hookName },
        mapper: {}
      },
      {
        id: 2,
        module: 'util:SetVariables',
        version: 1,
        parameters: {},
        mapper: {
          variables: [
            { name: 'event', scope: 'roundtrip', value: '{{1.event}}' },
            { name: 'session_id', scope: 'roundtrip', value: '{{1.session_id}}' },
            { name: 'summary', scope: 'roundtrip', value: '{{1.summary}}' }
          ]
        }
      },
      {
        id: 3,
        module: 'gateway:WebhookRespond',
        version: 1,
        parameters: {},
        mapper: {
          status: '200',
          body: '{"ok":true,"event":"{{2.event}}","session_id":"{{2.session_id}}"}'
        }
      }
    ],
    metadata: {
      version: 1,
      exampleReference: MAKE_EXAMPLE_REFERENCE,
      templateSource: '@giggy-integrations/make'
    }
  };
}

export function createMakeToolKit({
  defaultWebhookUrl = process.env.MAKE_WEBHOOK_URL,
  fetchImpl = globalThis.fetch
} = {}) {
  const tools = [
    defineTool({
      name: 'trigger_make_webhook',
      description: 'Send a normalized Giggy Voice Agent event to a Make Custom Webhook URL.',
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
        if (!target) throw new Error('webhookUrl or defaultWebhookUrl is required');
        const payload = normalizeMakeWebhookPayload(args);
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
      name: 'normalize_make_payload',
      description: 'Normalize a raw Giggy Voice Agent event into flat Make scenario fields.',
      inputSchema: {
        type: 'object',
        properties: {
          event: { type: 'string' },
          sessionId: { type: 'string' },
          callerNumber: { type: 'string' },
          summary: { type: 'string' }
        },
        required: ['event']
      },
      async execute(args) {
        return normalizeMakeWebhookPayload(args);
      }
    }),
    defineTool({
      name: 'get_make_blueprint',
      description: 'Return an exportable Make scenario blueprint referencing giggy-examples/make.',
      inputSchema: {
        type: 'object',
        properties: {
          scenarioName: { type: 'string' },
          hookName: { type: 'string' }
        },
        required: []
      },
      async execute(args) {
        return buildMakeScenarioBlueprint(args);
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => normalizeMakeWebhookPayload(payload),
    'appointment.booked': async (payload) => normalizeMakeWebhookPayload(payload),
    '*': async (payload) => normalizeMakeWebhookPayload(payload)
  };

  return createToolKit({
    name: '@giggy-integrations/make',
    version: '1.0.0',
    provider: 'make',
    tools,
    webhookHandlers
  });
}

export { signGiggyWebhook, verifyGiggyWebhook, validateInput };
