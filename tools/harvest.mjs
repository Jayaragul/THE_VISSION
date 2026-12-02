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
import { validDate, fetchText, atomicWrite, saveCandidates } from './lib/harvest-safety.mjs';
import { accumulateHealth } from './lib/feedhealth.mjs';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const date = process.argv[2] || isoDate();
if (!validDate(date)) {
  console.error(`✗ "${date}" is not a YYYY-MM-DD date`);
  process.exit(2);
}

const TIMEOUT_MS = 12000;
const UA = 'Mozilla/5.0 (compatible; THE-VISSION-harvest/1.0; +https://github.com/Jayaragul/THE_VISSION)';

// Direct feeds: general AI press, every lab that publishes one, and arXiv's own API for new
// papers. Verified reachable when this file was written — see the checks run alongside it.
// A URL going stale over time degrades this list gracefully (that feed just returns nothing)
// rather than breaking the run, so there is no urgency to keep this perfectly current.
const FEEDS = [
  { source: 'Anthropic', url: 'https://www.anthropic.com/news', format: 'anthropic-newsroom' },
  { source: 'METR', url: 'https://metr.org/feed.xml' },
  { source: 'UK AI Security Institute', url: 'https://www.aisi.gov.uk/blog', format: 'aisi-newsroom' },
  { source: 'Mistral AI', url: 'https://mistral.ai/news/rss' },
  { source: 'Ai2', url: 'https://allenai.org/rss.xml' },
  { source: 'Hugging Face — daily papers', url: 'https://huggingface.co/api/daily_papers', format: 'daily-papers' },
  { source: 'TechCrunch', url: 'https://techcrunch.com/feed/' },
  { source: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
  { source: 'Ars Technica', url: 'https://arstechnica.com/feed/' },
  { source: 'WIRED', url: 'https://www.wired.com/feed/rss' },
  // VentureBeat removed 8 Sep 2026: returns 429 to every fetch, from GitHub Actions' runners
  // and from a plain browser UA tested independently — not a URL problem or a UA-blocking
  // problem, a standing rate-limit/block on the feed itself. Confirmed dead 8+ consecutive
  // runs in generated/feed-health.json before removal. Re-add only after confirming the feed
  // actually serves a 200 again.
  // MarkTechPost removed 17 Aug 2026: returns 403 to any automated fetch, every run.
  // Left here as a note so nobody re-adds it without checking.
  { source: 'MIT Technology Review', url: 'https://www.technologyreview.com/feed/' },
  { source: 'IEEE Spectrum — AI', url: 'https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss' },
  // Section 91 is SCMP's general China/tech mix, not a tech-only feed — labelled for what
  // it actually contains. The Google News query below is the targeted mechanism for
  // Chinese-lab AI coverage specifically; this is broader background.
  { source: 'SCMP — China', url: 'https://www.scmp.com/rss/91/feed/' },
  { source: 'NVIDIA', url: 'https://blogs.nvidia.com/feed/' },
  { source: 'NVIDIA — Developer', url: 'https://developer.nvidia.com/blog/feed/' },
  { source: 'NVIDIA — Newsroom', url: 'https://nvidianews.nvidia.com/releases.xml' },
  { source: 'Google AI', url: 'https://blog.google/technology/ai/rss/' },
  { source: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
  { source: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { source: 'Hugging Face — blog', url: 'https://huggingface.co/blog/feed.xml' },
  // Added 18 Aug 2026: Amazon, Microsoft and Meta had no direct feed, so their AI coverage
  // depended entirely on general press picking it up — and classifyBeat's narrow vocabulary
  // (see tools/lib/classify.mjs) was separately dropping most of what did get harvested from
  // digest.mjs. Both fixed together; these close the harvest side.
  { source: 'AWS — News Blog', url: 'https://aws.amazon.com/blogs/aws/feed/' },
  { source: 'AWS — What’s New', url: 'https://aws.amazon.com/about-aws/whats-new/recent/feed/', aiOnly: true },
  { source: 'Amazon Science', url: 'https://www.amazon.science/index.rss' },
  { source: 'AWS — Machine Learning', url: 'https://aws.amazon.com/blogs/machine-learning/feed/' },
  { source: 'Microsoft', url: 'https://blogs.microsoft.com/feed/' },
  { source: 'Meta Newsroom', url: 'https://about.fb.com/news/feed/' },
  { source: 'Meta Engineering', url: 'https://engineering.fb.com/feed/' },
  { source: 'arXiv — cs.AI', url: 'https://rss.arxiv.org/rss/cs.AI' },
  { source: 'arXiv — cs.CL', url: 'https://rss.arxiv.org/rss/cs.CL' },
  { source: 'arXiv — cs.MA', url: 'https://rss.arxiv.org/rss/cs.MA' },
  // Added 26 Aug 2026: a robotics paper (Nvidia/UC Berkeley's tactile-manipulation work) was
  // invisible to this harvest despite covering exactly what this paper is meant to catch,
  // because cs.AI/cs.CL/cs.MA are all non-robotics categories. Robot learning and manipulation
  // papers are filed under cs.RO specifically.
  { source: 'arXiv — cs.RO', url: 'https://rss.arxiv.org/rss/cs.RO' },
  // Added 26 Aug 2026 for the same reason as cs.RO, and it is the larger gap of the two:
  // cs.LG is where most architecture and training-method work is filed. Google's
  // Recirculation paper — a change to how information moves through a transformer at
  // inference — was invisible here despite being exactly this paper's subject.
  { source: 'arXiv — cs.LG', url: 'https://rss.arxiv.org/rss/cs.LG' },
];

// The source book lists exact repositories so hosted project releases can be
// treated as primary sources without granting that status to all of GitHub.
for (const project of readJSON(join(ROOT, 'input', 'sources.json')).releaseRepositories || []) {
  FEEDS.push({ source: `${project.name} — releases`, project: project.name,
    kind: 'release', url: `https://github.com/${project.repository}/releases.atom` });
}

// No lab publishes a feed for "everything happening with Chinese models" in English, and
// several important sources (Anthropic among them) have no RSS at all. Rather than miss
// that coverage, run a handful of topic searches through Google News's RSS endpoint — no
// key, no scraping, just a search rendered as a feed. These are aggregator redirects, not
// publishers: every item from this block is marked discoveryOnly and must be opened to find
// the real underlying source before it can be cited. Treat it exactly like a WebSearch hit.
const TOPIC_SEARCHES = [
  'Gemini AI model Google DeepMind',
  // Zhipu is the company; Z.ai is the product domain and GLM the model family. Coverage uses
  // all three interchangeably, and a query naming only some of them misses the rest — the
  // GLM-5.3 release was reported under "Zhipu" by outlets this harvest never saw.
  '(Qwen OR DeepSeek OR "Kimi K" OR GLM OR Zhipu OR "Z.ai" OR MiniMax OR Baidu Ernie) AI model China',
  // Several labs now soft-launch a model anonymously under a codename, let it climb the
  // public leaderboards, and only claim it days later — Ox Alpha did exactly this. Nothing
  // keyed to a company name can catch that window, because the company is deliberately not
  // named yet; the leaderboards and the speculation are the only signal there is.
  'new AI model preview OR "stealth launch" OR anonymous model OpenRouter leaderboard',
  // Vertical, post-trained models on top of open weights are a distinct and growing class
  // this harvest had no coverage of at all: Harvey's legal model built on Kimi K3 was
  // invisible, and the general AI press feeds only picked it up sporadically.
  'legal OR finance OR healthcare AI model fine-tuned enterprise launch',
  'Mistral AI model release',
  'Anthropic Claude announcement',
  '(Amazon OR AWS) (Nova OR Bedrock OR Trainium OR Rufus) AI',
  'AI startup funding round raised',
  'AI regulation OR "AI Act" OR AI policy government',
];

// Every one of these shares the display name "Google News", but each is a distinct query
// against a distinct endpoint and must not share a feed-health record — see harvestFeed()
// and the health-keying below, which key on `id`, not `source`, for exactly this reason.
for (const q of TOPIC_SEARCHES) {
  FEEDS.push({
    source: 'Google News',
    id: `google-news:${q}`,
    discoveryOnly: true,
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(`when:2d ${q}`)}&hl=en-US&gl=US&ceid=US:en`,
  });
}

function fetchWithTimeout(url, accept) {
  return fetchText(url, { timeoutMs: TIMEOUT_MS, headers: { 'user-agent': UA, accept } });
}

// Some publishers (OpenAI's is the extreme case) put their entire multi-year archive in
// one feed rather than the usual recent-20. Sorting within the feed and capping keeps the
// candidate pool focused on actual leads and keeps the file small enough to read cheaply —
// which is the entire point of harvesting instead of searching.
const PER_FEED_CAP = 40;
const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;

async function harvestFeed(feed) {
  // `id` is what feed health is keyed on and must be unique per feed; `feed` (the source
  // name) is only ever a display label and several entries deliberately share one — see the
  // Google News topic searches above.
  const id = feed.id || feed.source;
  try {
    const body = await fetchWithTimeout(
      feed.url,
      feed.format === 'daily-papers' ? 'application/json' : 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html'
    );
    const xml = body;
    const parsers = { 'anthropic-newsroom': parseAnthropicNews, 'aisi-newsroom': parseAisiNews, 'daily-papers': parseDailyPapers };
    const parsed = (parsers[feed.format] || parseFeed)(xml);
    if (feed.format?.endsWith('-newsroom') && !parsed.length) throw new Error('Newsroom format changed: no dated articles parsed');
    const items = parsed
      .filter(item => !feed.aiOnly || isAiRelevant(item.title))
      .sort((a, b) => compareText(b.publishedAt || '', a.publishedAt || '') || compareText(a.url || '', b.url || ''))
      .slice(0, PER_FEED_CAP)
      .map((item) => ({ source: feed.source, ...(feed.source.startsWith('arXiv') ? {sourceKind:'paper'} : {}), discoveryOnly: !!feed.discoveryOnly,
        ...(feed.kind ? { sourceKind: feed.kind, project: feed.project } : {}), ...item }));
    return { id, feed: feed.source, ok: true, count: items.length, items };
  } catch (err) {
    return { id, feed: feed.source, ok: false, count: 0, error: err.message, items: [] };
  }
}

// Hugging Face's model API needs no key and gives a clean trending-by-recent-likes signal —
// a real complement to the blog feeds, since most model releases show up here before any
// lab writes a post about them.
async function harvestHuggingFaceTrending() {
  const name = 'Hugging Face — trending models';
  try {
    const body = await fetchWithTimeout(
      'https://huggingface.co/api/models?sort=likes7d&direction=-1&limit=25',
      'application/json'
    );
    const rows = JSON.parse(body);
    const items = rows.map((m) => ({
      source: name,
      discoveryOnly: false,
      title: m.id,
      url: `https://huggingface.co/${m.id}`,
      publishedAt: m.createdAt || null,
      summary: Array.isArray(m.tags) ? m.tags.slice(0, 6).join(', ') : null,
    }));
    return { id: name, feed: name, ok: true, count: items.length, items };
  } catch (err) {
    return { id: name, feed: name, ok: false, count: 0, error: err.message, items: [] };
  }
}

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item.url) continue;
    const key = item.url.replace(/^https?:\/\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

const runs = await Promise.all([...FEEDS.map(harvestFeed), harvestHuggingFaceTrending()]);

const allItems = dedupe(runs.flatMap((r) => r.items)).sort((a, b) =>
  compareText(b.publishedAt || '', a.publishedAt || '') || compareText(a.url || '', b.url || '')
);

const outDir = join(ROOT, 'generated', 'candidates');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${date}.json`);

const saved = saveCandidates(outPath, {
  $comment:
    'Leads, not sources. Every item here is exactly as trustworthy as a search snippet — open it, verify it, and cite the real publisher before it appears in an edition. Items with discoveryOnly:true come from a news-search aggregator and point at a redirect, not the publisher; never cite the aggregator itself.',
  harvestedAt: new Date().toISOString(),
  feedCount: runs.length,
  okCount: runs.filter((r) => r.ok).length,
  itemCount: allItems.length,
  feeds: runs.map(({ feed, ok, count, error }) => ({ feed, ok, count, error: error || undefined })),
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
