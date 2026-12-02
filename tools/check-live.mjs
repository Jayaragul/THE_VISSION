#!/usr/bin/env node
import { readJSON } from './lib/util.mjs';
import { fetchText } from './lib/harvest-safety.mjs';
import { checkFeedClock } from './lib/operations.mjs';
import { presenceEndpoint } from './lib/presence.mjs';
const site = readJSON(new URL('../input/site.json', import.meta.url));
const base = site.baseUrl.replace(/\/$/,'');
const now = Date.now();
const manifest = JSON.parse(await fetchText(base + '/feeds/index.json', {headers:{'cache-control':'no-cache'}}));
checkFeedClock(manifest.timestamps.digest, now);
checkFeedClock(manifest.timestamps.wire, now);
for (const url of [manifest.feeds.news_json, manifest.feeds.wire_json]) {
  const feed = JSON.parse(await fetchText(url, {headers:{'cache-control':'no-cache'}}));
  if (feed.version !== 'https://jsonfeed.org/version/1.1' || !Array.isArray(feed.items)) throw new Error('Live feed contract is invalid');
}
if (!manifest.history.monthly.length) throw new Error('Live archive discovery is missing');
if (presenceEndpoint(site)) {
  const presence = JSON.parse(await fetchText(presenceEndpoint(site), {headers:{'cache-control':'no-cache'}}));
  if (!Number.isInteger(presence.active) || presence.active < 0 || presence.active > 10000 || presence.windowSeconds !== 90 || !Number.isFinite(Date.parse(presence.updatedAt)) || Math.abs(Date.now() - Date.parse(presence.updatedAt)) > 120000) throw new Error('Public live counter is unavailable or stale');
}
console.log('Live feed clocks, news/Wire endpoints and archive discovery passed.');
