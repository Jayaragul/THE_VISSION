#!/usr/bin/env node
// Offline checks for the reading pages produced by the normal build command.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJSON, escapeHTML } from './lib/util.mjs';
import { selectWireItems } from './lib/wire.mjs';
import { validateBriefings, DESKS } from './lib/intelligence.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const site = readJSON(join(root,'input/site.json'));
const datedFiles = path => readdirSync(join(root, path)).filter(file => /^\d{4}-\d{2}-\d{2}\.json$/.test(file));
const briefings = readJSON(join(root, 'input/technical-briefings.json'));
validateBriefings(briefings);
const archivePages = readdirSync(join(root,'archive')).filter(file=>file.endsWith('.html')).map(file=>'archive/'+file);
const pages = ['index.html', 'archive.html', 'feeds.html', 'news.html', 'github.html', ...archivePages, ...DESKS.map(desk => `${desk.id}.html`), ...briefings.briefs.map(brief => `brief/${brief.id}.html`)];
for (const file of pages) {
  const html = read(file);
  assert.ok(html.includes('<main id="main">'), `Missing reading surface in ${file}`);
  assert.ok(/<title>[^<]+<\/title>/.test(html), `Missing search title in ${file}`);
  assert.ok(/<meta name="description" content="[^"]+">/.test(html), `Missing description in ${file}`);
  assert.ok(html.includes(`<link rel="canonical" href="${site.baseUrl}/`), `Missing project canonical URL in ${file}`);
  assert.ok(html.includes('assets/img/social-card.png'), `Missing raster social preview in ${file}`);
  for(const [,json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(json);
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:)/.test(href)) continue;
    const [path, fragment] = href.split('#');
    const target = path ? resolve(root, dirname(file), path.split('?')[0]) : join(root, file);
    assert.ok(target.startsWith(root + sep), `Local link escapes the site in ${file}`);
    assert.ok(existsSync(target), `Missing local target ${href} in ${file}`);
    if (fragment && target.endsWith('.html')) assert.ok(readFileSync(target, 'utf8').includes(`id="${decodeURIComponent(fragment)}"`), `Missing anchor ${href} in ${file}`);
  }
}
const history = readJSON(join(root, 'generated/history.json')).dates;
const savedDates = [...new Set(['generated', 'generated/digest', 'generated/wire'].flatMap(dir => datedFiles(dir).map(file => file.slice(0, 10))))].sort().reverse();
assert.deepEqual(history.map(day => day.date), savedDates, 'Archive omits a saved date');
const archive = read('archive.html');
for (const brief of briefings.briefs) assert.ok(read('archive/' + brief.date.slice(0,7) + '.html').includes(`href="../brief/${brief.id}.html"`), `Archived technical brief is unlinked: ${brief.id}`);
for (const day of history) {
  const month = read('archive/' + day.date.slice(0,7) + '.html');
  assert.ok(month.includes(`id="day-${day.date}"`), `Archive row missing for ${day.date}`);
  for (const record of day.records) {
    assert.ok(existsSync(join(root, record.href)), `Missing saved reading page ${record.href}`);
    assert.ok(existsSync(join(root, record.data)), `Missing original data ${record.data}`);
    assert.ok(month.includes(`href="../${record.href}"`), `Unlinked archive record ${record.href}`);
  }
}
const home = read('index.html');
const sitemap = read('sitemap.xml');
assert.ok(!sitemap.includes(`${site.baseUrl}/search.html`), 'Internal search must not be submitted as an indexed landing page');
for(const file of archivePages) assert.ok(sitemap.includes(`${site.baseUrl}/${file}`), `Monthly archive omitted from sitemap: ${file}`);
for(const file of ['search.html','404.html']) assert.ok(read(file).includes('content="noindex, follow"'), `Missing noindex on ${file}`);
const socialCard=readFileSync(join(root,'assets/img/social-card.png'));
assert.equal(socialCard.readUInt32BE(16),1200);assert.equal(socialCard.readUInt32BE(20),630);
const wire = /<section\b[^>]*id="wire"[\s\S]*?<\/section>/.exec(home)?.[0];
assert.ok(wire, 'Homepage Wire is missing');
const latest = datedFiles('generated/candidates').sort().reverse()[0];
if (latest) {
  const candidates = readJSON(join(root, 'generated/candidates', latest));
  const sourceBook = readJSON(join(root, 'input/sources.json'));
  const expected = selectWireItems(candidates, { limit: 40, sourceBook });
  for (const item of expected) {
    assert.ok(wire.includes(escapeHTML(item.title)), `Wire omitted ${item.title}`);
    assert.ok(wire.includes(escapeHTML(item.url)), 'Wire lost an original source link');
  }
  if (expected.length) assert.ok(wire.includes(`datetime="${candidates.harvestedAt}"`), 'Wire uses a stale collection clock');
}
const intelligence = readJSON(join(root, 'generated/intelligence.json'));
for (const item of intelligence.items) {
  assert.ok(item.sources.length > 0 && item.sources.every(source => /^https:\/\//.test(source.url)), 'Current card lacks source links');
  if (item.brief) {
    assert.ok(Date.parse(item.brief.reviewedAt) <= Date.parse(intelligence.generatedAt), 'A future review entered the current view');
  }
}
console.log(`Reading-page checks passed: ${pages.length} pages, ${history.length} saved dates, homepage Wire and source links`);
