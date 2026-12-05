import { parseFeed } from './feed.mjs';

export function parseAnthropicResearch(html) {
  const seen=new Set();
  return [...String(html).matchAll(/<article\b[\s\S]*?<\/article>/g)].flatMap(([card])=>{
    const date=/<time[^>]*>([^<]+)<\/time>/.exec(card)?.[1]?.trim();
    const match=/<a[^>]*href="(\/(?:research|engineering)\/[a-z0-9-]+)"[^>]*>([^<]+)<\/a>/.exec(card);
    if(!match || !date || !/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(date) || seen.has(match[1]))return [];
    seen.add(match[1]);
    const summary=/<p[^>]*metaDescription[^>]*>([\s\S]*?)<\/p>/.exec(card)?.[1] || '';
    return parseFeed(`<rss><item><title>${match[2]}</title><link>https://www.anthropic.com${match[1]}</link><pubDate>${date} 00:00:00 GMT</pubDate><description>${summary}</description></item></rss>`).map(item=>({...item,datePrecision:'day',sourceTopic:'research'}));
  });
}

// AISI publishes dated HTML cards. Dates come from each card, never the page's
// modification time or the collection clock. Reuse the feed parser's text decoding.
export function parseAisiNews(html) {
  const cards = String(html).split(/<div\b[^>]*class="[^"]*\bwork-card-wrapper\b[^"]*"[^>]*>/);
  const seen = new Set();
  return cards.flatMap(card => {
    const path = /href="(\/blog\/[a-z0-9-]+)"/.exec(card)?.[1];
    const title = /<h3\b[^>]*>([\s\S]*?)<\/h3>/.exec(card)?.[1];
    const date = /<p\b[^>]*fs-list-field="date"[^>]*>([^<]+)<\/p>/.exec(card)?.[1];
    const summary = /<p\b[^>]*fs-list-field="description"[^>]*>([\s\S]*?)<\/p>/.exec(card)?.[1] || '';
    if (!path || !title || !date || seen.has(path)) return [];
    if (!/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(date.trim())) return [];
    seen.add(path);
    return parseFeed(`<rss><item><title>${title}</title><link>https://www.aisi.gov.uk${path}</link><pubDate>${date.trim()} 00:00:00 GMT</pubDate><description>${summary}</description></item></rss>`)
      .filter(item => item.publishedAt)
      .map(item => ({ ...item, datePrecision: 'day' }));
  });
}

// Community discovery can surface an older paper today. Keep the paper's actual
// publication date so discovery popularity cannot make old research appear new.
export function parseDailyPapers(body) {
  const rows = JSON.parse(body);
  if (!Array.isArray(rows)) throw new Error('Daily papers response must be an array');
  return rows.flatMap(row => {
    const paper = row?.paper;
    if (!paper || !/^\d{4}\.\d{4,5}(?:v\d+)?$/.test(paper.id || '') || !paper.title) return [];
    const time = Date.parse(paper.publishedAt || '');
    if (!Number.isFinite(time)) return [];
    const repository = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(paper.githubRepo || '') ? paper.githubRepo : null;
    return [{
      title: paper.title,
      url: `https://arxiv.org/abs/${paper.id}`,
      publishedAt: new Date(time).toISOString(),
      summary: String(paper.summary || '').slice(0, 320) || null,
      sourceKind: 'paper',
      ...(Array.isArray(paper.authors) ? { authors: paper.authors.map(author => author.name).filter(name => typeof name === 'string' && name.trim()).slice(0, 12) } : {}),
      ...(repository ? { repository } : {}),
      ...(Number.isInteger(paper.upvotes) && paper.upvotes >= 0 ? { communityVotes: paper.upvotes } : {}),
    }];
  });
}
