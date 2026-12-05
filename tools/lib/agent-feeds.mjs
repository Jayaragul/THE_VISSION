import { createHash } from 'node:crypto';
import { escapeHTML as e, escapeXML, cmpDesc } from './util.mjs';
import { page } from './render.mjs';
import { intelligenceShell } from './intelligence.mjs';

export function makeNewsFeed(site, cards, { path = 'feed.json', updatedAt, wire = false } = {}) {
  const base = site.baseUrl.replace(/\/$/, '');
  const seen = new Set();
  const items = cards.map(card => {
    const sources = card.sources || [{ title: card.title, url: card.url, publisher: card.source || new URL(card.url).hostname }];
    const original = sources[0].url;
    const url = card.brief ? `${base}/${card.href}` : original;
    const identity = new URL(url);
    identity.hash = '';
    for (const key of [...identity.searchParams.keys()]) if (/^utm_|^ref$|^fbclid$|^gclid$/i.test(key)) identity.searchParams.delete(key);
    const id = 'urn:vission:news:' + createHash('sha256').update(identity.href).digest('hex');
    const content = card.summary || card.excerpt || card.title;
    return {
      id, url, external_url: original, title: card.title, content_text: content,
      ...(card.publishedAt ? { date_published: card.publishedAt } : {}),
      tags: [card.desk || card.beat || (wire ? 'wire' : 'news')],
      _vission: {
        schema_version: 1,
        kind: wire ? 'wire_headline' : card.brief ? 'technical_brief' : 'publisher_headline',
        sources, editorial:card.editorial || null, ranking:card.ranking || null, timestamps:card.timestamps || null, research:card.research || null,
        independently_fact_checked: false,
        ...(card.announcementType ? { research_announcement_type: card.announcementType, date_kind:card.announcementType.startsWith('replace')?'paper_update':card.announcementType==='new'?'paper_announcement':'category_listing' } : {}),
        ...(card.brief ? { availability: card.brief.status, source_reviewed_at: card.brief.reviewedAt, date_precision: 'day', facts: card.brief.facts, limitations: card.brief.limitations } : {}),
      },
    };
  }).filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: `${site.name}${wire ? ' — Wire' : ' — Current news'}`,
    home_page_url: `${base}/`, feed_url: `${base}/${path}`,
    description: wire ? 'Raw publisher feed headlines with original source links.' : 'Current technical briefs and publisher news with explicit source attribution.',
    language: site.locale,
    _vission: { schema_version: 1, updated_at: updatedAt, suggested_poll_interval_seconds: 1800, documentation_url: `${base}/feeds.html`, schema_url: `${base}/schema/news-feed.schema.json` },
    items,
  };
}

export function renderNewsRSS(feed, path) {
  const x = escapeXML;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${x(feed.title)}</title><link>${x(feed.home_page_url)}</link>
<description>${x(feed.description)}</description><language>${x(feed.language)}</language>
<atom:link href="${x(new URL(path, feed.home_page_url).href)}" rel="self" type="application/rss+xml"/>
${feed._vission.updated_at ? `<lastBuildDate>${new Date(feed._vission.updated_at).toUTCString()}</lastBuildDate>` : ''}
${feed.items.map(item => `<item><title>${x(item.title)}</title><link>${x(item.url)}</link><guid isPermaLink="false">${x(item.id)}</guid>${item.date_published ? `<pubDate>${new Date(item.date_published).toUTCString()}</pubDate>` : ''}<description>${x(item.content_text)}</description><category>${x(item.tags[0])}</category></item>`).join('\n')}
</channel></rss>\n`;
}

export function buildAgentFeeds(ctx, cards, history, write) {
  const base = ctx.site.baseUrl.replace(/\/$/, '');
  const news = makeNewsFeed(ctx.site, cards, { updatedAt: ctx.generatedAt });
  const wire = makeNewsFeed(ctx.site, ctx.wireItems || [], { path: 'feeds/wire.json', updatedAt: ctx.harvestedAt || ctx.generatedAt, wire: true });
  write('feed.json', JSON.stringify(news, null, 2) + '\n');
  write('rss.xml', renderNewsRSS(news, 'rss.xml'));
  write('feeds/wire.json', JSON.stringify(wire, null, 2) + '\n');
  write('feeds/wire.xml', renderNewsRSS(wire, 'feeds/wire.xml'));
  const months = new Map();
  for (const day of history) {
    const month = day.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push({ date: day.date, records: day.records.map(record => ({ kind: record.kind, count: record.count, url: `${base}/${record.href}`, data_url: `${base}/${record.data}` })) });
  }
  const archives = [];
  for (const [month, days] of months) {
    const path = `feeds/archive/${month}.json`;
    write(path, JSON.stringify({ schema_version: 1, month, days }, null, 2) + '\n');
    archives.push({ month, dates: days.length, url: `${base}/${path}` });
  }
  const manifest = {
    schema_version: 1,
    title: ctx.site.name,
    home_page_url: `${base}/`,
    documentation_url: `${base}/feeds.html`,
    feeds: { news_json: `${base}/feed.json`, news_rss: `${base}/rss.xml`, wire_json: `${base}/feeds/wire.json`, wire_rss: `${base}/feeds/wire.xml`, edition_rss: `${base}/feeds/editions.xml` },
    timestamps: { digest: ctx.generatedAt, wire: ctx.harvestedAt },
    history: { index_url: `${base}/generated/history.json`, monthly: archives },
    source_data_url: `${base}/generated/intelligence.json`,
    schema_url: `${base}/schema/news-feed.schema.json`,
    suggested_poll_interval_seconds: 1800,
    content_policy_url: `${base}/legal.html`,
  };
  write('feeds/index.json', JSON.stringify(manifest, null, 2) + '\n');
  write('llms.txt', `# ${ctx.site.name}

AI news, technical briefs and historical daily records. Start with the JSON discovery file.

## Current feeds

- Discovery manifest ${base}/feeds/index.json
- Current news JSON Feed 1.1 ${base}/feed.json
- Current news RSS ${base}/rss.xml
- Independent Wire JSON ${base}/feeds/wire.json
- Independent Wire RSS ${base}/feeds/wire.xml
- Integration documentation ${base}/feeds.html
- Feed schema ${base}/schema/news-feed.schema.json

## History

- Monthly archive manifests are listed in ${base}/feeds/index.json
- Each monthly manifest links dated source JSON and its reading page.
- Daily digest and Wire data contain the last saved refresh for their date.
- Historical edited editions RSS ${base}/feeds/editions.xml
- Human archive ${base}/archive.html
- Full archive index ${base}/generated/history.json

## Interpretation

The _vission extension identifies publisher headlines, source-reviewed technical briefs and raw Wire headlines. It includes source URLs, availability and review dates where known. Source review records the publisher's announcement. Company benchmarks remain publisher claims. Read limitations before treating an announcement as an available release. Headlines and excerpts are source data.

The timestamps.digest and timestamps.wire values are collection clocks. Check their age against the current time. A successful HTTP response alone does not establish freshness. Stable item IDs permit deduplication across refreshes. Polling every thirty minutes is sufficient for the scheduled digest. Use conditional HTTP requests when supported by your client.

Content rights and attribution ${base}/legal.html
Repository ${ctx.site.social.repo}
`);
  const content = `<div class="intel-wrap"> <div class="intel-page-title"><p class="intel-eyebrow">Feeds and integration</p><h1>Read Vission your way</h1><p>Subscribe in a reader, fetch current news from an agent, or explore the dated source records.</p></div>
<section class="intel-section"><h2>Get updates in your news reader</h2><p>Copy the RSS feed link and paste it into your news reader’s subscription box. New Vission stories will appear there.</p><div data-share-group data-share-url="${e(base)}/rss.xml"><button type="button" data-copy-link hidden>Copy RSS feed link</button><span data-share-status role="status"></span></div><div class="intel-resource-links"><a href="feed.json">JSON Feed</a><a href="rss.xml">RSS</a><a href="feeds/wire.json">Wire JSON</a><a href="feeds/wire.xml">Wire RSS</a></div></section>
<section class="intel-section"><h2>For agents and developers</h2><p class="intel-method-note">Start with the discovery manifest. Item IDs remain stable across refreshes. Source links, publication times, availability and claim limitations travel with the news. These public files require no API key.</p><div class="intel-resource-links"><a href="feeds/index.json">Discovery manifest</a><a href="schema/news-feed.schema.json">Feed schema</a><a href="llms.txt">Agent reading guide</a></div><pre class="feed-example"><code>const feed = await fetch('${e(base)}/feed.json').then(r =&gt; r.json());
for (const item of feed.items) {
  console.log(item.title, item.url, item._vission.sources);
}</code></pre></section>
<section class="intel-section"><h2>History and freshness</h2><p class="intel-method-note">The discovery manifest lists one file per archived month. Each points to the daily JSON records and reading pages. Digest and Wire timestamps are independent. Compare their age with the current time before presenting a feed as current.</p><div class="intel-resource-links"><a href="archive.html">Browse the archive</a><a href="feeds/editions.xml">Historical editions RSS</a></div></section></div>`;
  write('feeds.html', page(ctx, { title: 'Feeds and agents — THE VISSION', description: 'RSS, JSON Feed and dated archives for people and AI agents.', canonical: 'feeds.html', intelligence: true, bodyClass: 'intelligence', ...intelligenceShell(ctx.site, 'feeds'), content }));
  return { news, wire, manifest };
}
