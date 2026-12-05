#!/usr/bin/env node
// Deterministic, zero-token news harvest. Pulls headlines from public RSS/Atom feeds and
// keyless JSON APIs into one candidate pool. tools/digest.mjs clusters and ranks this pool
// directly, with no model in the loop — the only consumer on this branch. The editorial-ai
// branch's research stage also reads this same pool as a starting list of leads instead of
// paying WebSearch calls across every beat, but a lead there still has to be opened, read
// and traced to a real publisher before it can appear in an edition.
//
//   node tools/harvest.mjs             # writes generated/candidates/<today>.json
//   node tools/harvest.mjs 2026-08-15  # label the output for a backfill date
//
// This script decides nothing and asserts nothing. Every item it writes is a lead, exactly
// as trustworthy as a search snippet. A feed going dark or timing out is not a failure of
// this script; it just means fewer leads that day. No usable leads or a persistently dead
// feed exits non-zero; previous candidates survive an empty collection so an outage cannot
// erase the last successful harvest.

import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isoDate, readJSON, isAiRelevant } from './lib/util.mjs';
import { parseAnthropicNews } from './lib/news-quality.mjs';
import { parseFeed } from './lib/feed.mjs';
import { parseAisiNews, parseDailyPapers } from './lib/source-formats.mjs';
import { validDate, fetchText, atomicWrite, saveCandidates, candidateIdentity, validateFeedResponse } from './lib/harvest-safety.mjs';
import { fetchDocument } from './lib/harvest-safety.mjs';
import { boundedMap, collectSource, validateRegistry, preserveDiscovery } from './lib/collector.mjs';
import { accumulateHealth } from './lib/feedhealth.mjs';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const date = (process.argv[2] && process.argv[2] !== '--force' ? process.argv[2] : isoDate());
if (!validDate(date)) {
  console.error(`✗ "${date}" is not a YYYY-MM-DD date`);
  process.exit(2);
}

const TIMEOUT_MS = 12000;
const UA = 'Mozilla/5.0 (compatible; THE-VISSION-harvest/1.0; +https://github.com/Jayaragul/THE_VISSION)';

const config = validateRegistry(readJSON(join(ROOT,'input/collection.json')));
const cachePath = join(ROOT,'.scratch/collector-cache/state.json');
const prior = existsSync(cachePath) ? readJSON(cachePath).sources || {} : {};
const started = Date.now();
const enabled = config.sources.filter(source => source.enabled);
const runs = await boundedMap(enabled, config.concurrency, source => collectSource(source, prior[source.id], {
  now: started, request: fetchDocument, limit: config.perSourceLimit,
  maxCachedAgeHours: config.maxCachedAgeHours, force: process.argv.includes('--force')
}));
const snapshotDirectory=join(ROOT,'generated/candidates');
const snapshots=existsSync(snapshotDirectory)?readdirSync(snapshotDirectory).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)).map(file=>readJSON(join(snapshotDirectory,file))):[];
preserveDiscovery(runs,snapshots);
mkdirSync(dirname(cachePath), { recursive: true });
atomicWrite(cachePath, JSON.stringify({version:1,sources:Object.fromEntries(runs.map(run => [run.id,run.state]))}));

function dedupe(items) {
  const seen = new Map();
  const out = [];
  for (const item of items) {
    if (!item.url) continue;
    const key = candidateIdentity(item.url);
    if (!key) continue;
    if (seen.has(key)) {
      const existing = seen.get(key);
      existing.collectedFrom = [...new Set([...existing.collectedFrom, item.sourceId].filter(Boolean))];
      continue;
    }
    const record = {...item,collectedFrom:[item.sourceId].filter(Boolean)};
    seen.set(key,record);
    out.push(record);
  }
  return out;
}

const compareText = (a,b) => a < b ? -1 : a > b ? 1 : 0;



const allItems = dedupe(runs.flatMap((r) => r.items)).sort((a, b) =>
  compareText(b.publishedAt || '', a.publishedAt || '') || compareText(a.url || '', b.url || '')
);

const outDir = join(ROOT, 'generated', 'candidates');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${date}.json`);

const previousCount=existsSync(outPath)?readJSON(outPath).itemCount:null;
const warnings=[];
if(previousCount>50 && allItems.length<previousCount/2)warnings.push('Candidate count fell below half the previous collection');
if(runs.reduce((n,r)=>n+r.items.length,0)>allItems.length*2.5)warnings.push('Duplicate URL ratio exceeds 60%; inspect overlap and parsers');
for(const warning of warnings)console.warn('WARNING: '+warning);
const saved = saveCandidates(outPath, {
  $comment:
    'Leads, not sources. Every item here is exactly as trustworthy as a search snippet — open it, verify it, and cite the real publisher before it appears in an edition. Items with discoveryOnly:true come from a news-search aggregator and point at a redirect, not the publisher; never cite the aggregator itself.',
  harvestedAt: new Date().toISOString(),
  feedCount: runs.length,
  okCount: runs.filter((r) => r.ok).length,
  itemCount: allItems.length,
  feeds: runs.map(({ id, feed, ok, count, error, httpStatus, requests, unchanged, deferred, state }) => ({ id, feed, ok, count, error, httpStatus, requests, unchanged, deferred, lastSuccess: state.lastSuccess, lastAttempt: state.lastAttempt })),
  collection: { warnings, durationMs: Date.now()-started, requests: runs.reduce((n,r)=>n+r.requests,0), duplicatesRemoved: runs.reduce((n,r)=>n+r.items.length,0)-allItems.length, registered: config.sources.length, enabled: enabled.length },
  items: allItems,
});

// --- feed health ------------------------------------------------------------
// A feed that 403s does not fail the run — it just silently contributes nothing, which is
// exactly how coverage degrades without anyone noticing. Consecutive failures are tracked
// across runs so a feed that has been dead for days becomes visible instead of invisible.

const HEALTH_PATH = join(ROOT, 'generated', 'feed-health.json');
const DEAD_AFTER = 8; // ~2 days at the 6-hourly wire cadence

// Deliberately not wrapped in try/catch: a missing file on the very first run is the only
// expected failure mode here, and is checked for explicitly. Anything else — a corrupt file,
// a bad path — should stop the run loudly rather than silently reset every feed's history to
// zero, which is exactly the bug this replaced (readJSON was called without being imported,
// so this always threw, was swallowed by a bare catch, and consecutive-failure counts never
// accumulated across a single run in the archive's history).
let prevHealth = {};
if (existsSync(HEALTH_PATH)) {
  prevHealth = readJSON(HEALTH_PATH).feeds || {};
}

const { health, dead } = accumulateHealth(prevHealth, runs, { deadAfter: DEAD_AFTER });
for (const run of runs) Object.assign(health[run.id], { feed:run.feed, endpoint:run.endpoint, lastAttempt:run.state.lastAttempt, lastOk:run.state.lastSuccess || null, httpStatus:run.httpStatus, nextAttempt:run.state.nextAttempt, consecutiveFailures:run.state.failures || 0 });

atomicWrite(
  HEALTH_PATH,
  JSON.stringify(
    {
      $comment:
        'Written by tools/harvest.mjs. consecutiveFailures resets to 0 on any successful fetch; consecutiveEmpty counts fetches that returned 200 with no items, which consecutiveFailures cannot see. A feed at or above deadAfter is reported loudly by the harvest and should be fixed or removed from FEEDS; the weekly maintenance job reports the softer degrading and silent states before they get that far. Feeds removed from FEEDS drop out of this file on the next run.',
      updatedAt: new Date().toISOString(),
      deadAfter: DEAD_AFTER,
      feeds: health,
    },
    null,
    2
  ) + '\n'
);

// Candidate files are working material, not the archive — generated/YYYY-MM-DD.json is the
// archive. At roughly a third of a megabyte a day, keeping them forever would add ~120MB a
// year to a repository whose whole point is being cheap to clone. Two weeks is enough to
// backfill a missed edition or debug a bad run.
const RETAIN_DAYS = readJSON(join(ROOT, 'input', 'retention.json')).windows.candidates;
for (const f of readdirSync(outDir)) {
  if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(f)) continue;
  const age = (Date.parse(date) - Date.parse(f.slice(0, 10))) / 86400000;
  if (age > RETAIN_DAYS) {
    rmSync(join(outDir, f));
    console.log(`  pruned generated/candidates/${f}`);
  }
}

const failed = runs.filter((r) => !r.ok);
console.log(`✓ harvested ${allItems.length} candidate leads from ${runs.length - failed.length}/${runs.length} feeds`);
if (failed.length) {
  console.log(`  ${failed.length} feed(s) unreachable this run (non-fatal):`);
  for (const f of failed) console.log(`    ${f.feed}: ${f.error}`);
}
console.log(saved ? `  wrote ${relative(ROOT, outPath)}` : "  no usable leads; retained the previous collection without changing its timestamp");

if (dead.length) {
  console.error(`\n✗ ${dead.length} feed(s) have failed ${DEAD_AFTER}+ runs in a row and are effectively dead:`);
  for (const d of dead) {
    const label = d.id !== d.feed ? `${d.feed} [${d.id}]` : d.feed;
    console.error(`    ${label}: ${d.consecutiveFailures} consecutive failures — ${d.lastError}`);
    console.error(`      last succeeded: ${d.lastOk || 'never'}`);
  }
  console.error('  Fix the URL in tools/harvest.mjs FEEDS, or remove the entry.');
}

if (!allItems.length) {
  console.error('✗ no usable leads returned — candidate output was not replaced.');
  process.exit(1);
}

// A dead feed is a real coverage gap, so it fails the run and surfaces as a workflow
// failure (which opens an issue) rather than scrolling past in a log nobody reads.
if (dead.length) process.exit(1);
