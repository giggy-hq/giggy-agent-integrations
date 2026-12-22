import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  buildGiggySttStartMessage
} from '@giggy-integrations/core-telephony';

const VALID_TRANSPORTS = new Set(['udp', 'tcp', 'tls', 'auto']);
const E164_RE = /^\+[1-9]\d{6,14}$/;
const SIP_URI_RE = /^(sips?):(?:([^@;\s]+)@)?([A-Za-z0-9.-]+)(?::(\d{1,5}))?(?:;(.*))?$/i;

export function validateSipUri(uri) {
  if (typeof uri !== 'string' || !uri.trim()) {
    return { valid: false, error: 'SIP URI must be a non-empty string' };
  }
  const trimmed = uri.trim();
  const match = SIP_URI_RE.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'Invalid SIP URI format; expected sip: or sips: URI' };
  }

  const scheme = match[1].toLowerCase();
  const user = match[2] || null;
  const host = match[3].toLowerCase();
  const port = match[4] ? Number(match[4]) : scheme === 'sips' ? 5061 : 5060;
  const rawParams = match[5] || '';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { valid: false, error: `Invalid SIP port: ${match[4]}` };
  }

  const params = {};
  if (rawParams) {
    for (const part of rawParams.split(';')) {
      if (!part) continue;
      const [k, v = 'true'] = part.split('=');
      params[k.toLowerCase()] = v.toLowerCase();
    }
  }

  const transport = params.transport || (scheme === 'sips' ? 'tls' : 'udp');
  if (!VALID_TRANSPORTS.has(transport)) {
    return { valid: false, error: `Unsupported SIP transport: ${transport}` };
  }

  return {
    valid: true,
    scheme,
    user,
    host,
    port,
    transport,
    params,
    normalized: trimmed
  };
}

function normalizePhoneList(numbers = []) {
  if (!Array.isArray(numbers) || numbers.length === 0) {
    throw new Error('At least one phone number is required');
  }
  return numbers.map((n) => {
    const cleaned = String(n).trim();
    if (!E164_RE.test(cleaned)) {
      throw new Error(`Invalid E.164 phone number: ${cleaned}`);
    }
    return cleaned;
  });
}

export function buildInboundTrunkConfig({
  name,
  numbers,
  allowedAddresses = [],
  allowedNumbers = [],
  authUsername,
  authPassword,
  krispEnabled = true,
  metadata = {}
} = {}) {
  if (!name || !String(name).trim()) {
    throw new Error('Inbound trunk name is required');
  }
  const normalizedNumbers = normalizePhoneList(numbers);
  if ((authUsername && !authPassword) || (!authUsername && authPassword)) {
    throw new Error('Both authUsername and authPassword must be provided together');
  }

  return {
    trunk: {
      name: String(name).trim(),
      numbers: normalizedNumbers,
      allowed_addresses: Array.isArray(allowedAddresses) ? allowedAddresses : [],
      allowed_numbers: Array.isArray(allowedNumbers) ? allowedNumbers : [],
      ...(authUsername ? { auth_username: authUsername, auth_password: authPassword } : {}),
      krisp_enabled: Boolean(krispEnabled),
      metadata: typeof metadata === 'object' && metadata !== null ? JSON.stringify(metadata) : ''
    }
  };
}

export function buildOutboundTrunkConfig({
  name,
  address,
  numbers,
  transport = 'tls',
  authUsername,
  authPassword,
  headers = {},
  metadata = {}
} = {}) {
  if (!name || !String(name).trim()) {
    throw new Error('Outbound trunk name is required');
  }
  if (!address || !String(address).trim()) {
    throw new Error('Outbound trunk SIP address is required');
  }
  const normalizedTransport = String(transport).toLowerCase();
  if (!VALID_TRANSPORTS.has(normalizedTransport)) {
    throw new Error(`Unsupported transport: ${transport}`);
  }
  const normalizedNumbers = normalizePhoneList(numbers);
  if ((authUsername && !authPassword) || (!authUsername && authPassword)) {
    throw new Error('Both authUsername and authPassword must be provided together');
  }

  return {
    trunk: {
      name: String(name).trim(),
      address: String(address).trim(),
      transport: normalizedTransport,
      numbers: normalizedNumbers,
      ...(authUsername ? { auth_username: authUsername, auth_password: authPassword } : {}),
      headers: typeof headers === 'object' && headers !== null ? { ...headers } : {},
      metadata: typeof metadata === 'object' && metadata !== null ? JSON.stringify(metadata) : ''
    }
  };
}

export function buildDispatchRuleConfig({
  name,
  trunkIds = [],
  ruleType = 'individual',
  roomPrefix = 'giggy-call-',
  roomName,
  pin = '',
  hidePhoneNumber = false,
  agentName,
  metadata = {}
} = {}) {
  if (!name || !String(name).trim()) {
    throw new Error('Dispatch rule name is required');
  }

  let rule;
  if (ruleType === 'individual') {
    rule = {
      dispatchRuleIndividual: {
        roomPrefix: String(roomPrefix || 'giggy-call-'),
        ...(pin ? { pin: String(pin) } : {})
      }
    };
  } else if (ruleType === 'direct') {
    if (!roomName || !String(roomName).trim()) {
      throw new Error('roomName is required for direct dispatch rules');
    }
    rule = {
      dispatchRuleDirect: {
        roomName: String(roomName).trim(),
        ...(pin ? { pin: String(pin) } : {})
      }
    };
  } else {
    throw new Error(`Unsupported dispatch ruleType: ${ruleType}`);
  }

  const roomConfig = agentName
    ? {
        agents: [
          {
            agentName: String(agentName).trim(),
            metadata: JSON.stringify(metadata || {})
          }
        ]
      }
    : undefined;

  return {
    rule: {
      name: String(name).trim(),
      trunk_ids: Array.isArray(trunkIds) ? trunkIds : [],
      hide_phone_number: Boolean(hidePhoneNumber),
      metadata: typeof metadata === 'object' && metadata !== null ? JSON.stringify(metadata) : '',
      rule,
      ...(roomConfig ? { room_config: roomConfig } : {})
    }
  };
}

export function createSipAgentConfig({
  livekitUrl,
  trunkId,
  voiceId,
  apiBase = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  sampleRate = 16000,
  ttsOutputFormat = 'ulaw_8000',
  endpointing = 'external',
  metadata = {},
  privacy = { content_retention_12h: false, compute_eea_adequate_only: false }
} = {}) {
  if (!livekitUrl || !/^wss?:\/\//i.test(String(livekitUrl))) {
    throw new Error('Valid livekitUrl (ws:// or wss://) is required');
  }
  if (!trunkId || !String(trunkId).trim()) {
    throw new Error('trunkId is required');
  }
  if (!voiceId || !String(voiceId).trim()) {
    throw new Error('voiceId is required');
  }

  return {
    livekit: {
      url: String(livekitUrl).trim(),
      sipTrunkId: String(trunkId).trim(),
      audio: {
        inputCodec: 'pcmu',
        inputSampleRate: 8000,
        sttSampleRate: sampleRate,
        channels: 1
      }
    },
    giggy: {
      apiBase: String(apiBase).replace(/\/$/, ''),
      sttWsUrl,
      sttStartMessage: buildGiggySttStartMessage({
        sampleRate,
        endpointing,
        metadata: { ...metadata, transport: 'livekit_sip', trunk_id: String(trunkId).trim() },
        privacy
      }),
      tts: {
        modelId: 'giggyspeech',
        voiceId: String(voiceId).trim(),
        mode: 'streaming',
        outputFormat: ttsOutputFormat
      }
    }
  };
}
