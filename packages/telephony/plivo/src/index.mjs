import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  mulawToPcm16,
  resamplePcm16,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController
} from '@giggy-integrations/core-telephony';

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildPlivoStreamXml({
  streamUrl,
  bidirectional = true,
  keepCallAlive = true,
  contentType = 'audio/x-mulaw;rate=8000',
  extraHeaders
} = {}) {
  if (!streamUrl) throw new Error('streamUrl is required');
  const attrs = [
    `bidirectional="${bidirectional ? 'true' : 'false'}"`,
    `keepCallAlive="${keepCallAlive ? 'true' : 'false'}"`,
    `contentType="${escapeXml(contentType)}"`
  ];
  if (extraHeaders) {
    attrs.push(`extraHeaders="${escapeXml(extraHeaders)}"`);
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Response>',
    `  <Stream ${attrs.join(' ')}>${escapeXml(streamUrl)}</Stream>`,
    '</Response>'
  ].join('\n');
}

export function parsePlivoEvent(raw) {
  const msg = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw.toString('utf8')) : raw;
  if (!msg || typeof msg !== 'object') throw new Error('Invalid Plivo event payload');

  const streamId = msg.streamId ?? msg.start?.streamId ?? null;
  if (msg.event === 'media') {
    const payload = msg.media?.payload ?? '';
    return {
      event: 'media',
      streamId,
      sequenceNumber: msg.sequenceNumber ?? null,
      chunk: msg.media?.chunk ?? null,
      timestamp: msg.media?.timestamp ?? null,
      audioMulaw: payload ? Buffer.from(payload, 'base64') : Buffer.alloc(0)
    };
  }

  if (msg.event === 'start') {
    return {
      event: 'start',
      streamId,
      callId: msg.start?.callId ?? null,
      mediaFormat: msg.start?.mediaFormat ?? { encoding: 'audio/x-mulaw', sampleRate: 8000 }
    };
  }

  if (msg.event === 'dtmf') {
    return {
      event: 'dtmf',
      streamId,
      digit: msg.dtmf?.digit ?? null
    };
  }

  if (msg.event === 'stop') {
    return {
      event: 'stop',
      streamId
    };
  }

  return { event: msg.event ?? 'unknown', streamId, raw: msg };
}

export function createPlivoPlayAudioEvent(mulawChunk, { contentType = 'audio/x-mulaw', sampleRate = 8000 } = {}) {
  const buf = Buffer.isBuffer(mulawChunk) ? mulawChunk : Buffer.from(mulawChunk);
  return {
    event: 'playAudio',
    media: {
      contentType,
      sampleRate,
      payload: buf.toString('base64')
    }
  };
}

export function createPlivoClearAudioEvent(streamId) {
  if (!streamId) throw new Error('streamId is required');
  return {
    event: 'clearAudio',
    streamId
  };
}

export function createPlivoBridgeSession({
  apiKey,
  voiceId,
  baseUrl = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  fetchImpl = globalThis.fetch,
  sendToCarrier,
  sendToStt,
  onTranscript,
  metadata = {}
} = {}) {
  let streamId = null;
  let callId = null;
  let sttStarted = false;

  const turnController = createCallTurnController({
    onClearPlayback() {
      if (streamId && typeof sendToCarrier === 'function') {
        sendToCarrier(createPlivoClearAudioEvent(streamId));
      }
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'plivo', stream_id: streamId, call_id: callId, ...metadata }
        })
      );
    }
  }

  return {
    sttWsUrl,
    get streamId() {
      return streamId;
    },
    handleCarrierEvent(raw) {
      const evt = parsePlivoEvent(raw);
      if (evt.event === 'start') {
        streamId = evt.streamId;
        callId = evt.callId;
        ensureSttStart();
      } else if (evt.event === 'media') {
        if (evt.streamId && !streamId) streamId = evt.streamId;
        ensureSttStart();
        if (evt.audioMulaw.length > 0 && typeof sendToStt === 'function') {
          const pcm8k = mulawToPcm16(evt.audioMulaw);
          sendToStt(resamplePcm16(pcm8k, 8000, 16000));
        }
      } else if (evt.event === 'stop') {
        turnController.interrupt('call_stopped');
      }
      return evt;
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
      if (!streamId) throw new Error('Cannot speak before Plivo stream start');
      const { turnId, signal } = turnController.beginPlayback();
      let chunksSent = 0;

      for await (const ulawChunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat: 'ulaw_8000',
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        if (typeof sendToCarrier === 'function') {
          sendToCarrier(createPlivoPlayAudioEvent(ulawChunk));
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
