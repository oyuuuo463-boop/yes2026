/* =====================================================================
   الإيجنت المحلي · يشتغل على الآيباد نفسه بدون إنترنت
   1) Recorder : تسجيل متواصل للمقابلة كاملة (لـ Codex) + مقاطع لكل سؤال (للإيجنت المحلي)
   2) ASR      : Whisper داخل المتصفح (transformers.js) بعامل خلفي، والنموذج ينخزن للعمل بدون نت
   3) Fill     : يحوّل الكلام المسموع لجواب: نص، اختيار، تقييم، رقم تواصل
   ولا شي يطلع من الجهاز هنا: الإرسال بيد المتطوع بعد الموافقة (app.js).
   ===================================================================== */
(function () {
  'use strict';
  const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
  const MODELS = {
    base: { id: 'onnx-community/whisper-base', label: 'سريع (base · ~80MB)' },
    small: { id: 'onnx-community/whisper-small', label: 'أدق (small · ~250MB)' }
  };

  /* ---------------- 1) التسجيل ---------------- */
  function pickMime() {
    const c = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
    if (!window.MediaRecorder) return '';
    for (const m of c) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { } }
    return '';
  }

  class Recorder {
    constructor(opts) {
      this.o = Object.assign({ onLevel: null, onChunk: null, onSegment: null, timeslice: 4000 }, opts || {});
      this.state = 'idle'; this.marks = []; this.cur = null; this.segN = 0; this.chunkN = 0;
      this.pausedMs = 0; this._pauseAt = 0;
    }
    static supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
    async start(firstQ) {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      this.mime = pickMime();
      const ro = this.mime ? { mimeType: this.mime, audioBitsPerSecond: 48000 } : { audioBitsPerSecond: 48000 };
      this.main = new MediaRecorder(this.stream, ro);
      this.mime = this.main.mimeType || this.mime || 'audio/webm';
      this.main.ondataavailable = (e) => { if (e.data && e.data.size && this.o.onChunk) this.o.onChunk(e.data, this.chunkN++); };
      this._mainStopped = new Promise((r) => { this.main.onstop = r; });
      this.main.start(this.o.timeslice);
      this.t0 = performance.now();
      this.state = 'rec';
      this._meter();
      try { if (navigator.wakeLock) this.wake = await navigator.wakeLock.request('screen'); } catch (e) { }
      if (firstQ) this.setQuestion(firstQ.id, firstQ.label);
    }
    now() { // ثواني التسجيل الفعلية (بدون الإيقاف المؤقت)
      if (!this.t0) return 0;
      const end = this.state === 'paused' ? this._pauseAt : performance.now();
      return Math.max(0, (end - this.t0 - this.pausedMs) / 1000);
    }
    setQuestion(qid, label) {
      if (this.state === 'idle' || this.state === 'stopped') return;
      if (this.cur && this.cur.qid === qid) return;
      this._endSeg();
      this.cur = { qid, label, t0: this.now() };
      this.marks.push({ qid, label, t: Math.round(this.now() * 10) / 10 });
      if (this.state === 'rec') this._startSeg();
    }
    _startSeg() {
      try {
        const sr = new MediaRecorder(this.stream, this.mime ? { mimeType: this.mime, audioBitsPerSecond: 48000 } : undefined);
        const parts = [], cur = this.cur, n = this.segN++;
        sr.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
        sr.onstop = () => {
          const blob = new Blob(parts, { type: this.mime });
          if (blob.size > 2000 && this.o.onSegment) this.o.onSegment({ n, qid: cur.qid, label: cur.label, t0: cur.t0, t1: this.now(), blob });
        };
        sr.start();
        this.seg = sr;
      } catch (e) { this.seg = null; }
    }
    _endSeg() { if (this.seg && this.seg.state !== 'inactive') { try { this.seg.stop(); } catch (e) { } } this.seg = null; }
    pause() {
      if (this.state !== 'rec') return;
      try { this.main.pause(); } catch (e) { }
      this._endSeg(); this._pauseAt = performance.now(); this.state = 'paused';
    }
    resume() {
      if (this.state !== 'paused') return;
      try { this.main.resume(); } catch (e) { }
      this.pausedMs += performance.now() - this._pauseAt; this.state = 'rec';
      if (this.cur) { this.cur = Object.assign({}, this.cur, { t0: this.now() }); this._startSeg(); }
    }
    async stop() {
      if (this.state === 'idle' || this.state === 'stopped') return;
      const dur = this.now();
      this._endSeg();
      if (this.state === 'paused') { try { this.main.resume(); } catch (e) { } }
      this.state = 'stopped';
      try { this.main.stop(); } catch (e) { }
      await Promise.race([this._mainStopped, new Promise((r) => setTimeout(r, 3000))]);
      this.stream.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(this._raf);
      if (this._ctx) { try { this._ctx.close(); } catch (e) { } }
      if (this.wake) { try { this.wake.release(); } catch (e) { } }
      return { dur, mime: this.mime, marks: this.marks.slice() };
    }
    _meter() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this._ctx = new AC();
        const src = this._ctx.createMediaStreamSource(this.stream);
        const an = this._ctx.createAnalyser(); an.fftSize = 512; src.connect(an);
        const buf = new Uint8Array(an.fftSize);
        const tick = () => {
          an.getByteTimeDomainData(buf);
          let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
          const lvl = Math.min(1, Math.sqrt(s / buf.length) * 3.2);
          if (this.o.onLevel) this.o.onLevel(this.state === 'rec' ? lvl : 0);
          this._raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) { }
    }
  }

  /* ---------------- 2) تحويل الكلام لنص (Whisper محلي) ---------------- */
  const WORKER_SRC = `
let asr = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const T = await import(m.url);
      T.env.allowLocalModels = false;
      let device = 'wasm';
      if (m.webgpu && self.navigator && navigator.gpu) { try { const a = await navigator.gpu.requestAdapter(); if (a) device = 'webgpu'; } catch (_) {} }
      const dtype = device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : { encoder_model: 'q8', decoder_model_merged: 'q8' };
      try {
        asr = await T.pipeline('automatic-speech-recognition', m.model, { device, dtype, progress_callback: (p) => self.postMessage({ type: 'progress', p }) });
      } catch (err) {
        if (device !== 'wasm') { device = 'wasm'; asr = await T.pipeline('automatic-speech-recognition', m.model, { device, dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, progress_callback: (p) => self.postMessage({ type: 'progress', p }) }); }
        else throw err;
      }
      self.postMessage({ type: 'ready', device });
    } else if (m.type === 'run') {
      const out = await asr(m.audio, { language: 'arabic', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
      self.postMessage({ type: 'result', id: m.id, text: (out && out.text) || '' });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, msg: String((err && err.message) || err) });
  }
};`;

  const ASR = {
    state: 'off', // off | loading | ready | error
    device: '', model: '', progress: 0, error: '', listeners: new Set(),
    _w: null, _jobs: new Map(), _seq: 0, _files: {},
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    _emit() { this.listeners.forEach((f) => { try { f(this); } catch (e) { } }); },
    models: MODELS,
    _worker() {
      if (location.protocol.startsWith('http')) {
        try { return new Worker('asr-worker.js', { type: 'module' }); } catch (e) { }
      }
      const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
      return new Worker(url, { type: 'module' });
    },
    load(key) {
      const mdl = (MODELS[key] || MODELS.base).id;
      if (this._loading && this.model === mdl) return this._loading;
      if (this.state === 'ready' && this.model === mdl) return Promise.resolve(this);
      if (this._w) { try { this._w.terminate(); } catch (e) { } this._w = null; }
      this.state = 'loading'; this.model = mdl; this.progress = 0; this.error = ''; this._files = {}; this._emit();
      this._loading = new Promise((resolve, reject) => {
        let w;
        try { w = this._worker(); } catch (e) { this.state = 'error'; this.error = 'المتصفح ما يدعم العامل الخلفي'; this._emit(); this._loading = null; return reject(e); }
        this._w = w;
        w.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'progress') {
            const p = m.p || {};
            if (p.file && p.total) { this._files[p.file] = { loaded: p.loaded || 0, total: p.total }; }
            if (p.file && p.status === 'done' && this._files[p.file]) this._files[p.file].loaded = this._files[p.file].total;
            let L = 0, T = 0; Object.values(this._files).forEach((f) => { L += f.loaded; T += f.total; });
            this.progress = T ? L / T : 0; this._emit();
          } else if (m.type === 'ready') {
            this.state = 'ready'; this.device = m.device; this.progress = 1; this._loading = null; this._emit(); resolve(this);
          } else if (m.type === 'result' || m.type === 'error') {
            const j = this._jobs.get(m.id);
            if (j) { this._jobs.delete(m.id); m.type === 'result' ? j.res(m.text) : j.rej(new Error(m.msg)); }
            else if (m.type === 'error' && this.state === 'loading') {
              this.state = 'error'; this.error = m.msg; this._loading = null; this._emit(); reject(new Error(m.msg));
            }
          }
        };
        w.onerror = (e) => { this.state = 'error'; this.error = (e && e.message) || 'تعذر تشغيل الإيجنت'; this._loading = null; this._emit(); reject(e); };
        w.postMessage({ type: 'load', url: TF_URL, model: mdl, webgpu: true });
      });
      return this._loading;
    },
    run(pcm) {
      if (this.state !== 'ready') return Promise.reject(new Error('الإيجنت مو جاهز'));
      const id = ++this._seq;
      return new Promise((res, rej) => { this._jobs.set(id, { res, rej }); this._w.postMessage({ type: 'run', id, audio: pcm }, [pcm.buffer]); });
    },
    // هل النموذج منخزن بالجهاز (يشتغل بدون نت)؟
    async cached(key) {
      try {
        if (!window.caches) return false;
        const id = (MODELS[key] || MODELS.base).id;
        const names = await caches.keys();
        for (const n of names) {
          const c = await caches.open(n);
          const ks = await c.keys();
          if (ks.some((r) => r.url.includes(id) && /encoder_model/.test(r.url))) return true;
        }
      } catch (e) { }
      return false;
    }
  };

  // يحوّل أي ملف صوتي لـ 16kHz أحادي (اللي يحتاجه Whisper)
  async function decode16k(blob, maxSec) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    try {
      const ab = await blob.arrayBuffer();
      const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
      const dur = Math.min(buf.duration, maxSec || 1e9);
      const len = Math.max(1, Math.ceil(dur * 16000));
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const off = new OAC(1, len, 16000);
      const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start(0);
      const out = await off.startRendering();
      return out.getChannelData(0).slice(0);
    } finally { try { ctx.close(); } catch (e) { } }
  }

  /* ---------------- 3) ملء الاستمارة من الكلام ---------------- */
  const DIAC = /[ً-ْـٰ]/g;
  function norm(s) {
    return String(s || '').replace(DIAC, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6F0))
      .replace(/[^\p{L}\p{N}%\s]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  const STOP = new Set(['في', 'من', 'على', 'عن', 'الى', 'او', 'و', 'مع', 'ما', 'هو', 'هي', 'شي', 'بس', 'يعني', 'هاي', 'هذا', 'هذه', 'كل', 'اكو', 'لو', 'اذا', 'لحد', 'او', 'عند', 'بال', 'ال']);
  function stem(t) {
    let w = t;
    for (const p of ['وبال', 'وال', 'بال', 'فال', 'كال', 'لل', 'ال']) { if (w.startsWith(p) && w.length - p.length >= 2) { w = w.slice(p.length); break; } }
    if (w.length > 3 && /^[وبلف]/.test(w)) w = w.slice(1);
    for (const s of ['ات', 'ون', 'ين', 'ها', 'هم', 'كم', 'نا', 'ه', 'ي']) { if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; } }
    return w;
  }
  function toks(s) { return norm(s).split(' ').filter((t) => t && !STOP.has(t)).map(stem).filter((t) => t.length >= 2); }
  function tokMatch(a, b) { return a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))); }

  const YES = /(^| )(نعم|اي|ايه|اكيد|طبعا|بالتاكيد|موافق|اكيدا|يب|اوكي)( |$)/;
  const NO = /(^| )(لا|كلا|ماكو|مو|ما اريد|ما اكدر|مستحيل|رفض)( |$)/;
  function scoreOption(opt, T, nt) {
    const no = norm(opt);
    if (/^نعم/.test(no) && YES.test(nt)) return 0.75 + scoreRest(opt, T) * 0.25;
    if (/^لا( |$)/.test(no) && NO.test(nt) && !YES.test(nt)) return 0.75;
    if (/^(ربما|يمكن)/.test(no) && /(ربما|يمكن|ممكن|بلكي|اشوف|محتمل)/.test(nt)) return 0.8;
    const nums = no.match(/\d+/g);
    if (nums) { const all = nums.every((n) => (' ' + nt + ' ').includes(' ' + n + ' ') || nt.includes(n)); if (all) return 0.85; }
    return scoreRest(opt, T);
  }
  function scoreRest(opt, T) {
    const ot = toks(opt);
    if (!ot.length) return 0;
    let hit = 0; ot.forEach((o) => { if (T.some((t) => tokMatch(o, t))) hit++; });
    return hit / ot.length;
  }
  const NUMW = { 'واحد': 1, 'وحده': 1, 'اثنين': 2, 'ثنين': 2, 'اثنان': 2, 'ثلاثه': 3, 'ثلاث': 3, 'تلاثه': 3, 'اربعه': 4, 'اربع': 4, 'خمسه': 5, 'خمس': 5 };
  const SENT = [[/(ممتاز|رائع|كلش زين|جدا زين|عظيم|مبدع|خرافي|عشره من عشره)/, 5], [/(زين|جيد|حلو|مرتب|كويس|ناجح)/, 4], [/(متوسط|نص ونص|نص نص|مقبول|عادي)/, 3], [/(ضعيف|مو زين|ناقص|قليل)/, 2], [/(سيء|سيي|كلش ضعيف|فاشل|تعبان|ماكو تنظيم)/, 1]];

  function fill(q, text) {
    const raw = String(text || '').trim();
    if (!raw || raw.length < 2) return null;
    const nt = norm(raw), T = toks(raw);
    switch (q.type) {
      case 'text': {
        const v = raw.replace(/\s+/g, ' ');
        return { value: v, conf: v.length > 25 ? 0.75 : 0.5 };
      }
      case 'choice': {
        let best = null, bs = 0;
        (q.options || []).forEach((o) => { const s = scoreOption(o, T, nt); if (s > bs) { bs = s; best = o; } });
        return bs >= 0.5 ? { value: best, conf: Math.min(0.95, 0.35 + bs * 0.6) } : null;
      }
      case 'multi': {
        const sc = (q.options || []).map((o) => [o, scoreOption(o, T, nt)]).filter((x) => x[1] >= 0.6).sort((a, b) => b[1] - a[1]);
        const pick = sc.slice(0, q.max || 99).map((x) => x[0]);
        return pick.length ? { value: pick, conf: Math.min(0.9, 0.3 + sc[0][1] * 0.6) } : null;
      }
      case 'rating': {
        let m = nt.match(/(^| )([1-5])( |$)/);
        if (m) return { value: Number(m[2]), conf: 0.85 };
        for (const w in NUMW) { if ((' ' + nt + ' ').includes(' ' + w + ' ')) return { value: NUMW[w], conf: 0.75 }; }
        for (const [re, v] of SENT) { if (re.test(nt)) return { value: v, conf: 0.55 }; }
        return null;
      }
      case 'contact': {
        const d = raw.replace(/[٠-٩]/g, (x) => String(x.charCodeAt(0) - 0x660)).replace(/[\s-]/g, '');
        const ph = d.match(/(\+?964|0)?7\d{9}/);
        if (ph) return { value: ph[0], conf: 0.8 };
        const em = raw.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
        if (em) return { value: em[0], conf: 0.8 };
        return null;
      }
    }
    return null;
  }

  // نص مباشر من المتصفح (اختياري: يحتاج نت بأغلب الأجهزة)
  function LiveCaptions(lang, onText) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const r = new SR(); r.lang = lang || 'ar-IQ'; r.continuous = true; r.interimResults = false;
    let on = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript); };
    r.onend = () => { if (on) { try { r.start(); } catch (e) { } } };
    r.onerror = () => { };
    try { r.start(); } catch (e) { return null; }
    return { stop() { on = false; try { r.stop(); } catch (e) { } } };
  }

  window.YESAgent = { Recorder, ASR, decode16k, fill, norm, LiveCaptions, MODELS, pickMime };
})();
