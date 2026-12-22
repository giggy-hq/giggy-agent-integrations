import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSipUri,
  buildInboundTrunkConfig,
  buildOutboundTrunkConfig,
  buildDispatchRuleConfig,
  createSipAgentConfig
} from '../src/index.mjs';

test('validateSipUri parses valid sip and sips URIs', () => {
  const sips = validateSipUri('sips:agent@sip.example.com:5061;transport=tls');
  assert.equal(sips.valid, true);
  assert.equal(sips.scheme, 'sips');
  assert.equal(sips.user, 'agent');
  assert.equal(sips.host, 'sip.example.com');
  assert.equal(sips.port, 5061);
  assert.equal(sips.transport, 'tls');

  const sip = validateSipUri('sip:carrier.example.com');
  assert.equal(sip.valid, true);
  assert.equal(sip.port, 5060);
  assert.equal(sip.transport, 'udp');
});

test('validateSipUri rejects invalid URIs and bad ports', () => {
  assert.equal(validateSipUri('').valid, false);
  assert.equal(validateSipUri('https://example.com').valid, false);
  assert.equal(validateSipUri('sip:example.com:99999').valid, false);
  assert.equal(validateSipUri('sip:example.com;transport=quic').valid, false);
});

test('buildInboundTrunkConfig builds valid LiveKit inbound trunk payload', () => {
  const cfg = buildInboundTrunkConfig({
    name: 'Giggy Enterprise Inbound',
    numbers: ['+15550100100'],
    allowedAddresses: ['203.0.113.10/32'],
    metadata: { region: 'us-east' }
  });
  assert.equal(cfg.trunk.name, 'Giggy Enterprise Inbound');
  assert.deepEqual(cfg.trunk.numbers, ['+15550100100']);
  assert.equal(cfg.trunk.krisp_enabled, true);
  assert.equal(JSON.parse(cfg.trunk.metadata).region, 'us-east');
  assert.throws(() => buildInboundTrunkConfig({ name: 'bad', numbers: ['5551234'] }), /E\.164/);
  assert.throws(() => buildInboundTrunkConfig({ name: 'bad', numbers: ['+15550100100'], authUsername: 'u' }), /authPassword/);
});

test('buildOutboundTrunkConfig builds valid LiveKit outbound trunk payload', () => {
  const cfg = buildOutboundTrunkConfig({
    name: 'Giggy Enterprise Outbound',
    address: 'sip.carrier.example.com',
    numbers: ['+15550100200'],
    transport: 'tls',
    authUsername: 'trunk_user',
    authPassword: 'placeholder_password',
    headers: { 'X-Tenant-Id': 'acme' }
  });
  assert.equal(cfg.trunk.address, 'sip.carrier.example.com');
  assert.equal(cfg.trunk.transport, 'tls');
  assert.equal(cfg.trunk.headers['X-Tenant-Id'], 'acme');
  assert.throws(() => buildOutboundTrunkConfig({ name: 'bad', address: 'sip.x', numbers: ['+15550100200'], transport: 'ftp' }));
});

test('buildDispatchRuleConfig supports individual and direct rules with agent config', () => {
  const indiv = buildDispatchRuleConfig({
    name: 'Inbound Individual',
    trunkIds: ['ST_123'],
    ruleType: 'individual',
    roomPrefix: 'giggy-',
    agentName: 'voice-agent',
    metadata: { tier: 'enterprise' }
  });
  assert.equal(indiv.rule.rule.dispatchRuleIndividual.roomPrefix, 'giggy-');
  assert.equal(indiv.rule.room_config.agents[0].agentName, 'voice-agent');

  const direct = buildDispatchRuleConfig({
    name: 'Direct Room',
    ruleType: 'direct',
    roomName: 'support-lobby'
  });
  assert.equal(direct.rule.rule.dispatchRuleDirect.roomName, 'support-lobby');
  assert.throws(() => buildDispatchRuleConfig({ name: 'Missing Room', ruleType: 'direct' }), /roomName/);
});

test('createSipAgentConfig wires LiveKit SIP and Giggy STT/TTS defaults', () => {
  const cfg = createSipAgentConfig({
    livekitUrl: 'wss://project.livekit.cloud',
    trunkId: 'ST_abc',
    voiceId: 'voice_demo',
    metadata: { env: 'staging' }
  });
  assert.equal(cfg.livekit.sipTrunkId, 'ST_abc');
  assert.equal(cfg.giggy.sttStartMessage.type, 'start');
  assert.equal(cfg.giggy.sttStartMessage.metadata.transport, 'livekit_sip');
  assert.equal(cfg.giggy.tts.outputFormat, 'ulaw_8000');
  assert.equal(cfg.giggy.tts.modelId, 'giggyspeech');
  assert.throws(() => createSipAgentConfig({ livekitUrl: 'http://bad', trunkId: 'ST_abc', voiceId: 'v' }));
});
