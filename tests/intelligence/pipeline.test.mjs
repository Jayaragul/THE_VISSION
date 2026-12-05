import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectSource, boundedMap, preserveDiscovery } from '../../tools/lib/collector.mjs';
import { fetchDocument } from '../../tools/lib/harvest-safety.mjs';
import { clusterItems } from '../../tools/lib/cluster.mjs';
import { scoreCluster } from '../../tools/lib/rank.mjs';
import { parseFeed } from '../../tools/lib/feed.mjs';
import { estimateMemory } from '../../tools/lib/hardware.mjs';
import { modelCatalogue } from '../../tools/lib/reference-pages.mjs';
import { diagnoseURL } from '../../tools/lib/coverage.mjs';
import { starGrowth } from '../../tools/lib/repository-history.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { classifyCandidate } from '../../tools/lib/classify.mjs';
const now = Date.parse('2030-04-01T12:00:00Z');
const source = {id:'test',organization:'Test',url:'https://example.com/rss',pollMinutes:30,sourceType:'publication',format:'rss'};
const xml = '<rss><channel><item><title>Lab releases an AI coding model</title><link>https://example.com/model</link><pubDate>Mon, 01 Apr 2030 11:00:00 GMT</pubDate></item></channel></rss>';

test('incremental collection preserves publication and discovery through skip and 304', async () => {
  let calls=0;
  const first=await collectSource(source,{}, {now,request:async()=>{calls++;return {status:200,text:xml,etag:'version-one'};}});
  const skipped=await collectSource(source,first.state,{now:now+1000,request:()=>{throw Error('Should be deferred');}});
  assert.equal(skipped.deferred,true);
  const unchanged=await collectSource(source,first.state,{now:now+31*60000,request:async(url,options)=>{calls++;assert.equal(options.headers['if-none-match'],'version-one');return {status:304};}});
  assert.equal(calls,2);
  assert.equal(unchanged.items[0].publishedAt,'2030-04-01T11:00:00.000Z');
  assert.equal(unchanged.items[0].firstDiscoveredAt,first.items[0].firstDiscoveredAt);
  assert.notEqual(unchanged.items[0].contentVerifiedAt,first.items[0].contentVerifiedAt);
});

test('a lost Actions cache recovers earlier discovery from persisted candidate snapshots',()=>{
  const item={url:'https://example.com/model?utm_source=rss',firstDiscoveredAt:'2030-04-02T00:00:00Z'};
  preserveDiscovery([{items:[item]}],[{items:[{url:'https://example.com/model',firstDiscoveredAt:'2030-04-01T00:00:00Z'}]}]);
  assert.equal(item.firstDiscoveredAt,'2030-04-01T00:00:00.000Z');
});

test('changing a source URL invalidates its old validators and cached items',async()=>{
  const previous={endpoint:'https://old.example/rss',items:[{title:'old'}],etag:'old-tag',lastSuccess:new Date(now).toISOString(),nextAttempt:new Date(now+600000).toISOString()};
  const run=await collectSource(source,previous,{now,request:async(url,options)=>{assert.equal(options.headers['if-none-match'],undefined);return {status:200,text:xml};}});
  assert.equal(run.deferred,undefined);assert.equal(run.state.endpoint,source.url);assert.notEqual(run.items[0].title,'old');
});

test('discovery redirects support grouping without becoming citable sources or improving source quality',()=>{
  const beats=[{id:'models',label:'Models',keywords:['model','weights']}];
  const book={blocked:[{host:'news.google.com'}],publishers:[]};
  const lead=classifyCandidate({title:'Lab releases model weights - Example News',url:'https://news.google.com/rss/articles/one',discoveryOnly:true},beats,book);
  assert.equal(lead.publisher,'Example News');assert.equal(lead.citable,false);
  assert.equal(classifyCandidate({...lead,discoveryOnly:false},beats,book),null);
  const primary={title:'Lab releases model weights',url:'https://example.com/a',tier:4,publisher:'Unvetted',publishedAt:new Date(now).toISOString()};
  const result=scoreCluster({items:[primary,{...lead,publishedAt:primary.publishedAt}]},{now,seenUrls:new Set()});
  assert.equal(result.breakdown.sourceQuality,0);
});

test('long rate limits defer a source without dropping healthy sources or hammering an empty cache', async () => {
  let attempts=0;
  const request=async()=>{attempts++;const error=Error('HTTP 429');error.status=429;error.retryAfterMs=7200000;throw error;};
  const failed=await collectSource(source,{}, {now,request});
  assert.equal(failed.ok,false);assert.equal(failed.httpStatus,429);
  const skipped=await collectSource(source,failed.state,{now:now+3600000,request});
  assert.equal(attempts,1);assert.equal(skipped.deferred,true);
  const healthy=await collectSource({...source,id:'healthy'},{},{now,request:async()=>({status:200,text:xml})});
  assert.equal(healthy.ok,true);
});

test('Retry-After is honored and permanent errors consume one HTTP attempt', async()=>{
  const waits=[];let calls=0;
  await fetchDocument(source.url,{wait:async ms=>waits.push(ms),fetchImpl:async()=>++calls===1?new Response('',{status:429,headers:{'retry-after':'1'}}):new Response('ok')});
  assert.deepEqual(waits,[1000]);
  calls=0;
  await assert.rejects(fetchDocument(source.url,{fetchImpl:async()=>{calls++;return new Response('',{status:403});}}),/403/);
  assert.equal(calls,1);
});

test('source concurrency stays bounded and preserves input order', async()=>{
  let active=0,peak=0;
  const rows=await boundedMap([1,2,3,4,5],2,async value=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,5));active--;return value;});
  assert.deepEqual(rows,[1,2,3,4,5]);assert.equal(peak,2);
});

test('different paper IDs, model versions and releases cannot be collapsed into one event',()=>{
  const item=(title,url)=>({title,url,publishedAt:new Date(now).toISOString()});
  assert.equal(clusterItems([item('New AI agent benchmark','https://arxiv.org/abs/2401.00001'),item('New AI agent benchmark','https://arxiv.org/abs/2401.00002')]).length,2);
  assert.equal(clusterItems([item('Lab releases GLM-5.4 coding model','https://a.com/a'),item('Lab releases GLM-5.5 coding model','https://b.com/b')]).length,2);
  const same=clusterItems([item('Lab releases a new coding model','https://a.com/a'),item('Lab releases a new coding model today','https://b.com/b')]);
  assert.equal(same.length,1);assert.equal(same[0].grouping.sourceCount,2);
});

test('major announcements outrank routine alphas while security fixes retain priority',()=>{
  const score=(title,sourceKind,summary='')=>scoreCluster({items:[{title,sourceKind,summary,url:'https://github.com/test/project/releases/tag/v1',tier:1,publisher:'Test',publishedAt:new Date(now).toISOString()}]},{now,seenUrls:new Set()});
  const alpha=score('Release v1.2.3-alpha.1','release');
  const model=score('Lab releases a new open-weight coding model');
  const patch=score('v1.2.3 security patch for CVE-2030-12345','release');
  assert.ok(model.score>alpha.score+.2);assert.ok(patch.score>alpha.score);
  assert.equal(patch.breakdown.penalties.routineMaintenance,undefined);
});

test('paper replacements retain distinct original and modified dates',()=>{
  const [paper]=parseFeed('<feed><entry><title>AI research</title><link href="https://arxiv.org/abs/2401.00001"/><published>2024-01-01T00:00:00Z</published><updated>2030-04-01T00:00:00Z</updated><arxiv:announce_type>replace</arxiv:announce_type></entry></feed>');
  assert.equal(paper.publishedAt,'2024-01-01T00:00:00.000Z');
  assert.equal(paper.research.latestRevisionAt,'2030-04-01T00:00:00.000Z');
  assert.equal(paper.research.results,null);
});

test('memory estimates use total MoE weights and mark missing KV dimensions incomplete',()=>{
  const input={parametersBillions:1100,precision:'Q4',context:4096,concurrency:1,vramGiB:24,ramGiB:64};
  const result=estimateMemory(input);
  assert.ok(result.weightGiB>500);assert.equal(result.complete,false);assert.equal(result.exceedsCombinedMemory,true);
  const model={...input,parametersBillions:7,layers:32,kvHeads:8,headDimension:128};
  assert.equal(estimateMemory({...model,concurrency:2}).kvGiB,2*estimateMemory(model).kvGiB);
  assert.ok(estimateMemory({...model,precision:'FP32'}).weightGiB>estimateMemory({...model,precision:'FP16'}).weightGiB);
  assert.throws(()=>estimateMemory({...input,parametersBillions:NaN}));
});

test('missing model specifications stay unknown and availability is retained verbatim',()=>{
  const [model]=modelCatalogue([{id:'test',desk:'models',title:'A model',publisher:'Lab',date:'2030-04-01',status:'Announced',url:'https://example.com/model',reviewedAt:'2030-04-01T00:00:00Z',links:[]}]);
  assert.equal(model.status,'Announced');assert.equal(model.pricing,null);assert.equal(model.totalParametersBillions,null);
});

test('coverage audit distinguishes absent registration, collection failure and classification failure',()=>{
  const report={rows:[{url:'https://example.com/model',stage:'classification-failed'}]};
  assert.equal(diagnoseURL('https://example.com/model',report,{sources:[]},{}).stage,'classification-failed');
  assert.equal(diagnoseURL('https://other.com/new',report,{sources:[]},{}).stage,'source-not-registered');
  assert.equal(diagnoseURL('https://example.com/new',report,{sources:[{...source,enabled:true}]},{feeds:{test:{consecutiveFailures:1}}}).stage,'collection-failed');
});

test('GitHub growth requires two actual observations and permits falling star counts',()=>{
  const first={observedAt:'2030-04-01T00:00:00Z',repositories:[{repository:'lab/runtime',stars:100}]};
  const second={observedAt:'2030-04-02T00:00:00Z',repositories:[{repository:'lab/runtime',stars:98}]};
  assert.equal(starGrowth('lab/runtime',[first]),null);
  assert.equal(starGrowth('lab/runtime',[first,second]).delta,-2);
  assert.equal(starGrowth('unknown/repo',[first,second]),null);
});

test('calculator submit entry point displays incomplete estimates and input errors',()=>{
  let submit;
  const fields={parametersBillions:'7',precision:'Q4',context:'4096',concurrency:'1',vramGiB:'12',ramGiB:'32',layers:'0',kvHeads:'0',headDimension:'0',runtimeGiB:'2'};
  const output={textContent:''};
  const form={addEventListener:(name,handler)=>{submit=handler;}};
  const code=readFileSync(new URL('../../assets/js/hardware.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'');
  class FormDataFixture { [Symbol.iterator]() { return Object.entries(fields)[Symbol.iterator](); } }
  runInNewContext(code,{estimateMemory,FormData:FormDataFixture,document:{querySelector:selector=>selector==='[data-hardware]'?form:output}});
  submit({preventDefault(){}});
  assert.match(output.textContent,/Known subtotal/);
  assert.match(output.textContent,/KV cache unavailable/);
  fields.parametersBillions='0';
  submit({preventDefault(){}});
  assert.match(output.textContent,/positive/);
});
