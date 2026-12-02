#!/usr/bin/env node
import { readJSON } from './lib/util.mjs';
import { evaluateNewsroom } from './lib/newsroom-evals.mjs';

const suite = readJSON(new URL('../evals/newsroom-cases.json', import.meta.url));
const briefs = readJSON(new URL('../input/technical-briefings.json', import.meta.url));
const results = evaluateNewsroom(suite, briefs);
const failed = results.filter(result => !result.passed);
for (const result of failed) console.error(`FAIL ${result.id}: ${result.message}`);
console.log(`Newsroom evals: ${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
