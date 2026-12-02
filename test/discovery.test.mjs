import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {briefData,collectionData,shareControls} from '../tools/lib/discovery.mjs';
import {page} from '../tools/lib/render.mjs';
import {readJSON} from '../tools/lib/util.mjs';
const site=readJSON(new URL('../input/site.json',import.meta.url));
const code=readFileSync(new URL('../assets/js/share.js',import.meta.url),'utf8');
function browser({native,clipboard}={}){
 const events=[],copied=[],shared=[];
 const button=()=>({hidden:true,addEventListener(name,fn){this[name]=fn;}});
 const share=button(),copy=button(),status={textContent:''},feed=button();
 feed.getAttribute=()=> 'guide';
 const group={getAttribute:name=>name==='data-share-title'?'AI news':site.baseUrl+'/?q=private#secret',querySelector:name=>({'[data-share]':share,'[data-copy-link]':copy,'[data-share-status]':status})[name]};
 const navigator={};
 if(native)navigator.share=async data=>{shared.push(data);if(native==='cancel'){const error=new Error('Canceled');error.name='AbortError';throw error;}};
 if(clipboard)navigator.clipboard={writeText:async value=>{copied.push(value);}};
 const document={title:'Vission',querySelectorAll:selector=>selector==='[data-share-group]'?[group]:[feed],dispatchEvent:event=>events.push(event)};
 runInNewContext(code,{document,navigator,URL,CustomEvent:class{constructor(name,options){this.type=name;this.detail=options.detail;}},location:{origin:'https://jayaragul.github.io',pathname:'/THE_VISSION/'}});
 return{share,copy,status,feed,events,copied,shared};
}
test('technical-brief metadata describes our authored brief without backdating it to the source event',()=>{
 const brief=readJSON(new URL('../input/technical-briefings.json',import.meta.url)).briefs[0];
 const data=briefData(site,brief)['@graph'][0];
 assert.equal(data.author.name,'THE VISSION');assert.equal(data.dateModified,brief.reviewedAt);assert.equal(data.datePublished,undefined);assert.equal(data.isBasedOn,brief.url);assert.equal(data['@type'],'Article');
});
test('aggregated headlines are lists linking to their publishers, not invented Vission articles',()=>{
 const data=collectionData(site,'models.html','AI Models','Source-linked models',[{title:'Model released',href:'https://publisher.example/model'}]);
 assert.equal(data['@type'],'CollectionPage');assert.equal(data.mainEntity.itemListElement[0].url,'https://publisher.example/model');
 assert.ok(!JSON.stringify(data).includes('NewsArticle'));
});
test('metadata supports owner verification, noindex and a real PNG preview without HTML injection',()=>{
 const html=page({site:{...site,searchConsoleVerification:'test-token"<x>'},latestDate:'2026-12-02'},{title:'AI News',description:'Description',noindex:true,header:'',footer:'',content:''});
 assert.match(html,/noindex, follow/);assert.match(html,/social-card.png/);assert.match(html,/og:image:width" content="1200/);assert.ok(!html.includes('content="test-token"<x>'));
});
test('follow and sharing remain optional enhancements with a readable permalink when JS is blocked',()=>{
 const html=shareControls(site,{path:'brief/model.html',title:'A <model>',depth:1});
 assert.match(html,/href="\.\.\/feeds.html"/);assert.match(html,/data-share hidden/);assert.match(html,/Permalink/);assert.ok(!html.includes('title="A <model>"'));
});
test('copying a link uses the canonical page URL without private search parameters',async()=>{
 const b=browser({clipboard:true});await b.copy.click();
 assert.equal(b.copied[0],site.baseUrl+'/');assert.equal(b.status.textContent,'Link copied.');assert.equal(b.events[0].detail.action,'share');
});
test('native sharing and cancellation do not send automatic posts or fake successful shares',async()=>{
 const b=browser({native:'ok'});await b.share.click();assert.equal(b.shared[0].url,site.baseUrl+'/');assert.equal(b.events.length,1);
 const canceled=browser({native:'cancel',clipboard:true});await canceled.share.click();assert.equal(canceled.events.length,0);assert.equal(canceled.copied.length,0);assert.match(canceled.status.textContent,/canceled/);
});
test('missing clipboard support provides an honest manual-copy fallback and feed clicks remain click signals',async()=>{
 const b=browser();await b.copy.click();assert.match(b.status.textContent,/Copy this link:/);assert.equal(b.events.length,0);
 b.feed.click();assert.equal(b.events[0].detail.action,'feed_follow_click');
});
