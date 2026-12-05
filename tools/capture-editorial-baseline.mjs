import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const ref=process.argv[2];
if (!/^[a-f0-9]{7,40}$/.test(ref || '')) throw new Error('Pass the baseline commit hash explicitly');
function git(...args) {
  const result=spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:8e6});
  if(result.status!==0)throw new Error(result.stderr);
  return result.stdout;
}
const directory=resolve(root,'.scratch/editorial-baseline-'+ref);
for(const path of git('ls-tree','-r','--name-only',ref,'tools/lib','input').trim().split('\n')) {
  const target=join(directory,path);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,git('show',ref+':'+path));
}
const classifier=await import(pathToFileURL(join(directory,'tools/lib/classify.mjs')));
const ranker=await import(pathToFileURL(join(directory,'tools/lib/rank.mjs')));
const quality=await import(pathToFileURL(join(directory,'tools/lib/news-quality.mjs')));
const read=path=>JSON.parse(readFileSync(path));
const suite=read(join(root,'tests/intelligence/editorial-events.json'));
const beats=read(join(directory,'input/beats.json')).beats;
const book=read(join(directory,'input/sources.json'));
book.publishers.push({host:'official.test',name:'Fixture lab',tier:1},{host:'news.test',name:'Fixture newsroom',tier:2});
book.releaseRepositories.push({repository:'example/runtime',name:'Fixture Runtime',topic:'inference'});
const decisions=suite.cases.map(({item})=>{
  const candidate=classifier.classifyCandidate(item,beats,book);
  const result=ranker.scoreCluster({items:candidate?[candidate]:[{...item,tier:4}],beat:candidate?.beat},{now:Date.parse(suite.now),seenUrls:new Set()});
  return {url:item.url,title:item.title,actual:{topic:quality.newsworthy(item)?candidate?.beat || null:null,
    eligible:!!candidate&&quality.newsworthy(item),score:result.score,signals:result.breakdown}};
});
writeFileSync(join(root,'tests/intelligence/editorial-baseline.json'),JSON.stringify({baselineCommit:git('rev-parse',ref).trim(),decisions},null,2)+'\n');
console.log(`Captured ${decisions.length} baseline decisions from ${ref}`);
