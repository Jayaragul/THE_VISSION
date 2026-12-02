import {escapeHTML as e} from './util.mjs';
const absolute=(site,path='')=>site.baseUrl.replace(/\/$/,'')+'/'+path;
export function collectionData(site,path,title,description,cards=[]) {
  return {'@context':'https://schema.org','@type':'CollectionPage',name:title,description,url:absolute(site,path),
    mainEntity:{'@type':'ItemList',itemListElement:cards.map((card,index)=>({'@type':'ListItem',position:index+1,name:card.title,url:card.brief?absolute(site,card.href):card.href||card.sources?.[0]?.url}))}};
}
export function briefData(site,brief) {
  const url=absolute(site,`brief/${brief.id}.html`);
  return {'@context':'https://schema.org','@graph':[
    {'@type':'Article',headline:brief.title,description:brief.summary,url,mainEntityOfPage:url,dateModified:brief.reviewedAt,
      author:{'@type':'Organization',name:site.name,url:absolute(site)},publisher:{'@type':'Organization',name:site.name,url:absolute(site)},
      image:[absolute(site,'assets/img/social-card.png')],isBasedOn:brief.url},
    {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:absolute(site)},{'@type':'ListItem',position:2,name:brief.desk,item:absolute(site,brief.desk+'.html')},{'@type':'ListItem',position:3,name:brief.title,item:url}]},
  ]};
}
export function shareControls(site,{path='',title,depth=0}={}) {
  const url=absolute(site,path),prefix='../'.repeat(depth);
  return `<section class="intel-growth" data-share-group data-share-url="${e(url)}" data-share-title="${e(title||site.name)}" aria-label="Follow and share Vission"><div><h2>Keep useful AI news close.</h2><p>Follow in your feed reader, or share this briefing with your team.</p></div><div class="intel-growth__actions"><a href="${prefix}feeds.html" data-feed-follow="guide">Follow the feed</a><button type="button" data-share hidden>Share</button><button type="button" data-copy-link hidden>Copy link</button><a href="${e(url)}">Permalink</a><a href="${e(site.social.repo)}" rel="noopener">Star on GitHub</a></div><p data-share-status role="status" aria-live="polite"></p></section>`;
}
