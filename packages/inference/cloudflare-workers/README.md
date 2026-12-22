# @giggy-integrations/cloudflare-workers

Cloudflare Workers edge External Brain, Giggy TTS/STT gateway, and Web Crypto HMAC webhook verifier. Zero Node-only dependencies in `src/index.mjs`.

> **Status: Contract-tested (mocked responses; live provider qualification separate)**

## Environment Variables & Bindings

| Binding / Var | Required | Default | Description |
| --- | --- | --- | --- |
| `AI` | No | — | Cloudflare Workers AI binding (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) |
| `WORKERS_AI_MODEL` | No | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | Workers AI model ID |
| `UPSTREAM_BASE_URL` | No | — | Optional OpenAI-compatible upstream URL (takes precedence over `env.AI`) |
| `UPSTREAM_API_KEY` | No | — | Bearer key for `UPSTREAM_BASE_URL` |
| `GIGGY_API_BASE` | No | `https://api.giggy.speech` | Giggy Speech API base URL for TTS/STT proxy |
| `GIGGY_API_KEY` | For TTS/STT | — | Giggy Speech API key (secret) |
| `GIGGY_WEBHOOK_SECRET` | For webhooks | — | Shared HMAC-SHA256 secret for `x-giggy-signature` |
| `BRAIN_AUTH_SECRET` | No | — | Optional Bearer token required on `/v1/chat/completions` and `/giggy/respond` |

## Routes

- `GET /health` — Edge worker health check
- `POST /v1/chat/completions` — External Brain SSE endpoint (Workers AI or OpenAI-compatible upstream)
- `POST /giggy/respond` — Giggy Voice Agent alias accepting `transcript` or `messages`
- `POST /giggy/tts` — Proxies text-to-speech requests to Giggy API
- `POST /giggy/stt` — Proxies speech-to-text requests to Giggy API
- `POST /webhooks/giggy` — Verifies `x-giggy-signature` with Web Crypto HMAC-SHA256

## Tests

```bash
npm test
```
