# @giggy-integrations/sambanova-cloud

SambaNova Cloud External Brain adapter for Giggy Voice Agents using OpenAI-compatible SSE streaming (`https://api.sambanova.ai/v1`).

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `SAMBANOVA_API_KEY` | Yes | — | API key from SambaNova Cloud |
| `SAMBANOVA_BASE_URL` | No | `https://api.sambanova.ai/v1` | OpenAI-compatible base URL |
| `SAMBANOVA_MODEL` | No | `Meta-Llama-3.3-70B-Instruct` | Default chat completion model |
| `GIGGY_BRAIN_SECRET` | No | — | Optional Bearer token required on incoming Giggy requests |
| `PORT` | No | `8789` | HTTP server port |

## Usage

```js
import { createSambaNovaBrainServer } from '@giggy-integrations/sambanova-cloud';

const server = createSambaNovaBrainServer({
  apiKey: process.env.SAMBANOVA_API_KEY,
  authSecret: process.env.GIGGY_BRAIN_SECRET
});

server.listen(Number(process.env.PORT || 8789));
```

## Endpoints

- `GET /health` — Health check returning provider metadata and default model
- `POST /v1/chat/completions` — OpenAI-compatible streaming/non-streaming proxy
- `POST /giggy/respond` — Giggy Voice Agent alias accepting `transcript` or `messages`

## Tests

```bash
npm test
```
