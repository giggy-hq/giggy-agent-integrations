# @giggy-integrations/calcom

Cal.com API v2 integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `calcom_get_slots` — Fetch available booking slots for an event type.
- `calcom_create_booking` — Create a new booking for an attendee.
- `calcom_reschedule_booking` — Reschedule an existing booking by UID.
- `calcom_cancel_booking` — Cancel an existing booking by UID.

## Environment Variables

- `CALCOM_API_KEY` — Cal.com API key.
- `CALCOM_API_BASE_URL` — Optional override (default `https://api.cal.com/v2`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createCalcomToolKit } from '@giggy-integrations/calcom';

const kit = createCalcomToolKit({ apiKey: process.env.CALCOM_API_KEY });

const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: {
    name: 'calcom_get_slots',
    arguments: { eventTypeId: 123, startTime: '2026-12-23T00:00:00Z', endTime: '2026-12-24T00:00:00Z' }
  }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
