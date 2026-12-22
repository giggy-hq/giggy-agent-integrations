# @giggy-integrations/slack

Slack Web API integration for Giggy Voice Agents, including Block Kit formatted post-call summaries.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `slack_post_message` — Post a plain-text or Block Kit message to a Slack channel.
- `slack_lookup_user_by_email` — Resolve a Slack user profile by email address.
- `slack_post_call_summary` — Post a formatted Block Kit voice call summary to a channel.

## Environment Variables

- `SLACK_BOT_TOKEN` — Slack Bot User OAuth Token (`chat:write`, `users:read.email`).
- `SLACK_DEFAULT_CHANNEL` — Optional default channel ID for call summaries and webhooks.
- `SLACK_API_BASE_URL` — Optional override (default `https://slack.com/api`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createSlackToolKit } from '@giggy-integrations/slack';

const kit = createSlackToolKit({
  botToken: process.env.SLACK_BOT_TOKEN,
  defaultChannel: process.env.SLACK_DEFAULT_CHANNEL
});

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'slack_post_call_summary', arguments: { callId: 'c_1', summary: 'Booked demo.' } }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
