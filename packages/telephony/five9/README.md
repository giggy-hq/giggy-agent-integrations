# @giggy-integrations/five9

Five9 BYOC SIP Trunking + Five9 IVA / Studio external webhook & agent-handoff adapter for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live enterprise CCaaS qualification separate)

## Architecture

1. `buildFive9SipConfig()` configures Five9 BYOC SIP trunking with TLS/SRTP and Giggy `ulaw_8000` audio compatibility.
2. `handleFive9Webhook()` verifies optional HMAC signatures and processes Five9 IVA / Studio external webhook turns.
3. `buildFive9HandoffPayload()` constructs skill-transfer payloads carrying conversation summary, CAVs, and transcript context.
4. `createFive9ToolKit()` exposes Giggy MCP / OpenAI tool definitions for warm handoff and CAV updates.

## Exports

- `buildFive9SipConfig(options)`
- `handleFive9Webhook(params)`
- `buildFive9HandoffPayload(options)`
- `createFive9ToolKit(options)`

## Environment Variables

See `.env.example` for all required placeholders.

## Testing

```bash
node --test test/five9.test.mjs
```
