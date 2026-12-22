import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  mulawToPcm16,
  resamplePcm16,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController
} from '@giggy-integrations/core-telephony';

export const AUDIOHOOK_PROTOCOL_VERSION = '2';

export function parseAudioHookMessage(raw) {
  if (Buffer.isBuffer(raw) || raw instanceof Uint8Array) {
    return {
      kind: 'audio',
      format: 'PCMU',
      rate: 8000,
      payload: Buffer.from(raw)
    };
  }
  const text = typeof raw === 'string' ? raw : String(raw ?? '');
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    throw new Error('Invalid AudioHook JSON message');
  }
  if (!msg || typeof msg !== 'object' || !msg.type) {
    throw new Error('AudioHook message missing required "type" field');
  }
  return {
    kind: 'control',
    type: msg.type,
    id: msg.id || null,
    seq: Number.isInteger(msg.seq) ? msg.seq : 0,
    clientseq: Number.isInteger(msg.clientseq) ? msg.clientseq : 0,
    parameters: msg.parameters || {},
    position: msg.position || null,
    raw: msg
  };
}

export function createAudioHookOpenedResponse({
  id,
  seq = 1,
  clientseq = 1,
  media = [{ type: 'audio', format: 'PCMU', channels: ['external', 'internal'], rate: 8000 }],
  startPaused = false
} = {}) {
  if (!id) throw new Error('AudioHook opened response requires session id');
  return {
    version: AUDIOHOOK_PROTOCOL_VERSION,
    type: 'opened',
    seq,
    clientseq,
    id,
    parameters: {
      startPaused: Boolean(startPaused),
      media
    }
  };
}

export function createAudioHookPong({ id, seq = 1, clientseq = 1 } = {}) {
  if (!id) throw new Error('AudioHook pong requires session id');
  return {
    version: AUDIOHOOK_PROTOCOL_VERSION,
    type: 'pong',
    seq,
    clientseq,
    id,
    parameters: {}
  };
}

export function createAudioHookDisconnect({
  id,
  seq = 1,
  clientseq = 1,
  reason = 'completed',
  info = '',
  outputVariables = {}
} = {}) {
  if (!id) throw new Error('AudioHook disconnect requires session id');
  return {
    version: AUDIOHOOK_PROTOCOL_VERSION,
    type: 'disconnect',
    seq,
    clientseq,
    id,
    parameters: {
      reason,
      ...(info ? { info: String(info) } : {}),
      outputVariables
    }
  };
}

export function buildGenesysByocSipConfig({
  trunkName,
  region = 'us-east-1',
  terminationUri,
  inboundSipDomain,
  allowedCidrs = [],
  codecs = ['audio/PCMU', 'audio/opus']
} = {}) {
  if (!trunkName || !terminationUri) {
    throw new Error('trunkName and terminationUri are required for Genesys BYOC SIP config');
  }
  return {
    provider: 'genesys-cloud',
    trunkName: String(trunkName).trim(),
    region,
    type: 'EXTERNAL.SIP',
    terminationUri: String(terminationUri).trim(),
    inboundSipDomain: inboundSipDomain || `byoc.${region}.mypurecloud.example.com`,
    media: {
      protocol: 'SRTP',
      codecs,
      giggyOutputFormat: 'ulaw_8000'
    },
    allowedCidrs
  };
}

export function createGenesysAudioHookSession({
  apiKey,
  voiceId,
  baseUrl = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  sendJson,
  sendBinary,
  onSttStart,
  onSttAudio,
  onDtmf,
  onClose,
  fetchImpl = globalThis.fetch
} = {}) {
  let sessionId = null;
  let serverSeq = 0;
  let lastClientSeq = 0;
  let conversationId = null;
  let closed = false;

  const turnController = createCallTurnController();

  function nextSeq() {
    serverSeq += 1;
    return serverSeq;
  }

  return {
    get sessionId() {
      return sessionId;
    },
    get conversationId() {
      return conversationId;
    },
    get isClosed() {
      return closed;
    },
    async handleMessage(raw) {
      const parsed = parseAudioHookMessage(raw);
      if (parsed.kind === 'audio') {
        if (typeof onSttAudio === 'function') {
          const pcm8k = mulawToPcm16(parsed.payload);
          const pcm16k = resamplePcm16(pcm8k, 8000, 16000);
          await onSttAudio(pcm16k, { sessionId, conversationId, originalFormat: 'PCMU' });
        }
        return { handled: true, kind: 'audio', bytes: parsed.payload.length };
      }

      lastClientSeq = Math.max(lastClientSeq, parsed.seq);
      if (parsed.id && !sessionId) sessionId = parsed.id;

      if (parsed.type === 'open') {
        conversationId = parsed.parameters.conversationId || null;
        const selectedMedia = [
          {
            type: 'audio',
            format: 'PCMU',
            channels: Array.isArray(parsed.parameters.media?.[0]?.channels)
              ? parsed.parameters.media[0].channels
              : ['external'],
            rate: 8000
          }
        ];
        const opened = createAudioHookOpenedResponse({
          id: sessionId,
          seq: nextSeq(),
          clientseq: lastClientSeq,
          media: selectedMedia
        });
        if (typeof sendJson === 'function') await sendJson(opened);
        if (typeof onSttStart === 'function') {
          await onSttStart({
            wsUrl: sttWsUrl,
            startMessage: buildGiggySttStartMessage({
              sampleRate: 16000,
              endpointing: 'external',
              metadata: {
                provider: 'genesys-audiohook',
                session_id: sessionId,
                conversation_id: conversationId
              }
            })
          });
        }
        return { handled: true, kind: 'open', response: opened };
      }

      if (parsed.type === 'ping') {
        const pong = createAudioHookPong({
          id: sessionId,
          seq: nextSeq(),
          clientseq: lastClientSeq
        });
        if (typeof sendJson === 'function') await sendJson(pong);
        return { handled: true, kind: 'ping', response: pong };
      }

      if (parsed.type === 'dtmf') {
        turnController.interrupt('dtmf_barge_in');
        if (typeof onDtmf === 'function') {
          await onDtmf(parsed.parameters.digit, { sessionId, conversationId });
        }
        return { handled: true, kind: 'dtmf', digit: parsed.parameters.digit };
      }

      if (parsed.type === 'close') {
        closed = true;
        turnController.interrupt('session_closed');
        const closedMsg = {
          version: AUDIOHOOK_PROTOCOL_VERSION,
          type: 'closed',
          seq: nextSeq(),
          clientseq: lastClientSeq,
          id: sessionId,
          parameters: {}
        };
        if (typeof sendJson === 'function') await sendJson(closedMsg);
        if (typeof onClose === 'function') await onClose({ sessionId, conversationId, reason: parsed.parameters.reason });
        return { handled: true, kind: 'close', response: closedMsg };
      }

      return { handled: false, kind: parsed.type };
    },
    async speak(text) {
      const { turnId, signal } = turnController.beginPlayback();
      let totalBytes = 0;
      for await (const chunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat: 'ulaw_8000',
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        totalBytes += chunk.length;
        if (typeof sendBinary === 'function') await sendBinary(chunk);
      }
      return { turnId, totalBytes, aborted: signal.aborted };
    },
    interrupt(reason = 'caller_barge_in') {
      turnController.interrupt(reason);
    },
    async disconnect({ reason = 'completed', info = '', outputVariables = {} } = {}) {
      closed = true;
      turnController.interrupt('disconnect');
      const msg = createAudioHookDisconnect({
        id: sessionId || 'unknown',
        seq: nextSeq(),
        clientseq: lastClientSeq,
        reason,
        info,
        outputVariables
      });
      if (typeof sendJson === 'function') await sendJson(msg);
      return msg;
    }
  };
}
