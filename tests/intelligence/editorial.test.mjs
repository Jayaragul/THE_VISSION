import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { classifyCandidate, tierOf } from '../../tools/lib/classify.mjs';
import { editorialDecision, releaseType } from '../../tools/lib/editorial.mjs';
import { scoreCluster } from '../../tools/lib/rank.mjs';
import { selectIntelligenceFrontPage } from '../../tools/lib/frontpage.mjs';
import { parseAnthropicResearch } from '../../tools/lib/source-formats.mjs';
import { newsworthy } from '../../tools/lib/news-quality.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../'+path,import.meta.url)));
const beats=read('input/beats.json').beats, book=read('input/sources.json');

test('privacy context and human customer-service agents do not imply agent engineering',()=>{
  const item=title=>({title,url:'https://arstechnica.com/test',source:'Ars Technica'});
  assert.equal(classifyCandidate(item('A new privacy law requires AI agents to obtain data consent'),beats,book).beat,'policy');
  assert.equal(classifyCandidate(item('California requires a real person when chatbot customers demand a human agent in 2027'),beats,book).beat,'policy');
  assert.equal(classifyCandidate(item('Congressional investigation into an AI chip company'),beats,book).beat,'policy');
});

test('internal tags stay out of curated admission while stable versions and substantive previews remain eligible',()=>{
  const release=title=>({title,sourceKind:'release',url:'https://github.com/example/runtime/releases/tag/'+encodeURIComponent(title)});
  assert.equal(releaseType(release('trunk/abcdef012345')),'internal_build');
  assert.equal(editorialDecision(release('nightly-20300401'),'devtools').eligible,false);
  assert.equal(editorialDecision(release('viable/strict/1796457017'),'devtools').eligible,false);
  assert.equal(editorialDecision(release('v0.34.1rc0'),'inference').eligible,false);
  assert.equal(editorialDecision(release('b12001'),'inference').eligible,false);
  assert.equal(editorialDecision(release('v4.0.0'),'inference').technicalPriority,true);
  assert.equal(editorialDecision(release('v4.1.0-rc1 adds support for a new architecture'),'inference').eligible,true);
});

test('a stable technical project can lead the briefing ahead of customer-service regulation',()=>{
  const now=Date.parse('2030-04-01T12:00:00Z');
  const cards=[{id:'law',title:'California chatbot users can demand a human agent in 2027',desk:'policy',beat:'policy',score:.8},
    {id:'runtime',title:'v4.0.0',sourceKind:'release',project:'Future Runtime',desk:'inference',beat:'inference',score:.85}].map(card=>({...card,publishedAt:'2030-04-01T11:00:00Z',sources:[{url:'https://example.com/'+card.id,tier:1}]}));
  assert.equal(selectIntelligenceFrontPage(cards,now).lead.id,'runtime');
});

test('hosted author posts and independent reporting cannot inherit a primary-source badge',()=>{
  assert.equal(tierOf({url:'https://huggingface.co/blog/some-author/a-model'},book).tier,3);
  assert.equal(tierOf({url:'https://huggingface.co/blog/a-model'},book).tier,2);
  assert.equal(tierOf({url:'https://spectrum.ieee.org/a-jailbreak-report'},book).tier,2);
});

test('research collection uses dated cards and does not infer dates from discovery time',()=>{
  const html='<article><time>Apr 1, 2030</time><a href="/research/scaling-results">New model scaling results</a><p class="metaDescription">A study of AI pretraining loss.</p></article><article><a href="/research/undated">Undated research</a></article>';
  const items=parseAnthropicResearch(html);
  assert.equal(items.length,1);assert.equal(items[0].publishedAt,'2030-04-01T00:00:00.000Z');
  assert.equal(items[0].sourceTopic,'research');
});

test('attributed selection evidence contains the matched capability and its actual category adjustment',()=>{
  const item={title:'New inference runtime delivers 3x throughput',url:'https://developer.nvidia.com/test',source:'NVIDIA',publishedAt:'2030-04-01T11:00:00Z'};
  const candidate=classifyCandidate(item,beats,book);
  const result=scoreCluster({items:[candidate],beat:candidate.beat},{now:Date.parse('2030-04-01T12:00:00Z'),seenUrls:new Set()});
  assert.equal(candidate.beat,'inference');
  assert.ok(candidate.editorial.evidence.some(signal=>signal.evidence.includes('3x throughput')));
  assert.equal(result.breakdown.categoryBoost,.1);
  assert.equal(editorialDecision({title:'A company is restricting its independent evaluators'},'research').technicalPriority,false);
});

test('evaluation labels include at least fifty events and a frozen baseline for every example',()=>{
  const suite=read('tests/intelligence/editorial-events.json');
  const baseline=read('tests/intelligence/editorial-baseline.json');
  assert.ok(suite.cases.length>=50);
  assert.equal(new Set(suite.cases.map(entry=>entry.id)).size,suite.cases.length);
  for(const entry of suite.cases)assert.ok(baseline.decisions.some(old=>old.title===entry.item.title && old.url===entry.item.url));
});

test('the digest CLI preserves publisher research context for the publication relevance gate',()=>{
  const directory=mkdtempSync(join(tmpdir(),'vission-research-gate-'));
  const root=fileURLToPath(new URL('../../',import.meta.url));
  try {
    for(const name of ['tools','input','schema'])cpSync(join(root,name),join(directory,name),{recursive:true});
    mkdirSync(join(directory,'generated/candidates'),{recursive:true});
    writeFileSync(join(directory,'generated/candidates/2030-04-01.json'),JSON.stringify({harvestedAt:'2030-04-01T12:00:00Z',items:[{
      title:'Measuring model capabilities for pacing the frontier',summary:'A research study of Claude pretraining loss.',sourceTopic:'research',
      url:'https://www.anthropic.com/research/fixture-study',source:'Anthropic Research',publishedAt:'2030-04-01T00:00:00Z'
    }]}));
    const result=spawnSync(process.execPath,[join(directory,'tools/digest.mjs'),'2030-04-01'],{encoding:'utf8',timeout:15000});
    assert.equal(result.status,0,result.stderr);
    const [item]=JSON.parse(readFileSync(join(directory,'generated/digest/2030-04-01.json'))).items;
    assert.ok(item);assert.equal(item.beat,'research');
    assert.equal(newsworthy({...item,url:item.sources[0].url}),true);
  } finally { rmSync(directory,{recursive:true,force:true}); }
});
