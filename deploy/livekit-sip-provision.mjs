import { pathToFileURL } from 'node:url';
import {
  buildInboundTrunkConfig,
  buildOutboundTrunkConfig,
  buildDispatchRuleConfig,
  validateSipUri
} from '@giggy-integrations/sip-trunking';

function parseCsvList(value, fallback = []) {
  if (!value || !String(value).trim()) return fallback;
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function redactConfig(config) {
  const clone = structuredClone(config);
  if (clone?.trunk?.auth_password) {
    clone.trunk.auth_password = '<redacted>';
  }
  return clone;
}

export function buildProvisioningPlan(env = process.env) {
  const inboundName = env.SIP_INBOUND_TRUNK_NAME || 'giggy-inbound-trunk';
  const outboundName = env.SIP_OUTBOUND_TRUNK_NAME || 'giggy-outbound-trunk';
  const dispatchName = env.SIP_DISPATCH_RULE_NAME || 'giggy-dispatch-rule';
  const numbers = parseCsvList(env.SIP_PHONE_NUMBERS, ['+14155550100']);
  const allowedAddresses = parseCsvList(env.SIP_ALLOWED_ADDRESSES, []);
  const allowedNumbers = parseCsvList(env.SIP_ALLOWED_NUMBERS, []);
  const outboundAddress = env.SIP_OUTBOUND_ADDRESS || 'sip.example-carrier.com';
  const outboundTransport = env.SIP_TRANSPORT || 'tls';
  const roomPrefix = env.SIP_ROOM_PREFIX || 'giggy-call-';
  const agentName = env.SIP_AGENT_NAME || 'giggy-voice-agent';
  const sipUri = env.SIP_URI || `sips:${outboundAddress}:5061;transport=${outboundTransport}`;
  const authUsername = env.SIP_AUTH_USERNAME || undefined;
  const authPassword = env.SIP_AUTH_PASSWORD || undefined;

  const uriCheck = validateSipUri(sipUri);
  if (!uriCheck.valid) {
    throw new Error(`Invalid SIP_URI: ${uriCheck.error}`);
  }

  const inboundTrunk = buildInboundTrunkConfig({
    name: inboundName,
    numbers,
    allowedAddresses,
    allowedNumbers,
    authUsername,
    authPassword,
    krispEnabled: env.SIP_KRISP_ENABLED !== 'false',
    metadata: { provider: 'giggy-agent-integrations', mode: 'inbound' }
  });

  const outboundTrunk = buildOutboundTrunkConfig({
    name: outboundName,
    address: outboundAddress,
    numbers,
    transport: outboundTransport,
    authUsername,
    authPassword,
    metadata: { provider: 'giggy-agent-integrations', mode: 'outbound' }
  });

  const dispatchRule = buildDispatchRuleConfig({
    name: dispatchName,
    trunkIds: parseCsvList(env.SIP_TRUNK_IDS, []),
    ruleType: env.SIP_RULE_TYPE || 'individual',
    roomPrefix,
    roomName: env.SIP_ROOM_NAME || undefined,
    agentName,
    metadata: { provider: 'giggy-agent-integrations' }
  });

  return {
    sipUri: uriCheck.normalized,
    inboundTrunk: redactConfig(inboundTrunk),
    outboundTrunk: redactConfig(outboundTrunk),
    dispatchRule
  };
}

function parseMode(argv = process.argv.slice(2)) {
  if (argv.includes('--apply')) return 'apply';
  if (argv.includes('--dry-run') || argv.length === 0) return 'dry-run';
  throw new Error(`Unknown arguments: ${argv.join(' ')}. Use --dry-run or --apply.`);
}

export function runCli(argv = process.argv.slice(2), env = process.env) {
  const mode = parseMode(argv);
  const plan = buildProvisioningPlan(env);

  if (mode === 'dry-run') {
    console.log(JSON.stringify({ mode: 'dry-run', ...plan }, null, 2));
    return;
  }

  console.log('LiveKit SIP apply instructions (credentials are never printed):');
  console.log('');
  console.log('1. Save the redacted JSON templates below, replacing <redacted> if using digest auth:');
  console.log('   - inbound-trunk.json');
  console.log('   - outbound-trunk.json');
  console.log('   - dispatch-rule.json');
  console.log('');
  console.log('2. Export your LiveKit credentials in the shell (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET).');
  console.log('');
  console.log('3. Run the LiveKit CLI commands:');
  console.log('   lk sip inbound create inbound-trunk.json');
  console.log('   lk sip outbound create outbound-trunk.json');
  console.log('   lk sip dispatch create dispatch-rule.json');
  console.log('');
  console.log('Validated plan summary:');
  console.log(JSON.stringify({ mode: 'apply', ...plan }, null, 2));
}

const isMainModule =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  try {
    runCli();
  } catch (err) {
    console.error(`Provisioning error: ${err.message}`);
    process.exit(1);
  }
}
