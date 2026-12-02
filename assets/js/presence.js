/* Shared short-lived session count. No GA credentials or permanent visitor IDs. */
(function () {
  'use strict';
  var tag = document.currentScript;
  var label = document.querySelector('[data-live-count]');
  if (!tag || !label) return;
  var site = new URL(tag.dataset.siteUrl);
  var path = site.pathname.replace(/\/$/, '') + '/';
  if (location.origin !== site.origin || !(location.pathname === path.slice(0, -1) || location.pathname.indexOf(path) === 0)) { label.hidden = true; return; }
  var endpoint = tag.dataset.endpoint;
  var pending = false;
  var stopped = false;
  var currentId = null;
  var sessionTime = 0;
  function excluded() {
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return true;
    try {
      var choice = JSON.parse(localStorage.getItem('tv-analytics-choice-v1'));
      return choice && choice.value === 'deny' && choice.time <= Date.now() && Date.now() - choice.time < 180 * 86400000;
    } catch (error) { return false; }
  }
  function session() {
    var key = 'tv-live-session';
    if (Date.now() - sessionTime >= 120000) currentId = null;
    try {
      var saved = JSON.parse(localStorage.getItem(key));
      if (saved && /^[a-f0-9]{32}$/.test(saved.id) && Number.isFinite(saved.time) && saved.time <= Date.now() && Date.now() - saved.time < 120000) currentId = saved.id;
    } catch (error) { /* A page-local ID still works without local storage. */ }
    if (!currentId) currentId = crypto.randomUUID().replace(/-/g, '');
    sessionTime = Date.now();
    try { localStorage.setItem(key, JSON.stringify({ id:currentId,time:Date.now() })); } catch (error) {}
    return currentId;
  }
  async function refresh() {
    if (pending || stopped || document.visibilityState === 'hidden') return;
    pending = true;
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 8000);
    try {
      var skip = excluded();
      var response = await fetch(endpoint, {
        method: skip ? 'GET' : 'POST', credentials:'omit', cache:'no-store', signal:controller.signal,
        headers: skip ? {} : { 'Content-Type':'application/json' },
        body: skip ? undefined : JSON.stringify({ id:session() }),
      });
      if (!response.ok) throw new Error('Counter unavailable');
      var result = await response.json();
      var updated = Date.parse(result.updatedAt);
      if (!Number.isInteger(result.active) || result.active < 0 || result.active > 10000 || result.windowSeconds !== 90 || !Number.isFinite(updated) || Math.abs(Date.now() - updated) > 120000) throw new Error('Invalid or stale count');
      label.textContent = result.active + ' active now';
      label.title = 'Approximate browser sessions active in the last 90 seconds. Updated ' + new Date(updated).toLocaleTimeString();
    } catch (error) {
      label.textContent = 'Live count unavailable';
      label.title = 'The shared counter could not be reached. This does not mean there are zero readers.';
    } finally { clearTimeout(timeout); pending = false; }
  }
  refresh();
  var timer = setInterval(refresh,30000);
  document.addEventListener('visibilitychange',function () { if (document.visibilityState !== 'hidden') refresh(); });
  window.addEventListener('pagehide',function () { stopped=true;clearInterval(timer); });
  window.addEventListener('pageshow',function () { if (stopped) { stopped=false;timer=setInterval(refresh,30000);refresh(); } });
})();
