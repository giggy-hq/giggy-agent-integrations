import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createShopifyToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('shopify tools execute GraphQL operations via mocked fetch', async () => {
  const fetchImpl = async (_url, opts) => {
    const { query } = JSON.parse(opts.body);
    if (query.includes('SearchProducts')) {
      return mockResponse({ data: { products: { edges: [{ node: { id: 'gid://shopify/Product/1', title: 'Rain Jacket' } }] } } });
    }
    if (query.includes('CheckInventory')) {
      return mockResponse({ data: { productVariants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/1', sku: 'RJ-01', inventoryQuantity: 12 } }] } } });
    }
    if (query.includes('GetOrderStatus')) {
      return mockResponse({ data: { orders: { edges: [{ node: { id: 'gid://shopify/Order/99', name: '#1001', displayFulfillmentStatus: 'FULFILLED' } }] } } });
    }
    if (query.includes('CartCreate')) {
      return mockResponse({ data: { cartCreate: { cart: { id: 'gid://shopify/Cart/1', checkoutUrl: 'https://example-store.myshopify.com/cart/c/1' }, userErrors: [] } } });
    }
    if (query.includes('OrderUpdate')) {
      return mockResponse({ data: { orderUpdate: { order: { id: 'gid://shopify/Order/99', note: '[Giggy Return Request] Reason: Wrong size' }, userErrors: [] } } });
    }
    return mockResponse({ errors: [{ message: 'Unhandled query' }] }, 400);
  };

  const kit = createShopifyToolKit({
    shopDomain: 'example-store.myshopify.com',
    adminAccessToken: 'admin_test_token',
    storefrontAccessToken: 'sf_test_token',
    fetchImpl
  });

  const search = await kit.callTool('shopify_search_products', { query: 'jacket' });
  assert.equal(search.ok, true);
  assert.equal(search.data.products[0].title, 'Rain Jacket');

  const inv = await kit.callTool('shopify_check_inventory', { sku: 'RJ-01' });
  assert.equal(inv.ok, true);
  assert.equal(inv.data.variant.inventoryQuantity, 12);

  const order = await kit.callTool('shopify_get_order_status', { orderName: '#1001' });
  assert.equal(order.ok, true);
  assert.equal(order.data.order.displayFulfillmentStatus, 'FULFILLED');

  const cart = await kit.callTool('shopify_create_cart_link', { lines: [{ merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 1 }] });
  assert.equal(cart.ok, true);
  assert.match(cart.data.checkoutUrl, /myshopify\.com/);

  const ret = await kit.callTool('shopify_initiate_return_note', { orderId: 'gid://shopify/Order/99', reason: 'Wrong size' });
  assert.equal(ret.ok, true);
  assert.match(ret.data.note, /Wrong size/);
});

test('shopify validation, MCP tools/call, and signed webhook dispatch', async () => {
  const fetchImpl = async () =>
    mockResponse({ data: { products: { edges: [{ node: { id: 'p1', title: 'Hat' } }] } } });
  const kit = createShopifyToolKit({
    shopDomain: 'example-store.myshopify.com',
    adminAccessToken: 'admin_test_token',
    storefrontAccessToken: 'sf_test_token',
    fetchImpl
  });

  const bad = await kit.callTool('shopify_create_cart_link', { lines: 'not-an-array' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /array/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'shopify_search_products', arguments: { query: 'hat' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).products[0].title, 'Hat');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_shop_1' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.recorded, true);
});
