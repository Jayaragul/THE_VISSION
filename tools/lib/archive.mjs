import { escapeHTML as e, formatShort, cmpDesc } from './util.mjs';
import { page } from './render.mjs';
import { intelligenceShell } from './intelligence.mjs';

export function collectHistory(editions, digests, wireHistory) {
  const days = new Map();
  function day(date) {
    if (!days.has(date)) days.set(date, { date, records: [], headlines: [] });
    return days.get(date);
  }
  for (const edition of editions) {
    const date = edition.edition.date;
    const entry = day(date);
    entry.title = edition.edition.title;
    entry.records.push({ kind: 'edition', label: 'Edited edition', count: edition.stories.length, href: `edition/${date}.html`, data: `generated/${date}.json` });
    entry.headlines.push(...edition.stories.map(story => story.headline));
  }
  for (const digest of digests) {
    const date = digest.edition.date;
    const entry = day(date);
    entry.title ||= digest.items[0]?.title;
    entry.records.push({ kind: 'digest', label: 'Daily digest', count: digest.items.length, href: `digest/${date}.html`, data: `generated/digest/${date}.json` });
    entry.headlines.push(...digest.items.map(item => item.title));
  }
  for (const snapshot of wireHistory) {
    const entry = day(snapshot.date);
    entry.title ||= snapshot.items[0]?.title;
    entry.records.push({ kind: 'wire', label: 'Wire snapshot', count: snapshot.items.length, href: `wire/${snapshot.date}.html`, data: `generated/wire/${snapshot.date}.json` });
    entry.headlines.push(...snapshot.items.map(item => item.title));
  }
  return [...days.values()].sort((a, b) => cmpDesc(a.date, b.date));
}

export function renderHistory(ctx, days, weeklies = [], technicalBriefs = []) {
  const months = [...new Set(days.map(day => day.date.slice(0, 7)))];
  const count = kind => days.filter(day => day.records.some(record => record.kind === kind)).length;
  const content = `<div class="intel-wrap">
<div class="intel-page-title"><p class="intel-eyebrow">The record</p><h1>The Vission archive</h1><p>Revisit the news, research and releases that shaped each day.</p></div>
<div class="history-stats"><p><strong>${days.length}</strong> saved dates</p><p><strong>${count('digest')}</strong> daily digests</p><p><strong>${count('wire')}</strong> Wire snapshots</p><p><strong>${count('edition')}</strong> edited editions</p></div>
<form class="news-controls" data-history-controls hidden role="search" aria-label="Filter the archive">
<label class="news-controls__search" for="history-query">Find a date or headline<input id="history-query" type="search" placeholder="Search all saved headlines" autocomplete="off"></label>
<label for="history-month">Month<select id="history-month"><option value="">All months</option>${months.map(month => `<option value="${month}">${e(formatShort(month + '-01').replace(/^\d+\s/, ''))}</option>`).join('')}</select></label>
<label for="history-kind">Read<select id="history-kind"><option value="">All records</option><option value="digest">Daily digest</option><option value="wire">Wire snapshots</option><option value="edition">Edited editions</option></select></label>
<button type="reset">Clear filters</button></form>
<p class="news-results" data-history-count role="status" aria-live="polite" hidden></p>
<p class="intel-method-note">Daily digest and Wire records show the last saved refresh for each date. Edited editions retain their published stories. Each record includes its original JSON data.</p>
<div class="history-list">${days.map(day => `<article class="history-day" id="day-${day.date}" data-history-day data-date="${day.date}" data-kinds="${day.records.map(record => record.kind).join(' ')}" data-search="${e(day.headlines.join(' ').toLowerCase())}">
<time datetime="${day.date}">${e(formatShort(day.date))}</time><div><h2>${e(day.title || 'Saved news records')}</h2><div class="history-day__records">${day.records.map(record => `<a href="${record.href}" data-history-record="${record.kind}">${record.label}<span>${record.count} ${record.kind === 'edition' ? 'stories' : 'headlines'}</span></a>`).join('')}</div><details class="history-day__data"><summary>Original data</summary>${day.records.map(record => `<a href="${record.data}">${record.label} JSON</a>`).join('')}</details></div></article>`).join('')}</div>
<p class="intel-empty" data-history-empty hidden>No saved records match these filters. Try another month or clear your search.</p>
${weeklies.length ? `<section class="intel-section"><div class="intel-section-head"><h2>Weekly reviews</h2></div><div class="history-weeklies">${weeklies.map(review => `<a href="weekly/${review.week.date}.html"><span>${e(formatShort(review.week.from))} – ${e(formatShort(review.week.to))}</span><strong>${review.week.stats.storyCount} stories across ${review.week.stats.editionCount} editions</strong></a>`).join('')}</div></section>` : ''}
${technicalBriefs.length ? `<section class="intel-section"><div class="intel-section-head"><h2>Technical brief archive</h2><a href="input/technical-briefings.json">Original briefing data</a></div><div class="history-weeklies">${[...technicalBriefs].sort((a,b) => cmpDesc(a.date,b.date)).map(brief => `<a href="brief/${brief.id}.html"><span>${e(formatShort(brief.date))} · ${e(brief.status)}</span><strong>${e(brief.title)}</strong></a>`).join('')}</div></section>` : ''}
<p class="intel-method-note"><a href="search.html">Search individual stories</a> · <a href="generated/history.json">Browse the archive index as JSON</a></p></div>`;
  return page(ctx, {
    title: 'Archive — THE VISSION',
    description: 'Search saved editions, daily digests and Wire snapshots by headline, month and record type.',
    canonical: 'archive.html',
    intelligence: true,
    bodyClass: 'intelligence',
    ...intelligenceShell(ctx.site, 'archive'),
    content,
  });
}
