/* India trip planner: heatmap overview + sun-dial day view.
   Data lives in trip.json. Edits are saved to GitHub (Contents API) when a
   token is configured, otherwise to this browser's localStorage. */
(function () {
  'use strict';

  // ---------- constants ----------
  const CFG_KEY = 'indiatrip.cfg';
  const LOCAL_KEY = 'indiatrip.local';
  const SLOTS = [
    { key: 'morning', label: 'Morning', range: '6 – 12', from: 6, to: 12, color: '#F2B544' },
    { key: 'afternoon', label: 'Afternoon', range: '12 – 17', from: 12, to: 17, color: '#E07A1F' },
    { key: 'evening', label: 'Evening', range: '17 – 23', from: 17, to: 23, color: '#7B7FE0' }
  ];
  const HEAT = ['#ECE5DA', '#F5C48F', '#E0852F', '#9C4A12'];
  const CITY_COLORS = ['#C8412B', '#2E7D4F', '#1B6F86', '#6B4FA0', '#B23A73', '#8A6400', '#3D5A80', '#8C3D2B'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    bed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'
  };

  // ---------- state ----------
  let data = null;          // { trip: {...}, days: { 'YYYY-MM-DD': {...} } }
  let cfg = loadCfg();
  let ui = { editing: null, adding: null, editPlace: false };
  let saveQueue = Promise.resolve();
  let syncState = '';       // '', 'saving', 'saved', 'error', 'local'

  const app = document.getElementById('app');

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function fmtDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(d, n) { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function mapsUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }

  function tripDays() {
    const out = [];
    const end = parseDate(data.trip.end);
    for (let d = parseDate(data.trip.start); d <= end; d = addDays(d, 1)) out.push(fmtDate(d));
    return out;
  }
  function day(key) {
    const d = (data.days && data.days[key]) || {};
    return {
      place: d.place || '', stay: d.stay || '',
      morning: d.morning || [], afternoon: d.afternoon || [], evening: d.evening || []
    };
  }
  function ensureDay(dd, key) {
    if (!dd.days) dd.days = {};
    if (!dd.days[key]) dd.days[key] = {};
    const d = dd.days[key];
    SLOTS.forEach((s) => { if (!Array.isArray(d[s.key])) d[s.key] = []; });
    return d;
  }
  function itemObj(it) { return typeof it === 'string' ? { text: it, where: '' } : it; }

  // "Now" in the trip's time zone (India by default).
  function nowInTrip() {
    const tz = (data && data.trip.timezone) || 'Asia/Kolkata';
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      const g = (t) => parts.find((p) => p.type === t).value;
      return { date: g('year') + '-' + g('month') + '-' + g('day'), hour: Number(g('hour')) + Number(g('minute')) / 60 };
    } catch (e) {
      const n = new Date();
      return { date: fmtDate(n), hour: n.getHours() + n.getMinutes() / 60 };
    }
  }
  function slotIndexForHour(h) { return h < 12 ? 0 : h < 17 ? 1 : 2; }

  function cityColors() {
    const map = {};
    let n = 0;
    tripDays().forEach((k) => {
      const p = day(k).place.trim();
      if (p && !(p.toLowerCase() in map)) map[p.toLowerCase()] = { name: p, color: CITY_COLORS[n++ % CITY_COLORS.length] };
    });
    return map;
  }
  function colorFor(place, cmap) {
    const c = cmap[(place || '').trim().toLowerCase()];
    return c ? c.color : '#A39B90';
  }
  // Short metro-style code for small cells: "Kochi" -> "KOC", "New Delhi" -> "NDL".
  function placeCode(p) {
    const w = String(p || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '';
    if (w.length === 1) return w[0].slice(0, 3).toUpperCase();
    return (w[0][0] + w[1].slice(0, 2)).toUpperCase();
  }
  function heat(n) { return HEAT[Math.min(3, n)]; }
  function label(key) {
    const d = parseDate(key);
    return { wd: WD[d.getDay()], date: d.getDate(), mon: MON[d.getMonth()], year: d.getFullYear() };
  }

  // ---------- config ----------
  function loadCfg() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch (e) { c = {}; }
    // Guess owner/repo from a GitHub Pages address: https://OWNER.github.io/REPO/
    const host = location.hostname;
    const m = host.match(/^([^.]+)\.github\.io$/i);
    const seg = location.pathname.split('/').filter(Boolean)[0];
    return {
      token: c.token || '',
      owner: c.owner || (m ? m[1] : ''),
      repo: c.repo || (m && seg ? seg : ''),
      branch: c.branch || 'main',
      path: c.path || 'trip.json'
    };
  }
  function saveCfg() { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); }
  function hasGitHub() { return !!(cfg.token && cfg.owner && cfg.repo); }

  // ---------- GitHub I/O ----------
  function b64encodeUtf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64decodeUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function apiUrl() {
    return 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/contents/' + cfg.path.split('/').map(encodeURIComponent).join('/');
  }
  async function ghGet() {
    const res = await fetch(apiUrl() + '?ref=' + encodeURIComponent(cfg.branch) + '&t=' + Date.now(), {
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) { const e = new Error('GitHub read failed (' + res.status + ')'); e.status = res.status; throw e; }
    const j = await res.json();
    return { data: JSON.parse(b64decodeUtf8(j.content)), sha: j.sha };
  }
  async function ghPut(obj, sha, message) {
    const res = await fetch(apiUrl(), {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, content: b64encodeUtf8(JSON.stringify(obj, null, 2) + '\n'), sha, branch: cfg.branch })
    });
    if (!res.ok) { const e = new Error('GitHub save failed (' + res.status + ')'); e.status = res.status; throw e; }
    return res.json();
  }

  async function loadData() {
    if (hasGitHub()) {
      try { const r = await ghGet(); syncState = 'saved'; return r.data; }
      catch (e) { toast(e.message + ', showing the published copy'); syncState = 'error'; }
    }
    let local = null;
    try { local = JSON.parse(localStorage.getItem(LOCAL_KEY)); } catch (e) { local = null; }
    if (!hasGitHub() && local && local.data) { syncState = 'local'; return local.data; }
    const res = await fetch('trip.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not load trip.json');
    return res.json();
  }

  // Apply a change. The mutator is replayed on the freshest copy from GitHub,
  // so two people editing different things never overwrite each other.
  function change(mutate, message) {
    mutate(data);
    render();
    if (!hasGitHub()) {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ data }));
      syncState = 'local';
      updateSync();
      return;
    }
    syncState = 'saving';
    updateSync();
    saveQueue = saveQueue.then(async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const latest = await ghGet();
          mutate(latest.data);
          await ghPut(latest.data, latest.sha, message);
          data = latest.data;
          syncState = 'saved';
          render();
          return;
        } catch (e) {
          if ((e.status === 409 || e.status === 422) && attempt < 2) continue;
          syncState = 'error';
          updateSync();
          toast(e.message + '. Your change is shown but not saved.');
          return;
        }
      }
    });
  }

  // ---------- routing ----------
  function route() {
    const m = location.hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/);
    if (m && tripDays().includes(m[1])) return { view: 'day', key: m[1] };
    return { view: 'overview' };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  // ---------- rendering ----------
  function syncBadge() {
    const map = {
      saving: ['Saving…', 'saving'],
      saved: ['Saved to GitHub', 'ok'],
      error: ['Not saved', 'bad'],
      local: ['This device only', 'local'],
      '': ['Not connected', 'local']
    };
    const [text, cls] = map[syncState] || map[''];
    return '<button class="sync ' + cls + '" data-action="settings" aria-label="Saving settings: ' + text + '">' + ICON.gear + '<span>' + text + '</span></button>';
  }
  function updateSync() {
    const el = document.querySelector('.sync');
    if (el) el.outerHTML = syncBadge();
  }

  function render() {
    if (!data) return;
    const r = route();
    document.body.className = '';
    if (r.view === 'day') renderDay(r.key); else renderOverview();
  }

  function renderOverview() {
    const days = tripDays();
    const total = days.length;
    const now = nowInTrip();
    const cmap = cityColors();
    const idx = days.indexOf(now.date);
    let status, pct;
    if (idx >= 0) { status = 'Day ' + (idx + 1) + ' of ' + total; pct = ((idx + 1) / total) * 100; }
    else if (now.date < days[0]) { const n = diffDays(now.date, days[0]); status = 'Starts in ' + n + (n === 1 ? ' day' : ' days'); pct = 0; }
    else { status = 'Trip complete'; pct = 100; }

    let filled = 0;
    days.forEach((k) => { const d = day(k); SLOTS.forEach((s) => { if (d[s.key].length) filled++; }); });

    const s0 = label(days[0]), s1 = label(days[total - 1]);
    const openKey = idx >= 0 ? days[idx] : days[0];

    // week grid, Sunday first
    const first = parseDate(days[0]);
    const gridStart = addDays(first, -first.getDay());
    const last = parseDate(days[total - 1]);
    const gridEnd = addDays(last, 6 - last.getDay());
    let cells = '';
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
      const k = fmtDate(d);
      const lb = d.getDate() === 1 ? '1 ' + MON[d.getMonth()] : String(d.getDate());
      if (!days.includes(k)) { cells += '<div class="cell out">' + esc(lb) + '</div>'; continue; }
      const dd = day(k);
      const n = SLOTS.reduce((a, s) => a + dd[s.key].length, 0);
      const cls = 'cell' + (k === now.date ? ' today' : '');
      cells += '<a class="' + cls + '" href="#/day/' + k + '" aria-label="' + esc(label(k).wd + ' ' + label(k).date + ' ' + label(k).mon + (dd.place ? ', ' + dd.place : '') + ', ' + n + ' plans') + '">' +
        '<span class="cell-top"><span class="cell-date">' + esc(lb) + '</span></span>' +
        '<span class="cell-place" style="color:' + colorFor(dd.place, cmap) + '">' + esc(placeCode(dd.place)) + '</span>' +
        SLOTS.map((s) => '<span class="bar" style="background:' + heat(dd[s.key].length) + '"></span>').join('') +
        '<span class="cityline" style="background:' + (dd.place ? colorFor(dd.place, cmap) : 'transparent') + '"></span>' +
        '</a>';
    }

    const cities = Object.values(cmap);
    const legendCities = cities.length
      ? cities.map((c) => '<span class="chip"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</span>').join('')
      : '<span class="muted">Add a place to a day and it gets its own colour.</span>';

    const strip = days.map((k) => {
      const dd = day(k);
      return '<a class="strip-col' + (k === now.date ? ' today' : '') + '" href="#/day/' + k + '" aria-label="' + esc(label(k).wd + ' ' + label(k).date + ' ' + label(k).mon) + '">' +
        SLOTS.map((s) => '<span style="background:' + heat(dd[s.key].length) + '"></span>').join('') + '</a>';
    }).join('');

    app.innerHTML =
      '<header class="ov-head">' +
        '<div class="topline"><span class="eyebrow">' + esc(s0.date + ' ' + s0.mon + ' – ' + s1.date + ' ' + s1.mon + ' ' + s1.year) + '</span>' + syncBadge() + '</div>' +
        '<h1>' + esc(data.trip.title || 'Trip') + '</h1>' +
        '<div class="status"><strong>' + esc(status) + '</strong><span class="muted">' + filled + ' of ' + total * 3 + ' slots planned</span></div>' +
        '<div class="progress"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
        '<a class="btn primary wide" href="#/day/' + openKey + '">' + (idx >= 0 ? 'Open today' : 'Open day 1') + '</a>' +
      '</header>' +
      '<section class="card" aria-label="Calendar heatmap">' +
        '<div class="weekdays">' + WD.map((w) => '<span>' + w + '</span>').join('') + '</div>' +
        '<div class="grid">' + cells + '</div>' +
        '<div class="legend"><span>Bars: morning · afternoon · evening</span><span class="grow"></span><span>0</span>' +
          HEAT.map((h) => '<i style="background:' + h + '"></i>').join('') + '<span>3+</span></div>' +
      '</section>' +
      '<section class="card" aria-label="All days in a row">' +
        '<div class="card-title">Whole trip at a glance</div>' +
        '<div class="strip"><div class="strip-labels"><span>M</span><span>A</span><span>E</span></div><div class="strip-cols">' + strip + '</div></div>' +
        '<div class="chips">' + legendCities + '</div>' +
      '</section>';
  }

  function arcPoint(h) {
    const t = (Math.min(23, Math.max(6, h)) - 6) / 17;
    const a = Math.PI * (1 - t);
    return [170 + 150 * Math.cos(a), 175 - 150 * Math.sin(a)];
  }
  function arcPath(h1, h2) {
    const p = arcPoint(h1), q = arcPoint(h2);
    return 'M ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' A 150 150 0 0 1 ' + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
  }

  function renderDay(key) {
    const days = tripDays();
    const i = days.indexOf(key);
    const lb = label(key);
    const d = day(key);
    const now = nowInTrip();
    const isToday = key === now.date;
    const isPast = key < now.date;
    const cur = isToday ? slotIndexForHour(now.hour) : -1;
    const theme = isToday ? SLOTS[cur].key : 'neutral';
    document.body.className = 'day t-' + theme;
    const cmap = cityColors();
    const cityColor = colorFor(d.place, cmap);

    // sun arc
    let svg = '<svg class="arc" viewBox="0 0 340 200" role="img" aria-label="' + (isToday ? 'Current time ' + String(Math.floor(now.hour)).padStart(2, '0') + ':00, ' + SLOTS[cur].label : 'Morning, afternoon and evening') + '">' +
      '<path d="M 20 175 A 150 150 0 0 1 320 175" class="arc-track"/>';
    SLOTS.forEach((s, k) => {
      const mid = arcPoint((s.from + s.to) / 2);
      const lx = 170 + (mid[0] - 170) * 0.7, ly = 175 - (175 - mid[1]) * 0.7 + 4;
      const active = cur === k || cur < 0;
      svg += '<path d="' + arcPath(s.from + 0.25, s.to - 0.25) + '" stroke="' + s.color + '" stroke-width="' + (cur === k ? 10 : 6) + '" opacity="' + (active ? 1 : 0.5) + '" class="arc-seg"/>' +
        '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" class="arc-label">' + s.label + '</text>';
    });
    svg += '<line x1="10" y1="175" x2="330" y2="175" class="arc-horizon"/>' +
      '<text x="20" y="194" class="arc-time">6:00</text><text x="320" y="194" class="arc-time">23:00</text>';
    if (isToday) {
      const p = arcPoint(now.hour);
      const hh = String(Math.floor(now.hour)).padStart(2, '0') + ':' + String(Math.round((now.hour % 1) * 60)).padStart(2, '0');
      svg += '<text x="170" y="194" class="arc-time">Now ' + hh + '</text>';
      if (cur === 2) {
        svg += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="15" fill="#F3EFE6"/>' +
          '<circle cx="' + (p[0] + 7).toFixed(1) + '" cy="' + (p[1] - 5).toFixed(1) + '" r="13" class="moon-cut"/>';
      } else {
        svg += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="24" fill="#F2B544" opacity="0.25"/>' +
          '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="14" fill="#F2A33A"/>';
      }
    } else {
      svg += '<text x="170" y="194" class="arc-time">' + (isPast ? 'Past day' : (now.date < days[0] && i === 0 ? 'First day' : 'Upcoming')) + '</text>';
    }
    svg += '</svg>';

    // location card
    let place;
    if (ui.editPlace) {
      const known = Object.values(cmap).map((c) => '<option value="' + esc(c.name) + '">').join('');
      place = '<form class="card place-card" data-form="place">' +
        '<label>Place / city<input name="place" list="places" value="' + esc(d.place) + '" placeholder="e.g. Kochi" autocomplete="off"></label>' +
        '<datalist id="places">' + known + '</datalist>' +
        '<label>Staying at<input name="stay" value="' + esc(d.stay) + '" placeholder="Hotel, home or address" autocomplete="off"></label>' +
        '<label class="check"><input type="checkbox" name="forward"> Use the same place for the following empty days</label>' +
        '<div class="actions"><span class="grow"></span><button type="button" class="ghost" data-action="place-cancel">Cancel</button><button class="primary">Save</button></div>' +
        '</form>';
    } else {
      place = '<section class="card place-card">' +
        '<div class="place-row"><span class="icon" style="color:' + cityColor + '">' + ICON.pin + '</span>' +
          (d.place ? '<a class="place-name" href="' + mapsUrl(d.place) + '" target="_blank" rel="noopener" style="color:' + cityColor + '">' + esc(d.place) + '</a>' : '<span class="muted">No place yet</span>') +
          '<span class="grow"></span><button class="icon-btn" data-action="place-edit" aria-label="Edit place and stay">' + ICON.edit + '</button></div>' +
        '<div class="place-row"><span class="icon">' + ICON.bed + '</span>' +
          (d.stay ? '<a href="' + mapsUrl(d.stay + (d.place ? ', ' + d.place : '')) + '" target="_blank" rel="noopener">' + esc(d.stay) + '</a>' : '<span class="muted">Where are you staying?</span>') + '</div>' +
        '</section>';
    }

    // slot cards
    const slotsHtml = SLOTS.map((s, k) => {
      const items = d[s.key].map(itemObj);
      let tag = '';
      if (isToday) {
        if (k === cur) tag = '<span class="tag now">Now</span>';
        else if (k === cur + 1) tag = '<span class="tag">Next</span>';
        else if (k < cur) tag = '<span class="tag">Done</span>';
      }
      const list = items.map((it, j) => {
        const id = it.id || String(j);
        if (ui.editing && ui.editing.slot === s.key && ui.editing.id === id) {
          return '<li><form class="item-form" data-form="edit" data-slot="' + s.key + '" data-id="' + esc(id) + '">' +
            '<input name="text" value="' + esc(it.text) + '" aria-label="What" required autocomplete="off">' +
            '<input name="where" value="' + esc(it.where || '') + '" placeholder="Where? (optional)" aria-label="Where" autocomplete="off">' +
            '<div class="actions"><button type="button" class="danger" data-action="item-delete" data-slot="' + s.key + '" data-id="' + esc(id) + '">Delete</button><span class="grow"></span>' +
            '<button type="button" class="ghost" data-action="item-cancel">Cancel</button><button class="primary">Save</button></div></form></li>';
        }
        return '<li class="item"><button class="item-text" data-action="item-edit" data-slot="' + s.key + '" data-id="' + esc(id) + '">' + esc(it.text) + '</button>' +
          (it.where ? '<a class="where" href="' + mapsUrl(it.where + (d.place ? ', ' + d.place : '')) + '" target="_blank" rel="noopener">' + ICON.pin + '<span>' + esc(it.where) + '</span></a>' : '') + '</li>';
      }).join('');
      const adding = ui.adding === s.key
        ? '<form class="item-form" data-form="add" data-slot="' + s.key + '">' +
          '<input name="text" placeholder="What are you doing?" aria-label="What" required autocomplete="off">' +
          '<input name="where" placeholder="Where? (optional)" aria-label="Where" autocomplete="off">' +
          '<div class="actions"><span class="grow"></span><button type="button" class="ghost" data-action="add-cancel">Cancel</button><button class="primary">Add</button></div></form>'
        : '<button class="add" data-action="add" data-slot="' + s.key + '">' + ICON.plus + '<span>' + (items.length ? 'Add' : 'Free · add something') + '</span></button>';
      return '<section class="card slot' + (k === cur ? ' current' : '') + (isToday && k < cur ? ' done' : '') + '">' +
        '<div class="slot-head"><h2><i style="background:' + s.color + '"></i>' + s.label + '</h2><span class="muted small">' + s.range + '</span><span class="grow"></span>' + tag + '</div>' +
        (list ? '<ul>' + list + '</ul>' : '') + adding + '</section>';
    }).join('');

    app.innerHTML =
      '<header class="day-head">' +
        '<a class="icon-btn" href="#/" aria-label="Back to overview">' + ICON.back + '</a>' +
        '<div class="day-title"><h1>' + esc(lb.wd + ' ' + lb.date + ' ' + lb.mon) + '</h1>' +
          '<div class="muted small">Day ' + (i + 1) + ' of ' + days.length + (isToday ? ' · Today' : '') + '</div></div>' +
        '<div class="nav">' +
          (i > 0 ? '<a class="icon-btn" href="#/day/' + days[i - 1] + '" aria-label="Previous day">' + ICON.prev + '</a>' : '<span class="icon-btn disabled" aria-hidden="true">' + ICON.prev + '</span>') +
          (i < days.length - 1 ? '<a class="icon-btn" href="#/day/' + days[i + 1] + '" aria-label="Next day">' + ICON.next + '</a>' : '<span class="icon-btn disabled" aria-hidden="true">' + ICON.next + '</span>') +
        '</div>' +
      '</header>' +
      place + svg + slotsHtml +
      '<div class="foot">' + syncBadge() + '</div>';

    const focus = app.querySelector('form [name="text"], form[data-form="place"] [name="place"]');
    if (focus) focus.focus();
  }

  // ---------- events ----------
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    const key = route().key;
    if (a === 'settings') return openSettings();
    if (a === 'add') { ui = { editing: null, adding: b.dataset.slot, editPlace: false }; return render(); }
    if (a === 'add-cancel' || a === 'item-cancel' || a === 'place-cancel') { ui = { editing: null, adding: null, editPlace: false }; return render(); }
    if (a === 'item-edit') { ui = { editing: { slot: b.dataset.slot, id: b.dataset.id }, adding: null, editPlace: false }; return render(); }
    if (a === 'place-edit') { ui = { editing: null, adding: null, editPlace: true }; return render(); }
    if (a === 'item-delete') {
      const slot = b.dataset.slot, id = b.dataset.id;
      ui.editing = null;
      change((dd) => {
        const list = ensureDay(dd, key)[slot];
        const j = list.findIndex((it, n) => (itemObj(it).id || String(n)) === id);
        if (j >= 0) list.splice(j, 1);
      }, 'Remove item on ' + key);
    }
  });

  app.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const key = route().key;
    const fd = new FormData(f);
    const text = String(fd.get('text') || '').trim();
    const where = String(fd.get('where') || '').trim();
    const kind = f.dataset.form;
    if (kind === 'add') {
      if (!text) return;
      const slot = f.dataset.slot;
      const item = { id: uid(), text };
      if (where) item.where = where;
      ui.adding = slot; // keep the form open for quick entry of several items
      change((dd) => { ensureDay(dd, key)[slot].push(Object.assign({}, item)); }, 'Add "' + text + '" on ' + key);
    } else if (kind === 'edit') {
      if (!text) return;
      const slot = f.dataset.slot, id = f.dataset.id;
      ui.editing = null;
      change((dd) => {
        const list = ensureDay(dd, key)[slot];
        const j = list.findIndex((it, n) => (itemObj(it).id || String(n)) === id);
        if (j < 0) return;
        const it = Object.assign({}, itemObj(list[j]), { text });
        if (!it.id) it.id = uid();
        if (where) it.where = where; else delete it.where;
        list[j] = it;
      }, 'Edit item on ' + key);
    } else if (kind === 'place') {
      const placeV = String(fd.get('place') || '').trim();
      const stayV = String(fd.get('stay') || '').trim();
      const forward = !!fd.get('forward');
      const days = tripDays();
      ui.editPlace = false;
      change((dd) => {
        const apply = (k) => { const d = ensureDay(dd, k); if (placeV) d.place = placeV; else delete d.place; if (stayV) d.stay = stayV; else delete d.stay; };
        apply(key);
        if (forward) {
          for (let n = days.indexOf(key) + 1; n < days.length; n++) {
            const ex = dd.days[days[n]];
            if (ex && ex.place) break;
            apply(days[n]);
          }
        }
      }, 'Update place on ' + key);
    }
  });

  app.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (ui.adding || ui.editing || ui.editPlace)) { ui = { editing: null, adding: null, editPlace: false }; render(); }
  });

  // ---------- settings dialog ----------
  const dlg = document.getElementById('settings');
  const form = document.getElementById('settings-form');
  function openSettings() {
    ['token', 'owner', 'repo', 'branch', 'path'].forEach((k) => { form.elements[k].value = cfg[k] || ''; });
    document.getElementById('settings-status').textContent = hasGitHub() ? 'Connected settings are stored on this device only.' : '';
    dlg.showModal();
  }
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'settings-cancel') dlg.close();
    if (a === 'export') {
      const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'trip.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    if (a === 'settings-save') {
      const st = document.getElementById('settings-status');
      cfg = {
        token: form.elements.token.value.trim(), owner: form.elements.owner.value.trim(), repo: form.elements.repo.value.trim(),
        branch: form.elements.branch.value.trim() || 'main', path: form.elements.path.value.trim() || 'trip.json'
      };
      saveCfg();
      if (!hasGitHub()) { syncState = 'local'; dlg.close(); render(); return; }
      st.textContent = 'Connecting…';
      try {
        const r = await ghGet();
        let local = null;
        try { local = JSON.parse(localStorage.getItem(LOCAL_KEY)); } catch (err) { local = null; }
        data = r.data;
        syncState = 'saved';
        dlg.close();
        render();
        toast('Connected. Edits now save to GitHub.');
        if (local && local.data && Object.keys(local.data.days || {}).length && confirm('Upload the edits you made on this device to GitHub? (This replaces the plan days you edited here.)')) {
          change((dd) => { Object.assign(ensureDays(dd), local.data.days); }, 'Upload edits from device');
          localStorage.removeItem(LOCAL_KEY);
        }
      } catch (err) {
        st.textContent = err.message + '. Check the token has Contents read & write access to this repository.';
      }
    }
  });
  function ensureDays(dd) { if (!dd.days) dd.days = {}; return dd.days; }

  // ---------- toast ----------
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  // ---------- start ----------
  window.addEventListener('hashchange', () => { ui = { editing: null, adding: null, editPlace: false }; render(); window.scrollTo(0, 0); });
  // Refresh "now" (sun position, today highlight) every minute when idle.
  setInterval(() => { if (!ui.adding && !ui.editing && !ui.editPlace && !dlg.open) render(); }, 60000);

  loadData().then((d) => { data = d; if (!syncState) syncState = hasGitHub() ? 'saved' : ''; render(); })
    .catch((e) => { app.innerHTML = '<p class="loading">' + esc(e.message) + '</p>'; });
})();
