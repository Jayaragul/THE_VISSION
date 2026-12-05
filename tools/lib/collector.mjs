import { createHash } from 'node:crypto';
import { parseFeed } from './feed.mjs';
import { parseAisiNews, parseDailyPapers, parseAnthropicResearch } from './source-formats.mjs';
import { parseAnthropicNews } from './news-quality.mjs';
import { candidateIdentity, validateFeedResponse } from './harvest-safety.mjs';
import { isAiRelevant } from './util.mjs';

export async function boundedMap(values, limit, run) {
  const results = new Array(values.length);
  let cursor = 0;
  async function worker() {
    while (cursor < values.length) {
      const index = cursor++;
      results[index] = await run(values[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return results;
}

export function validateRegistry(config) {
  if (config.version !== 1 || !Number.isInteger(config.concurrency) || config.concurrency < 1 || config.concurrency > 12) throw new Error('Invalid collector configuration');
  const ids = new Set();
  for (const source of config.sources) {
    if (!source.id || ids.has(source.id) || !Number.isFinite(source.pollMinutes) || source.pollMinutes < 15) throw new Error('Invalid source ID or interval');
    ids.add(source.id);
    if (source.enabled && (!source.url?.startsWith('https://') || !['rss','anthropic-newsroom','anthropic-research-newsroom','aisi-newsroom','daily-papers'].includes(source.format))) throw new Error('Invalid enabled source endpoint or parser');
  }
  return config;
}

export function preserveDiscovery(runs, snapshots) {
  const earliest = new Map();
  for (const snapshot of snapshots) for (const item of snapshot.items || []) {
    const key = candidateIdentity(item.url);
    const time = Date.parse(item.firstDiscoveredAt || '');
    if (key && Number.isFinite(time) && (!earliest.has(key) || time < earliest.get(key))) earliest.set(key,time);
  }
  for (const run of runs) for (const item of run.items) {
    const time = earliest.get(candidateIdentity(item.url));
    if (Number.isFinite(time) && time < Date.parse(item.firstDiscoveredAt)) item.firstDiscoveredAt = new Date(time).toISOString();
  }
}

// Source cache contains normalized items, never credentials or a whole publisher page.
export async function collectSource(source, previous = {}, { now, request, limit = 40, force = false, maxCachedAgeHours = 24 }) {
  if (previous.endpoint && previous.endpoint !== source.url) previous = {};
  const clock = new Date(now).toISOString();
  const base = { id: source.id, feed: source.organization, endpoint: source.url, requests: 0 };
  const validCache = Array.isArray(previous.items) && now - Date.parse(previous.lastSuccess || '') <= maxCachedAgeHours * 3600000;
  if (!force && (validCache || previous.error) && now < Date.parse(previous.nextAttempt || '')) {
    const items = validCache ? previous.items : [];
    return { ...base, ok: !previous.error, deferred: true, count: items.length, items, state: previous, httpStatus: previous.httpStatus, error: previous.error };
  }
  const headers = { accept: source.format === 'daily-papers' ? 'application/json' : 'application/rss+xml, application/atom+xml, application/xml, text/html', 'user-agent': 'THE-VISSION/2.0 (+https://github.com/Jayaragul/THE_VISSION)' };
  if (validCache && previous.etag) headers['if-none-match'] = previous.etag;
  if (validCache && previous.lastModified) headers['if-modified-since'] = previous.lastModified;
  let requests = 0;
  try {
    const result = await request(source.url, { headers, onAttempt: () => requests++ });
    if (result.status === 304 && !validCache) throw new Error('304 without a usable source cache');
    const parsers = { 'anthropic-newsroom': parseAnthropicNews, 'anthropic-research-newsroom':parseAnthropicResearch, 'aisi-newsroom': parseAisiNews, 'daily-papers': parseDailyPapers };
    const parsed = result.status === 304 ? previous.items : (parsers[source.format] || parseFeed)(result.text);
    if (result.status !== 304) validateFeedResponse(result.text, parsed, source.format);
    const prior = new Map((previous.items || []).map(item => [candidateIdentity(item.url), item]));
    const items = result.status === 304 ? parsed.map(item=>({...item,contentVerifiedAt:clock})) : parsed.filter(item=>!source.aiOnly || isAiRelevant(item.title)).sort((a,b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')) || a.url.localeCompare(b.url)).slice(0, limit).map(item => {
      const old = prior.get(candidateIdentity(item.url));
      return { source: source.organization, sourceId: source.id, discoveryOnly: !!source.discoveryOnly,
        ...(source.sourceType === 'release' ? { sourceKind: 'release', project: source.project, repository: source.officialUrl } : {}),
        ...(source.sourceType === 'research' ? { sourceKind: 'paper' } : {}), ...item,
        firstDiscoveredAt: old?.firstDiscoveredAt || clock,
        contentVerifiedAt: clock,
        contentFingerprint: createHash('sha256').update(item.title + '\n' + (item.summary || '')).digest('hex') };
    });
    const state = { endpoint:source.url, items, etag: result.etag || previous.etag || null, lastModified: result.lastModified || previous.lastModified || null,
      lastAttempt: clock, lastSuccess: clock, contentVerifiedAt: clock, httpStatus: result.status, failures: 0,
      nextAttempt: new Date(now + source.pollMinutes * 60000).toISOString() };
    return { ...base, requests, ok: true, unchanged: result.status === 304, httpStatus: result.status, count: items.length, items, state };
  } catch (error) {
    const failures = (previous.failures || 0) + 1;
    const delay = Math.max(source.pollMinutes * 60000, error.retryAfterMs || 0, Math.min(6 * 3600000, 30000 * 2 ** Math.min(failures, 9)));
    const state = { ...previous, endpoint:source.url, lastAttempt: clock, httpStatus: error.status || null, error: error.message, failures, nextAttempt: new Date(now + delay).toISOString() };
    const items = validCache ? previous.items : [];
    return { ...base, requests, ok: false, httpStatus: error.status || null, count: items.length, items, error: error.message, state };
  }
}
