import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  resamplePcm16,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController
} from '@giggy-integrations/core-telephony';

export function parseExotelEvent(raw) {
  const msg = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw.toString('utf8')) : raw;
  if (!msg || typeof msg !== 'object') throw new Error('Invalid Exotel event payload');

  const streamSid = msg.stream_sid ?? msg.start?.stream_sid ?? null;
  if (msg.event === 'media') {
    const payload = msg.media?.payload ?? '';
    return {
      event: 'media',
      streamSid,
      sequenceNumber: msg.sequence_number ?? null,
      chunk: msg.media?.chunk ?? null,
      timestamp: msg.media?.timestamp ?? null,
      audioPcm8k: payload ? Buffer.from(payload, 'base64') : Buffer.alloc(0)
    };
  }

  if (msg.event === 'start') {
    return {
      event: 'start',
      streamSid,
      callSid: msg.start?.call_sid ?? null,
      accountSid: msg.start?.account_sid ?? null,
      mediaFormat: msg.start?.media_format ?? { encoding: 'raw/slin', sample_rate: 8000 }
    };
  }

  if (msg.event === 'dtmf') {
    return {
      event: 'dtmf',
      streamSid,
      digit: msg.dtmf?.digit ?? null
    };
  }

  if (msg.event === 'stop') {
    return {
      event: 'stop',
      streamSid,
      reason: msg.stop?.reason ?? null
    };
  }

  return { event: msg.event ?? 'unknown', streamSid, raw: msg };
}

export function createExotelMediaFrame(streamSid, pcm8kChunk) {
  if (!streamSid) throw new Error('streamSid is required');
  const buf = Buffer.isBuffer(pcm8kChunk) ? pcm8kChunk : Buffer.from(pcm8kChunk);
  return {
    event: 'media',
    stream_sid: streamSid,
    media: {
      payload: buf.toString('base64')
    }
  };
}

export function createExotelClearEvent(streamSid) {
  if (!streamSid) throw new Error('streamSid is required');
  return {
    event: 'clear',
    stream_sid: streamSid
  };
}

export function createExotelBridgeSession({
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
  let streamSid = null;
  let callSid = null;
  let sttStarted = false;

  const turnController = createCallTurnController({
    onClearPlayback() {
      if (streamSid && typeof sendToCarrier === 'function') {
        sendToCarrier(createExotelClearEvent(streamSid));
      }
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'exotel', stream_sid: streamSid, call_sid: callSid, ...metadata }
        })
      );
    }
  }

  return {
    sttWsUrl,
    get streamSid() {
      return streamSid;
    },
    handleCarrierEvent(raw) {
      const evt = parseExotelEvent(raw);
      if (evt.event === 'start') {
        streamSid = evt.streamSid;
        callSid = evt.callSid;
        ensureSttStart();
      } else if (evt.event === 'media') {
        if (evt.streamSid && !streamSid) streamSid = evt.streamSid;
        ensureSttStart();
        if (evt.audioPcm8k.length > 0 && typeof sendToStt === 'function') {
          sendToStt(resamplePcm16(evt.audioPcm8k, 8000, 16000));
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
      if (!streamSid) throw new Error('Cannot speak before Exotel stream start');
      const { turnId, signal } = turnController.beginPlayback();
      let chunksSent = 0;

      for await (const pcm8kChunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat: 'pcm_8000',
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        if (typeof sendToCarrier === 'function') {
          sendToCarrier(createExotelMediaFrame(streamSid, pcm8kChunk));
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
