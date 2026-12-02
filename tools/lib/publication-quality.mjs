import { isFresh, newsworthy, publisherGroup } from './news-quality.mjs';
import { candidateIdentity } from './harvest-safety.mjs';
import { selectWireItems } from './wire.mjs';

export function assessPublication({candidates,digest,mode,rules,now,lookbackHours=72,sourceBook}) {
  if (!['digest','wire'].includes(mode) || rules.version!==1 || !Number.isFinite(now)) throw new Error('Invalid publication check configuration');
  const errors=[],warnings=[];
  const harvested=Date.parse(candidates.harvestedAt);
  const ageMinutes=(now-harvested)/60000;
  if (!Number.isFinite(harvested) || ageMinutes > rules.maxHarvestAgeMinutes || ageMinutes < -rules.maxFutureSkewMinutes) errors.push('Harvest clock is missing, stale or in the future');
  const feeds=Array.isArray(candidates.feeds)?candidates.feeds:[];
  const successful=feeds.filter(feed=>feed.ok===true).length;
  const needed=Math.max(rules.minSuccessfulFeeds,Math.ceil(feeds.length*rules.minSourceSuccessRatio));
  if (feeds.length!==candidates.feedCount || successful!==candidates.okCount) errors.push('Source collection metadata is inconsistent');
  if (successful<needed) errors.push(`Source coverage is too low: ${successful}/${feeds.length}, need ${needed}`);
  const failed=feeds.filter(feed=>feed.ok!==true).map(feed=>({source:feed.feed,error:feed.error||'No response'}));
  if(failed.length)warnings.push(`${failed.length} collection endpoint(s) failed; inspect the source-health report`);
  const candidatesItems=Array.isArray(candidates.items)?candidates.items:[];
  const usable=candidatesItems.filter(item=>newsworthy(item)&&isFresh(item,harvested,lookbackHours));
  if(!usable.length)errors.push('No relevant, dated, fresh source items were collected');
  const items=mode==='digest'?(digest?.items||[]):selectWireItems(candidates,{limit:40,sourceBook});
  if(mode==='digest'){
    if(Date.parse(digest?.edition?.generatedAt)!==harvested)errors.push('Digest does not come from this harvest');
    if(digest?.edition?.date!==candidates.harvestedAt?.slice(0,10))errors.push('Digest date differs from its collection date');
    if(digest?.edition?.itemCount!==items.length)errors.push('Digest item count is inconsistent');
    if(items.length<rules.minDigestItems)errors.push('Digest is empty; keep the last successful publication');
  }
  const seenIds=new Set(),seenURLs=new Set(),publishers=new Set();
  for(const item of items){
    if(!isFresh(item,harvested,lookbackHours))errors.push(`Item is undated, stale or in the future: ${item.id||item.title}`);
    if(mode==='digest'){
      if(!item.id||seenIds.has(item.id))errors.push('Digest has missing or duplicate item IDs');
      seenIds.add(item.id);
      if(!Number.isFinite(item.score)||item.score<0||item.score>1)errors.push(`Invalid ranking score: ${item.id}`);
      if(!newsworthy({...item,url:item.sources?.[0]?.url}))errors.push(`Irrelevant or sponsored item reached the digest: ${item.id}`);
    }
    const sources=mode==='digest'?(item.sources||[]):[item];
    if(!sources.length)errors.push(`Missing source links: ${item.id}`);
    for(const source of sources){
      const identity=candidateIdentity(source.url);
      if(!identity||!source.url.startsWith('https://')||source.discoveryOnly)errors.push(`Invalid publication source: ${item.id||item.title}`);
      if(mode==='digest'&&seenURLs.has(identity))errors.push(`Source URL duplicated across digest events: ${source.url}`);
      seenURLs.add(identity);
      publishers.add(publisherGroup(source));
    }
  }
  const recent=items.filter(item=>isFresh(item,harvested,rules.recentHours)).length;
  if(recent<rules.minRecentItems)errors.push(`No selected news within the last ${rules.recentHours} hours`);
  if(publishers.size<rules.minDistinctPublishers)errors.push('Too little publisher diversity for a current publication');
  return {version:1,mode,passed:!errors.length,checkedAt:new Date(now).toISOString(),harvestedAt:candidates.harvestedAt,
    metrics:{successfulFeeds:successful,totalFeeds:feeds.length,collected:candidatesItems.length,usable:usable.length,selected:items.length,recentItems:recent,publishers:publishers.size},
    failedSources:failed,warnings,errors,
    topStories:items.slice(0,5).map(item=>({title:item.title,url:mode==='digest'?item.sources?.[0]?.url:item.url}))};
}
