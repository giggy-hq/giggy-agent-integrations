import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SMOKE_REGISTRY,
  runLiveSmoke,
  updateCatalogStatuses
} from './live-smoke.mjs';

const catalogPath = path.resolve(process.cwd(), 'integrations.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

test('SMOKE_REGISTRY covers all 37 IDs from integrations.json', () => {
  const catalogIds = catalog.integrations.map((entry) => entry.id).sort();
  const registryIds = SMOKE_REGISTRY.map((entry) => entry.id).sort();

  assert.equal(SMOKE_REGISTRY.length, 37);
  assert.equal(new Set(registryIds).size, 37);
  assert.deepEqual(registryIds, catalogIds);

  for (const entry of SMOKE_REGISTRY) {
    assert.ok([1, 2, 3, 4].includes(entry.phase), `Invalid phase for ${entry.id}`);
    assert.ok(Array.isArray(entry.requiredEnv) && entry.requiredEnv.length > 0, `Missing requiredEnv for ${entry.id}`);
    assert.equal(typeof entry.buildRequest, 'function');
    assert.equal(typeof entry.validateResponse, 'function');
  }
});

test('runLiveSmoke dryRun passes 37/37 with zero network calls', async () => {
  const originalFetch = globalThis.fetch;
  let globalFetchCalls = 0;
  globalThis.fetch = async () => {
    globalFetchCalls += 1;
    throw new Error('Network call attempted during dryRun');
  };

  try {
    const summary = await runLiveSmoke({ dryRun: true, env: {} });
    assert.equal(globalFetchCalls, 0);
    assert.equal(summary.total, 37);
    assert.equal(summary.passed, 37);
    assert.equal(summary.failed, 0);
    assert.equal(summary.skipped, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('missing env vars produce skipped status without throwing', async () => {
  let fetchCalled = false;
  const mockFetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 200 });
  };

  const summary = await runLiveSmoke({
    dryRun: false,
    only: ['groq-cloud', 'stripe', 'twilio'],
    env: {},
    fetchImpl: mockFetch
  });

  assert.equal(fetchCalled, false);
  assert.equal(summary.total, 3);
  assert.equal(summary.passed, 0);
  assert.equal(summary.failed, 0);
  assert.equal(summary.skipped, 3);

  for (const r of summary.results) {
    assert.equal(r.status, 'skipped');
    assert.ok(Array.isArray(r.missingEnv) && r.missingEnv.length > 0);
    assert.match(r.detail, /^SKIPPED \(missing env:/);
  }
});

test('updateCatalogStatuses updates only passed live providers in-memory', () => {
  const sampleCatalog = {
    version: '1.0.0',
    integrations: [
      { id: 'groq-cloud', status: 'contract-tested' },
      { id: 'stripe', status: 'contract-tested' },
      { id: 'twilio', status: 'contract-tested' }
    ]
  };

  const results = [
    { id: 'groq-cloud', status: 'passed' },
    { id: 'stripe', status: 'skipped' },
    { id: 'twilio', status: 'failed' }
  ];

  const { catalog: updated, updatedIds } = updateCatalogStatuses(sampleCatalog, results, {
    dryRun: false,
    verifiedAt: '2026-12-22'
  });

  assert.deepEqual(updatedIds, ['groq-cloud']);
  assert.equal(updated.integrations[0].status, 'live-verified');
  assert.equal(updated.integrations[0].verifiedAt, '2026-12-22');
  assert.equal(updated.integrations[1].status, 'contract-tested');
  assert.equal(updated.integrations[1].verifiedAt, undefined);
  assert.equal(updated.integrations[2].status, 'contract-tested');
  assert.equal(sampleCatalog.integrations[0].status, 'contract-tested');

  const dryUpdated = updateCatalogStatuses(sampleCatalog, results, {
    dryRun: true,
    verifiedAt: '2026-12-22'
  });
  assert.deepEqual(dryUpdated.updatedIds, []);
  assert.equal(dryUpdated.catalog.integrations[0].status, 'contract-tested');
});
