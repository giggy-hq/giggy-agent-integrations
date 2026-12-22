# Deployment Guide

This directory holds the container, Compose, and SIP provisioning files for running `@giggy-integrations/*` packages in production.

## Environment

Create a `.env` file at the repository root (do not commit it). Common variables include:

- `GIGGY_API_KEY`: Giggy API key used by voice bridges.
- `GIGGY_VOICE_ID`: default `voice_id` for Giggy TTS streaming.
- `GIGGY_BRAIN_SECRET`: shared bearer value checked by external-brain HTTP servers.
- `GIGGY_WEBHOOK_SECRET`: HMAC signing key checked by toolkit `/webhooks/giggy` endpoints.
- Provider keys such as `GROQ_API_KEY`, `TOGETHER_API_KEY`, `SAMBANOVA_API_KEY`, `STRIPE_SECRET_KEY`, and `SHOPIFY_ADMIN_TOKEN`.

## Docker and Docker Compose

The single [Dockerfile](Dockerfile) builds on `node:22-alpine`, installs workspace links with `npm install --ignore-scripts`, and launches the package selected by `INTEGRATION_PACKAGE` on `PORT` via [start-integration.mjs](start-integration.mjs).

Build and start a profile from the repository root:

```bash
# External brain SSE proxies (Groq, Together, SambaNova)
docker compose -f deploy/docker-compose.yml --profile external-brain up --build

# MCP and webhook tool servers (Stripe, Shopify, HubSpot, Cal.com, and more)
docker compose -f deploy/docker-compose.yml --profile mcp-tools up --build

# Carrier media-bridge adapter containers (print library usage until wired to a WS server)
docker compose -f deploy/docker-compose.yml --profile telephony up --build
```

Run one standalone container:

```bash
docker build -f deploy/Dockerfile -t giggy-integration .
docker run --rm -p 8787:8787 --env-file .env \
  -e INTEGRATION_PACKAGE=@giggy-integrations/groq-cloud \
  giggy-integration
```

Check health:

```bash
curl http://127.0.0.1:8787/health
```

## Cloudflare Workers

The `@giggy-integrations/cloudflare-workers` package runs directly on Workers AI using `packages/inference/cloudflare-workers/wrangler.jsonc`.

```bash
npx wrangler deploy --config packages/inference/cloudflare-workers/wrangler.jsonc
npx wrangler secret put GIGGY_BRAIN_SECRET --config packages/inference/cloudflare-workers/wrangler.jsonc
```

## Amazon Connect

The `@giggy-integrations/amazon-connect` package includes an AWS SAM template at `packages/telephony/amazon-connect/template.yaml`.

```bash
sam build --template-file packages/telephony/amazon-connect/template.yaml
sam deploy --guided --template-file packages/telephony/amazon-connect/template.yaml
```

Provide `GiggyApiKey` (your Giggy API key), `GiggyVoiceId` (your `voice_id`), `ConnectInstanceId`, and `GiggyBridgeWsUrl` during deployment. Store production credentials in AWS Secrets Manager or SSM Parameter Store.

## LiveKit SIP Provisioning

Use [livekit-sip-provision.mjs](livekit-sip-provision.mjs) to validate inbound trunk, outbound trunk, and dispatch rule configs built by `@giggy-integrations/sip-trunking`:

```bash
# Validate and print redacted JSON without contacting LiveKit
node deploy/livekit-sip-provision.mjs --dry-run

# Print LiveKit CLI apply instructions and redacted JSON
node deploy/livekit-sip-provision.mjs --apply
```

Optional environment variables: `SIP_PHONE_NUMBERS` (comma-separated E.164 list), `SIP_OUTBOUND_ADDRESS`, `SIP_TRANSPORT` (`tls`, `tcp`, `udp`, or `auto`), `SIP_URI`, `SIP_ALLOWED_ADDRESSES`, `SIP_ALLOWED_NUMBERS`, `SIP_ROOM_PREFIX`, `SIP_AGENT_NAME`, `SIP_AUTH_USERNAME`, and `SIP_AUTH_PASSWORD` (always redacted in CLI output).

## Tests

```bash
node --test deploy/deploy.test.mjs
```
