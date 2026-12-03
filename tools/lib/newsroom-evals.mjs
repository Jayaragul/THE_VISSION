import assert from 'node:assert/strict';
import { newsworthy, isFresh } from './news-quality.mjs';
import { clusterItems } from './cluster.mjs';
import { scoreCluster } from './rank.mjs';
import { classifyBeat } from './classify.mjs';
import { publisherExcerpt } from './excerpt.mjs';
import { readJSON } from './util.mjs';
import { validateBriefings } from './intelligence.mjs';
import { selectIntelligenceFrontPage } from './frontpage.mjs';

export function evaluateNewsroom(suite, briefings) {
  assert.equal(suite.version, 1, 'Unsupported newsroom eval version');
  assert.ok(Array.isArray(suite.cases) && suite.cases.length > 0, 'Eval cases are required');
  const now = Date.parse(suite.now);
  assert.ok(Number.isFinite(now), 'Eval clock must be valid');
  const briefs = validateBriefings(briefings);
  const ids = new Set();
  function score(title) {
    const item = { title, url: 'https://example.com/news', publisher: 'Fixture newsroom', tier: 2, publishedAt: suite.now };
    return scoreCluster({ items: [item] }, { now, seenUrls: new Set() }).score;
  }
  return suite.cases.map(entry => {
    try {
      assert.ok(entry.id && !ids.has(entry.id), 'Case IDs must be unique');
      ids.add(entry.id);
      switch (entry.kind) {
        case 'classification':
          assert.equal(classifyBeat(entry.item, readJSON(new URL('../../input/beats.json', import.meta.url)).beats), entry.expected);
          break;
        case 'excerpt':
          assert.equal(publisherExcerpt(entry.item.summary, entry.item.title), entry.expected);
          break;
        case 'relevance':
          assert.equal(newsworthy(entry.item), entry.expected);
          break;
        case 'ranking':
          assert.ok(score(entry.higher) > score(entry.lower), 'Technical priority regressed');
          break;
        case 'clustering':
          assert.equal(clusterItems(entry.items.map(item => ({ publishedAt: suite.now, ...item }))).length, entry.expected);
          break;
        case 'freshness':
          assert.equal(isFresh({ publishedAt: entry.publishedAt }, now, entry.lookbackHours), entry.expected);
          break;
        case 'availability':
          assert.equal(briefs.find(brief => brief.id === entry.briefId)?.status, entry.expected);
          break;
        case 'homepage':
          assert.equal(selectIntelligenceFrontPage(entry.cards,now).lead?.id,entry.expected);
          break;
        default:
          throw new Error(`Unknown eval kind ${entry.kind}`);
      }
      return { id: entry.id, passed: true };
    } catch (error) {
      return { id: entry.id, passed: false, message: error.message };
    }
  });
}
