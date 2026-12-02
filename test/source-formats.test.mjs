import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAisiNews, parseDailyPapers } from '../tools/lib/source-formats.mjs';

test('AISI cards preserve article dates and decoded text, ignoring undated entries', () => {
  const card = '<div role="listitem" class="work-card-wrapper w-dyn-item"><a href="/blog/cyber-test"><h3>AI agents &amp; cyber tasks</h3></a><p fs-list-field="date">Dec 1, 2026</p><p fs-list-field="description">The institute’s results.</p></div>';
  const result = parseAisiNews(card + card + '<div class="work-card-wrapper"><a href="/blog/undated"><h3>No date</h3></a></div>');
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'AI agents & cyber tasks');
  assert.equal(result[0].publishedAt, '2026-12-01T00:00:00.000Z');
  assert.equal(result[0].url, 'https://www.aisi.gov.uk/blog/cyber-test');
  assert.equal(result[0].datePrecision, 'day');
  assert.deepEqual(parseAisiNews('<p>Page last modified December 2, 2026</p>'), []);
});

test('daily-paper discovery uses paper publication time and validates linked repositories', () => {
  const paper = { id: '2612.01881', title: 'A benchmark for AI agents', publishedAt: '2026-11-30T19:00:00Z',
    submittedOnDailyAt: '2026-12-02T00:00:00Z', summary: 'Source abstract.', upvotes: 12,
    githubRepo: 'https://github.com/example/agent-eval' };
  const [item] = parseDailyPapers(JSON.stringify([{ paper }]));
  assert.equal(item.publishedAt, '2026-11-30T19:00:00.000Z');
  assert.equal(item.url, 'https://arxiv.org/abs/2612.01881');
  assert.equal(item.sourceKind, 'paper');
  assert.equal(item.communityVotes, 12);
  assert.equal(item.repository, paper.githubRepo);
  assert.equal(parseDailyPapers(JSON.stringify([{ paper: { ...paper, githubRepo: 'javascript:alert(1)' } }]))[0].repository, undefined);
  assert.deepEqual(parseDailyPapers(JSON.stringify([{ paper: { ...paper, publishedAt: null } }, { paper: { ...paper, id: '../bad' } }])), []);
  assert.throws(() => parseDailyPapers('{}'), /must be an array/);
});
