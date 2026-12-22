import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const packagesDir = path.join(root, 'packages');

function findTestDirs(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    const pkgPath = path.join(full, 'package.json');
    const testDir = path.join(full, 'test');
    if (fs.existsSync(pkgPath) && fs.existsSync(testDir)) {
      results.push(full);
    } else {
      findTestDirs(full, results);
    }
  }
  return results;
}

const dirs = findTestDirs(packagesDir).sort();
let failed = 0;

for (const dir of dirs) {
  const rel = path.relative(root, dir);
  const testFiles = fs
    .readdirSync(path.join(dir, 'test'))
    .filter((f) => f.endsWith('.test.mjs'))
    .map((f) => path.join(dir, 'test', f));
  if (testFiles.length === 0) continue;

  const res = spawnSync(process.execPath, ['--test', ...testFiles], {
    cwd: dir,
    stdio: 'inherit'
  });
  if (res.status !== 0) {
    console.error(`FAILED: ${rel}`);
    failed += 1;
  }
}

console.log(`\nTested ${dirs.length} packages. Failures: ${failed}`);
if (failed > 0) process.exit(1);
