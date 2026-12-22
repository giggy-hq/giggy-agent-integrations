import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_CATALOG_PATH = path.resolve(process.cwd(), 'integrations.json');

const PHASE_LABELS = {
  1: 'Phase 1: Inference Providers and Core Automation',
  2: 'Phase 2: Scheduling, Comms, Payments, and Retail',
  3: 'Phase 3: CRM, Customer Support, and Data Platforms',
  4: 'Phase 4: Contact Center and Telephony'
};

function trimSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

function toBasicAuth(user, pass) {
  return 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
}

function jsonOk(res, body) {
  return res.ok && body !== null && typeof body === 'object'
    ? { ok: true, detail: `HTTP ${res.status}` }
    : { ok: false, detail: `HTTP ${res.status} (expected JSON object)` };
}

function statusOk(res) {
  return res.ok
    ? { ok: true, detail: `HTTP ${res.status}` }
    : { ok: false, detail: `HTTP ${res.status}` };
}

export const SMOKE_REGISTRY = [
  // Phase 1: Inference Providers and Core Automation (7)
  {
    id: 'groq-cloud',
    name: 'Groq Cloud',
    phase: 1,
    category: 'Inference Provider',
    requiredEnv: ['GROQ_API_KEY'],
    optionalEnv: ['GROQ_BASE_URL', 'GROQ_MODEL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1')}/models`,
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` }
    }),
    validateResponse: (res, body) =>
      res.ok && Array.isArray(body?.data)
        ? { ok: true, detail: `HTTP ${res.status} (${body.data.length} models)` }
        : { ok: false, detail: `HTTP ${res.status} (missing models list)` }
  },
  {
    id: 'together-ai',
    name: 'Together AI',
    phase: 1,
    category: 'Inference Provider',
    requiredEnv: ['TOGETHER_API_KEY'],
    optionalEnv: ['TOGETHER_BASE_URL', 'TOGETHER_MODEL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.TOGETHER_BASE_URL || 'https://api.together.xyz/v1')}/models`,
      headers: { Authorization: `Bearer ${env.TOGETHER_API_KEY}` }
    }),
    validateResponse: (res, body) =>
      res.ok && (Array.isArray(body) || Array.isArray(body?.data))
        ? { ok: true, detail: `HTTP ${res.status}` }
        : { ok: false, detail: `HTTP ${res.status} (missing models list)` }
  },
  {
    id: 'sambanova-cloud',
    name: 'SambaNova Cloud',
    phase: 1,
    category: 'Inference Provider',
    requiredEnv: ['SAMBANOVA_API_KEY'],
    optionalEnv: ['SAMBANOVA_BASE_URL', 'SAMBANOVA_MODEL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.SAMBANOVA_BASE_URL || 'https://api.sambanova.ai/v1')}/models`,
      headers: { Authorization: `Bearer ${env.SAMBANOVA_API_KEY}` }
    }),
    validateResponse: (res, body) =>
      res.ok && Array.isArray(body?.data)
        ? { ok: true, detail: `HTTP ${res.status} (${body.data.length} models)` }
        : { ok: false, detail: `HTTP ${res.status} (missing models list)` }
  },
  {
    id: 'cloudflare-workers',
    name: 'Cloudflare Workers',
    phase: 1,
    category: 'Inference Provider',
    requiredEnv: ['CLOUDFLARE_WORKER_URL'],
    optionalEnv: ['GIGGY_WEBHOOK_SECRET', 'UPSTREAM_BASE_URL', 'UPSTREAM_API_KEY'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.CLOUDFLARE_WORKER_URL)}/health`,
      headers: { Accept: 'application/json' }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'zapier',
    name: 'Zapier',
    phase: 1,
    category: 'Automation',
    requiredEnv: ['ZAPIER_WEBHOOK_URL'],
    optionalEnv: ['ZAPIER_APP_ID', 'GIGGY_WEBHOOK_SECRET'],
    buildRequest: (env) => ({
      method: 'POST',
      url: env.ZAPIER_WEBHOOK_URL,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'giggy.smoke_test', source: 'live-smoke', dry_check: true })
    }),
    validateResponse: statusOk
  },
  {
    id: 'n8n',
    name: 'n8n',
    phase: 1,
    category: 'Automation',
    requiredEnv: ['N8N_WEBHOOK_URL'],
    optionalEnv: ['N8N_WEBHOOK_TOKEN', 'GIGGY_WEBHOOK_SECRET'],
    buildRequest: (env) => {
      const headers = { 'Content-Type': 'application/json' };
      if (env.N8N_WEBHOOK_TOKEN) headers.Authorization = `Bearer ${env.N8N_WEBHOOK_TOKEN}`;
      return {
        method: 'POST',
        url: env.N8N_WEBHOOK_URL,
        headers,
        body: JSON.stringify({ event: 'giggy.smoke_test', source: 'live-smoke', dry_check: true })
      };
    },
    validateResponse: statusOk
  },
  {
    id: 'make',
    name: 'Make',
    phase: 1,
    category: 'Automation',
    requiredEnv: ['MAKE_WEBHOOK_URL'],
    optionalEnv: ['GIGGY_WEBHOOK_SECRET'],
    buildRequest: (env) => ({
      method: 'POST',
      url: env.MAKE_WEBHOOK_URL,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'giggy.smoke_test', source: 'live-smoke', dry_check: true })
    }),
    validateResponse: statusOk
  },

  // Phase 2: Scheduling, Comms, Payments, and Retail (9)
  {
    id: 'supabase',
    name: 'Supabase',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
    optionalEnv: ['SUPABASE_SESSION_LOG_TABLE'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.SUPABASE_URL)}/rest/v1/`,
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
      }
    }),
    validateResponse: statusOk
  },
  {
    id: 'slack',
    name: 'Slack',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['SLACK_BOT_TOKEN'],
    optionalEnv: ['SLACK_API_BASE_URL', 'SLACK_DEFAULT_CHANNEL'],
    buildRequest: (env) => ({
      method: 'POST',
      url: `${trimSlash(env.SLACK_API_BASE_URL || 'https://slack.com/api')}/auth.test`,
      headers: {
        Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
        'Content-Type': 'application/json'
      }
    }),
    validateResponse: (res, body) =>
      res.ok && body?.ok === true
        ? { ok: true, detail: `HTTP ${res.status} (auth.test ok)` }
        : { ok: false, detail: `HTTP ${res.status} (${body?.error || 'auth.test failed'})` }
  },
  {
    id: 'mailchimp',
    name: 'Mailchimp',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['MAILCHIMP_API_KEY', 'MAILCHIMP_SERVER_PREFIX'],
    optionalEnv: ['MAILCHIMP_DEFAULT_LIST_ID'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://${env.MAILCHIMP_SERVER_PREFIX}.api.mailchimp.com/3.0/ping`,
      headers: { Authorization: toBasicAuth('anystring', env.MAILCHIMP_API_KEY) }
    }),
    validateResponse: (res, body) =>
      res.ok && body?.health_status
        ? { ok: true, detail: `HTTP ${res.status}` }
        : { ok: false, detail: `HTTP ${res.status} (missing health_status)` }
  },
  {
    id: 'calendly',
    name: 'Calendly',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['CALENDLY_ACCESS_TOKEN'],
    optionalEnv: ['CALENDLY_API_BASE_URL', 'CALENDLY_USER_URI'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.CALENDLY_API_BASE_URL || 'https://api.calendly.com')}/users/me`,
      headers: { Authorization: `Bearer ${env.CALENDLY_ACCESS_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'calcom',
    name: 'Cal.com',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['CALCOM_API_KEY'],
    optionalEnv: ['CALCOM_API_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.CALCOM_API_BASE_URL || 'https://api.cal.com/v2')}/me`,
      headers: { Authorization: `Bearer ${env.CALCOM_API_KEY}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'docusign',
    name: 'DocuSign',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['DOCUSIGN_ACCESS_TOKEN', 'DOCUSIGN_ACCOUNT_ID'],
    optionalEnv: ['DOCUSIGN_BASE_PATH'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.DOCUSIGN_BASE_PATH || 'https://demo.docusign.net/restapi')}/v2.1/accounts/${encodeURIComponent(env.DOCUSIGN_ACCOUNT_ID)}`,
      headers: { Authorization: `Bearer ${env.DOCUSIGN_ACCESS_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    phase: 2,
    category: 'Scheduling & Communication',
    requiredEnv: ['HUBSPOT_ACCESS_TOKEN'],
    optionalEnv: ['HUBSPOT_API_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.HUBSPOT_API_BASE_URL || 'https://api.hubapi.com')}/crm/v3/objects/contacts?limit=1`,
      headers: { Authorization: `Bearer ${env.HUBSPOT_ACCESS_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'stripe',
    name: 'Stripe',
    phase: 2,
    category: 'Payment',
    requiredEnv: ['STRIPE_SECRET_KEY'],
    optionalEnv: ['STRIPE_API_BASE_URL', 'STRIPE_WEBHOOK_SECRET'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.STRIPE_API_BASE_URL || 'https://api.stripe.com')}/v1/account`,
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` }
    }),
    validateResponse: (res, body) =>
      res.ok && typeof body?.id === 'string'
        ? { ok: true, detail: `HTTP ${res.status} (account verified)` }
        : { ok: false, detail: `HTTP ${res.status} (missing account id)` }
  },
  {
    id: 'shopify',
    name: 'Shopify',
    phase: 2,
    category: 'Retail',
    requiredEnv: ['SHOPIFY_SHOP_DOMAIN', 'SHOPIFY_ADMIN_ACCESS_TOKEN'],
    optionalEnv: ['SHOPIFY_API_VERSION', 'SHOPIFY_STOREFRONT_ACCESS_TOKEN'],
    buildRequest: (env) => {
      const version = env.SHOPIFY_API_VERSION || '2025-01';
      return {
        method: 'GET',
        url: `https://${env.SHOPIFY_SHOP_DOMAIN}/admin/api/${version}/shop.json`,
        headers: { 'X-Shopify-Access-Token': env.SHOPIFY_ADMIN_ACCESS_TOKEN }
      };
    },
    validateResponse: jsonOk
  },

  // Phase 3: CRM, Customer Support, and Data Platforms (10)
  {
    id: 'jotform',
    name: 'Jotform',
    phase: 3,
    category: 'CRM',
    requiredEnv: ['JOTFORM_API_KEY'],
    optionalEnv: ['JOTFORM_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.JOTFORM_BASE_URL || 'https://api.jotform.com')}/user?apiKey=${encodeURIComponent(env.JOTFORM_API_KEY)}`,
      headers: { Accept: 'application/json' }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'zoho',
    name: 'Zoho',
    phase: 3,
    category: 'CRM',
    requiredEnv: ['ZOHO_ACCESS_TOKEN'],
    optionalEnv: ['ZOHO_REGION'],
    buildRequest: (env) => {
      const region = env.ZOHO_REGION || 'us';
      const host = region === 'us' ? 'www.zohoapis.com' : `www.zohoapis.${region}`;
      return {
        method: 'GET',
        url: `https://${host}/crm/v2/users?type=CurrentUser`,
        headers: { Authorization: `Zoho-oauthtoken ${env.ZOHO_ACCESS_TOKEN}` }
      };
    },
    validateResponse: jsonOk
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    phase: 3,
    category: 'CRM',
    requiredEnv: ['SALESFORCE_INSTANCE_URL', 'SALESFORCE_ACCESS_TOKEN'],
    optionalEnv: ['SALESFORCE_API_VERSION'],
    buildRequest: (env) => {
      const version = env.SALESFORCE_API_VERSION || 'v60.0';
      return {
        method: 'GET',
        url: `${trimSlash(env.SALESFORCE_INSTANCE_URL)}/services/data/${version}/limits`,
        headers: { Authorization: `Bearer ${env.SALESFORCE_ACCESS_TOKEN}` }
      };
    },
    validateResponse: jsonOk
  },
  {
    id: 'pipedrive',
    name: 'Pipedrive',
    phase: 3,
    category: 'CRM',
    requiredEnv: ['PIPEDRIVE_API_TOKEN'],
    optionalEnv: ['PIPEDRIVE_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.PIPEDRIVE_BASE_URL || 'https://api.pipedrive.com/api/v2')}/persons?limit=1`,
      headers: { 'x-api-token': env.PIPEDRIVE_API_TOKEN }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'monday',
    name: 'Monday.com',
    phase: 3,
    category: 'CRM',
    requiredEnv: ['MONDAY_API_TOKEN'],
    optionalEnv: ['MONDAY_API_ENDPOINT'],
    buildRequest: (env) => ({
      method: 'POST',
      url: env.MONDAY_API_ENDPOINT || 'https://api.monday.com/v2',
      headers: {
        Authorization: env.MONDAY_API_TOKEN,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: '{ me { id } }' })
    }),
    validateResponse: jsonOk
  },
  {
    id: 'zendesk',
    name: 'Zendesk',
    phase: 3,
    category: 'Customer Support & CX',
    requiredEnv: ['ZENDESK_SUBDOMAIN', 'ZENDESK_EMAIL', 'ZENDESK_API_TOKEN'],
    optionalEnv: [],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://${env.ZENDESK_SUBDOMAIN}.zendesk.com/api/v2/users/me.json`,
      headers: { Authorization: toBasicAuth(`${env.ZENDESK_EMAIL}/token`, env.ZENDESK_API_TOKEN) }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'servicenow',
    name: 'ServiceNow',
    phase: 3,
    category: 'Customer Support & CX',
    requiredEnv: ['SERVICENOW_INSTANCE_URL', 'SERVICENOW_USERNAME', 'SERVICENOW_PASSWORD'],
    optionalEnv: ['SERVICENOW_BEARER_TOKEN'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.SERVICENOW_INSTANCE_URL)}/api/now/table/incident?sysparm_limit=1`,
      headers: {
        Authorization: env.SERVICENOW_BEARER_TOKEN
          ? `Bearer ${env.SERVICENOW_BEARER_TOKEN}`
          : toBasicAuth(env.SERVICENOW_USERNAME, env.SERVICENOW_PASSWORD),
        Accept: 'application/json'
      }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'asana',
    name: 'Asana',
    phase: 3,
    category: 'Data Platform',
    requiredEnv: ['ASANA_ACCESS_TOKEN'],
    optionalEnv: ['ASANA_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.ASANA_BASE_URL || 'https://app.asana.com/api/1.0')}/users/me`,
      headers: { Authorization: `Bearer ${env.ASANA_ACCESS_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'palantir-foundry',
    name: 'Palantir Foundry',
    phase: 3,
    category: 'Data Platform',
    requiredEnv: ['FOUNDRY_HOSTNAME', 'FOUNDRY_TOKEN'],
    optionalEnv: ['FOUNDRY_ONTOLOGY_RID'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://${env.FOUNDRY_HOSTNAME}/api/v2/ontologies`,
      headers: { Authorization: `Bearer ${env.FOUNDRY_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'airtable',
    name: 'Airtable',
    phase: 3,
    category: 'Data Platform',
    requiredEnv: ['AIRTABLE_API_KEY', 'AIRTABLE_BASE_ID'],
    optionalEnv: ['AIRTABLE_BASE_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.AIRTABLE_BASE_URL || 'https://api.airtable.com/v0')}/meta/bases/${encodeURIComponent(env.AIRTABLE_BASE_ID)}/tables`,
      headers: { Authorization: `Bearer ${env.AIRTABLE_API_KEY}` }
    }),
    validateResponse: jsonOk
  },

  // Phase 4: Contact Center and Telephony (11)
  {
    id: 'twilio',
    name: 'Twilio',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
    optionalEnv: ['TWILIO_STREAM_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}.json`,
      headers: { Authorization: toBasicAuth(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN) }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'telnyx',
    name: 'Telnyx',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['TELNYX_API_KEY'],
    optionalEnv: ['TELNYX_STREAM_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: 'https://api.telnyx.com/v2/balance',
      headers: { Authorization: `Bearer ${env.TELNYX_API_KEY}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'vonage',
    name: 'Vonage',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['VONAGE_APPLICATION_ID'],
    optionalEnv: ['VONAGE_PRIVATE_KEY_PATH', 'VONAGE_WS_URI'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://api.nexmo.com/v2/applications/${encodeURIComponent(env.VONAGE_APPLICATION_ID)}`,
      headers: { Accept: 'application/json' }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'plivo',
    name: 'Plivo',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['PLIVO_AUTH_ID', 'PLIVO_AUTH_TOKEN'],
    optionalEnv: ['PLIVO_STREAM_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://api.plivo.com/v1/Account/${encodeURIComponent(env.PLIVO_AUTH_ID)}/`,
      headers: { Authorization: toBasicAuth(env.PLIVO_AUTH_ID, env.PLIVO_AUTH_TOKEN) }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'exotel',
    name: 'Exotel',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['EXOTEL_ACCOUNT_SID', 'EXOTEL_API_KEY', 'EXOTEL_API_TOKEN'],
    optionalEnv: ['EXOTEL_AGENTSTREAM_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://api.exotel.com/v1/Accounts/${encodeURIComponent(env.EXOTEL_ACCOUNT_SID)}.json`,
      headers: { Authorization: toBasicAuth(env.EXOTEL_API_KEY, env.EXOTEL_API_TOKEN) }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'ozonetel',
    name: 'Ozonetel',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['OZONETEL_API_KEY'],
    optionalEnv: ['OZONETEL_STREAM_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: 'https://in1-ccaas-api.ozonetel.com/ca_apis/AgentApis/GetAgentStatus',
      headers: { apiKey: env.OZONETEL_API_KEY }
    }),
    validateResponse: statusOk
  },
  {
    id: 'genesys',
    name: 'Genesys',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['GENESYS_AUDIOHOOK_API_KEY', 'GENESYS_REGION'],
    optionalEnv: ['GENESYS_AUDIOHOOK_CLIENT_SECRET', 'GENESYS_BYOC_SIP_DOMAIN'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://api.${env.GENESYS_REGION}.pure.cloud/api/v2/authorization/permissions`,
      headers: { Authorization: `Bearer ${env.GENESYS_AUDIOHOOK_API_KEY}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'amazon-connect',
    name: 'Amazon Connect',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['AWS_REGION', 'CONNECT_INSTANCE_ID'],
    optionalEnv: ['CONNECT_KVS_STREAM_PREFIX', 'GIGGY_BRIDGE_WS_URL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `https://connect.${env.AWS_REGION}.amazonaws.com/instance/${encodeURIComponent(env.CONNECT_INSTANCE_ID)}`,
      headers: { Accept: 'application/json' }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'five9',
    name: 'Five9',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['FIVE9_API_BASE_URL', 'FIVE9_API_TOKEN'],
    optionalEnv: ['FIVE9_SIP_DOMAIN', 'FIVE9_DEFAULT_SKILL'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.FIVE9_API_BASE_URL)}/orgs/current`,
      headers: { Authorization: `Bearer ${env.FIVE9_API_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'nice',
    name: 'NiCE',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['NICE_CXONE_API_BASE_URL', 'NICE_CXONE_ACCESS_TOKEN'],
    optionalEnv: ['NICE_CXONE_SIP_DOMAIN', 'NICE_DEFAULT_SKILL_ID'],
    buildRequest: (env) => ({
      method: 'GET',
      url: `${trimSlash(env.NICE_CXONE_API_BASE_URL)}/skills`,
      headers: { Authorization: `Bearer ${env.NICE_CXONE_ACCESS_TOKEN}` }
    }),
    validateResponse: jsonOk
  },
  {
    id: 'sip-trunking',
    name: 'SIP Trunking',
    phase: 4,
    category: 'Contact Center & Telephony',
    requiredEnv: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'SIP_TRUNK_ID'],
    optionalEnv: ['LIVEKIT_API_SECRET', 'SIP_TRUNK_ADDRESS', 'SIP_ALLOWED_NUMBERS'],
    buildRequest: (env) => {
      const httpUrl = trimSlash(env.LIVEKIT_URL).replace(/^wss?:\/\//, 'https://');
      return {
        method: 'GET',
        url: `${httpUrl}/twirp/livekit.SIP/ListSIPInboundTrunk`,
        headers: {
          Authorization: `Bearer ${env.LIVEKIT_API_KEY}`,
          'Content-Type': 'application/json'
        }
      };
    },
    validateResponse: jsonOk
  }
];

function createSyntheticEnv(spec, baseEnv = {}) {
  const out = { ...baseEnv };
  for (const key of spec.requiredEnv) {
    if (out[key]) continue;
    if (key.endsWith('_URL') || key.endsWith('_BASE_URL') || key.endsWith('_BASE_PATH')) {
      out[key] = key.includes('LIVEKIT') ? 'wss://mock.livekit.example' : `https://mock.example/${spec.id}`;
    } else if (key.endsWith('_HOSTNAME')) {
      out[key] = 'mock.palantirfoundry.example';
    } else if (key.endsWith('_DOMAIN')) {
      out[key] = 'mock-store.myshopify.com';
    } else if (key.endsWith('_REGION')) {
      out[key] = 'us-east-1';
    } else if (key.endsWith('_PREFIX')) {
      out[key] = 'us1';
    } else if (key.endsWith('_EMAIL')) {
      out[key] = 'smoke@example.com';
    } else {
      out[key] = `dry_run_${key.toLowerCase()}`;
    }
  }
  return out;
}

export function createDryRunFetch() {
  return async function dryRunFetch(url) {
    const target = String(url);
    let payload = { ok: true, dryRun: true, url: target };

    if (target.includes('/models')) {
      payload = { data: [{ id: 'mock-model-1' }] };
    } else if (target.includes('/auth.test')) {
      payload = { ok: true, team: 'dry-run' };
    } else if (target.includes('/3.0/ping')) {
      payload = { health_status: 'Everything is OK' };
    } else if (target.includes('/v1/account')) {
      payload = { id: 'acct_dry_run_000' };
    }

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };
}

function getMissingEnv(spec, env) {
  return spec.requiredEnv.filter((key) => {
    const value = env[key];
    return value === undefined || value === null || String(value).trim() === '';
  });
}

function filterRegistry(registry, { only = null, phase = null }) {
  let list = registry;
  if (phase !== null && phase !== undefined) {
    const num = Number(phase);
    list = list.filter((entry) => entry.phase === num);
  }
  if (only && only.length > 0) {
    const allow = new Set(only.map((id) => id.trim()).filter(Boolean));
    list = list.filter((entry) => allow.has(entry.id));
  }
  return list;
}

async function parseResponseBody(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function runLiveSmoke(options = {}) {
  const {
    dryRun = false,
    only = null,
    phase = null,
    env = process.env,
    fetchImpl = null,
    registry = SMOKE_REGISTRY
  } = options;

  const selected = filterRegistry(registry, { only, phase });
  const activeFetch = fetchImpl || (dryRun ? createDryRunFetch() : globalThis.fetch);
  const results = [];

  for (const spec of selected) {
    const start = Date.now();

    if (!dryRun) {
      const missingEnv = getMissingEnv(spec, env);
      if (missingEnv.length > 0) {
        results.push({
          id: spec.id,
          name: spec.name,
          phase: spec.phase,
          status: 'skipped',
          missingEnv,
          detail: `SKIPPED (missing env: ${missingEnv.join(', ')})`,
          durationMs: Date.now() - start
        });
        continue;
      }
    }

    try {
      const effectiveEnv = dryRun ? createSyntheticEnv(spec, env) : env;
      const req = spec.buildRequest(effectiveEnv);
      const res = await activeFetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body
      });
      const body = await parseResponseBody(res);
      const check = spec.validateResponse(res, body);

      results.push({
        id: spec.id,
        name: spec.name,
        phase: spec.phase,
        status: check.ok ? 'passed' : 'failed',
        httpStatus: res.status,
        detail: dryRun ? `[dry-run] ${check.detail}` : check.detail,
        durationMs: Date.now() - start
      });
    } catch (err) {
      results.push({
        id: spec.id,
        name: spec.name,
        phase: spec.phase,
        status: 'failed',
        detail: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - start
      });
    }
  }

  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;

  return {
    total: results.length,
    passed,
    failed,
    skipped,
    dryRun,
    results
  };
}

export function updateCatalogStatuses(catalog, results, options = {}) {
  const {
    dryRun = false,
    verifiedAt = new Date().toISOString().slice(0, 10)
  } = options;

  const passedIds = new Set(
    dryRun
      ? []
      : results.filter((r) => r.status === 'passed').map((r) => r.id)
  );

  const updatedIds = [];
  const nextIntegrations = (catalog.integrations || []).map((entry) => {
    if (!passedIds.has(entry.id)) {
      return { ...entry };
    }
    updatedIds.push(entry.id);
    return {
      ...entry,
      status: 'live-verified',
      verifiedAt
    };
  });

  return {
    catalog: {
      ...catalog,
      integrations: nextIntegrations
    },
    updatedIds
  };
}

function parseCliArgs(argv) {
  const args = {
    list: false,
    dryRun: false,
    updateCatalog: false,
    only: null,
    phase: null
  };

  for (const token of argv) {
    if (token === '--list') args.list = true;
    else if (token === '--dry-run') args.dryRun = true;
    else if (token === '--update-catalog') args.updateCatalog = true;
    else if (token.startsWith('--only=')) {
      args.only = token.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (token.startsWith('--phase=')) {
      const value = Number(token.slice('--phase='.length));
      if (![1, 2, 3, 4].includes(value)) {
        throw new Error(`Invalid --phase value: ${token.slice('--phase='.length)} (expected 1, 2, 3, or 4)`);
      }
      args.phase = value;
    } else {
      throw new Error(`Unknown flag: ${token}`);
    }
  }
  return args;
}

function printList(registry, env) {
  for (const phaseNum of [1, 2, 3, 4]) {
    const items = registry.filter((item) => item.phase === phaseNum);
    console.log(`\n${PHASE_LABELS[phaseNum]} (${items.length})`);
    for (const item of items) {
      const missing = getMissingEnv(item, env);
      const state = missing.length === 0 ? 'READY' : `MISSING (${missing.join(', ')})`;
      console.log(`  - ${item.id.padEnd(20)} env: [${item.requiredEnv.join(', ')}] -> ${state}`);
    }
  }
  console.log(`\nTotal providers: ${registry.length}`);
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));

  if (args.list) {
    printList(SMOKE_REGISTRY, process.env);
    return;
  }

  const summary = await runLiveSmoke({
    dryRun: args.dryRun,
    only: args.only,
    phase: args.phase,
    env: process.env
  });

  for (const r of summary.results) {
    const label = r.status.toUpperCase().padEnd(7);
    console.log(`[Phase ${r.phase}] ${label} ${r.id.padEnd(20)} ${r.detail}`);
  }

  console.log(
    `\nSummary: ${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped (total: ${summary.total}${summary.dryRun ? ', dry-run' : ''})`
  );

  if (args.updateCatalog && !args.dryRun && summary.passed > 0) {
    const raw = fs.readFileSync(DEFAULT_CATALOG_PATH, 'utf8');
    const catalog = JSON.parse(raw);
    const { catalog: updated, updatedIds } = updateCatalogStatuses(catalog, summary.results, {
      dryRun: false
    });
    if (updatedIds.length > 0) {
      fs.writeFileSync(DEFAULT_CATALOG_PATH, JSON.stringify(updated, null, 2) + '\n', 'utf8');
      console.log(`Updated integrations.json (${updatedIds.length} marked live-verified): ${updatedIds.join(', ')}`);
    }
  }

  if (summary.failed > 0) {
    process.exitCode = 1;
  }
}

const isDirectRun = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isDirectRun) {
  main().catch((err) => {
    console.error(`live-smoke error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
