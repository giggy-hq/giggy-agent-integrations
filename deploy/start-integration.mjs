import { pathToFileURL } from 'node:url';

const INTEGRATION_TARGETS = Object.freeze([
  // External brain HTTP/SSE servers
  {
    packageName: '@giggy-integrations/groq-cloud',
    kind: 'external-brain',
    factoryExport: 'createGroqBrainServer',
    apiKeyEnv: 'GROQ_API_KEY',
    baseUrlEnv: 'GROQ_BASE_URL',
    modelEnv: 'GROQ_MODEL'
  },
  {
    packageName: '@giggy-integrations/together-ai',
    kind: 'external-brain',
    factoryExport: 'createTogetherBrainServer',
    apiKeyEnv: 'TOGETHER_API_KEY',
    baseUrlEnv: 'TOGETHER_BASE_URL',
    modelEnv: 'TOGETHER_MODEL'
  },
  {
    packageName: '@giggy-integrations/sambanova-cloud',
    kind: 'external-brain',
    factoryExport: 'createSambaNovaBrainServer',
    apiKeyEnv: 'SAMBANOVA_API_KEY',
    baseUrlEnv: 'SAMBANOVA_BASE_URL',
    modelEnv: 'SAMBANOVA_MODEL'
  },

  // Automation MCP/webhook toolkits
  { packageName: '@giggy-integrations/zapier', kind: 'toolkit', factoryExport: 'createZapierToolKit' },
  { packageName: '@giggy-integrations/n8n', kind: 'toolkit', factoryExport: 'createN8nToolKit' },
  { packageName: '@giggy-integrations/make', kind: 'toolkit', factoryExport: 'createMakeToolKit' },

  // Contact center toolkits
  { packageName: '@giggy-integrations/five9', kind: 'toolkit', factoryExport: 'createFive9ToolKit' },
  { packageName: '@giggy-integrations/nice', kind: 'toolkit', factoryExport: 'createNiceToolKit' },

  // CRM toolkits
  { packageName: '@giggy-integrations/jotform', kind: 'toolkit', factoryExport: 'createJotformToolKit' },
  { packageName: '@giggy-integrations/zoho', kind: 'toolkit', factoryExport: 'createZohoToolKit' },
  { packageName: '@giggy-integrations/salesforce', kind: 'toolkit', factoryExport: 'createSalesforceToolKit' },
  { packageName: '@giggy-integrations/pipedrive', kind: 'toolkit', factoryExport: 'createPipedriveToolKit' },
  { packageName: '@giggy-integrations/monday', kind: 'toolkit', factoryExport: 'createMondayToolKit' },

  // Customer support toolkits
  { packageName: '@giggy-integrations/zendesk', kind: 'toolkit', factoryExport: 'createZendeskToolKit' },
  { packageName: '@giggy-integrations/servicenow', kind: 'toolkit', factoryExport: 'createServiceNowToolKit' },

  // Data platform toolkits
  { packageName: '@giggy-integrations/asana', kind: 'toolkit', factoryExport: 'createAsanaToolKit' },
  { packageName: '@giggy-integrations/palantir-foundry', kind: 'toolkit', factoryExport: 'createPalantirFoundryToolKit' },
  { packageName: '@giggy-integrations/airtable', kind: 'toolkit', factoryExport: 'createAirtableToolKit' },

  // Payment and retail toolkits
  { packageName: '@giggy-integrations/stripe', kind: 'toolkit', factoryExport: 'createStripeToolKit' },
  { packageName: '@giggy-integrations/shopify', kind: 'toolkit', factoryExport: 'createShopifyToolKit' },

  // Scheduling and communication toolkits
  { packageName: '@giggy-integrations/supabase', kind: 'toolkit', factoryExport: 'createSupabaseToolKit' },
  { packageName: '@giggy-integrations/slack', kind: 'toolkit', factoryExport: 'createSlackToolKit' },
  { packageName: '@giggy-integrations/mailchimp', kind: 'toolkit', factoryExport: 'createMailchimpToolKit' },
  { packageName: '@giggy-integrations/calendly', kind: 'toolkit', factoryExport: 'createCalendlyToolKit' },
  { packageName: '@giggy-integrations/calcom', kind: 'toolkit', factoryExport: 'createCalcomToolKit' },
  { packageName: '@giggy-integrations/docusign', kind: 'toolkit', factoryExport: 'createDocusignToolKit' },
  { packageName: '@giggy-integrations/hubspot', kind: 'toolkit', factoryExport: 'createHubspotToolKit' },

  // Library-only, serverless, and media-bridge adapters
  {
    packageName: '@giggy-integrations/cloudflare-workers',
    kind: 'library-only',
    usage: 'Deploy with Wrangler: npx wrangler deploy --config packages/inference/cloudflare-workers/wrangler.jsonc'
  },
  {
    packageName: '@giggy-integrations/amazon-connect',
    kind: 'library-only',
    usage: 'Deploy with AWS SAM: sam deploy --template-file packages/telephony/amazon-connect/template.yaml'
  },
  {
    packageName: '@giggy-integrations/sip-trunking',
    kind: 'library-only',
    usage: 'Provision trunks with: node deploy/livekit-sip-provision.mjs --dry-run (or --apply)'
  },
  {
    packageName: '@giggy-integrations/twilio',
    kind: 'library-only',
    usage: 'Library adapter: import createTwilioBridgeSession and buildTwimlStreamResponse inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/telnyx',
    kind: 'library-only',
    usage: 'Library adapter: import the Telnyx bridge helpers inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/vonage',
    kind: 'library-only',
    usage: 'Library adapter: import the Vonage bridge helpers inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/plivo',
    kind: 'library-only',
    usage: 'Library adapter: import the Plivo bridge helpers inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/exotel',
    kind: 'library-only',
    usage: 'Library adapter: import the Exotel bridge helpers inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/ozonetel',
    kind: 'library-only',
    usage: 'Library adapter: import the Ozonetel bridge helpers inside your WebSocket media server.'
  },
  {
    packageName: '@giggy-integrations/genesys',
    kind: 'library-only',
    usage: 'Library adapter: import the Genesys AudioHook helpers inside your WebSocket media server.'
  }
]);

export const ALLOWED_PACKAGES = new Map(
  INTEGRATION_TARGETS.map((entry) => [entry.packageName, entry])
);

export function resolvePackageTarget(packageName) {
  if (typeof packageName !== 'string' || !packageName.trim()) {
    throw new Error('INTEGRATION_PACKAGE is required (for example: @giggy-integrations/groq-cloud)');
  }
  const normalized = packageName.trim();
  const target = ALLOWED_PACKAGES.get(normalized);
  if (!target) {
    const sample = Array.from(ALLOWED_PACKAGES.keys()).slice(0, 6).join(', ');
    throw new Error(
      `Unsupported INTEGRATION_PACKAGE "${normalized}". Must be one of the ${ALLOWED_PACKAGES.size} allowlisted workspace packages (for example: ${sample}).`
    );
  }
  return target;
}

function parsePort(rawPort = process.env.PORT || '8787') {
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

function printLibraryUsage(target) {
  console.log(`${target.packageName} does not expose a standalone HTTP server.`);
  console.log(`Usage: ${target.usage}`);
}

export async function startIntegration({
  packageName = process.env.INTEGRATION_PACKAGE,
  port = parsePort(),
  host = process.env.HOST || '0.0.0.0',
  registerSignalHandlers = isMainModule
} = {}) {
  const target = resolvePackageTarget(packageName);

  if (target.kind === 'library-only') {
    printLibraryUsage(target);
    return { mode: 'library-only', target };
  }

  const mod = await import(target.packageName);
  const factory = mod[target.factoryExport];
  if (typeof factory !== 'function') {
    throw new Error(`Expected export "${target.factoryExport}" not found in ${target.packageName}`);
  }

  let server;
  if (target.kind === 'external-brain') {
    const options = {
      apiKey: process.env[target.apiKeyEnv],
      authSecret: process.env.GIGGY_BRAIN_SECRET
    };
    if (process.env[target.baseUrlEnv]) options.baseUrl = process.env[target.baseUrlEnv];
    if (process.env[target.modelEnv]) options.defaultModel = process.env[target.modelEnv];
    server = factory(options);
  } else {
    const toolkit = factory();
    server = toolkit.createHttpServer({
      webhookSecret: process.env.GIGGY_WEBHOOK_SECRET
    });
  }

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  const address = server.address();
  const boundPort = typeof address === 'object' && address !== null ? address.port : port;
  console.log(`Listening: ${target.packageName} (${target.kind}) on http://${host}:${boundPort}`);

  if (registerSignalHandlers) {
    const shutdown = (signal) => {
      console.log(`Received ${signal}, shutting down ${target.packageName}`);
      server.close(() => process.exit(0));
    };
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
  }

  return { mode: 'server', target, server, host, port: boundPort };
}

const isMainModule =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  startIntegration().catch((err) => {
    console.error(`Startup error: ${err.message}`);
    process.exit(1);
  });
}
