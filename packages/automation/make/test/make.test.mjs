import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAKE_EXAMPLE_REFERENCE,
  MAKE_REFERENCE,
  normalizeMakeWebhookPayload,
  buildMakeScenarioBlueprint,
  createMakeToolKit,
  signGiggyWebhook
} from '../src/index.mjs';

test('references giggy-examples/make and exportable blueprint JSON is valid', () => {
  assert.equal(MAKE_EXAMPLE_REFERENCE, 'giggy-examples/make');
  assert.equal(MAKE_REFERENCE.examplePath, 'giggy-examples/make');

  const filePath = path.resolve(import.meta.dirname, '..', 'make-voice-agent-blueprint.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.metadata.exampleReference, 'giggy-examples/make');
  assert.equal(raw.flow.length, 3);

  const built = buildMakeScenarioBlueprint({ scenarioName: 'Custom Scenario' });
  assert.equal(built.name, 'Custom Scenario');
});

test('createMakeToolKit triggers webhook, normalizes payloads, and verifies Giggy signature', async () => {
  let sentBody = null;
  const mockFetch = async (_url, init) => {
    sentBody = JSON.parse(init.body);
    return new Response('Accepted', { status: 200 });
  };

  const kit = createMakeToolKit({
    defaultWebhookUrl: 'https://hook.us1.make.com/mock_hook',
    fetchImpl: mockFetch
  });

  const norm = await kit.callTool('normalize_make_payload', {
    event: 'appointment.booked',
    sessionId: 'sess_m_1',
    summary: 'Friday at 2 PM'
  });
  assert.equal(norm.ok, true);
  assert.equal(norm.data.source, 'giggy-examples/make');

  const trig = await kit.callTool('trigger_make_webhook', {
    event: 'session.completed',
    sessionId: 'sess_m_2',
    summary: 'Completed onboarding'
  });
  assert.equal(trig.ok, true);
  assert.equal(sentBody.session_id, 'sess_m_2');
  assert.equal(sentBody.source, 'giggy-examples/make');

  const rawBody = JSON.stringify({ event: 'appointment.booked', session_id: 'sess_m_3' });
  const sig = signGiggyWebhook(rawBody, 'make-secret');
  const webhook = await kit.handleGiggyWebhook({
    rawBody,
    signatureHeader: `sha256=${sig}`,
    secret: 'make-secret'
  });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.event, 'appointment.booked');
});
