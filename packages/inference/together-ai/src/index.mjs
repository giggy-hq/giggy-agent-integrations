import {
  createOpenAICompatibleBrainServer,
  buildOpenAICompatibleRequest,
  forwardOpenAIStream,
  parseSseEvents,
  timingSafeEqualStr
} from '@giggy-integrations/core-external-brain';

export const TOGETHER_BASE_URL = 'https://api.together.xyz/v1';
export const TOGETHER_DEFAULT_MODEL = 'meta-llama/Llama-3.3-70B-Instruct-Turbo';

export const VOICE_PRESETS = Object.freeze({
  balanced: Object.freeze({
    model: TOGETHER_DEFAULT_MODEL,
    temperature: 0.4,
    maxTokens: 512,
    systemPrompt: 'You are a concise, natural-sounding voice assistant powered by Giggy Speech.'
  }),
  concise: Object.freeze({
    model: TOGETHER_DEFAULT_MODEL,
    temperature: 0.3,
    maxTokens: 256,
    systemPrompt: 'You are a fast voice assistant powered by Giggy Speech. Keep replies short and conversational.'
  })
});

export function buildTogetherRequest(options = {}) {
  const preset = options.preset ? VOICE_PRESETS[options.preset] : VOICE_PRESETS.balanced;
  return buildOpenAICompatibleRequest({
    model: options.model || preset?.model || TOGETHER_DEFAULT_MODEL,
    messages: options.messages || [],
    systemPrompt: options.systemPrompt ?? preset?.systemPrompt,
    stream: options.stream !== false,
    temperature: options.temperature ?? preset?.temperature ?? 0.4,
    maxTokens: options.maxTokens ?? preset?.maxTokens ?? 512,
    tools: options.tools
  });
}

export async function streamTogetherCompletion({
  apiKey,
  baseUrl = TOGETHER_BASE_URL,
  extraHeaders = {},
  fetchImpl = globalThis.fetch,
  signal,
  ...requestOptions
}) {
  const payload = buildTogetherRequest(requestOptions);
  return forwardOpenAIStream({
    baseUrl,
    apiKey,
    payload,
    extraHeaders,
    fetchImpl,
    signal
  });
}

export function createTogetherBrainServer({
  apiKey,
  baseUrl = TOGETHER_BASE_URL,
  defaultModel = TOGETHER_DEFAULT_MODEL,
  preset = 'balanced',
  systemPrompt,
  authSecret,
  extraHeaders = {},
  fetchImpl = globalThis.fetch
} = {}) {
  const selectedPreset = VOICE_PRESETS[preset] || VOICE_PRESETS.balanced;
  return createOpenAICompatibleBrainServer({
    providerName: 'together-ai',
    baseUrl,
    apiKey,
    defaultModel: defaultModel || selectedPreset.model,
    systemPrompt: systemPrompt || selectedPreset.systemPrompt,
    authSecret,
    extraHeaders,
    fetchImpl
  });
}

export { parseSseEvents, timingSafeEqualStr };
