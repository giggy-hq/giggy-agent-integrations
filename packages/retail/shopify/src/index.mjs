import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

export function createShopifyToolKit({
  shopDomain = process.env.SHOPIFY_SHOP_DOMAIN,
  adminAccessToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,
  storefrontAccessToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN,
  apiVersion = process.env.SHOPIFY_API_VERSION || '2025-01',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const adminGraphql = async (query, variables = {}) => {
    if (!shopDomain || !adminAccessToken) {
      throw new Error('Shopify shopDomain and adminAccessToken are required');
    }
    const res = await providerFetch(
      `https://${shopDomain}/admin/api/${apiVersion}/graphql.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': adminAccessToken
        },
        body: JSON.stringify({ query, variables })
      },
      fetchImpl
    );
    if (res?.errors?.length) {
      throw new Error(`Shopify Admin GraphQL error: ${res.errors[0].message}`);
    }
    return res.data;
  };

  const storefrontGraphql = async (query, variables = {}) => {
    if (!shopDomain || !storefrontAccessToken) {
      throw new Error('Shopify shopDomain and storefrontAccessToken are required');
    }
    const res = await providerFetch(
      `https://${shopDomain}/api/${apiVersion}/graphql.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Storefront-Access-Token': storefrontAccessToken
        },
        body: JSON.stringify({ query, variables })
      },
      fetchImpl
    );
    if (res?.errors?.length) {
      throw new Error(`Shopify Storefront GraphQL error: ${res.errors[0].message}`);
    }
    return res.data;
  };

  const tools = [
    defineTool({
      name: 'shopify_search_products',
      description: 'Search Shopify products using Storefront GraphQL.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          first: { type: 'number' }
        },
        required: ['query']
      },
      execute: async ({ query, first = 5 }) => {
        const data = await storefrontGraphql(
          `query SearchProducts($query: String!, $first: Int!) {
            products(first: $first, query: $query) {
              edges { node { id title handle availableForSale } }
            }
          }`,
          { query, first }
        );
        return { products: (data?.products?.edges || []).map((e) => e.node) };
      }
    }),
    defineTool({
      name: 'shopify_check_inventory',
      description: 'Check product variant inventory quantity by SKU or variant ID.',
      inputSchema: {
        type: 'object',
        properties: {
          sku: { type: 'string' },
          variantId: { type: 'string' }
        },
        required: []
      },
      execute: async ({ sku, variantId }) => {
        if (!sku && !variantId) throw new Error('Provide either sku or variantId');
        const data = await adminGraphql(
          `query CheckInventory($query: String) {
            productVariants(first: 1, query: $query) {
              edges { node { id sku inventoryQuantity title } }
            }
          }`,
          { query: sku ? `sku:${sku}` : `id:${variantId}` }
        );
        const variant = data?.productVariants?.edges?.[0]?.node || null;
        return { found: Boolean(variant), variant };
      }
    }),
    defineTool({
      name: 'shopify_get_order_status',
      description: 'Get fulfillment and financial status for a Shopify order.',
      inputSchema: {
        type: 'object',
        properties: {
          orderName: { type: 'string' },
          orderId: { type: 'string' }
        },
        required: []
      },
      execute: async ({ orderName, orderId }) => {
        if (!orderName && !orderId) throw new Error('Provide either orderName or orderId');
        const query = orderName ? `name:${orderName}` : `id:${orderId}`;
        const data = await adminGraphql(
          `query GetOrderStatus($query: String!) {
            orders(first: 1, query: $query) {
              edges { node { id name displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } } }
            }
          }`,
          { query }
        );
        const order = data?.orders?.edges?.[0]?.node || null;
        return { found: Boolean(order), order };
      }
    }),
    defineTool({
      name: 'shopify_create_cart_link',
      description: 'Create a Storefront cart and return a hosted checkout URL.',
      inputSchema: {
        type: 'object',
        properties: {
          lines: { type: 'array' },
          buyerEmail: { type: 'string' }
        },
        required: ['lines']
      },
      execute: async ({ lines, buyerEmail }) => {
        const input = { lines };
        if (buyerEmail) input.buyerIdentity = { email: buyerEmail };
        const data = await storefrontGraphql(
          `mutation CartCreate($input: CartInput!) {
            cartCreate(input: $input) {
              cart { id checkoutUrl }
              userErrors { field message }
            }
          }`,
          { input }
        );
        const userErrors = data?.cartCreate?.userErrors || [];
        if (userErrors.length) throw new Error(userErrors[0].message);
        return data?.cartCreate?.cart || null;
      }
    }),
    defineTool({
      name: 'shopify_initiate_return_note',
      description: 'Attach a return request note to a Shopify order via Admin GraphQL.',
      inputSchema: {
        type: 'object',
        properties: {
          orderId: { type: 'string' },
          reason: { type: 'string' },
          note: { type: 'string' }
        },
        required: ['orderId', 'reason']
      },
      execute: async ({ orderId, reason, note = '' }) => {
        const combined = `[Giggy Return Request] Reason: ${reason}${note ? ` | Note: ${note}` : ''}`;
        const data = await adminGraphql(
          `mutation OrderUpdate($input: OrderInput!) {
            orderUpdate(input: $input) {
              order { id note }
              userErrors { field message }
            }
          }`,
          { input: { id: orderId, note: combined } }
        );
        const userErrors = data?.orderUpdate?.userErrors || [];
        if (userErrors.length) throw new Error(userErrors[0].message);
        return data?.orderUpdate?.order || null;
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      return { recorded: true, sessionId: payload.session_id || null, shopDomain };
    }
  };

  return createToolKit({
    name: 'giggy-shopify-toolkit',
    version: '1.0.0',
    provider: 'shopify',
    tools,
    webhookHandlers
  });
}
