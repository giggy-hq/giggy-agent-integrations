# @giggy-integrations/amazon-connect

Amazon Connect Contact Flow generator, AWS Lambda event handler, and Kinesis Video Streams (KVS) / SIP bridge adapter for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live enterprise CCaaS qualification separate)

## Architecture

1. Amazon Connect triggers a Contact Flow built with `buildConnectContactFlow()`, starting KVS live media streaming and invoking the AWS Lambda function.
2. `handleConnectLambdaEvent()` parses the Connect event, extracts contact metadata & KVS stream ARN, optionally verifies HMAC signature, and returns Connect-compatible flat key/value contact attributes.
3. `createConnectGiggyBridge()` transcodes inbound PCM16 8 kHz KVS audio to 16 kHz for Giggy STT and streams Giggy TTS (`pcm_8000` / `ulaw_8000`) back with barge-in support.
4. `template.yaml` provides an AWS SAM deployment skeleton for the Lambda bridge.

## Exports

- `buildConnectContactFlow(options)` — generates an importable Amazon Connect Contact Flow JSON definition.
- `handleConnectLambdaEvent(event, options)` — handles Connect Lambda invocations and returns contact attributes.
- `createConnectGiggyBridge(options)` — KVS/SIP bridge adapter wired to Giggy STT and streaming TTS.

## Environment Variables

See `.env.example` for all required placeholders.

## Testing

```bash
node --test test/amazon-connect.test.mjs
```
