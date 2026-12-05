import { readFileSync } from 'node:fs';
import { diagnoseURL } from './lib/coverage.mjs';
const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url)));
const report = read('generated/coverage/latest.json');
const index = process.argv.indexOf('--url');
console.log(JSON.stringify(index >= 0 ? diagnoseURL(process.argv[index+1], report, read('input/collection.json'), read('generated/feed-health.json')) : {harvestedAt:report.harvestedAt,metrics:report.metrics,stages:report.counts,review:report.rows.filter(row=>row.stage==='classification-failed'||row.stage.endsWith('-quota-excluded')||row.stage==='editorially-ineligible').slice(0,30)}, null, 2));
