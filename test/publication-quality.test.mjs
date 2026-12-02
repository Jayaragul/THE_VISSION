import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessPublication} from '../tools/lib/publication-quality.mjs';
import {readJSON} from '../tools/lib/util.mjs';
const rules=readJSON(new URL('../input/publication.json',import.meta.url));
const now=Date.parse('2030-04-01T12:00:00Z');
const item=(index)=>({id:'2030-04-01-item-'+index,title:'AI coding model releases new weights '+index,url:`https://publisher${index}.example/news`,source:'Publisher '+index,publisher:'Publisher '+index,publishedAt:'2030-04-01T11:00:00Z',score:.8,sources:[{publisher:'Publisher '+index,url:`https://publisher${index}.example/news`,tier:2}]});
function fixture(){const items=[item(1),item(2)];return {mode:'digest',now,rules,candidates:{harvestedAt:'2030-04-01T12:00:00Z',feedCount:6,okCount:6,feeds:Array.from({length:6},(_,i)=>({feed:'Feed '+i,ok:true})),items},digest:{edition:{date:'2030-04-01',generatedAt:'2030-04-01T12:00:00Z',itemCount:2},items}};}
test('one failed endpoint is degraded but a healthy diverse collection can publish',()=>{
 const input=fixture();input.candidates.feeds[0].ok=false;input.candidates.okCount=5;
 const report=assessPublication(input);assert.equal(report.passed,true);assert.equal(report.warnings.length,1);assert.equal(report.metrics.publishers,2);
});
test('replaying a previous successful harvest cannot pass as a new refresh',()=>{
 const input=fixture();input.now+=2*3600000;
 assert.ok(assessPublication(input).errors.some(error=>error.includes('Harvest clock')));
 input.now=now-10*60000;assert.equal(assessPublication(input).passed,false);
});
test('widespread source loss, forged success metadata and empty collections are blocked',()=>{
 for(const mutate of [input=>{input.candidates.feeds.forEach((f,i)=>f.ok=i<2);input.candidates.okCount=2;},input=>input.candidates.okCount=999,input=>input.candidates.items=[]]){
  const input=fixture();mutate(input);assert.equal(assessPublication(input).passed,false);
 }
});
test('stale, future, empty, duplicate and wrong-harvest digests are blocked',()=>{
 for(const mutate of [input=>input.digest.items[0].publishedAt='2030-03-01T00:00:00Z',input=>input.digest.items[0].publishedAt='2030-04-02T00:00:00Z',input=>input.digest.items=[],input=>input.digest.items[1].id=input.digest.items[0].id,input=>input.digest.edition.generatedAt='2030-03-31T12:00:00Z',input=>input.digest.items[0].title='The best standing desks and office chairs']){
  const input=fixture();mutate(input);assert.equal(assessPublication(input).passed,false);
 }
});
test('a tomorrow collection is assessed from tomorrow data without changing source code',()=>{
 const input=fixture();input.now+=86400000;input.candidates.harvestedAt='2030-04-02T12:00:00Z';input.digest.edition={date:'2030-04-02',generatedAt:input.candidates.harvestedAt,itemCount:2};
 input.digest.items.forEach(item=>item.publishedAt='2030-04-02T11:00:00Z');
 assert.equal(assessPublication(input).passed,true);
});
test('Wire checks its own fresh collection independently of the Digest clock',()=>{
 const input=fixture();input.mode='wire';delete input.digest;
 assert.equal(assessPublication(input).passed,true);
});
