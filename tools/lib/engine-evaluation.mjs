import { candidateIdentity } from './harvest-safety.mjs';

export function measureEngine(suite, evaluate) {
  const decisions=suite.cases.map(entry=>({...entry,actual:evaluate(entry.item)}));
  const seen=new Set();
  const ranked=decisions.filter(entry=>entry.actual.eligible).sort((a,b)=>b.actual.score-a.actual.score || a.id.localeCompare(b.id)).filter(entry=>{
    const identity=candidateIdentity(entry.item.url);
    if(seen.has(identity))return false;
    seen.add(identity);return true;
  });
  const relevant=entry=>entry.labels.relevance>=2;
  const dcg=entries=>entries.reduce((total,entry,index)=>total+(2**entry.labels.relevance-1)/Math.log2(index+2),0);
  const ideal=[...decisions].sort((a,b)=>b.labels.relevance-a.labels.relevance).slice(0,10);
  const important=decisions.filter(entry=>entry.labels.important);
  const uniqueCount=entries=>new Set(entries.map(entry=>entry.labels.duplicateGroup || entry.id)).size;
  const top=ranked.slice(0,10);
  const latencies=suite.cases.map(entry=>Date.parse(entry.item.firstDiscoveredAt || '')-Date.parse(entry.item.publishedAt || '')).filter(value=>Number.isFinite(value)&&value>=0).sort((a,b)=>a-b);
  return {metrics:{classificationAccuracy:decisions.filter(entry=>entry.actual.topic===entry.labels.topic).length/decisions.length,
    precisionAt5:ranked.slice(0,5).filter(relevant).length/5,
    ndcgAt10:dcg(top)/dcg(ideal),
    importantEventAdmissionRecall:uniqueCount(important.filter(entry=>entry.actual.eligible))/uniqueCount(important),
    importantEventRecallAt10:uniqueCount(top.filter(entry=>entry.labels.important))/uniqueCount(important),
    incorrectAdmissionRate:decisions.filter(entry=>entry.actual.eligible&&!entry.labels.eligible).length/Math.max(1,decisions.filter(entry=>entry.actual.eligible).length),
    incorrectPromotionRateAt10:top.filter(entry=>!entry.labels.eligible).length/Math.max(1,top.length),
    duplicateRateAt10:1-new Set(top.map(entry=>entry.labels.duplicateGroup || entry.id)).size/Math.max(1,top.length),
    fixtureMedianCollectionLatencyMinutes:latencies.length?latencies[Math.floor(latencies.length/2)]/60000:null},
    top10:top.map(entry=>({id:entry.id,title:entry.item.title,score:entry.actual.score,relevance:entry.labels.relevance,topic:entry.actual.topic})),
    decisions};
}
