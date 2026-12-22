import { verifyHmacSignature } from '@giggy-integrations/core-telephony';
import {
  defineTool,
  createToolKit,
  providerFetch
} from '@giggy-integrations/core-tools';

export function buildFive9SipConfig({
  trunkName,
  sipDomain = 'sip.five9.example.com',
  terminationUri,
  transport = 'tls',
  allowedCidrs = [],
  dnisNumbers = []
} = {}) {
  if (!trunkName || !terminationUri) {
    throw new Error('trunkName and terminationUri are required for Five9 BYOC SIP config');
  }
  return {
    provider: 'five9',
    trunkName: String(trunkName).trim(),
    sipDomain: String(sipDomain).trim(),
    terminationUri: String(terminationUri).trim(),
    transport: String(transport).toLowerCase(),
    media: {
      encryption: 'SRTP',
      codec: 'PCMU',
      sampleRate: 8000,
      giggyOutputFormat: 'ulaw_8000'
    },
    allowedCidrs,
    dnisNumbers
  };
}

export function buildFive9HandoffPayload({
  callId,
  skill,
  summary = '',
  disposition = 'TRANSFER_TO_AGENT',
  reason = 'user_requested_agent',
  cavs = {},
  priority = 5
} = {}) {
  if (!callId || !skill) {
    throw new Error('callId and skill are required for Five9 handoff payload');
  }
  return {
    action: 'TRANSFER',
    callId: String(callId),
    targetSkill: String(skill).trim(),
    priority: Number(priority),
    disposition: String(disposition),
    reason: String(reason),
    summary: String(summary),
    callAttachedVariables: {
      'Giggy.Summary': String(summary),
      'Giggy.Reason': String(reason),
      ...cavs
    }
  };
}

export async function handleFive9Webhook({
  rawBody,
  signatureHeader,
  secret,
  onEvent
} = {}) {
  if (secret) {
    const cleaned = String(signatureHeader || '').replace(/^sha256=/, '');
    if (!verifyHmacSignature({ payload: rawBody, signature: cleaned, secret })) {
      return { status: 401, body: { ok: false, error: 'invalid_signature' } };
    }
  }

  let payload;
  try {
    payload = typeof rawBody === 'string' ? JSON.parse(rawBody || '{}') : rawBody || {};
  } catch {
    return { status: 400, body: { ok: false, error: 'invalid_json' } };
  }

  const callId = payload.callId || payload.sessionId || null;
  const eventType = payload.event || payload.type || 'iva.turn';
  const result = typeof onEvent === 'function' ? await onEvent({ eventType, callId, payload }) : null;

  return {
    status: 200,
    body: {
      ok: true,
      provider: 'five9',
      eventType,
      callId,
      response: result ?? { action: 'CONTINUE' }
    }
  };
}

export function createFive9ToolKit({
  apiBaseUrl = 'https://app.five9.example.com/appsvcs/rs/svc',
  apiToken,
  defaultSkill = 'Support_General',
  fetchImpl = globalThis.fetch
} = {}) {
  const base = String(apiBaseUrl).replace(/\/$/, '');

  const transferToSkill = defineTool({
    name: 'five9_transfer_to_skill',
    description: 'Transfer an active Five9 call to a human agent skill queue with Giggy summary and CAVs.',
    inputSchema: {
      type: 'object',
      properties: {
        callId: { type: 'string' },
        skill: { type: 'string' },
        summary: { type: 'string' },
        reason: { type: 'string' },
        priority: { type: 'number' }
      },
      required: ['callId']
    },
    async execute(args) {
      const payload = buildFive9HandoffPayload({
        callId: args.callId,
        skill: args.skill || defaultSkill,
        summary: args.summary || '',
        reason: args.reason || 'agent_escalation',
        priority: args.priority ?? 5
      });
      if (!apiToken) {
        return { mode: 'payload_only', payload };
      }
      const res = await providerFetch(
        `${base}/calls/${encodeURIComponent(args.callId)}/transfer`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiToken}`
          },
          body: JSON.stringify(payload)
        },
        fetchImpl
      );
      return { mode: 'dispatched', result: res, payload };
    }
  });

  const updateCavs = defineTool({
    name: 'five9_update_call_variables',
    description: 'Update Five9 Call Attached Variables (CAVs) for the current call.',
    inputSchema: {
      type: 'object',
      properties: {
        callId: { type: 'string' },
        variables: { type: 'object' }
      },
      required: ['callId', 'variables']
    },
    async execute(args) {
      if (!apiToken) {
        return { mode: 'payload_only', callId: args.callId, variables: args.variables };
      }
      const res = await providerFetch(
        `${base}/calls/${encodeURIComponent(args.callId)}/variables`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiToken}`
          },
          body: JSON.stringify({ variables: args.variables })
        },
        fetchImpl
      );
      return { mode: 'updated', result: res };
    }
  });

  return createToolKit({
    name: 'giggy-five9',
    version: '1.0.0',
    provider: 'five9',
    tools: [transferToSkill, updateCavs],
    webhookHandlers: {
      'session.completed': async (payload) => ({
        recorded: true,
        callId: payload.callId || payload.session_id || null
      })
    }
  });
}
