# @giggy-integrations/nice

NiCE CXone SIP/BYOC + Studio Virtual Agent Hub (VAH) webhook & context-transfer adapter for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live enterprise CCaaS qualification separate)

## Architecture

1. `buildNiceSipConfig()` builds NiCE CXone BYOC/SIP trunk configuration compatible with Giggy `ulaw_8000` streaming TTS.
2. `handleNiceVahRequest()` processes Virtual Agent Hub (VAH) turn webhooks with optional HMAC verification and returns VAH-compatible `prompts` / `nextAction` responses.
3. `buildNiceAgentTransfer()` builds context-rich agent transfer payloads for CXone Studio routing.
4. `createNiceToolKit()` exposes Giggy MCP / OpenAI tool definitions for CXone agent transfers and contact variable updates.

## Exports

- `buildNiceSipConfig(options)`
- `handleNiceVahRequest(params)`
- `buildNiceAgentTransfer(options)`
- `createNiceToolKit(options)`

## Environment Variables

See `.env.example` for all required placeholders.

## Testing

```bash
node --test test/nice.test.mjs
```
