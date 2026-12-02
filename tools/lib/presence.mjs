import { escapeHTML as e } from './util.mjs';
export function presenceEndpoint(site) {
  const endpoint = site.presence?.endpoint || '';
  if (endpoint) {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.pathname !== '/count' || url.username || url.password || url.search || url.hash) throw new Error('Invalid presence endpoint');
  }
  return endpoint;
}
export function liveCount(site) {
  return presenceEndpoint(site) ? '<span class="live-count" data-live-count role="status" aria-live="off" title="Approximate browser sessions active in the last 90 seconds">Live count loading</span>' : '';
}
export function presenceScript(site, prefix) {
  const endpoint = presenceEndpoint(site);
  return endpoint ? `<script src="${prefix}assets/js/presence.js" data-endpoint="${e(endpoint)}" data-site-url="${e(site.baseUrl)}" defer></script>` : '';
}
