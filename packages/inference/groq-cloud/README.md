# @giggy-integrations/groq-cloud

Groq Cloud External Brain adapter for Giggy Voice Agents using OpenAI-compatible SSE streaming (`https://api.groq.com/openai/v1`).

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Yes | — | API key from Groq Cloud |
| `GROQ_BASE_URL` | No | `https://api.groq.com/openai/v1` | OpenAI-compatible base URL |
| `GROQ_MODEL` | No | `llama-3.3-70b-versatile` | Default chat completion model |
| `GIGGY_BRAIN_SECRET` | No | — | Optional Bearer token required on incoming Giggy requests |
| `PORT` | No | `8787` | HTTP server port |

## Usage

```js
import { createGroqBrainServer, VOICE_PRESETS } from '@giggy-integrations/groq-cloud';

const server = createGroqBrainServer({
  apiKey: process.env.GROQ_API_KEY,
  defaultModel: VOICE_PRESETS.balanced.model,
  authSecret: process.env.GIGGY_BRAIN_SECRET
});

server.listen(Number(process.env.PORT || 8787));
```

## Endpoints

- `GET /health` — Health check returning provider metadata and default model
- `POST /v1/chat/completions` — OpenAI-compatible streaming/non-streaming proxy
- `POST /giggy/respond` — Giggy Voice Agent alias accepting `transcript` or `messages`

## Tests

```bash
npm test
```
