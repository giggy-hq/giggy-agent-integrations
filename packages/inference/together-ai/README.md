# @giggy-integrations/together-ai

Together AI External Brain adapter for Giggy Voice Agents using OpenAI-compatible SSE streaming (`https://api.together.xyz/v1`).

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `TOGETHER_API_KEY` | Yes | — | API key from Together AI |
| `TOGETHER_BASE_URL` | No | `https://api.together.xyz/v1` | OpenAI-compatible base URL |
| `TOGETHER_MODEL` | No | `meta-llama/Llama-3.3-70B-Instruct-Turbo` | Default chat completion model |
| `GIGGY_BRAIN_SECRET` | No | — | Optional Bearer token required on incoming Giggy requests |
| `PORT` | No | `8788` | HTTP server port |

## Usage

```js
import { createTogetherBrainServer } from '@giggy-integrations/together-ai';

const server = createTogetherBrainServer({
  apiKey: process.env.TOGETHER_API_KEY,
  authSecret: process.env.GIGGY_BRAIN_SECRET
});

server.listen(Number(process.env.PORT || 8788));
```

## Endpoints

- `GET /health` — Health check returning provider metadata and default model
- `POST /v1/chat/completions` — OpenAI-compatible streaming/non-streaming proxy
- `POST /giggy/respond` — Giggy Voice Agent alias accepting `transcript` or `messages`

## Tests

```bash
npm test
```
