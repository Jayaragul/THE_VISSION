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
<h2 id="analytics-title">Help improve Vission?</h2>
<p>Allow Google Analytics to measure visits and popular pages. Reading works either way. <a href="${prefix}privacy.html">Privacy details</a></p>
<p data-analytics-status role="status"></p>
<div class="analytics-choice__actions"><button type="button" data-analytics-deny>No thanks</button><button type="button" data-analytics-allow>Allow analytics</button><button type="button" data-analytics-close hidden>Close</button></div>
</section>
<script src="${prefix}assets/js/analytics.js" data-measurement-id="${e(id)}" data-site-url="${e(site.baseUrl)}" defer></script>`;
}

export function analyticsPrivacy(site) {
  if (!measurementId(site)) return `<h2>Analytics</h2><p>Analytics is not enabled. This site does not load an analytics service or set analytics cookies.</p>`;
  return `<h2>Optional Google Analytics</h2>
<p>We use Google Analytics 4 only after you select “Allow analytics”. Before that choice, this site does not load Google's analytics script or send analytics requests. Declining does not limit reading.</p>
<p>After you allow it, Google receives usage information such as the page path and title, browser and device details, approximate location, and visit timing. Requests also expose your IP address to Google. Analytics cookies distinguish visits. We disable advertising personalization and Google signals in our tag configuration.</p>
<p>Our page-view configuration omits URL query strings and fragments, including archive search terms. The stream should have Enhanced measurement disabled to avoid additional automatic tracking. We do not send account IDs or names.</p>
<p>Use “Analytics preferences” at the bottom of any page to change your choice. Withdrawal stops collection in this browser and removes this site's analytics cookies; it does not erase previously collected data. The choice is remembered locally for up to 180 days. Analytics cookie expiration is configured to 90 days. Browser Do Not Track and Global Privacy Control signals disable our analytics integration.</p>
<p>Counts represent measured browser activity, including only visitors whose browsers permit collection. They are not an exact count of humans. AI agents fetching our JSON or RSS feeds do not run the browser tag.</p>
<p>Google processes this data under its <a href="https://policies.google.com/privacy" rel="noopener">Privacy Policy</a>. You can read <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from partner sites</a>.</p>`;
}
