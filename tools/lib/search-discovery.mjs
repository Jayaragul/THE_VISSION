import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
export const INDEXNOW_ENDPOINT='https://api.indexnow.org/indexnow';
export function contentFingerprint(html) {
  const main=/<main id="main">([\s\S]*?)<\/main>/.exec(html)?.[1];
  if(!main)throw new Error('Discovery target has no reading surface');
  const content=main.replace(/<div class="intel-dateline">[\s\S]*?<\/div>/g,'').replace(/<p class="wire__stamp">[\s\S]*?<\/p>/g,'');
  const metadata=[...html.matchAll(/<title>[\s\S]*?<\/title>|<meta name="description"[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g)].map(match=>match[0]).join('\n');
  return createHash('sha256').update(metadata+'\n'+content).digest('hex');
}
export function localPage(root,baseUrl,value) {
  const base=new URL(baseUrl.replace(/\/$/,'')+'/');
  const url=new URL(value);
  if(url.protocol!=='https:'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.search||url.hash)throw new Error('Discovery URL must stay inside this project');
  const relative=decodeURIComponent(url.pathname.slice(base.pathname.length))||'index.html';
  if(relative.includes('\\')||!relative.endsWith('.html'))throw new Error('Invalid discovery page path');
  const file=resolve(root,relative);
  if(!file.startsWith(resolve(root)+sep))throw new Error('Discovery path escapes the checkout');
  return file;
}
export function discoveryPlan(root,site,sitemap,previous={}) {
  const urls=[...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1].replace(/&amp;/g,'&')))];
  if(!urls.length)throw new Error('No discovery URLs in sitemap');
  const fingerprints={};
  for(const url of urls){
    const html=readFileSync(localPage(root,site.baseUrl,url),'utf8');
    if(/<meta name="robots" content="[^"]*\bnoindex\b/.test(html))throw new Error('Sitemap contains a noindex page');
    fingerprints[url]=contentFingerprint(html);
  }
  return {fingerprints,changed:urls.filter(url=>previous[url]!==fingerprints[url]),total:urls.length};
}
export async function notifyIndexNow(site,key,urls,{fetchImpl=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}) {
  if(!/^[a-zA-Z0-9-]{8,128}$/.test(key))throw new Error('Invalid IndexNow ownership key');
  const base=new URL(site.baseUrl.replace(/\/$/,'')+'/');
  const unique=[...new Set(urls)];
  for(const value of unique){const url=new URL(value);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.search||url.hash)throw new Error('IndexNow URL is outside the verified project');}
  if(!unique.length)return {submitted:0,responses:[],indexingConfirmed:false};
  const keyLocation=new URL(key+'.txt',base).href;
  const proof=await fetchImpl(keyLocation,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(15000)});
  if(!proof.ok||(await proof.text()).trim()!==key)throw new Error('Public IndexNow ownership file is not deployed or does not match');
  const responses=[];
  for(let start=0;start<unique.length;start+=10000){
    const chunk=unique.slice(start,start+10000);
    let response;
    for(let attempt=0;attempt<3;attempt++){
      response=await fetchImpl(INDEXNOW_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8','User-Agent':'THE-VISSION-search-discovery/1.0'},body:JSON.stringify({host:base.hostname,key,keyLocation,urlList:chunk}),signal:AbortSignal.timeout(20000)});
      if([200,202].includes(response.status))break;
      await response.body?.cancel();
      // A new ownership file may take time to reach the engine's validator.
      // Retry only after the public proof above matched, with a strict bound.
      if(attempt===2||!(response.status===403||response.status>=500))break;
      await wait(15000*(attempt+1));
    }
    if(![200,202].includes(response.status))throw new Error('IndexNow submission failed with HTTP '+response.status);
    responses.push({status:response.status,urls:chunk.length});
  }
  return {submitted:unique.length,responses,indexingConfirmed:false};
}
