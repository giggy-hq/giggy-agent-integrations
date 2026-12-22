import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createCalcomToolKit({
  apiKey = process.env.CALCOM_API_KEY,
  apiBaseUrl = process.env.CALCOM_API_BASE_URL || 'https://api.cal.com/v2',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');
  const headers = (version, contentType) => {
    if (!apiKey) throw new Error('Cal.com apiKey is required');
    const h = {
      Authorization: `Bearer ${apiKey}`,
      'cal-api-version': version
    };
    if (contentType) h['Content-Type'] = contentType;
    return h;
  };

  const tools = [
    defineTool({
      name: 'calcom_get_slots',
      description: 'Fetch available booking slots from Cal.com API v2.',
      inputSchema: {
        type: 'object',
        properties: {
          eventTypeId: { type: 'number' },
          startTime: { type: 'string' },
          endTime: { type: 'string' },
          timeZone: { type: 'string' }
        },
        required: ['eventTypeId', 'startTime', 'endTime']
      },
      execute: async ({ eventTypeId, startTime, endTime, timeZone = 'UTC' }) => {
        const qs = new URLSearchParams({
          eventTypeId: String(eventTypeId),
          startTime,
          endTime,
          timeZone
        });
        const res = await providerFetch(
          `${baseUrl}/slots/available?${qs.toString()}`,
          { method: 'GET', headers: headers('2024-09-04') },
          fetchImpl
        );
        return res.data || res;
      }
    }),
    defineTool({
      name: 'calcom_create_booking',
      description: 'Create a booking in Cal.com API v2.',
      inputSchema: {
        type: 'object',
        properties: {
          eventTypeId: { type: 'number' },
          start: { type: 'string' },
          attendeeName: { type: 'string' },
          attendeeEmail: { type: 'string' },
          attendeeTimeZone: { type: 'string' },
          notes: { type: 'string' }
        },
        required: ['eventTypeId', 'start', 'attendeeName', 'attendeeEmail']
      },
      execute: async ({
        eventTypeId,
        start,
        attendeeName,
        attendeeEmail,
        attendeeTimeZone = 'UTC',
        notes
      }) => {
        const payload = {
          eventTypeId,
          start,
          attendee: {
            name: attendeeName,
            email: attendeeEmail,
            timeZone: attendeeTimeZone
          }
        };
        if (notes) payload.metadata = { notes };
        const res = await providerFetch(
          `${baseUrl}/bookings`,
          {
            method: 'POST',
            headers: headers('2024-08-13', 'application/json'),
            body: JSON.stringify(payload)
          },
          fetchImpl
        );
        return res.data || res;
      }
    }),
    defineTool({
      name: 'calcom_reschedule_booking',
      description: 'Reschedule an existing Cal.com booking by UID.',
      inputSchema: {
        type: 'object',
        properties: {
          bookingUid: { type: 'string' },
          start: { type: 'string' },
          reschedulingReason: { type: 'string' }
        },
        required: ['bookingUid', 'start']
      },
      execute: async ({ bookingUid, start, reschedulingReason }) => {
        const body = { start };
        if (reschedulingReason) body.reschedulingReason = reschedulingReason;
        const res = await providerFetch(
          `${baseUrl}/bookings/${encodeURIComponent(bookingUid)}/reschedule`,
          {
            method: 'POST',
            headers: headers('2024-08-13', 'application/json'),
            body: JSON.stringify(body)
          },
          fetchImpl
        );
        return res.data || res;
      }
    }),
    defineTool({
      name: 'calcom_cancel_booking',
      description: 'Cancel an existing Cal.com booking by UID.',
      inputSchema: {
        type: 'object',
        properties: {
          bookingUid: { type: 'string' },
          cancellationReason: { type: 'string' }
        },
        required: ['bookingUid']
      },
      execute: async ({ bookingUid, cancellationReason }) => {
        const body = {};
        if (cancellationReason) body.cancellationReason = cancellationReason;
        const res = await providerFetch(
          `${baseUrl}/bookings/${encodeURIComponent(bookingUid)}/cancel`,
          {
            method: 'POST',
            headers: headers('2024-08-13', 'application/json'),
            body: JSON.stringify(body)
          },
          fetchImpl
        );
        return res.data || res;
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      return { recorded: true, sessionId: payload.session_id || null, provider: 'calcom' };
    }
  };

  return createToolKit({
    name: 'giggy-calcom-toolkit',
    version: '1.0.0',
    provider: 'calcom',
    tools,
    webhookHandlers
  });
}
