# Salesforce AppExchange Submission Pack

- **Integration ID:** `salesforce`
- **Package:** `packages/crm/salesforce` (`@giggy-integrations/salesforce`)
- **Category:** CRM
- **Portal:** https://developer.salesforce.com/signup (Partner Community / AppExchange: https://partners.salesforce.com/)

## Verification Status

`contract-tested`. Automated MCP JSON-RPC, OpenAI tool export, and HMAC-SHA256 webhook signature tests pass in CI against mocked Salesforce REST API responses. Live Developer Edition testing via `npm run live:smoke -- --only=salesforce` and Salesforce Security Review are required before AppExchange listing.

## Short Description

Connect Giggy Voice Agents to the Salesforce REST API (`v60.0`) for SOQL contact lookup, lead and case creation, and post-call Task activity logging.

## Long Description

The Giggy Salesforce integration exposes Salesforce REST API operations (`v60.0`) as MCP JSON-RPC 2.0 tools and OpenAI function tools for Giggy Voice Agents. Agents can look up existing contacts via SOQL by `email`, `phone`, or `name`, create new Leads or Cases during a conversation, and log completed calls as Salesforce Tasks (`TaskSubtype: 'Call'`).

Inbound post-session webhooks from Giggy are verified using HMAC-SHA256 (`x-giggy-signature`) before updating CRM records.

## Supported Capabilities

- `salesforce_lookup_contact`: Look up a Contact via SOQL by `email`, `phone`, or `name`.
- `salesforce_create_lead`: Create a Salesforce Lead record.
- `salesforce_create_case`: Create a Salesforce Case record.
- `salesforce_log_call_activity`: Log a completed call as a Salesforce Task (`TaskSubtype: 'Call'`).
- MCP JSON-RPC 2.0 server, OpenAI tool schema export, and signed Giggy webhook handler.

## Authentication, Privacy & Security Summary

- **Authentication:** `SALESFORCE_INSTANCE_URL` and OAuth bearer access token (`SALESFORCE_ACCESS_TOKEN`). Use Connected App OAuth 2.0 flows with least-privilege scopes for customer deployments.
- **Webhook Integrity:** HMAC-SHA256 verification via `GIGGY_WEBHOOK_SECRET` and `x-giggy-signature`.
- **Input Safety:** Validate and escape query inputs before executing SOQL lookups; never log bearer tokens or customer PII.
- **Data Handling:** Reads and writes only Contact, Lead, Case, and Task objects configured for the voice agent workflow.

## Submission Checklist

- [ ] Provision a Salesforce Developer Edition org and Connected App.
- [ ] Run `npm run live:smoke -- --only=salesforce` to verify contact lookup, lead/case creation, and call Task logging.
- [ ] Complete static/dynamic security scanning artifacts required for Salesforce AppExchange Security Review.
- [ ] Register in the Salesforce Partner Community and confirm AppExchange listing fee/tier requirements.
- [ ] Prepare installation guide, test org credentials, privacy policy URL, and support contact.
- [ ] Update `integrations.json` to `partner-listed` only after AppExchange Security Review passes and the listing is live.
