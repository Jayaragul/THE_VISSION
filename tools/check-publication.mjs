#!/usr/bin/env node
import {readFileSync,readdirSync,mkdirSync,appendFileSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assessPublication} from './lib/publication-quality.mjs';
import {atomicWrite} from './lib/harvest-safety.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>JSON.parse(readFileSync(join(root,path),'utf8'));
const option=name=>{const index=process.argv.indexOf(name);return index<0?undefined:process.argv[index+1];};
const mode=option('--mode');
if(!['digest','wire'].includes(mode))throw new Error('Use --mode digest or --mode wire');
const date=option('--date')||readdirSync(join(root,'generated/candidates')).filter(file=>/^\d{4}-\d{2}-\d{2}\.json$/.test(file)).sort().at(-1)?.slice(0,10);
if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))throw new Error('Missing candidate date');
const candidates=read(`generated/candidates/${date}.json`);
const report=assessPublication({candidates,digest:mode==='digest'?read(`generated/digest/${date}.json`):null,mode,rules:read('input/publication.json'),now:Date.now(),lookbackHours:read('input/beats.json').edition.lookbackHours,sourceBook:read('input/sources.json')});
if(date!==candidates.harvestedAt?.slice(0,10)){report.errors.push('Candidate filename does not match collection date');report.passed=false;}
mkdirSync(join(root,'generated/publication'),{recursive:true});
atomicWrite(join(root,`generated/publication/${mode}.json`),JSON.stringify(report,null,2)+'\n');
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'report_written=true\n');
const m=report.metrics;
console.log(`Publication ${mode}: ${report.passed?'PASS':'FAIL'} · ${m.successfulFeeds}/${m.totalFeeds} sources · ${m.collected} collected · ${m.selected} selected · ${m.recentItems} within 24h · ${m.publishers} publishers`);
for(const warning of report.warnings)console.log('WARNING: '+warning);
for(const error of report.errors)console.error('FAIL: '+error);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,`\n## Publication quality: ${mode}\n\n${report.passed?'Passed':'Failed'}. ${m.successfulFeeds}/${m.totalFeeds} sources, ${m.selected} selected items, ${m.recentItems} within 24 hours, ${m.publishers} publisher groups.\n\nReport: generated/publication/${mode}.json\n`);
if(!report.passed)process.exitCode=1;
