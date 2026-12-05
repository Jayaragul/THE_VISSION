import { readFileSync } from 'node:fs';
import { classifyCandidate } from './lib/classify.mjs';
import { scoreCluster } from './lib/rank.mjs';
import { newsworthy } from './lib/news-quality.mjs';
import { measureEngine } from './lib/engine-evaluation.mjs';
import { atomicWrite } from './lib/harvest-safety.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const suite=read('tests/intelligence/editorial-events.json');
const baseline=read('tests/intelligence/editorial-baseline.json');
if (!baseline.baselineCommit.startsWith(suite.baselineCommit)) throw new Error('Baseline commit does not match the labeled evaluation corpus');
const book=read('input/sources.json');
book.publishers.push({host:'official.test',name:'Fixture lab',tier:1},{host:'news.test',name:'Fixture newsroom',tier:2});
book.releaseRepositories.push({repository:'example/runtime',name:'Fixture Runtime',topic:'inference'});
const beats=read('input/beats.json').beats;
const now=Date.parse(suite.now);
const before=measureEngine(suite,item=>baseline.decisions.find(entry=>entry.url===item.url && entry.title===item.title).actual);
const after=measureEngine(suite,item=>{
  const candidate=classifyCandidate(item,beats,book);
  const result=scoreCluster({items:candidate?[candidate]:[{...item,tier:4}],beat:candidate?.beat},{now,seenUrls:new Set()});
  return {topic:newsworthy(item)?candidate?.beat || null:null,eligible:!!candidate && newsworthy(item) && candidate.editorial.eligible,score:result.score,signals:result.breakdown,editorial:candidate?.editorial || null};
});
const report={version:1,fixtureClock:suite.now,datasetSize:suite.cases.length,baselineCommit:suite.baselineCommit,
  notes:'Hand-labeled regression corpus. Collection latency values are controlled fixture values, not a live ingestion-speed measurement. Admission recall measures eligible events before homepage quotas.',
  before,after};
atomicWrite(new URL('../generated/editorial-evaluation.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({datasetSize:report.datasetSize,before:before.metrics,after:after.metrics},null,2));
console.log('Classification disagreements: '+after.decisions.filter(entry=>entry.actual.topic!==entry.labels.topic).map(entry=>entry.id+' expected '+entry.labels.topic+' got '+entry.actual.topic).join(', '));
for(const [metric,threshold] of Object.entries(suite.thresholds)) {
  const passed=metric==='incorrectPromotionRateAt10'?after.metrics[metric]<=threshold:after.metrics[metric]>=threshold;
  if(!passed){console.error('Editorial quality threshold failed: '+metric);process.exitCode=1;}
}
if(after.metrics.classificationAccuracy<before.metrics.classificationAccuracy || after.metrics.ndcgAt10<before.metrics.ndcgAt10 || after.metrics.incorrectPromotionRateAt10>before.metrics.incorrectPromotionRateAt10)process.exitCode=1;
