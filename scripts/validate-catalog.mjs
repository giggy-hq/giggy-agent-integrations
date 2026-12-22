import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const EXPECTED_INTEGRATIONS = [
  // Automation (3)
  'packages/automation/zapier',
  'packages/automation/n8n',
  'packages/automation/make',
  // Contact Center & Telephony (11)
  'packages/telephony/genesys',
  'packages/telephony/amazon-connect',
  'packages/telephony/five9',
  'packages/telephony/nice',
  'packages/telephony/twilio',
  'packages/telephony/exotel',
  'packages/telephony/ozonetel',
  'packages/telephony/telnyx',
  'packages/telephony/vonage',
  'packages/telephony/plivo',
  'packages/telephony/sip-trunking',
  // CRM (5)
  'packages/crm/jotform',
  'packages/crm/zoho',
  'packages/crm/salesforce',
  'packages/crm/pipedrive',
  'packages/crm/monday',
  // Customer Support & CX (2)
  'packages/support/zendesk',
  'packages/support/servicenow',
  // Data Platform (3)
  'packages/data-platforms/asana',
  'packages/data-platforms/palantir-foundry',
  'packages/data-platforms/airtable',
  // Inference Provider (4)
  'packages/inference/together-ai',
  'packages/inference/sambanova-cloud',
  'packages/inference/groq-cloud',
  'packages/inference/cloudflare-workers',
  // Payment (1)
  'packages/payments/stripe',
  // Retail (1)
  'packages/retail/shopify',
  // Scheduling & Communication (7)
  'packages/scheduling-comms/supabase',
  'packages/scheduling-comms/slack',
  'packages/scheduling-comms/mailchimp',
  'packages/scheduling-comms/calendly',
  'packages/scheduling-comms/calcom',
  'packages/scheduling-comms/docusign',
  'packages/scheduling-comms/hubspot'
];

const errors = [];
for (const rel of EXPECTED_INTEGRATIONS) {
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) {
    errors.push(`Missing integration directory: ${rel}`);
    continue;
  }
  for (const required of ['package.json', 'README.md', '.env.example', 'src/index.mjs']) {
    if (!fs.existsSync(path.join(dir, required))) {
      errors.push(`Missing ${required} in ${rel}`);
    }
  }
  const testDir = path.join(dir, 'test');
  const hasTest = fs.existsSync(testDir) && fs.readdirSync(testDir).some((f) => f.endsWith('.test.mjs'));
  if (!hasTest) {
    errors.push(`Missing *.test.mjs in ${rel}/test`);
  }
}

if (errors.length > 0) {
  console.error(`Catalog validation FAILED (${errors.length} issues):\n` + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
console.log(`Catalog validation PASSED: all ${EXPECTED_INTEGRATIONS.length}/37 integrations present and complete.`);
