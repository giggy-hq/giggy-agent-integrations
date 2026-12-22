import {
  createOpenAICompatibleBrainServer,
  buildOpenAICompatibleRequest,
  forwardOpenAIStream,
  parseSseEvents,
  timingSafeEqualStr
} from '@giggy-integrations/core-external-brain';

export const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const GROQ_DEFAULT_MODEL = 'llama-3.3-70b-versatile';

export const VOICE_PRESETS = Object.freeze({
  ultraLowLatency: Object.freeze({
    model: 'llama-3.1-8b-instant',
    temperature: 0.3,
    maxTokens: 256,
    systemPrompt: 'You are a fast, concise voice assistant powered by Giggy Speech. Keep replies under 2 sentences.'
  }),
  balanced: Object.freeze({
    model: GROQ_DEFAULT_MODEL,
    temperature: 0.4,
    maxTokens: 512,
    systemPrompt: 'You are a concise, natural-sounding voice assistant powered by Giggy Speech.'
  }),
  reasoning: Object.freeze({
    model: GROQ_DEFAULT_MODEL,
    temperature: 0.2,
    maxTokens: 1024,
    systemPrompt: 'You are a thorough yet spoken-friendly voice assistant powered by Giggy Speech. Avoid markdown formatting.'
  })
});

export function buildGroqRequest(options = {}) {
  const preset = options.preset ? VOICE_PRESETS[options.preset] : VOICE_PRESETS.balanced;
  return buildOpenAICompatibleRequest({
    model: options.model || preset?.model || GROQ_DEFAULT_MODEL,
    messages: options.messages || [],
    systemPrompt: options.systemPrompt ?? preset?.systemPrompt,
    stream: options.stream !== false,
    temperature: options.temperature ?? preset?.temperature ?? 0.4,
    maxTokens: options.maxTokens ?? preset?.maxTokens ?? 512,
    tools: options.tools
  });
}

export async function streamGroqCompletion({
  apiKey,
  baseUrl = GROQ_BASE_URL,
  extraHeaders = {},
  fetchImpl = globalThis.fetch,
  signal,
  ...requestOptions
}) {
  const payload = buildGroqRequest(requestOptions);
  return forwardOpenAIStream({
    baseUrl,
    apiKey,
    payload,
    extraHeaders,
    fetchImpl,
    signal
  });
}

export function createGroqBrainServer({
  apiKey,
  baseUrl = GROQ_BASE_URL,
  defaultModel = GROQ_DEFAULT_MODEL,
  preset = 'balanced',
  systemPrompt,
  authSecret,
  extraHeaders = {},
  fetchImpl = globalThis.fetch
} = {}) {
  const selectedPreset = VOICE_PRESETS[preset] || VOICE_PRESETS.balanced;
  return createOpenAICompatibleBrainServer({
    providerName: 'groq-cloud',
    baseUrl,
    apiKey,
    defaultModel: defaultModel || selectedPreset.model,
    systemPrompt: systemPrompt || selectedPreset.systemPrompt,
    authSecret,
    extraHeaders,
    fetchImpl
  });
}

export function startGroqBrainServer({ port = Number(process.env.PORT || 8787), ...options } = {}) {
  const server = createGroqBrainServer({
    ...options,
    apiKey: options.apiKey ?? process.env.GROQ_API_KEY,
    baseUrl: options.baseUrl ?? process.env.GROQ_BASE_URL ?? GROQ_BASE_URL,
    defaultModel: options.defaultModel ?? process.env.GROQ_MODEL ?? GROQ_DEFAULT_MODEL,
    authSecret: options.authSecret ?? process.env.GIGGY_BRAIN_SECRET
  });
  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

export { parseSseEvents, timingSafeEqualStr };
