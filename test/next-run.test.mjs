import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectIntelligenceFrontPage} from '../tools/lib/frontpage.mjs';
import {buildIntelligence,collectIntelligence} from '../tools/lib/intelligence.mjs';
import {candidateIdentity,validateFeedResponse} from '../tools/lib/harvest-safety.mjs';
import {parseFeed} from '../tools/lib/feed.mjs';
import {clusterItems} from '../tools/lib/cluster.mjs';
import {readJSON} from '../tools/lib/util.mjs';
import {developerRelevance} from '../tools/lib/rank.mjs';
import {deskFor} from '../tools/lib/intelligence.mjs';
const now=Date.parse('2030-04-02T12:00:00Z');
const card=(id,desk,score,at)=>({id,title:id,desk,score,publishedAt:at,sources:[{publisher:id,url:'https://example.com/'+id,tier:2}]});
test('agent funding belongs to Business while API rate-limit increases retain technical priority',()=>{
 assert.equal(deskFor({title:'AI agent startup raises $75 million for coding tools',beat:'agents'}),'business');
 assert.equal(developerRelevance('OpenAI raises API rate limits for coding models'),1);
 assert.ok(developerRelevance('OpenAI raises API prices to $5')>.15);
});
test('tomorrow fresh technical news replaces an older reviewed lead without a hardcoded product',()=>{
 const old={...card('amazon-ergo','models',.88,'2030-04-01T00:00:00Z'),brief:{id:'amazon-ergo'}};
 const fresh=card('A new inference API launches today','devtools',.83,'2030-04-02T11:00:00Z');
 assert.equal(selectIntelligenceFrontPage([old,fresh],now).lead,fresh);
});
test('the automatic homepage stays populated without a manually added technical brief',()=>{
 const items=[['Google releases a coding model','models'],['A new AI inference runtime ships','devtools'],['New GPU serving capacity launches','infrastructure'],['Researchers publish an AI agent evaluation','research']].map(([title,beat],index)=>({id:'2030-04-02-item-'+index,title,beat,score:.9-index*.05,publishedAt:'2030-04-02T11:00:00Z',sources:[{publisher:'Publisher '+index,url:'https://example'+index+'.com/news',tier:2}]}));
 const outputs=new Map();const site=readJSON(new URL('../input/site.json',import.meta.url));
 buildIntelligence({site,latestDate:'2030-04-02',generatedAt:new Date(now).toISOString()},{edition:{date:'2030-04-02',generatedAt:new Date(now).toISOString()},items},{version:1,briefs:[]},(path,html)=>outputs.set(path,html));
 const home=outputs.get('index.html');assert.match(home,/Google releases a coding model/);assert.match(home,/A new AI inference runtime ships/);assert.match(home,/Read the original report/);
 const selected=selectIntelligenceFrontPage(items.map(item=>({...item,desk:item.beat})),now);assert.equal(selected.heroOthers.length,3);
});
test('a paper listing does not displace a current product release as the main story',()=>{
 const paper={...card('An AI benchmark paper','research',.95,'2030-04-02T11:00:00Z'),sourceKind:'paper'};
 const release=card('New inference API launches','devtools',.8,'2030-04-02T10:00:00Z');
 assert.equal(selectIntelligenceFrontPage([paper,release],now).lead,release);
});
test('future or expired headlines cannot become the next homepage lead',()=>{
 const future=card('Future model','models',.99,'2030-04-03T00:00:00Z');
 const expired=card('Expired model','models',.99,'2030-03-01T00:00:00Z');
 const current=card('Current API release','devtools',.7,'2030-04-02T10:00:00Z');
 assert.equal(selectIntelligenceFrontPage([future,expired,current],now).lead,current);
});
test('a short model name cannot swallow unrelated research with a matching word fragment',()=>{
 const doc=readJSON(new URL('../input/technical-briefings.json',import.meta.url));
 const report={id:'paper',title:'AI research on ergodic diffusion sampling',beat:'research',score:.8,publishedAt:'2026-12-02T10:00:00Z',sources:[{title:'AI research on ergodic diffusion sampling',publisher:'arXiv',url:'https://arxiv.org/abs/2612.00001',tier:1}]};
 const cards=collectIntelligence({edition:{generatedAt:'2026-12-02T12:00:00Z'},items:[report]},doc);
 assert.ok(cards.some(card=>card.id==='paper'));
});
test('case-sensitive versions and meaningful query parameters survive collection deduplication',()=>{
 assert.notEqual(candidateIdentity('https://github.com/project/repo/releases/tag/v1A'),candidateIdentity('https://github.com/project/repo/releases/tag/v1a'));
 assert.notEqual(candidateIdentity('https://example.com/news?id=1'),candidateIdentity('https://example.com/news?id=2'));
 assert.equal(candidateIdentity('https://example.com/news?utm_source=feed&id=1#top'),candidateIdentity('https://example.com/news?id=1'));
 assert.equal(candidateIdentity('javascript:alert(1)'),null);
});
test('two different versions of one project remain separate release events',()=>{
 const item=version=>({title:'Release version '+version,sourceKind:'release',project:'vLLM',url:'https://github.com/vllm-project/vllm/releases/tag/'+version,publishedAt:new Date(now).toISOString()});
 assert.equal(clusterItems([item('v1.1'),item('v1.2')]).length,2);
});
test('arXiv update metadata and namespaced dates survive parsing without changing their meaning',()=>{
 const [item]=parseFeed('<rss><item><title>AI evaluation paper</title><link>https://arxiv.org/abs/2409.00001?x=1&amp;y=2</link><dc:date>2030-04-02T00:00:00Z</dc:date><arxiv:announce_type>replace-cross</arxiv:announce_type></item></rss>');
 assert.equal(item.announcementType,'replace-cross');assert.equal(item.publishedAt,'2030-04-02T00:00:00.000Z');assert.equal(item.url,'https://arxiv.org/abs/2409.00001?x=1&y=2');
});
test('a feed returning an HTML error page cannot count as a healthy empty source',()=>{
 assert.throws(()=>validateFeedResponse('<html>Temporarily blocked</html>',[]),/Expected RSS/);
 assert.doesNotThrow(()=>validateFeedResponse('<rss><channel></channel></rss>',[]));
 assert.doesNotThrow(()=>validateFeedResponse('[]',[],'daily-papers'));
});

test('the five-minute briefing selects five distinct developments including at most one release per project', () => {
  const titles = ['Coding assistant pricing', 'GPU capacity doubles', 'Audio dataset published', 'v1.2', 'v1.1', 'Offline embedding search'];
  const desks = ['models', 'compute', 'research', 'devtools', 'devtools', 'agents'];
  const cards = titles.map((title, i) => ({
    ...card(title, desks[i], 1 - i / 100, '2030-04-02T11:00:00Z'),
    project: i === 3 || i === 4 ? 'Example runtime' : undefined
  }));
  const {lead, heroOthers} = selectIntelligenceFrontPage(cards, now);
  const briefing = [lead, ...heroOthers];
  assert.equal(briefing.length, 5);
  assert.equal(briefing.filter(item => item.project).length, 1);
  assert.ok(briefing.includes(cards[5]));
});
