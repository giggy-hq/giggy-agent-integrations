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

export function buildTwimlStreamResponse({ streamUrl, track, parameters = {} } = {}) {
  if (!streamUrl) throw new Error('streamUrl is required');
  const trackAttr = track ? ` track="${escapeXml(track)}"` : '';
  const paramLines = Object.entries(parameters).map(
    ([name, value]) => `      <Parameter name="${escapeXml(name)}" value="${escapeXml(value)}" />`
  );
  const streamTag = paramLines.length
    ? `    <Stream url="${escapeXml(streamUrl)}"${trackAttr}>\n${paramLines.join('\n')}\n    </Stream>`
    : `    <Stream url="${escapeXml(streamUrl)}"${trackAttr} />`;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Response>',
    '  <Connect>',
    streamTag,
    '  </Connect>',
    '</Response>'
  ].join('\n');
}

export function parseTwilioMediaEvent(raw) {
  const msg = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw.toString('utf8')) : raw;
  if (!msg || typeof msg !== 'object') {
    throw new Error('Invalid Twilio event payload');
  }

  const event = msg.event;
  if (event === 'media') {
    const payload = msg.media?.payload ?? '';
    return {
      event: 'media',
      streamSid: msg.streamSid ?? null,
      sequenceNumber: msg.sequenceNumber ?? null,
      timestamp: msg.media?.timestamp ?? null,
      track: msg.media?.track ?? 'inbound',
      audioMulaw: payload ? Buffer.from(payload, 'base64') : Buffer.alloc(0)
    };
  }

  if (event === 'start') {
    return {
      event: 'start',
      streamSid: msg.streamSid ?? msg.start?.streamSid ?? null,
      callSid: msg.start?.callSid ?? null,
      accountSid: msg.start?.accountSid ?? null,
      customParameters: msg.start?.customParameters ?? {},
      mediaFormat: msg.start?.mediaFormat ?? { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 }
    };
  }

  if (event === 'dtmf') {
    return {
      event: 'dtmf',
      streamSid: msg.streamSid ?? null,
      digit: msg.dtmf?.digit ?? null
    };
  }

  if (event === 'mark') {
    return {
      event: 'mark',
      streamSid: msg.streamSid ?? null,
      name: msg.mark?.name ?? null
    };
  }

  if (event === 'stop') {
    return {
      event: 'stop',
      streamSid: msg.streamSid ?? msg.stop?.streamSid ?? null,
      callSid: msg.stop?.callSid ?? null
    };
  }

  return { event: event ?? 'unknown', streamSid: msg.streamSid ?? null, raw: msg };
}

export function createTwilioMediaFrame(streamSid, mulawChunk) {
  if (!streamSid) throw new Error('streamSid is required');
  const buf = Buffer.isBuffer(mulawChunk) ? mulawChunk : Buffer.from(mulawChunk);
  return {
    event: 'media',
    streamSid,
    media: {
      payload: buf.toString('base64')
    }
  };
}

export function createTwilioClearEvent(streamSid) {
  if (!streamSid) throw new Error('streamSid is required');
  return {
    event: 'clear',
    streamSid
  };
}

export function createTwilioBridgeSession({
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
        sendToCarrier(createTwilioClearEvent(streamSid));
      }
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'twilio', call_sid: callSid, stream_sid: streamSid, ...metadata }
        })
      );
    }
  }

  return {
    sttWsUrl,
    get streamSid() {
      return streamSid;
    },
    get callSid() {
      return callSid;
    },
    handleCarrierEvent(raw) {
      const evt = parseTwilioMediaEvent(raw);
      if (evt.event === 'start') {
        streamSid = evt.streamSid;
        callSid = evt.callSid;
        ensureSttStart();
      } else if (evt.event === 'media') {
        if (evt.streamSid && !streamSid) streamSid = evt.streamSid;
        ensureSttStart();
        if (evt.audioMulaw.length > 0 && typeof sendToStt === 'function') {
          const pcm8k = mulawToPcm16(evt.audioMulaw);
          const pcm16k = resamplePcm16(pcm8k, 8000, 16000);
          sendToStt(pcm16k);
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
      if (typeof onTranscript === 'function') {
        onTranscript(data);
      }
      return data;
    },
    async speak(text) {
      if (!streamSid) throw new Error('Cannot speak before Twilio stream start');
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
          sendToCarrier(createTwilioMediaFrame(streamSid, ulawChunk));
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
