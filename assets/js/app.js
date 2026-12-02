/* THE VISSION — progressive enhancement only.
   Every page is fully readable with this file blocked. Nothing here fetches. */

(function () {
  'use strict';

  // --- theme ---------------------------------------------------------------
  // The inline head script has already applied the stored theme to avoid a flash;
  // this only wires the button.
  var root = document.documentElement;
  var btn = document.querySelector('[data-theme-toggle]');

  function label() {
    if (!btn) return;
    var dark = root.getAttribute('data-theme') === 'dark' ||
      (!root.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    btn.textContent = dark ? 'Light' : 'Dark';
    btn.setAttribute('aria-label', 'Switch to ' + (dark ? 'light' : 'dark') + ' theme');
  }

  if (btn) {
    btn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') === 'dark' ||
        (!root.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
      var next = dark ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('tv-theme', next); } catch (e) {}
      label();
    });
    label();
  }

  // --- relative timestamps -------------------------------------------------

  var UNITS = [
    [60, 'second', 1],
    [3600, 'minute', 60],
    [86400, 'hour', 3600],
    [604800, 'day', 86400],
    [2629800, 'week', 604800],
    [31557600, 'month', 2629800]
  ];

  function relative(iso) {
    var then = Date.parse(iso);
    if (isNaN(then)) return null;
    var secs = Math.round((Date.now() - then) / 1000);
    if (secs < 45) return 'just now';
    for (var i = 0; i < UNITS.length; i++) {
      if (secs < UNITS[i][0]) {
        var n = Math.round(secs / UNITS[i][2]);
        return n + ' ' + UNITS[i][1] + (n === 1 ? '' : 's') + ' ago';
      }
    }
    var years = Math.round(secs / 31557600);
    return years + ' year' + (years === 1 ? '' : 's') + ' ago';
  }

  function stampAll() {
    var delayed = document.querySelector('[data-intel-stale]');
    var refreshed = document.querySelector('.intel-dateline time');
    if (delayed && refreshed) delayed.hidden = Date.now() - Date.parse(refreshed.getAttribute('datetime')) < 6 * 3600000;
    var nodes = document.querySelectorAll('[data-relative]');
    for (var i = 0; i < nodes.length; i++) {
      var text = relative(nodes[i].getAttribute('datetime') || nodes[i].getAttribute('data-relative'));
      if (text) nodes[i].textContent = text;
    }
  }
  stampAll();
  setInterval(stampAll, 60000);

  // --- reading progress ----------------------------------------------------

  var bar = document.querySelector('.progress');
  if (bar) {
    var tick = false;
    function draw() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var pct = h > 0 ? Math.min(1, window.scrollY / h) : 0;
      bar.style.width = (pct * 100).toFixed(2) + '%';
      tick = false;
    }
    addEventListener('scroll', function () {
      if (!tick) { tick = true; requestAnimationFrame(draw); }
    }, { passive: true });
    draw();
  }

  // --- section highlighting on the front page ------------------------------

  var links = document.querySelectorAll('.beatnav a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    for (var j = 0; j < links.length; j++) {
      map[links[j].getAttribute('href').slice(1)] = links[j];
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var link = map[e.target.id];
        if (!link) return;
        if (e.isIntersecting) {
          for (var k = 0; k < links.length; k++) links[k].removeAttribute('aria-current');
          link.setAttribute('aria-current', 'page');
        }
      });
    }, { rootMargin: '-46px 0px -70% 0px' });

    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // Filter the complete current digest in place. The full list remains readable
  // when JavaScript is unavailable, and every headline keeps its source link.
  var controls = document.querySelector('[data-news-controls]');
  var newsList = document.querySelector('[data-news-list]');
  if (controls && newsList) {
    var query = document.getElementById('news-query');
    var topic = document.getElementById('news-topic');
    var sort = document.getElementById('news-sort');
    var count = document.querySelector('[data-news-count]');
    var empty = document.querySelector('[data-news-empty]');
    var rows = Array.from(newsList.querySelectorAll('[data-news-item]'));
    var searchable = new Map(rows.map(function (row) {
      return [row, row.textContent.toLowerCase()];
    }));

    function filterNews() {
      var terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var visible = 0;
      rows.sort(function (a, b) {
        if (sort.value === 'latest') {
          var difference = (Date.parse(b.dataset.published) || 0) - (Date.parse(a.dataset.published) || 0);
          if (difference) return difference;
        }
        return Number(a.dataset.rank) - Number(b.dataset.rank);
      });
      rows.forEach(function (row) {
        row.hidden = (topic.value && row.dataset.beat !== topic.value) ||
          !terms.every(function (term) { return searchable.get(row).includes(term); });
        if (!row.hidden) visible++;
        newsList.appendChild(row);
      });
      count.textContent = visible + ' of ' + rows.length + ' stories';
      empty.hidden = visible > 0;
    }

    controls.hidden = false;
    count.hidden = false;
    controls.addEventListener('submit', function (event) { event.preventDefault(); });
    query.addEventListener('input', filterNews);
    topic.addEventListener('change', filterNews);
    sort.addEventListener('change', filterNews);
    Array.from(links).forEach(function (link) {
      link.addEventListener('click', function () {
        var beat = link.getAttribute('href').slice(1);
        if (!rows.some(function (row) { return row.dataset.beat === beat; })) return;
        query.value = '';
        topic.value = beat;
        filterNews();
      });
    });
    controls.addEventListener('reset', function () {
      setTimeout(filterNews, 0);
    });
    filterNews();
  }

  // Browse saved daily records without requiring a server or external search.
  var historyControls = document.querySelector('[data-history-controls]');
  if (historyControls) {
    var historyQuery = document.getElementById('history-query');
    var historyMonth = document.getElementById('history-month');
    var historyKind = document.getElementById('history-kind');
    var historyCount = document.querySelector('[data-history-count]');
    var historyEmpty = document.querySelector('[data-history-empty]');
    var historyDays = Array.from(document.querySelectorAll('[data-history-day]'));
    function filterHistory() {
      var terms = historyQuery.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var visible = 0;
      historyDays.forEach(function (day) {
        var text = day.dataset.date + ' ' + day.dataset.search;
        day.hidden = (historyMonth.value && !day.dataset.date.startsWith(historyMonth.value)) ||
          (historyKind.value && !day.dataset.kinds.split(' ').includes(historyKind.value)) ||
          !terms.every(function (term) { return text.includes(term); });
        day.querySelectorAll('[data-history-record]').forEach(function (link) {
          link.hidden = Boolean(historyKind.value && link.dataset.historyRecord !== historyKind.value);
        });
        if (!day.hidden) visible++;
      });
      historyCount.textContent = visible + ' of ' + historyDays.length + ' saved dates';
      historyEmpty.hidden = visible > 0;
    }
    historyControls.hidden = false;
    historyCount.hidden = false;
    historyControls.addEventListener('submit', function (event) { event.preventDefault(); });
    historyQuery.addEventListener('input', filterHistory);
    historyMonth.addEventListener('change', function () {
      var option = historyMonth.options && historyMonth.options[historyMonth.selectedIndex];
      var path = option && option.getAttribute('data-path');
      if (path) { window.location.assign(path); return; }
      filterHistory();
    });
    historyKind.addEventListener('change', filterHistory);
    historyControls.addEventListener('reset', function () { setTimeout(filterHistory, 0); });
    filterHistory();
  }

  // For whoever opens the console. This paper is read by people who do that.
  try {
    console.log(
      '%cTHE VISSION%c\nBuilt by Jayaragul N · CBE Devs\nSource: https://github.com/Jayaragul/THE_VISSION',
      'font-weight:700;font-size:15px',
      'font-weight:400'
    );
  } catch (e) {}
})();
