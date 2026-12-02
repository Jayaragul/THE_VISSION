#!/usr/bin/env node
import {readFileSync,existsSync,mkdirSync,appendFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {discoveryPlan,notifyIndexNow} from './lib/search-discovery.mjs';
import {atomicWrite} from './lib/harvest-safety.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>JSON.parse(readFileSync(join(root,path),'utf8'));
const site=read('input/site.json'),config=read('input/discovery.json');
if(config.version!==1)throw new Error('Unsupported search discovery configuration');
const directory=join(root,'.scratch/indexnow'),statePath=join(directory,'state.json');
const previous=existsSync(statePath)?JSON.parse(readFileSync(statePath,'utf8')).fingerprints||{}:{};
const plan=discoveryPlan(root,site,readFileSync(join(root,'sitemap.xml'),'utf8'),previous);
if(process.argv.includes('--dry-run')){console.log(JSON.stringify({total:plan.total,changed:plan.changed.length,submitted:0},null,2));process.exit(0);}
mkdirSync(directory,{recursive:true});
const result=await notifyIndexNow(site,config.indexNowKey,plan.changed);
const report={checkedAt:new Date().toISOString(),totalPages:plan.total,changedPages:plan.changed.length,...result};
atomicWrite(statePath,JSON.stringify({version:1,fingerprints:plan.fingerprints},null,2)+'\n');
atomicWrite(join(directory,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,`\n## Search discovery\n\n${result.submitted} changed URLs submitted to IndexNow from ${plan.total} sitemap pages. Receipt by a search engine does not confirm crawling, indexing, rankings, visitors or GitHub stars.\n`);
