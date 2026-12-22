import {
  createOpenAICompatibleBrainServer,
  buildOpenAICompatibleRequest,
  forwardOpenAIStream,
  parseSseEvents,
  timingSafeEqualStr
} from '@giggy-integrations/core-external-brain';

export const SAMBANOVA_BASE_URL = 'https://api.sambanova.ai/v1';
export const SAMBANOVA_DEFAULT_MODEL = 'Meta-Llama-3.3-70B-Instruct';

export const VOICE_PRESETS = Object.freeze({
  balanced: Object.freeze({
    model: SAMBANOVA_DEFAULT_MODEL,
    temperature: 0.4,
    maxTokens: 512,
    systemPrompt: 'You are a concise, natural-sounding voice assistant powered by Giggy Speech.'
  }),
  lowLatency: Object.freeze({
    model: SAMBANOVA_DEFAULT_MODEL,
    temperature: 0.3,
    maxTokens: 256,
    systemPrompt: 'You are a fast voice assistant powered by Giggy Speech. Keep replies under 2 sentences.'
  })
});

export function buildSambaNovaRequest(options = {}) {
  const preset = options.preset ? VOICE_PRESETS[options.preset] : VOICE_PRESETS.balanced;
  return buildOpenAICompatibleRequest({
    model: options.model || preset?.model || SAMBANOVA_DEFAULT_MODEL,
    messages: options.messages || [],
    systemPrompt: options.systemPrompt ?? preset?.systemPrompt,
    stream: options.stream !== false,
    temperature: options.temperature ?? preset?.temperature ?? 0.4,
    maxTokens: options.maxTokens ?? preset?.maxTokens ?? 512,
    tools: options.tools
  });
}

export async function streamSambaNovaCompletion({
  apiKey,
  baseUrl = SAMBANOVA_BASE_URL,
  extraHeaders = {},
  fetchImpl = globalThis.fetch,
  signal,
  ...requestOptions
}) {
  const payload = buildSambaNovaRequest(requestOptions);
  return forwardOpenAIStream({
    baseUrl,
    apiKey,
    payload,
    extraHeaders,
    fetchImpl,
    signal
  });
}

export function createSambaNovaBrainServer({
  apiKey,
  baseUrl = SAMBANOVA_BASE_URL,
  defaultModel = SAMBANOVA_DEFAULT_MODEL,
  preset = 'balanced',
  systemPrompt,
  authSecret,
  extraHeaders = {},
  fetchImpl = globalThis.fetch
} = {}) {
  const selectedPreset = VOICE_PRESETS[preset] || VOICE_PRESETS.balanced;
  return createOpenAICompatibleBrainServer({
    providerName: 'sambanova-cloud',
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
