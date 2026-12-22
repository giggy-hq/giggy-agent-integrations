import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const EXPECTED_INTEGRATIONS = [
  'packages/automation/zapier',
  'packages/automation/n8n',
  'packages/automation/make',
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
  'packages/crm/jotform',
  'packages/crm/zoho',
  'packages/crm/salesforce',
  'packages/crm/pipedrive',
  'packages/crm/monday',
  'packages/support/zendesk',
  'packages/support/servicenow',
  'packages/data-platforms/asana',
  'packages/data-platforms/palantir-foundry',
  'packages/data-platforms/airtable',
  'packages/inference/together-ai',
  'packages/inference/sambanova-cloud',
  'packages/inference/groq-cloud',
  'packages/inference/cloudflare-workers',
  'packages/payments/stripe',
  'packages/retail/shopify',
  'packages/scheduling-comms/supabase',
  'packages/scheduling-comms/slack',
  'packages/scheduling-comms/mailchimp',
  'packages/scheduling-comms/calendly',
  'packages/scheduling-comms/calcom',
  'packages/scheduling-comms/docusign',
  'packages/scheduling-comms/hubspot'
];

const BANNED_HYPE_RE = /\b(seamless|seamlessly|powerful|cutting-edge|revolutionary|revolutionize|effortless|effortlessly|amazing|incredible|ultimate|next-gen|unmatched|blazing|hyper-efficient|unlock|elevate|supercharge|empower|leverage|robust|game-changing|game-changer|world-class|state-of-the-art|best-in-class|ultra-low-latency|delve|tapestry|paradigm|unprecedented|in conclusion)\b/i;
const INTERNAL_VERSION_RE = /\bV(19|20|21|25|27|30|32|35)\b/;
const EM_DASH_RE = /\u2014|&mdash;|&#8212;|&#x2014;/i;

const errors = [];

// 1. Validate directory & file completeness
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

// 2. Cross-check integrations.json parity
const catalogPath = path.join(root, 'integrations.json');
if (!fs.existsSync(catalogPath)) {
  errors.push('Missing integrations.json');
} else {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const catalogPaths = new Set((catalog.integrations || []).map((i) => i.path));
  for (const rel of EXPECTED_INTEGRATIONS) {
    if (!catalogPaths.has(rel)) {
      errors.push(`integrations.json missing entry for: ${rel}`);
    }
  }
  if (catalogPaths.size !== EXPECTED_INTEGRATIONS.length) {
    errors.push(`integrations.json count (${catalogPaths.size}) != expected (${EXPECTED_INTEGRATIONS.length})`);
  }
}

// 3. Enforce Giggy Design & Content Systems compliance across all .md and package.json files
function lintDocs(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full);
    if (entry.isDirectory()) {
      lintDocs(full);
      continue;
    }
    if (!entry.name.endsWith('.md') && entry.name !== 'package.json') continue;
    const text = fs.readFileSync(full, 'utf8');
    if (EM_DASH_RE.test(text)) {
      errors.push(`T-9 em dash violation in ${rel}`);
    }
    if (INTERNAL_VERSION_RE.test(text)) {
      errors.push(`Internal version plumbing leak in ${rel}`);
    }
    if (entry.name.endsWith('.md')) {
      const hypeMatch = text.match(BANNED_HYPE_RE);
      if (hypeMatch) {
        errors.push(`Banned hype phrase "${hypeMatch[0]}" in ${rel}`);
      }
      if (/\bvoiceId\b/.test(text)) {
        errors.push(`W8 canonical terminology violation ("voiceId" -> "voice_id") in ${rel}`);
      }
    }
  }
}

lintDocs(root);

if (errors.length > 0) {
  console.error(`Catalog & compliance validation FAILED (${errors.length} issues):\n` + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
console.log(`Catalog & compliance validation PASSED: all ${EXPECTED_INTEGRATIONS.length}/37 integrations verified (0 T-9/hype/plumbing violations).`);
