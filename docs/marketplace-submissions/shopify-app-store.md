# Shopify App Store Submission Pack

- **Integration ID:** `shopify`
- **Package:** `packages/retail/shopify` (`@giggy-integrations/shopify`)
- **Category:** Retail
- **Portal:** https://partners.shopify.com/

## Verification Status

`contract-tested`. Automated MCP JSON-RPC, OpenAI tool schema, and HMAC-SHA256 webhook signature tests pass in CI against mocked Shopify GraphQL responses. Live development-store testing via `npm run live:smoke -- --only=shopify` is required before submitting to the Shopify App Store.

## Short Description

Enable Giggy Voice Agents to search Shopify products, check inventory, look up order status, share hosted checkout links, and record return notes via GraphQL.

## Long Description

The Giggy Shopify integration connects Giggy Voice Agents to Shopify Admin and Storefront GraphQL APIs (`2025-01`). During a live phone or web voice call, an agent can search storefront products, verify variant stock quantities by SKU or variant ID, answer order fulfillment and financial status questions, create a cart returning a hosted `checkoutUrl`, and append a return initiation note to an existing order.

For PCI safety, checkout links route customers to Shopify's hosted checkout page. Giggy Voice Agents do not collect raw payment card numbers over voice.

## Supported Capabilities

- `shopify_search_products`: Search storefront products via Storefront GraphQL.
- `shopify_check_inventory`: Check inventory quantity by SKU or variant ID via Admin GraphQL.
- `shopify_get_order_status`: Look up order fulfillment and financial status.
- `shopify_create_cart_link`: Create a Storefront cart and return a hosted `checkoutUrl`.
- `shopify_initiate_return_note`: Append a return initiation note to an order.
- MCP JSON-RPC 2.0 endpoint, OpenAI function-tool export, and HMAC-SHA256 Giggy webhook receiver.

## Authentication, Privacy & Security Summary

- **Authentication:** `SHOPIFY_SHOP_DOMAIN`, `SHOPIFY_ADMIN_ACCESS_TOKEN`, and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` (migrate to Shopify OAuth for public App Store multi-store installation).
- **Webhook Integrity:** HMAC-SHA256 verification using `GIGGY_WEBHOOK_SECRET` and `x-giggy-signature`.
- **PCI Posture:** Never collects or stores cardholder data; purchases complete on Shopify's hosted `checkoutUrl`.
- **Data Handling:** Accesses only product, inventory, cart, and order fields scoped to the merchant's configured voice workflows.

## Submission Checklist

- [ ] Provision a Shopify Partner development store with sample products, variants, and test orders.
- [ ] Run `npm run live:smoke -- --only=shopify` across all 5 GraphQL tools.
- [ ] Verify mandatory Shopify GDPR/privacy webhooks (customer data request, customer redact, shop redact) if submitting a public App Store app.
- [ ] Confirm OAuth installation, scope minimization, and App Bridge compliance where applicable.
- [ ] Prepare reviewer test store credentials, demo video, privacy policy URL, and support email.
- [ ] Submit to Shopify App Store review and update `integrations.json` only after approval.
