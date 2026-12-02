import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export function projectCapacity({ currentBytes, dailyBytes, limitBytes, horizonYears = 10, reserveBytes = 0 }) {
  if (![currentBytes, dailyBytes, reserveBytes].every(value => Number.isFinite(value) && value >= 0) || !Number.isFinite(limitBytes) || limitBytes <= 0 || !Number.isFinite(horizonYears) || horizonYears <= 0) throw new RangeError('Capacity inputs must describe a finite positive budget and horizon');
  const futureBytes = currentBytes + reserveBytes + Math.ceil(dailyBytes * 365.25 * horizonYears);
  return {
    currentBytes, dailyBytes, limitBytes, horizonYears, reserveBytes,
    usedPercent: currentBytes / limitBytes * 100,
    projectedBytes: futureBytes,
    projectedPercent: futureBytes / limitBytes * 100,
    yearsUntilLimit: dailyBytes > 0 ? Math.max(0, (limitBytes - currentBytes - reserveBytes) / dailyBytes / 365.25) : null,
    horizonFits: futureBytes <= limitBytes,
  };
}

export function measureCapacity(root, rules) {
  const skip = new Set(['.git', '.scratch', 'node_modules']);
  function size(path) {
    if (!existsSync(path)) return 0;
    const stat = statSync(path);
    if (!stat.isDirectory()) return stat.size;
    return readdirSync(path).filter(name => !skip.has(name)).reduce((sum, name) => sum + size(join(path, name)), 0);
  }
  const daily = new Map();
  for (const directory of ['generated/digest', 'generated/wire', 'digest', 'wire']) {
    const path = join(root, directory);
    if (!existsSync(path)) continue;
    for (const file of readdirSync(path)) {
      const date = /^(\d{4}-\d{2}-\d{2})\.(json|html)$/.exec(file)?.[1];
      if (date) daily.set(date, (daily.get(date) || 0) + statSync(join(path, file)).size);
    }
  }
  const samples = [...daily].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const average = rows => rows.length ? rows.reduce((sum, [, bytes]) => sum + bytes, 0) / rows.length : 0;
  const retained = Math.max(average(samples), average(samples.slice(-30)), samples.at(-1)?.[1] || 0);
  const shared = ['generated/history.json', 'generated/search', 'feeds/archive', 'archive'].reduce((sum, path) => sum + size(join(root, path)), 0);
  const sharedPerDay = samples.length ? shared / samples.length : 0;
  const aliasSize = size(join(root, 'generated/search-index.json'));
  const reserveBytes = samples.length ? Math.max(0, aliasSize * 366 / Math.min(samples.length, 366) - aliasSize) : 0;
  return {
    ...projectCapacity({ currentBytes:size(root), dailyBytes:retained + sharedPerDay, reserveBytes, limitBytes:rules.capacity.limitMB * 1024 * 1024, horizonYears:rules.capacity.horizonYears || 10 }),
    sampledDates: samples.length,
    method: 'Greater of lifetime average, recent 30-date average and latest daily archive size, plus measured shared index/archive growth. Frozen illustrated editions are fixed cost.',
  };
}

export function expiredCandidates(files, now, keepDays) {
  return files.filter(file => {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) return false;
    const time = Date.parse(file.slice(0, 10) + 'T00:00:00Z');
    return Number.isFinite(time) && now - time > keepDays * 86400000;
  });
}
