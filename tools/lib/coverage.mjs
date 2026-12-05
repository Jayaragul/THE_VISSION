import { candidateIdentity } from './harvest-safety.mjs';
import { newsworthy, isFresh } from './news-quality.mjs';

export function coverageReport({ candidates, classified, scored, selected, lookbackHours }) {
  const now = Date.parse(candidates.harvestedAt);
  const members = new Map();
  for (const entry of scored) for (const item of entry.cluster.items) members.set(candidateIdentity(item.url), entry);
  const accepted = new Set(selected);
  const classifiedURLs = new Set(classified.map(item => candidateIdentity(item.url)));
  const decisions = new Map(classified.map(item=>[candidateIdentity(item.url),item.editorial]));
  const rows = candidates.items.map(item => {
    const entry = members.get(candidateIdentity(item.url));
    let stage = 'not-eligible';
    if (!newsworthy(item)) stage = 'relevance-excluded';
    else if (!isFresh(item, now, lookbackHours)) stage = 'date-ineligible';
    else if (!classifiedURLs.has(candidateIdentity(item.url))) stage = 'classification-failed';
    else if (decisions.get(candidateIdentity(item.url))?.eligible===false) stage='editorially-ineligible';
    else if (!entry) stage = 'no-citable-event';
    else if (accepted.has(entry)) stage = entry.cluster.items.length > 1 ? 'promoted-with-related-sources' : 'promoted';
    else stage = entry.exclusionReason || 'ranking-excluded';
    return { url:item.url, title:item.title, sourceId:item.sourceId || null, stage, score:entry?.score ?? null, beat:entry?.cluster.beat || null,
      grouping:entry?.cluster.grouping || null };
  });
  return { version:1, harvestedAt:candidates.harvestedAt, counts:Object.fromEntries([...new Set(rows.map(row=>row.stage))].map(stage=>[stage,rows.filter(row=>row.stage===stage).length])),
    metrics:{collected:rows.length,events:scored.length,promoted:selected.length,duplicateURLsRemoved:candidates.collection?.duplicatesRemoved ?? null}, rows };
}

export function diagnoseURL(url, report, registry, health) {
  const known = report.rows.find(row => candidateIdentity(row.url) === candidateIdentity(url));
  if (known) return known;
  const sources = registry.sources.filter(source => source.url && new URL(source.url).hostname === new URL(url).hostname);
  if (!sources.length) return {url,stage:'source-not-registered'};
  if (sources.every(source=>!source.enabled)) return {url,stage:'source-disabled',sources:sources.map(s=>s.id)};
  if (sources.filter(s=>s.enabled).every(source=>(health.feeds?.[source.id]?.consecutiveFailures || 0)>0)) return {url,stage:'collection-failed'};
  return {url,stage:'not-collected-or-outside-feed-window',note:'A healthy feed may omit this URL. The audit cannot infer its importance without seeing the article.'};
}
