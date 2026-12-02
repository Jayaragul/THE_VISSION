import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contentFingerprint,localPage,notifyIndexNow,INDEXNOW_ENDPOINT} from '../tools/lib/search-discovery.mjs';
const site={baseUrl:'https://example.com/project'};
const key='12345678abcdef12';
const html=(clock,title='New coding model')=>`<head><title>AI News</title><meta name="description" content="AI news for engineers"></head><header>Updated ${clock}</header><main id="main"><div class="intel-dateline">${clock}</div><h1>${title}</h1><p class="wire__stamp">${clock}</p><a href="https://publisher.example/source">Source</a></main>`;
test('discovery fingerprints ignore collection clocks while detecting real headline changes',()=>{
 assert.equal(contentFingerprint(html('01:00')),contentFingerprint(html('03:00')));
 assert.notEqual(contentFingerprint(html('01:00')),contentFingerprint(html('03:00','A different AI release')));
 assert.notEqual(contentFingerprint(html('01:00')),contentFingerprint(html('01:00').replace('AI News</title>','AI Research</title>')));
});
test('discovery paths stay inside the verified project and checkout',()=>{
 assert.match(localPage('/workspace',site.baseUrl,'https://example.com/project/'),/index.html$/);
 for(const url of ['https://evil.example/project/page.html','https://example.com/project-other/page.html','https://example.com/project/%2e%2e/private.html','https://example.com/project/%2f..%2fsecret.html'])assert.throws(()=>localPage('/workspace',site.baseUrl,url));
});
test('no changes means no search-engine notification or ownership fetch',async()=>{
 const result=await notifyIndexNow(site,key,[],{fetchImpl:()=>{throw Error('Unexpected fetch');}});
 assert.equal(result.submitted,0);assert.equal(result.indexingConfirmed,false);
});
test('notifications verify the live key and distinguish receipt from indexing',async()=>{
 const calls=[];
 const result=await notifyIndexNow(site,key,['https://example.com/project/'],{fetchImpl:async(url,options)=>{
  calls.push({url,options});return calls.length===1?{ok:true,text:async()=>key}:{status:202};
 }});
 assert.equal(calls[0].url,site.baseUrl+'/'+key+'.txt');assert.equal(calls[1].url,INDEXNOW_ENDPOINT);
 const body=JSON.parse(calls[1].options.body);assert.equal(body.host,'example.com');assert.equal(body.keyLocation,calls[0].url);assert.equal(result.submitted,1);assert.equal(result.indexingConfirmed,false);
});
test('invalid ownership and out-of-scope URLs cannot be submitted',async()=>{
 let posts=0;
 const fetchImpl=async(url,options)=>{if(options.method==='POST')posts++;return {ok:true,text:async()=> 'wrong-key'};};
 await assert.rejects(notifyIndexNow(site,key,['https://example.com/project/'],{fetchImpl}),/ownership/);
 await assert.rejects(notifyIndexNow(site,key,['https://example.com/other/'],{fetchImpl}),/outside/);
 assert.equal(posts,0);
});
test('API failures are surfaced and batches stay within the protocol limit',async()=>{
 const urls=Array.from({length:10001},(_,i)=>'https://example.com/project/page-'+i+'.html');
 const batches=[];
 const result=await notifyIndexNow(site,key,urls,{fetchImpl:async(url,options)=>{
  if(options.method!=='POST')return {ok:true,text:async()=>key};batches.push(JSON.parse(options.body).urlList.length);return {status:200};
 }});
 assert.deepEqual(batches,[10000,1]);assert.equal(result.submitted,10001);
 await assert.rejects(notifyIndexNow(site,key,[urls[0]],{fetchImpl:async(url,options)=>options.method==='POST'?{status:429}:{ok:true,text:async()=>key}}),/429/);
});
test('a newly published key may be retried briefly without retrying rate-limit failures',async()=>{
 let posts=0;const waits=[];
 const result=await notifyIndexNow(site,key,['https://example.com/project/'],{wait:async value=>waits.push(value),fetchImpl:async(url,options)=>{
  if(options.method!=='POST')return {ok:true,text:async()=>key};posts++;return {status:posts===1?403:200};
 }});
 assert.equal(result.submitted,1);assert.equal(posts,2);assert.deepEqual(waits,[15000]);
 let failures=0;
 await assert.rejects(notifyIndexNow(site,key,['https://example.com/project/'],{wait:async()=>{},fetchImpl:async(url,options)=>{
  if(options.method!=='POST')return {ok:true,text:async()=>key};failures++;return {status:403};
 }}),/403/);
 assert.equal(failures,3);
});
