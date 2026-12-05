import { readFileSync, writeFileSync } from 'node:fs';
import { boundedMap, collectSource, validateRegistry } from './lib/collector.mjs';
import { fetchDocument, atomicWrite } from './lib/harvest-safety.mjs';
const config = validateRegistry(JSON.parse(readFileSync(new URL('../input/collection.json', import.meta.url))));
const now = Date.now();
const rows = await boundedMap(config.sources.filter(source => source.enabled), config.concurrency, source => collectSource(source, {}, { now, request: fetchDocument, force: true }));
const report = { checkedAt: new Date(now).toISOString(), sources: rows.map(({id,endpoint,ok,httpStatus,count,error}) => ({id,endpoint,ok,httpStatus,count,error})) };
atomicWrite(new URL('../generated/source-verification.json', import.meta.url), JSON.stringify(report, null, 2)+'\n');
if (process.argv.includes('--disable-failing')) {
  for (const row of rows) if (!row.ok) Object.assign(config.sources.find(source => source.id === row.id), { enabled:false, disabledReason:`Endpoint verification failed on ${report.checkedAt}: ${row.error}` });
  writeFileSync(new URL('../input/collection.json', import.meta.url), JSON.stringify(config,null,2)+'\n');
}
console.log(`Verified ${rows.filter(row=>row.ok).length}/${rows.length} endpoints with their configured parser`);
for (const row of rows.filter(row=>!row.ok)) console.log(`${row.id} ${row.endpoint} ${row.error}`);
