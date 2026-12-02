import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {liveCount,presenceScript,presenceEndpoint} from '../tools/lib/presence.mjs';
const code=readFileSync(new URL('../assets/js/presence.js',import.meta.url),'utf8');
const baseUrl='https://jayaragul.github.io/THE_VISSION';
const endpoint='https://counter.example/count';
async function browser({navigator={},choice,response,status=200,origin='https://jayaragul.github.io',storage=new Map(),hidden=false}={}){
 const requests=[];const events={};const label={textContent:'',hidden:false,title:''};
 if(choice)storage.set('tv-analytics-choice-v1',JSON.stringify({value:choice,time:Date.now()}));
 const context={URL,Date,AbortController,crypto:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'},navigator,
 location:{origin,pathname:'/THE_VISSION/index.html'},
 document:{currentScript:{dataset:{siteUrl:baseUrl,endpoint}},visibilityState:hidden?'hidden':'visible',querySelector:()=>label,addEventListener:(type,fn)=>events[type]=fn},
 localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
 setInterval:fn=>(events.interval=fn,1),clearInterval(){},setTimeout:()=>2,clearTimeout(){},addEventListener:(type,fn)=>events[type]=fn,
 fetch:async(url,options)=>{requests.push({url,...options});return {ok:status===200,json:async()=>response||{active:2,windowSeconds:90,updatedAt:new Date().toISOString()}};},
 };context.window=context;
 runInNewContext(code,context);await new Promise(setImmediate);
 return {requests,events,label,storage,context};
}
test('public count starts automatically, uses only a temporary ID and shares it between pages',async()=>{
 const b=await browser();
 assert.equal(b.requests[0].method,'POST');
 assert.equal(b.requests[0].credentials,'omit');
 assert.deepEqual(JSON.parse(b.requests[0].body),{id:'11111111111141118111111111111111'});
 assert.equal(b.label.textContent,'2 active now');
 const next=await browser({storage:b.storage});
 assert.equal(next.requests[0].body,b.requests[0].body);
});
test('privacy signals and opt-out read aggregate counts without contributing a heartbeat',async()=>{
 for(const options of [{choice:'deny'},{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}}]){
  const b=await browser(options);assert.equal(b.requests[0].method,'GET');assert.equal(b.requests[0].body,undefined);assert.equal(b.storage.has('tv-live-session'),false);
 }
});
test('network errors and stale or invalid counts display unavailable rather than zero',async()=>{
 for(const options of [{status:503},{response:{active:0,windowSeconds:90,updatedAt:'2000-01-01T00:00:00Z'}},{response:{active:-1,windowSeconds:90,updatedAt:new Date().toISOString()}}]){
  const b=await browser(options);assert.equal(b.label.textContent,'Live count unavailable');
 }
});
test('hidden pages and local previews cannot inflate production counts',async()=>{
 const hidden=await browser({hidden:true});assert.equal(hidden.requests.length,0);
 hidden.context.document.visibilityState='visible';hidden.events.visibilitychange();await new Promise(setImmediate);assert.equal(hidden.requests.length,1);
 hidden.events.pagehide();hidden.events.interval();await new Promise(setImmediate);assert.equal(hidden.requests.length,1);
 hidden.events.pageshow();await new Promise(setImmediate);assert.equal(hidden.requests.length,2);
 const local=await browser({origin:'http://localhost:4174'});assert.equal(local.requests.length,0);assert.equal(local.label.hidden,true);
});
test('only explicit HTTPS count endpoints enable the counter',()=>{
 assert.equal(liveCount({}), '');
 assert.throws(()=>presenceEndpoint({presence:{endpoint:'http://counter.example/count'}}));
 const site={baseUrl,presence:{endpoint}};
 assert.match(liveCount(site),/data-live-count/);
 assert.match(presenceScript(site,'../'),/src="\.\.\/assets\/js\/presence.js"/);
});
