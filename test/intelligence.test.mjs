import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectIntelligence, validateBriefings, deskFor, buildIntelligence } from '../tools/lib/intelligence.mjs';
import { scoreCluster, WEIGHTS } from '../tools/lib/rank.mjs';
import { readJSON } from '../tools/lib/util.mjs';

const doc = readJSON(new URL('../input/technical-briefings.json', import.meta.url));
const digest = { edition: { date: '2026-12-02', generatedAt: '2026-12-02T12:00:00Z' }, items: [] };

test('reviewed technical facts have a cited source and a distinct availability state', () => {
  assert.equal(validateBriefings(doc).length, 12);
  const nemotron = doc.briefs.find(brief=>brief.id==='nemotron-4-super');
  assert.equal(nemotron.status,'Announced');
  assert.equal(doc.briefs.find(brief=>brief.id==='trainium3sr').status,'Limited preview');
  const invalid = structuredClone(doc);
  invalid.briefs[0].facts[0].source = 'https://example.com/uncited';
  assert.throws(()=>validateBriefings(invalid), /Unsourced/);
  const wrongStatus=structuredClone(doc);
  wrongStatus.briefs[0].status='Released and verified';
  assert.throws(()=>validateBriefings(wrongStatus), /status/);
});

test('one reviewed event merges several source reports into one current card', () => {
  const report = title => ({id:title, title, beat:'models',score:.8,publishedAt:'2026-12-01T18:00:00Z',sources:[{title,publisher:'TechCrunch',url:'https://techcrunch.com/ergo',tier:2}]});
  const cards=collectIntelligence({...digest,items:[report('Amazon releases Ergo'),report('Ergo model announcement')]},doc);
  assert.equal(cards.filter(card=>card.id==='amazon-ergo').length,1);
  assert.equal(cards.find(card=>card.id==='amazon-ergo').sources.length,2);
});

test('current technical briefs expire and future reviews stay out of a past snapshot', () => {
  const old=collectIntelligence({edition:{generatedAt:'2026-12-10T12:00:00Z'},items:[]},doc);
  assert.equal(old.length,0);
  const beforeReview=collectIntelligence({edition:{generatedAt:'2026-12-02T10:00:00Z'},items:[]},doc);
  assert.equal(beforeReview.length,0);
});

test('papers and release notes retain their own discovery desk', () => {
  assert.equal(deskFor({title:'A new agent benchmark',sourceKind:'paper',beat:'models'}),'research');
  assert.equal(deskFor({title:'v1.0',beat:'models',sources:[{url:'https://github.com/sgl-project/sglang/releases/tag/v1.0'}]}),'devtools');
});

test('a technical release outranks a same-age funding announcement for builders', () => {
  const now=Date.parse('2026-12-02T12:00:00Z');
  const score=title=>scoreCluster({items:[{title,url:'https://example.com/news',publisher:'Newsroom',tier:2,publishedAt:new Date(now).toISOString()}]}, {now,seenUrls:new Set()}).score;
  assert.ok(score('New inference SDK releases open weights for coding agents')>score('AI startup raises $250 million at $7 billion valuation'));
  assert.equal(Object.values(WEIGHTS).reduce((sum,weight)=>sum+weight,0),1);
});

test('homepage events appear once and every discovery link has a generated page', () => {
  const outputs=new Map();
  const site=readJSON(new URL('../input/site.json',import.meta.url));
  const ctx={site,latestDate:'2026-12-02',generatedAt:digest.edition.generatedAt};
  buildIntelligence(ctx,digest,doc,(path,html)=>outputs.set(path,html));
  for(const page of ['index.html','models.html','research.html','agents.html','devtools.html','compute.html','github.html','news.html']) assert.ok(outputs.has(page));
  const home=outputs.get('index.html');
  const headlines=[...home.matchAll(/<h[13][^>]*><a[^>]*>(.*?)<\/a><\/h[13]>/g)].map(match=>match[1]);
  assert.equal(new Set(headlines).size,headlines.length);
  assert.ok(home.includes('intel-model-visual'));
  assert.ok(outputs.get('brief/amazon-ergo.html').includes('512 GiB'));
  assert.ok(outputs.get('brief/nemotron-4-super.html').includes('Announced'));
});
