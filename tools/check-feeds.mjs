#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJSON } from './lib/util.mjs';
import { validate, assertSupported } from './lib/schema.mjs';
import { parseFeed } from './lib/feed.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = readJSON(join(root, 'input/site.json'));
const schema = readJSON(join(root, 'schema/news-feed.schema.json'));
assertSupported(schema);
function local(url) {
  const prefix = site.baseUrl.replace(/\/$/,'') + '/';
  assert.ok(url.startsWith(prefix), `Discovery URL leaves the site: ${url}`);
  const path = resolve(root, url.slice(prefix.length).split('#')[0]);
  assert.ok(path.startsWith(root + sep) && existsSync(path), `Missing discovery target ${url}`);
  return path;
}
for (const [jsonPath, rssPath] of [['feed.json','rss.xml'],['feeds/wire.json','feeds/wire.xml']]) {
  const feed = readJSON(join(root, jsonPath));
  assert.deepEqual(validate(feed, schema), [], `Feed schema failed: ${jsonPath}`);
  assert.equal(new Set(feed.items.map(item => item.id)).size, feed.items.length, 'Duplicate feed IDs');
  const rss = parseFeed(readFileSync(join(root, rssPath), 'utf8'));
  assert.deepEqual(rss.map(item=>item.title), feed.items.map(item=>item.title), 'RSS and JSON headlines differ');
  assert.deepEqual(rss.map(item=>item.url), feed.items.map(item=>item.url), 'RSS and JSON source links differ');
}
const manifest = readJSON(join(root, 'feeds/index.json'));
assert.equal(manifest.schema_version,1);
for (const url of [...Object.values(manifest.feeds), manifest.documentation_url, manifest.schema_url, manifest.history.index_url]) local(url);
let dates = 0;
for (const month of manifest.history.monthly) {
  const archive = readJSON(local(month.url));
  assert.equal(archive.month,month.month);
  assert.ok(archive.days.every(day=>day.date.startsWith(month.month)));
  assert.equal(archive.days.length,month.dates);
  for (const day of archive.days) for (const record of day.records) { local(record.url); local(record.data_url); }
  dates += archive.days.length;
}
assert.equal(dates,readJSON(join(root,'generated/history.json')).dates.length,'Monthly discovery omits saved dates');
const guide = readFileSync(join(root,'llms.txt'),'utf8');
for (const url of [manifest.feeds.news_json,manifest.feeds.wire_json,manifest.documentation_url]) assert.ok(guide.includes(url),'Agent reading guide is stale');
const search = readJSON(join(root,'generated/search-years.json'));
for (const entry of search.years) {
  const index = readJSON(join(root,entry.url));
  assert.equal(index.n,entry.documents);
  assert.ok(index.docs.every(doc=>existsSync(join(root,doc.url.split('#')[0]))),'Search index has a broken result');
}
console.log(`Agent feed checks passed: RSS/JSON parity, stable IDs, discovery, ${dates} archived dates and ${search.years.length} search years`);
