/* India trip planner: heatmap overview + sun-dial day view.
   Data lives in trip.json. Edits are saved to GitHub (Contents API) when a
   token is configured, otherwise to this browser's localStorage. */
(function () {
  'use strict';

  // ---------- constants ----------
  const CFG_KEY = 'indiatrip.cfg';
  const LOCAL_KEY = 'indiatrip.local';
  const SLOTS = [
    { key: 'morning', label: 'Morning', range: '6 – 12', from: 6, to: 12 },
    { key: 'afternoon', label: 'Afternoon', range: '12 – 17', from: 12, to: 17 },
    { key: 'evening', label: 'Evening', range: '17 – 23', from: 17, to: 23 }
  ];
  // Heat scale from the palette, light to dark: mint, seafoam, apricot, orchid.
  const HEAT = ['#E4EEEA', '#B8D8D0', '#E9A178', '#8E3B76'];
  // City colours: palette-friendly and readable on white (4.5:1 or better).
  const CITY_COLORS = ['#8E3B76', '#2C7466', '#A4552A', '#5B3A8E', '#A93F63', '#33658F', '#5E7A2C', '#3B1F3A'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FLOWER = '<svg class="flower" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.2" r="4.6"/><circle cx="17.5" cy="10.2" r="4.6"/><circle cx="15.4" cy="16.7" r="4.6"/><circle cx="8.6" cy="16.7" r="4.6"/><circle cx="6.5" cy="10.2" r="4.6"/><circle class="flower-eye" cx="12" cy="12" r="2.3"/></svg>';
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
  let ui = blankUi();
  let saveQueue = Promise.resolve();
  let syncState = '';       // '', 'saving', 'saved', 'error', 'local'
  let lastKey = null;       // last day opened, for the morph back to the grid
  let navDir = '';          // 'next' | 'prev' when stepping between days

  const app = document.getElementById('app');
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function blankUi() { return { editing: null, adding: null, editPlace: false, justAdded: null }; }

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
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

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
    return c ? c.color : '#8C7A8A';
  }
  // Short metro-style code for small cells: "Kochi" -> "KOC", "Nuwara Eliya" -> "NEL".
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
    const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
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
          if (!ui.adding && !ui.editing && !ui.editPlace) render(); else updateSync();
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
    document.querySelectorAll('.sync').forEach((el) => { el.outerHTML = syncBadge(); });
  }

  function render(opts) {
    if (!data) return;
    const enter = !!(opts && opts.enter) && !reducedMotion();
    const r = route();
    app.classList.toggle('enter', enter);
    if (r.view === 'day') renderDay(r.key, enter); else renderOverview(enter);
    ui.justAdded = null;
  }

  function renderOverview(enter) {
    document.body.className = 'overview';
    const days = tripDays();
    const total = days.length;
    const now = nowInTrip();
    const cmap = cityColors();
    const idx = days.indexOf(now.date);
    let statusHtml, pct;
    if (idx >= 0) { statusHtml = 'Day <b data-count="' + (idx + 1) + '">' + (idx + 1) + '</b> <span>of ' + total + '</span>'; pct = ((idx + 1) / total) * 100; }
    else if (now.date < days[0]) { const n = diffDays(now.date, days[0]); statusHtml = '<b data-count="' + n + '">' + n + '</b> <span>' + (n === 1 ? 'day' : 'days') + ' to go</span>'; pct = 0; }
    else { statusHtml = 'Trip <b>complete</b>'; pct = 100; }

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
    let n = 0;
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1), n++) {
      const k = fmtDate(d);
      const lb = d.getDate() === 1 ? '1 ' + MON[d.getMonth()] : String(d.getDate());
      const delay = 'style="--i:' + (2 + n * 0.6).toFixed(1) + '"';
      if (!days.includes(k)) { cells += '<div class="cell out anim" ' + delay + '>' + esc(lb) + '</div>'; continue; }
      const dd = day(k);
      const cnt = SLOTS.reduce((a, s) => a + dd[s.key].length, 0);
      const isToday = k === now.date;
      const vt = k === lastKey ? ' style="view-transition-name:daytitle"' : '';
      cells += '<a class="cell anim' + (isToday ? ' today' : '') + '" ' + delay + ' href="#/day/' + k + '" data-key="' + k + '" aria-label="' + esc(label(k).wd + ' ' + label(k).date + ' ' + label(k).mon + (dd.place ? ', ' + dd.place : '') + ', ' + cnt + ' plans') + '">' +
        '<span class="cell-top"><span class="cell-date"' + vt + '>' + esc(lb) + '</span>' + (isToday ? FLOWER : '') + '</span>' +
        '<span class="cell-place" style="color:' + colorFor(dd.place, cmap) + '">' + esc(placeCode(dd.place)) + '</span>' +
        SLOTS.map((s, j) => '<span class="bar" style="background:' + heat(dd[s.key].length) + ';--j:' + j + '"></span>').join('') +
        '<span class="cityline" style="background:' + (dd.place ? colorFor(dd.place, cmap) : 'transparent') + '"></span>' +
        '</a>';
    }

    const cities = Object.values(cmap);
    const legendCities = cities.length
      ? cities.map((c) => '<span class="chip"><i style="background:' + c.color + '"></i>' + esc(c.name) + '</span>').join('')
      : '<span class="muted">Add a place to a day and it gets its own colour.</span>';

    const strip = days.map((k, j) => {
      const dd = day(k);
      return '<a class="strip-col' + (k === now.date ? ' today' : '') + '" style="--i:' + (j * 0.5).toFixed(1) + '" href="#/day/' + k + '" data-key="' + k + '" aria-label="' + esc(label(k).wd + ' ' + label(k).date + ' ' + label(k).mon) + '">' +
        SLOTS.map((s) => '<span style="background:' + heat(dd[s.key].length) + '"></span>').join('') + '</a>';
    }).join('');

    app.innerHTML =
      '<header class="hero anim" style="--i:0">' +
        '<div class="hero-arch" aria-hidden="true">' + FLOWER + '</div>' +
        '<div class="topline"><span class="eyebrow">' + esc(s0.date + ' ' + s0.mon + ' – ' + s1.date + ' ' + s1.mon + ' ' + s1.year) + '</span>' + syncBadge() + '</div>' +
        '<h1>' + esc(data.trip.title || 'Trip') + '</h1>' +
        '<div class="hero-stat">' + statusHtml + '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
        '<div class="hero-foot"><span>' + filled + ' of ' + total * 3 + ' slots planned</span><span>' + cities.length + (cities.length === 1 ? ' place' : ' places') + '</span></div>' +
        '<a class="btn apricot wide" href="#/day/' + openKey + '" data-key="' + openKey + '">' + (idx >= 0 ? 'Open today' : 'Open day 1') + '</a>' +
      '</header>' +
      '<section class="band anim" style="--i:1" aria-label="Calendar heatmap">' +
        '<div class="weekdays">' + WD.map((w) => '<span>' + w + '</span>').join('') + '</div>' +
        '<div class="grid">' + cells + '</div>' +
        '<div class="legend"><span>Bars: morning · afternoon · evening</span><span class="grow"></span><span>0</span>' +
          HEAT.map((h) => '<i style="background:' + h + '"></i>').join('') + '<span>3+</span></div>' +
      '</section>' +
      '<section class="card anim" style="--i:14" aria-label="All days in a row">' +
        '<div class="card-title">Whole trip at a glance</div>' +
        '<div class="strip"><div class="strip-labels"><span>M</span><span>A</span><span>E</span></div><div class="strip-cols">' + strip + '</div></div>' +
        '<div class="chips">' + legendCities + '</div>' +
      '</section>';

    if (enter) countUp();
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

  function renderDay(key, enter) {
    lastKey = key;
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

    // ---- sky arch with the sun dial ----
    const hh = String(Math.floor(now.hour)).padStart(2, '0') + ':' + String(Math.floor((now.hour % 1) * 60)).padStart(2, '0');
    let svg = '<svg class="arc" viewBox="0 0 340 200" role="img" aria-label="' + (isToday ? 'Current time ' + hh + ', ' + SLOTS[cur].label : 'Morning, afternoon and evening') + '">' +
      '<defs><mask id="moonmask"><circle r="15" fill="#fff"/><circle cx="7" cy="-5" r="13" fill="#000"/></mask></defs>';
    if (cur === 2) {
      [[60, 40], [120, 22], [250, 30], [300, 70], [40, 95], [205, 52], [95, 58]].forEach((s, k) => {
        svg += '<circle class="star" cx="' + s[0] + '" cy="' + s[1] + '" r="' + (k % 3 === 0 ? 1.6 : 1.1) + '" style="--k:' + k + '"/>';
      });
    }
    SLOTS.forEach((s, k) => {
      const mid = arcPoint((s.from + s.to) / 2);
      const lx = 170 + (mid[0] - 170) * 0.7, ly = 175 - (175 - mid[1]) * 0.7 + 4;
      const cls = 'arc-seg seg-' + s.key + (cur === k ? ' current' : '') + (cur >= 0 && cur !== k ? ' dim' : '');
      svg += '<path pathLength="1" d="' + arcPath(s.from + 0.25, s.to - 0.25) + '" class="' + cls + '" style="--k:' + k + '"/>' +
        '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" class="arc-label">' + s.label + '</text>';
    });
    svg += '<line x1="10" y1="175" x2="330" y2="175" class="arc-horizon"/>' +
      '<text x="20" y="194" class="arc-time">6:00</text><text x="320" y="194" class="arc-time">23:00</text>';
    if (isToday) {
      const p = arcPoint(now.hour);
      svg += '<text x="170" y="194" class="arc-time strong">Now ' + hh + '</text>' +
        '<g class="sun" data-hour="' + now.hour.toFixed(3) + '" transform="translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')">' +
        (cur === 2
          ? '<circle class="moon-glow" r="24"/><circle class="moon" r="15" mask="url(#moonmask)"/>'
          : '<circle class="sun-glow" r="26"/><circle class="sun-core" r="14"/>') +
        '</g>';
    } else {
      svg += '<text x="170" y="194" class="arc-time strong">' + (isPast ? 'Past day' : (now.date < days[0] && i === 0 ? 'First day' : 'Upcoming')) + '</text>';
    }
    svg += '</svg>';

    // ---- location card ----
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
      place = '<section class="card place-card anim" style="--i:1">' +
        '<div class="place-row"><span class="pin-dot" style="background:' + cityColor + '">' + ICON.pin + '</span>' +
          (d.place ? '<a class="place-name" href="' + mapsUrl(d.place) + '" target="_blank" rel="noopener">' + esc(d.place) + '</a>' : '<span class="muted">No place yet</span>') +
          '<span class="grow"></span><button class="icon-btn" data-action="place-edit" aria-label="Edit place and stay">' + ICON.edit + '</button></div>' +
        '<div class="place-row stay"><span class="icon">' + ICON.bed + '</span>' +
          (d.stay ? '<a href="' + mapsUrl(d.stay + (d.place ? ', ' + d.place : '')) + '" target="_blank" rel="noopener">' + esc(d.stay) + '</a>' : '<span class="muted">Where are you staying?</span>') + '</div>' +
        '</section>';
    }

    // ---- slot cards ----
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
        return '<li class="item' + (ui.justAdded === id ? ' pop' : '') + '" data-id="' + esc(id) + '"><button class="item-text" data-action="item-edit" data-slot="' + s.key + '" data-id="' + esc(id) + '">' + esc(it.text) + '</button>' +
          (it.where ? '<a class="where" href="' + mapsUrl(it.where + (d.place ? ', ' + d.place : '')) + '" target="_blank" rel="noopener">' + ICON.pin + '<span>' + esc(it.where) + '</span></a>' : '') + '</li>';
      }).join('');
      const adding = ui.adding === s.key
        ? '<form class="item-form" data-form="add" data-slot="' + s.key + '">' +
          '<input name="text" placeholder="What are you doing?" aria-label="What" required autocomplete="off">' +
          '<input name="where" placeholder="Where? (optional)" aria-label="Where" autocomplete="off">' +
          '<div class="actions"><span class="grow"></span><button type="button" class="ghost" data-action="add-cancel">Done</button><button class="primary apricot">Add</button></div></form>'
        : '<button class="add" data-action="add" data-slot="' + s.key + '">' + ICON.plus + '<span>' + (items.length ? 'Add' : 'Free · add something') + '</span></button>';
      return '<section class="card slot anim slot-' + s.key + (k === cur ? ' current' : '') + (isToday && k < cur ? ' done' : '') + '" style="--i:' + (3 + k) + '">' +
        '<div class="slot-head"><h2><i></i>' + s.label + '</h2><span class="muted small">' + s.range + '</span><span class="grow"></span>' + tag + '</div>' +
        (list ? '<ul>' + list + '</ul>' : '') + adding + '</section>';
    }).join('');

    app.innerHTML =
      '<header class="day-head anim" style="--i:0">' +
        '<a class="icon-btn" href="#/" aria-label="Back to overview">' + ICON.back + '</a>' +
        '<div class="day-title"><h1 style="view-transition-name:daytitle">' + esc(lb.wd + ' ' + lb.date + ' ' + lb.mon) + '</h1>' +
          '<div class="muted small">Day ' + (i + 1) + ' of ' + days.length + (isToday ? ' · Today' : '') + '</div></div>' +
        '<div class="nav">' +
          (i > 0 ? '<a class="icon-btn" href="#/day/' + days[i - 1] + '" data-dir="prev" aria-label="Previous day">' + ICON.prev + '</a>' : '<span class="icon-btn disabled" aria-hidden="true">' + ICON.prev + '</span>') +
          (i < days.length - 1 ? '<a class="icon-btn" href="#/day/' + days[i + 1] + '" data-dir="next" aria-label="Next day">' + ICON.next + '</a>' : '<span class="icon-btn disabled" aria-hidden="true">' + ICON.next + '</span>') +
        '</div>' +
      '</header>' +
      place +
      '<section class="sky anim" style="--i:2">' + svg + '</section>' +
      slotsHtml +
      '<div class="foot">' + syncBadge() + '</div>';

    if (enter && isToday) animateSun(now.hour);
    const focus = app.querySelector('form [name="text"], form[data-form="place"] [name="place"]');
    if (focus) focus.focus({ preventScroll: !ui.editPlace && !ui.adding && !ui.editing });
  }

  // ---------- animations ----------
  function countUp() {
    app.querySelectorAll('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count);
      const t0 = performance.now(), dur = 900;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        el.textContent = Math.round(to * easeOut(p));
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    });
  }
  // The sun rises from 6:00 and travels along the arc to the current time.
  function animateSun(target) {
    const g = app.querySelector('.sun');
    if (!g) return;
    const from = 6, t0 = performance.now() + 450, dur = 1500;
    const place = (h) => { const p = arcPoint(h); g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')'); };
    place(from);
    const step = (t) => {
      const p = Math.max(0, Math.min(1, (t - t0) / dur));
      place(from + (target - from) * easeOut(p));
      if (p < 1 && g.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- events ----------
  app.addEventListener('click', (e) => {
    // Remember which day cell was tapped so its date morphs into the day title.
    const link = e.target.closest('a[data-key]');
    if (link) {
      app.querySelectorAll('[style*="daytitle"]').forEach((el) => { el.style.viewTransitionName = ''; });
      const target = app.querySelector('a.cell[data-key="' + link.dataset.key + '"] .cell-date');
      if (target) target.style.viewTransitionName = 'daytitle';
    }
    const dirLink = e.target.closest('[data-dir]');
    if (dirLink) navDir = dirLink.dataset.dir;

    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    const key = route().key;
    if (a === 'settings') return openSettings();
    if (a === 'add') { ui = blankUi(); ui.adding = b.dataset.slot; return render(); }
    if (a === 'add-cancel' || a === 'item-cancel' || a === 'place-cancel') { ui = blankUi(); return render(); }
    if (a === 'item-edit') { ui = blankUi(); ui.editing = { slot: b.dataset.slot, id: b.dataset.id }; return render(); }
    if (a === 'place-edit') { ui = blankUi(); ui.editPlace = true; return render(); }
    if (a === 'item-delete') {
      const slot = b.dataset.slot, id = b.dataset.id;
      const li = b.closest('li');
      const doDelete = () => {
        ui.editing = null;
        change((dd) => {
          const list = ensureDay(dd, key)[slot];
          const j = list.findIndex((it, n) => (itemObj(it).id || String(n)) === id);
          if (j >= 0) list.splice(j, 1);
        }, 'Remove item on ' + key);
      };
      if (li && !reducedMotion()) { li.classList.add('leaving'); setTimeout(doDelete, 260); } else doDelete();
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
      ui.justAdded = item.id;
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
    if (e.key === 'Escape' && (ui.adding || ui.editing || ui.editPlace)) { ui = blankUi(); render(); }
  });

  // Swipe left / right on a day to move between days.
  let touch = null;
  app.addEventListener('touchstart', (e) => {
    if (route().view !== 'day' || e.touches.length !== 1 || e.target.closest('input, form')) { touch = null; return; }
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  app.addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    const quick = Date.now() - touch.t < 600;
    touch = null;
    if (!quick || Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    const days = tripDays(), i = days.indexOf(route().key);
    const j = dx < 0 ? i + 1 : i - 1;
    if (j < 0 || j >= days.length) return;
    navDir = dx < 0 ? 'next' : 'prev';
    location.hash = '#/day/' + days[j];
  }, { passive: true });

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
          change((dd) => { if (!dd.days) dd.days = {}; Object.assign(dd.days, local.data.days); }, 'Upload edits from device');
          localStorage.removeItem(LOCAL_KEY);
        }
      } catch (err) {
        st.textContent = err.message + '. Check the token has Contents read & write access to this repository.';
      }
    }
  });

  // ---------- toast ----------
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  // ---------- navigation with view transitions ----------
  window.addEventListener('hashchange', () => {
    ui = blankUi();
    const doRender = () => { render({ enter: true }); window.scrollTo(0, 0); };
    const root = document.documentElement;
    if (document.startViewTransition && !reducedMotion()) {
      root.dataset.dir = navDir || (route().view === 'day' ? 'in' : 'out');
      const t = document.startViewTransition(doRender);
      t.ready.catch(() => {});
      t.finished.catch(() => {}).finally(() => { delete root.dataset.dir; });
    } else {
      doRender();
    }
    navDir = '';
  });
  // Refresh "now" (sun position, today highlight) every minute when idle.
  setInterval(() => { if (!ui.adding && !ui.editing && !ui.editPlace && !dlg.open && !document.hidden) render(); }, 60000);

  loadData().then((d) => { data = d; if (!syncState) syncState = hasGitHub() ? 'saved' : ''; render({ enter: true }); })
    .catch((e) => { app.innerHTML = '<p class="loading">' + esc(e.message) + '</p>'; });
})();
