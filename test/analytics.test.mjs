import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { analyticsMarkup, analyticsPrivacy, measurementId } from '../tools/lib/analytics.mjs';
import { page } from '../tools/lib/render.mjs';

const script = readFileSync(new URL('../assets/js/analytics.js', import.meta.url), 'utf8');
const id = 'G-TEST12345';
const baseUrl = 'https://jayaragul.github.io/THE_VISSION';
function browser({ saved, navigator = {}, origin = 'https://jayaragul.github.io', pathname = '/THE_VISSION/search.html', storageFails = false } = {}) {
  const elements = new Map();
  const requests = [];
  const cookieWrites = [];
  const storage = new Map(saved ? [['tv-analytics-choice-v1', JSON.stringify(saved)]] : []);
  const events = {};
  let reloads = 0;
  const node = () => ({ hidden: true, disabled: false, textContent: '', listeners: {}, addEventListener(event, fn) { this.listeners[event] = fn; }, focus() {} });
  for (const key of ['panel', 'settings', 'allow', 'deny', 'close', 'status']) elements.set('[data-analytics-' + key + ']', node());
  const document = {
    currentScript: { dataset: { measurementId: id, siteUrl: baseUrl } },
    referrer: 'https://search.example/find?q=private#secret',
    querySelector: key => elements.get(key),
    createElement: () => ({}),
    head: { appendChild: tag => requests.push(tag.src) },
    addEventListener(name, fn) { events[name]=fn; },
  };
  Object.defineProperty(document, 'cookie', { get: () => 'vission_ga=abc; vission_ga_TEST12345=xyz; unrelated=value', set: value => cookieWrites.push(value) });
  const context = {
    document, navigator, URL, Date,
    location: { origin, pathname, reload() { reloads++; } },
    localStorage: { getItem(key) { if (storageFails) throw Error('Blocked'); return storage.get(key) || null; }, setItem(key, value) { if (storageFails) throw Error('Blocked'); storage.set(key, value); } },
  };
  context.window = context;
  runInNewContext(script, context);
  return { context, elements, requests, cookieWrites, storage, events, reloads: () => reloads, click(key) { elements.get('[data-analytics-' + key + ']').listeners.click(); } };
}

test('no analytics configuration emits no consent UI or Google tag', () => {
  assert.equal(analyticsMarkup({ baseUrl }), '');
  assert.match(analyticsPrivacy({ baseUrl }), /Analytics is not enabled/);
  assert.throws(() => measurementId({ analytics: { measurementId: 'G-bad<script>' } }), /Invalid/);
});

test('configured shell includes nested-page-safe assets and privacy links without loading Google', () => {
  const site = JSON.parse(readFileSync(new URL('../input/site.json', import.meta.url)));
  site.analytics = { measurementId: id };
  const html = page({ site, latestDate: '2026-12-02' }, { title: 'Fixture', description: 'Fixture', depth: 1, content: '', header: '', footer: '' });
  assert.match(html, /src="\.\.\/assets\/js\/analytics.js\?v=3"/);
  assert.match(html, /href="\.\.\/assets\/css\/analytics.css"/);
  assert.match(html, /href="\.\.\/privacy.html"/);
  assert.ok(!html.includes('src="https://www.googletagmanager.com'));
});

test('analytics starts by default without a prompt and can be turned off', () => {
  const b = browser();
  assert.equal(b.elements.get('[data-analytics-panel]').hidden, true);
  assert.equal(b.requests.length, 1);
  b.click('settings');
  b.click('deny');
  assert.equal(b.requests.length, 1);
  assert.equal(b.context['ga-disable-' + id], true);
  assert.equal(JSON.parse(b.storage.get('tv-analytics-choice-v1')).value, 'deny');
  assert.equal(b.reloads(), 1);
});

test('opt-in loads one tag, strips queries and disables advertising signals', () => {
  const b = browser();
  b.click('allow');
  assert.equal(b.requests.length, 1);
  assert.equal(b.requests[0], 'https://www.googletagmanager.com/gtag/js?id=' + id);
  const config = b.context.dataLayer.find(args => args[0] === 'config')[2];
  assert.equal(config.page_location, baseUrl + '/search.html');
  assert.equal(config.page_referrer, 'https://search.example/find');
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.cookie_path, '/THE_VISSION/');
  assert.equal(config.cookie_domain, 'none');
  b.click('allow');
  assert.equal(b.requests.length, 1);
});

test('withdrawal stops collection, clears only scoped analytics cookies and unloads the tag', () => {
  const b = browser({ saved: { value: 'allow', time: Date.now() } });
  assert.equal(b.requests.length, 1);
  b.click('settings');
  b.click('deny');
  assert.equal(b.context['ga-disable-' + id], true);
  assert.equal(b.reloads(), 1);
  assert.equal(b.cookieWrites.length, 2);
  assert.ok(b.cookieWrites.every(value => value.includes('Max-Age=0; Path=/THE_VISSION/')));
  assert.ok(b.cookieWrites.every(value => !value.includes('unrelated')));
});

test('remembered denial and privacy signals keep analytics off, expired choices return to default', () => {
  const denied = browser({ saved: { value: 'deny', time: Date.now() } });
  assert.equal(denied.requests.length, 0);
  assert.equal(denied.elements.get('[data-analytics-panel]').hidden, true);
  const expired = browser({ saved: { value: 'allow', time: Date.now() - 181 * 86400000 } });
  assert.equal(expired.requests.length, 1);
  assert.equal(expired.elements.get('[data-analytics-panel]').hidden, true);
  for (const navigator of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) {
    const b = browser({ saved: { value: 'allow', time: Date.now() }, navigator });
    assert.equal(b.requests.length, 0);
    b.click('allow');
    assert.equal(b.requests.length, 0);
    b.click('settings');
    assert.equal(b.elements.get('[data-analytics-allow]').disabled, true);
  }
});

test('local previews and sibling projects cannot send production analytics', () => {
  for (const options of [{ origin: 'http://localhost:4174' }, { pathname: '/OTHER_PROJECT/' }, { pathname: '/THE_VISSION-other/' }]) {
    const b = browser({ ...options, saved: { value: 'allow', time: Date.now() } });
    assert.equal(b.requests.length, 0);
    assert.equal(b.elements.get('[data-analytics-settings]').hidden, true);
  }
});

test('blocked local storage does not break reading or prevent an explicit per-page choice', () => {
  const b = browser({ storageFails: true });
  assert.equal(b.requests.length, 1);
  b.click('allow');
  assert.equal(b.requests.length, 1);
});

test('share and feed click signals respect opt-outs and strip query content',()=>{
  const event={detail:{action:'share',method:'clipboard',page:'/THE_VISSION/brief/model.html?q=private'}};
  const allowed=browser();allowed.events['vission:engagement'](event);
  const recorded=allowed.context.dataLayer.find(args=>args[0]==='event');
  assert.equal(recorded[1],'share');assert.equal(recorded[2].item_id,'/THE_VISSION/brief/model.html');
  for(const options of [{saved:{value:'deny',time:Date.now()}},{navigator:{globalPrivacyControl:true}}]){
    const blocked=browser(options);blocked.events['vission:engagement'](event);assert.equal(blocked.context.dataLayer,undefined);
  }
});
