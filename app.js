/* =====================================================================
   منصة فيدباك VIP · VVIP · قمة YES2026
   يشتغل بدون إنترنت: الاستمارات والتسجيلات تنحفظ بالجهاز (IndexedDB)،
   وما يطلع شي إلا بعد موافقة المتطوع، ويرتفع تلقائياً أول ما يرجع النت.
   ===================================================================== */
(function () {
  'use strict';
  const API_URL = 'https://script.google.com/macros/s/AKfycbxqLFD6kprRmc6ueazF-dOpt5BB4GyDrh1jkTZWuQlYBjr-91U-krDHvRqICok480OqJw/exec';
  const VERSION = '4.0 · 8 كانون الأول 2026';
  const DATA = window.YES_DATA;
  const A = window.YESAgent;
  const PART = 4 * 1024 * 1024;              // حجم جزء الرفع
  const DAYS = { 1: 'اليوم الأول', 2: 'اليوم الثاني', 3: 'اليوم الثالث', 0: 'طول القمة' };
  const POINTS = { vip: 2, vvip: 3 }, REC_BONUS = 1;
  const PORTABLE = location.protocol === 'file:';
  const $app = document.getElementById('app');

  /* ================= أدوات ================= */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const k in (props || {})) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(9)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
    return el;
  }
  const ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    inbox: '<path d="M4 13l2-8h12l2 8"/><path d="M4 13v6h16v-6h-5l-1 2h-4l-1-2z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    next: '<path d="M15 6l-6 6 6 6"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
  };
  const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICONS[n] || ''; return s; };
  function toast(msg, ms) { const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), ms || 2600); }
  function uid() { try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { } return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); const m = Math.floor(s / 60), x = s % 60; return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function normName(s) { return String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(); }
  function initials(n) { return String(n || '').replace(/^(الأستاذ|الدكتور|البروفيسور|المهندس|أ\.د\.|د\.|م\.|شيف)\s+/, '').split(/\s+/).slice(0, 2).map((w) => w[0] || '').join(''); }
  function isEmpty(v) { if (v == null) return true; if (typeof v === 'string') return !v.trim(); if (Array.isArray(v)) return !v.length; return false; }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
  function dayOf(iso) { const k = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Baghdad' }); return ({ '2026-12-13': 1, '2026-12-14': 2, '2026-12-15': 3 })[k] || 0; }
  function blobToB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); }); }
  async function copy(text) { try { await navigator.clipboard.writeText(text); toast('انتسخ ✓'); } catch (e) { prompt('انسخ:', text); } }

  /* ================= التخزين بالجهاز ================= */
  const MEM = { kv: new Map(), recs: new Map(), outbox: new Map() };
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const r = indexedDB.open('yes-vip', 1);
        r.onupgradeneeded = () => { const d = r.result; ['kv', 'recs', 'outbox'].forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  const rq = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function dget(st, k) { const d = await idb(); if (!d) return MEM[st].get(k); return rq(d.transaction(st).objectStore(st).get(k)); }
  async function dput(st, k, v) { const d = await idb(); if (!d) { MEM[st].set(k, v); return; } return rq(d.transaction(st, 'readwrite').objectStore(st).put(v, k)); }
  async function ddel(st, k) { const d = await idb(); if (!d) { MEM[st].delete(k); return; } return rq(d.transaction(st, 'readwrite').objectStore(st).delete(k)); }
  async function dkeys(st) { const d = await idb(); if (!d) return [...MEM[st].keys()]; return rq(d.transaction(st).objectStore(st).getAllKeys()); }
  async function dall(st) { const d = await idb(); if (!d) return [...MEM[st].values()]; return rq(d.transaction(st).objectStore(st).getAll()); }

  /* ================= الخادم ================= */
  async function api(fn, ...args) {
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), fn === 'audio_put' || fn === 'admin_forms' ? 360000 : 35000);
    try {
      const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args }), signal: ctl.signal, redirect: 'follow' });
      const j = await r.json();
      setOnline(true);
      return j;
    } catch (e) {
      setOnline(false);
      throw e;
    } finally { clearTimeout(tm); }
  }

  /* ================= الحالة ================= */
  const S = {
    screen: 'login', me: null, board: null, online: navigator.onLine, outbox: [], drafts: [],
    settings: { asr: 'base', live: false, theme: 'auto' },
    filter: 'all', search: '', iv: null, admin: { key: sessionStorage.getItem('yes_admin') || '', tab: 'vols' }, big: false
  };
  const PEOPLE = DATA.people;
  const byId = (id) => PEOPLE.find((p) => p.id === id);
  function setOnline(v) { if (S.online !== v) { S.online = v; paintBar(); if (v) sync(); } }

  async function loadState() {
    S.me = (await dget('kv', 'me')) || null;
    S.settings = Object.assign(S.settings, (await dget('kv', 'settings')) || {});
    S.board = (await dget('kv', 'board')) || null;
    applyTheme();
    await refreshLocal();
  }
  async function refreshLocal() {
    S.outbox = (await dall('outbox')).sort((a, b) => (a.at || 0) - (b.at || 0));
    const keys = await dkeys('kv');
    S.drafts = [];
    for (const k of keys) if (String(k).startsWith('draft:')) { const d = await dget('kv', k); if (d) S.drafts.push(d); }
    S.drafts.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }
  function applyTheme() { if (S.settings.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', S.settings.theme); }
  const saveSettings = () => dput('kv', 'settings', S.settings);

  /* ================= الرفع التلقائي ================= */
  let syncing = false;
  async function sync() {
    if (syncing || !S.me) return;
    syncing = true; paintBar();
    try {
      await refreshLocal();
      for (const it of S.outbox) {
        if (it.kind === 'form') {
          const r = await api('submit', it.payload);
          if (r && r.ok) { await ddel('outbox', it.id); if (!r.duplicate) S.lastPts = r.points; }
          else if (r && r.code === 'auth') { it.err = 'الحساب أو الرمز تغيّر: سجّل دخول من جديد'; await dput('outbox', it.id, it); break; }
          else { it.err = (r && r.msg) || 'رفض الخادم الاستمارة'; it.tries = (it.tries || 0) + 1; await dput('outbox', it.id, it); }
        } else if (it.kind === 'audio') {
          if (await dget('outbox', 'f:' + it.formId)) continue; // الاستمارة لازم ترتفع قبل تسجيلها
          const rec = await dget('recs', it.recId);
          if (!rec || !rec.blob) { it.err = 'التسجيل مو موجود بالجهاز'; await dput('outbox', it.id, it); continue; }
          const total = Math.max(1, Math.ceil(rec.blob.size / PART));
          for (let p = it.part || 0; p < total; p++) {
            const b64 = await blobToB64(rec.blob.slice(p * PART, (p + 1) * PART));
            const r = await api('audio_put', S.me.id, S.me.pin, it.meta, p, total, b64);
            if (!r || !r.ok) { it.err = (r && r.msg) || 'تعذر رفع التسجيل'; await dput('outbox', it.id, it); throw new Error(it.err); }
            it.part = p + 1; it.total = total; it.err = ''; await dput('outbox', it.id, it); paintOutbox();
          }
          await ddel('outbox', it.id);
          rec.uploaded = Date.now(); await dput('recs', it.recId, rec);
        }
      }
    } catch (e) { /* بدون نت: نرجع نحاول بعدين */ }
    finally {
      syncing = false;
      await refreshLocal();
      paintBar(); paintOutbox();
      if (S.screen === 'home' || S.screen === 'board') loadBoard();
    }
  }
  setInterval(() => { if (navigator.onLine && S.outbox.length) sync(); }, 20000);
  window.addEventListener('online', () => { S.online = true; sync(); paintBar(); });
  window.addEventListener('offline', () => { S.online = false; paintBar(); });

  async function loadBoard() {
    try { const b = await api('board'); if (b && b.ok !== false) { S.board = b; dput('kv', 'board', b); if (S.screen === 'home') paintHomeKpis(); if (S.screen === 'board') render(); } } catch (e) { }
  }

  /* ================= الشريط العلوي ================= */
  let barEl = null;
  function bar(title, back) {
    const pend = S.outbox.length;
    const dot = !S.online ? 'off' : (pend || syncing) ? 'wait' : 'ok';
    const label = !S.online ? (pend ? 'بدون نت · ' + pend + ' بالانتظار' : 'بدون نت') : syncing ? 'يرفع…' : pend ? pend + ' بالانتظار' : 'متصل';
    barEl = h('header', { class: 'bar noprint' }, h('div', { class: 'bar-in' },
      back ? h('button', { class: 'iconbtn', 'aria-label': 'رجوع', onclick: back }, icon('back')) : null,
      h('button', { class: 'brand', onclick: () => S.me && go('home') }, h('span', { class: 'brand-mark' }, 'VIP'), h('span', null, title || 'فيدباك VIP')),
      h('span', { class: 'spacer' }),
      S.me ? h('button', { class: 'pill', onclick: () => go('outbox'), 'aria-label': 'الصادر: ' + label }, h('span', { class: 'dot ' + dot }), label) : null,
      S.me ? h('button', { class: 'iconbtn', 'aria-label': 'لوحة المتصدرين', onclick: () => go('board') }, icon('trophy')) : null,
      h('button', { class: 'iconbtn', 'aria-label': 'الإعدادات', onclick: () => go('settings') }, icon('gear'))
    ));
    return barEl;
  }
  function paintBar() { if (!barEl || !barEl.isConnected) return; const nb = bar(barEl._title, barEl._back); nb._title = barEl._title; nb._back = barEl._back; barEl.replaceWith(nb); barEl = nb; }
  function withBar(title, back, ...kids) { const b = bar(title, back); b._title = title; b._back = back; return [b, ...kids]; }

  /* ================= الدخول ================= */
  function screenLogin() {
    const err = h('p', { class: 'err', role: 'alert', style: 'color:var(--danger);font-weight:600' });
    const nm = h('input', { type: 'text', id: 'vname', autocomplete: 'name', placeholder: 'اسمك مثل ما سجّله رئيس القسم', maxlength: '60' });
    const pin = h('input', { type: 'tel', id: 'vpin', inputmode: 'numeric', maxlength: '4', placeholder: '4 أرقام', autocomplete: 'off' });
    const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'دخول');
    async function submit(e) {
      e.preventDefault(); err.textContent = '';
      const name = nm.value.trim(), p = pin.value.trim();
      if (!name || !/^\d{4}$/.test(p)) { err.textContent = 'اكتب اسمك والرمز (4 أرقام)'; return; }
      btn.disabled = true; btn.textContent = 'لحظة…';
      try {
        const r = await api('login', name, p);
        if (!r.ok) { err.textContent = r.msg || 'الاسم أو الرمز غلط'; return; }
        S.me = { id: r.id, name: r.name, team: r.team, pin: p };
        await dput('kv', 'me', S.me);
        await dput('kv', 'cred:' + normName(name) + ':' + p, S.me); // دخول بدون نت لاحقاً
        go('home'); sync(); loadBoard();
      } catch (x) {
        const c = await dget('kv', 'cred:' + normName(name) + ':' + p);
        if (c) { S.me = c; await dput('kv', 'me', c); toast('دخول بدون نت ✓'); go('home'); }
        else err.textContent = 'ماكو إنترنت. أول دخول يحتاج نت، بعدها يشتغل بدونه.';
      } finally { btn.disabled = false; btn.textContent = 'دخول'; }
    }
    return withBar('فيدباك VIP', null, h('main', { class: 'wrap' },
      h('div', { class: 'card' },
        h('h1', null, 'مقابلات VIP و VVIP'),
        h('p', { class: 'muted' }, 'قمة ريادة الأعمال للشباب 2026 · قصر الثقافة، النجف · 13–15 كانون الأول'),
        h('form', { class: 'stack', onsubmit: submit },
          h('label', { class: 'f', for: 'vname' }, 'الاسم', nm),
          h('label', { class: 'f', for: 'vpin' }, 'الرمز', pin),
          err, btn)),
      h('div', { class: 'card flat' },
        h('h3', null, 'شلون يشتغل'),
        h('ol', { style: 'margin:0;padding-inline-start:20px', class: 'stack small' },
          h('li', null, 'تختار الشخصية من صورها، وتطلعلك أسئلتها الخاصة.'),
          h('li', null, 'تشغّل المايك بموافقة الضيف: الإيجنت المحلي يسمع ويعبّي الاستمارة وحده، حتى بدون نت.'),
          h('li', null, 'تراجع الأجوبة وتوافق، وبس بعدها تنرسل الاستمارة والتسجيل.'),
          h('li', null, 'Codex على لابتوب رئيس القسم يدقق التسجيل ويقترح تصحيحات، وما تنعتمد إلا بموافقة إنسان.'))),
      h('p', { class: 'muted small', style: 'text-align:center' }, VERSION, PORTABLE ? ' · نسخة اللابتوب' : '')));
  }

  /* ================= الرئيسية ================= */
  function myRow() { return ((S.board && S.board.volunteers) || []).find((v) => v.id === (S.me && S.me.id)); }
  function doneCount(pid) { return (S.board && S.board.sessions && S.board.sessions[pid]) || 0; }
  let kpiEl = null;
  function kpis() {
    const me = myRow() || { forms: 0, points: 0, recs: 0, d: {} };
    const list = (S.board && S.board.volunteers) || [];
    const rank = list.findIndex((v) => v.id === (S.me && S.me.id));
    const today = dayOf(new Date().toISOString());
    kpiEl = h('div', { class: 'kpis' },
      h('div', { class: 'kpi' }, h('b', null, me.points || 0), h('span', null, 'نقاطك')),
      h('div', { class: 'kpi' }, h('b', null, me.forms || 0), h('span', null, 'مقابلاتك')),
      h('div', { class: 'kpi' }, h('b', null, today ? ((me.d || {})[today] || 0) : (me.recs || 0)), h('span', null, today ? 'اليوم' : 'ويا تسجيل')),
      h('div', { class: 'kpi' }, h('b', null, rank >= 0 ? '#' + (rank + 1) : '–'), h('span', null, 'ترتيبك')));
    return kpiEl;
  }
  function paintHomeKpis() { if (kpiEl && kpiEl.isConnected) kpiEl.replaceWith(kpis()); paintPeople(); }
  let peopleEl = null;
  function peopleList() {
    const q = normName(S.search);
    const f = S.filter;
    const match = (p) => {
      if (q && !normName(p.name + ' ' + p.role + ' ' + p.group).includes(q)) return false;
      if (f === 'vvip') return p.tier === 'vvip';
      if (f === 'todo') return !doneCount(p.id);
      if (f === 'speakers') return !/رواد|سفراء/.test(p.group);
      if (f === 'founders') return p.group === 'رواد الستاند أب';
      if (f === 'amb') return p.groups.includes('سفراء القمة');
      return true;
    };
    const wrap = h('div', { class: 'stack' });
    let any = false;
    DATA.groups.forEach((g) => {
      const ps = PEOPLE.filter((p) => p.group === g && match(p));
      if (!ps.length) return;
      any = true;
      const day = ps[0].day;
      wrap.append(h('div', { class: 'group-h' }, h('h2', null, g), h('span', { class: 'muted small' }, (day ? DAYS[day] + ' · ' : '') + ps.length)));
      wrap.append(h('div', { class: 'people' }, ps.map((p) => {
        const n = doneCount(p.id);
        return h('button', { class: 'person' + (n ? ' done' : ''), onclick: () => startInterview(p.id) },
          h('div', { class: 'ph' }, p.photo ? h('img', { src: p.photo, alt: '', loading: 'lazy' }) : initials(p.name)),
          h('div', null, h('b', null, p.name), h('small', null, p.role),
            h('div', { class: 'tags' }, p.tier === 'vvip' ? h('span', { class: 'tag vvip' }, 'VVIP') : null,
              h('span', { class: 'tag' }, qCount(p) + ' سؤال'), n ? h('span', { class: 'tag done' }, '✓ انقابل' + (n > 1 ? ' ×' + n : '')) : null)));
      })));
    });
    if (!any) wrap.append(h('p', { class: 'empty' }, 'ماكو نتيجة. جرّب «شخصية أخرى» تحت.'));
    peopleEl = wrap;
    return wrap;
  }
  function paintPeople() { if (peopleEl && peopleEl.isConnected) peopleEl.replaceWith(peopleList()); }

  function screenHome() {
    const filters = [['all', 'الكل'], ['todo', 'ما انقابلوا'], ['vvip', 'VVIP'], ['speakers', 'المتحدثون'], ['founders', 'الرواد'], ['amb', 'السفراء']];
    const fbar = h('div', { class: 'filters', role: 'group', 'aria-label': 'تصفية' }, filters.map(([k, l]) =>
      h('button', { class: 'chip', 'aria-pressed': String(S.filter === k), onclick: (e) => { S.filter = k; fbar.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); paintPeople(); } }, l)));
    const search = h('input', { type: 'search', placeholder: 'ابحث بالاسم أو الجلسة…', value: S.search, oninput: (e) => { S.search = e.target.value; paintPeople(); }, 'aria-label': 'بحث' });
    const resumable = S.drafts;
    return withBar('فيدباك VIP', null, h('main', { class: 'wrap' },
      h('div', { class: 'card' },
        h('div', { class: 'hello' }, h('div', null, h('h1', null, 'هلا ' + (S.me.name.split(' ')[0] || '')), h('p', { class: 'muted small' }, (S.me.team ? S.me.team + ' · ' : '') + S.me.id)),
          h('button', { class: 'btn sm', onclick: () => go('board') }, icon('trophy'), 'المتصدرين')),
        kpis()),
      resumable.length ? h('div', { class: 'card flat' }, h('h3', null, 'مقابلات ما خلصت'),
        h('ul', { class: 'list' }, resumable.map((d) => h('li', null,
          h('div', null, h('b', null, d.person.name), h('div', { class: 'sub' }, new Date(d.savedAt).toLocaleString('ar-IQ'), d.rec ? ' · فيها تسجيل ' + clock(d.rec.dur) : '')),
          h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: () => resumeDraft(d) }, 'كمّل')))))) : null,
      h('div', { class: 'row' }, h('div', { class: 'grow' }, search)),
      fbar,
      peopleList(),
      h('div', { class: 'group-h' }, h('h2', null, 'شخصية مو موجودة بالقائمة')),
      h('div', { class: 'others' },
        h('button', { class: 'person', onclick: () => startCustom('vip') }, h('div', { class: 'ph' }, icon('user')), h('div', null, h('b', null, 'شخصية VIP أخرى'), h('small', null, 'سفير، راعي، مستثمر، ممثل جهة'))),
        h('button', { class: 'person', onclick: () => startCustom('vvip') }, h('div', { class: 'ph', style: 'color:var(--gold)' }, icon('shield')), h('div', null, h('b', null, 'شخصية VVIP أخرى'), h('small', null, 'وزير، محافظ، مسؤول رفيع: حچي قصير')))),
      h('div', { class: 'group-h' }, h('h2', null, 'VIP حسب الجلسة'), h('span', { class: 'muted small' }, 'أسئلة الحوار نفسه')),
      h('div', { class: 'others' }, Object.keys(DATA.sessions || {}).map((k) => { const ss = DATA.sessions[k];
        return h('button', { class: 'person', onclick: () => startCustom('vip', k) }, h('div', { class: 'ph' }, icon('user')),
          h('div', null, h('b', null, 'VIP · ' + ss.title), h('small', null, (ss.day ? DAYS[ss.day] + ' · ' : '') + ss.qs.length + ' أسئلة عن الحوار'))); }))));
  }

  /* ================= المقابلة ================= */
  function buildSections(iv) {
    const t = iv.tier, b = DATA.blocks[t];
    const p = iv.custom ? null : byId(iv.personId);
    const secs = [];
    if (p) secs.push({ title: 'أسئلة خاصة بـ' + p.name, qs: p.qs });
    else secs.push({ title: 'عن الشخصية', qs: DATA.generic[t] });
    const sk = p ? p.skey : iv.skey, ss = sk && DATA.sessions && DATA.sessions[sk];
    if (ss && t === 'vip') secs.push({ title: 'عن الحوار · ' + ss.title, qs: ss.qs });
    secs.push({ title: b.title, qs: b.qs });
    return secs;
  }
  const allQs = (iv) => buildSections(iv).flatMap((s) => s.qs);
  const qCount = (p) => allQs({ tier: p.tier, personId: p.id, custom: false }).length;
  function newIv(person, tier, custom, skey) {
    return { formId: uid(), personId: person.id, person: { id: person.id, name: person.name, role: person.role, photo: person.photo || null }, custom: !!custom, skey: skey || null,
      tier, answers: {}, auto: {}, sugg: {}, heard: {}, segs: {}, notes: '', consent: false, recId: null, rec: null, cur: null, startedAt: Date.now() };
  }
  function startInterview(pid) {
    const p = byId(pid);
    S.iv = newIv(p, p.tier);
    go('interview');
  }
  function startCustom(tier, skey) {
    const st = skey && DATA.sessions[skey];
    const nm = prompt(tier === 'vvip' ? 'اسم الشخصية (VVIP):' : 'اسم الشخصية (VIP' + (st ? ' · ' + st.title : '') + '):');
    if (!nm || !nm.trim()) return;
    const role = prompt('الصفة أو الجهة (اختياري):') || '';
    const id = 'x' + Math.abs([...normName(nm)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)).toString(36).slice(0, 6);
    S.iv = newIv({ id, name: nm.trim(), role: (role.trim() || (st ? st.title : '')) }, tier, true, skey);
    go('interview');
  }
  async function resumeDraft(d) {
    S.iv = d;
    await ddel('kv', 'draft:' + d.formId);
    if (d.recId && !d.rec) { const r = await assembleRec(d.recId); if (r) d.rec = r; }
    go(d.rec ? 'review' : 'interview');
  }
  const autosave = debounce(() => { if (S.iv) dput('kv', 'iv:current', S.iv); }, 600);

  // ---- حقول الأجوبة ----
  function fieldFor(q, iv, onChange) {
    const val = iv.answers[q.id];
    const set = (v) => { iv.answers[q.id] = v; delete iv.auto[q.id]; onChange && onChange(); autosave(); };
    if (q.type === 'choice') {
      const box = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': q.label });
      q.options.forEach((o) => box.append(h('button', { type: 'button', class: 'chip', role: 'radio', 'aria-checked': String(val === o), 'aria-pressed': String(val === o),
        onclick: (e) => { const on = iv.answers[q.id] !== o; set(on ? o : ''); box.querySelectorAll('.chip').forEach((c) => { c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-checked', 'false'); }); if (on) { e.currentTarget.setAttribute('aria-pressed', 'true'); e.currentTarget.setAttribute('aria-checked', 'true'); } } }, o)));
      return box;
    }
    if (q.type === 'multi') {
      const box = h('div', { class: 'chips', role: 'group', 'aria-label': q.label });
      const cur = () => (Array.isArray(iv.answers[q.id]) ? iv.answers[q.id].slice() : []);
      q.options.forEach((o) => box.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cur().includes(o)),
        onclick: (e) => { let a = cur(); if (a.includes(o)) a = a.filter((x) => x !== o); else { if (q.max && a.length >= q.max) { toast('لحد ' + q.max + ' اختيارات'); return; } a.push(o); } set(a); e.currentTarget.setAttribute('aria-pressed', String(a.includes(o))); } }, o)));
      return box;
    }
    if (q.type === 'rating') {
      const box = h('div', { class: 'scale', role: 'radiogroup', 'aria-label': q.label });
      for (let i = 1; i <= 5; i++) box.append(h('button', { type: 'button', class: 'chip', role: 'radio', 'aria-pressed': String(val === i), 'aria-checked': String(val === i), 'aria-label': i + ' من 5',
        onclick: (e) => { const on = iv.answers[q.id] !== i; set(on ? i : ''); box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); if (on) e.currentTarget.setAttribute('aria-pressed', 'true'); } }, i));
      return h('div', { class: 'stack', style: 'gap:4px' }, box, h('div', { class: 'scale-legend' }, h('span', null, '1 ضعيف'), h('span', null, '5 ممتاز')));
    }
    if (q.type === 'contact') {
      return h('input', { type: 'text', inputmode: 'email', value: val || '', placeholder: 'رقم أو إيميل (فقط إذا وافق)', 'aria-label': q.label, oninput: (e) => set(e.target.value) });
    }
    const ta = h('textarea', { rows: '3', 'aria-label': q.label, placeholder: 'اكتب الجواب، أو خلّي الإيجنت يعبّيه من التسجيل', oninput: (e) => { set(e.target.value); grow(e.target); } });
    ta.value = val || '';
    requestAnimationFrame(() => grow(ta));
    return ta;
  }
  function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(420, Math.max(96, t.scrollHeight + 2)) + 'px'; }
  function show(v) { return Array.isArray(v) ? v.join('، ') : String(v == null ? '' : v); }

  // ---- بطاقة السؤال ----
  function qCard(q, n, iv, mode) {
    const answered = !isEmpty(iv.answers[q.id]);
    const card = h('section', { class: 'q' + (iv.cur === q.id && mode === 'live' ? ' cur' : '') + (iv.auto[q.id] ? ' auto' : '') + (answered ? ' answered' : ''), id: 'q_' + q.id, 'data-qid': q.id });
    const head = h('button', { type: 'button', class: 'qhead', onclick: () => { if (rec && rec.state !== 'idle' && rec.state !== 'stopped') setCurrent(q.id); } },
      h('span', { class: 'qn' }, answered ? '✓' : n),
      h('span', { class: 'qtext' }, q.key ? h('span', { class: 'key' }, 'سؤال أساسي') : null, q.label));
    card.append(head);
    if (q.note) card.append(h('p', { class: 'qnote' }, q.note));
    const slot = h('div', { class: 'fslot' }, fieldFor(q, iv, () => markAnswered(card, q, iv)));
    card.append(slot);
    card.append(h('div', { class: 'sslot' }, suggBox(q, iv)));
    return card;
  }
  function markAnswered(card, q, iv) {
    const a = !isEmpty(iv.answers[q.id]);
    card.classList.toggle('answered', a); card.classList.remove('auto');
    const qn = card.querySelector('.qn'); if (qn) qn.textContent = a ? '✓' : (card._n || qn.textContent);
    const ss = card.querySelector('.sslot'); if (ss) { ss.innerHTML = ''; ss.append(suggBox(q, iv)); }
  }
  function suggBox(q, iv) {
    const s = iv.sugg[q.id], heard = iv.heard[q.id];
    const segs = iv.segs[q.id] || [];
    if (!s && !heard && !segs.length) return '';
    const box = h('div', { class: 'stack', style: 'gap:6px' });
    if (s && !same(s.value, iv.answers[q.id])) {
      box.append(h('div', { class: 'sugg' }, h('div', { class: 'between' }, h('b', null, 'اقتراح الإيجنت · ثقة ' + Math.round(s.conf * 100) + '%'),
        h('button', { type: 'button', class: 'btn sm', onclick: () => { iv.answers[q.id] = s.value; iv.auto[q.id] = true; autosave(); refreshCard(q.id); } }, 'استخدمه')),
        h('div', null, show(s.value))));
    } else if (iv.auto[q.id]) {
      box.append(h('span', { class: 'tag ai' }, 'عبّاه الإيجنت من التسجيل · ثقة ' + Math.round(((s && s.conf) || 0.6) * 100) + '% · راجعه'));
    }
    if (heard || segs.length) {
      box.append(h('details', { class: 'more' }, h('summary', null, 'المسموع' + (segs.length ? ' · ' + segs.length + ' مقطع' : '')),
        heard ? h('p', { class: 'heard' }, heard) : h('p', { class: 'muted small' }, ASR.state === 'ready' ? 'يحوّل للنص…' : 'ينتظر الإيجنت'),
        h('div', { class: 'segs' }, segs.map((sg, i) => h('button', { type: 'button', class: 'btn sm', onclick: () => playSeg(sg.key) }, icon('play'), 'مقطع ' + (i + 1) + ' · ' + clock(sg.t1 - sg.t0))))));
    }
    return box;
  }
  function refreshCard(qid) {
    const el = document.getElementById('q_' + qid);
    const iv = S.iv; if (!el || !iv) return;
    const qs = allQs(iv); const i = qs.findIndex((q) => q.id === qid); if (i < 0) return;
    const focused = el.contains(document.activeElement);
    if (focused) { const ss = el.querySelector('.sslot'); ss.innerHTML = ''; ss.append(suggBox(qs[i], iv)); return; }
    const nc = qCard(qs[i], i + 1, iv, S.screen === 'review' ? 'review' : 'live');
    el.replaceWith(nc);
  }
  let audioEl = null;
  async function playSeg(key) {
    const s = await dget('recs', key);
    if (!s || !s.blob) { toast('المقطع مو موجود'); return; }
    if (audioEl) { audioEl.pause(); URL.revokeObjectURL(audioEl.src); }
    audioEl = new Audio(URL.createObjectURL(s.blob)); audioEl.play().catch(() => toast('ما اشتغل الصوت'));
  }

  // ---- التسجيل + الإيجنت ----
  const ASR = A.ASR;
  let rec = null, live = null, recTimer = null, agentQ = [], agentBusy = false;
  function setCurrent(qid) {
    const iv = S.iv; if (!iv) return;
    const q = allQs(iv).find((x) => x.id === qid); if (!q) return;
    const prev = iv.cur; iv.cur = qid;
    if (rec) rec.setQuestion(q.id, q.label);
    if (prev) { const p = document.getElementById('q_' + prev); if (p) p.classList.remove('cur'); }
    const el = document.getElementById('q_' + qid);
    if (el) { el.classList.add('cur'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    paintDock(); autosave();
  }
  function nextQ() {
    const iv = S.iv; const qs = allQs(iv);
    const i = qs.findIndex((q) => q.id === iv.cur);
    if (i < qs.length - 1) setCurrent(qs[i + 1].id); else toast('هذا آخر سؤال: اضغط «إنهاء»');
  }
  async function startRec() {
    const iv = S.iv;
    if (!iv.consent) { toast('لازم موافقة الضيف على التسجيل أولاً'); return; }
    if (!A.Recorder.supported()) { toast('هذا المتصفح ما يدعم التسجيل'); return; }
    if (!iv.recId) iv.recId = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const qs = allQs(iv);
    const first = qs.find((q) => q.id === iv.cur) || qs.find((q) => isEmpty(iv.answers[q.id])) || qs[0];
    rec = new A.Recorder({
      onLevel: (l) => { const m = document.getElementById('meter'); if (m) m.style.width = Math.round(l * 100) + '%'; },
      onChunk: (blob, n) => { dput('recs', iv.recId + ':c:' + String(n).padStart(5, '0'), { blob, at: Date.now() }); },
      onSegment: (sg) => onSegment(iv, sg)
    });
    try { await rec.start(first); }
    catch (e) { rec = null; toast('ما انفتح المايك: اسمح للموقع يستخدم المايكروفون من إعدادات المتصفح', 4500); return; }
    iv.cur = first.id;
    iv.recStarted = Date.now();
    dput('kv', 'iv:current', iv);
    if (S.settings.asr !== 'off') ASR.load(S.settings.asr).catch(() => { });
    if (S.settings.live) {
      live = A.LiveCaptions('ar-IQ', (txt) => { const q = allQs(iv).find((x) => x.id === iv.cur); if (q) addHeard(iv, q, txt, 'live'); });
    }
    recTimer = setInterval(paintDockTime, 500);
    render();
    setTimeout(() => setCurrent(first.id), 50);
  }
  function togglePause() { if (!rec) return; if (rec.state === 'rec') rec.pause(); else rec.resume(); paintDock(); }
  async function stopRec() {
    if (!rec) return;
    const iv = S.iv;
    const info = await rec.stop();
    if (live) { live.stop(); live = null; }
    clearInterval(recTimer); recTimer = null;
    rec = null;
    toast('يجمع التسجيل…');
    iv.rec = await assembleRec(iv.recId, info);
    dput('kv', 'iv:current', iv);
    go('review');
  }
  async function assembleRec(recId, info) {
    const keys = (await dkeys('recs')).filter((k) => String(k).startsWith(recId + ':c:')).sort();
    const existing = await dget('recs', recId);
    if (!keys.length) return existing ? { dur: existing.dur, mime: existing.mime, marks: existing.marks, size: existing.blob.size } : null;
    const parts = [];
    for (const k of keys) { const c = await dget('recs', k); if (c && c.blob) parts.push(c.blob); }
    const mime = (info && info.mime) || (parts[0] && parts[0].type) || 'audio/webm';
    const blob = new Blob(parts, { type: mime });
    const iv = S.iv && S.iv.recId === recId ? S.iv : null;
    const marks = (info && info.marks) || (existing && existing.marks) || [];
    const dur = (info && info.dur) || (iv && iv.recStarted ? (Date.now() - iv.recStarted) / 1000 : 0);
    await dput('recs', recId, { blob, mime, dur, marks, at: Date.now(), person: iv && iv.person.name });
    for (const k of keys) await ddel('recs', k);
    return { dur, mime, marks, size: blob.size };
  }
  function onSegment(iv, sg) {
    const key = iv.recId + ':s:' + String(sg.n).padStart(4, '0');
    dput('recs', key, { blob: sg.blob, qid: sg.qid, t0: sg.t0, t1: sg.t1 });
    (iv.segs[sg.qid] = iv.segs[sg.qid] || []).push({ key, t0: sg.t0, t1: sg.t1 });
    autosave();
    agentQ.push({ iv, key, qid: sg.qid });
    runAgent();
    refreshCard(sg.qid);
  }
  async function runAgent() {
    if (agentBusy || !agentQ.length) return;
    if (S.settings.asr === 'off') { agentQ = []; return; }
    agentBusy = true;
    try {
      if (ASR.state !== 'ready') { try { await ASR.load(S.settings.asr); } catch (e) { agentBusy = false; paintDock(); return; } }
      while (agentQ.length) {
        const job = agentQ.shift();
        paintDock();
        const s = await dget('recs', job.key);
        if (!s) continue;
        try {
          const pcm = await A.decode16k(s.blob, 600);
          if (pcm.length < 16000 * 0.6) continue;
          const text = (await ASR.run(pcm)).trim();
          const q = allQs(job.iv).find((x) => x.id === job.qid);
          if (q && text) addHeard(job.iv, q, text, 'whisper');
        } catch (e) { console.warn('agent', e); }
      }
    } finally { agentBusy = false; paintDock(); }
  }
  function addHeard(iv, q, text, src) {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    if (!clean || /^(\[.*\]|\(.*\)|\.+|موسيقى|ترجمة.*)$/.test(clean)) return;
    iv.heard[q.id] = ((iv.heard[q.id] ? iv.heard[q.id] + ' ' : '') + clean).trim();
    const s = A.fill(q, iv.heard[q.id]);
    if (s) {
      iv.sugg[q.id] = Object.assign(s, { src });
      if (isEmpty(iv.answers[q.id]) || iv.auto[q.id]) { iv.answers[q.id] = s.value; iv.auto[q.id] = true; }
    }
    autosave();
    if (S.iv === iv) refreshCard(q.id);
  }

  // ---- شاشة المقابلة ----
  let dockEl = null;
  function paintDockTime() {
    const t = document.getElementById('rect'); if (t && rec) t.textContent = clock(rec.now());
  }
  function dock() {
    const iv = S.iv;
    const st = rec ? rec.state : 'idle';
    const q = allQs(iv).find((x) => x.id === iv.cur);
    const agentLine = () => {
      if (S.settings.asr === 'off') return h('div', { class: 'agent' }, 'الإيجنت المحلي مطفى (الإعدادات)');
      if (ASR.state === 'loading') return h('div', { class: 'agent' }, 'يجهّز الإيجنت ', h('span', { class: 'bar2' }, h('i', { style: 'width:' + Math.round(ASR.progress * 100) + '%' })), Math.round(ASR.progress * 100) + '%');
      if (ASR.state === 'error') return h('div', { class: 'agent' }, 'الإيجنت المحلي مو متاح هسه: التسجيل يكمل، وCodex يعالجه بعدين');
      if (ASR.state === 'ready') return h('div', { class: 'agent' }, h('span', { class: 'dot ok' }), agentBusy || agentQ.length ? 'الإيجنت يسمع ويعبّي… (' + (agentQ.length + (agentBusy ? 1 : 0)) + ')' : 'الإيجنت جاهز · ' + (ASR.device === 'webgpu' ? 'GPU' : 'CPU'));
      return h('div', { class: 'agent' }, 'الإيجنت يشتغل أول ما تبدي التسجيل');
    };
    dockEl = h('div', { class: 'dock noprint', role: 'region', 'aria-label': 'التسجيل' }, h('div', { class: 'dock-in' },
      h('button', { class: 'recbtn' + (st === 'rec' || st === 'paused' ? ' on' : ''), disabled: !iv.consent && st === 'idle', 'aria-label': st === 'idle' ? 'ابدأ التسجيل' : 'أوقف التسجيل وروح للمراجعة',
        onclick: () => (st === 'idle' ? startRec() : stopRec()) }, h('i')),
      h('div', { class: 'recinfo' },
        st === 'idle'
          ? h('div', null, h('div', { class: 't' }, iv.rec ? 'فيه تسجيل ' + clock(iv.rec.dur) : 'التسجيل'), h('div', { class: 'cq' }, iv.consent ? 'اضغط الزر الأحمر حتى يبدي' : 'فعّل «الضيف وافق على التسجيل» فوق'))
          : h('div', null, h('div', { class: 't' }, st === 'rec' ? h('span', { class: 'live' }) : '⏸', h('span', { id: 'rect' }, clock(rec.now()))), h('div', { class: 'cq' }, q ? 'هسه: ' + q.label : '')),
        st !== 'idle' ? h('div', { class: 'meter' }, h('i', { id: 'meter' })) : null,
        agentLine()),
      h('div', { class: 'acts' },
        st === 'idle' ? h('button', { class: 'btn primary', onclick: () => go('review') }, 'مراجعة وإرسال') : [
          h('button', { class: 'btn', onclick: togglePause, 'aria-label': st === 'rec' ? 'إيقاف مؤقت' : 'استمرار' }, icon(st === 'rec' ? 'pause' : 'play')),
          h('button', { class: 'btn primary', onclick: nextQ }, 'السؤال الجاي', icon('next'))])));
    return dockEl;
  }
  function paintDock() { if (dockEl && dockEl.isConnected) dockEl.replaceWith(dock()); }
  ASR.on(() => { if (S.screen === 'interview') paintDock(); });

  function whoCard(iv, editable) {
    const p = iv.person;
    const tierSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'نوع الشخصية' }, ['vip', 'vvip'].map((t) =>
      h('button', { type: 'button', 'aria-pressed': String(iv.tier === t), disabled: !editable, onclick: () => { if (iv.tier !== t) { iv.tier = t; autosave(); render(); } } }, t.toUpperCase())));
    return h('div', { class: 'card' },
      h('div', { class: 'who' }, h('div', { class: 'ph' }, p.photo ? h('img', { src: p.photo, alt: '' }) : initials(p.name)),
        h('div', { class: 'stack', style: 'gap:4px' }, h('h1', null, p.name), p.role ? h('p', { class: 'muted small' }, p.role) : null, tierSeg)));
  }
  function screenInterview() {
    const iv = S.iv;
    if (!iv) return screenHome();
    const consent = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: iv.consent, onchange: (e) => { iv.consent = e.target.checked; autosave(); paintDock(); } }),
      h('span', null, h('b', null, 'الضيف وافق على تسجيل الصوت'), h('br'), h('span', { class: 'muted small' }, 'اسأله قبل: «نسجّل الحچي حتى ننقل كلامك بدقة للتقرير؟». التسجيل يبقى عدنا وما ينشر.')));
    const secs = buildSections(iv);
    let n = 0;
    const body = h('main', { class: 'wrap dock-pad' },
      whoCard(iv, true),
      h('div', { class: 'card flat' }, consent,
        !A.Recorder.supported() ? h('p', { class: 'notice err' }, 'هذا المتصفح ما يدعم التسجيل. عبّي الأجوبة يدوياً.') : null),
      secs.map((s) => [h('div', { class: 'sec-title' }, s.title), s.qs.map((q) => { n++; const c = qCard(q, n, iv, 'live'); c._n = n; return c; })]),
      h('div', { class: 'card flat' }, h('label', { class: 'f' }, 'ملاحظات المتطوع (اختياري)',
        h('textarea', { rows: '2', placeholder: 'شي لاحظته: جو المقابلة، وعد قاله، شخص لازم نتواصل وياه…', oninput: (e) => { iv.notes = e.target.value; autosave(); } }, iv.notes || ''))),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: saveDraft }, 'حفظ كمسودة'), h('button', { class: 'btn danger', onclick: discardIv }, 'حذف المقابلة')));
    return [...withBar(iv.person.name, () => leaveIv()), body, dock()];
  }
  async function leaveIv() {
    if (rec) { if (!confirm('التسجيل شغّال. توقفه وتحفظ المقابلة كمسودة؟')) return; await stopRec(); }
    await saveDraft();
  }
  async function saveDraft() {
    const iv = S.iv; if (!iv) return;
    if (rec) { toast('أوقف التسجيل أولاً'); return; }
    iv.savedAt = Date.now();
    await dput('kv', 'draft:' + iv.formId, iv);
    await ddel('kv', 'iv:current');
    S.iv = null; await refreshLocal(); toast('انحفظت كمسودة ✓'); go('home');
  }
  async function discardIv() {
    const iv = S.iv; if (!iv) return;
    if (!confirm('تحذف هاي المقابلة وتسجيلها من الجهاز؟ ما ترجع.')) return;
    if (rec) { await rec.stop(); rec = null; clearInterval(recTimer); }
    if (iv.recId) for (const k of await dkeys('recs')) if (String(k).startsWith(iv.recId)) await ddel('recs', k);
    await ddel('kv', 'iv:current'); await ddel('kv', 'draft:' + iv.formId);
    S.iv = null; await refreshLocal(); go('home');
  }

  /* ================= المراجعة والموافقة ================= */
  function screenReview() {
    const iv = S.iv; if (!iv) return screenHome();
    const qs = allQs(iv);
    const filled = qs.filter((q) => !isEmpty(iv.answers[q.id])).length;
    const byAgent = qs.filter((q) => iv.auto[q.id]).length;
    const missingKey = qs.filter((q) => q.key && isEmpty(iv.answers[q.id]));
    const pending = agentQ.length + (agentBusy ? 1 : 0);
    let ok1 = false, sendRec = !!iv.rec && iv.consent;
    const sendBtn = h('button', { class: 'btn primary block', disabled: true, onclick: approve }, 'موافقة وإرسال');
    const upd = () => { sendBtn.disabled = !ok1 || filled === 0; };
    let n = 0;
    const body = h('main', { class: 'wrap' },
      whoCard(iv, true),
      h('div', { class: 'card' },
        h('h2', null, 'راجع قبل الإرسال'),
        h('div', { class: 'kpis' },
          h('div', { class: 'kpi' }, h('b', null, filled + '/' + qs.length), h('span', null, 'متعبّية')),
          h('div', { class: 'kpi' }, h('b', null, byAgent), h('span', null, 'عبّاها الإيجنت')),
          h('div', { class: 'kpi' }, h('b', null, iv.rec ? clock(iv.rec.dur) : '–'), h('span', null, 'التسجيل')),
          h('div', { class: 'kpi' }, h('b', null, iv.rec ? kb(iv.rec.size) : '–'), h('span', null, 'الحجم'))),
        pending ? h('p', { class: 'notice' }, 'الإيجنت بعده يحوّل ' + pending + ' مقطع للنص… الأجوبة تتحدث وحدها.') : null,
        byAgent ? h('p', { class: 'notice' }, 'الأجوبة المعلّمة بالأخضر عبّاها الإيجنت من الكلام: تأكد منها وصحّح أي غلط.') : null,
        missingKey.length ? h('p', { class: 'notice err' }, 'أسئلة أساسية ما انجاوبت: ' + missingKey.length + ' (تكدر ترسل، بس حاول تكمّلها)') : null),
      buildSections(iv).map((s) => [h('div', { class: 'sec-title' }, s.title), s.qs.map((q) => { n++; const c = qCard(q, n, iv, 'review'); c._n = n; return c; })]),
      h('div', { class: 'card flat' }, h('label', { class: 'f' }, 'ملاحظات المتطوع', h('textarea', { rows: '2', oninput: (e) => { iv.notes = e.target.value; autosave(); } }, iv.notes || ''))),
      h('div', { class: 'card' },
        h('h3', null, 'الموافقة البشرية'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { ok1 = e.target.checked; upd(); } }), h('span', null, h('b', null, 'راجعت كل الأجوبة وهي صحيحة'), h('br'), h('span', { class: 'muted small' }, 'بدون هاي الموافقة ما ينرسل شي.'))),
        iv.rec ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: sendRec, disabled: !iv.consent, onchange: (e) => { sendRec = e.target.checked; } }),
          h('span', null, h('b', null, 'أرسل التسجيل لمراجعة الجودة (Codex)'), h('br'), h('span', { class: 'muted small' }, iv.consent ? 'ينرفع لـ Drive رئيس القسم، وCodex يقترح، وما ينعتمد شي إلا بموافقة إنسان.' : 'ما ينرسل لأن الضيف ما وافق على التسجيل.'))) : null,
        sendBtn,
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: () => go('interview') }, iv.rec ? 'رجوع للأسئلة' : 'رجوع للأسئلة والتسجيل'),
          h('button', { class: 'btn', onclick: saveDraft }, 'حفظ كمسودة'),
          h('button', { class: 'btn danger', onclick: discardIv }, 'حذف'))));
    async function approve() {
      if (!ok1) return;
      sendBtn.disabled = true;
      const labels = {}; qs.forEach((q) => { labels[q.id] = q.label; });
      const answers = {}; qs.forEach((q) => { if (!isEmpty(iv.answers[q.id])) answers[q.id] = iv.answers[q.id]; });
      const withRec = !!(iv.rec && sendRec);
      const payload = {
        id: iv.formId, volunteerId: S.me.id, pin: S.me.pin, source: 'vip', type: iv.tier, typeLabel: iv.tier.toUpperCase(),
        session: iv.personId, sessionTitle: iv.person.name + (iv.person.role ? ' · ' + iv.person.role : ''),
        person: { id: iv.personId, name: iv.person.name, role: iv.person.role || '', custom: iv.custom },
        answers, labels, notes: iv.notes || '', ts: new Date(iv.startedAt).toISOString(),
        rec: withRec ? { id: iv.recId, dur: Math.round(iv.rec.dur) } : null,
        agent: { engine: ASR.state === 'ready' ? ASR.model + ' · ' + ASR.device : (S.settings.live ? 'live' : 'none'), filled: byAgent, heard: iv.heard }
      };
      await dput('outbox', 'f:' + iv.formId, { id: 'f:' + iv.formId, kind: 'form', payload, at: Date.now(), title: iv.person.name });
      if (withRec) {
        const meta = { recId: iv.recId, formId: iv.formId, person: payload.sessionTitle, type: iv.tier, dur: Math.round(iv.rec.dur), mime: iv.rec.mime, marks: iv.rec.marks };
        await dput('outbox', 'a:' + iv.recId, { id: 'a:' + iv.recId, kind: 'audio', recId: iv.recId, formId: iv.formId, meta, part: 0, at: Date.now() + 1, title: 'تسجيل · ' + iv.person.name, size: iv.rec.size });
      }
      await ddel('kv', 'iv:current');
      S.lastDone = { name: iv.person.name, pts: (POINTS[iv.tier] || 2) + (withRec ? REC_BONUS : 0), rec: withRec };
      S.iv = null;
      await refreshLocal();
      go('done');
      sync();
    }
    return [...withBar('المراجعة', () => go('interview')), body];
  }

  function screenDone() {
    const d = S.lastDone || { pts: 2 };
    return withBar('تم', null, h('main', { class: 'wrap' }, h('div', { class: 'card done-card' },
      h('div', { class: 'plus' }, '+' + d.pts),
      h('h1', null, 'انحفظت مقابلة ' + (d.name || '')),
      h('p', { class: 'muted' }, S.online ? 'ترتفع هسه' + (d.rec ? ' ويا التسجيل' : '') + '. تكدر تكمّل مقابلة ثانية.' : 'ماكو نت هسه: انحفظت بالجهاز وترتفع وحدها أول ما يرجع النت.'),
      h('div', { class: 'row', style: 'width:100%;max-width:460px' }, h('button', { class: 'btn primary grow', onclick: () => go('home') }, 'مقابلة جديدة'), h('button', { class: 'btn grow', onclick: () => go('outbox') }, 'الصادر')))));
  }

  /* ================= الصادر ================= */
  let outEl = null;
  function outboxList() {
    outEl = h('div', { class: 'card' },
      h('div', { class: 'between' }, h('h2', null, 'بانتظار الرفع'), h('button', { class: 'btn sm', onclick: () => { toast('يحاول يرفع…'); sync(); } }, icon('refresh'), 'ارفع هسه')),
      S.outbox.length ? h('ul', { class: 'list' }, S.outbox.map((it) => h('li', null,
        h('div', null, h('b', null, it.title || it.id), h('div', { class: 'sub' }, it.kind === 'audio' ? 'تسجيل ' + kb(it.size || 0) + (it.total ? ' · ' + (it.part || 0) + '/' + it.total : '') : 'استمارة', it.err ? ' · ' + it.err : ''),
          it.kind === 'audio' && it.total ? h('div', { class: 'prog' }, h('i', { style: 'width:' + Math.round(100 * (it.part || 0) / it.total) + '%' })) : null),
        h('span', { class: 'tag' + (it.err ? ' warn' : '') }, it.err ? 'متعثر' : syncing ? 'يرفع' : 'بالانتظار')))) : h('p', { class: 'empty' }, 'كلشي مرفوع ✓'));
    return outEl;
  }
  function paintOutbox() { if (outEl && outEl.isConnected) outEl.replaceWith(outboxList()); }
  async function screenOutbox() {
    const recs = [];
    for (const k of await dkeys('recs')) { if (/:(c|s):/.test(String(k))) continue; const r = await dget('recs', k); if (r && r.blob) recs.push({ k, r }); }
    recs.sort((a, b) => (b.r.at || 0) - (a.r.at || 0));
    return withBar('الصادر', () => go('home'), h('main', { class: 'wrap' }, outboxList(),
      h('div', { class: 'card flat' }, h('h3', null, 'التسجيلات بالجهاز'),
        recs.length ? h('ul', { class: 'list' }, recs.map(({ k, r }) => h('li', null,
          h('div', null, h('b', null, r.person || k), h('div', { class: 'sub' }, clock(r.dur) + ' · ' + kb(r.blob.size) + ' · ' + (r.uploaded ? 'مرفوع ✓' : 'بالجهاز فقط'))),
          h('button', { class: 'btn sm', onclick: async () => { const s = await dget('recs', k); if (audioEl) audioEl.pause(); audioEl = new Audio(URL.createObjectURL(s.blob)); audioEl.play(); } }, icon('play'))))) : h('p', { class: 'empty' }, 'ماكو تسجيلات'))));
  }

  /* ================= المتصدرين ================= */
  function screenBoard() {
    const b = S.board || { total: 0, volunteers: [], perDay: {}, recs: 0 };
    const list = b.volunteers || [];
    const top = list.slice(0, 3);
    const order = [1, 0, 2].filter((i) => top[i]);
    return withBar('المتصدرين', () => go(S.me ? 'home' : 'login'), h('main', { class: 'wrap' },
      h('div', { class: 'between' }, h('h1', null, 'لوحة المتصدرين'), h('div', { class: 'row' },
        h('button', { class: 'btn sm', onclick: loadBoard }, icon('refresh'), 'تحديث'),
        h('button', { class: 'btn sm', onclick: () => { S.big = !S.big; document.body.classList.toggle('big', S.big); } }, S.big ? 'حجم عادي' : 'شاشة كبيرة'))),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('b', null, b.total || 0), h('span', null, 'مقابلة')),
        h('div', { class: 'stat' }, h('b', null, b.recs || 0), h('span', null, 'ويا تسجيل')),
        h('div', { class: 'stat' }, h('b', null, list.length), h('span', null, 'متطوع شارك')),
        h('div', { class: 'stat' }, h('b', null, Object.keys(b.sessions || {}).length), h('span', null, 'شخصية انقابلت'))),
      top.length ? h('div', { class: 'podium' }, order.map((i) => { const v = top[i]; return h('div', { class: 'pod p' + (i + 1) }, h('div', { class: 'medal' }, i + 1), h('div', { class: 'nm' }, v.name), h('div', { class: 'pt' }, v.points + ' نقطة'), h('div', { class: 'muted small' }, v.forms + ' مقابلة')); })) : h('p', { class: 'empty' }, 'لسه محد بدأ. أول مقابلة تطلع هنا.'),
      list.length > 3 ? h('div', { class: 'card' }, h('ol', { class: 'lb' }, list.slice(3).map((v, i) => h('li', { class: S.me && v.id === S.me.id ? 'me' : '' },
        h('span', { class: 'rk' }, i + 4), h('span', null, v.name), h('span', { class: 'fm' }, v.forms + ' مقابلة'), h('span', { class: 'pt' }, v.points))))) : null));
  }

  /* ================= الإعدادات ================= */
  async function screenSettings() {
    const cachedBase = await ASR.cached('base'), cachedSmall = await ASR.cached('small');
    let est = null; try { est = navigator.storage && await navigator.storage.estimate(); } catch (e) { }
    const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
    const prog = h('div', { class: 'agent' });
    const paintProg = () => { prog.innerHTML = ''; if (ASR.state === 'loading') prog.append('ينزّل ', h('span', { class: 'bar2' }, h('i', { style: 'width:' + Math.round(ASR.progress * 100) + '%' })), Math.round(ASR.progress * 100) + '%'); else if (ASR.state === 'ready') prog.append(h('span', { class: 'dot ok' }), 'جاهز للعمل بدون نت · ' + (ASR.device === 'webgpu' ? 'GPU' : 'CPU')); else if (ASR.state === 'error') prog.append('خطأ: ' + ASR.error); };
    const off = ASR.on(paintProg); paintProg();
    const radio = (k, label, cached) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'asr', checked: S.settings.asr === k, onchange: () => { S.settings.asr = k; saveSettings(); } }),
      h('span', null, label, cached ? h('span', { class: 'tag done', style: 'margin-inline-start:6px' }, 'منزّل') : null));
    const el = withBar('الإعدادات', () => { off(); go(S.me ? 'home' : 'login'); }, h('main', { class: 'wrap' },
      h('div', { class: 'card' },
        h('h2', null, 'الإيجنت المحلي (بدون إنترنت)'),
        h('p', { class: 'muted small' }, 'يحوّل كلام الضيف لنص على الجهاز نفسه ويعبّي الاستمارة. نزّله مرة وحدة وانت على الواي فاي، بعدها يشتغل بدون نت.'),
        radio('base', A.MODELS.base.label, cachedBase), radio('small', A.MODELS.small.label + ' · للآيبادات الحديثة', cachedSmall), radio('off', 'مطفى (تسجيل فقط، وCodex يعالج بعدين)', false),
        h('button', { class: 'btn primary', onclick: () => { if (S.settings.asr === 'off') { toast('اختار نموذج أولاً'); return; } ASR.load(S.settings.asr).then(() => toast('الإيجنت جاهز بدون نت ✓')).catch((e) => toast('ما نزل: ' + e.message, 4000)); } }, 'نزّل الإيجنت للعمل بدون نت'),
        prog,
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.settings.live, onchange: (e) => { S.settings.live = e.target.checked; saveSettings(); } }),
          h('span', null, 'نص مباشر من المتصفح (تجريبي)', h('br'), h('span', { class: 'muted small' }, 'أسرع، بس يحتاج نت بأغلب الأجهزة. اتركه مطفى إذا التسجيل يتقطع.')))),
      h('div', { class: 'card' },
        h('h2', null, 'الجهاز'),
        est ? h('p', null, 'المستخدم: ' + kb(est.usage || 0) + ' من ' + kb(est.quota || 0)) : null,
        h('p', { class: 'small muted' }, persisted ? 'التخزين محمي من المسح التلقائي ✓' : 'التخزين مو محمي: اضغط تحت حتى ما يمسح المتصفح التسجيلات.'),
        !persisted && navigator.storage && navigator.storage.persist ? h('button', { class: 'btn', onclick: async () => { const ok = await navigator.storage.persist(); toast(ok ? 'انحمى ✓' : 'المتصفح رفض: ضيف الموقع للشاشة الرئيسية'); render(); } }, 'احمِ التخزين') : null,
        h('button', { class: 'btn', onclick: async () => { let n = 0; for (const k of await dkeys('recs')) { const r = await dget('recs', k); if (r && r.uploaded) { await ddel('recs', k); n++; } } toast('انحذف ' + n + ' تسجيل مرفوع'); } }, 'احذف التسجيلات المرفوعة من الجهاز'),
        h('div', { class: 'row' }, h('span', null, 'المظهر:'), h('div', { class: 'seg' }, [['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'غامق']].map(([k, l]) =>
          h('button', { 'aria-pressed': String(S.settings.theme === k), onclick: () => { S.settings.theme = k; saveSettings(); applyTheme(); render(); } }, l))))),
      h('div', { class: 'card flat' },
        S.me ? h('p', null, 'داخل باسم ', h('b', null, S.me.name), ' (' + S.me.id + ')') : null,
        h('div', { class: 'row' },
          S.me ? h('button', { class: 'btn', onclick: async () => { if (S.outbox.length && !confirm('عندك ' + S.outbox.length + ' شي ما ارتفع. تطلع؟ (يبقى محفوظ وينرفع لما تدخل)')) return; S.me = null; await ddel('kv', 'me'); go('login'); } }, 'تسجيل خروج') : null,
          h('button', { class: 'btn', onclick: () => go('admin') }, icon('shield'), 'لوحة رئيس القسم')),
        h('p', { class: 'muted small' }, 'النسخة ' + VERSION + (PORTABLE ? ' · نسخة اللابتوب' : '')))));
    return el;
  }

  /* ================= لوحة رئيس القسم ================= */
  async function adminCall(op, data) {
    const r = await api('admin', S.admin.key, op, data);
    if (!r.ok) { if (r.code === 'auth') { S.admin.key = ''; sessionStorage.removeItem('yes_admin'); } throw new Error(r.msg || 'خطأ'); }
    S.admin.vols = r.vols; S.admin.board = r.board; return r;
  }
  async function screenAdmin() {
    const back = () => go(S.me ? 'home' : 'login');
    if (!S.admin.key) {
      let info = null; try { info = await api('info'); } catch (e) { }
      const key = h('input', { type: 'password', placeholder: 'كلمة سر رئيس القسم', autocomplete: 'current-password' });
      const err = h('p', { role: 'alert', style: 'color:var(--danger);font-weight:600' });
      const setup = info && !info.adminSet;
      return withBar('لوحة رئيس القسم', back, h('main', { class: 'wrap' }, h('form', { class: 'card', onsubmit: async (e) => {
        e.preventDefault(); err.textContent = '';
        try {
          if (setup) { const r = await api('admin_setup', key.value); if (!r.ok) throw new Error(r.msg); }
          S.admin.key = key.value; await adminCall('list'); sessionStorage.setItem('yes_admin', key.value); render();
        } catch (x) { S.admin.key = ''; err.textContent = x.message || 'ماكو نت'; }
      } }, h('h1', null, setup ? 'عيّن كلمة السر (أول مرة)' : 'دخول رئيس القسم'), key, err, h('button', { class: 'btn primary', type: 'submit' }, setup ? 'عيّن وادخل' : 'دخول'))));
    }
    const tabs = [['vols', 'المتطوعين'], ['qa', 'مراجعة الجودة'], ['guest', 'استمارات الضيوف']];
    const tabBar = h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', { class: 'chip', role: 'tab', 'aria-pressed': String(S.admin.tab === k), 'aria-selected': String(S.admin.tab === k), onclick: () => { S.admin.tab = k; render(); } }, l)));
    let content;
    try {
      if (S.admin.tab === 'vols') content = await adminVols();
      else if (S.admin.tab === 'qa') content = await adminQA();
      else content = await adminGuest();
    } catch (e) { content = h('p', { class: 'notice err' }, 'ما اشتغل: ' + e.message); }
    return withBar('لوحة رئيس القسم', back, h('main', { class: 'wrap' }, h('div', { class: 'between' }, h('h1', null, 'لوحة رئيس القسم'),
      h('button', { class: 'btn sm', onclick: () => { S.admin.key = ''; sessionStorage.removeItem('yes_admin'); render(); } }, 'خروج')), tabBar, content));
  }
  async function adminVols() {
    if (!S.admin.vols) await adminCall('list');
    const vols = S.admin.vols || [], b = S.admin.board || { volunteers: [] };
    const st = {}; (b.volunteers || []).forEach((v) => { st[v.id] = v; });
    const ta = h('textarea', { rows: '4', placeholder: 'اسم بكل سطر، وتكدر تضيف الفريق: «علي حسن - فريق VIP»' });
    return h('div', { class: 'stack' },
      h('div', { class: 'card' }, h('h2', null, 'إضافة متطوعين'), ta,
        h('button', { class: 'btn primary', onclick: async () => {
          const rows = ta.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name, team] = l.split(/\s+-\s+/); return { name, team: team || '' }; });
          if (!rows.length) return; try { await adminCall('add', rows); toast('انضافوا ✓'); render(); } catch (e) { toast(e.message); }
        } }, 'أضف وولّد الرموز')),
      h('div', { class: 'card' }, h('div', { class: 'between' }, h('h2', null, 'الحسابات (' + vols.length + ')'),
        h('button', { class: 'btn sm', onclick: () => copy(vols.map((v) => v.name + ' · ' + v.pin + (v.team ? ' · ' + v.team : '')).join('\n')) }, 'انسخ الأسماء والرموز')),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
          h('thead', null, h('tr', null, ['الرقم', 'الاسم', 'الرمز', 'الفريق', 'مقابلات', 'تسجيلات', 'نقاط', ''].map((x) => h('th', null, x)))),
          h('tbody', null, vols.map((v) => { const s = st[v.id] || {}; return h('tr', { class: v.active ? '' : 'off' },
            h('td', null, v.id), h('td', null, v.name), h('td', { class: 'num' }, v.pin), h('td', null, v.team), h('td', { class: 'num' }, s.forms || 0), h('td', { class: 'num' }, s.recs || 0), h('td', { class: 'num' }, s.points || 0),
            h('td', null, h('div', { class: 'acts2' },
              h('button', { class: 'btn sm', onclick: async () => { if (confirm('رمز جديد لـ ' + v.name + '؟ القديم يبطل.')) { await adminCall('pin', v.id); render(); } } }, 'رمز جديد'),
              h('button', { class: 'btn sm', onclick: async () => { await adminCall('toggle', v.id); render(); } }, v.active ? 'إيقاف' : 'تفعيل')))); }))))));
  }
  async function adminQA() {
    const r = await api('q_list', S.admin.key, 'all');
    if (!r.ok) throw new Error(r.msg);
    const list = (r.list || []).slice().reverse();
    const counts = {}; list.forEach((x) => { counts[x.status] = (counts[x.status] || 0) + 1; });
    return h('div', { class: 'stack' },
      h('div', { class: 'card flat' }, h('p', null, 'التسجيلات توصل هنا بعد موافقة المتطوع. إيجنت اللابتوب (Whisper + Codex) يسحبها ويقترح أجوبة، وانت تقبل أو تعدّل أو ترفض. ما يدخل شي للأجوبة إلا من هنا.'),
        h('div', { class: 'row' }, Object.keys(counts).map((k) => h('span', { class: 'tag' }, k + ' · ' + counts[k])))),
      list.length ? h('div', { class: 'card' }, h('ul', { class: 'list' }, list.map((x) => h('li', null,
        h('div', null, h('b', null, x.person || x.recId), h('div', { class: 'sub' }, (x.volunteer || '') + ' · ' + clock(x.dur) + ' · ' + kb((x.kb || 0) * 1024) + ' · ' + new Date(x.ts).toLocaleString('ar-IQ'))),
        x.status === 'جاهز للمراجعة' ? h('button', { class: 'btn sm primary', onclick: () => { S.admin.rev = x.recId; go('qa'); } }, 'راجع') : h('span', { class: 'tag' + (x.status === 'معتمد' ? ' done' : x.status === 'خطأ' ? ' warn' : '') }, x.status))))) : h('p', { class: 'empty' }, 'لسه ماكو تسجيلات'));
  }
  async function screenQA() {
    const back = () => { S.admin.tab = 'qa'; go('admin'); };
    let r;
    try { r = await api('q_list', S.admin.key, 'ready'); } catch (e) { return withBar('مراجعة', back, h('main', { class: 'wrap' }, h('p', { class: 'notice err' }, 'يحتاج نت'))); }
    const x = (r.list || []).find((y) => y.recId === S.admin.rev);
    if (!x || !x.result) return withBar('مراجعة', back, h('main', { class: 'wrap' }, h('p', { class: 'empty' }, 'هذا التسجيل انراجع أو ما عنده نتيجة.')));
    const res = x.result, dec = {};
    const items = (res.answers || []).map((a) => {
      dec[a.qid] = a.answer && String(a.answer).trim() ? 'accept' : 'reject';
      const edit = h('textarea', { rows: '2', style: 'display:none' }); edit.value = show(a.answer);
      const choose = (v) => { dec[a.qid] = v; edit.style.display = v === 'edit' ? '' : 'none'; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); };
      const seg = h('div', { class: 'seg' }, [['accept', 'قبول'], ['edit', 'تعديل'], ['reject', 'رفض']].map(([v, l]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': String(dec[a.qid] === v), onclick: () => choose(v) }, l)));
      return { a, edit, el: h('div', { class: 'card' },
        h('b', null, a.label || a.qid),
        h('div', { class: 'cmp' }, h('div', null, h('span', { class: 'lbl' }, 'جواب المتطوع'), show(a.volunteer) || '—'), h('div', null, h('span', { class: 'lbl' }, 'اقتراح Codex · ' + (a.confidence || '')), show(a.answer) || '—')),
        a.evidence ? h('p', { class: 'heard' }, '«' + a.evidence + '»') : null,
        a.note ? h('p', { class: 'muted small' }, a.note) : null,
        seg, edit) };
    });
    const extra = [['summary', 'ملخص المقابلة'], ['quotes', 'اقتباسات مهمة'], ['numbers', 'أرقام ذكرها'], ['recommendations', 'توصيات للجهات الرسمية']].filter(([k]) => res[k] && (Array.isArray(res[k]) ? res[k].length : String(res[k]).trim()));
    const exChecks = extra.map(([k, l]) => { const c = h('input', { type: 'checkbox', checked: true }); return { k, c, el: h('label', { class: 'check' }, c, h('span', null, h('b', null, l), h('br'), h('span', { class: 'small', style: 'white-space:pre-wrap' }, Array.isArray(res[k]) ? res[k].map((y) => '• ' + (typeof y === 'object' ? JSON.stringify(y) : y)).join('\n') : res[k]))) }; });
    const btn = h('button', { class: 'btn primary block', onclick: async () => {
      const out = {};
      items.forEach(({ a, edit }) => { const d = dec[a.qid]; out[a.qid] = d === 'edit' ? { text: edit.value } : d; });
      exChecks.forEach(({ k, c }) => { out['_' + k] = c.checked ? 'accept' : 'reject'; });
      btn.disabled = true;
      try { const rr = await api('q_review', S.admin.key, x.recId, out, S.me ? S.me.name : 'رئيس القسم'); if (!rr.ok) throw new Error(rr.msg); toast('انعتمد ' + rr.accepted + ' ✓'); back(); }
      catch (e) { btn.disabled = false; toast('ما انحفظ: ' + e.message); }
    } }, 'اعتمد قراراتي');
    return withBar('مراجعة الجودة', back, h('main', { class: 'wrap' },
      h('div', { class: 'card' }, h('h1', null, x.person), h('p', { class: 'muted small' }, 'المتطوع: ' + x.volunteer + ' · ' + clock(x.dur) + (res.model ? ' · ' + res.model : '')),
        res.quality ? h('p', { class: 'notice' }, res.quality) : null),
      items.map((i) => i.el),
      exChecks.length ? h('div', { class: 'card' }, h('h2', null, 'إضافات للتقرير'), exChecks.map((e) => e.el)) : null,
      h('div', { class: 'card' }, h('p', { class: 'small muted' }, 'المقبول ينكتب بورقة «الأجوبة» بعلامة [مدقّق]، والقرارات كلها تنحفظ بورقة «مراجعة الجودة».'), btn)));
  }
  let qrLib = null;
  function loadQR() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (qrLib) return qrLib;
    qrLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.onload = () => res(window.qrcode); s.onerror = rej; document.head.append(s); });
    return qrLib;
  }
  async function adminGuest() {
    const r = await api('guest_forms');
    if (!r.ok) {
      const st = h('p', { class: 'muted small' }, 'ينصنع 12 استمارة Google Forms وملف ردود بحسابك. ياخذ 2–4 دقايق.');
      const b = h('button', { class: 'btn primary', onclick: async () => {
        b.disabled = true;
        for (let i = 0; i < 4; i++) {
          st.textContent = 'يصنع الاستمارات… لا تسد الصفحة';
          try {
            const x = await api('admin_forms', S.admin.key);
            if (!x.ok) { st.textContent = 'ما اشتغل: ' + (x.msg || '') + (/(permission|صلاح|authoriz)/i.test(x.msg || '') ? ' · افتح المحرر وشغّل authorizeAll ووافق' : ''); b.disabled = false; return; }
            st.textContent = 'انصنعت ' + x.made + ' من ' + x.total;
            if (x.done) { toast('الاستمارات جاهزة ✓'); render(); return; }
          } catch (e) { st.textContent = 'انقطع الاتصال، يحاول مرة ثانية…'; }
        }
        b.disabled = false;
      } }, 'أنشئ استمارات الضيوف الآن');
      return h('div', { class: 'card' }, h('h2', null, 'استمارات الضيوف'), h('p', { class: 'notice' }, r.msg || 'الاستمارات ما انصنعت بعد'), st, b);
    }
    let Q = null; try { Q = await loadQR(); } catch (e) { }
    const qr = (t) => { if (!Q) return null; const q = Q(0, 'M'); q.addData(t); q.make(); return h('div', { class: 'qrbox', html: q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }); };
    const hub = (location.origin.startsWith('http') ? location.origin + location.pathname.replace(/[^/]*$/, '') : 'https://oyuuuo463-boop.github.io/yes2026/') + 'guest/';
    const badge = h('input', { type: 'text', placeholder: 'رقم بطاقة للتجربة' });
    const out = h('p');
    return h('div', { class: 'stack' },
      h('div', { class: 'card' }, h('h2', null, 'رابط واحد للبطاقة الإلكترونية'),
        h('p', { class: 'small muted' }, 'تحطه بالبطاقة، ويطلع للضيف كل الاستمارات وحالة شهادته. بدّل {BADGE} برقم بطاقته.'),
        h('code', { class: 'u' }, hub + '?b={BADGE}'),
        h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => copy(hub + '?b={BADGE}') }, 'انسخ'), h('a', { class: 'btn sm', href: hub, target: '_blank', rel: 'noopener' }, 'افتح'))),
      h('div', { class: 'card' }, h('h2', null, 'فحص الشهادة'),
        h('p', { class: 'small muted' }, 'نظام الشهادات يسأل هذا الرابط ويرجعله eligible: true إذا الضيف عبّى الاستمارة العامة.'),
        h('code', { class: 'u' }, API_URL + '?cert={BADGE}'),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, badge), h('button', { class: 'btn', onclick: async () => { out.textContent = '…'; try { const c = await api('cert', badge.value); out.textContent = c.ok ? (c.eligible ? '✓ يستحق الشهادة' : '✗ ما عبّى الاستمارة العامة') + ' · عبّى ' + c.done.length + ' استمارة' : c.msg; } catch (e) { out.textContent = 'ماكو نت'; } } }, 'افحص')), out),
      r.forms.map((f) => h('div', { class: 'card' },
        h('div', { class: 'between' }, h('div', null, h('h3', null, f.title), h('p', { class: 'muted small' }, (DAYS[f.day] || '') + (f.required ? ' · مطلوبة للشهادة' : ''))), qr(f.url)),
        h('code', { class: 'u' }, f.url),
        h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => copy(f.url) }, 'انسخ الرابط'), h('button', { class: 'btn sm', onclick: () => copy(f.prefill) }, 'انسخ رابط البطاقة'), h('a', { class: 'btn sm', href: f.url, target: '_blank', rel: 'noopener' }, 'افتح')))));
  }

  /* ================= التنقل ================= */
  const SCREENS = { login: screenLogin, home: screenHome, interview: screenInterview, review: screenReview, done: screenDone, outbox: screenOutbox, board: screenBoard, settings: screenSettings, admin: screenAdmin, qa: screenQA };
  let renderSeq = 0;
  async function render() {
    const seq = ++renderSeq;
    let scr = S.screen;
    if (!S.me && !['login', 'board', 'settings', 'admin', 'qa'].includes(scr)) scr = S.screen = 'login';
    const out = await SCREENS[scr]();
    if (seq !== renderSeq) return;
    $app.replaceChildren(...[].concat(out).flat(9).filter(Boolean));
    document.title = (scr === 'interview' || scr === 'review') && S.iv ? S.iv.person.name + ' · فيدباك VIP' : 'فيدباك VIP · قمة YES2026';
  }
  function go(screen) { S.screen = screen; render().then(() => window.scrollTo(0, 0)); if (screen === 'home' || screen === 'board') loadBoard(); }

  document.addEventListener('keydown', (e) => {
    if (S.screen !== 'interview' || e.target.matches('input,textarea,select')) return;
    if (e.key === 'n' || e.key === 'ي' || e.key === 'ArrowLeft') { if (rec) { e.preventDefault(); nextQ(); } }
  });
  window.addEventListener('beforeunload', (e) => { if (rec) { e.preventDefault(); e.returnValue = ''; } });

  async function init() {
    await loadState();
    const p = new URLSearchParams(location.search);
    const cur = await dget('kv', 'iv:current');
    if (p.has('board')) { S.screen = 'board'; document.body.classList.add('big'); S.big = true; }
    else if (p.has('admin')) S.screen = 'admin';
    else if (S.me) {
      S.screen = 'home';
      if (cur) {
        // مقابلة انقطعت (سكّرت الصفحة أو خلص الشحن): نرجّعها كمسودة ويا التسجيل
        if (cur.recId && !cur.rec) { S.iv = cur; const r = await assembleRec(cur.recId); if (r) cur.rec = r; }
        cur.savedAt = Date.now(); await dput('kv', 'draft:' + cur.formId, cur); await ddel('kv', 'iv:current'); S.iv = null;
        await refreshLocal(); setTimeout(() => toast('رجّعنا مقابلة ما خلصت: تلكاها فوق بالرئيسية', 4000), 600);
      }
    }
    await render();
    if (S.me) { sync(); loadBoard(); }
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
    if (S.me && S.settings.asr !== 'off' && await ASR.cached(S.settings.asr)) setTimeout(() => ASR.load(S.settings.asr).catch(() => { }), 1500);
  }
  init();
})();
