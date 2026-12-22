import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createCalendlyToolKit({
  accessToken = process.env.CALENDLY_ACCESS_TOKEN,
  userUri = process.env.CALENDLY_USER_URI,
  apiBaseUrl = process.env.CALENDLY_API_BASE_URL || 'https://api.calendly.com',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');
  const headers = (contentType) => {
    if (!accessToken) throw new Error('Calendly accessToken is required');
    const h = { Authorization: `Bearer ${accessToken}` };
    if (contentType) h['Content-Type'] = contentType;
    return h;
  };

  const tools = [
    defineTool({
      name: 'calendly_list_event_types',
      description: 'List available Calendly event types for a user.',
      inputSchema: {
        type: 'object',
        properties: {
          userUri: { type: 'string' },
          active: { type: 'boolean' }
        },
        required: []
      },
      execute: async (args) => {
        const user = args.userUri || userUri;
        if (!user) throw new Error('Calendly userUri is required');
        const qs = new URLSearchParams({ user });
        if (args.active !== undefined) qs.set('active', String(args.active));
        const res = await providerFetch(
          `${baseUrl}/event_types?${qs.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return { eventTypes: res.collection || [] };
      }
    }),
    defineTool({
      name: 'calendly_get_available_times',
      description: 'Get available booking times for a Calendly event type.',
      inputSchema: {
        type: 'object',
        properties: {
          eventTypeUri: { type: 'string' },
          startTime: { type: 'string' },
          endTime: { type: 'string' }
        },
        required: ['eventTypeUri', 'startTime', 'endTime']
      },
      execute: async ({ eventTypeUri, startTime, endTime }) => {
        const qs = new URLSearchParams({
          event_type: eventTypeUri,
          start_time: startTime,
          end_time: endTime
        });
        const res = await providerFetch(
          `${baseUrl}/event_type_available_times?${qs.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return { availableTimes: res.collection || [] };
      }
    }),
    defineTool({
      name: 'calendly_create_scheduling_link',
      description: 'Create a single-use or multi-use Calendly scheduling link.',
      inputSchema: {
        type: 'object',
        properties: {
          ownerUri: { type: 'string' },
          maxEventCount: { type: 'number' },
          ownerType: { type: 'string' }
        },
        required: ['ownerUri']
      },
      execute: async ({ ownerUri, maxEventCount = 1, ownerType = 'EventType' }) => {
        const res = await providerFetch(
          `${baseUrl}/scheduling_links`,
          {
            method: 'POST',
            headers: headers('application/json'),
            body: JSON.stringify({
              max_event_count: maxEventCount,
              owner: ownerUri,
              owner_type: ownerType
            })
          },
          fetchImpl
        );
        return res.resource || res;
      }
    }),
    defineTool({
      name: 'calendly_list_scheduled_events',
      description: 'List scheduled Calendly events for a user.',
      inputSchema: {
        type: 'object',
        properties: {
          userUri: { type: 'string' },
          minStartTime: { type: 'string' },
          maxStartTime: { type: 'string' },
          status: { type: 'string' }
        },
        required: []
      },
      execute: async (args) => {
        const user = args.userUri || userUri;
        if (!user) throw new Error('Calendly userUri is required');
        const qs = new URLSearchParams({ user });
        if (args.minStartTime) qs.set('min_start_time', args.minStartTime);
        if (args.maxStartTime) qs.set('max_start_time', args.maxStartTime);
        if (args.status) qs.set('status', args.status);
        const res = await providerFetch(
          `${baseUrl}/scheduled_events?${qs.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
        return { events: res.collection || [] };
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      return { recorded: true, sessionId: payload.session_id || null, provider: 'calendly' };
    }
  };

  return createToolKit({
    name: 'giggy-calendly-toolkit',
    version: '1.0.0',
    provider: 'calendly',
    tools,
    webhookHandlers
  });
}
