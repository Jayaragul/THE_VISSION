#!/usr/bin/env node
// Verify a portable repository backup by rebuilding from its restored contents.
import { createReadStream, mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const directory = mkdtempSync(join(tmpdir(), 'vission-restore-'));
function run(command, parameters, cwd) {
  const result = spawnSync(command, parameters, { cwd, encoding:'utf8', timeout:180000, maxBuffer:16 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${command} failed\n${result.stderr}\n${result.stdout}`);
  return result.stdout;
}
try {
  let archive = args.includes('--archive') ? resolve(args[args.indexOf('--archive') + 1]) : join(directory, 'backup.tar.gz');
  if (!args.includes('--archive')) run('git', ['archive', '--format=tar.gz', '--output', archive, 'HEAD'], process.cwd());
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(archive)) hash.update(chunk);
  const actual = hash.digest('hex');
  if (args.includes('--checksum')) {
    const expected = readFileSync(resolve(args[args.indexOf('--checksum') + 1]), 'utf8').trim().split(/\s+/)[0];
    if (actual !== expected.toLowerCase()) throw new Error('Backup checksum mismatch');
  }
  const paths = run('tar', ['-tzf', archive]).trim().split('\n');
  if (paths.some(path => /^[/\\]|^[a-z]:/i.test(path) || path.split(/[/\\]/).includes('..'))) throw new Error('Unsafe backup path');
  run('tar', ['-xzf', archive, '-C', directory]);
  const originals = new Map();
  for (const folder of ['generated', 'generated/digest', 'generated/wire', 'generated/weekly']) {
    const path = join(directory, folder);
    if (!existsSync(path)) continue;
    for (const name of readdirSync(path).filter(name => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))) originals.set(join(path, name), readFileSync(join(path, name), 'utf8'));
  }
  for (const script of ['tools/build.mjs', 'tools/evaluate.mjs', 'tools/check-site.mjs']) run(process.execPath, [script], directory);
  for (const [path, bytes] of originals) if (readFileSync(path, 'utf8') !== bytes) throw new Error('Restoring rewrote historical source data');
  console.log(`Backup restore verified: ${originals.size} saved JSON records, rebuilt pages, evals and reading checks. SHA256 ${actual}`);
} finally {
  if (!resolve(directory).startsWith(resolve(tmpdir()) + sep + 'vission-restore-')) throw new Error('Unexpected restore directory');
  rmSync(directory, {recursive:true,force:true});
}
