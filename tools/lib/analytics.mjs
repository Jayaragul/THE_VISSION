import { escapeHTML as e } from './util.mjs';

// Measurement IDs are public identifiers. Reject malformed values at build time.
export function measurementId(site) {
  const id = site.analytics?.measurementId || '';
  if (id && !/^G-[A-Z0-9]{4,20}$/.test(id)) throw new Error('Invalid Google Analytics Measurement ID');
  return id;
}

export function analyticsMarkup(site, prefix = './') {
  const id = measurementId(site);
  if (!id) return '';
  return `<div class="analytics-settings"><button type="button" data-analytics-settings hidden>Analytics preferences</button></div>
<section class="analytics-choice" data-analytics-panel hidden aria-labelledby="analytics-title">
<h2 id="analytics-title">Analytics preferences</h2>
<p>Google Analytics measures visits and popular pages by default. You can turn it off here. Reading works either way. <a href="${prefix}privacy.html">Privacy details</a></p>
<p data-analytics-status role="status"></p>
<div class="analytics-choice__actions"><button type="button" data-analytics-deny>Turn analytics off</button><button type="button" data-analytics-allow>Turn analytics on</button><button type="button" data-analytics-close>Close</button></div>
</section>
<script src="${prefix}assets/js/analytics.js?v=3" data-measurement-id="${e(id)}" data-site-url="${e(site.baseUrl)}" defer></script>`;
}

export function analyticsPrivacy(site) {
  if (!measurementId(site)) return `<h2>Analytics</h2><p>Analytics is not enabled. This site does not load an analytics service or set analytics cookies.</p>`;
  return `<h2>Google Analytics</h2>
<p>Google Analytics 4 starts by default. Use “Analytics preferences” at the bottom of any page to turn it off. Browser Do Not Track and Global Privacy Control signals keep it off. Reading works with analytics disabled.</p>
<p>After you allow it, Google receives usage information such as the page path and title, browser and device details, approximate location, and visit timing. Requests also expose your IP address to Google. Analytics cookies distinguish visits. We disable advertising personalization and Google signals in our tag configuration.</p>
<p>Our page-view configuration omits URL query strings and fragments, including archive search terms. The stream should have Enhanced measurement disabled to avoid additional automatic tracking. We do not send account IDs or names.</p>
<p>When analytics is on, we also measure use of the Share, Copy link and Follow feed controls. A copied link is not proof of a shared post, and a feed click is not proof of a subscription.</p>
<p>Use “Analytics preferences” at the bottom of any page to change your choice. Withdrawal stops collection in this browser and removes this site's analytics cookies; it does not erase previously collected data. The choice is remembered locally for up to 180 days. Analytics cookie expiration is configured to 90 days. Browser Do Not Track and Global Privacy Control signals disable our analytics integration.</p>
<p>Counts represent measured browser activity, including only visitors whose browsers permit collection. They are not an exact count of humans. AI agents fetching our JSON or RSS feeds do not run the browser tag.</p>
${site.presence?.endpoint ? `<h2>Public active-session count</h2><p>The public “active now” number is separate from Google Analytics. Visible pages send a heartbeat every 30 seconds to our counter service hosted with OpenAI Sites and Cloudflare. The application stores a temporary random session ID and the last heartbeat time, without page paths, names or IP addresses in its database. Hosting providers still process request metadata to operate the service.</p><p>Sessions stop counting after 90 seconds without a heartbeat. Expired rows are removed on the next heartbeat request. A short-lived browser record helps multiple tabs share one session. Browser privacy signals and turning analytics off prevent contribution to the count; the aggregate number can still be read. JavaScript clients can affect the count, so it is an estimate rather than proof of human attendance.</p>` : ''}
<p>Google processes this data under its <a href="https://policies.google.com/privacy" rel="noopener">Privacy Policy</a>. You can read <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from partner sites</a>.</p>`;
}
