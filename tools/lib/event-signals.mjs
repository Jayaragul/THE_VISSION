import { candidateIdentity } from './harvest-safety.mjs';

export function paperId(item) {
  return /arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/.exec(item.url || '')?.[1] || null;
}

export function compatibleEvents(first, second) {
  const a = paperId(first), b = paperId(second);
  if (a && b) return a === b;
  if (first.sourceKind === 'release' && second.sourceKind === 'release') return candidateIdentity(first.url) === candidateIdentity(second.url);
  const versions = title => String(title || '').toLowerCase().match(/\b(?:gpt|glm|qwen|llama|gemini|claude|deepseek)[ -]?\d+(?:[.-]\d+)*(?:[a-z])?\b/g) || [];
  const av = versions(first.title), bv = versions(second.title);
  return !av.length || !bv.length || av.some(version => bv.includes(version));
}

export function meaningfulChange(item) {
  return /\b(?:CVE-\d|security (?:fix|patch)|remote code execution|arbitrary code execution|breaking (?:API|change)|\d+(?:\.\d+)?[x×] (?:faster|speed)|\d+(?:\.\d+)?% (?:faster|throughput)|adds? support for|new architecture)\b/i.test((item.title || '')+' '+(item.summary || ''));
}

export function eventPenalties(item, config) {
  const penalties = {};
  const title = String(item.title || '');
  const substantial = meaningfulChange(item);
  if (item.sourceKind === 'release' && !substantial) {
    if (/\b(alpha|beta|rc|nightly|canary|pre)[.-]?\d*\b/i.test(title)) penalties.routinePrerelease = config.routinePrerelease;
    else if (/\bv?\d+\.\d+\.[1-9]\d*\b|^b\d+$|\bdependency (?:bump|update)/i.test(title)) penalties.routineMaintenance = config.routineMaintenance;
  }
  if (item.announcementType?.startsWith('replace') && !substantial) penalties.paperRevision = config.paperRevision;
  if (item.announcementType === 'cross') penalties.paperCrosslist = config.paperCrosslist;
  if (/\b(rumou?rs?|reportedly|unconfirmed|speculat\w*|leaked?)\b/i.test(title)) penalties.rumor = config.rumor;
  return penalties;
}

export function publicationStatus(item) {
  if (item.sourceKind === 'paper') {
    if (/withdrawn/i.test(item.title || '')) return 'Withdrawn preprint';
    if (item.announcementType?.startsWith('replace')) return 'Updated preprint';
    if (item.announcementType === 'cross') return 'Cross-listed preprint';
    return 'Preprint';
  }
  if (item.sourceKind === 'release') return /alpha|beta|nightly|\brc[.-]?\d/i.test(item.title || '') ? 'Prerelease' : 'Release published';
  if (/rumou?r|unconfirmed|reportedly/i.test(item.title || '')) return 'Unconfirmed report';
  // Availability claims are made only by reviewed structured briefs.
  return 'Source report';
}
