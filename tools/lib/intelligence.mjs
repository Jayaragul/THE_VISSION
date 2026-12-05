import { starGrowth } from './repository-history.mjs';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { contextualTopic } from './editorial.mjs';
import { publicationStatus } from './event-signals.mjs';
import { modelCatalogue, catalogueHTML, hardwareHTML, healthHTML } from './reference-pages.mjs';
import { escapeHTML as e, formatShort, hostOf, cmp, cmpDesc } from './util.mjs';
import { page } from './render.mjs';
import { wireBlock } from './wire.mjs';
import { scoreCluster } from './rank.mjs';
import { liveCount } from './presence.mjs';
import { selectIntelligenceFrontPage } from './frontpage.mjs';
import { candidateIdentity } from './harvest-safety.mjs';
import { isFundingHeadline } from './news-quality.mjs';
import { collectionData, briefData, shareControls } from './discovery.mjs';

export const DESKS = [
  { id: 'models', label: 'Models', title: 'Model Radar', description: 'New models, specifications, availability and the resources to build with them.' },
  { id: 'research', label: 'Research', title: 'Research Lab', description: 'Papers, evaluations and research workflows with methods and limitations in view.' },
  { id: 'agents', label: 'Agents', title: 'Agent Intelligence', description: 'Harnesses, orchestration, tool use and the engineering of reliable agents.' },
  { id: 'devtools', label: 'Dev Tools', title: 'Developer Changelog', description: 'SDKs, APIs, inference engines and changes that affect your stack.' },
  { id:'inference',label:'Inference',title:'Inference engineering',description:'Serving engines, optimization and deployment.' },
  { id:'robotics',label:'Robotics',title:'Robotics',description:'Robot learning and embodied AI developments.' },
  { id:'science',label:'Scientific AI',title:'Scientific AI',description:'AI methods for science and experimental work.' },
  { id:'security',label:'Security',title:'AI Security',description:'Security research, advisories and engineering fixes.' },
  { id: 'compute', label: 'Compute', title: 'Compute', description: 'The hardware and serving systems behind AI performance and cost.' },
];
const STATUSES = new Set(['Announced', 'Preview', 'Limited preview', 'Gated preview', 'Generally available', 'Weights released', 'Independently evaluated', 'Private preview', 'Public preview', 'API available', 'Research only']);
const optionalJSON = path => { const url=new URL('../../'+path,import.meta.url); return existsSync(url)?JSON.parse(readFileSync(url)):null; };
const canonical = url => candidateIdentity(url) || String(url);
const briefURL = brief => `brief/${brief.id}.html`;

export function validateBriefings(doc) {
  if (doc.version !== 1 || !Array.isArray(doc.briefs)) throw new Error('Unsupported technical briefing format');
  const ids = new Set();
  for (const brief of doc.briefs) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(brief.id) || ids.has(brief.id)) throw new Error('Invalid or duplicate briefing ID');
    ids.add(brief.id);
    if (!DESKS.some(desk => desk.id === brief.desk) || !STATUSES.has(brief.status)) throw new Error(`Invalid briefing desk or status: ${brief.id}`);
    for (const field of ['title', 'publisher', 'summary', 'why', 'limitations']) {
      if (!brief[field]?.trim()) throw new Error(`Missing ${field}: ${brief.id}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(brief.date) || !Number.isFinite(Date.parse(brief.date)) || !Number.isFinite(Date.parse(brief.reviewedAt))) throw new Error(`Invalid briefing date: ${brief.id}`);
    if (Date.parse(brief.reviewedAt) < Date.parse(brief.date)) throw new Error(`Review predates publication: ${brief.id}`);
    const urls = [brief.url, ...(brief.links || []).map(link => link[1])];
    if (urls.some(url => !/^https:\/\//.test(url))) throw new Error(`Briefing links must use HTTPS: ${brief.id}`);
    for (const fact of brief.facts || []) {
      if (!fact.label || !fact.value || !urls.includes(fact.source)) throw new Error(`Unsourced technical fact: ${brief.id}`);
    }
  }
  return doc.briefs;
}

export function deskFor(item) {
  if(item.editorial?.topic)return item.editorial.topic==='infrastructure'?'compute':item.editorial.topic;
  const context=contextualTopic(item);
  if(context)return context.topic;
  if (item.sourceKind === 'paper' || item.sources?.some(source => /(^|\.)arxiv\.org$/.test(hostOf(source.url)))) return 'research';
  const title = item.title || '';
  if (item.sources?.some(source => /github\.com\/[^/]+\/[^/]+\/releases\/tag\//.test(source.url))) return 'devtools';
  if (item.beat === 'business' || isFundingHeadline(title)) return 'business';
  if (/\b(agent|agents|agentic|harness|MCP|orchestration)\b/i.test(title) && !/\b(model|models|weights|parameters)\b/i.test(title)) return 'agents';
  if (item.beat === 'infrastructure' || /\b(GPU|Trainium|Vera Rubin|EC2|accelerator|data cent(?:er|re))\b/i.test(title)) return 'compute';
  return item.beat;
}

function matchesBrief(item, brief) {
  const titles = [item.title, ...(item.sources || []).map(source => source.title)].join(' ').toLowerCase();
  return item.sources?.some(source => canonical(source.url) === canonical(brief.url)) ||
    brief.match.some(term => new RegExp('(^|[^\\p{L}\\p{N}])'+term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\p{L}\\p{N}])','iu').test(titles));
}

// Technical briefs are a separately reviewed input. Feed titles and the archived
// editions keep their original data. Matching only joins their source lists here.
export function collectIntelligence(digest, doc, lookbackHours = 72) {
  const now = Date.parse(digest.edition.generatedAt);
  const briefs = validateBriefings(doc);
  const used = new Set();
  const cards = [];
  for (const brief of briefs) {
    const published = Date.parse(brief.date);
    if (published > now || now - published > lookbackHours * 3600000 || Date.parse(brief.reviewedAt) > now) continue;
    const related = digest.items.filter(item => matchesBrief(item, brief));
    related.forEach(item => used.add(item.id));
    const primary = { title: brief.title, publisher: brief.publisher, url: brief.url, tier: 1 };
    const sources = [...new Map([primary, ...related.flatMap(item => item.sources)].map(source => [canonical(source.url), source])).values()];
    const publishedAt = `${brief.date}T00:00:00Z`;
    const score = scoreCluster({ items: [{ ...primary, title: brief.title, publishedAt, publisher: brief.publisher, citable: true }], beat: brief.desk }, { now, maxAgeHours: lookbackHours, seenUrls: new Set() }).score;
    cards.push({ id: brief.id, title: brief.title, summary: brief.summary, desk: brief.desk, publishedAt, score: Math.max(score, ...related.map(item => item.score)), sources, brief, href: briefURL(brief) });
  }
  for (const item of digest.items) {
    if (used.has(item.id)) continue;
    cards.push({ ...item, title: item.project ? `${item.project} ${item.title}` : item.title, desk: deskFor(item), summary: item.excerpt || '', href: item.sources[0].url });
  }
  return cards.sort((a,b) => b.score - a.score || cmpDesc(a.publishedAt, b.publishedAt) || cmp(a.id, b.id));
}

function status(card) {
  if (card.brief) return card.brief.status;
  if (card.sourceKind) return publicationStatus(card);
  if (card.announcementType?.startsWith('replace')) return 'Updated preprint';
  if (card.announcementType === 'cross') return 'Research listing';
  if (card.sources.some(source => /github\.com\/[^/]+\/[^/]+\/releases\/tag\//.test(source.url))) return 'Release published';
  if (card.sources[0]?.url.includes('arxiv.org/')) return 'Preprint';
  return card.sources[0]?.tier === 1 ? 'Official source' : card.sources[0]?.tier===2?'Publisher report':card.sources[0]?.url.includes('huggingface.co/blog/')?'Hosted author post':'Unvetted source';
}

function facts(brief, limit = 4) {
  if (!brief?.facts?.length) return '';
  return `<dl class="intel-facts">${brief.facts.slice(0,limit).map(fact => `<div><dt>${e(fact.label)}</dt><dd><a href="${e(fact.source)}">${e(fact.value)}</a></dd></div>`).join('')}</dl>`;
}

function sourceLinks(card) {
  return `<details class="intel-sources"><summary>${card.sources.length === 1 ? e(card.sources[0].publisher) : `${card.sources.length} source links`}</summary><ul>${card.sources.map(source => `<li><a href="${e(source.url)}" rel="noopener">${e(source.publisher)}</a></li>`).join('')}</ul></details>`;
}

function cardHTML(card, { compact = false, depth = 0 } = {}) {
  const href = card.brief ? '../'.repeat(depth) + card.href : card.href;
  const desk = DESKS.find(desk => desk.id === card.desk)?.label || card.desk;
  return `<article class="intel-card${compact ? ' intel-card--compact' : ''}">
<div class="intel-card__meta"><span>${e(desk)}</span><time datetime="${e(card.publishedAt)}">${e(formatShort(card.publishedAt))}</time></div>
<h3><a href="${e(href)}">${e(card.title)}</a></h3>
${!compact && card.summary ? `<p class="intel-card__summary">${e(card.summary)}</p>` : ''}
${!compact && card.research ? `<details><summary>Research metadata</summary><p>${e(card.research.status)} · Original publication ${e(card.research.originalPublishedAt || 'Unavailable')} · Latest revision ${e(card.research.latestRevisionAt || 'Unavailable')}</p><p>${e(card.research.abstract || 'Abstract unavailable')}</p><dl class="intel-facts">${['institution','problem','method','datasets','results','limitations'].map(field=>`<div><dt>${e(field)}</dt><dd>${e(card.research[field] || 'Unavailable')}</dd></div>`).join('')}</dl></details>` : ''}
${!compact && card.authors?.length ? `<p class="intel-card__authors">${e(card.authors.slice(0, 3).join(', '))}${card.authors.length > 3 ? ' and collaborators' : ''}</p>` : ''}
${!compact && card.repository ? `<p class="intel-card__code"><a href="${e(card.repository)}">Implementation on GitHub</a></p>` : ''}
${!compact ? facts(card.brief, 3) : ''}
${!compact && card.brief?.why ? `<p><strong>Why it matters</strong> ${e(card.brief.why)}</p>` : ''}
${!compact && card.ranking ? `<details><summary>Why this story was selected</summary><p>${e(card.editorial?.eventType || 'report')} · ${e(card.editorial?.reason || 'Ranked source event')}. ${e((card.editorial?.evidence || []).map(value=>value.signal+' — '+value.evidence).join('; '))}</p><p>Score ${e(card.score)}. Technical relevance ${e(card.ranking.signals.developerRelevance)}, freshness ${e(Number(card.ranking.signals.recency).toFixed(2))}, source quality ${e(Number(card.ranking.signals.sourceQuality).toFixed(2))}.</p><p>${e(Object.keys(card.ranking.signals.penalties || {}).join(', ') || 'No routine-update penalty')}. Grouped using ${e(card.ranking.grouping?.method || 'source identity')}.</p></details>` : ''}
<div class="intel-card__foot"><span class="intel-status">${e(status(card))}</span>${sourceLinks(card)}</div>
</article>`;
}

export function intelligenceShell(site, active, depth = 0) {
  const rel = href => '../'.repeat(depth) + href;
  return {
    header: `<header class="intel-header"><div class="intel-wrap"><div class="intel-header__top"><a class="intel-community" href="${e(site.social.repo)}">CBE DEVS <span>/ INTELLIGENCE</span></a><div class="intel-header__actions">${liveCount(site)}<a href="${rel('feeds.html')}" data-feed-follow="guide">Get updates</a><a href="${rel('search.html')}">Search archive</a><button type="button" data-theme-toggle aria-label="Switch color theme">Light</button></div></div><div class="intel-brand"><a href="${rel('index.html')}">THE VISSION<span>.</span></a><p>Understand AI.<br>Build what comes next.</p></div><nav class="intel-nav" aria-label="Primary"><a href="${rel('index.html')}"${active === 'today' ? ' aria-current="page"' : ''}>Today</a>${DESKS.map(desk => `<a href="${rel(desk.id + '.html')}"${active === desk.id ? ' aria-current="page"' : ''}>${e(desk.label)}</a>`).join('')}<a href="${rel('github.html')}"${active === 'github' ? ' aria-current="page"' : ''}>GitHub Radar</a><a href="${rel('news.html')}"${active === 'news' ? ' aria-current="page"' : ''}>All news</a><a href="${active === 'today' ? '#wire' : rel('index.html') + '#wire'}">Wire</a><a href="${rel('archive.html')}"${active === 'archive' ? ' aria-current="page"' : ''}>Archive</a></nav></div></header>`,
    footer: `<footer class="intel-footer"><div class="intel-wrap"><div class="intel-footer__top"><a class="intel-footer__brand" href="${rel('index.html')}">THE VISSION.</a><p>AI research, engineering and open-source intelligence.<br>An open project by CBE Devs.</p></div><nav aria-label="Publication"><a href="${rel('archive.html')}">Archive</a><a href="${rel('digest.html')}">Full digest</a><a href="${rel('methodology.html')}">How we select stories</a><a href="${rel('hackathons.html')}">Opportunities</a><a href="${rel('health.html')}">Source health</a><a href="${rel('hardware.html')}">Can I run it?</a><a href="${rel('feeds.html')}">Feeds &amp; agents</a><a href="${rel('generated/intelligence.json')}">Open data</a><a href="${rel('privacy.html')}">Privacy</a><a href="${e(site.social.repo)}">Source code</a></nav><p class="intel-footer__legal">© ${e(site.copyrightHolder)} · Source-reviewed briefs and attributed publisher reports · <a href="${rel('legal.html')}">Rights and licensing</a></p></div></footer>`,
  };
}

function renderPage(ctx, active, title, description, content, depth = 0, canonicalPath = '', metadata = {}) {
  return page(ctx, { title: `${title} — THE VISSION`, description, depth, canonical: canonicalPath, intelligence: true, bodyClass: 'intelligence', ...intelligenceShell(ctx.site, active, depth), content, ...metadata });
}

function sectionTitle(title, href, label = 'View all') {
  return `<div class="intel-section-head"><h2>${e(title)}</h2>${href ? `<a href="${href}">${e(label)}</a>` : ''}</div>`;
}

function controls(cards) {
  const desks = [...DESKS, { id:'business',label:'Business' }, { id:'policy',label:'Policy' }, {id:'society',label:'Society'}, {id:'india',label:'India'}];
  return `<form class="news-controls intel-controls" data-news-controls hidden role="search" aria-label="Filter current news"><label class="news-controls__search" for="news-query">Find a story<input id="news-query" type="search" placeholder="Search a model, tool or publisher" autocomplete="off"></label><label for="news-topic">Topic<select id="news-topic"><option value="">All topics</option>${desks.filter(desk=>cards.some(card=>card.desk===desk.id)).map(desk=>`<option value="${desk.id}">${e(desk.label)}</option>`).join('')}</select></label><label for="news-sort">Sort by<select id="news-sort"><option value="rank">Developer relevance</option><option value="latest">Newest first</option></select></label><button type="reset">Clear filters</button></form><p class="news-results" data-news-count role="status" hidden></p>`;
}

function feedHTML(cards) {
  return `${controls(cards)}<div class="intel-feed" data-news-list>${cards.map((card,index)=>`<div data-news-item data-beat="${e(card.desk)}" data-rank="${index}" data-published="${e(card.publishedAt)}">${cardHTML(card)}</div>`).join('')}</div><p class="intel-empty" data-news-empty hidden>No stories match your filters. Try a different query or clear your search.</p>`;
}

function titleBlock(ctx, eyebrow, title, description) {
  return `<div class="intel-page-title"><p class="intel-eyebrow">${e(eyebrow)} · ${e(formatShort(ctx.latestDate))}</p><h1>${e(title)}</h1><p>${e(description)}</p></div>`;
}

function modelTable(cards) {
  const models = cards.filter(card=>card.brief?.desk==='models');
  if (!models.length) return '';
  return `<div class="intel-table-wrap"><table class="intel-table"><caption>Source-reviewed model specifications</caption><thead><tr><th scope="col">Model</th><th scope="col">Availability</th><th scope="col">Parameters</th><th scope="col">License</th><th scope="col">Technical resources</th></tr></thead><tbody>${models.map(card=>`<tr><th scope="row"><a href="${e(card.href)}">${e(card.brief.model || card.title)}</a></th><td>${e(card.brief.status)}</td><td>${e(card.brief.parametersBillions ? `${card.brief.parametersBillions}B` : 'Not disclosed')}</td><td>${e(card.brief.license || 'Not disclosed')}</td><td><a href="${e(card.brief.url)}">Official documentation</a></td></tr>`).join('')}</tbody></table></div>`;
}

export function buildIntelligence(ctx, digest, doc, write, lookbackHours = 72) {
  const cards = collectIntelligence(digest, doc, lookbackHours);
  // One event per homepage slot. Every remaining event is available on its desk.
  const {lead,heroOthers,developer,research,pulse} = selectIntelligenceFrontPage(cards,Date.parse(digest.edition.generatedAt),lookbackHours);
  const leadLink = lead?.href;
  const hero = lead ? `<section class="intel-hero" aria-labelledby="lead-title"><article class="intel-lead${lead.brief?.id==='amazon-ergo'?'':' intel-lead--text'}"><div class="intel-lead__copy"><p class="intel-eyebrow">The big story / ${e(DESKS.find(desk=>desk.id===lead.desk)?.label || lead.desk)}</p><h1 id="lead-title"><a href="${e(leadLink)}">${e(lead.title)}</a></h1><p class="intel-lead__summary">${e(lead.summary)}</p><div class="intel-lead__actions"><a class="intel-button" href="${e(leadLink)}">${lead.brief ? 'Read the technical brief' : 'Read the original report'}</a><span class="intel-status">${e(status(lead))}</span></div></div>${lead.brief?.id === 'amazon-ergo' ? `<a class="intel-model-visual" href="${e(leadLink)}" aria-label="Explore ${e(lead.brief.architecture)} specifications"><span class="intel-model-visual__name">ERGO<span>AMAZON / FMR</span></span><div class="intel-model-visual__flow"><span>1.1T<small>total parameters</small></span><span class="intel-model-visual__line" aria-hidden="true"></span><span>55B<small>active per token</small></span></div><p>Mixture of experts <span>1M context</span></p></a>` : ''}<div class="intel-lead__facts">${facts(lead.brief,3)}<p>${e(lead.sources[0].publisher)} · ${e(formatShort(lead.publishedAt))} · <a href="${e(lead.sources[0].url)}">Primary source</a></p></div></article><aside class="intel-also"><h2>Developers should know</h2>${heroOthers.map(card=>cardHTML(card)).join('')}</aside></section>` : '<p class="intel-empty">The next briefing is being collected. Browse the archive while it updates.</p>';
  const wire = wireBlock(ctx.wireItems || [], {
    sourceBook: ctx.sourceBook,
    harvestedAt: ctx.harvestedAt,
    showEmpty: true,
  });
  const homepageSeen = new Set([lead,...heroOthers].filter(Boolean).map(card=>card.id));
  function section(title,href,items) {
    const unique = items.filter(card=>!homepageSeen.has(card.id));
    for (const card of unique) homepageSeen.add(card.id);
    if (!unique.length) return '';
    return '<section class="intel-section">'+sectionTitle(title,href)+'<div class="intel-developer-grid">'+unique.map(card=>cardHTML(card)).join('')+'</div></section>';
  }
  const githubCards=cards.filter(card=>card.sourceKind==='release');
  const groupedReleases=[...new Map(githubCards.map(card=>[card.project || card.sources[0].publisher,githubCards.find(other=>(other.project || other.sources[0].publisher)===(card.project || card.sources[0].publisher))])).values()];
  const home = `<div class="intel-wrap"><div class="intel-dateline"><p class="intel-eyebrow">Five-minute briefing <span>/ ${e(formatShort(digest.edition.date))}</span></p><p>Updated <time datetime="${e(digest.edition.generatedAt)}" data-relative>${e(formatShort(digest.edition.generatedAt))}</time><span data-intel-stale hidden> · Collection is delayed</span></p></div>${hero}${section('Latest model developments','models.html',cards.filter(card=>card.desk==='models').slice(0,3))}${section('Research in focus','research.html',research?[research]:[])}${section('Agent and developer tooling','devtools.html',developer)}${section('GitHub Radar','github.html',groupedReleases.slice(0,3))}${section('Compute and infrastructure','compute.html',cards.filter(card=>card.desk==='compute'||card.desk==='inference').slice(0,3))}<p class="intel-method-note">Ranked for builders. <a href="methodology.html#developer-ranking">Selection method</a> · <a href="health.html">Source health</a> · <a href="hardware.html">Can I run it?</a></p>${wire}${shareControls(ctx.site,{title:'AI news for engineers — THE VISSION'})}</div>`;
  const homeTitle='AI News for Engineers';
  const homeDescription='AI model releases, agent tools, research and compute news for engineers. Source-linked updates, technical briefs and searchable archives.';
  const visible=[lead,...heroOthers,...developer,research,...pulse].filter(Boolean);
  write('index.html',renderPage(ctx,'today',homeTitle,homeDescription,home,0,'',{jsonLd:collectionData(ctx.site,'',homeTitle,homeDescription,visible)}));
  for (const desk of DESKS) {
    const filtered = cards.filter(card=>card.desk===desk.id);
    const content = `<div class="intel-wrap">${titleBlock(ctx,'Intelligence / '+desk.label,desk.title,desk.description)}${desk.id==='models' ? catalogueHTML(modelCatalogue(doc.briefs)) : ''}${filtered.length ? feedHTML(filtered) : '<p class="intel-empty">No fresh stories in this desk. <a href="news.html">Explore all current news</a> or <a href="archive.html">browse the archive</a>.</p>'}</div>`;
    write(`${desk.id}.html`,renderPage(ctx,desk.id,({models:'AI Model Releases and Specifications',research:'AI Research Papers and Evaluations',agents:'AI Agent News and Engineering',devtools:'AI Developer Tools and SDK Releases',compute:'AI Compute and Inference News'})[desk.id] || desk.title,desk.description,content,0,`${desk.id}.html`,{jsonLd:collectionData(ctx.site,`${desk.id}.html`,desk.title,desk.description,filtered)}));
  }
  const repositoryData=optionalJSON('generated/repositories.json');
  const observationDir=new URL('../../generated/repository-observations/',import.meta.url);
  const observations=existsSync(observationDir)?readdirSync(observationDir).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)).sort().slice(-2).map(file=>optionalJSON('generated/repository-observations/'+file)):[];
  const growthLabel=repo=>{const growth=starGrowth(repo.repository,observations);return growth?(growth.delta>=0?'+':'')+growth.delta+' since '+growth.from.slice(0,10):'Growth unavailable';};
  const repositoryTable=repositoryData ? '<div class="intel-table-wrap"><table class="intel-table"><thead><tr><th>Repository</th><th>Language / license</th><th>Stars observed</th><th>Latest selected release</th></tr></thead><tbody>'+repositoryData.repositories.map(repo=>{const release=groupedReleases.find(card=>card.project===repo.name);return '<tr><th><a href="'+e(repo.officialUrl || 'https://github.com/'+repo.repository)+'">'+e(repo.name)+'</a><p>'+e(repo.description || 'Description unavailable')+'</p></th><td>'+e(repo.language || 'Unknown')+' / '+e(repo.license || 'Unknown')+'</td><td>'+e(repo.stars ?? 'Unknown')+' · '+e(growthLabel(repo))+'<small> '+e(repo.checkedAt || 'Not observed')+'</small></td><td>'+(release?'<a href="'+e(release.href)+'">'+e(release.title)+'</a>':'No release in current briefing window')+'</td></tr>';}).join('')+'</tbody></table></div>' : '';
  const github = cards.filter(card=>card.sources.some(source=>/github\.com\/[^/]+\/[^/]+\/releases\/tag\//.test(source.url)));
  write('github.html',renderPage(ctx,'github','GitHub Radar','Recent releases from the AI projects tracked by Vission.',`<div class="intel-wrap">${titleBlock(ctx,'Developer releases','GitHub Radar','Recent releases from tracked AI projects, linked directly to their release notes.')}<p class="intel-method-note">Ordered by developer relevance and freshness. Consecutive releases are grouped by project. Routine prereleases rank below substantial engineering changes.</p>${repositoryTable}${github.length ? feedHTML(groupedReleases) : '<p class="intel-empty">No recent releases were collected in this window. <a href="devtools.html">Browse developer news</a>.</p>'}</div>`,0,'github.html'));
  write('news.html',renderPage(ctx,'news','All current news','Search current AI news by topic and publisher.',`<div class="intel-wrap">${titleBlock(ctx,'The news desk','All current news',`Source-linked reporting from the last ${lookbackHours} hours.`)}${feedHTML(cards)}</div>`,0,'news.html'));
  for (const brief of validateBriefings(doc)) {
    const card = cards.find(card=>card.brief?.id===brief.id);
    const relatedSources = card?.sources || [{publisher:brief.publisher,url:brief.url}];
    const content = `<article class="intel-wrap intel-article"><a class="intel-back" href="../${brief.desk}.html">${e(DESKS.find(desk=>desk.id===brief.desk).title)}</a><header><div class="intel-card__meta"><span>${e(brief.status)}</span><time datetime="${brief.date}">${e(formatShort(brief.date))}</time></div><h1>${e(brief.title)}</h1><p class="intel-article__summary">${e(brief.summary)}</p><p class="intel-reviewed">Technical brief by THE VISSION · Source reviewed ${e(formatShort(brief.reviewedAt))} · ${e(brief.publisher)}</p></header>${facts(brief)}<div class="intel-article__body"><section><h2>Why it matters</h2><p>${e(brief.why)}</p></section>${brief.local ? `<section><h2>Can I run it locally?</h2><p>${e(brief.local)}</p></section>` : ''}<section><h2>What to check</h2><p>${e(brief.limitations)}</p></section><section><h2>Build and explore</h2><div class="intel-resource-links">${brief.links.map(([label,url])=>`<a href="${e(url)}">${e(label)}</a>`).join('')}</div></section><section><h2>Sources</h2><ul class="intel-reference-list">${relatedSources.map(source=>`<li><a href="${e(source.url)}">${e(source.publisher)}</a><span>${e(hostOf(source.url))}</span></li>`).join('')}</ul></section></div></article>`;
    write(briefURL(brief),renderPage(ctx,brief.desk,brief.title,brief.summary,content+shareControls(ctx.site,{path:briefURL(brief),title:brief.title,depth:1}),1,briefURL(brief),{ogType:'article',jsonLd:briefData(ctx.site,brief)}));
  }
  const catalogue=modelCatalogue(doc.briefs);
  write('generated/models.json',JSON.stringify({version:1,models:catalogue},null,2)+'\n');
  write('hardware.html',renderPage(ctx,'models','Can I run it?','Estimate model weights, KV cache and runtime memory.',hardwareHTML(),0,'hardware.html'));
  const registry=optionalJSON('input/collection.json');
  if(registry)write('health.html',renderPage(ctx,'health','Source health','Measured source availability and collection diagnostics.',healthHTML(registry,optionalJSON('generated/feed-health.json') || {},optionalJSON('generated/coverage/latest.json'),optionalJSON('generated/candidates/'+digest.edition.date+'.json')),0,'health.html'));
  write('generated/intelligence.json',JSON.stringify({ generatedAt:digest.edition.generatedAt,lookbackHours,items:cards },null,2)+'\n');
  return cards;
}
