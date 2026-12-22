import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { resolvePackageTarget, ALLOWED_PACKAGES } from './start-integration.mjs';
import { buildProvisioningPlan } from './livekit-sip-provision.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const provisionScript = path.join(__dirname, 'livekit-sip-provision.mjs');

test('resolvePackageTarget accepts allowlisted external-brain, toolkit, and library-only packages', () => {
  const groq = resolvePackageTarget('@giggy-integrations/groq-cloud');
  assert.equal(groq.kind, 'external-brain');
  assert.equal(groq.factoryExport, 'createGroqBrainServer');

  const stripe = resolvePackageTarget('@giggy-integrations/stripe');
  assert.equal(stripe.kind, 'toolkit');
  assert.equal(stripe.factoryExport, 'createStripeToolKit');

  const twilio = resolvePackageTarget('@giggy-integrations/twilio');
  assert.equal(twilio.kind, 'library-only');

  assert.equal(ALLOWED_PACKAGES.size, 37);
});

test('resolvePackageTarget rejects empty, unknown, and path-traversal values', () => {
  assert.throws(() => resolvePackageTarget(''), /INTEGRATION_PACKAGE is required/);
  assert.throws(() => resolvePackageTarget('@giggy-integrations/does-not-exist'), /Unsupported INTEGRATION_PACKAGE/);
  assert.throws(() => resolvePackageTarget('../packages/payments/stripe'), /Unsupported INTEGRATION_PACKAGE/);
  assert.throws(() => resolvePackageTarget('node:fs'), /Unsupported INTEGRATION_PACKAGE/);
});

test('buildProvisioningPlan builds valid configs and redacts auth_password', () => {
  const plan = buildProvisioningPlan({
    SIP_PHONE_NUMBERS: '+14155550101,+14155550102',
    SIP_OUTBOUND_ADDRESS: 'sip.example.com',
    SIP_TRANSPORT: 'tls',
    SIP_AUTH_USERNAME: 'carrier-user',
    SIP_AUTH_PASSWORD: 'super-secret-password'
  });

  assert.deepEqual(plan.inboundTrunk.trunk.numbers, ['+14155550101', '+14155550102']);
  assert.equal(plan.inboundTrunk.trunk.auth_password, '<redacted>');
  assert.equal(plan.outboundTrunk.trunk.auth_password, '<redacted>');
  assert.equal(plan.outboundTrunk.trunk.transport, 'tls');
  assert.equal(plan.dispatchRule.rule.name, 'giggy-dispatch-rule');
});

test('livekit-sip-provision.mjs --dry-run exits 0 and prints valid JSON', () => {
  const output = execFileSync(process.execPath, [provisionScript, '--dry-run'], {
    encoding: 'utf8'
  });
  const parsed = JSON.parse(output);
  assert.equal(parsed.mode, 'dry-run');
  assert.ok(parsed.inboundTrunk?.trunk?.name);
  assert.ok(parsed.outboundTrunk?.trunk?.address);
  assert.ok(parsed.dispatchRule?.rule?.rule?.dispatchRuleIndividual);
});
