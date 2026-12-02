import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { evaluateNewsroom } from '../tools/lib/newsroom-evals.mjs';
import { readJSON } from '../tools/lib/util.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const suite = readJSON(join(root, 'evals/newsroom-cases.json'));
const briefings = readJSON(join(root, 'input/technical-briefings.json'));

test('versioned newsroom evals pass and report deliberate regressions', () => {
  assert.ok(evaluateNewsroom(suite, briefings).every(result => result.passed));
  const wrong = structuredClone(suite);
  wrong.cases[0].expected = !wrong.cases[0].expected;
  const result = evaluateNewsroom(wrong, briefings);
  assert.equal(result[0].passed, false);
  assert.equal(result[0].id, suite.cases[0].id);
  assert.ok(result[0].message);
});

test('normal CLI builds retain old history, refresh the independent Wire and leave clean Git output', { timeout: 120000 }, t => {
  const directory = mkdtempSync(join(tmpdir(), 'vission-ci-'));
  t.after(() => {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep + 'vission-ci-'));
    rmSync(directory, { recursive: true, force: true });
  });
  for (const folder of ['tools', 'input', 'schema', 'assets']) cpSync(join(root, folder), join(directory, folder), { recursive: true });
  mkdirSync(join(directory, 'generated/candidates'), { recursive: true });
  mkdirSync(join(directory, 'generated/digest'), { recursive: true });
  mkdirSync(join(directory, 'evals'), { recursive: true });
  copyFileSync(join(root, 'generated/2026-09-12.json'), join(directory, 'generated/2026-09-12.json'));
  copyFileSync(join(root, 'evals/2026-09-12.json'), join(directory, 'evals/2026-09-12.json'));
  copyFileSync(join(root, 'evals/newsroom-cases.json'), join(directory, 'evals/newsroom-cases.json'));
  const json = (path, data) => writeFileSync(join(directory, path), JSON.stringify(data, null, 2) + '\n');
  const date = '2036-02-29';
  const item = {
    title: 'Google releases a new Gemini coding model with open weights',
    url: 'https://blog.google/technology/ai/fixture-model',
    publishedAt: `${date}T05:00:00Z`, source: 'Google', discoveryOnly: false,
  };
  const candidates = { harvestedAt: `${date}T06:00:00Z`, items: [item] };
  json(`generated/candidates/${date}.json`, candidates);
  // More than the former 90-page limit, including a date decades older than today.
  for (let index = 0; index < 92; index++) {
    const oldDate = new Date(Date.UTC(2001, 0, index + 1)).toISOString().slice(0, 10);
    json(`generated/digest/${oldDate}.json`, { edition: { date: oldDate, generatedAt: `${oldDate}T06:00:00Z`, itemCount: 1 }, items: [{ id: `${oldDate}-saved-model`, slug: 'saved-model', beat: 'models', title: 'Saved model release headline', score: .7, confidence: 'single-source', sources: [{ title: 'Saved model release headline', publisher: 'Google', url: 'https://blog.google/saved-model', tier: 1 }] }] });
  }
  function run(command, args) {
    const result = spawnSync(command, args, { cwd: directory, encoding: 'utf8', timeout: 60000 });
    assert.equal(result.status, 0, `${command} ${args.join(' ')}\n${result.stderr}\n${result.stdout}`);
    return result.stdout;
  }
  const node = (...args) => run(process.execPath, args);
  const originals = () => readdirSync(join(directory, 'generated/digest')).sort().map(file => readFileSync(join(directory, 'generated/digest', file))).map(bytes => createHash('sha256').update(bytes).digest('hex'));
  const preserved = originals();
  node('tools/digest.mjs', date);
  node('tools/build.mjs');
  node('tools/evaluate.mjs');
  node('tools/check-feeds.mjs');
  node('tools/check-site.mjs');
  assert.equal(readJSON(join(directory, 'generated/history.json')).dates.length, 94);
  assert.deepEqual(originals().slice(0, 92), preserved);
  const oldPageBytes = readFileSync(join(directory, 'digest/2001-01-01.html'), 'utf8');
  const digestBytes = readFileSync(join(directory, `generated/digest/${date}.json`), 'utf8');
  candidates.harvestedAt = `${date}T12:00:00Z`;
  candidates.items.unshift({ ...item, title: 'Claude API releases an updated coding harness', url: 'https://www.anthropic.com/news/fixture-harness', source: 'Anthropic', publishedAt: `${date}T11:00:00Z` });
  json(`generated/candidates/${date}.json`, candidates);
  node('tools/build.mjs');
  node('tools/check-site.mjs');
  const home = readFileSync(join(directory, 'index.html'), 'utf8');
  assert.ok(home.includes('Claude API releases an updated coding harness'));
  assert.ok(home.includes(`datetime="${date}T12:00:00Z"`));
  assert.equal(readFileSync(join(directory, `generated/digest/${date}.json`), 'utf8'), digestBytes);
  assert.equal(readFileSync(join(directory, 'digest/2001-01-01.html'), 'utf8'), oldPageBytes, 'Independent Wire refresh rewrote an old digest page');
  run('git', ['init', '--quiet']);
  run('git', ['config', 'core.autocrlf', 'false']);
  run('git', ['add', '-A']);
  run('git', ['-c', 'user.name=Vission CI fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'Fixture baseline']);
  node('tools/build.mjs');
  node('tools/verify-backup.mjs');
  assert.equal(run('git', ['status', '--porcelain']), '', 'Repeated build changed committed output');
});
