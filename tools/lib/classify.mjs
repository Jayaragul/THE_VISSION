// Beat and tier assignment for a harvested candidate — no model, just keyword and source
// book lookups. This is Tier 1.5's honest limit: it can tell you which section a story
// probably belongs in and how trustworthy its publisher is rated. It cannot tell you what
// the story means, which is why digest.mjs never generates prose — see ARCHITECTURE.md.

import { hostOf, matchPublisher, STOPWORDS } from './util.mjs';
import { isFundingHeadline } from './news-quality.mjs';
import { contextualTopic, editorialDecision } from './editorial.mjs';

// A beat's vocab is a handful of curated queries — real headlines rarely reuse those exact
// words, and "models" vs "model" was losing credit on nothing but the plural. Stripping a
// single trailing 's' (not on a double-s word, so "business" stays "business") closes that
// gap without inventing a real stemmer.
function stem(word) {
  return word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function tokenize(str) {
  return new Set(
    String(str)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
      .map(stem)
  );
}

// Two shared words is the bar for an ambiguous term, because one is not evidence of anything:
// "open" alone matched "Open Mike Eagle and Kenny Segal crafted a hip-hop breakup masterpiece"
// against the models beat's "open weights model release" query on the first run of this
// classifier. But holding every item to that bar discards short headlines that are perfectly
// clear — "Introducing Gemini 3.7 Flash" is three words and unmistakably a models story.
const MIN_OVERLAP = 2;
const GENERIC_MODEL_TERMS = new Set('release launch frontier context window token reasoning assistant deprecation version flagship coding agentic api pricing'.split(' '));

// Which vocabulary a beat classifies on. `keywords` is written for this job; `queries` are
// WebSearch seeds and only stand in for beats that have no keywords yet (the test fixtures
// take this path). Unioning the two was a real bug: the queries name companies — "Amazon
// Google Microsoft Meta Anthropic OpenAI new model launch" — so "OpenAI joins PORTS-Pike
// project", a data-centre story, matched the models beat on the word "openai". Company names
// belong in a search seed and nowhere near a beat classifier, since every company appears in
// every beat.
function beatVocab(beat) {
  if (beat.keywords?.length) return tokenize([beat.label, ...beat.keywords].join(' '));
  return tokenize([beat.label, beat.blurb, ...(beat.queries || [])].join(' '));
}

/** Tokens that identify a beat on their own: "gemini" only ever means models, "deepfake" only
 *  ever means society. Two conditions, both required.
 *
 *  Drawn only from `keywords`, never from the label, blurb or queries. Those are prose and
 *  search phrases — words land in them incidentally, and a word nobody chose as a classifier
 *  signal must not become decisive by accident. "open weights model release" is a reasonable
 *  search seed that puts the word "open" in the models vocabulary; treating that as decisive
 *  is precisely the bug that filed a hip-hop album review under Models.
 *
 *  And unique across beats: a token several beats claim ("model", "security") proves nothing
 *  alone and still needs MIN_OVERLAP. Derived rather than hand-maintained, so adding a keyword
 *  to a second beat automatically demotes it instead of silently staying decisive. */
function distinctiveTokens(beats) {
  const beatsPerToken = new Map();
  for (const beat of beats) {
    for (const t of tokenize((beat.keywords || []).join(' '))) {
      beatsPerToken.set(t, (beatsPerToken.get(t) || 0) + 1);
    }
  }
  return new Set([...beatsPerToken].filter(([, n]) => n === 1).map(([t]) => t));
}

let distinctiveCache = null;
let distinctiveCacheKey = null;

export function classifyBeat(item, beats) {
  if (isFundingHeadline(item.title) && beats.some(beat=>beat.id==='business')) return 'business';
  if (editorialDecision(item).reason==='multi-story newsletter') return null;
  const context = contextualTopic(item);
  if (context && beats.some(beat=>beat.id===context.topic)) return context.topic;
  if (item.sourceTopic==='research' && beats.some(beat=>beat.id==='research')) return 'research';
  if (item.sourceKind === 'paper' && beats.some(beat => beat.id === 'research')) return 'research';
  if (item.sourceKind === 'release') return beats.some(beat=>beat.id===item.sourceTopic)?item.sourceTopic:beats.some(beat=>beat.id==='devtools')?'devtools':null;
  // Long summaries often mention unrelated countries or products. Prefer the event
  // named in the headline, using the summary only when that headline is inconclusive.
  const headlineBeat = item.summary ? classifyBeat({ title: item.title }, beats) : null;
  if (headlineBeat) return headlineBeat;
  const text = `${item.title} ${item.summary || ''}`;
  const itemTokens = tokenize(text);
  if (!itemTokens.size) return null;

  // Recomputed only when the beat list itself changes — classifyBeat runs once per harvested
  // candidate, several hundred times a build.
  const key = JSON.stringify(beats);
  if (distinctiveCacheKey !== key) {
    distinctiveCache = distinctiveTokens(beats);
    distinctiveCacheKey = key;
  }

  let best = null;
  let bestScore = 0;
  let bestOverlap = 0;
  let bestDistinctive = 0;
  for (const beat of beats) {
    // Generic launch and coding terms alone cannot identify a model story.
    const vocab = beatVocab(beat);
    if (beat.id === 'models' && ![...itemTokens].some(token => vocab.has(token) && !GENERIC_MODEL_TERMS.has(token))) continue;
    let overlap = 0;
    let distinctive = 0;
    for (const t of vocab) {
      if (!itemTokens.has(t)) continue;
      overlap++;
      if (distinctiveCache.has(t)) distinctive++;
    }
    // Normalise by vocabulary size so a beat with a longer keyword list is not favoured
    // purely for having more words to match against.
    const score = vocab.size ? overlap / Math.sqrt(vocab.size) : 0;
    if (score > bestScore) {
      bestScore = score;
      bestOverlap = overlap;
      bestDistinctive = distinctive;
      best = beat.id;
    }
  }
  return bestOverlap >= MIN_OVERLAP || bestDistinctive >= 1 ? best : null;
}

export function classificationEvidence(item, beats) {
  const topic=classifyBeat(item,beats);
  const context=contextualTopic(item);
  if(context?.topic===topic)return {topic,method:'contextual phrase',evidence:[context.evidence]};
  if(item.sourceKind==='release')return {topic,method:'release source topic',evidence:[item.sourceTopic || 'devtools']};
  if(item.sourceKind==='paper'||item.sourceTopic==='research')return {topic,method:'research publication context',evidence:[item.sourceKind || item.sourceTopic]};
  const beat=beats.find(beat=>beat.id===topic);
  const headlineTopic=item.summary?classifyBeat({title:item.title},beats):topic;
  const tokens=tokenize(headlineTopic===topic?item.title:item.title+' '+(item.summary || ''));
  return {topic,method:'curated vocabulary overlap',evidence:beat?[...beatVocab(beat)].filter(token=>tokens.has(token)):[]};
}

export function classifyCandidate(item, beats, sourceBook) {
  const project=(sourceBook.releaseRepositories || []).find(project=>item.url?.includes('github.com/'+project.repository+'/'));
  item={...item,...(project?.topic?{sourceTopic:project.topic}:{})};
  const {tier,blocked,name}=tierOf(item,sourceBook);
  if (blocked && !item.discoveryOnly) return null;
  const beat=item.reviewed && beats.some(beat=>beat.id===item.beat)?item.beat:classifyBeat(item,beats);
  if (!beat && editorialDecision(item).eligible) return null;
  const publisher=item.discoveryOnly?/\s[-–—]\s([^-–—]{2,40})$/.exec(item.title)?.[1]?.trim():name || item.source;
  if (!publisher) return null;
  return {...item,tier:item.discoveryOnly?3:tier,publisher,beat,editorial:editorialDecision(item,beat),citable:!item.discoveryOnly};
}

export function tierOf(item, sourceBook) {
  const host = hostOf(item.url);
  if (!host) return { tier: 4, host: null, blocked: false };
  if (matchPublisher(host, sourceBook.blocked)) return { tier: null, host, blocked: true };
  if (host==='huggingface.co' && /^\/blog\//.test(new URL(item.url).pathname)) {
    const hosted=/^\/blog\/[^/]+\//.test(new URL(item.url).pathname);
    return {tier:hosted?3:2,host,blocked:false,name:hosted?'Hugging Face hosted author':'Hugging Face editorial'};
  }
  if (host === 'github.com') {
    const repository = new URL(item.url).pathname.split('/').slice(1, 3).join('/').toLowerCase();
    const project = (sourceBook.releaseRepositories || []).find(entry => entry.repository.toLowerCase() === repository);
    if (project) return { tier: 1, host, blocked: false, name: project.name };
  }
  const known = matchPublisher(host, sourceBook.publishers);
  return { tier: known?.tier ?? 4, host, blocked: false, name: known?.name || host };
}

/** Linear decay to zero at maxAgeHours. A wire item from ten minutes ago scores 1; one at
 *  the edge of the lookback window scores 0; nothing here claims to know if it still matters,
 *  only how fresh it is. */
export function recencyScore(publishedAt, now, maxAgeHours) {
  if (!publishedAt) return 0;
  const ageHours = (now - Date.parse(publishedAt)) / 3600000;
  if (ageHours < 0 || ageHours > maxAgeHours) return 0;
  return 1 - ageHours / maxAgeHours;
}
