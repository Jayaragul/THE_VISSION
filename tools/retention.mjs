#!/usr/bin/env node
import { readdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJSON } from './lib/util.mjs';
import { measureCapacity, expiredCandidates } from './lib/capacity.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rules = readJSON(join(root, 'input/retention.json'));
const report = measureCapacity(root, rules);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const mb = bytes => (bytes / 1024 / 1024).toFixed(1) + ' MB';
  console.log(`\n  Published working-tree estimate ${mb(report.currentBytes)}`);
  console.log(`  ${report.usedPercent.toFixed(1)}% of the ${rules.capacity.limitMB} MB GitHub Pages ceiling`);
  console.log(`  Measured daily archive growth ${(report.dailyBytes / 1024).toFixed(1)} KB across ${report.sampledDates} saved dates`);
  console.log(`  ${report.horizonYears}-year projection ${mb(report.projectedBytes)} (${report.projectedPercent.toFixed(1)}% of capacity)`);
  console.log(`  Projection basis ${report.method}`);
  if (!report.horizonFits) console.log('  Capacity planning needs attention. Retain the archive and prepare a hosting/storage migration before the limit.');
  const candidates = join(root, 'generated/candidates');
  const expired = existsSync(candidates) ? expiredCandidates(readdirSync(candidates), Date.now(), rules.windows.candidates) : [];
  if (process.argv.includes('--prune')) {
    for (const file of expired) rmSync(join(candidates, file));
    console.log(`  Removed ${expired.length} expired candidate files. Saved daily records are retained.`);
  } else console.log(`  Expired candidate working files ${expired.length}`);
}
if (process.argv.includes('--check') && report.usedPercent >= (rules.capacity.blockAtPercent || 95)) {
  console.error('Publication capacity guard failed. Preserve the last successful deployment and migrate storage.');
  process.exitCode = 1;
}
