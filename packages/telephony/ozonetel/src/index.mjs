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

export function buildOzonetelXml({
  streamUrl,
  encoding = 'pcm_8000',
  sampleRate = 8000,
  bidirectional = true
} = {}) {
  if (!streamUrl) throw new Error('streamUrl is required');
  const codec = encoding === 'ulaw_8000' ? 'mulaw' : 'linear16';
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<response>',
    `  <stream url="${escapeXml(streamUrl)}" codec="${codec}" sampleRate="${escapeXml(sampleRate)}" bidirectional="${bidirectional ? 'true' : 'false'}" />`,
    '</response>'
  ].join('\n');
}

export function parseOzonetelEvent(raw) {
  const msg = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw.toString('utf8')) : raw;
  if (!msg || typeof msg !== 'object') throw new Error('Invalid Ozonetel event payload');

  const streamId = msg.streamId ?? msg.ucid ?? msg.start?.streamId ?? null;
  if (msg.event === 'media') {
    const payload = msg.media?.payload ?? msg.data?.samples ?? '';
    return {
      event: 'media',
      streamId,
      sequenceNumber: msg.sequenceNumber ?? null,
      audioBytes: payload ? Buffer.from(payload, 'base64') : Buffer.alloc(0)
    };
  }

  if (msg.event === 'start') {
    return {
      event: 'start',
      streamId,
      ucid: msg.ucid ?? msg.start?.ucid ?? null,
      encoding: msg.start?.encoding ?? 'pcm_8000',
      sampleRate: msg.start?.sampleRate ?? 8000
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

export function createOzonetelMediaFrame(streamId, audioChunk) {
  if (!streamId) throw new Error('streamId is required');
  const buf = Buffer.isBuffer(audioChunk) ? audioChunk : Buffer.from(audioChunk);
  return {
    event: 'media',
    streamId,
    media: {
      payload: buf.toString('base64')
    }
  };
}

export function createOzonetelBridgeSession({
  apiKey,
  voiceId,
  encoding = 'pcm_8000',
  baseUrl = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  fetchImpl = globalThis.fetch,
  sendToCarrier,
  sendToStt,
  onTranscript,
  metadata = {}
} = {}) {
  let streamId = null;
  let ucid = null;
  let sttStarted = false;
  let activeEncoding = encoding;

  const turnController = createCallTurnController({
    onClearPlayback() {
      if (streamId && typeof sendToCarrier === 'function') {
        sendToCarrier({ event: 'clear', streamId });
      }
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'ozonetel', stream_id: streamId, ucid, ...metadata }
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
      const evt = parseOzonetelEvent(raw);
      if (evt.event === 'start') {
        streamId = evt.streamId;
        ucid = evt.ucid;
        if (evt.encoding === 'ulaw_8000' || evt.encoding === 'pcm_8000') {
          activeEncoding = evt.encoding;
        }
        ensureSttStart();
      } else if (evt.event === 'media') {
        if (evt.streamId && !streamId) streamId = evt.streamId;
        ensureSttStart();
        if (evt.audioBytes.length > 0 && typeof sendToStt === 'function') {
          const pcm8k = activeEncoding === 'ulaw_8000' ? mulawToPcm16(evt.audioBytes) : evt.audioBytes;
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
      if (!streamId) throw new Error('Cannot speak before Ozonetel stream start');
      const { turnId, signal } = turnController.beginPlayback();
      let chunksSent = 0;

      for await (const chunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat: activeEncoding,
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        if (typeof sendToCarrier === 'function') {
          sendToCarrier(createOzonetelMediaFrame(streamId, chunk));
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
