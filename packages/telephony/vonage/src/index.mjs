import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController
} from '@giggy-integrations/core-telephony';

export function buildVonageNcco({
  wsUri,
  contentType = 'audio/l16;rate=16000',
  headers = {},
  from,
  eventUrl,
  greeting
} = {}) {
  if (!wsUri) throw new Error('wsUri is required');
  const ncco = [];
  if (greeting) {
    ncco.push({ action: 'talk', text: String(greeting) });
  }
  const connectAction = {
    action: 'connect',
    endpoint: [
      {
        type: 'websocket',
        uri: wsUri,
        'content-type': contentType,
        headers
      }
    ]
  };
  if (from) connectAction.from = from;
  if (eventUrl) connectAction.eventUrl = Array.isArray(eventUrl) ? eventUrl : [eventUrl];
  ncco.push(connectAction);
  return ncco;
}

export function parseVonageFrame(frame) {
  if (Buffer.isBuffer(frame) || frame instanceof Uint8Array) {
    return {
      kind: 'audio',
      encoding: 'linear16',
      sampleRate: 16000,
      audioPcm16: Buffer.isBuffer(frame) ? frame : Buffer.from(frame)
    };
  }
  const msg = typeof frame === 'string' ? JSON.parse(frame) : frame;
  if (!msg || typeof msg !== 'object') {
    throw new Error('Invalid Vonage WebSocket frame');
  }
  return {
    kind: 'event',
    event: msg.event ?? 'metadata',
    contentType: msg['content-type'] ?? null,
    data: msg
  };
}

export function createVonageBridgeSession({
  apiKey,
  voiceId,
  baseUrl = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  fetchImpl = globalThis.fetch,
  sendToCarrier,
  sendToStt,
  onClearPlayback,
  onTranscript,
  metadata = {}
} = {}) {
  let sttStarted = false;
  let sessionMetadata = { ...metadata };

  const turnController = createCallTurnController({
    onClearPlayback(info) {
      if (typeof onClearPlayback === 'function') onClearPlayback(info);
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'vonage', ...sessionMetadata }
        })
      );
    }
  }

  return {
    sttWsUrl,
    handleCarrierFrame(frame) {
      const parsed = parseVonageFrame(frame);
      if (parsed.kind === 'event') {
        sessionMetadata = { ...sessionMetadata, ...parsed.data };
        ensureSttStart();
      } else if (parsed.kind === 'audio') {
        ensureSttStart();
        // Native 16 kHz PCM16 passthrough: zero transcoding or resampling
        if (parsed.audioPcm16.length > 0 && typeof sendToStt === 'function') {
          sendToStt(parsed.audioPcm16);
        }
      }
      return parsed;
    },
    handleSttMessage(msg) {
      const data = typeof msg === 'string' ? JSON.parse(msg) : msg;
      if (data?.type === 'speech_started' || data?.is_barge_in) {
        turnController.interrupt('caller_barge_in');
      }
      if (typeof onTranscript === 'function') onTranscript(data);
      return data;
    },
    async speak(text) {
      const { turnId, signal } = turnController.beginPlayback();
      let chunksSent = 0;

      for await (const pcm16kChunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat: 'pcm_16000',
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        if (typeof sendToCarrier === 'function') {
          sendToCarrier(pcm16kChunk);
        }
        chunksSent += 1;
      }
      return { turnId, chunksSent, aborted: signal.aborted };
    },
    bargeIn(reason = 'caller_barge_in') {
      turnController.interrupt(reason);
    }
  };
}
