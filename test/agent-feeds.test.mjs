import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeNewsFeed, renderNewsRSS, buildAgentFeeds } from '../tools/lib/agent-feeds.mjs';
import { collectHistory, writeHistoryPages } from '../tools/lib/archive.mjs';
import { writeYearSearchIndexes } from '../tools/lib/searchindex.mjs';
import { projectCapacity, expiredCandidates } from '../tools/lib/capacity.mjs';
import { checkFeedClock } from '../tools/lib/operations.mjs';
import { parseFeed } from '../tools/lib/feed.mjs';
import { readJSON } from '../tools/lib/util.mjs';
import { validate } from '../tools/lib/schema.mjs';

const site=readJSON(new URL('../input/site.json',import.meta.url));
const updatedAt='2026-12-02T12:00:00Z';
const source={publisher:'Example research lab',url:'https://example.com/model?utm_source=feed',title:'A coding model release',tier:1};
const card={id:'2026-12-02-a-model',title:'A coding model release',publishedAt:'2026-12-01T12:00:00Z',desk:'models',summary:'An example release with source attribution.',sources:[source]};

test('agent IDs deduplicate source URLs across tracking links and daily snapshots', () => {
  const feed=makeNewsFeed(site,[card,{...card,id:'tomorrow',sources:[{...source,url:'https://example.com/model'}]}],{updatedAt});
  assert.equal(feed.items.length,1);
  assert.equal(feed.items[0]._vission.independently_fact_checked,false);
  const next=makeNewsFeed(site,[{...card,id:'a-new-digest-id',title:'An updated publisher headline'}],{updatedAt:'2026-12-03T12:00:00Z'});
  assert.equal(feed.items[0].id,next.items[0].id);
  assert.deepEqual(validate(feed,readJSON(new URL('../schema/news-feed.schema.json',import.meta.url))),[]);
});

test('RSS and JSON preserve Unicode and escape hostile publisher markup', () => {
  const feed=makeNewsFeed(site,[{...card,title:'AI <script> & “research”',summary:'Text & source <markup>'}],{updatedAt});
  const xml=renderNewsRSS(feed,'rss.xml');
  assert.ok(!xml.includes('<script>'));
  assert.ok(xml.includes('&lt;script&gt;'));
  assert.equal(parseFeed(xml)[0].title,feed.items[0].title);
  assert.equal(parseFeed(xml)[0].url,source.url);
});

test('technical feeds carry availability, review clocks and claim limits', () => {
  const brief=readJSON(new URL('../input/technical-briefings.json',import.meta.url)).briefs.find(item=>item.id==='trainium3sr');
  const feed=makeNewsFeed(site,[{...card,brief,href:'brief/trainium3sr.html'}],{updatedAt});
  assert.equal(feed.items[0]._vission.availability,'Limited preview');
  assert.equal(feed.items[0]._vission.date_precision,'day');
  assert.equal(feed.items[0].url,site.baseUrl+'/brief/trainium3sr.html');
  assert.ok(feed.items[0]._vission.limitations);
});

test('ten years of daily records keep archive pages monthly and search downloads yearly', () => {
  const digests=Array.from({length:3653},(_,index)=>{
    const date=new Date(Date.UTC(2026,11,2+index)).toISOString().slice(0,10);
    return {edition:{date,generatedAt:date+'T12:00:00Z'},items:[{id:date+'-news',title:'An AI coding release '+index,beat:'models',sources:[{...source,url:'https://example.com/release/'+index}]}]};
  });
  const days=collectHistory([],digests,[]);
  const outputs=new Map();
  const write=(path,contents)=>outputs.set(path,contents);
  const ctx={site,latestDate:days[0].date,generatedAt:updatedAt,wireItems:[],harvestedAt:updatedAt};
  writeHistoryPages(ctx,days,[],[],write);
  assert.ok((outputs.get('archive.html').match(/data-history-day /g)||[]).length<=31);
  for(const [path,html] of outputs) if(path.startsWith('archive/')) assert.ok((html.match(/data-history-day /g)||[]).length<=31);
  const search=writeYearSearchIndexes({editions:[],digests,wireHistory:[]},write);
  assert.equal(search.years.reduce((sum,year)=>sum+year.documents,0),3653);
  assert.ok(search.years.every(year=>year.documents<=366));
  const {manifest}=buildAgentFeeds(ctx,[],days,write);
  assert.equal(manifest.history.monthly.reduce((sum,month)=>sum+month.dates,0),3653);
  assert.ok(manifest.history.monthly.every(month=>month.dates<=31));
  assert.ok(outputs.get('llms.txt').includes(site.baseUrl+'/feed.json'));
});

test('capacity projection handles ten-year growth and rejects invalid budgets', () => {
  const budget={currentBytes:40*1024**2,dailyBytes:160*1024,limitBytes:1024**3,horizonYears:10};
  assert.equal(projectCapacity(budget).horizonFits,true);
  assert.equal(projectCapacity({...budget,dailyBytes:400*1024}).horizonFits,false);
  assert.throws(()=>projectCapacity({...budget,limitBytes:0}),RangeError);
});

test('working-file expiry leaves future dates and unrelated files untouched', () => {
  const expired=expiredCandidates(['2026-12-01.json','2026-12-10.json','2030-01-01.json','archive.json'],Date.parse('2026-12-12T00:00:00Z'),7);
  assert.deepEqual(expired,['2026-12-01.json']);
});

test('health checks reject stale, missing and future feed clocks', () => {
  const now=Date.parse(updatedAt);
  assert.ok(checkFeedClock('2026-12-02T10:00:00Z',now));
  for(const value of [null,'bad','2026-12-01T10:00:00Z','2026-12-03T10:00:00Z']) assert.throws(()=>checkFeedClock(value,now));
});


test('case-sensitive release URLs retain distinct agent identities', () => {
  const feed=makeNewsFeed(site,[
    {...card,sources:[{...source,url:'https://github.com/example/model/releases/tag/v1A'}]},
    {...card,sources:[{...source,url:'https://github.com/example/model/releases/tag/v1a'}]},
  ],{updatedAt});
  assert.equal(feed.items.length,2);
  assert.notEqual(feed.items[0].id,feed.items[1].id);
});
