import { heroEligible } from './rank.mjs';
import { isFresh } from './news-quality.mjs';
import { meaningfulChange } from './event-signals.mjs';
import { editorialDecision } from './editorial.mjs';

// Keep the few visible front-page slots about different events. This only affects
// presentation; the full digest continues to carry every ranked source cluster.
const COMMON = new Set('a an and are as at be by for from has in into is it its more new of on or the to with ai artificial intelligence model models says said'.split(' '));

function headlineWords(title) {
  return new Set(String(title || '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ').split(' ')
    .filter(word => word.length > 1 && !COMMON.has(word)));
}

export function sameHeadlineEvent(first, second) {
  const a = headlineWords(first.title);
  const b = headlineWords(second.title);
  if (!a.size || !b.size) return false;
  const shared = [...a].filter(word => b.has(word)).length;
  return shared >= 3 && shared / Math.min(a.size, b.size) >= 0.35;
}

// Choose from the current ranked data, including days with no reviewed briefs.
// A recent, similarly ranked announcement can replace yesterday's lead.
export function selectIntelligenceFrontPage(cards, now, lookbackHours=72) {
  const paper = card => card.sourceKind === 'paper' || card.desk === 'research' && card.sources?.some(source => /arxiv\.org/.test(source.url));
  const ordered = cards.filter(card=>isFresh(card,now,lookbackHours)).filter(card=>{
    const penalties=card.ranking?.signals?.penalties || {};
    if ((card.editorial || editorialDecision(card,card.desk)).eligible===false) return false;
    if (penalties.routinePrerelease || penalties.rumor) return false;
    if ((card.announcementType?.startsWith('replace') || card.announcementType==='cross') && !meaningfulChange(card)) return false;
    return true;
  }).sort((a,b) => b.score-a.score || Date.parse(b.publishedAt)-Date.parse(a.publishedAt) || String(a.id).localeCompare(String(b.id),'en'));
  const technical = ordered.filter(card=>(card.editorial || editorialDecision(card,card.desk)).leadEligible);
  const technicalProducts=technical.filter(card=>!paper(card));
  const primary = technicalProducts.length ? technicalProducts : technical.length ? technical : ordered.filter(card => !paper(card) && !card.project);
  const pool = primary.length ? primary : ordered;
  const recent = pool.find(card => Number.isFinite(Date.parse(card.publishedAt)) && Date.parse(card.publishedAt) <= now && now-Date.parse(card.publishedAt) <= 86400000);
  const lead = recent && recent.score >= (pool[0]?.score || 0)-0.1 ? recent : pool[0];
  const chosen = [];
  const take = candidates => {
    const card = candidates.find(candidate => !chosen.some(other =>
      other === candidate ||
      (candidate.project && other.project === candidate.project) ||
      sameHeadlineEvent(other, candidate)
    ));
    if (card) chosen.push(card);
    return card;
  };
  if (lead) chosen.push(lead);
  const heroOthers = [];
  for (const desk of ['research','compute']) {
    const card=take(ordered.filter(card=>card.desk===desk));
    if (card) heroOthers.push(card);
  }
  while (heroOthers.length<4) { const card=take(ordered);if(!card)break;heroOthers.push(card); }
  const developer=[];
  for(let i=0;i<4;i++){const card=take(ordered.filter(card=>['agents','devtools','inference'].includes(card.desk)));if(!card)break;developer.push(card);}
  const research=take(ordered.filter(card=>card.desk==='research'));
  const pulse=[];
  const pulsePool=[...ordered.filter(card=>!paper(card)),...ordered.filter(paper)];
  for(let i=0;i<3;i++){const card=take(pulsePool);if(!card)break;pulse.push(card);}
  return {lead,heroOthers,developer,research,pulse};
}

export function selectFrontPage(items) {
  const eligible = items.filter(heroEligible);
  const multiPublisher = eligible.filter(item => item.confidence === 'confirmed');
  const hero = (multiPublisher.length ? multiPublisher : eligible.length ? eligible : items)[0] || null;
  const rail = [];
  for (const item of items) {
    if (rail.length === 3) break;
    if (item === hero || /arxiv\.org/.test(item.sources[0]?.url || '')) continue;
    if ([hero, ...rail].some(selected => selected && sameHeadlineEvent(selected, item))) continue;
    rail.push(item);
  }
  return { hero, rail };
}
