import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createCalcomToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('calcom API v2 tools execute via mocked fetch', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('/slots/available')) {
      return mockResponse({ status: 'success', data: { slots: { '2026-12-23': [{ time: '2026-12-23T14:00:00Z' }] } } });
    }
    if (url.endsWith('/bookings')) {
      return mockResponse({ status: 'success', data: { uid: 'bk_123', status: 'accepted' } });
    }
    if (url.endsWith('/reschedule')) {
      return mockResponse({ status: 'success', data: { uid: 'bk_124', status: 'accepted' } });
    }
    if (url.endsWith('/cancel')) {
      return mockResponse({ status: 'success', data: { uid: 'bk_124', status: 'cancelled' } });
    }
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createCalcomToolKit({ apiKey: 'calcom_test_placeholder', fetchImpl });

  const slots = await kit.callTool('calcom_get_slots', {
    eventTypeId: 101,
    startTime: '2026-12-23T00:00:00Z',
    endTime: '2026-12-24T00:00:00Z'
  });
  assert.equal(slots.ok, true);
  assert.ok(slots.data.slots['2026-12-23'].length === 1);

  const created = await kit.callTool('calcom_create_booking', {
    eventTypeId: 101,
    start: '2026-12-23T14:00:00Z',
    attendeeName: 'Ada Lovelace',
    attendeeEmail: 'ada@example.com'
  });
  assert.equal(created.ok, true);
  assert.equal(created.data.uid, 'bk_123');

  const rescheduled = await kit.callTool('calcom_reschedule_booking', {
    bookingUid: 'bk_123',
    start: '2026-12-24T14:00:00Z',
    reschedulingReason: 'Conflict'
  });
  assert.equal(rescheduled.ok, true);
  assert.equal(rescheduled.data.uid, 'bk_124');

  const cancelled = await kit.callTool('calcom_cancel_booking', { bookingUid: 'bk_124' });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.data.status, 'cancelled');
});

test('calcom validation, MCP tools/call, and signed webhook', async () => {
  const fetchImpl = async () => mockResponse({ status: 'success', data: { uid: 'bk_999', status: 'cancelled' } });
  const kit = createCalcomToolKit({ apiKey: 'calcom_test_placeholder', fetchImpl });

  const bad = await kit.callTool('calcom_create_booking', { eventTypeId: 'not-a-number', start: '2026-12-23T14:00:00Z', attendeeName: 'A', attendeeEmail: 'a@b.com' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /number/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'calcom_cancel_booking', arguments: { bookingUid: 'bk_999' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).status, 'cancelled');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_cc_1' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.recorded, true);
});
