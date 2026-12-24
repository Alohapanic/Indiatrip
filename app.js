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
  const STAR = '<svg class="star-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
  const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    bed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    plane: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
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
  // View-only mode for family: open the site with ?view (remembered on that device,
  // so an installed app stays view-only). ?edit switches back.
  const qs = new URLSearchParams(location.search);
  if (qs.has('view')) localStorage.setItem('indiatrip.view', '1');
  if (qs.has('edit')) localStorage.removeItem('indiatrip.view');
  const VIEW = localStorage.getItem('indiatrip.view') === '1';
  if (VIEW) document.documentElement.classList.add('viewonly');
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function blankUi() { return { editing: null, adding: null, editPlace: false, addingNote: false, addingExtra: false, editingExtra: null, justAdded: null, starPop: false, passError: '' }; }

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

  // "Now" on this device: its own clock and time zone, which phones switch
  // automatically while travelling. Item times are converted into it.
  const deviceTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
  function nowInTrip() {
    const n = new Date();
    return { date: fmtDate(n), hour: n.getHours() + n.getMinutes() / 60 };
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
  function keyLabel(key) { if (key === 'pre') return 'Before the trip'; const l = label(key); return l.wd + ' ' + l.date + ' ' + l.mon; }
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
    if (VIEW) {
      const res = await fetch('trip.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load trip.json');
      return res.json();
    }
    if (hasGitHub()) {
      try { const r = await ghGet(); syncState = 'saved'; return r.data; }
      catch (e) { lastError = e.status === 401 ? 'GitHub token rejected' : 'Couldn’t reach GitHub'; syncState = 'error'; }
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
    const push = () => {
    syncState = 'saving';
    updateSync();
    saveQueue = saveQueue.then(async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const latest = await ghGet();
          mutate(latest.data);
          await ghPut(latest.data, latest.sha, message);
          const vaultChanged = (data.vault && data.vault.ct) !== (latest.data.vault && latest.data.vault.ct);
          data = latest.data;
          syncState = 'saved';
          if (vaultChanged) await openVault(); else setTimeout(inboxTick, 0);
          savedOk();
          return;
        } catch (e) {
          if ((e.status === 409 || e.status === 422) && attempt < 2) continue;
          saveFailed(push, e);
          return;
        }
      }
    });
    };
    push();
  }

  // ---------- failed saves: shown as a pulsing alert, retried on tap ----------
  let failed = [];
  let lastError = '';
  function savedOk() {
    if (failed.length) { const again = failed; failed = []; again.forEach((p) => p()); return; }
    syncState = 'saved';
    if (idle()) render(); else updateSync();
  }
  function saveFailed(push, e) {
    if (failed.indexOf(push) < 0) failed.push(push);
    lastError = e && e.status === 401 ? 'GitHub token rejected' : e && e.status ? 'GitHub error ' + e.status : 'No connection';
    syncState = 'error';
    updateSync();
  }
  // Retry by itself: every 20 seconds while something is unsaved, and when the phone reconnects.
  setInterval(() => { if (failed.length && navigator.onLine !== false) retrySaves(); }, 20000);
  window.addEventListener('online', () => { if (failed.length) retrySaves(); });
  function retrySaves() {
    if (!failed.length) { location.reload(); return; }
    const again = failed; failed = [];
    again.forEach((p) => p());
  }
  function updateAlert() {
    let el = document.getElementById('save-alert');
    if (!el) {
      el = document.createElement('button');
      el.id = 'save-alert';
      el.type = 'button';
      el.addEventListener('click', retrySaves);
      document.body.appendChild(el);
    }
    const show = syncState === 'error';
    el.hidden = !show;
    if (show) { el.innerHTML = ICON.alert + '<span>Not saved</span>'; el.title = lastError; el.setAttribute('aria-label', 'Not saved: ' + lastError + '. Retrying automatically.'); }
  }

  // ---------- expenses (encrypted with a family passphrase) ----------
  // trip.json holds them in `vault` as AES-GCM ciphertext; without the passphrase
  // nobody can read amounts. Decrypted shape:
  //   { items: { 'YYYY-MM-DD|itemId': { amt, cur, cat } },
  //     extras: { 'YYYY-MM-DD': [ { id, text, amt, cur, cat } ] } }
  const PASS_KEY = 'indiatrip.pass';
  const RATES_KEY = 'indiatrip.rates';
  const HOME = 'AUD';
  const CURS = {
    INR: { sym: '₹', locale: 'en-IN', label: 'INR' },
    AUD: { sym: 'A$', locale: 'en-AU', label: 'AUD' },
    LKR: { sym: 'Rs ', locale: 'en-LK', label: 'LKR' }
  };
  const CATS = [
    { key: 'food', label: 'Food', color: '#E9A178' },
    { key: 'transport', label: 'Transport', color: '#2C7466' },
    { key: 'stay', label: 'Stay', color: '#8E3B76' },
    { key: 'activities', label: 'Tickets & activities', color: '#5B3A8E' },
    { key: 'shopping', label: 'Shopping', color: '#A93F63' },
    { key: 'gifts', label: 'Gifts', color: '#C9733F' },
    { key: 'sweets', label: 'Sweets', color: '#E07B91' },
    { key: 'health', label: 'Health', color: '#4F8FB0' },
    { key: 'other', label: 'Other', color: '#8C7A8A' }
  ];
  const catOf = (k) => CATS.find((c) => c.key === k) || CATS[CATS.length - 1];
  let exp = null;            // decrypted expenses, or null when locked / not set up
  let expState = 'none';     // 'none' (no vault, no passphrase), 'locked', 'open'

  const emptyExp = () => ({ items: {}, extras: {} });
  function b64(bytes) { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s); }
  function unb64(s) { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  const keyCache = {};
  async function deriveKey(pass, saltB64) {
    const ck = saltB64 + '|' + pass;
    if (keyCache[ck]) return keyCache[ck];
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    keyCache[ck] = key;
    return key;
  }
  async function encryptExp(obj, pass, saltB64) {
    const salt = saltB64 || b64(crypto.getRandomValues(new Uint8Array(16)));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { v: 1, salt, iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  }
  async function decryptExp(vault, pass) {
    const key = await deriveKey(pass, vault.salt);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.ct));
    const o = JSON.parse(new TextDecoder().decode(pt));
    return { items: o.items || {}, extras: o.extras || {}, inboxPriv: o.inboxPriv || null };
  }
  async function openVault() {
    if (VIEW) { exp = null; expState = 'none'; return; }
    const pass = localStorage.getItem(PASS_KEY);
    if (!data.vault) { exp = pass ? emptyExp() : null; expState = pass ? 'open' : 'none'; return; }
    if (!pass) { exp = null; expState = 'locked'; return; }
    try { exp = await decryptExp(data.vault, pass); expState = 'open'; setTimeout(inboxTick, 0); }
    catch (e) { exp = null; expState = 'locked'; }
  }

  // Save an expenses change: replayed on the freshest copy, then re-encrypted.
  function changeExpenses(mut, message, topMut) {
    const pass = localStorage.getItem(PASS_KEY);
    if (!pass || !exp) return;
    mut(exp);
    render();
    const persist = async (target) => {
      const cur = target.vault ? await decryptExp(target.vault, pass) : emptyExp();
      mut(cur);
      if (topMut) await topMut(target, cur);
      target.vault = await encryptExp(cur, pass, target.vault ? target.vault.salt : null);
      return cur;
    };
    if (!hasGitHub()) {
      saveQueue = saveQueue.then(async () => {
        try { exp = await persist(data); localStorage.setItem(LOCAL_KEY, JSON.stringify({ data })); syncState = 'local'; updateSync(); }
        catch (e) { toast('Could not save the expense on this device'); }
      });
      return;
    }
    const push = () => {
    syncState = 'saving';
    updateSync();
    saveQueue = saveQueue.then(async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const latest = await ghGet();
          const cur = await persist(latest.data);
          await ghPut(latest.data, latest.sha, message);
          data = latest.data; exp = cur;
          savedOk();
          return;
        } catch (e) {
          if ((e.status === 409 || e.status === 422) && attempt < 2) continue;
          saveFailed(push, e);
          return;
        }
      }
    });
    };
    push();
  }
  function idle() { return !ui.adding && !ui.editing && !ui.editPlace && !ui.addingNote && !ui.addingExtra && !ui.editingExtra && !(spendUi && spendUi.qa); }

  // ---- letterbox: others can post encrypted costs; only unlocked devices can open them ----
  // trip.json `inboxKey` = public ECDH P-256 key (JWK). Its private half lives inside the
  // encrypted vault. Posted entries in `inbox`: { id, epk (sender's one-time public JWK), iv, ct }
  // where ct is AES-GCM of JSON [{ k: 'YYYY-MM-DD|itemId', amt, cur, cat } | { day, text, amt, cur, cat }].
  let inboxBusy = false;
  async function inboxTick() {
    if (inboxBusy || expState !== 'open' || !exp || !localStorage.getItem(PASS_KEY)) return;
    inboxBusy = true;
    try {
      if (!exp.inboxPriv || !data.inboxKey) await setupInbox();
      else if (Array.isArray(data.inbox) && data.inbox.length) await openInbox();
    } catch (e) { /* try again next time */ } finally { inboxBusy = false; }
  }
  async function setupInbox() {
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
    const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
    const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const pubJ = { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y };
    changeExpenses((e) => { if (!e.inboxPriv) e.inboxPriv = priv; }, 'Set up expenses letterbox', (target, cur) => {
      if (cur.inboxPriv && cur.inboxPriv.x === priv.x) target.inboxKey = pubJ;
      else if (cur.inboxPriv && !target.inboxKey) target.inboxKey = { kty: 'EC', crv: 'P-256', x: cur.inboxPriv.x, y: cur.inboxPriv.y };
    });
  }
  async function openLetter(entry, privJwk) {
    const priv = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
    const epk = await crypto.subtle.importKey('jwk', entry.epk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: epk }, priv, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(entry.iv) }, key, unb64(entry.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  function validCost(x) { return x && x.amt > 0 && CURS[x.cur] && catOf(x.cat).key === (x.cat || 'other'); }
  async function openInbox() {
    const letters = [];
    for (const entry of data.inbox) {
      try { letters.push({ id: entry.id, list: await openLetter(entry, exp.inboxPriv) }); } catch (e) { /* not for this key */ }
    }
    if (!letters.length) return;
    const ids = letters.map((l) => l.id);
    const apply = (e) => letters.forEach((l) => (Array.isArray(l.list) ? l.list : []).slice(0, 100).forEach((x, n) => {
      if (!validCost(x)) return;
      const cost = { amt: Math.round(x.amt * 100) / 100, cur: x.cur, cat: x.cat || 'other' };
      if (x.k && /^\d{4}-\d{2}-\d{2}\|[\w-]+$/.test(x.k)) e.items[x.k] = cost;
      else if (x.day && (x.day === 'pre' || /^\d{4}-\d{2}-\d{2}$/.test(x.day)) && x.text) {
        const id = 'in' + String(l.id).replace(/[^\w]/g, '').slice(0, 12) + '-' + n;
        const list = (e.extras[x.day] = e.extras[x.day] || []);
        if (!list.some((y) => y.id === id)) list.push(Object.assign({ id, text: String(x.text).slice(0, 120) }, cost));
      }
    }));
    changeExpenses(apply, 'Add costs from letterbox', (target) => {
      target.inbox = (target.inbox || []).filter((x) => ids.indexOf(x.id) < 0);
      if (!target.inbox.length) delete target.inbox;
    });
    toast('Added ' + letters.reduce((n, l) => n + (Array.isArray(l.list) ? l.list.length : 0), 0) + ' costs from the letterbox');
  }

  // ---- rates: 1 AUD = n INR / n LKR (free, no key; cached for 12 hours) ----
  const FALLBACK_RATES = { AUD: 1, INR: 55, LKR: 195, approx: true, at: null };
  function rates() {
    try { const r = JSON.parse(localStorage.getItem(RATES_KEY)); if (r && r.INR && r.LKR) return r; } catch (e) { /* none */ }
    return FALLBACK_RATES;
  }
  let ratesLoading = false;
  async function refreshRates() {
    const r = rates();
    if (ratesLoading || (r.fetched && Date.now() - r.fetched < 12 * 3600 * 1000)) return;
    ratesLoading = true;
    try {
      const j = await (await fetch('https://open.er-api.com/v6/latest/AUD')).json();
      if (j && j.rates && j.rates.INR && j.rates.LKR) {
        localStorage.setItem(RATES_KEY, JSON.stringify({ AUD: 1, INR: j.rates.INR, LKR: j.rates.LKR, at: (j.time_last_update_utc || '').slice(5, 16), fetched: Date.now() }));
        if (idle()) render();
      }
    } catch (e) { /* keep cached or approximate rates */ } finally { ratesLoading = false; }
  }
  function approxHome(x) { return money(Math.round(x), HOME); }
  function toHome(amt, cur) { const r = rates(); return cur === HOME ? amt : amt / (r[cur] || 1); }
  function money(amt, cur) {
    const c = CURS[cur] || CURS.INR;
    const digits = Math.abs(amt) < 100 && amt % 1 ? 2 : 0;
    return c.sym + new Intl.NumberFormat(c.locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(amt);
  }

  // Default currency from where the day is.
  function curFor(key) {
    if (key === 'pre') return 'AUD';
    const d = (data.days && data.days[key]) || {};
    const s = ((d.placeGeo && d.placeGeo.label) || '') + ' ' + (d.place || '');
    if (/sri lanka|kandy|nuwara|koggala|colombo|galle|mirissa|ella|ramboda|negombo/i.test(s)) return 'LKR';
    if (/australia|melbourne/i.test(s)) return 'AUD';
    return 'INR';
  }
  // A first guess at the category from the item's words.
  function guessCat(text) {
    const t = String(text || '').toLowerCase();
    if (/flight|transfer|taxi|cab|uber|ola\b|\bauto\b|rickshaw|tuk|train|metro|bus|drive|van|airport|ferry|petrol|fuel|parking|toll/.test(t)) return 'transport';
    if (/hotel|stay|check-in|check in|room|homestay|resort/.test(t)) return 'stay';
    if (/hospital|clinic|doctor|pharmacy|medic|medicine|chemist|health|bp monitor|tablet|vaccin/.test(t)) return 'health';
    if (/sweet|halwa|laddu|ladoo|mithai|jalebi|payasam|chocolate|cake|barfi|burfi|peda|kaju|toffee|candy|bakery/.test(t)) return 'sweets';
    if (/breakfast|lunch|dinner|tea|coffee|food|snack|restaurant|crab|seafood|meal|drinks?/.test(t)) return 'food';
    if (/ticket|temple|museum|fort|whale|boat|safari|tour|show|entry|park|garden|falls|lake/.test(t)) return 'activities';
    if (/shop|market|bazaar|buy|souvenir/.test(t)) return 'shopping';
    if (/gift|birthday|wedding|retirement|present/.test(t)) return 'gifts';
    return 'other';
  }

  // Everything spent on one day.
  function dayCosts(key) {
    if (!exp) return [];
    const out = [];
    const d = day(key);
    SLOTS.forEach((s) => d[s.key].forEach((it0, n) => {
      const it = itemObj(it0);
      const c = exp.items[key + '|' + (it.id || String(n))];
      if (c && c.amt) out.push({ text: it.text, amt: c.amt, cur: c.cur, cat: c.cat || 'other', flight: !!it.flight });
    }));
    (exp.extras[key] || []).forEach((x) => { if (x.amt) out.push({ text: x.text, amt: x.amt, cur: x.cur, cat: x.cat || 'other', extra: true }); });
    return out;
  }
  function sumBy(costs) {
    const byCur = {};
    let home = 0;
    costs.forEach((c) => { byCur[c.cur] = (byCur[c.cur] || 0) + c.amt; home += toHome(c.amt, c.cur); });
    return { byCur, home };
  }
  function curList(byCur) { return ['INR', 'LKR', 'AUD'].filter((c) => byCur[c]).map((c) => money(byCur[c], c)).join(' · '); }

  // The spend chip shown at the top of a day.
  function spendChip(key) {
    if (expState === 'locked') return '<a class="spend-chip locked" href="#/spend">' + ICON.lock + '<span>Expenses</span></a>';
    if (expState !== 'open') return '';
    const s = sumBy(dayCosts(key));
    if (!Object.keys(s.byCur).length) return '<button class="spend-chip empty" data-action="qa-open" data-day="' + key + '">' + ICON.plus + '<span>Spend</span></button>';
    const one = Object.keys(s.byCur).length === 1 && s.byCur[HOME] == null;
    return '<a class="spend-chip" href="#/spend"><span>' + esc(curList(s.byCur)) + '</span>' + (one || Object.keys(s.byCur).length > 1 ? '<b>≈ ' + esc(approxHome(s.home)) + '</b>' : '') + '</a>';
  }

  // One "other spend" row; tap it to edit in place.
  function extraRow(x, dk) {
    const dayAttr = dk === 'pre' ? ' data-day="pre"' : '';
    return '<div class="extra-row"><button class="extra-edit" data-action="qa-edit" data-day="' + esc(dk) + '" data-id="' + esc(x.id) + '" aria-label="Edit ' + esc(x.text) + '"><i style="background:' + catOf(x.cat).color + '"></i><span>' + esc(x.text) + '</span><b>' + esc(money(x.amt, x.cur)) + '</b></button>' +
      '<button class="note-x" data-confirm="Delete?" data-action="extra-delete"' + dayAttr + ' data-id="' + esc(x.id) + '" aria-label="Remove ' + esc(x.text) + '">×</button></div>';
  }
  // The cost fields in the add / edit forms.
  function costFields(key, cost, text) {
    if (expState === 'locked') return '<a class="cost-locked" href="#/spend">' + ICON.lock + '<span>Unlock expenses to add a cost</span></a>';
    if (expState !== 'open') return '';
    const cur = (cost && cost.cur) || curFor(key);
    const cat = (cost && cost.cat) || guessCat(text);
    return '<div class="cost-row">' +
      '<input name="amt" type="text" inputmode="decimal" placeholder="Cost" aria-label="Cost (optional)" value="' + esc(cost && cost.amt ? String(cost.amt) : '') + '" autocomplete="off">' +
      '<div class="cur-switch" role="radiogroup" aria-label="Currency">' +
        ['INR', 'AUD', 'LKR'].map((c) => '<label><input type="radio" name="cur" value="' + c + '"' + (c === cur ? ' checked' : '') + '><span>' + CURS[c].sym.trim() + '</span></label>').join('') +
      '</div></div>' +
      '<select name="cat" aria-label="Category">' + CATS.map((c) => '<option value="' + c.key + '"' + (c.key === cat ? ' selected' : '') + '>' + esc(c.label) + '</option>').join('') + '</select>';
  }
  function readCost(fd) {
    const t = String(fd.get('amt') || '').replace(/^\s*(A\$|AU\$|\$|₹|Rs\.?|LKR|INR|AUD)\s*/i, '').replace(/[, ]/g, '');
    const amt = /^\d*\.?\d+$/.test(t) ? parseFloat(t) : NaN;
    if (!(amt > 0)) return null;
    let cat = String(fd.get('cat') || 'other');
    if (cat === 'other' && fd.get('text')) cat = guessCat(fd.get('text'));
    return { amt: Math.round(amt * 100) / 100, cur: String(fd.get('cur') || 'INR'), cat };
  }

  // ---- one-time import link: #/import/<base64url JSON list of costs> ----
  // Lets costs be prepared outside the app without ever putting amounts in the
  // public file: they are only encrypted and saved after you confirm on an
  // unlocked device. Entries: { k: 'YYYY-MM-DD|itemId', t: label, amt, cur, cat }.
  function decodeImport(s) {
    try {
      const json = new TextDecoder().decode(unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)));
      const list = JSON.parse(json);
      return Array.isArray(list) ? list.filter((x) => x && /^\d{4}-\d{2}-\d{2}\|[\w-]+$/.test(x.k) && x.amt > 0 && CURS[x.cur] && catOf(x.cat).key === (x.cat || 'other')).slice(0, 50) : [];
    } catch (e) { return []; }
  }
  function renderImport(payload) {
    if (expState !== 'open') { location.hash = '#/spend'; toast('Unlock expenses first, then open the link again'); return; }
    document.body.className = 'spend';
    const list = decodeImport(payload);
    const tot = sumBy(list);
    app.innerHTML = '<header class="day-head"><a class="icon-btn" href="#/" aria-label="Back to overview">' + ICON.back + '</a>' +
      '<div class="day-title"><h1>Add costs</h1><div class="muted small">From a shared link</div></div><span class="icon-btn" style="visibility:hidden"></span></header>' +
      '<section class="card"><div class="card-title">' + (list.length ? list.length + ' costs to add' : 'Nothing to add') + '</div>' +
        list.map((x) => { const lb = label(x.k.split('|')[0]); const had = exp.items[x.k]; return '<div class="top-row"><i style="background:' + catOf(x.cat).color + '"></i><span class="top-text">' + esc(x.t || 'Cost') + '<small>' + esc(lb.wd + ' ' + lb.date + ' ' + lb.mon + ' · ' + catOf(x.cat).label + (had ? ' · replaces ' + money(had.amt, had.cur) : '')) + '</small></span><b>' + esc(money(x.amt, x.cur)) + '</b></div>'; }).join('') +
        (list.length ? '<div class="top-row"><span class="top-text"><b>Total</b></span><b>' + esc(curList(tot.byCur)) + '</b></div>' : '') +
      '</section>' +
      (list.length ? '<button class="btn apricot wide" data-action="import-confirm">Add to expenses</button>' : '') +
      '<a class="btn ghost wide" href="#/spend">Cancel</a>';
    app.querySelector('[data-action="import-confirm"]') && (app.querySelector('[data-action="import-confirm"]').onclick = () => {
      changeExpenses((e) => { list.forEach((x) => { e.items[x.k] = { amt: x.amt, cur: x.cur, cat: x.cat || 'other' }; }); }, 'Update expenses');
      toast('Added ' + list.length + ' costs');
      location.hash = '#/spend';
    });
  }

  // ---- the Spend summary page ----
  // ---- spend by country ----
  const COUNTRY = { in: { label: 'India', cur: 'INR', rgb: '142,59,118' }, lk: { label: 'Sri Lanka', cur: 'LKR', rgb: '44,116,102' } };
  const spendUi = { sel: localStorage.getItem('indiatrip.spend.sel') || 'all', qa: null, pick: null, tab: 'day', all: false, prevScroll: null, view: null };
  function countryOf(k) { const c = curFor(k); return c === 'LKR' ? 'lk' : c === 'AUD' ? 'home' : 'in'; }
  function inCur(amt, cur, to) { if (cur === to) return amt; const h = toHome(amt, cur); return to === HOME ? h : h * (rates()[to] || 1); }
  function isFlight(x) { return !!x.flight || /^\s*flights?\b/i.test(x.text || ''); }
  // A day that starts or ends at home (place in Australia, or a flight to or from Melbourne).
  function touchesHome(k) {
    if (k === 'pre' || countryOf(k) === 'home') return true;
    const d = day(k);
    const home = (c) => /^(MEL|AVV)$/i.test(String(c || '').trim());
    return SLOTS.some((s) => d[s.key].some((it) => { const f = it && it.flight; return !!f && (home(f.from) || home(f.to)); }));
  }
  // Where a spend happened: rupees in India, Sri Lankan rupees in Sri Lanka, flights on their own,
  // and A$ in the day's country, except on days at home or flying from/to home (airport spends).
  function spendCountry(x, k) {
    if (isFlight(x)) return 'fl';
    if (x.cur === 'INR') return 'in';
    if (x.cur === 'LKR') return 'lk';
    return touchesHome(k) ? 'home' : countryOf(k);
  }
  const PLACE_LABEL = { in: 'India', lk: 'Sri Lanka', home: 'Australia', fl: 'Flights' };
  function rangeLabel(keys) {
    if (!keys.length) return '';
    const a = label(keys[0]), b = label(keys[keys.length - 1]);
    return a.mon === b.mon ? a.date + ' – ' + b.date + ' ' + b.mon : a.date + ' ' + a.mon + ' – ' + b.date + ' ' + b.mon;
  }
  function niceAxis(max) {
    const rough = Math.max(max, 1) / 4, mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= rough);
    const top = Math.max(step, Math.ceil(max / step) * step);
    const t = []; for (let v = 0; v <= top + step / 2; v += step) t.push(v);
    return { top, t };
  }
  function shortAmt(v, cur) {
    if (cur === 'INR' && v >= 100000) return +(v / 100000).toFixed(1) + 'L';
    if (v >= 1000) return +(v / 1000).toFixed(1) + 'k';
    return String(Math.round(v));
  }
  const SP_H = 150, SP_DW = 46;
  function spendChart(keys, vCur, sel, ctry) {
    if (!keys.length) return '';
    const sym = CURS[vCur].sym.trim();
    const rows = keys.map((k) => {
      const c = dayCosts(k);
      const plain = c.filter((x) => (sel === 'all' ? !isFlight(x) : spendCountry(x, k) === sel)), fl = sel === 'all' ? c.filter(isFlight) : [];
      return { k, v: plain.reduce((a, x) => a + inCur(x.amt, x.cur, vCur), 0), fl: fl.reduce((a, x) => a + inCur(x.amt, x.cur, vCur), 0), n: plain.length };
    });
    const today = nowInTrip().date;
    let pick = spendUi.pick;
    if (keys.indexOf(pick) < 0) {
      const spent = rows.filter((r) => r.v && r.k <= today);
      pick = keys.indexOf(today) >= 0 ? today : spent.length ? spent[spent.length - 1].k : keys[0];
    }
    const vals = rows.map((r) => r.v);
    const ax = niceAxis(Math.max(...vals));
    const n = rows.length, W = n * SP_DW, Y = (v) => SP_H - (v / ax.top) * (SP_H - 12);
    const P = vals.map((v, j) => [(j + 0.5) * SP_DW, Y(v)]);
    const f1 = (x) => x.toFixed(1);
    let path = 'M' + f1(P[0][0]) + ' ' + f1(P[0][1]);
    for (let j = 0; j < n - 1; j++) {
      const a = P[j - 1] || P[j], b = P[j], q = P[j + 1], e = P[j + 2] || q;
      const cl = (y) => Math.min(SP_H, Math.max(4, y));
      path += ' C' + f1(b[0] + (q[0] - a[0]) / 6) + ' ' + f1(cl(b[1] + (q[1] - a[1]) / 6)) + ' ' + f1(q[0] - (e[0] - b[0]) / 6) + ' ' + f1(cl(q[1] - (e[1] - b[1]) / 6)) + ' ' + f1(q[0]) + ' ' + f1(q[1]);
    }
    if (n === 1) path += ' L' + f1(P[0][0] + 1) + ' ' + f1(P[0][1]);
    const area = path + ' L' + f1(P[n - 1][0]) + ' ' + SP_H + ' L' + f1(P[0][0]) + ' ' + SP_H + ' Z';
    const rgb = sel === 'lk' ? COUNTRY.lk.rgb : COUNTRY.in.rgb;
    const k = keys.indexOf(pick), R = rows[k];
    // Country bands on the whole-trip chart.
    let bands = '';
    if (sel === 'all') {
      let j = 0;
      while (j < n) {
        const c = ctry[keys[j]]; let e = j; while (e + 1 < n && ctry[keys[e + 1]] === c) e++;
        if (COUNTRY[c]) bands += '<rect x="' + j * SP_DW + '" y="0" width="' + (e - j + 1) * SP_DW + '" height="' + SP_H + '" fill="rgba(' + COUNTRY[c].rgb + ',.07)"/>' +
          '<text x="' + (j * SP_DW + 8) + '" y="14" fill="rgb(' + COUNTRY[c].rgb + ')" class="sp-band">' + esc(COUNTRY[c].label) + '</text>';
        j = e + 1;
      }
    }
    const grid = ax.t.map((v) => '<line x1="0" x2="' + W + '" y1="' + f1(Y(v)) + '" y2="' + f1(Y(v)) + '"/>').join('');
    const ylab = ax.t.map((v) => '<span style="top:' + f1(Y(v)) + 'px">' + esc((v === ax.top ? sym : '') + shortAmt(v, vCur)) + '</span>').join('');
    const dots = P.map((q, j) => j === k ? '' : '<circle cx="' + f1(q[0]) + '" cy="' + f1(q[1]) + '" r="3.5" fill="rgb(' + (COUNTRY[ctry[keys[j]]] || COUNTRY.in).rgb + ')"/>').join('') +
      '<circle class="sp-sel" cx="' + f1(P[k][0]) + '" cy="' + f1(P[k][1]) + '" r="7"/>';
    const cols = rows.map((r) => {
      const l = label(r.k);
      return '<button class="sp-day' + (r.k === pick ? ' on' : '') + (r.k === today ? ' today' : '') + '" data-action="spend-pick" data-k="' + r.k + '" aria-label="' + esc(keyLabel(r.k)) + '"' + (r.k === pick ? ' aria-pressed="true"' : '') + '>' +
        '<small>' + esc(l.wd) + '</small><b>' + l.date + '</b><i>' + (r.fl ? ICON.plane : '') + '</i></button>';
    }).join('');
    const hits = rows.map((r) => '<button data-action="spend-pick" data-k="' + r.k + '" tabindex="-1" aria-hidden="true"></button>').join('');
    spendUi.view = { pick };
    return '<section class="card sp-card anim" style="--i:3" aria-label="By day">' +
      '<div class="sp-top"><div class="card-title">By day</div></div>' +
      '<div class="sp-chart"><div class="sp-y" aria-hidden="true">' + ylab + '</div><div class="sp-scroll"><div class="sp-inner" style="width:' + W + 'px">' +
        '<svg width="' + W + '" height="' + SP_H + '" aria-hidden="true">' + bands + '<g class="sp-grid">' + grid + '</g>' +
          '<line class="sp-cursor" x1="' + f1(P[k][0]) + '" x2="' + f1(P[k][0]) + '" y1="0" y2="' + SP_H + '"/>' +
          '<path d="' + area + '" fill="rgba(' + rgb + ',.13)"/><path class="sp-line" pathLength="1" d="' + path + '" stroke="rgb(' + rgb + ')"/>' + dots + '</svg>' +
        '<div class="sp-hits">' + hits + '</div><div class="sp-days">' + cols + '</div></div></div></div>' +
    '</section>';
  }
  // Under the chart: the picked day, or the country (or trip) so far.
  function spendDetails(vCur, sel, all) {
    const v = spendUi.view;
    if (!v) return '';
    const pick = v.pick, today = nowInTrip().date;
    const conv = (x) => inCur(x.amt, x.cur, vCur);
    const where = sel === 'all' ? 'Trip' : COUNTRY[sel].label;
    const tab = spendUi.tab === 'ctry' ? 'ctry' : 'day';
    const l = label(pick);
    const tabs = '<div class="sp-dtabs" role="tablist" aria-label="Details">' +
      [['day', l.wd + ' ' + l.date + ' ' + l.mon], ['ctry', where + ' so far']].map(([t, txt]) => '<button role="tab" data-action="spend-tab" data-v="' + t + '" aria-selected="' + (t === tab) + '"' + (t === tab ? ' class="on"' : '') + '>' + esc(txt) + '</button>').join('') + '</div>';
    const catBar = (list) => {
      const m = {}; let t = 0;
      list.forEach((x) => { const a = conv(x); m[x.cat] = (m[x.cat] || 0) + a; t += a; });
      const ks = Object.keys(m).sort((a, b) => m[b] - m[a]);
      return '<div class="sp-stack" aria-hidden="true">' + ks.map((c) => '<span style="width:' + (m[c] / (t || 1) * 100).toFixed(1) + '%;background:' + catOf(c).color + '"></span>').join('') + '</div>' +
        '<div class="sp-legend">' + ks.map((c) => '<span><i style="background:' + catOf(c).color + '"></i>' + esc(catOf(c).label) + ' ' + esc(money(Math.round(m[c]), vCur)) + '</span>').join('') + '</div>';
    };
    const row = (x, sub) => '<a class="top-row" href="' + (x.key === 'pre' || !x.key ? '#/spend' : '#/day/' + x.key) + '">' +
      (isFlight(x) ? '<i class="sp-pl">' + ICON.plane + '</i>' : '<i style="background:' + catOf(x.cat).color + '"></i>') +
      '<span class="top-text">' + esc(x.text) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><b>' + esc(money(x.amt, x.cur)) + '</b></a>';
    let body = '';
    if (tab === 'day') {
      const every = dayCosts(pick).map((x) => Object.assign({ key: pick }, x)).sort((a, b) => toHome(b.amt, b.cur) - toHome(a.amt, a.cur));
      const items = every.filter((x) => sel === 'all' || spendCountry(x, pick) === sel);
      const others = every.filter((x) => items.indexOf(x) < 0 && !isFlight(x));
      const plain = items.filter((x) => !isFlight(x)), fl = items.filter(isFlight);
      const dayTot = plain.reduce((a, x) => a + conv(x), 0), flTot = fl.reduce((a, x) => a + conv(x), 0);
      const sub = (plain.length ? plain.length + (plain.length === 1 ? ' spend' : ' spends') : pick > today ? 'Nothing yet' : 'Nothing spent') +
        (flTot ? ' · plus ' + money(Math.round(flTot), vCur) + ' flight' : '') + (pick === today ? ' · today' : '');
      const lim = spendUi.all ? items.length : 5;
      body = '<div class="sp-read" aria-live="polite"><div><b class="sp-date">' + esc(keyLabel(pick)) + '</b><small>' + esc(sub) + '</small></div><b class="sp-amt">' + esc(money(Math.round(dayTot), vCur)) + '</b></div>' +
        (plain.length ? catBar(plain) : '') +
        (items.length ? '<div class="sp-list">' + items.slice(0, lim).map((x) => row(x, isFlight(x) ? 'Flight · kept out of the chart' : sel === 'all' && spendCountry(x, pick) !== countryOf(pick) ? PLACE_LABEL[spendCountry(x, pick)] : '')).join('') + '</div>'
          : '<p class="muted sp-empty">' + (pick > today ? 'Nothing recorded for this day yet.' : others.length ? 'Nothing spent in ' + COUNTRY[sel].label + ' this day.' : 'Nothing spent this day.') + '</p>') +
        (others.length ? '<div class="card-title sp-sub">Also this day</div><div class="sp-list sp-others">' + others.map((x) => row(x, isFlight(x) ? 'Flight' : 'In ' + PLACE_LABEL[spendCountry(x, pick)])).join('') + '</div>' : '') +
        '<div class="sp-more">' + (items.length > lim ? '<button class="link" data-action="spend-all">Show all ' + items.length + '</button>' : '') + '<a href="#/day/' + pick + '">Open day</a></div>';
    } else {
      const plain = all.filter((x) => !isFlight(x)), fl = all.filter(isFlight);
      const pTot = plain.reduce((a, x) => a + conv(x), 0), flTot = fl.reduce((a, x) => a + conv(x), 0);
      const cats = CATS.map((c) => { const list = plain.filter((x) => x.cat === c.key); return Object.assign({}, c, { v: list.reduce((a, x) => a + conv(x), 0), n: list.length }); })
        .filter((c) => c.n).sort((a, b) => b.v - a.v);
      const maxCat = cats.length ? cats[0].v : 1;
      const top = plain.slice().sort((a, b) => toHome(b.amt, b.cur) - toHome(a.amt, a.cur)).slice(0, 5);
      body = (sel === 'all' ? (() => {
          const m = {};
          all.forEach((x) => { const b = x.key === 'pre' ? 'pre' : spendCountry(x, x.key); m[b] = (m[b] || 0) + conv(x); });
          const tot = Object.values(m).reduce((a, b) => a + b, 0) || 1;
          const names = { in: 'India', lk: 'Sri Lanka', home: 'Australia (airports)', fl: 'Flights', pre: 'Before the trip' };
          return '<div class="card-title sp-sub0">Where it went</div><div class="sp-where">' + ['in', 'lk', 'home', 'fl', 'pre'].filter((b) => m[b]).map((b) =>
            '<div>' + (b === 'fl' ? '<i class="sp-pl">' + ICON.plane + '</i>' : '<i style="background:' + (COUNTRY[b] ? 'rgb(' + COUNTRY[b].rgb + ')' : b === 'pre' ? '#C9733F' : 'var(--apricot)') + '"></i>') +
            '<span>' + esc(names[b]) + '</span><b>' + esc(money(Math.round(m[b]), vCur)) + '</b><small>' + Math.round(m[b] / tot * 100) + '%</small></div>').join('') + '</div>';
        })() : '') + (cats.length ? '<div class="card-title sp-sub">By category' + (flTot ? ', without flights' : '') + '</div>' : '') + (cats.length ? cats.map((c, n) => '<div class="cat-row">' +
          '<div class="cat-top"><span><i style="background:' + c.color + '"></i>' + esc(c.label) + '</span><b>' + esc(money(Math.round(c.v), vCur)) + '</b><span class="muted small">' + Math.round((c.v / (pTot || 1)) * 100) + '%</span></div>' +
          '<div class="cat-bar"><span style="width:' + Math.max(3, (c.v / maxCat) * 100).toFixed(1) + '%;background:' + c.color + ';--j:' + n + '"></span></div></div>').join('')
          : '<p class="muted sp-empty">Add a cost to any plan, or use “Add an expense” on a day.</p>') +

        (top.length ? '<div class="card-title sp-sub">Biggest in ' + esc(sel === 'all' ? 'the trip' : COUNTRY[sel].label) + '</div><div class="sp-list">' +
          top.map((x) => row(x, keyLabel(x.key) + ' · ' + catOf(x.cat).label)).join('') + '</div>' : '');
    }
    return '<section class="card sp-details anim" style="--i:4" aria-label="Details">' + tabs + body + '</section>';
  }
  // ---- quick add: the + button and its sheet ----
  const QA_CATS = ['food', 'transport', 'shopping', 'health', 'gifts', 'sweets', 'stay', 'activities', 'other'];
  function qaDayLabel(k) { if (k === 'pre') return 'Before the trip'; const l = label(k); return l.wd + ' ' + l.date + ' ' + l.mon; }
  function quickAddSheet(fab) {
    const q = spendUi.qa;
    if (!q) return !fab || VIEW || expState !== 'open' ? '' : '<button class="sp-fab" data-action="qa-open" aria-label="Add a spend">' + ICON.plus + '</button>';
    const today = nowInTrip().date;
    const keys = ['pre'].concat(tripDays());
    const strip = keys.map((k) => {
      const l = k === 'pre' ? null : label(k);
      return '<label class="qa-day' + (k === today ? ' today' : '') + '"><input type="radio" name="day" value="' + k + '"' + (k === q.day ? ' checked' : '') + '>' +
        '<span>' + (k === 'pre' ? '<small>Before</small><b>trip</b>' : '<small>' + (k === today ? 'Today' : esc(l.wd)) + '</small><b>' + l.date + '</b><em>' + esc(l.mon) + '</em>') + '</span></label>';
    }).join('');
    const x = q.x || null;
    const cur = x ? x.cur : curFor(q.day);
    return '<div class="qa-scrim" data-action="qa-close"></div>' +
      '<form class="qa-sheet" data-form="quick" role="dialog" aria-modal="true" aria-label="Add a spend">' +
        '<span class="qa-grab" aria-hidden="true"></span>' +
        '<div class="qa-top"><b class="qa-title">' + (x ? 'Edit spend' : 'Add a spend') + '</b><button type="button" class="qa-x" data-action="qa-close" aria-label="Close">×</button></div>' +
        '<div class="qa-days" role="radiogroup" aria-label="Day">' + strip + '</div>' +
        '<div class="qa-amt"><span class="qa-sym" aria-hidden="true">' + esc(CURS[cur].sym.trim()) + '</span><input name="amt" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Amount" required value="' + (x ? esc(String(x.amt)) : '') + '"></div>' +
        '<div class="cur-switch qa-cur" role="radiogroup" aria-label="Currency">' + ['INR', 'AUD', 'LKR'].map((c) => '<label><input type="radio" name="cur" value="' + c + '"' + (c === cur ? ' checked' : '') + '><span>' + CURS[c].sym.trim() + '</span></label>').join('') + '</div>' +
        '<input name="text" class="qa-text" placeholder="What was it? (optional)" aria-label="What was it" autocomplete="off" value="' + (x ? esc(x.text) : '') + '">' +
        '<fieldset class="qa-cats"><legend class="sr-only">Category</legend>' + QA_CATS.map((c) => '<label><input type="radio" name="cat" value="' + c + '"' + (c === (x ? (QA_CATS.indexOf(x.cat) >= 0 ? x.cat : 'other') : 'other') ? ' checked' : '') + '><span><i style="background:' + catOf(c).color + '"></i>' + esc(c === 'activities' ? 'Tickets' : catOf(c).label) + '</span></label>').join('') + '</fieldset>' +
        '<button class="primary apricot wide qa-save">' + (x ? 'Save' : 'Add to ' + esc(qaDayLabel(q.day))) + '</button>' +
      '</form>';
  }
  // Keep the sheet's labels in step with what's typed or picked, without re-rendering it.
  function wireQuickAdd() {
    const f = app.querySelector('form.qa-sheet');
    if (!f) return;
    const editing = !!(spendUi.qa && spendUi.qa.edit);
    let catTouched = editing, curTouched = editing;
    const sym = f.querySelector('.qa-sym'), save = f.querySelector('.qa-save'), amt = f.elements.amt;
    const update = () => {
      const day = f.elements.day.value, c = f.elements.cur.value, a = parseFloat(String(amt.value).replace(/[, ]/g, ''));
      sym.textContent = CURS[c].sym.trim();
      save.textContent = editing ? 'Save ' + (a > 0 ? money(a, c) + ' ' : '') + 'on ' + qaDayLabel(day) : 'Add ' + (a > 0 ? money(a, c) + ' ' : '') + 'to ' + qaDayLabel(day);
    };
    f.addEventListener('change', (e) => {
      const n = e.target.name;
      if (n === 'cat') catTouched = true;
      if (n === 'cur') curTouched = true;
      if (n === 'day') {
        spendUi.qa.day = e.target.value;
        if (!curTouched) { const c = curFor(e.target.value); f.querySelector('input[name=cur][value="' + c + '"]').checked = true; }
      }
      update();
    });
    f.addEventListener('input', (e) => {
      if (e.target.name === 'text' && !catTouched) { const g = guessCat(e.target.value); f.querySelector('input[name=cat][value="' + (QA_CATS.indexOf(g) >= 0 ? g : 'other') + '"]').checked = true; }
      update();
    });
    const on = f.querySelector('.qa-day input:checked');
    const strip = f.querySelector('.qa-days');
    if (on && strip) { const l = on.parentElement; strip.scrollLeft = Math.max(0, l.offsetLeft - (strip.clientWidth - l.offsetWidth) / 2); }
    update();
    if (spendUi.qa.focus) { spendUi.qa.focus = false; amt.focus({ preventScroll: true }); }
  }
  function centreSpendChart() {
    const sc = app.querySelector('.sp-scroll'), on = sc && sc.querySelector('.sp-day.on');
    if (!sc || !on) { spendUi.prevScroll = null; return; }
    const x = Math.max(0, on.offsetLeft + on.offsetWidth / 2 - sc.clientWidth / 2);
    if (spendUi.prevScroll != null) { sc.scrollLeft = spendUi.prevScroll; sc.scrollTo({ left: x, behavior: reducedMotion() ? 'auto' : 'smooth' }); }
    else sc.scrollLeft = x;
    spendUi.prevScroll = null;
  }

  function renderSpend(enter) {
    document.body.className = 'spend';
    const head = '<header class="day-head anim" style="--i:0"><a class="icon-btn" href="#/" aria-label="Back to overview">' + ICON.back + '</a>' +
      '<div class="day-title"><h1>Spend</h1><div class="muted small">Whole trip</div></div><span class="icon-btn" style="visibility:hidden"></span></header>';
    if (expState !== 'open') {
      const setup = expState === 'none';
      app.innerHTML = head +
        '<form class="card pass-card anim" style="--i:1" data-form="' + (setup ? 'pass-set' : 'pass-unlock') + '">' +
          '<div class="pass-icon">' + ICON.lock + '</div>' +
          '<h2>' + (setup ? 'Keep expenses private' : 'Unlock expenses') + '</h2>' +
          '<p class="muted">' + (setup
            ? 'Amounts are saved scrambled, so only people with this passphrase can see them. Share it with family privately. It can’t be recovered if lost.'
            : 'Enter the family passphrase. It’s remembered on this device.') + '</p>' +
          '<input name="pass" type="password" placeholder="Passphrase" autocomplete="current-password" required minlength="' + (setup ? 6 : 1) + '">' +
          (setup ? '<input name="pass2" type="password" placeholder="Repeat passphrase" autocomplete="new-password" required>' : '') +
          '<p class="pass-error" role="alert">' + esc(ui.passError || '') + '</p>' +
          '<button class="primary apricot wide">' + (setup ? 'Start tracking' : 'Unlock') + '</button>' +
        '</form>';
      ui.passError = '';
      const f = app.querySelector('[name=pass]'); if (f) f.focus({ preventScroll: true });
      return;
    }
    refreshRates();
    const days = tripDays();
    const ctry = {}; days.forEach((k) => { ctry[k] = countryOf(k); });
    const present = ['in', 'lk'].filter((c) => days.some((k) => ctry[k] === c));
    const sel = spendUi.sel !== 'all' && present.indexOf(spendUi.sel) >= 0 ? spendUi.sel : 'all';
    const vCur = sel === 'all' ? HOME : COUNTRY[sel].cur;
    const vDays = days.filter((k) => sel === 'all' || ctry[k] === sel || dayCosts(k).some((x) => spendCountry(x, k) === sel));
    const all = [];
    (sel === 'all' ? ['pre'] : []).concat(vDays).forEach((k) => dayCosts(k).forEach((x) => { if (sel === 'all' || spendCountry(x, k) === sel) all.push(Object.assign({ key: k }, x)); }));
    const conv = (x) => inCur(x.amt, x.cur, vCur);
    const pre = (exp.extras.pre || []);
    const preCard = sel !== 'all' ? '' : '<section class="card extras anim" style="--i:4" aria-label="Before the trip"><div class="card-title">Before the trip</div>' +
      pre.map((x) => extraRow(x, 'pre')).join('') +
      '<button class="add" data-action="qa-open" data-day="pre">' + ICON.plus + '<span>Add a pre-trip purchase</span></button>' + '</section>';
    const tot = sumBy(all);
    const totV = all.reduce((a, x) => a + conv(x), 0);
    const r = rates();
    const plainDays = {}; all.forEach((x) => { if (x.key !== 'pre' && !isFlight(x)) plainDays[x.key] = (plainDays[x.key] || 0) + conv(x); });
    const nDays = Object.keys(plainDays).length;
    const avg = nDays ? Object.values(plainDays).reduce((a, b) => a + b, 0) / nDays : 0;
    const nCur = Object.keys(tot.byCur).length;
    const heroLine = nCur > 1 ? curList(tot.byCur) : 'Across ' + Object.keys(plainDays).length + (Object.keys(plainDays).length === 1 ? ' day' : ' days');
    const tabs = present.length > 1 ? '<div class="sp-tabs anim" style="--i:1" role="tablist" aria-label="Country">' +
      [['all', 'Whole trip']].concat(present.map((c) => [c, COUNTRY[c].label])).map(([c, t]) => '<button role="tab" data-action="spend-sel" data-v="' + c + '" aria-selected="' + (c === sel) + '"' + (c === sel ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') + '</div>' : '';

    app.innerHTML = (sel === 'all' ? head : head.replace('>Whole trip<', '>' + esc(COUNTRY[sel].label) + '<')) + tabs +
      '<section class="hero spend-hero anim" style="--i:2">' +
        '<div class="hero-arch" aria-hidden="true">' + FLOWER + '</div>' +
        '<span class="eyebrow">' + esc(sel === 'all' ? 'Trip spend · in ' + HOME : COUNTRY[sel].label + ' · ' + rangeLabel(vDays)) + '</span>' +
        '<div class="spend-total' + (money(Math.round(totV), vCur).length > 9 ? ' long' : '') + '">≈ ' + esc(money(Math.round(totV), vCur)) + '</div>' +
        '<div class="spend-curs">' + (!Object.keys(tot.byCur).length ? 'Nothing recorded yet' : sel === 'all' ? esc(curList(tot.byCur)) : esc(heroLine)) + '</div>' +
        '<div class="hero-foot"><span>' + all.length + (all.length === 1 ? ' expense' : ' expenses') + '</span><span>' +
          (sel === 'all' ? (r.approx ? 'Approximate rates' : '1 A$ = ₹' + r.INR.toFixed(1) + ' · Rs ' + r.LKR.toFixed(0)) : (avg ? '≈ ' + esc(money(Math.round(avg), vCur)) + ' a day' : '')) + '</span></div>' +
      '</section>' +
      spendChart(vDays, vCur, sel, ctry) +
      spendDetails(vCur, sel, all) +
      preCard +
      '<div class="foot spend-foot">' + syncBadge() + '<button class="ghost" data-action="lock">' + ICON.lock + '<span>Lock on this device</span></button></div>' +
      quickAddSheet(true);
    document.body.classList.toggle('qa-open', !!spendUi.qa);
    centreSpendChart();
    wireQuickAdd();
  }

  // ---------- routing ----------
  function route() {
    const m = location.hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/);
    if (m && tripDays().includes(m[1])) return { view: 'day', key: m[1] };
    if (location.hash === '#/spend') return { view: 'spend' };
    const im = location.hash.match(/^#\/import\/([A-Za-z0-9_-]+)$/);
    if (im) return { view: 'import', payload: im[1] };
    return { view: 'overview' };
  }

  // ---------- rendering ----------
  function syncBadge() {
    if (VIEW) return '<span class="sync local view-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span>View only</span></span>';
    const map = {
      saving: ['Saving…', 'saving'],
      saved: ['Saved', 'ok'],
      error: ['Not saved', 'bad'],
      local: ['This device only', 'local'],
      '': ['Not connected', 'local']
    };
    const [text, cls] = map[syncState] || map[''];
    return '<button class="sync ' + cls + '" data-action="settings" aria-label="Saving settings: ' + text + '">' + ICON.gear + '<span>' + text + '</span></button>';
  }
  function updateSync() {
    document.querySelectorAll('.sync').forEach((el) => { el.outerHTML = syncBadge(); });
    updateAlert();
  }

  function render(opts) {
    if (!data) return;
    const enter = !!(opts && opts.enter) && !reducedMotion();
    const r = route();
    app.classList.toggle('enter', enter);
    if (VIEW && (r.view === 'spend' || r.view === 'import')) { location.hash = '#/'; return; }
    if (r.view === 'day') renderDay(r.key, enter); else if (r.view === 'spend') renderSpend(enter); else if (r.view === 'import') renderImport(r.payload); else renderOverview(enter);
    ui.justAdded = null;
    ui.starPop = false;
    updateAlert();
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
        '<span class="cell-top"><span class="cell-date"' + vt + '>' + esc(lb) + '</span>' + (isToday ? FLOWER : (data.days[k] && data.days[k].notes && data.days[k].notes.length ? '<span class="note-dot" title="Has an info note"></span>' : '')) + '</span>' +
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
        '<div class="topline"><span class="eyebrow">' + esc(s0.date + ' ' + s0.mon + ' – ' + s1.date + ' ' + s1.mon + ' ' + s1.year) + '</span></div>' +
        '<h1>' + esc(data.trip.title || 'Trip') + '</h1>' +
        '<div class="hero-stat">' + statusHtml + '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
        '<div class="hero-foot"><span>' + filled + ' of ' + total * 3 + ' slots planned</span><span>' + cities.length + (cities.length === 1 ? ' place' : ' places') + '</span></div>' +
        '<a class="btn apricot wide" href="#/day/' + openKey + '" data-key="' + openKey + '">' + (idx >= 0 ? 'Open today' : 'Open day 1') + '</a>' +
        '<a class="spend-link" href="#/spend">' + (expState === 'open' ? '<span>Spend so far</span><b>≈ ' + esc(approxHome(sumBy(['pre'].concat(tripDays()).flatMap(dayCosts)).home)) + '</b>' : '<span>' + ICON.lock + ' Expenses</span><b>' + (expState === 'locked' ? 'Unlock' : 'Set up') + '</b>') + ICON.next + '</a>' +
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
      '</section>' +
      '<div class="foot">' + syncBadge() + '</div>';

    if (enter) countUp();
  }

  // ---------- day view helpers: times, flights, places ----------
  // An item's time: its own `time`, else the first hh:mm written in its text.
  function itemTime(it) {
    if (it.time) return it.time;
    const m = String(it.text || '').match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
    return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
  }
  // Minutes a time zone is ahead of UTC on a given date.
  function tzOffset(tz, key) {
    try {
      const at = new Date(key + 'T12:00:00Z');
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at);
      const g = (t) => Number(p.find((x) => x.type === t).value);
      return Math.round((Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - at.getTime()) / 60000);
    } catch (e) { return 0; }
  }
  function tzShort(tz) { return ({ 'Australia/Melbourne': 'MEL', 'Asia/Colombo': 'CMB', 'Asia/Kolkata': 'IST' })[tz] || tz.split('/').pop().slice(0, 3).toUpperCase(); }
  function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
  function fmtIn(mins) {
    if (mins <= 0) return 'now';
    const h = Math.floor(mins / 60), m = Math.round(mins % 60);
    return 'in ' + (h ? h + ' h ' : '') + (m || !h ? m + ' min' : '').trim();
  }
  const IATA = { kochi: 'COK', cochin: 'COK', colombo: 'CMB', melbourne: 'MEL', chennai: 'MAA', bengaluru: 'BLR', bangalore: 'BLR', delhi: 'DEL', mumbai: 'BOM', singapore: 'SIN', dubai: 'DXB', 'kuala lumpur': 'KUL', trivandrum: 'TRV', thiruvananthapuram: 'TRV' };
  function airport(name) { const n = name.trim().toLowerCase(); return IATA[n] || n.slice(0, 3).toUpperCase(); }
  // Recognise flight items such as "Flight UL 168 (…, PNR FQHCLH, …) – dep Kochi T3 16:15 → arr Colombo 17:25".
  function parseFlight(it) {
    if (it.flight && it.flight.no) {
      const f = it.flight;
      return { no: f.no, pnr: f.pnr || '', airline: f.airline || '', bags: f.bags ? String(f.bags) : '',
        from: f.from || '', fromTerm: f.fromTerm || '', dep: f.dep || it.time || '', to: f.to || '', toName: f.toName || '', toTerm: f.toTerm || '', arr: f.arr || '' };
    }
    const text = String(it.text || '');
    if (!/flight/i.test(text)) return null;
    const no = text.match(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{2,4})\b/);
    if (!no) return null;
    const pnr = (text.match(/PNR\s+([A-Z0-9]{5,8})/) || [])[1] || '';
    const leg = text.match(/dep\s+([A-Za-z .]+?)(?:\s+(T\d))?\s+(\d{1,2}:\d{2})\s*→\s*(?:arr\s+)?([A-Za-z .]+?)(?:\s+(T\d))?\s+(\d{1,2}:\d{2})/);
    const airline = (text.match(/\((SriLankan|[A-Z][a-z]+(?: [A-Z][a-z]+)?)[,)]/) || [])[1] || '';
    const bags = (text.match(/(\d+)\s?kg/) || [])[1] || '';
    return {
      no: no[1] + ' ' + no[2], pnr, airline, bags,
      from: leg ? airport(leg[1]) : '', fromTerm: leg ? (leg[2] || '') : '', dep: leg ? leg[3] : itemTime(it),
      to: leg ? airport(leg[4]) : '', toName: leg ? leg[4].trim() : '', toTerm: leg ? (leg[5] || '') : '', arr: leg ? leg[6] : ''
    };
  }
  function geoUrl(geo, text) { return geo ? 'https://www.google.com/maps/search/?api=1&query=' + geo.lat + ',' + geo.lon : mapsUrl(text); }
  function dirUrl(stops) {
    const enc = (s) => (s.geo ? s.geo.lat + ',' + s.geo.lon : s.text);
    const dest = stops[stops.length - 1];
    let u = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(enc(dest));
    const way = stops.slice(0, -1).slice(0, 9).map(enc);
    if (way.length) u += '&waypoints=' + encodeURIComponent(way.join('|'));
    return u;
  }

  function renderDay(key, enter) {
    lastKey = key;
    const days = tripDays();
    const i = days.indexOf(key);
    const lb = label(key);
    const raw = (data.days && data.days[key]) || {};
    const d = day(key);
    const now = nowInTrip();
    const isToday = key === now.date;
    const isPast = key < now.date;
    const cur = isToday ? slotIndexForHour(now.hour) : -1;
    document.body.className = 'day';
    const cmap = cityColors();
    const cityColor = colorFor(d.place, cmap);

    // Every item of the day, in slot order, with its time.
    const all = [];
    SLOTS.forEach((s, k) => d[s.key].forEach((it0) => {
      const it = itemObj(it0);
      const t = itemTime(it);
      const itemTz = it.tz || data.trip.timezone || 'Asia/Kolkata';
      const shift = deviceTz && itemTz !== deviceTz ? tzOffset(itemTz, key) - tzOffset(deviceTz, key) : 0;
      all.push(Object.assign({}, it, { slot: k, t, min: t ? toMin(t) - shift : null, flight: parseFlight(it) }));
    }));
    const nowMin = now.hour * 60;

    // ---- the Up next panel ----
    // Order the day: timed items at their time, untimed ones at the start of
    // their slot (morning 6:00, afternoon 12:00, evening 17:00), stable within.
    all.forEach((x, n) => {
      x.idx = n;
      x.eff = x.min != null ? x.min : SLOTS[x.slot].from * 60;
      x.end = x.min != null ? x.min : SLOTS[x.slot].to * 60;
    });
    // An untimed item is over once a timed item listed after it in the same slot has started.
    all.forEach((x) => { if (x.min == null) all.forEach((y) => { if (y.slot === x.slot && y.idx > x.idx && y.min != null && y.min < x.end) x.end = y.min; }); });
    const ordered = all.slice().sort((a, b) => a.eff - b.eff || a.idx - b.idx);
    const star = all.find((x) => x.star) || null;
    const titleOf = (x) => x.flight ? (x.t ? x.t + ' · ' : '') + 'Flight ' + x.flight.no
      : (x.t && x.text.indexOf(x.t) < 0 ? x.t + ' · ' : '') + x.text;
    const laterLine = (lbl, items) => '<div class="panel-later"><span class="eyebrow-s">' + esc(lbl) + '</span><span>' +
      esc(items.map((x) => x.text).slice(0, 2).join(' · ') + (items.length > 2 ? ' +' + (items.length - 2) : '')) + '</span></div>';
    let head = '', chip = '', title = '', sub = '', subGeo = null, flight = null, later = '', pick = null;
    if (isToday) {
      const upcoming = ordered.filter((x) => x.end >= nowMin);
      pick = upcoming[0] || null;
      if (!pick) { head = 'Nothing else today'; title = 'Free time'; }
      else if (pick.min != null) { head = 'Up next'; chip = fmtIn(pick.min - nowMin); }
      else if (pick.eff <= nowMin) { head = 'Right now · ' + SLOTS[pick.slot].label; chip = String(Math.floor(now.hour)).padStart(2, '0') + ':' + String(Math.floor((now.hour % 1) * 60)).padStart(2, '0'); }
      else head = 'Up next · ' + SLOTS[pick.slot].label;
      flight = (pick && pick.flight ? pick : null) || upcoming.find((x) => x.flight) || null;
      if (star && star !== pick && star.end >= nowMin) later += '<div class="panel-later star-line"><span class="eyebrow-s">★ Highlight' + (star.t ? ' · ' + esc(star.t) : ' · ' + SLOTS[star.slot].label) + '</span><span>' + esc(star.text) + '</span></div>';
      const thenItem = pick && upcoming.find((x) => x !== pick && x !== star && x.slot === pick.slot);
      if (thenItem && thenItem !== flight) later += laterLine('Then' + (thenItem.t ? ' · ' + thenItem.t : ''), [thenItem]);
      const restSlots = SLOTS.map((s, k) => ({ s, k, items: upcoming.filter((x) => x.slot === k && x !== pick && x !== star) })).filter((g) => g.items.length && (!pick || g.k > pick.slot));
      if (restSlots.length) later += laterLine('Later · ' + restSlots[0].s.label, restSlots[0].items);
    } else {
      pick = star || ordered[0] || null;
      const n = diffDays(now.date, key);
      head = (star ? '★ Highlight' : (isPast ? 'This day' : 'First up')); chip = isPast ? 'Past day' : (n === 1 ? 'Tomorrow' : 'in ' + n + ' days');
      if (!pick) title = 'Nothing planned yet';
      flight = (pick && pick.flight ? pick : null) || all.find((x) => x.flight) || null;
      const counts = SLOTS.map((s, k) => all.filter((x) => x.slot === k).length);
      later = '<div class="panel-later"><span class="eyebrow-s">The day</span><span>' + SLOTS.map((s, k) => s.label + ' ' + (counts[k] || '–')).join(' · ') + '</span></div>';
    }
    if (pick) { title = titleOf(pick); sub = pick.where || ''; subGeo = pick.geo || null; }
    let pass = '';
    if (flight) {
      const f = flight.flight;
      const same = title.indexOf(f.no) >= 0;
      pass = '<div class="pass">' +
        '<div class="pass-top"><span class="eyebrow-s">' + (same ? 'Boarding pass' : 'Then · ' + esc(f.dep)) + '</span><span class="pass-airline">' + esc(f.airline) + '</span></div>' +
        (f.from ? '<div class="pass-route"><div><b>' + esc(f.from) + '</b><span>' + esc(f.dep + (f.fromTerm ? ' · Terminal ' + f.fromTerm.slice(1) : '')) + '</span></div>' +
          '<svg viewBox="0 0 40 20" aria-hidden="true"><path d="M2 10h34M30 4l6 6-6 6"/></svg>' +
          '<div class="r"><b>' + esc(f.to) + '</b><span>' + esc([f.arr, f.toTerm ? 'Terminal ' + f.toTerm.slice(1) : f.toName].filter(Boolean).join(' · ')) + '</span></div></div>' : '') +
        '<div class="pass-foot"><b>' + esc(f.no) + '</b>' + (f.pnr ? '<span>PNR <b>' + esc(f.pnr) + '</b></span>' : '') + (f.bags ? '<span>' + esc(f.bags) + ' kg</span>' : '') +
          '<span class="grow"></span>' + (f.pnr ? '<button type="button" class="copy" data-action="copy" data-copy="' + esc(f.pnr) + '">Copy PNR</button>' : '') + '</div>' +
        '</div>';
    }
    const panel = '<section class="panel anim" style="--i:1">' +
      '<div class="panel-main">' +
        '<div class="panel-head"><span class="eyebrow-s">' + esc(head) + '</span>' + (chip ? '<span class="panel-chip">' + esc(chip) + '</span>' : '') + '</div>' +
        '<div class="panel-title' + (ui.starPop ? ' star-pop' : '') + '">' + esc(title) + '</div>' +
        (sub ? '<div class="panel-sub"><span>' + esc(sub) + '</span><a class="btn apricot small-btn" href="' + (subGeo ? 'https://www.google.com/maps/dir/?api=1&destination=' + subGeo.lat + ',' + subGeo.lon : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(sub)) + '" target="_blank" rel="noopener">Directions</a></div>' : '') +
        later +
      '</div>' + pass + '</section>';

    // ---- weather + route tiles ----
    const stops = [];
    all.filter((x) => x.where).map((x) => ({ text: x.where, geo: x.geo || null }))
      .concat(d.stay ? [{ text: d.stay + (d.place ? ', ' + d.place : ''), geo: raw.stayGeo || null }] : [])
      .forEach((s) => { if (!stops.length || stops[stops.length - 1].text !== s.text) stops.push(s); });
    const weatherTile = d.place
      ? '<div class="tile weather" data-weather="' + key + '"><span class="eyebrow-s">Weather · ' + esc(d.place) + '</span><span class="tile-big">…</span><span class="tile-small">Loading forecast</span></div>'
      : '<button class="tile empty" data-action="place-edit"><span class="eyebrow-s">Weather</span><span class="tile-big">Set a place</span><span class="tile-small">No place for this day yet</span></button>';
    const routeTile = stops.length
      ? '<a class="tile route" href="' + dirUrl(stops) + '" target="_blank" rel="noopener"><span class="eyebrow-s">Today\'s route</span><span class="tile-big">' + stops.length + (stops.length === 1 ? ' stop' : ' stops') + '</span><span class="tile-small link">Open in Maps →</span></a>'
      : '<div class="tile"><span class="eyebrow-s">Today\'s route</span><span class="tile-big">No stops</span><span class="tile-small">Add a “where” to an item</span></div>';

    // ---- place / stay editor (opened from the Tonight line) ----
    let place = '';
    if (ui.editPlace) {
      place = '<form class="card place-card" data-form="place">' +
        '<label>Place / city<span class="geo-wrap"><input name="place" data-geo-search value="' + esc(d.place) + '" data-geo="' + esc(raw.placeGeo ? JSON.stringify(raw.placeGeo) : '') + '" data-geo-name="' + esc(raw.placeGeo ? d.place : '') + '" placeholder="Search a town or area, e.g. Kodungallur" autocomplete="off"></span></label>' +
        '<label>Staying at<span class="geo-wrap"><input name="stay" data-geo-search value="' + esc(d.stay) + '" data-geo="' + esc(raw.stayGeo ? JSON.stringify(raw.stayGeo) : '') + '" data-geo-name="' + esc(raw.stayGeo ? d.stay : '') + '" placeholder="Search a hotel or address" autocomplete="off"></span></label>' +
        '<label>Place map link (optional)<input name="placeUrl" type="url" inputmode="url" value="' + esc(raw.placeUrl || '') + '" placeholder="Paste a Google Maps link" autocomplete="off"></label>' +
        '<label>Stay map link (optional)<input name="stayUrl" type="url" inputmode="url" value="' + esc(raw.stayUrl || '') + '" placeholder="Paste a Google Maps link" autocomplete="off"></label>' +
        '<label class="check"><input type="checkbox" name="forward"> Use the same place for the following empty days</label>' +
        '<div class="actions"><span class="hint-s">Pick from the list to pin the exact spot on the map</span><span class="grow"></span><button type="button" class="ghost" data-action="place-cancel">Cancel</button><button class="primary">Save</button></div>' +
        '</form>';
    }

    // ---- the day as one timeline ----
    const addSlot = cur >= 0 ? SLOTS[cur].key : 'morning';
    const dotFor = (it, id, slotKey) => '<button class="tl-dot' + (it.star ? ' on' : '') + '" data-action="star" data-slot="' + slotKey + '" data-id="' + esc(id) + '" aria-pressed="' + (it.star ? 'true' : 'false') + '" aria-label="' + (it.star ? 'Remove highlight' : 'Make this the day’s highlight') + '">' + (it.star ? STAR : '<i></i>') + '</button>';
    const rows = SLOTS.map((s, k) => {
      // Show plans by time. A plan without a time stays right after the plan it followed.
      let last = '';
      const items = d[s.key].map((x, j) => { const it = itemObj(x), t = itemTime(it); if (t) last = t; return { it, j, k: t || last }; })
        .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.j - b.j));
      let tag = '';
      if (isToday) {
        if (k === cur) tag = '<span class="tag now">Now</span>';
        else if (k === cur + 1) tag = '<span class="tag">Next</span>';
        else if (k < cur) tag = '<span class="tag">Done</span>';
      }
      const state = (k === cur ? ' current' : '') + (isToday && k < cur ? ' done' : '');
      if (!items.length) {
        return '<li class="tl-section tl-empty slot-' + s.key + state + '"><button class="tl-add-slot" data-action="add" data-slot="' + s.key + '"><span class="tl-node"></span><span class="tl-label">' + s.label + '</span><span class="muted small">free</span><span class="grow"></span>' + tag + '<span class="tl-plus" aria-hidden="true">+</span><span class="sr-only">Add to ' + s.label + '</span></button></li>';
      }
      const list = items.map(({ it, j }) => {
        const id = it.id || String(j);
        const t = itemTime(it);
        if (ui.editing && ui.editing.slot === s.key && ui.editing.id === id) {
          return '<li class="tl-form"><form class="item-form" data-form="edit" data-slot="' + s.key + '" data-id="' + esc(id) + '">' +
            '<div class="slot-pick" role="radiogroup" aria-label="When">' + SLOTS.map((o) => '<label><input type="radio" name="slot" value="' + o.key + '"' + (o.key === s.key ? ' checked' : '') + '><span>' + o.label + '</span></label>').join('') + '</div>' +
            '<input name="text" value="' + esc(it.text) + '" aria-label="What" required autocomplete="off">' +
            '<div class="row-tw"><input name="time" type="time" value="' + esc(t) + '" aria-label="Time (optional)">' +
            '<span class="geo-wrap"><input name="where" data-geo-search value="' + esc(it.where || '') + '" data-geo="' + esc(it.geo ? JSON.stringify(it.geo) : '') + '" data-geo-name="' + esc(it.geo ? it.where : '') + '" placeholder="Where? (optional)" aria-label="Where" autocomplete="off"></span></div>' +
            costFields(key, exp && exp.items[key + '|' + id], it.text) +
            '<div class="actions"><button type="button" class="danger" data-confirm="Delete?" data-action="item-delete" data-slot="' + s.key + '" data-id="' + esc(id) + '">Delete</button><span class="grow"></span>' +
            '<button type="button" class="ghost" data-action="item-cancel">Cancel</button><button class="primary">Save</button></div></form></li>';
        }
        const c = exp && exp.items[key + '|' + id];
        return '<li class="item tl-item' + (ui.justAdded === id ? ' pop' : '') + '" data-id="' + esc(id) + '" data-slot="' + s.key + '">' +
          dotFor(it, id, s.key) +
          '<span class="item-time">' + (t ? esc(t) + (it.tz ? '<small>' + esc(tzShort(it.tz)) + '</small>' : '') : '<span class="no-time">—</span>') + '</span>' +
          '<div class="item-body"><button class="item-text" data-action="item-edit" data-slot="' + s.key + '" data-id="' + esc(id) + '">' + esc(it.text) + '</button>' +
          ((it.where || c) ? '<div class="item-meta">' +
            (it.where ? '<a class="where" href="' + geoUrl(it.geo, it.where) + '" target="_blank" rel="noopener">' + ICON.pin + '<span>' + esc(it.where) + '</span></a>' : '') +
            (c ? '<span class="cost-chip" style="--c:' + catOf(c.cat).color + '">' + esc(money(c.amt, c.cur)) + '</span>' : '') +
            '</div>' : '') + '</div></li>';
      }).join('');
      return '<li class="tl-section slot-' + s.key + state + '"><span class="tl-node"></span><span class="tl-label">' + s.label + '</span><span class="muted small">' + s.range + '</span><span class="grow"></span>' + tag + '</li>' + list;
    }).join('');
    const stayHref = raw.stayUrl ? esc(raw.stayUrl) : raw.stayGeo ? 'https://www.google.com/maps/dir/?api=1&destination=' + raw.stayGeo.lat + ',' + raw.stayGeo.lon : d.stay ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d.stay + (d.place ? ', ' + d.place : '')) : '';
    const tonight = ui.editPlace ? '' :
      '<div class="tonight">' + ICON.moon +
        '<button class="tonight-text" data-action="place-edit" aria-label="Edit place and stay"><span class="eyebrow-s">Tonight</span><span>' + esc(d.stay || d.place || 'Where are you staying?') + (d.stay && d.place ? '<small> · ' + esc(d.place) + '</small>' : '') + '</span></button>' +
        (d.stay ? '<a class="nav-link" href="' + stayHref + '" target="_blank" rel="noopener">Navigate</a>'
          : raw.placeUrl ? '<a class="nav-link" href="' + esc(raw.placeUrl) + '" target="_blank" rel="noopener">Navigate</a>'
          : '<button class="tonight-add" data-action="place-edit">+ Add stay</button>') +
      '</div>';
    const addForm = ui.adding
      ? '<form class="item-form tl-addform" data-form="add" data-slot="' + esc(ui.adding) + '">' +
        '<div class="slot-pick" role="radiogroup" aria-label="When">' + SLOTS.map((s) => '<label><input type="radio" name="slot" value="' + s.key + '"' + (s.key === ui.adding ? ' checked' : '') + '><span>' + s.label + '</span></label>').join('') + '</div>' +
        '<input name="text" placeholder="What are you doing?" aria-label="What" required autocomplete="off">' +
        '<div class="row-tw"><input name="time" type="time" aria-label="Time (optional)">' +
        '<span class="geo-wrap"><input name="where" data-geo-search placeholder="Where? (optional)" aria-label="Where" autocomplete="off"></span></div>' +
        costFields(key, null, '') +
        '<div class="actions"><span class="grow"></span><button type="button" class="ghost" data-action="add-cancel">Done</button><button class="primary apricot">Add</button></div></form>'
      : '<button class="btn apricot wide tl-add" data-action="add" data-slot="' + addSlot + '">' + ICON.plus + '<span>Add a plan</span></button>';
    const anyStar = all.some((x) => x.star);
    const tip = all.length && !anyStar && !localStorage.getItem('indiatrip.tip.star')
      ? '<div class="tl-tip">' + STAR + '<span>Tap a dot, or hold a plan, to make it the day’s highlight</span><button class="note-x" data-action="tip-close" aria-label="Dismiss tip">×</button></div>' : '';
    const slotsHtml = '<section class="card timeline anim" style="--i:4" aria-label="The day"><ul class="tl">' + rows + '</ul>' + tonight + addForm + tip + '</section>';

    // ---- info notes (don't count as plans) ----
    const notes = raw.notes || [];
    const noteForm = '<form class="note-form" data-form="note"><input name="text" placeholder="e.g. Free cancellation ends today" aria-label="Info note" required autocomplete="off">' +
      '<div class="actions"><span class="grow"></span><button type="button" class="ghost" data-action="note-cancel">Cancel</button><button class="primary">Add note</button></div></form>';
    const notesHtml = (notes.length || ui.addingNote)
      ? '<section class="notes anim" style="--i:3" aria-label="Info notes">' +
        notes.map((n) => '<div class="note">' + ICON.info + '<span>' + esc(n.text) + '</span><button class="note-x" data-confirm="Delete?" data-action="note-delete" data-id="' + esc(n.id) + '" aria-label="Remove note">×</button></div>').join('') +
        (ui.addingNote ? noteForm : '') + '</section>'
      : '';
    const addNoteBtn = ui.addingNote ? '' : '<button class="add-note" data-action="note-add">' + ICON.info + '<span>Add an info note</span></button>';
    // ---- spends that aren't plans ----
    const extras = (exp && exp.extras[key]) || [];
    const extrasHtml = expState === 'open' && extras.length
      ? '<section class="card extras anim" style="--i:7" aria-label="Other spends"><div class="card-title">Other spends</div>' +
        extras.map((x) => extraRow(x, key)).join('') +
        '</section>'
      : '';
    const addExtraBtn = expState === 'open' ? '<button class="add-note" data-action="qa-open" data-day="' + key + '">' + ICON.plus + '<span>Add an expense</span></button>' : '';

    // ---- tomorrow ----
    let tomorrow = '';
    if (i < days.length - 1) {
      const nk = days[i + 1], nd = day(nk), nl = label(nk);
      const firsts = SLOTS.flatMap((s) => nd[s.key].map((x) => itemObj(x).text)).slice(0, 2);
      tomorrow = '<a class="tomorrow anim" style="--i:8" href="#/day/' + nk + '" data-dir="next"><div><span class="eyebrow-s">' + (isToday ? 'Tomorrow' : 'Next day') + ' · ' + esc(nl.wd + ' ' + nl.date + ' ' + nl.mon) + '</span>' +
        '<span class="tomorrow-text">' + esc([nd.place, firsts.join(', ')].filter(Boolean).join(' · ') || 'Nothing planned yet') + '</span></div>' + ICON.next + '</a>';
    }

    app.innerHTML =
      '<header class="day-head2 anim" style="--i:0">' +
        '<div class="day-bar-top">' +
          '<a class="icon-btn" href="#/" aria-label="Back to overview">' + ICON.back + '</a>' +
          '<span class="grow"></span>' +
          '<div class="day-nav-pill">' +
            (i > 0 ? '<a href="#/day/' + days[i - 1] + '" data-dir="prev" aria-label="Previous day">' + ICON.prev + '</a>' : '<span class="off" aria-hidden="true">' + ICON.prev + '</span>') +
            '<i aria-hidden="true"></i>' +
            (i < days.length - 1 ? '<a href="#/day/' + days[i + 1] + '" data-dir="next" aria-label="Next day">' + ICON.next + '</a>' : '<span class="off" aria-hidden="true">' + ICON.next + '</span>') +
          '</div>' +
        '</div>' +
        '<h1 class="day-big" style="view-transition-name:daytitle">' + esc(lb.wd + ' ' + lb.date + ' ' + lb.mon) + '</h1>' +
        '<div class="day-meta"><span>Day ' + (i + 1) + ' of ' + days.length + (isToday ? ' · Today' : '') + (d.place ? ' · ' + esc(d.place) : '') + '</span>' + spendChip(key) + '</div>' +
      '</header>' +
      panel +
      '<div class="tiles anim" style="--i:2">' + weatherTile + routeTile + '</div>' +
      notesHtml + slotsHtml + place + extrasHtml + '<div class="add-row">' + addExtraBtn + addNoteBtn + '</div>' + tomorrow +
      '<div class="foot">' + syncBadge() + '</div>' + quickAddSheet(false);
    document.body.classList.toggle('qa-open', !!spendUi.qa);
    wireQuickAdd();

    if (d.place) loadWeather(key, d.place, raw.placeGeo);
    const focus = app.querySelector('form[data-form="add"] [name="text"], form[data-form="edit"] [name="text"], form[data-form="place"] [name="place"], form[data-form="note"] [name="text"], form[data-form="extra"] [name="text"]');
    if (focus) focus.focus({ preventScroll: !ui.editPlace && !ui.adding && !ui.editing });
  }

  // ---------- weather (Open-Meteo, free, no key) ----------
  const WX_KEY = 'indiatrip.wx';
  function wxCache() { try { return JSON.parse(localStorage.getItem(WX_KEY)) || {}; } catch (e) { return {}; } }
  function wxStore(k, v) { const c = wxCache(); c[k] = v; try { localStorage.setItem(WX_KEY, JSON.stringify(c)); } catch (e) { /* full */ } }
  function wxDescribe(code) {
    if (code === 0) return ['Clear', 'sun'];
    if (code <= 2) return ['Partly cloudy', 'partly'];
    if (code === 3) return ['Cloudy', 'cloud'];
    if (code === 45 || code === 48) return ['Fog', 'cloud'];
    if (code >= 51 && code <= 57) return ['Drizzle', 'rain'];
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ['Rain', 'rain'];
    if (code >= 71 && code <= 77) return ['Snow', 'cloud'];
    if (code >= 95) return ['Thunderstorms', 'storm'];
    return ['', 'cloud'];
  }
  const WX_ICON = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    partly: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v1.5M5.6 5.6l1 1M3 12h1.5M17.4 6.6l1-1"/><path d="M8.5 10.5a4 4 0 0 1 7.4-1.6"/><path d="M7 19h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.6A2.8 2.8 0 0 0 7 19z"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 18z"/></svg>',
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>',
    storm: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 14z"/><path d="M12 14l-2 4h3l-2 4"/></svg>'
  };
  async function geocodeName(name) {
    const k = 'geo:' + name.toLowerCase();
    const c = wxCache();
    if (c[k]) return c[k];
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(name));
    const j = await res.json();
    const r = j.results && j.results[0];
    if (!r) return null;
    const geo = { lat: r.latitude, lon: r.longitude };
    wxStore(k, geo);
    return geo;
  }
  async function loadWeather(key, place, geo) {
    const set = (big, small, icon) => {
      const el = app.querySelector('[data-weather="' + key + '"]');
      if (!el) return;
      el.querySelector('.tile-big').innerHTML = (icon ? WX_ICON[icon] : '') + '<span>' + esc(big) + '</span>';
      el.querySelector('.tile-small').textContent = small;
    };
    const ahead = diffDays(nowInTrip().date, key);
    if (ahead > 15) {
      const from = label(fmtDate(addDays(parseDate(key), -15)));
      set('Soon', 'Forecast from ' + from.date + ' ' + from.mon, null);
      return;
    }
    try {
      const g = geo || await geocodeName(place);
      if (!g) { set('—', 'Place not found · pick it from the list', null); return; }
      const ck = 'wx:' + g.lat.toFixed(2) + ',' + g.lon.toFixed(2) + ':' + key;
      const c = wxCache()[ck];
      let day0 = c && Date.now() - c.at < 3 * 3600 * 1000 ? c.v : null;
      if (!day0) {
        const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lon +
          '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&start_date=' + key + '&end_date=' + key;
        const j = await (await fetch(u)).json();
        if (!j.daily || !j.daily.time || !j.daily.time.length) throw new Error('no data');
        day0 = { max: j.daily.temperature_2m_max[0], min: j.daily.temperature_2m_min[0], rain: j.daily.precipitation_probability_max[0], code: j.daily.weather_code[0] };
        wxStore(ck, { at: Date.now(), v: day0 });
      }
      const [desc, icon] = wxDescribe(day0.code);
      set(Math.round(day0.min) + '–' + Math.round(day0.max) + '°', [desc, day0.rain != null ? 'rain ' + day0.rain + '%' : ''].filter(Boolean).join(' · '), icon);
    } catch (e) {
      set('—', 'Forecast unavailable', null);
    }
  }

  // ---------- place search (Photon / OpenStreetMap, free, no key) ----------
  let suggestTimer = null;
  function biasFor() {
    const raw = (data.days && data.days[route().key]) || {};
    return raw.placeGeo || { lat: 10.5, lon: 77.5 }; // South India / Sri Lanka by default
  }
  async function searchPlaces(q) {
    const b = biasFor();
    try {
      const res = await fetch('https://photon.komoot.io/api/?limit=6&lang=en&lat=' + b.lat + '&lon=' + b.lon + '&q=' + encodeURIComponent(q));
      if (!res.ok) throw new Error('photon ' + res.status);
      const j = await res.json();
      return (j.features || []).map((f) => {
        const p = f.properties || {};
        const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.city || '';
        const parts = [p.district || p.locality, p.city, p.county, p.state, p.country].filter((x, n, arr) => x && x !== name && arr.indexOf(x) === n);
        return { name, sub: parts.join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
      }).filter((r) => r.name);
    } catch (e) {
      const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=' + encodeURIComponent(q));
      const j = await res.json();
      return (j.results || []).map((r) => ({ name: r.name, sub: [r.admin2, r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }));
    }
  }
  function closeSuggest(except) {
    app.querySelectorAll('.suggest').forEach((s) => { if (s !== except) s.remove(); });
  }
  function showSuggest(inp, results) {
    closeSuggest();
    if (!results.length || document.activeElement !== inp) return;
    const box = document.createElement('div');
    box.className = 'suggest';
    box.setAttribute('role', 'listbox');
    box.innerHTML = results.map((r, n) => '<button type="button" role="option" data-action="pick-geo" data-n="' + n + '">' + ICON.pin + '<span><b>' + esc(r.name) + '</b><small>' + esc(r.sub) + '</small></span></button>').join('');
    box._results = results;
    box._input = inp;
    inp.closest('.geo-wrap').appendChild(box);
  }
  app.addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-geo-search]');
    if (!inp) return;
    if (inp.value !== inp.dataset.geoName) inp.dataset.geo = '';
    clearTimeout(suggestTimer);
    const q = inp.value.trim();
    if (q.length < 2) { closeSuggest(); return; }
    suggestTimer = setTimeout(async () => {
      try { const r = await searchPlaces(q); if (inp.value.trim() === q) showSuggest(inp, r); } catch (err) { closeSuggest(); }
    }, 300);
  });
  app.addEventListener('focusout', (e) => {
    if (e.target.closest && e.target.closest('input[data-geo-search]')) setTimeout(() => { if (!app.contains(document.activeElement) || !document.activeElement.closest('.suggest')) closeSuggest(); }, 200);
  });
  function readGeo(input) {
    if (!input || !input.dataset.geo || input.value.trim() !== input.dataset.geoName) return null;
    try { return JSON.parse(input.dataset.geo); } catch (e) { return null; }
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
  // A star lifts off the item and flies up into the top panel.
  function flyStar(from, to, done) {
    const a = from.getBoundingClientRect();
    const b0 = to.getBoundingClientRect();
    const scroll = window.scrollY;
    const fly = document.createElement('div');
    fly.className = 'fly-star';
    fly.innerHTML = STAR;
    fly.style.left = (a.left + a.width / 2 - 14) + 'px';
    fly.style.top = (a.top + a.height / 2 - 14) + 'px';
    document.body.appendChild(fly);
    from.classList.add('on', 'launch');
    if (from.classList.contains('tl-dot')) from.innerHTML = STAR;
    // The page scrolls to the top while the star travels, so aim for where the panel will be.
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const dx = (b0.left + 28) - (a.left + a.width / 2);
    const dy = (b0.top + scroll + b0.height / 2) - (a.top + a.height / 2);
    const anim = fly.animate([
      { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
      { transform: 'translate(' + (dx * 0.25) + 'px, ' + (dy * 0.35) + 'px) scale(1.8) rotate(120deg)', opacity: 1, offset: 0.35 },
      { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(0.5) rotate(320deg)', opacity: 0.3 }
    ], { duration: 800, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' });
    anim.onfinish = () => { fly.remove(); done(); };
  }

  // Hold a plan for half a second to make it the highlight.
  let press = null, swallowClick = false;
  app.addEventListener('pointerdown', (e) => {
    if (VIEW) return;
    const row = e.target.closest('.tl-item');
    if (!row || e.target.closest('a, .tl-dot, input, form') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const x = e.clientX, y = e.clientY;
    row.classList.add('pressing');
    press = { row, x, y, timer: setTimeout(() => {
      row.classList.remove('pressing');
      const dot = row.querySelector('.tl-dot');
      press = null; swallowClick = true; setTimeout(() => { swallowClick = false; }, 800);
      if (navigator.vibrate) navigator.vibrate(15);
      if (dot) dot.click();
    }, 500) };
  });
  const cancelPress = () => { if (press) { clearTimeout(press.timer); press.row.classList.remove('pressing'); press = null; } };
  app.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => app.addEventListener(t, cancelPress));
  app.addEventListener('click', (e) => { if (swallowClick && !e.target.closest('.tl-dot')) { swallowClick = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  app.addEventListener('contextmenu', (e) => { if (e.target.closest('.tl-item')) e.preventDefault(); });

  // ---------- events ----------
  // Two-tap delete: the first tap turns the button into "Delete?", a second tap within 3 s confirms.
  function armConfirm(btn) {
    btn.dataset.orig = btn.innerHTML;
    btn.classList.add('confirming');
    btn.textContent = btn.dataset.confirm;
    btn.setAttribute('aria-label', 'Tap again to delete');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { if (btn.isConnected) { btn.classList.remove('confirming'); btn.innerHTML = btn.dataset.orig; btn.setAttribute('aria-label', 'Delete'); } }, 3000);
  }
  app.addEventListener('click', (e) => {
    const guard = e.target.closest('[data-confirm]');
    if (guard && !guard.classList.contains('confirming')) { e.preventDefault(); e.stopImmediatePropagation(); armConfirm(guard); }
  }, true);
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
    if (VIEW && a !== 'copy') return;
    const key = route().key;
    if (a === 'settings') return openSettings();
    if (a === 'spend-sel') { spendUi.sel = b.dataset.v; spendUi.pick = null; localStorage.setItem('indiatrip.spend.sel', spendUi.sel); return render(); }
    if (a === 'qa-open') {
      const today = nowInTrip().date, days = tripDays();
      const v = spendUi.view && spendUi.view.pick;
      spendUi.qa = { day: b.dataset.day || v || (days.indexOf(today) >= 0 ? today : today < days[0] ? 'pre' : days[days.length - 1]), focus: true };
      const sc = app.querySelector('.sp-scroll'); spendUi.prevScroll = sc ? sc.scrollLeft : null;
      const y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (a === 'qa-close') {
      spendUi.qa = null; document.body.classList.remove('qa-open');
      const sc = app.querySelector('.sp-scroll'); spendUi.prevScroll = sc ? sc.scrollLeft : null;
      const y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (a === 'spend-tab' || a === 'spend-all') {
      if (a === 'spend-tab') spendUi.tab = b.dataset.v; else spendUi.all = true;
      const sc = app.querySelector('.sp-scroll'); spendUi.prevScroll = sc ? sc.scrollLeft : null;
      const y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (a === 'spend-pick') {
      spendUi.pick = b.dataset.k; spendUi.tab = 'day'; spendUi.all = false;
      const sc = app.querySelector('.sp-scroll'); spendUi.prevScroll = sc ? sc.scrollLeft : null;
      return render();
    }
    if (a === 'copy') {
      const v = b.dataset.copy;
      (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast('Copied ' + v), () => toast(v));
      return;
    }
    if (a === 'pick-geo') {
      const box = b.closest('.suggest');
      const r = box._results[Number(b.dataset.n)];
      const inp = box._input;
      inp.value = r.name;
      inp.dataset.geo = JSON.stringify({ lat: Number(r.lat.toFixed(5)), lon: Number(r.lon.toFixed(5)), label: [r.name, r.sub].filter(Boolean).join(', ') });
      inp.dataset.geoName = r.name;
      closeSuggest();
      inp.focus();
      return;
    }
    if (a === 'add') { ui = blankUi(); ui.adding = b.dataset.slot; return render(); }
    if (a === 'add-cancel' || a === 'item-cancel' || a === 'place-cancel' || a === 'note-cancel') { ui = blankUi(); return render(); }
    if (a === 'tip-close') { localStorage.setItem('indiatrip.tip.star', '1'); return render(); }
    if (a === 'star') {
      const slot = b.dataset.slot, id = b.dataset.id, turnOn = !b.classList.contains('on');
      localStorage.setItem('indiatrip.tip.star', '1');
      const apply = () => {
        ui.starPop = turnOn;
        change((dd) => {
          const dday = ensureDay(dd, key);
          SLOTS.forEach((s) => dday[s.key].forEach((x, n) => {
            if (!x || typeof x !== 'object') return;
            if ((x.id || String(n)) === id && s.key === slot) { if (turnOn) x.star = true; else delete x.star; }
            else if (turnOn) delete x.star;
          }));
        }, (turnOn ? 'Highlight' : 'Unhighlight') + ' item on ' + key);
      };
      const target = app.querySelector('.panel-title');
      if (!turnOn || !target || reducedMotion()) return apply();
      flyStar(b, target, apply);
      return;
    }
    if (a === 'extra-cancel') { ui = blankUi(); return render(); }
    if (a === 'qa-edit') {
      const dk = b.dataset.day, x = ((exp && exp.extras[dk]) || []).find((y) => y.id === b.dataset.id);
      if (!x) return;
      ui = blankUi();
      spendUi.qa = { day: dk, edit: { id: x.id, from: dk }, x: Object.assign({}, x) };
      const sc = app.querySelector('.sp-scroll'); spendUi.prevScroll = sc ? sc.scrollLeft : null;
      const y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (a === 'extra-delete') {
      const id = b.dataset.id, dk = b.dataset.day || key;
      changeExpenses((e) => { e.extras[dk] = (e.extras[dk] || []).filter((x) => x.id !== id); if (!e.extras[dk].length) delete e.extras[dk]; }, 'Update expenses');
      return;
    }
    if (a === 'lock') { localStorage.removeItem(PASS_KEY); exp = null; expState = data.vault ? 'locked' : 'none'; return render(); }
    if (a === 'note-add') { ui = blankUi(); ui.addingNote = true; return render(); }
    if (a === 'note-delete') {
      const id = b.dataset.id;
      change((dd) => { const dday = ensureDay(dd, key); dday.notes = (dday.notes || []).filter((n) => n.id !== id); if (!dday.notes.length) delete dday.notes; }, 'Remove note on ' + key);
      return;
    }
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
    const time = String(fd.get('time') || '').trim();
    const whereGeo = readGeo(f.elements.where);
    const clearStars = (dday) => SLOTS.forEach((s) => dday[s.key].forEach((x) => { if (x && typeof x === 'object') delete x.star; }));
    const kind = f.dataset.form;
    if (kind === 'pass-set' || kind === 'pass-unlock') {
      const pass = String(fd.get('pass') || '');
      if (kind === 'pass-set') {
        if (pass.length < 6) { ui.passError = 'Use at least 6 characters.'; return render(); }
        if (pass !== String(fd.get('pass2') || '')) { ui.passError = 'The two passphrases don’t match.'; return render(); }
        localStorage.setItem(PASS_KEY, pass); exp = emptyExp(); expState = 'open';
        changeExpenses(() => {}, 'Set up expenses');
        return;
      }
      (data.vault ? decryptExp(data.vault, pass) : Promise.resolve(emptyExp())).then((o) => {
        localStorage.setItem(PASS_KEY, pass); exp = o; expState = 'open'; render({ enter: true });
      }, () => { ui.passError = 'That passphrase didn’t work.'; render(); });
      return;
    }
    if (kind === 'quick') {
      const cost = readCost(fd);
      if (!cost) { toast('Add the amount'); f.elements.amt.focus(); return; }
      const dk = String(fd.get('day') || spendUi.qa.day), cat = String(fd.get('cat') || cost.cat);
      const ed = spendUi.qa.edit;
      const x = Object.assign({ id: ed ? ed.id : uid(), text: text || (cat === 'activities' ? 'Tickets' : catOf(cat).label) }, cost, { cat });
      spendUi.qa = null; document.body.classList.remove('qa-open');
      if (ed) {
        changeExpenses((e) => {
          const from = e.extras[ed.from] || [];
          const i = from.findIndex((y) => y.id === ed.id);
          if (ed.from === dk && i >= 0) { from[i] = Object.assign({}, from[i], x); return; }
          if (i >= 0) from.splice(i, 1);
          if (!from.length) delete e.extras[ed.from];
          const l = (e.extras[dk] = e.extras[dk] || []);
          if (!l.some((y) => y.id === x.id)) l.push(Object.assign({}, x));
        }, 'Update expenses');
        toast(ed.from === dk ? 'Saved' : 'Moved to ' + qaDayLabel(dk));
        return;
      }
      if (dk !== 'pre') { spendUi.pick = dk; spendUi.tab = 'day'; spendUi.all = false; }
      changeExpenses((e) => { const l = (e.extras[dk] = e.extras[dk] || []); if (!l.some((y) => y.id === x.id)) l.push(Object.assign({}, x)); }, 'Update expenses');
      toast('Added ' + money(x.amt, x.cur) + ' to ' + qaDayLabel(dk));
      return;
    }
    if (kind === 'extra') {
      const cost = readCost(fd);
      if (!text || !cost) { toast('Add what it was and the amount'); return; }
      if (f.dataset.id) {
        const id = f.dataset.id, dk = f.dataset.day || key, cat = String(fd.get('cat') || cost.cat);
        ui.editingExtra = null;
        changeExpenses((e) => { (e.extras[dk] || []).forEach((y) => { if (y.id === id) Object.assign(y, { text, amt: cost.amt, cur: cost.cur, cat }); }); }, 'Update expenses');
        return;
      }
      const x = Object.assign({ id: uid(), text }, cost);
      const dk = f.dataset.day || key;
      ui.addingExtra = false;
      changeExpenses((e) => { const l = (e.extras[dk] = e.extras[dk] || []); if (!l.some((y) => y.id === x.id)) l.push(Object.assign({}, x)); }, 'Update expenses');
      return;
    }
    if (kind === 'note') {
      if (!text) return;
      const note = { id: uid(), text };
      ui.addingNote = false;
      change((dd) => { const dday = ensureDay(dd, key); dday.notes = dday.notes || []; if (!dday.notes.some((n) => n.id === note.id)) dday.notes.push(Object.assign({}, note)); }, 'Add note on ' + key);
      return;
    }
    if (kind === 'add') {
      if (!text) return;
      const slot = String(fd.get('slot') || f.dataset.slot);
      const item = { id: uid(), text };
      if (time) item.time = time;
      if (where) item.where = where;
      if (where && whereGeo) item.geo = whereGeo;
      ui.adding = slot; // keep the form open for quick entry of several items
      ui.justAdded = item.id;
      change((dd) => { const list = ensureDay(dd, key)[slot]; if (!list.some((x) => x && x.id === item.id)) list.push(Object.assign({}, item)); }, 'Add "' + text + '" on ' + key);
      const addCost = expState === 'open' ? readCost(fd) : null;
      if (addCost) changeExpenses((e) => { e.items[key + '|' + item.id] = Object.assign({}, addCost); }, 'Update expenses');
    } else if (kind === 'edit') {
      if (!text) return;
      const slot = f.dataset.slot, id = f.dataset.id;
      const before = day(key)[slot].map(itemObj).find((it, n) => (it.id || String(n)) === id);
      const finalId = (before && before.id) || uid();
      ui.editing = null;
      change((dd) => {
        const list = ensureDay(dd, key)[slot];
        const j = list.findIndex((it, n) => (itemObj(it).id || String(n)) === id);
        if (j < 0) return;
        const it = Object.assign({}, itemObj(list[j]), { text });
        if (!it.id) it.id = finalId;
        if (where) it.where = where; else delete it.where;
        if (where && whereGeo) it.geo = whereGeo; else if (!where || f.elements.where.value.trim() !== (itemObj(list[j]).where || '')) delete it.geo;
        if (time) it.time = time; else delete it.time;
        const to = String(fd.get('slot') || slot);
        if (to !== slot && SLOTS.some((o) => o.key === to)) { list.splice(j, 1); ensureDay(dd, key)[to].push(it); }
        else list[j] = it;
      }, 'Edit item on ' + key);
      if (expState === 'open') {
        const cost = readCost(fd), ck = key + '|' + finalId, old = exp.items[ck] || exp.items[key + '|' + id];
        if (JSON.stringify(cost) !== JSON.stringify(old || null)) {
          changeExpenses((e) => { delete e.items[key + '|' + id]; if (cost) e.items[ck] = Object.assign({}, cost); else delete e.items[ck]; }, 'Update expenses');
        }
      }
    } else if (kind === 'place') {
      const placeV = String(fd.get('place') || '').trim();
      const stayV = String(fd.get('stay') || '').trim();
      const forward = !!fd.get('forward');
      const placeGeo = readGeo(f.elements.place), stayGeo = readGeo(f.elements.stay);
      const stayUrlV = String(fd.get('stayUrl') || '').trim();
      const MAPS_LINK = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\//i;
      const stayUrl = MAPS_LINK.test(stayUrlV) ? stayUrlV : '';
      const placeUrlV = String(fd.get('placeUrl') || '').trim();
      const placeUrl = MAPS_LINK.test(placeUrlV) ? placeUrlV : '';
      const prevPlace = day(key).place, prevStay = day(key).stay;
      const days = tripDays();
      ui.editPlace = false;
      change((dd) => {
        const apply = (k) => {
          const d = ensureDay(dd, k);
          if (placeV) d.place = placeV; else delete d.place;
          if (placeV && placeGeo) d.placeGeo = placeGeo; else if (!placeV || placeV !== prevPlace) delete d.placeGeo;
          if (stayV) d.stay = stayV; else delete d.stay;
          if (stayV && stayGeo) d.stayGeo = stayGeo; else if (!stayV || stayV !== prevStay) delete d.stayGeo;
          if (stayV && stayUrl) d.stayUrl = stayUrl; else delete d.stayUrl;
          if (placeV && placeUrl) d.placeUrl = placeUrl; else delete d.placeUrl;
        };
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
    if (e.key === 'Escape' && spendUi.qa) { spendUi.qa = null; document.body.classList.remove('qa-open'); render(); return; }
    if (e.key === 'Escape' && (ui.adding || ui.editing || ui.editPlace || ui.addingNote || ui.addingExtra)) { ui = blankUi(); render(); }
  });

  // Swipe left / right on a day to move between days.
  let touch = null;
  app.addEventListener('touchstart', (e) => {
    if (route().view !== 'day' || spendUi.qa || e.touches.length !== 1 || e.target.closest('input, form')) { touch = null; return; }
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
        await openVault();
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
  if (VIEW) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      fetch('trip.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.ok ? r.json() : null).then((d) => { if (d) { data = d; render(); } }).catch(() => {});
    });
  }
  // Refresh "now" (sun position, today highlight) every minute when idle.
  setInterval(() => { if (idle() && !dlg.open && !document.hidden) render(); }, 60000);

  // Install as an app / work offline.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  loadData().then(async (d) => { data = d; if (!syncState) syncState = hasGitHub() ? 'saved' : ''; await openVault(); render({ enter: true }); })
    .catch((e) => { app.innerHTML = '<p class="loading">' + esc(e.message) + '</p>'; });
})();
