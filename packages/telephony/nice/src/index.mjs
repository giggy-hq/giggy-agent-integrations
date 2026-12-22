import { verifyHmacSignature } from '@giggy-integrations/core-telephony';
import {
  defineTool,
  createToolKit,
  providerFetch
} from '@giggy-integrations/core-tools';

export function buildNiceSipConfig({
  trunkName,
  region = 'na1',
  sipDomain,
  terminationUri,
  transport = 'tls',
  allowedCidrs = []
} = {}) {
  if (!trunkName || !terminationUri) {
    throw new Error('trunkName and terminationUri are required for NiCE CXone SIP config');
  }
  return {
    provider: 'nice-cxone',
    trunkName: String(trunkName).trim(),
    region,
    sipDomain: sipDomain || `sip-${region}.nicecxone.example.com`,
    terminationUri: String(terminationUri).trim(),
    transport: String(transport).toLowerCase(),
    media: {
      encryption: 'SRTP',
      codec: 'PCMU',
      sampleRate: 8000,
      giggyOutputFormat: 'ulaw_8000'
    },
    allowedCidrs
  };
}

export function buildNiceAgentTransfer({
  contactId,
  skillId,
  summary = '',
  intent = 'agent_escalation',
  transcript = '',
  customVariables = {}
} = {}) {
  if (!contactId || !skillId) {
    throw new Error('contactId and skillId are required for NiCE agent transfer');
  }
  return {
    nextAction: 'HANDOFF',
    contactId: String(contactId),
    destination: {
      type: 'SKILL',
      skillId: String(skillId)
    },
    context: {
      intent: String(intent),
      summary: String(summary),
      transcript: String(transcript),
      variables: {
        giggy_summary: String(summary),
        giggy_intent: String(intent),
        ...customVariables
      }
    }
  };
}

export async function handleNiceVahRequest({
  rawBody,
  signatureHeader,
  secret,
  onTurn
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

  const contactId = payload.contactId || payload.sessionId || null;
  const userUtterance = payload.userInput || payload.utterance || '';
  const turnResult =
    typeof onTurn === 'function'
      ? await onTurn({ contactId, userUtterance, payload })
      : { prompt: '', nextAction: 'CONTINUE', variables: {} };

  return {
    status: 200,
    body: {
      ok: true,
      provider: 'nice-cxone-vah',
      contactId,
      prompts: turnResult.prompt ? [{ text: String(turnResult.prompt) }] : [],
      nextAction: turnResult.nextAction || 'CONTINUE',
      variables: turnResult.variables || {},
      ...(turnResult.transfer ? { transfer: turnResult.transfer } : {})
    }
  };
}

export function createNiceToolKit({
  apiBaseUrl = 'https://api-na1.niceincontact.example.com/incontactapi/services/v26.0',
  accessToken,
  defaultSkillId = '1001',
  fetchImpl = globalThis.fetch
} = {}) {
  const base = String(apiBaseUrl).replace(/\/$/, '');

  const transferContact = defineTool({
    name: 'nice_transfer_to_agent',
    description: 'Transfer an active NiCE CXone contact to a skill queue with Giggy conversation context.',
    inputSchema: {
      type: 'object',
      properties: {
        contactId: { type: 'string' },
        skillId: { type: 'string' },
        summary: { type: 'string' },
        intent: { type: 'string' },
        transcript: { type: 'string' }
      },
      required: ['contactId']
    },
    async execute(args) {
      const transfer = buildNiceAgentTransfer({
        contactId: args.contactId,
        skillId: args.skillId || defaultSkillId,
        summary: args.summary || '',
        intent: args.intent || 'agent_escalation',
        transcript: args.transcript || ''
      });
      if (!accessToken) {
        return { mode: 'payload_only', transfer };
      }
      const res = await providerFetch(
        `${base}/contacts/${encodeURIComponent(args.contactId)}/transfer`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify(transfer)
        },
        fetchImpl
      );
      return { mode: 'dispatched', result: res, transfer };
    }
  });

  const setContactData = defineTool({
    name: 'nice_set_contact_variables',
    description: 'Attach custom key/value variables to a NiCE CXone contact record.',
    inputSchema: {
      type: 'object',
      properties: {
        contactId: { type: 'string' },
        variables: { type: 'object' }
      },
      required: ['contactId', 'variables']
    },
    async execute(args) {
      if (!accessToken) {
        return { mode: 'payload_only', contactId: args.contactId, variables: args.variables };
      }
      const res = await providerFetch(
        `${base}/contacts/${encodeURIComponent(args.contactId)}/data`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({ variables: args.variables })
        },
        fetchImpl
      );
      return { mode: 'updated', result: res };
    }
  });

  return createToolKit({
    name: 'giggy-nice',
    version: '1.0.0',
    provider: 'nice-cxone',
    tools: [transferContact, setContactData],
    webhookHandlers: {
      'session.completed': async (payload) => ({
        recorded: true,
        contactId: payload.contactId || payload.session_id || null
      })
    }
  });
}
