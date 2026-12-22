import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createCalendlyToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('calendly API v2 tools execute via mocked fetch', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('/event_types?')) {
      return mockResponse({ collection: [{ uri: 'https://api.calendly.com/event_types/1', name: 'Demo Call' }] });
    }
    if (url.includes('/event_type_available_times?')) {
      return mockResponse({ collection: [{ start_time: '2026-12-23T15:00:00Z', status: 'available' }] });
    }
    if (url.endsWith('/scheduling_links')) {
      return mockResponse({ resource: { booking_url: 'https://calendly.com/d/demo-123' } });
    }
    if (url.includes('/scheduled_events?')) {
      return mockResponse({ collection: [{ uri: 'https://api.calendly.com/scheduled_events/9', status: 'active' }] });
    }
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createCalendlyToolKit({
    accessToken: 'cal_test_placeholder',
    userUri: 'https://api.calendly.com/users/u1',
    fetchImpl
  });

  const types = await kit.callTool('calendly_list_event_types', { active: true });
  assert.equal(types.ok, true);
  assert.equal(types.data.eventTypes[0].name, 'Demo Call');

  const times = await kit.callTool('calendly_get_available_times', {
    eventTypeUri: 'https://api.calendly.com/event_types/1',
    startTime: '2026-12-23T00:00:00Z',
    endTime: '2026-12-24T00:00:00Z'
  });
  assert.equal(times.ok, true);
  assert.equal(times.data.availableTimes.length, 1);

  const link = await kit.callTool('calendly_create_scheduling_link', { ownerUri: 'https://api.calendly.com/event_types/1' });
  assert.equal(link.ok, true);
  assert.match(link.data.booking_url, /calendly\.com/);

  const events = await kit.callTool('calendly_list_scheduled_events', { status: 'active' });
  assert.equal(events.ok, true);
  assert.equal(events.data.events[0].status, 'active');
});

test('calendly validation, MCP tools/call, and signed webhook', async () => {
  const fetchImpl = async () => mockResponse({ resource: { booking_url: 'https://calendly.com/d/abc' } });
  const kit = createCalendlyToolKit({ accessToken: 'cal_test_placeholder', fetchImpl });

  const bad = await kit.callTool('calendly_create_scheduling_link', {});
  assert.equal(bad.ok, false);
  assert.match(bad.error, /ownerUri/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'calendly_create_scheduling_link', arguments: { ownerUri: 'https://api.calendly.com/event_types/1' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).booking_url, 'https://calendly.com/d/abc');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_cal_1' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.recorded, true);
});
