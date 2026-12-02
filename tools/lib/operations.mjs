export function checkFeedClock(value, now, maxAgeHours = 12) {
  const time = Date.parse(value || '');
  if (!Number.isFinite(time)) throw new Error('Feed timestamp is missing or invalid');
  if (time > now + 5 * 60000) throw new Error('Feed timestamp is in the future');
  if (now - time > maxAgeHours * 3600000) throw new Error(`Feed is older than ${maxAgeHours} hours`);
  return true;
}
