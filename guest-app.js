import { activities, groups, days, networkingTimes } from './activities.js';

const endpoint = 'https://script.google.com/macros/s/AKfycbxqLFD6kprRmc6ueazF-dOpt5BB4GyDrh1jkTZWuQlYBjr-91U-krDHvRqICok480OqJw/exec';
const main = document.querySelector('#main');
const notice = document.querySelector('#notice');
const fmt = new Intl.DateTimeFormat('ar-IQ', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Baghdad' });
const normalize = (s) => s.trim().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
const pinDigits = (s) => s.trim().replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15));
const state = { me: null, view: 'catalog', filter: 'schedule', day: 0, pending: [], sent: [], next: null, activity: null, ready: false, syncing: false };

function element(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

const button = (text, action, style = 'quiet') => element('button', { type: 'button', class: style, onclick: action }, text);
let toastTimer;
function toast(text) {
  notice.textContent = text;
  notice.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { notice.hidden = true; }, 5200);
}

const db = new Promise((resolve, reject) => {
  const request = indexedDB.open('yes2026-guest-forms', 1);
  request.onupgradeneeded = () => ['account', 'outbox', 'receipts'].forEach((store) => request.result.createObjectStore(store));
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Database unavailable'));
});
async function read(store, key) {
  const connection = await db;
  return new Promise((resolve, reject) => {
    const table = connection.transaction(store).objectStore(store);
    const request = key === undefined ? table.getAll() : table.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function write(stores, change) {
  const connection = await db;
  return new Promise((resolve, reject) => {
    const tx = connection.transaction(stores, 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Save aborted'));
    change(tx);
  });
}
async function api(fn, ...args) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 30000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn, args }),
      signal: ctrl.signal
    });
    if (!response.ok) throw new Error('Network request failed');
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

// كل حساب سجّل دخول على هذا الجهاز ينحفظ (اسمه ورمزه) حتى تنرسل استماراته حتى لو دخل غيره بعده.
const acctKey = (id) => 'acct:' + id;
async function accounts() {
  const connection = await db;
  return new Promise((resolve, reject) => {
    const out = {};
    const request = connection.transaction('account').objectStore('account').openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return resolve(out);
      if (String(cursor.key).startsWith('acct:') && cursor.value?.id) out[cursor.value.id] = cursor.value;
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

async function refresh() {
  const [pending, receipts, known] = await Promise.all([read('outbox'), read('receipts'), accounts()]);
  if (state.me && !known[state.me.id]) known[state.me.id] = state.me;
  state.known = known;
  // كل الاستمارات المحفوظة على الجهاز تنعرض، مهما كان الحساب اللي داخل هسه
  state.pending = pending.sort((a, b) => a.ts.localeCompare(b.ts));
  state.sent = receipts.sort((a, b) => b.ts.localeCompare(a.ts));
  updateTop();
  if (state.view === 'outbox') paintOutbox();
}

function updateTop() {
  const connection = document.querySelector('#connection');
  connection.classList.toggle('offline', !navigator.onLine);
  connection.textContent = navigator.onLine ? 'متصل' : 'بدون إنترنت';
  document.querySelector('#pending').textContent = state.pending.length || '';
  document.querySelector('#account').textContent = state.me?.name || 'دخول المتطوع';
}

async function markProblem(row, problem) {
  await write('outbox', (tx) => {
    const store = tx.objectStore('outbox');
    const current = store.get(row.id);
    current.onsuccess = () => { if (current.result) store.put({ ...current.result, problem }, row.id); };
  });
}

async function sync() {
  if (!navigator.onLine || state.syncing) return;
  state.syncing = true;
  try {
    const known = await accounts();
    if (state.me) known[state.me.id] = state.me;
    const waiting = (await read('outbox')).sort((a, b) => a.ts.localeCompare(b.ts));
    for (const row of waiting) {
      // كل استمارة تنرسل بحساب المتطوع اللي سوّاها، مو بالحساب الداخل هسه
      const account = known[row.volunteerId];
      if (!account) {
        await markProblem(row, 'سجّل دخول بحسابك مرة وحدة على هذا الجهاز حتى تنرسل.');
        continue;
      }
      const result = await api('submit', { ...row, pin: account.pin, source: 'guest', type: 'guest', typeLabel: row.guestName ? 'ضيف · ' + row.guestName : 'ضيف' });
      if (!result.ok) {
        await markProblem(row, result.code === 'auth' ? 'رمز ' + account.name + ' تغيّر. سجّل دخول بيه مرة ثانية حتى تنرسل.' : 'تعذّر الاستلام. الاستمارة بعدها محفوظة بالجهاز.');
        if (result.code === 'auth') continue;
        break;
      }
      await write(['outbox', 'receipts'], (tx) => {
        tx.objectStore('receipts').put({ id: row.id, volunteerId: row.volunteerId, sessionTitle: row.sessionTitle, guestName: row.guestName, ts: row.ts }, row.id);
        tx.objectStore('outbox').delete(row.id);
      });
    }
  } catch {
    // The pending records stay on-device until a later attempt is acknowledged.
  } finally {
    state.syncing = false;
    await refresh().catch(() => {});
  }
}

/* ===== مسودة الاستمارة: كل جواب ينحفظ لحظياً حتى ما يضيع إذا انعمل ريفرش ===== */
const DRAFT = 'yes2026-draft';
function loadDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { return null; }
}
function clearDraft() {
  try { localStorage.removeItem(DRAFT); } catch { /* التخزين مقفول */ }
}
function saveDraft(form, activity) {
  const values = {};
  for (const el of form.elements) {
    if (!el.name || el.type === 'submit') continue;
    if ((el.type === 'radio' || el.type === 'checkbox')) { if (el.checked) (values[el.name] ||= []).push(el.value); }
    else if (el.value.trim()) values[el.name] = [el.value];
  }
  try {
    if (Object.keys(values).length) localStorage.setItem(DRAFT, JSON.stringify({ activity: activity.id, values, ts: Date.now() }));
    else clearDraft();
  } catch { /* التخزين مقفول */ }
}
function fillDraft(form, draft) {
  for (const [name, list] of Object.entries(draft.values || {})) {
    for (const el of form.querySelectorAll('[name="' + CSS.escape(name) + '"]')) {
      if (el.type === 'radio' || el.type === 'checkbox') el.checked = list.includes(el.value);
      else el.value = list[0] || '';
    }
  }
}

function display(view) {
  if (state.view === 'form' && view !== 'form' && !state.saved && loadDraft()) {
    if (!confirm('عندك أجوبة بهاي الاستمارة ما انحفظت. تطلع وتمسحها؟')) return;
    clearDraft();
  }
  state.saved = false;
  state.view = view;
  if (view === 'catalog') paintCatalog();
  if (view === 'form') paintForm();
  if (view === 'login') paintLogin();
  if (view === 'outbox') paintOutbox();
  if (view === 'account') paintAccount();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function start(activity) {
  if (!state.ready) {
    toast('التخزين المحلي غير متاح. افتح الموقع بمتصفح عادي حتى تنگدر تحفظ الاستمارات.');
    return;
  }
  state.activity = activity;
  if (!state.me) {
    state.next = 'form';
    display('login');
    return;
  }
  display('form');
}
/* ===== التوقيتات: هسه / الجاية حسب ساعة الجهاز بتوقيت بغداد ===== */
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = (t) => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return h + ':' + String(m).padStart(2, '0') + ' ' + ap; };
const span = (a) => clock(a.from) + ' – ' + clock(a.to);
function now() {
  const d = new Date();
  const day = { '2026-12-13': 1, '2026-12-14': 2, '2026-12-15': 3 }[d.toLocaleDateString('en-CA', { timeZone: 'Asia/Baghdad' })] || 0;
  const hm = d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Baghdad', hour: '2-digit', minute: '2-digit', hour12: false });
  return { day, min: toMin(hm) };
}
function status(activity, n) {
  if (!activity.from || !n.day) return '';
  if (activity.day < n.day || (activity.day === n.day && toMin(activity.to) <= n.min)) return 'past';
  if (activity.day === n.day && toMin(activity.from) <= n.min) return 'now';
  return activity.day === n.day && toMin(activity.from) - n.min <= 45 ? 'soon' : '';
}
const BADGE = { now: 'هسه', soon: 'قريباً', past: 'خلصت' };
const timed = activities.filter((a) => a.from).sort((a, b) => a.day - b.day || toMin(a.from) - toMin(b.from) || toMin(a.to) - toMin(b.to));
const KIND = { sessions: 'جلسة حوارية', stage: 'مسرح', workshops: 'ورشة', networking: 'تشبيك', general: 'عام' };

function activityCard(activity, n) {
  const st = status(activity, n || now());
  return element('button', { type: 'button', class: 'card' + (st ? ' is-' + st : ''), onclick: () => start(activity) },
    activity.from ? element('span', { class: 'when' }, span(activity),
      element('span', { class: 'kind' }, KIND[activity.category] || ''),
      st ? element('span', { class: 'badge ' + st }, BADGE[st]) : null) : null,
    element('strong', {}, activity.title), element('p', {}, activity.summary),
    element('span', { class: 'action', 'aria-hidden': 'true' }, 'افتح الاستمارة ←'));
}
function nowStrip(n) {
  if (!n.day) {
    const left = Math.ceil((new Date('2026-12-13T10:00:00+03:00') - Date.now()) / 864e5);
    return left > 0 ? element('p', { class: 'nowline' }, 'القمة تبدي بعد ' + left + (left === 1 ? ' يوم' : ' أيام') + ' · 13 كانون الأول 10:00 ص') : null;
  }
  const cur = timed.filter((a) => status(a, n) === 'now');
  const later = timed.filter((a) => a.day === n.day && toMin(a.from) > n.min);
  const next = later.filter((a) => a.from === (later[0] || {}).from);
  if (!cur.length && !next.length) return element('p', { class: 'nowline' }, 'خلصت فعاليات ' + days[n.day].split(' · ')[0] + '. اختار «التقييم العام» للضيوف.');
  return element('section', { class: 'group nowbox' },
    cur.length ? element('h3', {}, 'هسه') : null, cur.length ? element('div', { class: 'grid' }, cur.map((a) => activityCard(a, n))) : null,
    next.length ? element('h3', {}, 'الجاي · ' + clock(next[0].from)) : null, next.length ? element('div', { class: 'grid' }, next.map((a) => activityCard(a, n))) : null);
}
function paintSchedule(n) {
  if (!state.day) state.day = n.day || 1;
  const tabs = element('div', { class: 'filters daytabs', role: 'group', 'aria-label': 'اليوم' }, [1, 2, 3].map((d) =>
    element('button', { type: 'button', class: 'filter', 'aria-pressed': String(state.day === d), onclick: () => { state.day = d; paintCatalog(); } }, days[d])));
  const list = timed.filter((a) => a.day === state.day);
  const net = networkingTimes[state.day];
  const summit = activities.find((a) => a.id === 'summit');
  return [summit ? element('section', { class: 'group nowbox' }, element('h3', {}, 'لأي ضيف · مرة وحدة'), element('div', { class: 'grid' }, activityCard(summit, n))) : null,
    tabs, element('section', { class: 'group' }, element('div', { class: 'grid' }, list.map((a) => activityCard(a, n)))),
    net ? element('p', { class: 'nowline' }, 'جلسات التشبيك بهذا اليوم: ' + clock(net[0]) + ' – ' + clock(net[1]) + ' · استماراتها من تبويب «جلسات التشبيك».') : null];
}

function paintCatalog() {
  const hero = element('section', { class: 'hero' },
    element('p', { class: 'event' }, 'قمة ريادة الأعمال للشباب'),
    element('h1', {}, 'استمارات الضيوف'),
    element('p', { class: 'intro' }, 'اختار الفعالية اللي حضرها الضيف حتى تفتح أسئلتها.')
  );
  const filters = element('div', { class: 'filters', role: 'group', 'aria-label': 'نوع الفعالية' },
    ...Object.entries(groups).map(([key, label]) => element('button', {
      type: 'button', class: 'filter', 'aria-pressed': String(key === state.filter),
      onclick: () => {
        state.filter = key;
        paintCatalog();
        main.querySelector('.filter[aria-pressed=true]').focus({ preventScroll: true });
      }
    }, label)));
  const heading = element('div', { class: 'section-head' }, element('h2', {}, 'اختار الفعالية'), filters);
  const n = now();
  if (state.filter === 'schedule') {
    main.replaceChildren(hero, nowStrip(n) || '', heading, ...paintSchedule(n));
    return;
  }
  const shown = activities.filter((activity) => activity.category === state.filter)
    .sort((a, b) => (a.day || 9) - (b.day || 9) || (a.from ? toMin(a.from) : 9999) - (b.from ? toMin(b.from) : 9999));
  const sections = [...new Set(shown.map((activity) => activity.day))].map((day) => {
    const cards = shown.filter((activity) => activity.day === day).map((activity) => activityCard(activity, n));
    return element('section', { class: 'group' }, day ? element('h3', {}, days[day]) : null, element('div', { class: 'grid' }, cards));
  });
  main.replaceChildren(hero, nowStrip(n) || '', heading, ...sections);
}
// كل دقيقة نحدّث «هسه» إذا المتطوع على صفحة الفعاليات
setInterval(() => { if (state.view === 'catalog' && !document.activeElement.matches('input,textarea')) { const y = window.scrollY; paintCatalog(); window.scrollTo(0, y); } }, 60000);

function panel(title, description, ...content) {
  main.replaceChildren(element('section', { class: 'panel' },
    button('← رجوع للفعاليات', () => display('catalog'), 'back'),
    element('h1', {}, title),
    element('p', { class: 'lede' }, description),
    ...content
  ));
}

function paintLogin() {
  const name = element('input', { name: 'volunteer', id: 'volunteer', required: true, maxlength: 80, autocomplete: 'username' });
  const pin = element('input', { name: 'pin', id: 'pin', required: true, type: 'password', inputmode: 'numeric', maxlength: 12, autocomplete: 'current-password' });
  const submit = element('button', { class: 'primary', type: 'submit' }, 'تسجيل الدخول');
  const error = element('p', { class: 'error', role: 'alert' });
  const form = element('form', { class: 'box', onsubmit: async (event) => {
    event.preventDefault();
    submit.disabled = true;
    error.textContent = '';
    // «متطوع١» أو «متطوع1» تصير «متطوع 1» مثل ما مكتوب بالحسابات
    const typed = pinDigits(name.value).replace(/([^\d\s])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim();
    const code = pinDigits(pin.value);
    try {
      let account;
      try {
        if (!navigator.onLine) throw new Error('Offline');
        const result = await api('login', typed, code);
        if (!result.ok) {
          error.textContent = (result.msg || 'تعذّر تسجيل الدخول.') + ' اكتب الاسم مثل ما مكتوب بالضبط، مثلاً: متطوع 7';
          return;
        }
        account = { id: result.id, name: result.name, pin: code };
      } catch {
        // بدون نت: أي حساب سبق ودخل على هذا الجهاز يكدر يدخل
        const cached = Object.values(await accounts()).find((a) => normalize(a.name) === normalize(typed) && a.pin === code);
        if (!cached) {
          error.textContent = 'ما قدرنا نتصل بالخادم. أول تسجيل دخول لكل حساب على هالجهاز يحتاج إنترنت.';
          return;
        }
        account = cached;
      }
      await write('account', (tx) => {
        tx.objectStore('account').put(account, 'last');
        tx.objectStore('account').put(account, acctKey(account.id));
      });
      state.me = account;
      await refresh();
      const next = state.next || 'catalog';
      state.next = null;
      display(next);
      sync();
    } catch {
      error.textContent = 'تعذّر حفظ الدخول على الجهاز.';
    } finally {
      submit.disabled = false;
    }
  } }, element('label', { for: 'volunteer' }, 'اسم المتطوع'), name,
  element('label', { for: 'pin' }, 'الرمز'), pin, error, submit);
  panel('دخول المتطوع', 'استخدم اسمك ورمزك. سجّل أول مرة بالإنترنت حتى تقدر تشتغل بعدها بدون نت.', form);
}

function paintAccount() {
  if (!state.me) {
    state.next = null;
    display('login');
    return;
  }
  panel('حساب المتطوع', state.me.name,
    element('div', { class: 'actions' },
      button('فتح الصادر', () => display('outbox'), 'primary'),
      button('تسجيل الدخول بحساب آخر', () => { state.next = null; display('login'); })
    )
  );
}

const FACES = ['😞', '🙁', '😐', '🙂', '😍'];
const FACE_WORDS = ['ضعيف', 'مقبول', 'زين', 'جيد جداً', 'ممتاز'];
function questionField(question, id) {
  if (question.kind === 'note') {
    const box = element('textarea', { name: id, maxlength: 900, required: question.required, 'aria-label': question.label, rows: 3 });
    const field = element('fieldset', { class: 'question note' }, element('legend', {}, question.label,
      question.required ? null : element('span', { class: 'optional' }, 'كتابي · اختياري')), box);
    return field;
  }
  if (question.kind === 'multi') {
    const limit = (event) => {
      const boxes = [...event.currentTarget.querySelectorAll('input')];
      const picked = boxes.filter((b) => b.checked).length;
      if (question.max) boxes.forEach((b) => { b.disabled = !b.checked && picked >= question.max; });
    };
    return element('fieldset', { class: 'question' }, element('legend', {}, question.label,
      element('span', { class: 'optional' }, question.max ? 'اختار لحد ' + question.max : 'تكدر تختار أكثر من وحدة')),
      element('div', { class: 'options', onchange: limit }, ...question.options.map((value) =>
        element('label', { class: 'option' }, element('input', { type: 'checkbox', name: id, value }), value))));
  }
  const rating = question.kind === 'rating';
  const values = rating ? ['1', '2', '3', '4', '5'] : question.options;
  return element('fieldset', { class: 'question' + (rating ? ' rating' : '') }, element('legend', {}, question.label,
    question.optional ? element('span', { class: 'optional' }, 'اختياري') : null),
    element('div', { class: 'options' }, ...values.map((value, i) =>
      element('label', { class: 'option' + (rating ? ' face' : '') },
        element('input', { type: 'radio', name: id, value, required: i === 0 && !question.optional, onchange: nextQuestion }),
        rating ? [element('span', { class: 'emoji', 'aria-hidden': 'true' }, FACES[i]), element('span', {}, FACE_WORDS[i])] : value))));
}
// بعد ما يختار الجواب، ننزل للسؤال الجاي وحدنا
function nextQuestion(event) {
  const current = event.target.closest('.question, .addnote');
  const next = current && current.nextElementSibling;
  if (next && next.matches('.question, .addnote, .actions')) setTimeout(() => next.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
}

function paintForm() {
  const activity = state.activity;
  const submit = element('button', { type: 'submit', class: 'primary' }, 'حفظ وإرسال الاستمارة');
  const error = element('p', { class: 'error', role: 'alert' });
  const fields = activity.questions.map(questionField);
  const custom = activity.custom ? element('div', { class: 'box' },
    element('label', { for: 'slot' }, activity.category === 'networking' ? 'اسم جلسة التشبيك أو الطاولة' : 'عنوان الورشة'),
    element('input', { id: 'slot', name: 'slot', maxlength: 70, required: true, placeholder: activity.category === 'networking' ? 'مثلًا: طاولة التمويل · اليوم الأول' : 'اكتب عنوان الورشة من الجدول' })
  ) : null;
  const guest = element('div', { class: 'box guestbox' },
    element('label', { for: 'guest' }, 'اسم الضيف'),
    element('input', { id: 'guest', name: 'guest', maxlength: 80, required: true, autocomplete: 'off', placeholder: 'اكتب اسم الضيف الثلاثي' }));
  const form = element('form', { onsubmit: async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const guestName = (data.get('guest') || '').trim().replace(/\s+/g, ' ');
    if (!guestName) {
      error.textContent = 'اكتب اسم الضيف أول شي.';
      form.elements.guest.focus();
      return;
    }
    const slot = (data.get('slot') || '').trim();
    if (activity.custom && !slot) {
      error.textContent = 'اكتب اسم الفعالية حتى ينفرز ردّها بالسجل.';
      form.elements.slot.focus();
      return;
    }
    submit.disabled = true;
    error.textContent = '';
    const answers = { guest: guestName };
    const labels = { guest: 'اسم الضيف' };
    activity.questions.forEach((question, i) => {
      const id = 'q' + (i + 1);
      const value = question.kind === 'multi' ? data.getAll(String(i)).join('، ') : (data.get(String(i)) || '').trim();
      if (value) {
        answers[id] = value;
        labels[id] = question.label;
      }
    });
    const missing = activity.questions.findIndex((question, i) => question.required && !answers['q' + (i + 1)]);
    if (missing !== -1) {
      error.textContent = 'كمّل الجواب المطلوب حتى تحفظ الاستمارة.';
      form.elements.namedItem(String(missing)).focus();
      submit.disabled = false;
      return;
    }
    const id = crypto.randomUUID();
    const title = slot ? activity.title + ' · ' + slot : activity.title;
    const payload = {
      id, ts: new Date().toISOString(), volunteerId: state.me.id,
      session: activity.id, sessionTitle: title, guestName, answers, labels
    };
    try {
      await write('outbox', (tx) => tx.objectStore('outbox').put(payload, id));
      // نتأكد إنها فعلاً انكتبت قبل ما نمسح المسودة
      if (!(await read('outbox', id))) throw new Error('not stored');
    } catch {
      error.textContent = 'ما انحفظت الاستمارة على الجهاز. الأجوبة بعدها موجودة، جرّب مرة ثانية.';
      submit.disabled = false;
      return;
    }
    clearDraft();
    state.saved = true;
    await refresh().catch(() => {});
    display('outbox');
    toast(navigator.onLine ? 'انحفظت الاستمارة بالجهاز. دا نحاول نرسلها.' : 'انحفظت الاستمارة وراح تنرسل من يرجع النت.');
    sync();
  } }, guest, custom, ...fields, error, element('div', { class: 'actions' }, submit));
  const draft = loadDraft();
  if (draft && draft.activity === activity.id) fillDraft(form, draft);
  else if (draft) clearDraft();
  const keep = () => saveDraft(form, activity);
  form.addEventListener('input', keep);
  form.addEventListener('change', keep);
  panel(activity.title, (activity.day ? days[activity.day] + ' · ' : '') + (activity.from ? span(activity) + ' · ' : '') + activity.summary, form);
}

function paintOutbox() {
  const who = (record) => {
    const owner = state.known?.[record.volunteerId];
    return owner && owner.id !== state.me?.id ? ' · ' + owner.name : '';
  };
  const row = (record, sent) => element('div', { class: 'receipt' },
    element('strong', {}, (record.guestName ? record.guestName + ' · ' : '') + record.sessionTitle),
    element('small', {}, fmt.format(new Date(record.ts)), who(record), ' · ',
      sent ? 'وصلت إلى سجل الردود' : record.problem || 'محفوظة بالجهاز · بانتظار الإرسال'));
  const mine = state.sent.filter((r) => r.volunteerId === state.me?.id).length;
  panel('صادر الاستمارات', 'كل استمارة تبقى محفوظة على هذا الجهاز لحد ما الخادم يأكد استلامها، حتى لو انعمل ريفرش أو دخل حساب ثاني.',
    element('div', { class: 'actions' },
      button('إرسال المعلّق الآن', () => { if (navigator.onLine) sync(); else toast('الجهاز بدون إنترنت.'); }, 'primary'),
      state.me ? null : button('دخول المتطوع', () => { state.next = 'outbox'; display('login'); })),
    element('p', { class: 'nowline' }, 'وصلت من هذا الجهاز: ' + state.sent.length + (state.me ? ' · منها بحسابك: ' + mine : '') + ' · بانتظار الإرسال: ' + state.pending.length),
    element('section', { class: 'box' }, element('h2', {}, 'بانتظار الإرسال'),
      ...(state.pending.length ? state.pending.map((record) => row(record, false)) : [element('p', {}, 'ماكو استمارات معلّقة.')])),
    state.sent.length ? element('section', { class: 'box' }, element('h2', {}, 'وصلت من هذا الجهاز (آخر 40)'),
      ...state.sent.slice(0, 40).map((record) => row(record, true))) : null
  );
}

document.querySelector('#home').addEventListener('click', () => display('catalog'));
document.querySelector('#outbox').addEventListener('click', () => display('outbox'));
document.querySelector('#account').addEventListener('click', () => display('account'));
window.addEventListener('online', () => { updateTop(); sync(); });
window.addEventListener('offline', updateTop);
window.addEventListener('pageshow', () => { updateTop(); sync(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
setInterval(() => { if (state.pending.length) sync(); }, 15000);

paintCatalog();
updateTop();
// نطلب من المتصفح ما يمسح بيانات الموقع وقت ضيق المساحة
navigator.storage?.persist?.().catch(() => {});
db.then(async () => {
  state.me = await read('account', 'last') || null;
  // الحساب اللي دخل قبل هذا التحديث ينحفظ بقائمة حسابات الجهاز
  if (state.me) await write('account', (tx) => tx.objectStore('account').put(state.me, acctKey(state.me.id))).catch(() => {});
  await refresh();
  state.ready = true;
  // إذا انعمل ريفرش بنص استمارة، نرجّعها بأجوبتها
  const draft = loadDraft();
  const open = draft && Date.now() - draft.ts < 12 * 3600e3 && activities.find((a) => a.id === draft.activity);
  if (open && state.me) {
    state.activity = open;
    display('form');
    toast('رجّعنا الاستمارة اللي ما كملت، بأجوبتها.');
  }
  sync();
}).catch(() => toast('التخزين المحلي غير متاح على هذا الجهاز.'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {
    toast('تعذّر تجهيز فتح الموقع بدون نت. ابقَ متصلًا وأعد تحميل الصفحة.');
  });
}
