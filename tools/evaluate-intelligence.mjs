import { readFileSync } from 'node:fs';
import { scoreCluster } from './lib/rank.mjs';
import { atomicWrite } from './lib/harvest-safety.mjs';
const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url)));
const suite = read('tests/intelligence/ranking-fixtures.json');
const now = Date.parse(suite.now);
const examples = suite.cases.map(entry=>{
  const item = {...entry,publishedAt:new Date(now-entry.ageHours*3600000).toISOString(),publisher:'Fixture source',url:entry.sourceKind==='paper'?'https://arxiv.org/abs/3004.00001':'https://example.com/'+entry.id,tier:1};
  const result=scoreCluster({items:[item]},{now,seenUrls:new Set()});
  return {...entry,before:entry.baselineScore,after:result.score,penalties:result.breakdown.penalties};
});
const dcg = rows => rows.reduce((total,row,i)=>total+(2**row.relevance-1)/Math.log2(i+2),0);
function metrics(key) {
  const ranked=[...examples].sort((a,b)=>b[key]-a[key] || a.id.localeCompare(b.id));
  const ideal=[...examples].sort((a,b)=>b.relevance-a.relevance).slice(0,5);
  return {precisionAt3:ranked.slice(0,3).filter(row=>row.relevance>=2).length/3,ndcgAt5:dcg(ranked.slice(0,5))/dcg(ideal),order:ranked.map(row=>row.id)};
}
const report={version:1,baselineCommit:suite.baselineCommit,fixtureClock:suite.now,labels:'Small hand-labeled synthetic regression set. Scores are proxies for editorial priority.',before:metrics('before'),after:metrics('after'),examples};
atomicWrite(new URL('../generated/intelligence-evaluation.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({before:report.before,after:report.after},null,2));
if (report.after.precisionAt3<report.before.precisionAt3 || report.after.ndcgAt5<report.before.ndcgAt5) process.exitCode=1;
