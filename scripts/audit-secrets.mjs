import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const FORBIDDEN_FILES = new Set(['.env', '.env.local', '.env.production']);
const SECRET_PATTERNS = [
  { name: 'Giggy live key', re: /giggy_sk_[A-Za-z0-9]{20,}/g },
  { name: 'Stripe live key', re: /sk_live_[A-Za-z0-9]{16,}/g },
  { name: 'AWS access key', re: /AKIA[0-9A-Z]{16}/g },
  { name: 'GitHub PAT', re: /gh[po]_[A-Za-z0-9]{20,}/g },
  { name: 'Private key block', re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g }
];

const violations = [];

function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full);
    if (entry.isDirectory()) {
      scan(full);
      continue;
    }
    if (FORBIDDEN_FILES.has(entry.name)) {
      violations.push(`Forbidden file: ${rel}`);
      continue;
    }
    const content = fs.readFileSync(full, 'utf8');
    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(content)) {
        violations.push(`Matched ${pat.name} in ${rel}`);
      }
      pat.re.lastIndex = 0;
    }
  }
}

scan(root);
if (violations.length > 0) {
  console.error('Secret audit FAILED:\n' + violations.map((v) => ` - ${v}`).join('\n'));
  process.exit(1);
}
console.log('Secret audit PASSED: 0 leaks detected.');
