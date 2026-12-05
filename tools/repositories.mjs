import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { fetchDocument, atomicWrite } from './lib/harvest-safety.mjs';
import { boundedMap } from './lib/collector.mjs';
const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url)));
const output = new URL('../generated/repositories.json', import.meta.url);
const prior = existsSync(output) ? read('generated/repositories.json') : {repositories:[]};
const now = Date.now();
if (now-Date.parse(prior.attemptedAt || '')<24*3600000 && !process.argv.includes('--force')) {
  console.log('Repository metadata is within its daily polling interval');
} else {
  const repositories = await boundedMap(read('input/sources.json').releaseRepositories, 2, async project => {
    const old = prior.repositories.find(row=>row.repository===project.repository);
    try {
      const response = await fetchDocument('https://api.github.com/repos/'+project.repository, {headers:{accept:'application/vnd.github+json','user-agent':'THE-VISSION',...(old?.etag?{'if-none-match':old.etag}:{})},attempts:1});
      if (response.status===304 && old) return {...old,checkedAt:new Date(now).toISOString(),error:null};
      const value = JSON.parse(response.text);
      return {...project,description:value.description,language:value.language,license:value.license?.spdx_id || null,stars:value.stargazers_count,
        pushedAt:value.pushed_at,officialUrl:value.html_url,checkedAt:new Date(now).toISOString(),etag:response.etag,error:null};
    } catch(error) { return {...(old || project),error:error.message}; }
  });
  const report = {version:1,attemptedAt:new Date(now).toISOString(),repositories};
  atomicWrite(output,JSON.stringify(report,null,2)+'\n');
  const directory = new URL('../generated/repository-observations/',import.meta.url);
  mkdirSync(directory,{recursive:true});
  const day = new URL(new Date(now).toISOString().slice(0,10)+'.json',directory);
  // First valid daily observation is immutable. Failure rows do not create fake stars.
  if (!existsSync(day)) atomicWrite(day,JSON.stringify({observedAt:report.attemptedAt,repositories:repositories.filter(row=>!row.error).map(({repository,stars})=>({repository,stars}))},null,2)+'\n');
  console.log(`Repository metadata ${repositories.filter(row=>!row.error).length}/${repositories.length} observed. Historical star growth requires separate dated observations.`);
}
