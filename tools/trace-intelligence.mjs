import { readFileSync, readdirSync } from 'node:fs';
import { classifyCandidate, classificationEvidence, tierOf } from './lib/classify.mjs';
import { candidateIdentity } from './lib/harvest-safety.mjs';
import { scoreCluster } from './lib/rank.mjs';
import { newsworthy, isFresh } from './lib/news-quality.mjs';
const root=new URL('../',import.meta.url);
const read=path=>JSON.parse(readFileSync(new URL(path,root)));
export function traceIntelligence(url) {
  const date=readdirSync(new URL('generated/candidates/',root)).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)).sort().at(-1).slice(0,10);
  const pool=read('generated/candidates/'+date+'.json');
  const item=pool.items.find(item=>candidateIdentity(item.url)===candidateIdentity(url));
  if(!item)return {url,stage:'not-collected-in-current-snapshot'};
  const source=read('input/collection.json').sources.find(source=>source.id===item.sourceId);
  const book=read('input/sources.json'),config=read('input/beats.json');
  const candidate=classifyCandidate(item,config.beats,book);
  const published=read('generated/digest/'+date+'.json').items.find(event=>event.sources.some(source=>candidateIdentity(source.url)===candidateIdentity(url)));
  const selection=read('generated/coverage/latest.json').rows.find(row=>candidateIdentity(row.url)===candidateIdentity(url));
  const seen=new Set();
  for(const file of readdirSync(new URL('generated/digest/',root)).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)&&file.slice(0,10)<date))for(const event of read('generated/digest/'+file).items)for(const source of event.sources)seen.add(source.url);
  const calculated=scoreCluster({items:candidate?[candidate]:[{...item,tier:4}],beat:candidate?.beat},{now:Date.parse(pool.harvestedAt),seenUrls:seen,maxAgeHours:config.edition.lookbackHours});
  const html=readFileSync(new URL('index.html',root),'utf8');
  const main=html.slice(html.indexOf('<main id="main">'),html.indexOf('id="wire"'));
  return {url,source:{id:item.sourceId,organization:source?.organization,endpoint:source?.url,method:source?.method,metadata:pool.feeds.find(feed=>feed.id===item.sourceId),reliability:tierOf(item,book)},
    normalization:{canonicalURL:candidateIdentity(item.url),publishedAt:item.publishedAt,modifiedAt:item.modifiedAt || null,firstDiscoveredAt:item.firstDiscoveredAt || null,contentVerifiedAt:item.contentVerifiedAt || null,collectedFrom:item.collectedFrom},
    admission:{relevant:newsworthy(item),fresh:isFresh(item,Date.parse(pool.harvestedAt),config.edition.lookbackHours),lookbackHours:config.edition.lookbackHours,editorial:candidate?.editorial || null},
    classification:classificationEvidence(candidate || item,config.beats),
    scoring:{publishedEventScore:published?.score ?? null,publishedEventSignals:published?.ranking?.signals || null,isolatedCandidateRecalculation:calculated},
    selection:{...selection,publisherCap:5,beatCap:config.beats.find(beat=>beat.id===candidate?.beat)?.digestQuota || null},
    rendering:{selectedInDigest:!!published,linkedAboveRawWire:main.includes(url),eligibleForLead:candidate?.editorial?.leadEligible || false}};
}
if(process.argv.includes('--url'))console.log(JSON.stringify(traceIntelligence(process.argv[process.argv.indexOf('--url')+1]),null,2));
