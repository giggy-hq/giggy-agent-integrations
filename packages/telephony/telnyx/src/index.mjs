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

export function buildTexmlStreamResponse({
  streamUrl,
  bidirectionalMode = 'rtp',
  bidirectionalCodec = 'PCMU',
  track = 'inbound_track',
  parameters = {}
} = {}) {
  if (!streamUrl) throw new Error('streamUrl is required');
  const attrs = [
    `url="${escapeXml(streamUrl)}"`,
    `track="${escapeXml(track)}"`,
    `bidirectionalMode="${escapeXml(bidirectionalMode)}"`,
    `bidirectionalCodec="${escapeXml(bidirectionalCodec)}"`
  ].join(' ');

  const paramLines = Object.entries(parameters).map(
    ([name, value]) => `      <Parameter name="${escapeXml(name)}" value="${escapeXml(value)}" />`
  );
  const streamTag = paramLines.length
    ? `    <Stream ${attrs}>\n${paramLines.join('\n')}\n    </Stream>`
    : `    <Stream ${attrs} />`;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Response>',
    '  <Connect>',
    streamTag,
    '  </Connect>',
    '</Response>'
  ].join('\n');
}

export function parseTelnyxEvent(raw) {
  const msg = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw.toString('utf8')) : raw;
  if (!msg || typeof msg !== 'object') throw new Error('Invalid Telnyx event payload');

  const streamId = msg.stream_id ?? msg.streamId ?? null;
  if (msg.event === 'media') {
    const payload = msg.media?.payload ?? '';
    return {
      event: 'media',
      streamId,
      sequenceNumber: msg.sequence_number ?? null,
      track: msg.media?.track ?? 'inbound',
      timestamp: msg.media?.timestamp ?? null,
      audioMulaw: payload ? Buffer.from(payload, 'base64') : Buffer.alloc(0)
    };
  }

  if (msg.event === 'start') {
    return {
      event: 'start',
      streamId,
      callControlId: msg.start?.call_control_id ?? null,
      mediaFormat: msg.start?.media_format ?? { encoding: 'PCMU', sample_rate: 8000, channels: 1 }
    };
  }

  if (msg.event === 'stop') {
    return {
      event: 'stop',
      streamId,
      callControlId: msg.stop?.call_control_id ?? null
    };
  }

  if (msg.event === 'dtmf') {
    return {
      event: 'dtmf',
      streamId,
      digit: msg.dtmf?.digit ?? null
    };
  }

  return { event: msg.event ?? 'unknown', streamId, raw: msg };
}

export function createTelnyxMediaFrame(streamId, mulawChunk) {
  if (!streamId) throw new Error('streamId is required');
  const buf = Buffer.isBuffer(mulawChunk) ? mulawChunk : Buffer.from(mulawChunk);
  return {
    event: 'media',
    stream_id: streamId,
    media: {
      payload: buf.toString('base64')
    }
  };
}

export function createTelnyxBridgeSession({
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
  let callControlId = null;
  let sttStarted = false;

  const turnController = createCallTurnController({
    onClearPlayback() {
      if (streamId && typeof sendToCarrier === 'function') {
        sendToCarrier({ event: 'clear', stream_id: streamId });
      }
    }
  });

  function ensureSttStart() {
    if (!sttStarted && typeof sendToStt === 'function') {
      sttStarted = true;
      sendToStt(
        buildGiggySttStartMessage({
          sampleRate: 16000,
          metadata: { provider: 'telnyx', stream_id: streamId, call_control_id: callControlId, ...metadata }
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
      const evt = parseTelnyxEvent(raw);
      if (evt.event === 'start') {
        streamId = evt.streamId;
        callControlId = evt.callControlId;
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
      if (!streamId) throw new Error('Cannot speak before Telnyx stream start');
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
          sendToCarrier(createTelnyxMediaFrame(streamId, ulawChunk));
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
