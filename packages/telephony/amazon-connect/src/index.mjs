import {
  GIGGY_API_BASE,
  GIGGY_STT_WS_URL,
  resamplePcm16,
  pcm16ToMulaw,
  streamGiggyTts,
  buildGiggySttStartMessage,
  createCallTurnController,
  verifyHmacSignature
} from '@giggy-integrations/core-telephony';

export function buildConnectContactFlow({
  name = 'Giggy Voice Agent Flow',
  lambdaArn,
  kvsStreamPrefix = 'giggy-connect-audio-',
  welcomePrompt = 'Connecting you to our virtual assistant.',
  fallbackQueueArn = ''
} = {}) {
  if (!lambdaArn || !String(lambdaArn).startsWith('arn:aws:lambda:')) {
    throw new Error('A valid AWS Lambda ARN is required for buildConnectContactFlow');
  }

  return {
    Version: '2019-10-30',
    Metadata: {
      entryPointPosition: { x: 20, y: 20 },
      name: String(name).trim()
    },
    StartAction: 'start-media-streaming',
    Actions: [
      {
        Identifier: 'start-media-streaming',
        Type: 'UpdateContactMediaStreamingBehavior',
        Parameters: {
          MediaStreamingState: 'Enabled',
          MediaStreamType: 'Audio',
          Participants: [{ ParticipantType: 'Customer', MediaDirections: ['From', 'To'] }],
          StreamPrefix: kvsStreamPrefix
        },
        Transitions: {
          NextAction: 'play-welcome',
          Errors: [{ NextAction: 'fallback-disconnect', ErrorType: 'NoMatchingError' }]
        }
      },
      {
        Identifier: 'play-welcome',
        Type: 'MessageParticipant',
        Parameters: {
          Text: welcomePrompt
        },
        Transitions: {
          NextAction: 'invoke-giggy-lambda',
          Errors: [{ NextAction: 'invoke-giggy-lambda', ErrorType: 'NoMatchingError' }]
        }
      },
      {
        Identifier: 'invoke-giggy-lambda',
        Type: 'InvokeLambdaFunction',
        Parameters: {
          LambdaFunctionARN: lambdaArn,
          InvocationTimeLimitSeconds: '8',
          ResponseValidation: { ResponseType: 'STRING_MAP' }
        },
        Transitions: {
          NextAction: fallbackQueueArn ? 'transfer-fallback' : 'fallback-disconnect',
          Errors: [{ NextAction: fallbackQueueArn ? 'transfer-fallback' : 'fallback-disconnect', ErrorType: 'NoMatchingError' }]
        }
      },
      ...(fallbackQueueArn
        ? [
            {
              Identifier: 'transfer-fallback',
              Type: 'TransferContactToQueue',
              Parameters: { QueueId: fallbackQueueArn },
              Transitions: {
                Errors: [{ NextAction: 'fallback-disconnect', ErrorType: 'NoMatchingError' }]
              }
            }
          ]
        : []),
      {
        Identifier: 'fallback-disconnect',
        Type: 'DisconnectParticipant',
        Parameters: {},
        Transitions: {}
      }
    ]
  };
}

export async function handleConnectLambdaEvent(
  event = {},
  {
    bridgeWsUrl = process.env.GIGGY_BRIDGE_WS_URL || '',
    voiceId = process.env.GIGGY_VOICE_ID || '',
    signatureSecret,
    onCallStart
  } = {}
) {
  const contactData = event?.Details?.ContactData;
  if (!contactData || !contactData.ContactId) {
    throw new Error('Invalid Amazon Connect Lambda event: missing Details.ContactData.ContactId');
  }

  if (signatureSecret) {
    const signature = event?.Details?.Parameters?.giggySignature || '';
    const payload = JSON.stringify({ contactId: contactData.ContactId, instanceArn: contactData.InstanceARN || '' });
    if (!verifyHmacSignature({ payload, signature, secret: signatureSecret })) {
      return {
        giggyStatus: 'unauthorized',
        giggyError: 'invalid_signature'
      };
    }
  }

  const audioStream = contactData.MediaStreams?.Customer?.Audio || {};
  const sessionInfo = {
    contactId: contactData.ContactId,
    initialContactId: contactData.InitialContactId || contactData.ContactId,
    instanceArn: contactData.InstanceARN || '',
    customerPhone: contactData.CustomerEndpoint?.Address || '',
    systemPhone: contactData.SystemEndpoint?.Address || '',
    streamArn: audioStream.StreamARN || '',
    startFragmentNumber: audioStream.StartFragmentNumber || '',
    attributes: event?.Details?.Parameters || {}
  };

  let extraAttributes = {};
  if (typeof onCallStart === 'function') {
    const res = await onCallStart(sessionInfo);
    if (res && typeof res === 'object') {
      extraAttributes = res;
    }
  }

  return {
    giggyStatus: 'ready',
    giggyContactId: sessionInfo.contactId,
    giggyVoiceId: String(voiceId),
    giggyBridgeWsUrl: String(bridgeWsUrl),
    giggyKvsStreamArn: sessionInfo.streamArn,
    ...Object.fromEntries(
      Object.entries(extraAttributes).map(([k, v]) => [String(k), v == null ? '' : String(v)])
    )
  };
}

export function createConnectGiggyBridge({
  apiKey,
  voiceId,
  contactId,
  streamArn = '',
  baseUrl = GIGGY_API_BASE,
  sttWsUrl = GIGGY_STT_WS_URL,
  onSttStart,
  onSttAudio,
  sendAudio,
  fetchImpl = globalThis.fetch
} = {}) {
  if (!contactId) throw new Error('contactId is required');
  const turnController = createCallTurnController();

  return {
    contactId,
    streamArn,
    async start() {
      const startMessage = buildGiggySttStartMessage({
        sampleRate: 16000,
        endpointing: 'external',
        metadata: {
          provider: 'amazon-connect',
          contact_id: contactId,
          stream_arn: streamArn
        }
      });
      if (typeof onSttStart === 'function') {
        await onSttStart({ wsUrl: sttWsUrl, startMessage });
      }
      return startMessage;
    },
    async pushKvsPcm8k(pcm8kBuffer) {
      const pcm16k = resamplePcm16(pcm8kBuffer, 8000, 16000);
      if (typeof onSttAudio === 'function') {
        await onSttAudio(pcm16k, { contactId, sourceSampleRate: 8000, targetSampleRate: 16000 });
      }
      return pcm16k;
    },
    async speak(text, { outputFormat = 'ulaw_8000' } = {}) {
      const { turnId, signal } = turnController.beginPlayback();
      let totalBytes = 0;
      for await (const chunk of streamGiggyTts({
        apiKey,
        voiceId,
        text,
        outputFormat,
        baseUrl,
        signal,
        fetchImpl
      })) {
        if (signal.aborted) break;
        totalBytes += chunk.length;
        if (typeof sendAudio === 'function') {
          await sendAudio(chunk, { contactId, outputFormat });
        }
      }
      return { turnId, totalBytes, aborted: signal.aborted };
    },
    convertPcmToMulaw(pcmBuffer) {
      return pcm16ToMulaw(pcmBuffer);
    },
    interrupt(reason = 'caller_barge_in') {
      turnController.interrupt(reason);
    }
  };
}

export async function lambdaHandler(event) {
  return handleConnectLambdaEvent(event);
}
