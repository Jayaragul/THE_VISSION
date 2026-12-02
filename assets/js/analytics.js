/* GA4 starts by default, with an opt-out and browser privacy-signal controls. */
(function () {
  'use strict';
  var tag = document.currentScript;
  if (!tag) return;
  var id = tag.dataset.measurementId;
  if (!/^G-[A-Z0-9]{4,20}$/.test(id || '')) return;
  var site = new URL(tag.dataset.siteUrl);
  var path = site.pathname.replace(/\/$/, '') + '/';
  if (location.origin !== site.origin || !(location.pathname === path.slice(0, -1) || location.pathname.indexOf(path) === 0)) return;

  var panel = document.querySelector('[data-analytics-panel]');
  var settings = document.querySelector('[data-analytics-settings]');
  var allow = document.querySelector('[data-analytics-allow]');
  var deny = document.querySelector('[data-analytics-deny]');
  var close = document.querySelector('[data-analytics-close]');
  var status = document.querySelector('[data-analytics-status]');
  if (!panel || !settings || !allow || !deny || !close || !status) return;
  var key = 'tv-analytics-choice-v1';
  var maxAge = 180 * 86400000;
  var blocked = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  var started = false;
  var choice = null;
  try {
    var saved = JSON.parse(localStorage.getItem(key));
    if (saved && (saved.value === 'allow' || saved.value === 'deny') && Number.isFinite(saved.time) && saved.time <= Date.now() && Date.now() - saved.time < maxAge) choice = saved.value;
  } catch (error) { /* Reading remains available with storage disabled. */ }

  function clearCookies() {
    document.cookie.split(';').forEach(function (cookie) {
      var name = cookie.split('=')[0].trim();
      if (/^vission_ga(?:_|$)/.test(name)) document.cookie = name + '=; Max-Age=0; Path=' + path + '; SameSite=Lax; Secure';
    });
  }
  function start() {
    if (started || blocked) return;
    started = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    window.gtag('config', id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_prefix: 'vission',
      cookie_domain: 'none',
      cookie_path: path,
      cookie_expires: 90 * 86400,
      page_location: location.origin + location.pathname,
      page_referrer: (function () { try { var ref = new URL(document.referrer); return ref.origin + ref.pathname; } catch (error) { return ''; } })()
    });
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }
  function show() {
    panel.hidden = false;
    close.hidden = false;
    allow.disabled = blocked;
    status.textContent = blocked ? 'Your browser privacy signal keeps analytics off.' : choice === 'deny' ? 'Analytics is currently off in this browser.' : 'Analytics is currently on in this browser.';
  }
  function save(value) {
    choice = value;
    try { localStorage.setItem(key, JSON.stringify({ value: value, time: Date.now() })); } catch (error) { /* Applies for this page even if persistence is blocked. */ }
    panel.hidden = true;
    if (value === 'allow') start();
    else {
      window['ga-disable-' + id] = true;
      if (window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied' });
      clearCookies();
      // Unload the tag so its automatic listeners cannot keep collecting.
      if (started) location.reload();
    }
    settings.focus();
  }
  settings.hidden = false;
  settings.addEventListener('click', show);
  allow.addEventListener('click', function () { if (!blocked) save('allow'); });
  deny.addEventListener('click', function () { save('deny'); });
  close.addEventListener('click', function () { panel.hidden = true; settings.focus(); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') { panel.hidden = true; settings.focus(); } });
  if (blocked || choice === 'deny') { window['ga-disable-' + id] = true; clearCookies(); }
  if (choice === 'allow' && !blocked) start();
  else if (!choice && !blocked) start();
  document.addEventListener('vission:engagement',function(event){
    var detail=event.detail||{};
    if(!started||blocked||choice==='deny'||window['ga-disable-'+id])return;
    if(!['share','feed_follow_click'].includes(detail.action)||!['native','clipboard','guide','feed'].includes(detail.method))return;
    var page=String(detail.page||'').split(/[?#]/)[0];
    if(!(page===path.slice(0,-1)||page.indexOf(path)===0))return;
    window.gtag('event',detail.action,{method:detail.method,content_type:'briefing',item_id:page});
  });
})();
