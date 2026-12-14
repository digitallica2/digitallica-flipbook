/* Flipbook Stüdyo — Digitallica Flipbook eklentisinin kendi tam ekran uygulaması */
(function () {
  'use strict';
  var C = window.DFB || {};

  /* ================= yardımcılar ================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var uid = function () { return Math.random().toString(36).slice(2, 10); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  /* ===== Arka planda çalışma =====
     Pencere küçültülünce ya da sekme gizlenince tarayıcı requestAnimationFrame'i durdurur. pdf.js
     sayfa çizimini buna bağladığı için yükleme/yayınlama dururdu. Uzun bir iş sürerken gizli sekmede
     rAF çağrıları MessageChannel ile hemen çalıştırılır (zamanlayıcı kısıtlamasına takılmaz); Web Lock
     sekmenin dondurulmasını engeller; sekme başlığında ilerleme yüzdesi görünür. */
  var BG = (function () {
    var jobs = 0, release = null, base = null, done = false;
    var nat = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;
    var natC = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : null;
    var mc = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null, q = [], pend = new Map(), seq = 0;
    function soon(f) { q.push(f); if (q.length === 1) mc.port2.postMessage(0); }
    function fire(id, t) { var e = pend.get(id); if (!e) return; pend.delete(id); if (e.n != null && natC) natC(e.n); e.cb(t || performance.now()); }
    if (nat && mc) {
      mc.port1.onmessage = function () { var l = q; q = []; for (var i = 0; i < l.length; i++) { try { l[i](); } catch (e) { setTimeout(function () { throw e; }); } } };
      window.requestAnimationFrame = function (cb) {
        var id = ++seq, e = { cb: cb, n: null }; pend.set(id, e);
        if (jobs > 0 && document.hidden) soon(function () { fire(id); });
        else e.n = nat(function (t) { fire(id, t); });
        return id;
      };
      window.cancelAnimationFrame = function (id) { var e = pend.get(id); if (!e) { if (natC) natC(id); return; } pend.delete(id); if (e.n != null && natC) natC(e.n); };
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && jobs > 0 && mc) pend.forEach(function (e, id) { soon(function () { fire(id); }); });
      if (!document.hidden && done) { done = false; if (base != null) document.title = base; base = null; }
    });
    return {
      start: function () {
        if (jobs++ > 0) return;
        if (done) { done = false; if (base != null) document.title = base; base = null; }
        try { if (navigator.locks && navigator.locks.request) navigator.locks.request('dfb-arka-plan-isi', function () { return new Promise(function (r) { release = r; }); }).catch(function () { }); } catch (e) { }
      },
      progress: function (p) { if (!jobs) return; if (base == null) base = document.title; document.title = Math.max(0, Math.min(100, Math.round(p * 100))) + '% · ' + base; },
      end: function (msg) {
        if (jobs > 0) jobs--; if (jobs) return;
        if (release) { release(); release = null; }
        if (base == null) return;
        if (msg && document.hidden) { document.title = msg + ' · ' + base; done = true; }
        else { document.title = base; base = null; }
      }
    };
  })();
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h(tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, k) {
    if (k == null || k === false) return;
    if (Array.isArray(k)) { k.forEach(function (x) { add(e, x); }); return; }
    e.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
  }
  function fmtSize(b) { b = b || 0; return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function fmtNum(n) { return (n || 0).toLocaleString('tr-TR'); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(ts) { if (!ts) return '—'; var d = new Date(ts * 1000); return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function fmtDT(ts) { if (!ts) return '—'; var d = new Date(ts * 1000); return fmtDate(ts) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtTime(d) { d = d || new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function slugify(s) {
    return String(s || '').toLocaleLowerCase('tr').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
  }
  function safeFileName(n) {
    var m = String(n || 'dosya').match(/^(.*?)(\.[A-Za-z0-9]{1,6})?$/);
    var base = slugify(m[1]).slice(0, 60) || 'dosya';
    return base + (m[2] ? m[2].toLowerCase() : '');
  }
  function initials(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toLocaleUpperCase('tr'); }

  var I = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5V19"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 14l3-3 3 3M12 11v7"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9l-5 3 5 3M16 9l5 3-5 3M14 5l-4 14"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    grip: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
    pages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3.5" y="5" width="7.5" height="14" rx="1.2"/><rect x="13" y="5" width="7.5" height="14" rx="1.2"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3.5 6.5a1.5 1.5 0 011.5-1.5h4.2l2 2.2H19a1.5 1.5 0 011.5 1.5v9.3A1.5 1.5 0 0119 19.5H5a1.5 1.5 0 01-1.5-1.5z"/></svg>',
    folderplus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6.5a1.5 1.5 0 011.5-1.5h4.2l2 2.2H19a1.5 1.5 0 011.5 1.5v9.3A1.5 1.5 0 0119 19.5H5a1.5 1.5 0 01-1.5-1.5z"/><path d="M12 10.5v5M9.5 13h5"/></svg>',
    stack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4 7.5l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4M4 16.5l8 4 8-4"/></svg>',
    clone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg>',
    zip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="#13795B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    addc: '<svg viewBox="0 0 24 24" fill="none" stroke="#2457E6" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    editc: '<svg viewBox="0 0 24 24" fill="none" stroke="#6D3FD6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    delc: '<svg viewBox="0 0 24 24" fill="none" stroke="#B42318" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="#A15C00" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    // araçlar ve türler
    select: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3l14 8-6 2-2 6z"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="M17 10l4-2v8l-4-2z"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    page: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5V19"/></svg>',
    url: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    zoomi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>'
  };

  /* ================= REST ================= */
  function api(method, path, body, isForm) {
    var opt = { method: method, credentials: 'same-origin', headers: { 'X-WP-Nonce': C.nonce } };
    if (body && isForm) opt.body = body;
    else if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(C.rest + path, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) { }
        if (!r.ok) {
          var msg = (j && j.message) || ('Sunucu hatası (' + r.status + ')');
          if (r.status === 401 || (j && j.code === 'rest_cookie_invalid_nonce')) msg = 'Oturumunuzun süresi dolmuş. Sayfayı yenileyip tekrar giriş yapın.';
          var err = new Error(msg); err.status = r.status; err.data = j && j.data; throw err;
        }
        return j;
      });
    });
  }
  function fetchPdf(id, draft) {
    return fetch(C.rest + 'books/' + id + '/source' + (draft ? '?draft=1' : ''), { credentials: 'same-origin', headers: { 'X-WP-Nonce': C.nonce } })
      .then(function (r) { if (!r.ok) throw new Error('Kaynak PDF indirilemedi (' + r.status + ')'); return r.arrayBuffer(); });
  }
  async function uploadFile(id, path, blob, onBytes) {
    var max = C.maxUpload || 2097152;
    var chunk = Math.max(262144, Math.min(4194304, Math.floor(max * 0.8)));
    var total = blob.size, off = 0, tries = 0, res = null;
    if (!total) throw new Error('Boş dosya yüklenemez.');
    while (off < total) {
      var part = blob.slice(off, Math.min(total, off + chunk));
      var fd = new FormData();
      fd.append('file', part, path.split('/').pop());
      fd.append('path', path); fd.append('offset', String(off)); fd.append('total', String(total));
      try {
        res = await api('POST', 'books/' + id + '/file', fd, true);
        if (onBytes) onBytes(res.received - off, res.received, total);
        off = res.received; tries = 0;
      } catch (e) {
        if (e.status === 409 && e.data && typeof e.data.expected === 'number') { off = e.data.expected; continue; }
        if (e.status && e.status < 500 && e.status !== 408 && e.status !== 429) throw e;
        if (++tries > 4) throw e;
        await sleep(800 * tries);
      }
    }
    return res;
  }

  /* ================= arayüz yardımcıları ================= */
  var toasts = h('div', { class: 'toasts' }); document.body.appendChild(toasts);
  function toast(msg, kind) { var t = h('div', { class: 'toast ' + (kind || '') }, msg); toasts.appendChild(t); setTimeout(function () { t.remove(); }, kind === 'err' ? 6000 : 2800); }
  function modal(title, body, foot, opts) {
    opts = opts || {};
    var bg = h('div', { class: 'mbg' });
    var m = h('div', { class: 'modal ' + (opts.cls || ''), role: 'dialog', 'aria-label': title });
    var close = function () { if (opts.onClose && opts.onClose() === false) return; bg.remove(); document.removeEventListener('keydown', onKey, true); };
    function onKey(e) { if (e.key === 'Escape' && !opts.locked) { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onKey, true);
    var head = h('div', { class: 'mh' }, h('div', { style: { minWidth: 0 } }, h('h2', null, title), opts.sub ? h('div', { class: 'sub' }, opts.sub) : null),
      opts.locked ? null : h('button', { class: 'icon-btn', 'aria-label': 'Kapat', html: I.x, onclick: close }));
    m.appendChild(head);
    if (opts.tabs) m.appendChild(opts.tabs);
    m.appendChild(body);
    if (foot) m.appendChild(foot);
    bg.appendChild(m);
    bg.addEventListener('mousedown', function (e) { if (e.target === bg && !opts.locked) close(); });
    document.body.appendChild(bg);
    var api2 = { bg: bg, m: m, close: close, setLocked: function (v) { opts.locked = v; } };
    return api2;
  }
  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var md = modal(title, h('div', { class: 'mb' }, h('p', { style: { margin: 0 } }, text)), h('div', { class: 'mf' }, h('span', { class: 'sp' }),
        h('button', { class: 'btn', onclick: function () { md.close(); res(false); } }, 'Vazgeç'),
        h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: function () { md.close(); res(true); } }, okLabel || 'Tamam')));
    });
  }
  function promptBox(title, label, value, okLabel) {
    return new Promise(function (res) {
      var inp = h('input', { class: 'in', value: value || '', maxlength: 80 });
      var done = false, finish = function (v) { if (done) return; done = true; md.close(); res(v); };
      var ok = h('button', { class: 'btn primary', onclick: function () { if (inp.value.trim()) finish(inp.value.trim()); else inp.focus(); } }, okLabel || 'Kaydet');
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok.click(); });
      var md = modal(title, h('div', { class: 'mb' }, h('label', { class: 'lbl' }, label), inp), h('div', { class: 'mf' }, h('span', { class: 'sp' }),
        h('button', { class: 'btn', onclick: function () { finish(null); } }, 'Vazgeç'), ok), { onClose: function () { if (!done) { done = true; res(null); } } });
      setTimeout(function () { inp.focus(); inp.select(); }, 30);
    });
  }
  function popMenu(anchor, items) {
    $$('.menu').forEach(function (m) { m.remove(); });
    var m = h('div', { class: 'menu', role: 'menu' });
    items.forEach(function (it) {
      if (it === '-') { m.appendChild(h('hr')); return; }
      var b = it.href ? h('a', { href: it.href, target: it.target || null, rel: it.target ? 'noopener' : null, class: it.danger ? 'dz' : '', role: 'menuitem', html: (it.icon ? I[it.icon] : '') + '<span>' + esc(it.label) + '</span>' })
        : h('button', { type: 'button', class: it.danger ? 'dz' : '', role: 'menuitem', html: (it.icon ? I[it.icon] : '') + '<span>' + esc(it.label) + '</span>' });
      $$('svg', b).forEach(function (s) { s.setAttribute('width', 16); s.setAttribute('height', 16); });
      b.addEventListener('click', function () { m.remove(); if (it.onClick) it.onClick(); });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    var top = r.bottom + 4, left = Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth);
    if (top + m.offsetHeight > window.innerHeight - 8) top = r.top - m.offsetHeight - 4;
    m.style.top = top + 'px'; m.style.left = Math.max(8, left) + 'px';
    setTimeout(function () { document.addEventListener('mousedown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } }); }, 0);
  }
  function copyText(text, btn) {
    var done = function () { if (btn) { var t = btn.innerHTML; btn.textContent = 'Kopyalandı ✓'; setTimeout(function () { btn.innerHTML = t; }, 1500); } else toast('Kopyalandı'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var ta = h('textarea', { value: text }); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { } ta.remove(); }
  }
  function saveBlob(name, blob) {
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
  }
  function switchEl(on, label, onchange) {
    var b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label });
    b.addEventListener('click', function () { var v = b.getAttribute('aria-checked') !== 'true'; onchange(v, b); });
    return b;
  }
  function setSwitch(b, on) { b.setAttribute('aria-checked', on ? 'true' : 'false'); }
  function topBar(active) {
    return h('header', { class: 'top' },
      h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-mark', html: I.logo }), 'Flipbook Stüdyo'),
      h('nav', { class: 'nav', 'aria-label': 'Ana menü' }, h('a', { href: '#/', class: active === 'home' ? 'on' : '' }, 'Flipbooklar')),
      h('span', { class: 'sp' }),
      h('a', { href: C.adminUrl, class: 'muted', style: { fontSize: '13px', textDecoration: 'none' } }, 'WordPress paneline dön'),
      h('span', { class: 'user' }, h('span', { class: 'avatar' }, initials(C.user && C.user.name)), (C.user && C.user.name) || ''),
      h('a', { href: C.logoutUrl, class: 'muted', style: { fontSize: '13px' } }, 'Çıkış'));
  }

  /* ================= PDF ================= */
  var pdfjsLib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
  if (pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = C.worker;
  function openPdf(bytes) { return pdfjsLib.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false }).promise; }
  function resolveDest(pdf, dest) {
    return Promise.resolve(typeof dest === 'string' ? pdf.getDestination(dest) : dest).then(function (d) {
      if (!Array.isArray(d) || !d.length) return null;
      if (typeof d[0] === 'number') return d[0];
      return pdf.getPageIndex(d[0]);
    }).catch(function () { return null; });
  }
  async function readOutline(pdf) {
    var out = [], ol = null;
    try { ol = await pdf.getOutline(); } catch (e) { }
    async function walk(items, lvl) {
      for (var k = 0; k < (items || []).length; k++) {
        var it = items[k], idx = await resolveDest(pdf, it.dest);
        if (idx != null && it.title) out.push({ title: it.title.trim(), page: idx + 1, level: Math.min(2, lvl) });
        if (it.items && it.items.length) await walk(it.items, lvl + 1);
      }
    }
    await walk(ol, 0);
    return out;
  }
  async function readPdfLinks(pdf) {
    var res = [];
    for (var i = 0; i < pdf.numPages; i++) {
      try {
        var page = await pdf.getPage(i + 1), vp = page.getViewport({ scale: 1 });
        var anns = await page.getAnnotations({ intent: 'display' });
        for (var k = 0; k < anns.length; k++) {
          var a = anns[k]; if (a.subtype !== 'Link' || !a.rect) continue;
          var r = vp.convertToViewportRectangle(a.rect);
          var L = { id: uid(), page: i, kind: 'link', x: clamp(Math.min(r[0], r[2]) / vp.width, 0, 1), y: clamp(Math.min(r[1], r[3]) / vp.height, 0, 1), w: clamp(Math.abs(r[2] - r[0]) / vp.width, 0, 1), h: clamp(Math.abs(r[3] - r[1]) / vp.height, 0, 1), imported: true };
          if (L.w < 0.003 || L.h < 0.003) continue;
          if (a.url) {
            if (/^mailto:/i.test(a.url)) { L.type = 'email'; L.email = a.url.replace(/^mailto:/i, '').split('?')[0]; }
            else if (/^tel:/i.test(a.url)) { L.type = 'phone'; L.phone = a.url.replace(/^tel:/i, ''); }
            else if (/^https?:/i.test(a.url)) { L.type = 'url'; L.url = a.url; }
            else continue;
          } else if (a.dest != null) {
            var idx = await resolveDest(pdf, a.dest); if (idx == null) continue;
            L.type = 'page'; L.target = idx + 1;
          } else continue;
          res.push(L);
        }
      } catch (e) { }
    }
    return res;
  }
  /** Doküman içi arama için sayfa metinlerini konumlarıyla çıkarır.
      Sayfa başına öğe: [metin, x, y, w, h, boşluksuzBirleşir] (0–1 oranlı). Metin yoksa null döner. */
  async function extractSearch(pdf, onProg) {
    var out = [], chars = 0, r4 = function (v) { return Math.round(clamp(v, 0, 1) * 10000) / 10000; };
    for (var i = 0; i < pdf.numPages; i++) {
      var items = [];
      try {
        var page = await pdf.getPage(i + 1), vp = page.getViewport({ scale: 1 });
        var tc = await page.getTextContent();
        var prev = null, len = 0;
        tc.items.forEach(function (it) {
          var s = String(it.str || '').replace(/\s+/g, ' ');
          if (!s.trim() || len > 30000) return;
          var tx = pdfjsLib.Util.transform(vp.transform, it.transform);
          var fh = Math.hypot(tx[2], tx[3]) || Math.abs(it.height) || 10;
          var w = Math.abs(it.width || 0) * vp.scale; if (!w) w = s.length * fh * 0.5;
          var x = tx[4], y = tx[5] - fh * 0.86, hh = fh * 1.08;
          // Aynı satırda bitişik parçalar boşluksuz birleşir (kelime ortasından bölünmüş metinler için).
          var join = 0;
          if (prev && !/\s$/.test(prev.s) && !/^\s/.test(s) && Math.abs(prev.y - y) < fh * 0.4 && x - (prev.x + prev.w) < fh * 0.12 && x - (prev.x + prev.w) > -fh * 0.5) join = 1;
          items.push([s, r4(x / vp.width), r4(y / vp.height), r4(w / vp.width), r4(hh / vp.height), join]);
          prev = { s: s, x: x, y: y, w: w }; len += s.length;
        });
        page.cleanup();
      } catch (e) { }
      chars += items.reduce(function (a, it) { return a + it[0].trim().length; }, 0);
      out.push(items);
      if (onProg) onProg((i + 1) / pdf.numPages);
    }
    return chars > 0 ? out : null;
  }
  async function pdfSizes(pdf) {
    var out = [];
    for (var i = 1; i <= pdf.numPages; i++) { var p = await pdf.getPage(i); var v = p.getViewport({ scale: 1 }); out.push({ w: Math.round(v.width), h: Math.round(v.height) }); }
    return out;
  }
  async function renderCanvas(pdf, i, width) {
    var page = await pdf.getPage(i + 1);
    var vp1 = page.getViewport({ scale: 1 });
    var vp = page.getViewport({ scale: width / vp1.width });
    var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    var ctx = c.getContext('2d', { alpha: false }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;
    return { canvas: c, w: vp1.width, h: vp1.height };
  }
  function toBlob(c, type, q) { return new Promise(function (r) { c.toBlob(r, type, q); }); }
  function scaled(c, w) { var t = document.createElement('canvas'); t.width = w; t.height = Math.round(c.height * w / c.width); var x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height); return t; }
  var QUALITY = { standard: 1400, high: 2000, max: 2800 };
  var webpOk = null;
  async function renderPageBlobs(pdf, i, quality) {
    var r = await renderCanvas(pdf, i, QUALITY[quality] || 2000);
    var blob = null, ext = 'jpg';
    if (webpOk !== false) { blob = await toBlob(r.canvas, 'image/webp', 0.86); if (blob && blob.type === 'image/webp') { ext = 'webp'; webpOk = true; } else { blob = null; webpOk = false; } }
    if (!blob) blob = await toBlob(r.canvas, 'image/jpeg', 0.88);
    var thumb = await toBlob(scaled(r.canvas, 240), 'image/jpeg', 0.8);
    var cover = i === 0 ? await toBlob(scaled(r.canvas, Math.min(1200, r.canvas.width)), 'image/jpeg', 0.85) : null;
    r.canvas.width = r.canvas.height = 0;
    return { blob: blob, ext: ext, thumb: thumb, cover: cover, w: Math.round(r.w), h: Math.round(r.h) };
  }
  /** Tüm sayfaları işleyip sunucuya (prefix klasörüne) yükler. */
  async function renderAndUpload(pdf, bookId, prefix, quality, onProg) {
    var total = pdf.numPages, pages = new Array(total), inflight = [], done = 0;
    var pad = function (i) { return String(i + 1).padStart(3, '0'); };
    for (var i = 0; i < total; i++) {
      var r = await renderPageBlobs(pdf, i, quality);
      pages[i] = { ext: r.ext, w: r.w, h: r.h };
      var jobs = [uploadFile(bookId, prefix + 'pages/' + pad(i) + '.' + r.ext, r.blob), uploadFile(bookId, prefix + 'thumbs/' + pad(i) + '.jpg', r.thumb)];
      if (r.cover) jobs.push(uploadFile(bookId, 'cover.jpg', r.cover));
      var job = Promise.all(jobs).then(function () { done++; if (onProg) onProg(done / total, done, total); });
      inflight.push(job);
      (function (j) { j.then(function () { inflight.splice(inflight.indexOf(j), 1); }, function () { }); })(job);
      if (inflight.length >= 3) await Promise.race(inflight);
    }
    await Promise.all(inflight);
    return pages;
  }

  /* ================= paketleme (HTML5 / SCORM) ================= */
  function xmlEsc(s) { return String(s).replace(/[<>&'"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]; }); }
  function manifest(version, title, files) {
    var id = 'DFB_' + slugify(title).replace(/-/g, '_').toUpperCase().slice(0, 40) + '_' + Date.now().toString(36).toUpperCase();
    var fl = files.map(function (f) { return '      <file href="' + xmlEsc(f) + '"/>'; }).join('\n');
    var t = xmlEsc(title);
    if (version === '1.2') {
      return '<?xml version="1.0" encoding="UTF-8"?>\n<manifest identifier="' + id + '" version="1.0"\n  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"\n  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"\n  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">\n  <metadata>\n    <schema>ADL SCORM</schema>\n    <schemaversion>1.2</schemaversion>\n  </metadata>\n  <organizations default="ORG1">\n    <organization identifier="ORG1">\n      <title>' + t + '</title>\n      <item identifier="ITEM1" identifierref="RES1" isvisible="true">\n        <title>' + t + '</title>\n      </item>\n    </organization>\n  </organizations>\n  <resources>\n    <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html">\n' + fl + '\n    </resource>\n  </resources>\n</manifest>\n';
    }
    return '<?xml version="1.0" encoding="UTF-8"?>\n<manifest identifier="' + id + '" version="1"\n  xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"\n  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3"\n  xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"\n  xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3"\n  xmlns:imsss="http://www.imsglobal.org/xsd/imsss"\n  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n  xsi:schemaLocation="http://www.imsglobal.org/xsd/imscp_v1p1 imscp_v1p1.xsd http://www.adlnet.org/xsd/adlcp_v1p3 adlcp_v1p3.xsd http://www.adlnet.org/xsd/adlseq_v1p3 adlseq_v1p3.xsd http://www.adlnet.org/xsd/adlnav_v1p3 adlnav_v1p3.xsd http://www.imsglobal.org/xsd/imsss imsss_v1p0.xsd">\n  <metadata>\n    <schema>ADL SCORM</schema>\n    <schemaversion>2004 4th Edition</schemaversion>\n  </metadata>\n  <organizations default="ORG1">\n    <organization identifier="ORG1">\n      <title>' + t + '</title>\n      <item identifier="ITEM1" identifierref="RES1">\n        <title>' + t + '</title>\n      </item>\n    </organization>\n  </organizations>\n  <resources>\n    <resource identifier="RES1" type="webcontent" adlcp:scormType="sco" href="index.html">\n' + fl + '\n    </resource>\n  </resources>\n</manifest>\n';
  }
  function standaloneIndex(title) {
    return '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>' + esc(title) + '</title>\n<link rel="stylesheet" href="assets/player.css">\n<style>html,body{margin:0;height:100%;background:#111}#flipbook{height:100%}</style>\n</head>\n<body>\n<div id="flipbook"></div>\n<script src="assets/page-flip.js"><\/script>\n<script src="assets/player.js"><\/script>\n<script src="data.js"><\/script>\n<script>FlipbookPlayer.mount(document.getElementById(\'flipbook\'), window.FLIPBOOK_DATA, { hash: !window.FLIPBOOK_DATA.scorm });<\/script>\n</body>\n</html>\n';
  }
  function fetchOk(url, type) {
    return fetch(url, { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('İndirilemedi: ' + url.split('/').slice(-2).join('/') + ' (' + r.status + ')');
      return type === 'text' ? r.text() : r.blob();
    });
  }
  async function buildZip(book, opts, onProg) {
    var data = await api('GET', 'books/' + book.id + '/data');
    var searchIdx = data._search || null; delete data._search;
    if (opts.scorm) { data.scorm = { version: opts.scorm }; if (opts.completion) data.settings.completion = opts.completion; }
    else data.scorm = null;
    var list = [];
    data.pages.forEach(function (p) {
      list.push(p.src); if (p.thumb) list.push(p.thumb);
      (p.links || []).forEach(function (l) { if (l.file) list.push(l.file); });
      (p.media || []).forEach(function (m) { if (m.file) list.push(m.file); });
    });
    list = list.filter(function (v, i, a) { return a.indexOf(v) === i; });
    var zip = new JSZip(), names = [];
    function addF(path, content, store) { zip.file(path, content, { compression: store ? 'STORE' : 'DEFLATE' }); names.push(path); }
    addF('index.html', standaloneIndex(data.title));
    data.search = searchIdx ? 1 : 0;
    addF('data.js', 'window.FLIPBOOK_DATA = ' + JSON.stringify(data) + ';\n');
    if (searchIdx) addF('search.js', 'window.FLIPBOOK_SEARCH = ' + JSON.stringify(searchIdx) + ';\n');
    var assets = ['player.js', 'player.css', 'page-flip.js'];
    for (var a = 0; a < assets.length; a++) addF('assets/' + assets[a], await fetchOk(C.playerBase + assets[a] + '?v=' + C.version, 'text'));
    var i = 0;
    while (i < list.length) {
      var batch = list.slice(i, i + 6); i += batch.length;
      var blobs = await Promise.all(batch.map(function (p) { return fetchOk(book.files_url + p, 'blob'); }));
      batch.forEach(function (p, k) { addF(p, blobs[k], /\.(jpg|jpeg|webp|png|gif|mp4|webm|mov|m4v|mp3|m4a|zip|docx|xlsx|pptx)$/i.test(p)); });
      if (onProg) onProg(i / list.length * 0.85);
    }
    if (opts.scorm) zip.file('imsmanifest.xml', manifest(opts.scorm, data.title, names));
    else addF('README.txt', data.title + '\n\nÇevrimdışı açmak için index.html dosyasını çift tıklayın.\nWeb sunucusunda yayınlamak için klasörün tamamını yükleyin.\nBelirli sayfadan açmak için: index.html#sayfa-5\n');
    var blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, function (m) { if (onProg) onProg(0.85 + m.percent / 100 * 0.15); });
    return blob;
  }
  function zipDialog(book, kind, onDone) {
    var isScorm = kind === 'scorm';
    var comp = (book.settings && book.settings.completion) || { mode: 'last', percent: 80 };
    var sv = h('select', { class: 'in' }, h('option', { value: '1.2' }, 'SCORM 1.2 (Oriento ve çoğu LMS)'), h('option', { value: '2004' }, 'SCORM 2004 (4. sürüm)'));
    var cm = h('select', { class: 'in' }, h('option', { value: 'last' }, 'Son sayfaya ulaşınca'), h('option', { value: 'percent' }, 'Sayfaların belirli yüzdesi görülünce'), h('option', { value: 'open' }, 'Açılır açılmaz'));
    cm.value = comp.mode || 'last';
    var pc = h('input', { class: 'in', type: 'number', min: 1, max: 100, value: comp.percent || 80 });
    var pcRow = h('div', { class: 'field', style: { display: cm.value === 'percent' ? '' : 'none' } }, h('label', { class: 'lbl' }, 'Gereken yüzde'), pc);
    cm.onchange = function () { pcRow.style.display = cm.value === 'percent' ? '' : 'none'; };
    var bar = h('i'), lab = h('div', { class: 'note' }), prog = h('div', { style: { display: 'none' } }, h('div', { class: 'prog' }, bar), lab);
    var body = h('div', { class: 'mb' },
      isScorm ? [h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'SCORM sürümü'), sv), h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Tamamlanma kuralı'), cm), pcRow,
        h('p', { class: 'note', style: { margin: 0 } }, 'Öğrencinin kaldığı sayfa ve gördüğü sayfalar LMS\'e kaydedilir; tekrar açtığında kaldığı yerden devam eder.')]
        : h('p', { style: { margin: 0 } }, 'Flipbook\'un yayındaki sürümü tek ZIP olarak iner. İçindeki index.html çift tıklanınca çevrimdışı açılır; başka bir sunucuya da yüklenebilir.'),
      prog);
    var go = h('button', { class: 'btn primary', html: I.zip + '<span>ZIP oluştur ve indir</span>' });
    var md = modal(isScorm ? 'SCORM paketi indir' : 'HTML5 paketi indir', body, h('div', { class: 'mf' }, h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Vazgeç'), go), { sub: book.title });
    go.onclick = async function () {
      var opts = {};
      if (isScorm) opts = { scorm: sv.value, completion: { mode: cm.value, percent: clamp(parseInt(pc.value, 10) || 80, 1, 100) } };
      go.disabled = true; prog.style.display = ''; lab.textContent = 'Dosyalar toplanıyor…';
      BG.start();
      try {
        var blob = await buildZip(book, opts, function (p) { bar.style.width = Math.round(p * 100) + '%'; BG.progress(p); });
        BG.end('✓ İndirme hazır');
        var name = book.slug + (isScorm ? '-scorm' + opts.scorm.replace('.', '') : '-html5') + '.zip';
        saveBlob(name, blob);
        lab.textContent = 'Hazır: ' + name + ' · ' + fmtSize(blob.size);
        if (isScorm) { try { var info = await api('POST', 'books/' + book.id + '/scorm'); if (onDone) onDone(info); } catch (e) { } }
        setTimeout(md.close, 1200);
      } catch (e) { BG.end('⚠ Hata'); lab.textContent = 'Hata: ' + e.message; go.disabled = false; }
    };
  }

  /* ================= paylaş / embed ================= */
  function shareDialog(book, onChange) {
    var st = { tab: 'iframe', width: '100%', height: 640, start: 1, fs: true };
    var code = h('textarea', { class: 'in mono', rows: 4, readonly: true, 'aria-label': 'Embed kodu' });
    function embedUrl() {
      var q = ['embed=1']; if (st.start > 1) q.push('sayfa=' + st.start); if (!st.fs) q.push('tamekran=0');
      return book.url + '?' + q.join('&');
    }
    function render() {
      if (st.tab === 'iframe') code.value = '<iframe src="' + embedUrl() + '" width="' + st.width + '" height="' + st.height + '" style="border:0;max-width:100%" allow="fullscreen; autoplay" allowfullscreen loading="lazy" title="' + book.title.replace(/"/g, '&quot;') + '"></iframe>';
      else code.value = '[flipbook slug="' + book.slug + '" height="' + st.height + '"' + (st.start > 1 ? ' sayfa="' + st.start + '"' : '') + ']';
      tabs.forEach(function (b) { b.classList.toggle('on', b.dataset.k === st.tab); });
      wRow.style.display = st.tab === 'iframe' ? '' : 'none'; fsRow.style.display = st.tab === 'iframe' ? '' : 'none';
    }
    var tabs = [h('button', { type: 'button', 'data-k': 'iframe' }, 'Web sitesi (iframe)'), h('button', { type: 'button', 'data-k': 'sc' }, 'WordPress kısa kodu')];
    tabs.forEach(function (b) { b.onclick = function () { st.tab = b.dataset.k; render(); }; });
    var wSel = h('select', { class: 'in' }, h('option', { value: '100%' }, '%100 (sayfaya uyar)'), h('option', { value: '800' }, 'Sabit: 800 px'), h('option', { value: '1000' }, 'Sabit: 1000 px'));
    wSel.onchange = function () { st.width = wSel.value; render(); };
    var hIn = h('input', { class: 'in', type: 'number', min: 300, max: 2000, value: st.height }); hIn.oninput = function () { st.height = clamp(parseInt(hIn.value, 10) || 640, 200, 3000); render(); };
    var sIn = h('input', { class: 'in', type: 'number', min: 1, max: book.pages || 999, value: 1 }); sIn.oninput = function () { st.start = clamp(parseInt(sIn.value, 10) || 1, 1, book.pages || 999); render(); };
    var fsCb = h('input', { type: 'checkbox', checked: true }); fsCb.onchange = function () { st.fs = fsCb.checked; render(); };
    var wRow = h('label', { class: 'lbl' }, 'Genişlik', wSel);
    var fsRow = h('label', { class: 'cbx' }, fsCb, 'Tam ekran düğmesi görünsün');
    var activeBox = h('div', { class: 'callout ' + (book.active ? 'ok' : 'warn'), style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } });
    function drawActive() {
      activeBox.className = 'callout ' + (book.active ? 'ok' : 'warn');
      activeBox.innerHTML = '';
      activeBox.appendChild(switchEl(book.active, 'Flipbook aktif', async function (v, b) {
        b.disabled = true;
        try { var info = await api('POST', 'books/' + book.id + '/active', { active: v }); Object.assign(book, info); drawActive(); if (onChange) onChange(info); toast(v ? 'Flipbook aktif: link açık' : 'Flipbook pasif: link kapalı', 'ok'); }
        catch (e) { toast(e.message, 'err'); b.disabled = false; }
      }));
      activeBox.appendChild(h('div', null, h('b', { style: { display: 'block' } }, book.active ? 'Aktif — link ve gömülü kopyalar açık' : 'Pasif — link kapalı'),
        h('span', { style: { fontSize: '12.5px' } }, book.active ? 'Pasif yaparsanız linki ya da gömülü kopyayı açanlar "Bu flipbook şu an yayında değil" mesajı görür. Dosyalar silinmez.' : 'Linki ve gömülü kopyaları açanlar "Bu flipbook şu an yayında değil" mesajı görüyor. Aktif yapınca hemen geri gelir.')));
    }
    drawActive();
    var linkIn = h('input', { class: 'in mono', readonly: true, value: book.url, onfocus: function () { this.select(); } });
    var copyLink = h('button', { class: 'btn primary', html: I.copy + '<span>Linki kopyala</span>' }); copyLink.onclick = function () { copyText(book.url, copyLink); };
    var copyCode = h('button', { class: 'btn sm', html: I.copy + '<span>Kodu kopyala</span>' }); copyCode.onclick = function () { copyText(code.value, copyCode); };
    var body = h('div', { class: 'mb' }, activeBox,
      book.status !== 'published' ? h('div', { class: 'callout warn' }, 'Bu flipbook henüz yayınlanmadı.') : null,
      h('div', null, h('label', { class: 'lbl', style: { fontWeight: 600, color: 'var(--text)', fontSize: '14px' } }, 'Herkese açık link'),
        h('div', { class: 'row' }, h('div', { class: 'grow', style: { flex: '1 1 360px' } }, linkIn), copyLink, h('a', { class: 'btn', href: book.url, target: '_blank', rel: 'noopener', html: I.ext + '<span>Yeni sekmede aç</span>' }))),
      h('div', null,
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '10px' } }, h('b', null, 'Embed kodu'), h('div', { class: 'seg', role: 'tablist' }, tabs)),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '10px', marginBottom: '8px' } }, wRow, h('label', { class: 'lbl' }, 'Yükseklik (px)', hIn), h('label', { class: 'lbl' }, 'Açılış sayfası', sIn)),
        fsRow, code,
        h('div', { class: 'row', style: { marginTop: '8px' } }, copyCode, h('span', { class: 'note' }, 'Flipbook\'u güncelleyip yayınlayınca gömülü kopyalar da kendiliğinden güncellenir.'))));
    var foot = h('div', { class: 'mf', style: { background: '#FBFBFC' } }, h('span', { class: 'note' }, 'Paket indir:'),
      h('button', { class: 'btn sm', onclick: function () { zipDialog(book, 'html'); } }, 'HTML5 ZIP'),
      h('button', { class: 'btn sm', onclick: function () { zipDialog(book, 'scorm', onChange); } }, 'SCORM 1.2 / 2004'),
      h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Kapat'));
    var md = modal('Paylaş', body, foot, { cls: 'w8', sub: book.title });
    render();
  }

  /* ================= yeni flipbook (yükleme) ================= */
  var BGS = [
    ['radial-gradient(circle at 50% 40%,#3b4a6b 0%,#141a26 100%)', 'Gece mavisi'],
    ['radial-gradient(circle,#C0D4FF 0%,#0362FC 100%)', 'Kurumsal mavi'],
    ['linear-gradient(180deg,#2b2f36,#121417)', 'Koyu gri'],
    ['linear-gradient(180deg,#eef1f5,#d5dbe3)', 'Açık gri'],
    ['#ffffff', 'Beyaz']
  ];
  function defaultSettings() {
    return { showCover: true, singlePage: false, sound: true, linkHover: false, noindex: true, bg: BGS[0][0], quality: 'high', completion: { mode: 'last', percent: 80 } };
  }
  function newBookDialog(onCreated) {
    var S = null, locked = false;
    var body = h('div', { class: 'mb' });
    var foot = h('div', { class: 'mf' });
    var md = modal('Yeni flipbook', body, foot, { cls: 'w8', onClose: function () { if (locked) { toast('Yükleme sürüyor, lütfen bekleyin.'); return false; } if (S && S.pdf) try { S.pdf.destroy(); } catch (e) { } } });
    function stepPick() {
      body.innerHTML = ''; foot.innerHTML = '';
      var input = h('input', { type: 'file', accept: 'application/pdf,.pdf', style: { display: 'none' } });
      var drop = h('div', { class: 'drop' }, h('div', { class: 'ic', html: I.pdf }), h('h3', null, 'PDF\'i buraya sürükleyin'),
        h('p', { class: 'muted', style: { margin: '0 0 16px' } }, 'Sayfalar sayfa çevirme efektli flipbook\'a dönüşür. PDF\'teki linkler ve içindekiler korunur.'),
        h('button', { class: 'btn primary', onclick: function () { input.click(); } }, 'PDF seç'), input);
      input.onchange = function () { if (input.files[0]) load(input.files[0]); };
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) load(f); });
      body.appendChild(drop);
      foot.appendChild(h('span', { class: 'note' }, 'İşlem tarayıcınızda yapılır, ardından sayfalar sunucuya yüklenir.'));
    }
    async function load(file) {
      body.innerHTML = '<p>PDF okunuyor: ' + esc(file.name) + '…</p>';
      try {
        var head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        if (!(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) throw new Error('Bu dosya bir PDF değil.');
        var bytes = await file.arrayBuffer();
        S = { file: file, bytes: bytes };
        S.pdf = await openPdf(bytes);
        var title = '';
        try { var md2 = await S.pdf.getMetadata(); title = (md2 && md2.info && md2.info.Title) || ''; } catch (e) { }
        if (!title || /^(untitled|microsoft|powerpoint|sunu|presentation)/i.test(title)) title = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
        S.title = title.trim();
        S.toc = await readOutline(S.pdf);
        S.items = await readPdfLinks(S.pdf);
        S.sizes = await pdfSizes(S.pdf);
        S.cover = (await renderCanvas(S.pdf, 0, 300)).canvas.toDataURL('image/jpeg', 0.85);
        stepConfig();
      } catch (e) { toast('PDF açılamadı: ' + e.message, 'err'); stepPick(); }
    }
    function stepConfig() {
      body.innerHTML = ''; foot.innerHTML = '';
      var t = h('input', { class: 'in', value: S.title }), s = h('input', { class: 'in mono', value: slugify(S.title) }), touched = false;
      t.oninput = function () { if (!touched) s.value = slugify(t.value); };
      s.oninput = function () { touched = true; }; s.onblur = function () { s.value = slugify(s.value) || slugify(t.value); };
      var priv = h('input', { type: 'checkbox', checked: true }), noidx = h('input', { type: 'checkbox', checked: true }), cov = h('input', { type: 'checkbox', checked: true }), snd = h('input', { type: 'checkbox', checked: true });
      var q = h('select', { class: 'in' }, h('option', { value: 'standard' }, 'Standart (en küçük)'), h('option', { value: 'high', selected: true }, 'Yüksek (önerilen)'), h('option', { value: 'max' }, 'Çok yüksek (yoğun metin)'));
      var bg = h('select', { class: 'in' }, BGS.map(function (b, i) { return h('option', { value: i }, b[1]); }));
      body.appendChild(h('div', { style: { display: 'flex', gap: '22px', flexWrap: 'wrap' } },
        h('div', { style: { flex: '0 0 180px' } }, h('img', { src: S.cover, alt: '', style: { width: '180px', display: 'block', borderRadius: '3px', boxShadow: '0 2px 8px rgba(0,0,0,.15)' } }),
          h('p', { class: 'note', style: { marginTop: '10px' } }, h('b', null, S.pdf.numPages + ' sayfa'), ' · ' + S.items.length + ' link · ' + S.toc.length + ' içindekiler başlığı', h('br'), S.file.name + ' · ' + fmtSize(S.file.size))),
        h('div', { style: { flex: '1 1 360px', minWidth: 0 } },
          h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Başlık'), t),
          h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Bağlantı adresi'), h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('span', { class: 'mono muted', style: { fontSize: '12px', whiteSpace: 'nowrap' } }, C.publicBase.replace(/^https?:\/\//, '')), s, h('span', { class: 'mono muted' }, '/'))),
          h('label', { class: 'chk' }, priv, h('span', null, h('b', null, 'Tahmin edilemeyen link'), h('small', null, 'Adresin sonuna rastgele bir ek konur; linki bilmeyen bulamaz.'))),
          h('label', { class: 'chk' }, noidx, h('span', null, h('b', null, 'Arama motorlarından gizle'))),
          h('label', { class: 'chk' }, cov, h('span', null, h('b', null, 'Kapak tek sayfa'))),
          h('label', { class: 'chk' }, snd, h('span', null, h('b', null, 'Sayfa çevirme sesi'))),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' } }, h('label', { class: 'lbl' }, 'Görüntü kalitesi', q), h('label', { class: 'lbl' }, 'Arka plan', bg)))));
      var go = h('button', { class: 'btn primary', html: I.up + '<span>Yayınla</span>' });
      foot.appendChild(h('button', { class: 'btn ghost', onclick: stepPick }, 'Başka PDF seç'));
      foot.appendChild(h('span', { class: 'sp' }));
      foot.appendChild(go);
      go.onclick = function () {
        if (!t.value.trim()) { t.focus(); return; }
        var settings = defaultSettings();
        Object.assign(settings, { showCover: cov.checked, sound: snd.checked, noindex: noidx.checked, quality: q.value, bg: BGS[+bg.value][0] });
        publish({ title: t.value.trim(), slug: slugify(s.value) || slugify(t.value), private_link: priv.checked, settings: settings });
      };
    }
    async function publish(cfg) {
      body.innerHTML = ''; foot.innerHTML = '';
      var bar = h('i'), step = h('p', { style: { margin: 0 } }, 'Hazırlanıyor…');
      body.appendChild(h('div', null, h('div', { class: 'prog', style: { height: '12px' } }, bar), step, h('p', { class: 'note' }, 'Bu pencereyi kapatmayın.')));
      locked = true; md.setLocked(true);
      var setP = function (p, msg) { bar.style.width = Math.round(p * 100) + '%'; BG.progress(p); if (msg) step.textContent = msg; };
      var guard = function (e) { e.preventDefault(); e.returnValue = ''; };
      window.addEventListener('beforeunload', guard);
      BG.start();
      try {
        var book = await api('POST', 'books', { title: cfg.title, slug: cfg.slug, private_link: cfg.private_link, folder: Home.folder !== 'all' && Home.folder !== 'none' ? Home.folder : '' });
        if (book.max_upload) C.maxUpload = book.max_upload;
        var pages = await renderAndUpload(S.pdf, book.id, 'v1/', cfg.settings.quality, function (p, d, t) { setP(p * 0.85, 'Sayfalar işleniyor ve yükleniyor: ' + d + ' / ' + t); });
        var sent = 0;
        await uploadFile(book.id, 'source.pdf', new Blob([S.bytes], { type: 'application/pdf' }), function (b) { sent += b; setP(0.85 + sent / S.bytes.byteLength * 0.1, 'Kaynak PDF kaydediliyor: ' + fmtSize(sent) + ' / ' + fmtSize(S.bytes.byteLength)); });
        setP(0.96, 'Arama dizini hazırlanıyor…');
        var search = null; try { search = await extractSearch(S.pdf); } catch (e) { }
        setP(0.97, 'Yayınlanıyor…');
        var project = { version: 2, title: cfg.title, pdf: { rev: 1, name: S.file.name, pages: S.pdf.numPages, sizes: S.sizes }, items: S.items, toc: S.toc, settings: cfg.settings };
        var payloadPages = pages.map(function (p, i) { return { ext: p.ext, w: p.w, h: p.h, links: itemsToPlayer(S.items.filter(function (it) { return it.page === i; })).links, media: [] }; });
        var info = await api('POST', 'books/' + book.id + '/publish', { title: cfg.title, prefix: 'v1/', pages: payloadPages, toc: S.toc, settings: cfg.settings, project: project, search: search || false });
        setP(1);
        window.removeEventListener('beforeunload', guard);
        BG.end('✓ Hazır');
        locked = false; md.setLocked(false);
        try { S.pdf.destroy(); } catch (e) { }
        S = null;
        stepDone(info);
        if (onCreated) onCreated(info);
      } catch (e) {
        window.removeEventListener('beforeunload', guard);
        BG.end('⚠ Hata');
        locked = false; md.setLocked(false);
        body.innerHTML = '';
        body.appendChild(h('div', { class: 'callout warn' }, h('b', null, 'Yayınlanamadı: '), e.message));
        body.appendChild(h('p', { class: 'note' }, 'Yarım kalan kayıt listede "Yarım kaldı" olarak görünür; oradan silebilirsiniz.'));
        foot.appendChild(h('span', { class: 'sp' }));
        foot.appendChild(h('button', { class: 'btn primary', onclick: stepConfig }, 'Tekrar dene'));
      }
    }
    function stepDone(info) {
      body.innerHTML = ''; foot.innerHTML = '';
      var linkIn = h('input', { class: 'in mono', readonly: true, value: info.url });
      var cp = h('button', { class: 'btn', html: I.copy + '<span>Kopyala</span>' }); cp.onclick = function () { copyText(info.url, cp); };
      body.appendChild(h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '14px' } }, h('img', { src: info.cover, alt: '', style: { width: '64px', borderRadius: '3px', boxShadow: '0 1px 4px rgba(0,0,0,.2)' } }),
        h('div', null, h('h3', { style: { margin: '0 0 4px', color: 'var(--ok)' } }, '✓ Yayında: ' + info.title), h('div', { class: 'note' }, info.pages + ' sayfa · ' + info.links + ' link · ' + fmtSize(info.size)))));
      body.appendChild(h('div', { class: 'row' }, h('div', { style: { flex: '1 1 360px' } }, linkIn), cp, h('a', { class: 'btn', href: info.url, target: '_blank', rel: 'noopener', html: I.ext + '<span>Görüntüle</span>' })));
      body.appendChild(h('p', { class: 'note', style: { margin: 0 } }, 'Şimdi editörde link, video, ses ve görsel ekleyebilirsiniz.'));
      foot.appendChild(h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Kapat'));
      foot.appendChild(h('span', { class: 'sp' }));
      foot.appendChild(h('button', { class: 'btn primary', html: I.edit + '<span>Editörde aç</span>', onclick: function () { md.close(); location.hash = '#/edit/' + info.id; } }));
    }
    stepPick();
  }

  /* ================= öğe → oynatıcı verisi ================= */
  var LINK_TYPES = [{ k: 'page', label: 'Sayfa' }, { k: 'url', label: 'Web' }, { k: 'file', label: 'Dosya' }, { k: 'email', label: 'E-posta' }, { k: 'phone', label: 'Telefon' }];
  var KIND_LABEL = { link: 'Link', video: 'Video', audio: 'Ses', image: 'Görsel' };
  function itemValid(it, numPages) {
    if (it.kind === 'link' || !it.kind) {
      switch (it.type) {
        case 'page': return it.target >= 1 && it.target <= (numPages || 9999);
        case 'url': return /^https?:\/\/[^\s.]+\.[^\s]+/i.test(it.url || '');
        case 'file': return !!it.file;
        case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(it.email || '');
        case 'phone': return String(it.phone || '').replace(/[^\d]/g, '').length >= 3;
      }
      return false;
    }
    if (it.kind === 'video') return (it.src === 'youtube' || it.src === 'vimeo') ? !!it.vid : (it.src === 'file' && !!it.file);
    return !!it.file;
  }
  function itemsToPlayer(items, resolve) {
    resolve = resolve || function (p) { return p; };
    var links = [], media = [];
    items.forEach(function (it) {
      if (!itemValid(it)) return;
      var o = { x: +it.x.toFixed(5), y: +it.y.toFixed(5), w: +it.w.toFixed(5), h: +it.h.toFixed(5) };
      if (it.title) o.title = it.title;
      if (it.kind === 'link' || !it.kind) {
        o.type = it.type;
        if (it.type === 'page') o.page = it.target;
        if (it.type === 'url') o.url = it.url;
        if (it.type === 'file') { o.file = resolve(it.file); o.fileName = it.fileName || it.file.split('/').pop(); }
        if (it.type === 'email') { o.email = it.email; if (it.subject) o.subject = it.subject; }
        if (it.type === 'phone') o.phone = it.phone;
        links.push(o);
      } else {
        o.type = it.kind;
        if (it.kind === 'video') { o.src = it.src; if (it.vid) o.vid = it.vid; if (it.file) o.file = resolve(it.file); o.mode = it.mode || 'inline'; o.autoplay = !!it.autoplay; o.loop = !!it.loop; o.controls = it.controls !== false; }
        if (it.kind === 'audio') { o.file = resolve(it.file); o.mode = it.mode || 'button'; }
        if (it.kind === 'image') { o.file = resolve(it.file); o.icon = !!it.icon; if (it.caption) o.caption = it.caption; if (it.mode === 'area') o.mode = 'area'; else { o.mode = 'show'; if (it.fit === 'cover') o.fit = 'cover'; if (it.nozoom) { o.nozoom = true; o.icon = false; } } }
        media.push(o);
      }
    });
    return { links: links, media: media };
  }
  function parseVideoUrl(u) {
    u = String(u || '').trim();
    var m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
    if (m) return { src: 'youtube', vid: m[1] };
    m = u.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d{3,15})/i);
    if (m) return { src: 'vimeo', vid: m[1] };
    return null;
  }

  /* ================= ANA EKRAN ================= */
  var Home = { books: [], folders: [], folder: 'all', filter: 'all', q: '', sort: 'modified', dir: -1, sel: {} };
  try { Home.folder = localStorage.getItem('dfb_folder') || 'all'; } catch (e) { }
  function setFolder(f) { Home.folder = f; Home.sel = {}; try { localStorage.setItem('dfb_folder', f); } catch (e) { } drawHome(); }
  function folderName(id) { var f = Home.folders.find(function (x) { return x.id === id; }); return f ? f.name : ''; }
  function bookFolder(b) { return b.folder && folderName(b.folder) ? b.folder : ''; }
  function sortedFolders() { return Home.folders.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'tr'); }); }
  async function newFolder(thenMove) {
    var name = await promptBox('Yeni klasör', 'Klasör adı', '', 'Oluştur'); if (!name) return null;
    try { var r = await api('POST', 'folders', { name: name }); Home.folders = r.folders; if (!thenMove) setFolder(r.id); else drawHome(); toast('"' + name + '" klasörü oluşturuldu', 'ok'); return r.id; }
    catch (e) { toast(e.message, 'err'); return null; }
  }
  async function renameFolder(f) {
    var name = await promptBox('Klasörü yeniden adlandır', 'Klasör adı', f.name); if (!name || name === f.name) return;
    try { var r = await api('POST', 'folders', { id: f.id, name: name }); Home.folders = r.folders; drawHome(); }
    catch (e) { toast(e.message, 'err'); }
  }
  async function deleteFolder(f) {
    var n = Home.books.filter(function (b) { return b.folder === f.id; }).length;
    var ok = await confirmBox('"' + f.name + '" klasörü silinsin mi?', n ? 'İçindeki ' + n + ' flipbook silinmez, "Klasörsüz" bölümüne taşınır.' : 'Klasör boş.', 'Klasörü sil', true);
    if (!ok) return;
    try { var r = await api('DELETE', 'folders/' + f.id); Home.folders = r.folders; Home.books.forEach(function (b) { if (b.folder === f.id) b.folder = ''; }); if (Home.folder === f.id) Home.folder = 'all'; drawHome(); toast('Klasör silindi', 'ok'); }
    catch (e) { toast(e.message, 'err'); }
  }
  async function moveBooks(list, folder) {
    list = list.filter(function (b) { return bookFolder(b) !== folder; });
    if (!list.length) return;
    try {
      var r = await api('POST', 'move', { ids: list.map(function (b) { return b.id; }), folder: folder });
      Home.books.forEach(function (b) { if (r.moved.indexOf(b.id) >= 0) b.folder = folder; });
      Home.sel = {}; drawHome();
      toast(r.moved.length + ' flipbook ' + (folder ? '"' + folderName(folder) + '" klasörüne' : '"Klasörsüz" bölümüne') + ' taşındı', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  }
  function moveMenu(anchor, list) {
    var items = sortedFolders().map(function (f) { return { label: f.name, icon: 'folder', onClick: function () { moveBooks(list, f.id); } }; });
    if (items.length) items.push('-');
    items.push({ label: 'Klasörsüz', icon: 'stack', onClick: function () { moveBooks(list, ''); } });
    items.push({ label: 'Yeni klasör…', icon: 'folderplus', onClick: async function () { var id = await newFolder(true); if (id) moveBooks(list, id); } });
    popMenu(anchor, items);
  }
  function cloneDialog(b) {
    var t = h('input', { class: 'in', value: b.title + ' (kopya)' }), s = h('input', { class: 'in mono', value: slugify(b.title + ' kopya') }), touched = false;
    t.oninput = function () { if (!touched) s.value = slugify(t.value); };
    s.oninput = function () { touched = true; };
    var priv = h('input', { type: 'checkbox', checked: /-[a-z0-9]{6}$/.test(b.slug) });
    var fsel = h('select', { class: 'in' }, h('option', { value: '' }, 'Klasörsüz'), sortedFolders().map(function (f) { return h('option', { value: f.id }, f.name); }));
    fsel.value = bookFolder(b);
    var go = h('button', { class: 'btn primary', html: I.clone + '<span>Kopyasını oluştur</span>' });
    var body = h('div', { class: 'mb' },
      h('p', { class: 'note', style: { margin: 0 } }, 'Sayfalar, linkler, medya, içindekiler, ayarlar ve yayınlanmamış taslak dahil her şey kopyalanır. Kopya yeni bir adresle, aktif olarak yayında olur; görüntülenme ve SCORM sayıları sıfırdan başlar.'),
      h('div', null, h('label', { class: 'lbl' }, 'Başlık'), t),
      h('div', null, h('label', { class: 'lbl' }, 'Bağlantı adresi'), h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, h('span', { class: 'muted mono', style: { fontSize: '12.5px', whiteSpace: 'nowrap' } }, C.publicBase.replace(/^https?:\/\//, '')), s, h('span', { class: 'muted' }, '/'))),
      h('label', { class: 'cbx' }, priv, 'Tahmin edilemeyen link (adresin sonuna rastgele ek)'),
      h('div', null, h('label', { class: 'lbl' }, 'Klasör'), fsel));
    var md = modal('"' + b.title + '" kopyalansın', body, h('div', { class: 'mf' }, h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Vazgeç'), go));
    go.onclick = async function () {
      if (!t.value.trim()) { t.focus(); return; }
      go.disabled = true; go.lastChild.textContent = 'Kopyalanıyor…';
      try {
        var info = await api('POST', 'books/' + b.id + '/clone', { title: t.value.trim(), slug: slugify(s.value) || slugify(t.value), private_link: priv.checked, folder: fsel.value });
        md.close(); Home.books.unshift(info); drawHome();
        toast('Kopya oluşturuldu: ' + info.title, 'ok');
      } catch (e) { go.disabled = false; go.lastChild.textContent = 'Kopyasını oluştur'; toast(e.message, 'err'); }
    };
  }
  async function renderHome() {
    var app = $('#app');
    document.title = 'Flipbook Stüdyo';
    app.innerHTML = '';
    app.appendChild(topBar('home'));
    var main = h('main', { class: 'home' });
    app.appendChild(main);
    main.appendChild(h('p', { class: 'muted' }, 'Yükleniyor…'));
    try { var res = await Promise.all([api('GET', 'books'), api('GET', 'folders')]); Home.books = res[0]; Home.folders = res[1] || []; }
    catch (e) { main.innerHTML = ''; main.appendChild(h('div', { class: 'callout warn' }, 'Liste alınamadı: ' + e.message)); return; }
    drawHome(main);
  }
  function homeRow(b) {
    var faded = !b.active || b.status !== 'published';
    var pub = b.status !== 'published' ? h('span', { class: 'pill bad' }, 'Yarım kaldı')
      : (b.draft_changes > 0 ? h('span', { class: 'pill warn', title: 'Taslakta ' + b.draft_changes + ' yayınlanmamış değişiklik' }, 'Taslakta değişiklik (' + b.draft_changes + ')') : h('span', { class: 'pill ok' }, 'Yayında'));
    var cb = h('input', { type: 'checkbox', 'aria-label': b.title + ' seç', checked: !!Home.sel[b.id] });
    cb.onchange = function () { if (cb.checked) Home.sel[b.id] = true; else delete Home.sel[b.id]; drawFoot(); };
    var sw = switchEl(b.active, b.title + ' aktif', async function (v, el) {
      el.disabled = true;
      try { var info = await api('POST', 'books/' + b.id + '/active', { active: v }); Object.assign(b, info); toast(v ? '"' + b.title + '" aktif' : '"' + b.title + '" pasif: link kapalı', 'ok'); drawHome(); }
      catch (e) { toast(e.message, 'err'); el.disabled = false; }
    });
    if (b.status !== 'published') sw.disabled = true;
    var more = h('button', { class: 'icon-btn', 'aria-label': 'Diğer işlemler', html: I.dots, style: { border: '1px solid var(--line2)', width: '32px', height: '32px' } });
    more.onclick = function () {
      var items = [];
      if (b.status === 'published') items.push({ label: 'Görüntüle', icon: 'ext', href: b.url, target: '_blank' }, { label: 'HTML5 ZIP indir', icon: 'zip', onClick: function () { zipDialog(b, 'html'); } }, { label: 'SCORM paketi indir', icon: 'zip', onClick: function () { zipDialog(b, 'scorm', function (info) { Object.assign(b, info); drawHome(); }); } }, '-');
      if (b.status === 'published') items.push({ label: 'Kopyasını oluştur…', icon: 'clone', onClick: function () { cloneDialog(b); } });
      items.push({ label: 'Klasöre taşı…', icon: 'folder', onClick: function () { moveMenu(more, [b]); } });
      if (b.can_delete) items.push('-', { label: 'Sil', icon: 'trash', danger: true, onClick: function () { deleteBooks([b]); } });
      popMenu(more, items);
    };
    var fname = bookFolder(b) ? folderName(b.folder) : '';
    var tr = h('tr', { draggable: 'true' },
      h('td', null, cb),
      h('td', null, h('div', { class: 'bk' + (faded ? ' faded' : '') },
        b.status === 'published' ? h('img', { src: b.cover, alt: '', loading: 'lazy' }) : h('span', { class: 'ph' }),
        h('div', { style: { minWidth: 0 } }, b.status === 'published' ? h('a', { class: 't', href: '#/edit/' + b.id }, b.title) : h('span', { class: 't', style: { fontWeight: 600 } }, b.title),
          h('span', { class: 'u mono' }, '/flipbook/' + b.slug + '/'),
          fname && Home.folder === 'all' ? h('span', { class: 'fchip', html: I.folder + '<span>' + esc(fname) + '</span>' }) : null))),
      h('td', null, h('span', { class: 'row', style: { flexWrap: 'nowrap' } }, sw, h('span', { style: { fontSize: '13px', fontWeight: 600, color: b.active ? '#0E6245' : 'var(--muted)' } }, b.active ? 'Aktif' : 'Pasif'))),
      h('td', null, h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' } }, pub, b.scorm_stale ? h('span', { class: 'note warn', style: { fontSize: '11.5px', fontWeight: 600 } }, 'SCORM paketi eski') : null)),
      h('td', { class: 'num' }, b.status === 'published' ? String(b.pages) : '—'),
      h('td', { class: 'num xc3', title: 'Son 30 gün: ' + fmtNum(b.views30) }, b.status === 'published' ? fmtNum(b.views) : '—'),
      h('td', { class: 'dt xc2' }, fmtDate(b.created)),
      h('td', { class: 'dt' }, fmtDT(b.modified)),
      h('td', { class: 'dt xc' }, b.status === 'published' ? fmtDT(b.published_at) : '—'),
      h('td', { class: 'xc' }, b.author),
      h('td', { class: 'act' }, h('div', { class: 'row', style: { flexWrap: 'nowrap', justifyContent: 'flex-end', gap: '6px' } },
        b.status === 'published' ? h('a', { class: 'btn sm primary', href: '#/edit/' + b.id }, 'Düzenle') : null,
        b.status === 'published' ? h('button', { class: 'btn sm', onclick: function () { shareDialog(b, function (info) { Object.assign(b, info); drawHome(); }); } }, 'Paylaş') : null,
        more)));
    tr.addEventListener('dragstart', function (e) {
      var ids = Home.sel[b.id] ? Object.keys(Home.sel).map(Number) : [b.id];
      e.dataTransfer.setData('text/x-dfb-books', JSON.stringify(ids)); e.dataTransfer.effectAllowed = 'move';
      var g = h('div', { class: 'drag-ghost' }, ids.length > 1 ? ids.length + ' flipbook' : b.title); document.body.appendChild(g);
      try { e.dataTransfer.setDragImage(g, 12, 12); } catch (er) { } setTimeout(function () { g.remove(); }, 0);
      document.body.classList.add('dragging-books');
    });
    tr.addEventListener('dragend', function () { document.body.classList.remove('dragging-books'); });
    return tr;
  }
  var homeMain = null, footEl = null;
  function drawFoot() {
    if (!footEl) return;
    var ids = Object.keys(Home.sel).map(Number), n = ids.length;
    footEl.innerHTML = '';
    footEl.appendChild(h('span', null, visibleBooks().length + ' flipbook' + (n ? ' · ' + n + ' seçili' : '')));
    footEl.appendChild(h('span', { class: 'sp' }));
    if (!n) return;
    var chosen = Home.books.filter(function (b) { return Home.sel[b.id]; });
    footEl.appendChild(h('span', null, 'Seçilenlere uygula:'));
    var mv = h('button', { class: 'btn sm', html: I.folder + '<span>Klasöre taşı</span>' }); mv.onclick = function () { moveMenu(mv, chosen); };
    footEl.appendChild(mv);
    footEl.appendChild(h('button', { class: 'btn sm', onclick: function () { bulkActive(chosen, true); } }, 'Aktif yap'));
    footEl.appendChild(h('button', { class: 'btn sm', onclick: function () { bulkActive(chosen, false); } }, 'Pasif yap'));
    footEl.appendChild(h('button', { class: 'btn sm danger', onclick: function () { deleteBooks(chosen.filter(function (b) { return b.can_delete; })); } }, 'Sil'));
  }
  async function bulkActive(list, v) {
    list = list.filter(function (b) { return b.status === 'published' && b.active !== v; });
    for (var i = 0; i < list.length; i++) { try { Object.assign(list[i], await api('POST', 'books/' + list[i].id + '/active', { active: v })); } catch (e) { toast(e.message, 'err'); } }
    toast(list.length + ' flipbook ' + (v ? 'aktif' : 'pasif') + ' yapıldı', 'ok');
    Home.sel = {}; drawHome();
  }
  async function deleteBooks(list) {
    if (!list.length) return toast('Silme yetkiniz olan bir flipbook seçilmedi', 'err');
    var ok = await confirmBox(list.length > 1 ? list.length + ' flipbook silinsin mi?' : 'Flipbook silinsin mi?',
      (list.length > 1 ? list.map(function (b) { return '"' + b.title + '"'; }).join(', ') : '"' + list[0].title + '"') + ' ve tüm dosyaları kalıcı olarak silinecek. Paylaşılmış linkler ve gömülü kopyalar çalışmayacak. Bu işlem geri alınamaz.', 'Kalıcı olarak sil', true);
    if (!ok) return;
    for (var i = 0; i < list.length; i++) {
      try { await api('DELETE', 'books/' + list[i].id); Home.books = Home.books.filter(function (x) { return x.id !== list[i].id; }); delete Home.sel[list[i].id]; }
      catch (e) { toast(e.message, 'err'); }
    }
    toast('Silindi', 'ok'); drawHome();
  }
  function visibleBooks() {
    var q = Home.q.toLocaleLowerCase('tr');
    var list = Home.books.filter(function (b) {
      if (Home.folder === 'none' && bookFolder(b)) return false;
      if (Home.folder !== 'all' && Home.folder !== 'none' && bookFolder(b) !== Home.folder) return false;
      if (Home.filter === 'active' && !(b.active && b.status === 'published')) return false;
      if (Home.filter === 'passive' && b.active && b.status === 'published') return false;
      if (Home.filter === 'draft' && !(b.draft_changes > 0)) return false;
      if (q && (b.title + ' ' + b.slug).toLocaleLowerCase('tr').indexOf(q) < 0) return false;
      return true;
    });
    var k = Home.sort, d = Home.dir;
    list.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (k === 'title' || k === 'author') return d * String(x || '').localeCompare(String(y || ''), 'tr');
      return d * ((x || 0) - (y || 0));
    });
    return list;
  }
  function folderSide() {
    var B = Home.books;
    var side = h('aside', { class: 'fside', 'aria-label': 'Klasörler' });
    var add = h('button', { class: 'icon-btn', title: 'Yeni klasör', 'aria-label': 'Yeni klasör', html: I.folderplus, onclick: function () { newFolder(false); } });
    side.appendChild(h('div', { class: 'fside-h' }, h('span', null, 'Klasörler'), add));
    function item(id, label, n, icon, f) {
      var el = h('div', { class: 'fitem' + (Home.folder === id ? ' on' : ''), role: 'button', tabindex: '0', title: label },
        h('span', { class: 'fi', html: I[icon] }), h('span', { class: 'fl' }, label), h('span', { class: 'fn' }, String(n)));
      el.onclick = function (e) { if (e.target.closest('.fmore')) return; setFolder(id); };
      el.onkeydown = function (e) { if (e.key === 'Enter') setFolder(id); };
      if (f) {
        var m = h('button', { class: 'fmore', 'aria-label': f.name + ' işlemleri', html: I.dots });
        m.onclick = function (e) { e.stopPropagation(); popMenu(m, [{ label: 'Yeniden adlandır', icon: 'edit', onClick: function () { renameFolder(f); } }, { label: 'Klasörü sil', icon: 'trash', danger: true, onClick: function () { deleteFolder(f); } }]); };
        el.appendChild(m);
      }
      if (id !== 'all') {
        el.addEventListener('dragover', function (e) { if (e.dataTransfer.types.indexOf('text/x-dfb-books') < 0) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; el.classList.add('drop'); });
        el.addEventListener('dragleave', function () { el.classList.remove('drop'); });
        el.addEventListener('drop', function (e) {
          e.preventDefault(); el.classList.remove('drop');
          var ids = []; try { ids = JSON.parse(e.dataTransfer.getData('text/x-dfb-books') || '[]'); } catch (er) { }
          moveBooks(Home.books.filter(function (b) { return ids.indexOf(b.id) >= 0; }), id === 'none' ? '' : id);
        });
      }
      return el;
    }
    side.appendChild(item('all', 'Tüm flipbooklar', B.length, 'stack'));
    side.appendChild(item('none', 'Klasörsüz', B.filter(function (b) { return !bookFolder(b); }).length, 'stack'));
    var fl = sortedFolders();
    if (fl.length) side.appendChild(h('div', { class: 'fsep' }));
    fl.forEach(function (f) { side.appendChild(item(f.id, f.name, B.filter(function (b) { return b.folder === f.id; }).length, 'folder', f)); });
    if (!fl.length) side.appendChild(h('button', { class: 'fempty', onclick: function () { newFolder(false); } }, h('span', { html: I.folderplus }), 'Klasör oluştur'));
    side.appendChild(h('p', { class: 'fhint' }, 'Flipbook satırlarını sürükleyip bir klasörün üzerine bırakarak taşıyabilirsiniz.'));
    return side;
  }
  function drawHome(main) {
    main = main || homeMain; homeMain = main; if (!main) return;
    main.innerHTML = '';
    var B = Home.books, pubd = B.filter(function (b) { return b.status === 'published'; });
    var act = pubd.filter(function (b) { return b.active; }).length;
    var v30 = B.reduce(function (a, b) { return a + (b.views30 || 0); }, 0);
    var top = pubd.slice().sort(function (a, b) { return (b.views30 || 0) - (a.views30 || 0); })[0];
    var drafts = B.filter(function (b) { return b.draft_changes > 0; });
    var size = B.reduce(function (a, b) { return a + (b.size || 0); }, 0);
    main.appendChild(h('div', { class: 'row' }, h('h1', null, 'Flipbooklar'), h('span', { class: 'sp' }),
      h('button', { class: 'btn primary', html: I.plus + '<span>Yeni flipbook</span>', onclick: function () { newBookDialog(function () { renderHome(); }); } })));
    function stat(k, v, s) { return h('div', { class: 'stat' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), h('div', { class: 's', title: s }, s)); }
    main.appendChild(h('div', { class: 'stats' },
      stat('Toplam flipbook', String(B.length), act + ' aktif · ' + (B.length - act) + ' pasif ya da yarım'),
      stat('Görüntülenme (son 30 gün)', fmtNum(v30), top && top.views30 ? 'En çok: ' + top.title : 'Henüz görüntülenme yok'),
      stat('Yayınlanmamış değişiklik', String(drafts.length), drafts.length ? drafts.map(function (b) { return b.title; }).join(', ') : 'Tüm flipbooklar güncel'),
      stat('Toplam alan', fmtSize(size), 'Kaynak PDF dosyaları dahil')));
    if (!B.length) {
      main.appendChild(h('div', { class: 'card' }, h('div', { class: 'empty' }, h('h2', null, 'Henüz flipbook yok'), h('p', { class: 'muted' }, 'Bir PDF yükleyin; sayfa çevirme efektli flipbook\'a dönüşsün ve paylaşılabilir bir link oluşsun.'),
        h('button', { class: 'btn primary', html: I.plus + '<span>Yeni flipbook</span>', onclick: function () { newBookDialog(function () { renderHome(); }); } }))));
      return;
    }
    if (Home.folder !== 'all' && Home.folder !== 'none' && !folderName(Home.folder)) Home.folder = 'all';
    var inFolder = B.filter(function (b) { return Home.folder === 'all' || (Home.folder === 'none' ? !bookFolder(b) : bookFolder(b) === Home.folder); });
    var fAct = inFolder.filter(function (b) { return b.active && b.status === 'published'; }).length;
    var counts = { all: inFolder.length, active: fAct, passive: inFolder.length - fAct, draft: inFolder.filter(function (b) { return b.draft_changes > 0; }).length };
    var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtre' }, [['all', 'Tümü'], ['active', 'Aktif'], ['passive', 'Pasif'], ['draft', 'Taslakta değişiklik']].map(function (f) {
      return h('button', { type: 'button', class: Home.filter === f[0] ? 'on' : '', onclick: function () { Home.filter = f[0]; drawHome(); } }, f[1] + ' (' + counts[f[0]] + ')');
    }));
    var search = h('input', { class: 'in', placeholder: 'Başlık ya da adres ara', value: Home.q, style: { width: '260px', height: '36px' }, 'aria-label': 'Ara' });
    search.oninput = function () { Home.q = search.value; drawBody(); };
    var sortSel = h('select', { class: 'in', style: { width: 'auto', height: '36px' }, 'aria-label': 'Sırala' },
      h('option', { value: 'modified:-1' }, 'Son güncellenen önce'), h('option', { value: 'created:-1' }, 'Yeni oluşturulan önce'), h('option', { value: 'created:1' }, 'Eski oluşturulan önce'), h('option', { value: 'views:-1' }, 'En çok görüntülenen'), h('option', { value: 'published_at:-1' }, 'Son yayınlanan önce'), h('option', { value: 'title:1' }, 'Başlığa göre (A–Z)'));
    sortSel.value = Home.sort + ':' + Home.dir;
    sortSel.onchange = function () { var p = sortSel.value.split(':'); Home.sort = p[0]; Home.dir = +p[1]; drawBody(); };
    var tbody = h('tbody');
    function th(label, key, cls) {
      if (!key) return h('th', { class: cls || '' }, label);
      var on = Home.sort === key;
      var b = h('button', { type: 'button', class: on ? 'on' : '' }, label, on ? (Home.dir < 0 ? ' ↓' : ' ↑') : '');
      b.onclick = function () { if (Home.sort === key) Home.dir = -Home.dir; else { Home.sort = key; Home.dir = key === 'title' || key === 'author' ? 1 : -1; } drawHome(); };
      return h('th', { class: cls || '' }, b);
    }
    var all = h('input', { type: 'checkbox', 'aria-label': 'Tümünü seç' });
    all.onchange = function () { visibleBooks().forEach(function (b) { if (all.checked) Home.sel[b.id] = true; else delete Home.sel[b.id]; }); drawBody(); drawFoot(); };
    var table = h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', { style: { width: '28px' } }, all), th('Flipbook', 'title'), th('Durum'), th('Yayın'), th('Sayfa', 'pages', 'num'), th('Görüntülenme', 'views', 'num xc3'), th('Oluşturulma', 'created', 'xc2'), th('Son güncelleme', 'modified'), th('Son yayın', 'published_at', 'xc'), th('Oluşturan', 'author', 'xc'), h('th', null, h('span', { class: 'sr' }, 'İşlemler')))), tbody);
    function drawBody() {
      tbody.innerHTML = '';
      var vis = visibleBooks();
      vis.forEach(function (b) { tbody.appendChild(homeRow(b)); });
      if (!vis.length) tbody.appendChild(h('tr', null, h('td', { colspan: 11, style: { textAlign: 'center', padding: '30px' } }, h('span', { class: 'muted' }, 'Bu filtreye uyan flipbook yok.'))));
      drawFoot();
    }
    footEl = h('div', { class: 'card-foot' });
    var ftitle = Home.folder === 'all' ? 'Tüm flipbooklar' : Home.folder === 'none' ? 'Klasörsüz' : folderName(Home.folder);
    var fhead = h('div', { class: 'card-bar fhead' }, h('span', { class: 'fh-ic', html: Home.folder === 'all' || Home.folder === 'none' ? I.stack : I.folder }), h('b', null, ftitle), h('span', { class: 'muted', style: { fontSize: '13px' } }, inFolder.length + ' flipbook'));
    if (Home.folder !== 'all' && Home.folder !== 'none') {
      var cf = Home.folders.find(function (x) { return x.id === Home.folder; });
      var fm = h('button', { class: 'icon-btn', 'aria-label': 'Klasör işlemleri', html: I.dots });
      fm.onclick = function () { popMenu(fm, [{ label: 'Yeniden adlandır', icon: 'edit', onClick: function () { renameFolder(cf); } }, { label: 'Klasörü sil', icon: 'trash', danger: true, onClick: function () { deleteFolder(cf); } }]); };
      fhead.appendChild(fm);
    }
    fhead.appendChild(h('span', { class: 'sp' }));
    fhead.appendChild(h('button', { class: 'btn sm', html: I.plus + '<span>Bu klasöre yeni flipbook</span>', style: { display: Home.folder === 'all' || Home.folder === 'none' ? 'none' : '' }, onclick: function () { newBookDialog(function () { renderHome(); }); } }));
    var card = h('div', { class: 'card' }, fhead, h('div', { class: 'card-bar' }, seg, h('span', { class: 'sp' }), search, sortSel), h('div', { class: 'tbl-wrap' }, table), footEl);
    main.appendChild(h('div', { class: 'home-cols' }, folderSide(), card));
    drawBody();
  }

  /* ================= EDİTÖR ================= */
  var E = null;

  function mergeSettings(s) { var d = defaultSettings(); s = s || {}; Object.keys(d).forEach(function (k) { if (s[k] !== undefined) d[k] = s[k]; }); d.completion = Object.assign({ mode: 'last', percent: 80 }, (s && s.completion) || {}); return d; }
  function modelFromData(book) {
    var data = book.data || { pages: [], toc: [] }, items = [];
    data.pages.forEach(function (p, i) {
      (p.links || []).forEach(function (l, k) {
        items.push({ id: 'L' + i + '_' + k, page: i, kind: 'link', x: l.x, y: l.y, w: l.w, h: l.h, type: l.type, target: l.page, url: l.url, file: l.file, fileName: l.fileName, email: l.email, subject: l.subject, phone: l.phone, title: l.title });
      });
      (p.media || []).forEach(function (m, k) {
        var it = { id: 'M' + i + '_' + k, page: i, kind: m.type, x: m.x, y: m.y, w: m.w, h: m.h, title: m.title, file: m.file, fileName: m.file ? m.file.split('/').pop() : undefined };
        if (m.type === 'video') Object.assign(it, { src: m.src, vid: m.vid, mode: m.mode, autoplay: m.autoplay, loop: m.loop, controls: m.controls });
        if (m.type === 'audio') it.mode = m.mode;
        if (m.type === 'image') { it.caption = m.caption; it.icon = m.icon; it.mode = m.mode; it.fit = m.fit; it.nozoom = m.nozoom; }
        items.push(it);
      });
    });
    items.forEach(function (it) { Object.keys(it).forEach(function (k) { if (it[k] === undefined) delete it[k]; }); });
    return { version: 2, title: book.title, pdf: { rev: 0, name: '', pages: data.pages.length, sizes: data.pages.map(function (p) { return { w: p.w, h: p.h }; }) }, items: items, toc: data.toc || [], settings: mergeSettings(book.settings) };
  }
  function publishedModel(book) {
    var m = (book.project && book.project.version >= 2 && book.project.items) ? clone(book.project) : modelFromData(book);
    m.title = book.title; m.settings = mergeSettings(m.settings || book.settings); m.toc = m.toc || []; m.items = m.items || [];
    if (!m.pdf) m.pdf = { rev: 0, name: '', pages: (book.data && book.data.pages.length) || 0, sizes: [] };
    m.pdf.pending = false;
    return m;
  }
  function itemKey(it) { var o = {}; Object.keys(it).sort().forEach(function (k) { if (k !== 'imported' && it[k] !== undefined && it[k] !== '') o[k] = it[k]; }); return JSON.stringify(o); }
  var SET_NAMES = { bg: 'arka plan', showCover: 'kapak düzeni', singlePage: 'tek sayfa', sound: 'ses', linkHover: 'link vurgusu', noindex: 'arama motoru', quality: 'görüntü kalitesi', completion: 'SCORM tamamlanma' };
  function computeDiff(pub, d) {
    var lines = [], count = 0;
    if ((d.title || '') !== (pub.title || '')) { lines.push({ ic: 'editc', t: 'Başlık değişti', s: (pub.title || '') + ' → ' + d.title }); count++; }
    if (d.pdf.pending || d.pdf.rev !== pub.pdf.rev) { lines.push({ ic: 'editc', t: d.pdf.edited ? 'Sayfalar düzenlendi (sıra, ekleme ya da silme)' : 'PDF yeni sürüm' + (d.pdf.name ? ': ' + d.pdf.name : ''), s: pub.pdf.pages + ' → ' + d.pdf.pages + ' sayfa' }); count++; }
    var P = {}, D = {};
    pub.items.forEach(function (it) { P[it.id] = it; }); d.items.forEach(function (it) { D[it.id] = it; });
    var add = {}, ed = {}, rem = {};
    d.items.forEach(function (it) { var k = it.kind || 'link'; if (!P[it.id]) add[k] = (add[k] || 0) + 1; else if (itemKey(P[it.id]) !== itemKey(it)) ed[k] = (ed[k] || 0) + 1; });
    pub.items.forEach(function (it) { var k = it.kind || 'link'; if (!D[it.id]) rem[k] = (rem[k] || 0) + 1; });
    var nm = { link: 'link', video: 'video', audio: 'ses', image: 'görsel' };
    function pushGroup(map, ic, verb) {
      var parts = Object.keys(map).map(function (k) { count += map[k]; return map[k] + ' ' + nm[k]; });
      if (parts.length) lines.push({ ic: ic, t: parts.join(', ') + ' ' + verb });
    }
    pushGroup(add, 'addc', 'eklendi'); pushGroup(ed, 'editc', 'düzenlendi'); pushGroup(rem, 'delc', 'silindi');
    if (JSON.stringify(d.toc) !== JSON.stringify(pub.toc)) { lines.push({ ic: 'editc', t: 'İçindekiler düzenlendi', s: d.toc.length + ' başlık' }); count++; }
    var sc = Object.keys(SET_NAMES).filter(function (k) { return JSON.stringify(d.settings[k]) !== JSON.stringify(pub.settings[k]); });
    if (sc.length) { lines.push({ ic: 'editc', t: 'Ayarlar: ' + sc.map(function (k) { return SET_NAMES[k]; }).join(', ') }); count += sc.length; }
    return { lines: lines, count: count };
  }
  function needsRender() {
    var b = E.book;
    return !b.data || !!E.d.pdf.pending || E.d.pdf.rev !== E.pub.pdf.rev || E.d.settings.quality !== E.pub.settings.quality || b.data.pages.length !== E.numPages;
  }
  var N = function () { return E.numPages; };
  var itemById = function (id) { return E.d.items.find(function (x) { return x.id === id; }); };
  var pageItems = function (p) { return E.d.items.filter(function (x) { return x.page === p; }); };
  var groupOf = function (it) { return it && it.group ? E.d.items.filter(function (x) { return x.group === it.group; }) : (it ? [it] : []); };
  var tocTitle = function (p) { var t = E.d.toc.find(function (x) { return x.page === p; }); return t ? t.title : ''; };
  function itemLabel(it) {
    var v = itemValid(it, N());
    if (it.kind === 'video') return v ? 'Video · ' + (it.title || (it.src === 'file' ? it.fileName : (it.src === 'youtube' ? 'YouTube' : 'Vimeo'))) + (it.mode === 'popup' ? ' · pencerede' : '') : 'Video: kaynak seçilmedi';
    if (it.kind === 'audio') return v ? 'Ses · ' + (it.title || it.fileName) : 'Ses: dosya seçilmedi';
    if (it.kind === 'image') return v ? 'Görsel · ' + (it.caption || it.fileName) : 'Görsel: dosya seçilmedi';
    if (!v) return 'Link: hedef seçilmedi';
    var g = groupOf(it).length > 1 ? ' · ' + groupOf(it).length + ' sayfada' : '';
    switch (it.type) {
      case 'page': return 'Sayfa ' + it.target + (tocTitle(it.target) ? ' · ' + tocTitle(it.target) : '') + g;
      case 'url': return it.url.replace(/^https?:\/\//, '').replace(/\/$/, '') + g;
      case 'file': return 'Dosya: ' + (it.fileName || it.file) + g;
      case 'email': return it.email + g;
      case 'phone': return it.phone + g;
    }
    return '';
  }
  function knownFiles(kind) {
    var seen = {}, out = [];
    var re = { link: null, video: /\.(mp4|webm|m4v|mov)$/i, audio: /\.(mp3|m4a|wav|ogg)$/i, image: /\.(jpe?g|png|webp|gif)$/i }[kind];
    E.d.items.concat(E.pub.items).forEach(function (it) { if (it.file && !seen[it.file] && (!re || re.test(it.file))) { seen[it.file] = true; out.push({ path: it.file, name: it.fileName || it.file.split('/').pop() }); } });
    return out;
  }

  /* ---------- yükleme ---------- */
  async function renderEditor(id) {
    var app = $('#app');
    app.innerHTML = '';
    var wrap = h('div', { class: 'ed' }, topBar(''), h('div', { class: 'home' }, h('p', { class: 'muted' }, 'Flipbook açılıyor…')));
    app.appendChild(wrap);
    try {
      var book = await api('GET', 'books/' + id);
      if (book.status !== 'published') throw new Error('Bu flipbook\'un yüklemesi tamamlanmamış. Listeden silip yeniden yükleyin.');
      var pub = publishedModel(book);
      var d = book.draft ? clone(book.draft) : clone(pub);
      d.settings = mergeSettings(d.settings); d.items = d.items || []; d.toc = d.toc || []; if (!d.pdf) d.pdf = clone(pub.pdf);
      if (d.pdf.pending && !book.has_draft_pdf) d.pdf = clone(pub.pdf);
      var bytes = await fetchPdf(id, !!d.pdf.pending);
      var pdf = await openPdf(bytes);
      E = {
        id: +id, book: book, pub: pub, d: d, pdf: pdf, bytes: bytes, numPages: pdf.numPages, sizes: [], cur: 0, view: 'double', zoom: 'fit', tool: 'select', sel: null,
        showItems: true, syncGroup: true, undo: [], redo: [], clip: null, saveT: null, saving: false, savedAt: book.draft_at ? new Date(book.draft_at * 1000) : null,
        lastSaved: JSON.stringify(d), thumbs: new Map(), pages: new Map(), lastType: 'page', copyScope: 'nocover', active: true, pv: null
      };
      E.sizes = await pdfSizes(pdf);
      if (!d.pdf.sizes || d.pdf.sizes.length !== E.numPages) { d.pdf.sizes = E.sizes; d.pdf.pages = E.numPages; }
      if (!d.pdf.pending && (!book.data || book.data.pages.length !== E.numPages)) toast('Not: PDF ve yayındaki sürümün sayfa sayısı farklı; yayınlarken sayfalar yeniden işlenecek.');
      document.title = d.title + ' · Flipbook Stüdyo';
      buildEditor();
    } catch (e) {
      wrap.lastChild.innerHTML = '';
      wrap.lastChild.appendChild(h('div', { class: 'callout warn' }, h('b', null, 'Flipbook açılamadı: '), e.message));
      wrap.lastChild.appendChild(h('p', null, h('a', { href: '#/' }, '← Flipbooklara dön')));
    }
  }

  /* ---------- kaydetme ---------- */
  function setSaveState(txt, cls) { if (E && E.ui && E.ui.save) { E.ui.save.textContent = txt; E.ui.save.className = 'save-st ' + (cls || ''); } }
  function changed(opts) {
    opts = opts || {};
    if (!opts.noRedraw) { drawItems(); drawBadges(); }
    drawStatus();
    clearTimeout(E.saveT);
    setSaveState('Kaydediliyor…');
    E.saveT = setTimeout(saveNow, 1200);
  }
  async function saveNow() {
    if (!E) return;
    clearTimeout(E.saveT);
    var json = JSON.stringify(E.d);
    if (json === E.lastSaved) { setSaveState(E.savedAt ? 'Kaydedildi · ' + fmtTime(E.savedAt) : ''); return; }
    var dif = computeDiff(E.pub, E.d), my = E;
    my.saving = true;
    try {
      if (dif.count === 0 && !E.d.pdf.pending) await api('POST', 'books/' + E.id + '/draft', { discard: true });
      else await api('POST', 'books/' + E.id + '/draft', { draft: E.d, changes: dif.count });
      my.lastSaved = json; my.savedAt = new Date(); my.saving = false;
      if (E === my) setSaveState('Kaydedildi · ' + fmtTime(my.savedAt));
    } catch (e) {
      my.saving = false;
      if (E === my) { setSaveState('Kaydedilemedi — tekrar denenecek', 'note warn'); E.saveT = setTimeout(saveNow, 5000); }
      toast('Taslak kaydedilemedi: ' + e.message, 'err');
    }
  }
  function snapshot() { return JSON.stringify({ title: E.d.title, items: E.d.items, toc: E.d.toc, settings: E.d.settings }); }
  function pushUndo() { E.undo.push(snapshot()); if (E.undo.length > 100) E.undo.shift(); E.redo = []; }
  function restoreSnap(s) { var o = JSON.parse(s); E.d.title = o.title; E.d.items = o.items; E.d.toc = o.toc; E.d.settings = o.settings; if (!itemById(E.sel)) E.sel = null; E.ui.title.value = E.d.title; drawStage(); drawInspector(); changed(); }
  function undo() { if (!E.undo.length) return toast('Geri alınacak işlem yok'); E.redo.push(snapshot()); restoreSnap(E.undo.pop()); }
  function redo() { if (!E.redo.length) return; E.undo.push(snapshot()); restoreSnap(E.redo.pop()); }

  /* ---------- iskelet ---------- */
  function buildEditor() {
    var app = $('#app'); app.innerHTML = '';
    var ui = E.ui = {};
    var root = h('div', { class: 'ed' });
    // üst çubuk
    ui.title = h('input', { class: 'ed-title', value: E.d.title, 'aria-label': 'Başlık' });
    ui.title.addEventListener('change', function () { var v = ui.title.value.trim(); if (!v) { ui.title.value = E.d.title; return; } pushUndo(); E.d.title = v; document.title = v + ' · Flipbook Stüdyo'; changed({ noRedraw: true }); });
    ui.status = h('span');
    ui.save = h('span', { class: 'save-st' }, E.savedAt ? 'Kaydedildi · ' + fmtTime(E.savedAt) : '');
    ui.publishBtn = h('button', { class: 'btn primary', html: I.up + '<span>Yayınla</span>', onclick: openPublish });
    var more = h('button', { class: 'icon-btn', 'aria-label': 'Diğer', html: I.dots });
    more.onclick = function () {
      popMenu(more, [
        { label: 'Yayındaki sürümü aç', icon: 'ext', href: E.book.url, target: '_blank' },
        { label: 'HTML5 ZIP indir (yayındaki)', icon: 'zip', onClick: function () { zipDialog(E.book, 'html'); } },
        { label: 'SCORM paketi indir (yayındaki)', icon: 'zip', onClick: function () { zipDialog(E.book, 'scorm', function (i) { Object.assign(E.book, i); }); } },
        '-',
        { label: 'Taslağı sil, yayındaki sürüme dön', icon: 'trash', danger: true, onClick: discardDraft }
      ]);
    };
    root.appendChild(h('header', { class: 'top' },
      h('a', { href: '#/', class: 'btn ghost', html: I.back + '<span>Flipbooklar</span>' }),
      h('span', { style: { width: '1px', height: '24px', background: 'var(--line)' } }),
      ui.title, ui.status, ui.save, h('span', { class: 'sp' }),
      h('button', { class: 'icon-btn', title: 'Geri al (Ctrl+Z)', 'aria-label': 'Geri al', html: I.undo, onclick: undo }),
      h('button', { class: 'icon-btn', title: 'Yinele (Ctrl+Shift+Z)', 'aria-label': 'Yinele', html: I.redo, onclick: redo }),
      h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } },
        h('button', { class: 'btn lab', title: 'PDF\'in yeni sürümünü yükle', html: I.pdf + '<span>PDF değiştir</span>', onclick: openReplace }),
        h('button', { class: 'btn lab', title: 'Görünüm, içindekiler, SCORM', html: I.settings + '<span>Ayarlar</span>', onclick: openSettings }),
        h('button', { class: 'btn lab', title: 'Link ve embed kodu', html: I.share + '<span>Paylaş</span>', onclick: function () { shareDialog(E.book, function (i) { Object.assign(E.book, i); }); } }),
        h('button', { class: 'btn lab', title: 'Taslağı önizle', html: I.eye + '<span>Önizle</span>', onclick: openPreview }),
        ui.publishBtn, more)));
    // gövde
    var body = h('div', { class: 'ed-body' });
    var tools = h('nav', { class: 'tools', 'aria-label': 'Araçlar' });
    ui.tools = {};
    [['select', 'Seç'], ['link', 'Link'], ['video', 'Video'], ['audio', 'Ses'], ['image', 'Görsel']].forEach(function (t) {
      var b = h('button', { type: 'button', class: 'tool', html: I[t[0]] + '<span>' + t[1] + '</span>', title: t[0] === 'select' ? 'Seç ve taşı (V)' : t[1] + ' alanı çiz' });
      b.onclick = function () { setTool(t[0]); };
      ui.tools[t[0]] = b; tools.appendChild(b);
    });
    ui.grid = h('div', { class: 'pages-grid' });
    ui.pagesInfo = h('span', { class: 'note' });
    var left = h('div', { class: 'ed-left' }, tools, h('div', { class: 'pages' }, h('div', { class: 'pages-h' }, h('div', null, h('b', null, 'Sayfalar'), h('div', null, ui.pagesInfo)),
      h('button', { class: 'btn sm', title: 'Sayfa ekle, sil ya da sürükleyerek sırala', html: I.pages + '<span>Düzenle</span>', onclick: openPages })), ui.grid));
    left.style.setProperty('--ar', String(E.sizes[0].w / E.sizes[0].h));
    // orta
    ui.pageLbl = h('span', { class: 'pgl' });
    ui.view = h('div', { class: 'seg', role: 'group', 'aria-label': 'Görünüm' },
      h('button', { type: 'button', 'data-v': 'single' }, 'Tek sayfa'), h('button', { type: 'button', 'data-v': 'double' }, 'Çift sayfa'));
    $$('button', ui.view).forEach(function (b) { b.onclick = function () { E.view = b.dataset.v; gotoPage(E.cur, true); }; });
    ui.zoom = h('select', { 'aria-label': 'Yakınlaştırma', title: 'Yakınlaştırma (Ctrl + fare tekerleği)' }, ZOOMS.map(function (z) { return h('option', { value: z[0] }, z[1]); }));
    ui.zoom.onchange = function () { setZoom(ui.zoom.value); };
    var zoomBox = h('div', { class: 'zoombox' },
      h('button', { type: 'button', class: 'sq', title: 'Uzaklaştır (−)', 'aria-label': 'Uzaklaştır', html: I.minus, onclick: function () { zoomStep(-1); } }), ui.zoom,
      h('button', { type: 'button', class: 'sq', title: 'Yakınlaştır (+)', 'aria-label': 'Yakınlaştır', html: I.plus, onclick: function () { zoomStep(1); } }));
    var showCb = h('input', { type: 'checkbox', checked: true });
    showCb.onchange = function () { E.showItems = showCb.checked; ui.spread.classList.toggle('hide-items', !E.showItems); };
    ui.stage = h('div', { class: 'stage' });
    ui.stageIn = h('div', { class: 'stage-in' });
    ui.spread = h('div', { class: 'spread' });
    ui.hint = h('div', { class: 'hint' });
    ui.stageIn.appendChild(ui.spread); ui.stage.appendChild(ui.stageIn); ui.stage.appendChild(ui.hint);
    var center = h('main', { class: 'ed-center' }, h('div', { class: 'ed-bar' },
      h('button', { class: 'sq', 'aria-label': 'Önceki sayfa', html: I.prev, onclick: function () { stepSpread(-1); } }), ui.pageLbl,
      h('button', { class: 'sq', 'aria-label': 'Sonraki sayfa', html: I.next, onclick: function () { stepSpread(1); } }),
      ui.view, zoomBox, h('span', { class: 'sp' }), h('label', { class: 'toggle' }, showCb, 'Öğe kutularını göster')), ui.stage);
    ui.props = h('aside', { class: 'ed-right', 'aria-label': 'Özellikler' });
    body.appendChild(left); body.appendChild(center); body.appendChild(ui.props);
    root.appendChild(body);
    app.appendChild(root);
    // küçük resimler
    ui.thumbs = [];
    var io = new IntersectionObserver(function (ents) { ents.forEach(function (en) { if (en.isIntersecting) { loadThumb(+en.target.dataset.i); io.unobserve(en.target); } }); }, { root: ui.grid, rootMargin: '300px' });
    for (var i = 0; i < E.numPages; i++) {
      (function (i) {
        var t = h('button', { type: 'button', class: 'th', 'data-i': i, onclick: function () { gotoPage(i); } }, h('img', { class: 'im', alt: '' }), h('span', { class: 'no' }, String(i + 1)), h('span', { class: 'bd', style: { display: 'none' } }));
        ui.grid.appendChild(t); ui.thumbs.push(t); io.observe(t);
      })(i);
    }
    new ResizeObserver(function () { if (E && E.ui === ui) layoutStage(); }).observe(ui.stage);
    ui.stage.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      var now = Date.now(); if (now - (E._wheelT || 0) < 120) return; E._wheelT = now;
      zoomStep(e.deltaY < 0 ? 1 : -1, e);
    }, { passive: false });
    setTool('select');
    drawStatus();
    gotoPage(0, true);
  }
  function setTool(t) {
    E.tool = t;
    Object.keys(E.ui.tools).forEach(function (k) { E.ui.tools[k].classList.toggle('on', k === t); E.ui.tools[k].setAttribute('aria-pressed', k === t ? 'true' : 'false'); });
    $$('.ov', E.ui.spread).forEach(function (o) { o.classList.toggle('draw', t !== 'select'); });
    var hints = {
      select: ['Öğeyi seçmek, taşımak ve boyutlandırmak için tıklayın', 'Yeni öğe için soldan bir araç seçin'],
      link: ['Link için sayfa üzerinde alan çizin', 'Çıktıda tamamen şeffaf olur'],
      video: ['Video için sayfada alan çizin', 'YouTube, Vimeo ya da MP4'],
      audio: ['Ses için sayfada alan çizin', 'Düğme ya da şeffaf alan'],
      image: ['Görsel için sayfada alan çizin', 'Sayfada görünür, tıklayınca büyür']
    }[t];
    E.ui.hint.innerHTML = ''; E.ui.hint.appendChild(h('span', null, hints[0])); E.ui.hint.appendChild(h('span', null, hints[1]));
  }
  function drawStatus() {
    var dif = computeDiff(E.pub, E.d);
    E.diff = dif;
    E.ui.status.innerHTML = '';
    if (dif.count) E.ui.status.appendChild(h('span', { class: 'pill warn', title: dif.count + ' yayınlanmamış değişiklik' }, h('span', { class: 'dot' }), 'Taslak · ' + dif.count + ' değişiklik'));
    else E.ui.status.appendChild(h('span', { class: 'pill ok' }, h('span', { class: 'dot' }), 'Yayındaki sürümle aynı'));
    if (!E.book.active) E.ui.status.appendChild(h('span', { class: 'pill gray', style: { marginLeft: '6px' } }, 'Pasif'));
    E.ui.pagesInfo.textContent = E.numPages + ' sayfa · ' + E.d.items.length + ' öğe';
  }
  async function loadThumb(i) {
    var t = E.ui.thumbs[i]; if (!t) return;
    var u = E.thumbs.get(i);
    if (!u) { try { var r = await renderCanvas(E.pdf, i, 200); var b = await toBlob(r.canvas, 'image/jpeg', 0.8); u = URL.createObjectURL(b); E.thumbs.set(i, u); } catch (e) { return; } }
    $('img', t).src = u;
  }
  function drawBadges() {
    var vis = spreadOf(E.cur);
    E.ui.thumbs.forEach(function (t, i) {
      var ls = pageItems(i), b = $('.bd', t);
      b.style.display = ls.length ? '' : 'none'; b.textContent = ls.length;
      b.className = 'bd' + (ls.some(function (x) { return !itemValid(x, N()); }) ? ' bad' : (ls.some(function (x) { return groupOf(x).length > 1; }) ? ' grp' : ''));
      t.classList.toggle('cur', vis.indexOf(i) >= 0);
    });
  }

  /* ---------- sahne ---------- */
  function spreadOf(i) {
    var n = N();
    if (E.view === 'single' || n < 2) return [i];
    var s;
    if (E.d.settings.showCover) { if (i === 0) return [0]; s = i - ((i - 1) % 2); }
    else s = i - (i % 2);
    return s + 1 < n ? [s, s + 1] : [s];
  }
  function stepSpread(dir) {
    var v = spreadOf(E.cur);
    var t = dir > 0 ? v[v.length - 1] + 1 : v[0] - 1;
    if (t < 0 || t >= N()) return;
    gotoPage(t);
  }
  function gotoPage(i, force) {
    i = clamp(i, 0, N() - 1);
    var v = spreadOf(i);
    if (!force && spreadOf(E.cur).join() === v.join()) return;
    var selIt = itemById(E.sel);
    if (selIt && v.indexOf(selIt.page) < 0) E.sel = null;
    E.cur = v[0];
    $$('button', E.ui.view).forEach(function (b) { b.classList.toggle('on', b.dataset.v === E.view); });
    E.ui.pageLbl.textContent = 'Sayfa ' + (v.length > 1 ? (v[0] + 1) + '–' + (v[1] + 1) : (v[0] + 1)) + ' / ' + N();
    var t = E.ui.thumbs[v[0]]; if (t) t.scrollIntoView({ block: 'nearest' });
    drawStage(); drawInspector(); drawBadges();
  }
  var ZOOMS = [['fit', 'Sığdır'], ['1.25', '%125'], ['1.5', '%150'], ['2', '%200'], ['3', '%300'], ['4', '%400']];
  function setZoom(z, ev) {
    var st = E.ui.stage, r = st.getBoundingClientRect();
    var ax = ev ? ev.clientX - r.left : st.clientWidth / 2, ay = ev ? ev.clientY - r.top : st.clientHeight / 2;
    var fx = (st.scrollLeft + ax) / Math.max(1, st.scrollWidth), fy = (st.scrollTop + ay) / Math.max(1, st.scrollHeight);
    E.zoom = z; E.ui.zoom.value = z;
    var w = layoutStage();
    spreadOf(E.cur).forEach(function (p) { loadPageImage(p, w); });
    st.scrollLeft = fx * st.scrollWidth - ax; st.scrollTop = fy * st.scrollHeight - ay;
  }
  function zoomStep(d, ev) {
    var i = ZOOMS.findIndex(function (z) { return z[0] === E.zoom; }); if (i < 0) i = 0;
    var j = clamp(i + d, 0, ZOOMS.length - 1); if (j !== i) setZoom(ZOOMS[j][0], ev);
  }
  function layoutStage() {
    var v = spreadOf(E.cur), ui = E.ui;
    var aw = ui.stage.clientWidth - 56, ah = ui.stage.clientHeight - 56;
    var r = E.sizes[v[0]].h / E.sizes[v[0]].w;
    var w = Math.min((aw - (v.length - 1)) / v.length, ah / r);
    if (E.zoom !== 'fit') w = w * parseFloat(E.zoom);
    w = Math.max(160, Math.floor(w));
    $$('.pg', ui.spread).forEach(function (pg) {
      var p = +pg.dataset.p, rr = E.sizes[p].h / E.sizes[p].w;
      pg.style.width = w + 'px'; pg.style.height = Math.round(w * rr) + 'px';
    });
    return w;
  }
  function drawStage() {
    var ui = E.ui, v = spreadOf(E.cur);
    ui.spread.innerHTML = '';
    ui.spread.classList.toggle('hide-items', !E.showItems);
    v.forEach(function (p) {
      var img = h('img', { alt: '' });
      var ov = h('div', { class: 'ov' + (E.tool !== 'select' ? ' draw' : ''), 'data-p': p });
      var pg = h('div', { class: 'pg', 'data-p': p }, img, ov);
      ui.spread.appendChild(pg);
      setupOverlay(ov, p);
    });
    var w = layoutStage();
    v.forEach(function (p) { loadPageImage(p, w); });
    drawItems();
  }
  async function loadPageImage(p, w) {
    var pg = $('.pg[data-p="' + p + '"]', E.ui.spread); if (!pg) return;
    var img = $('img', pg);
    var tu = E.thumbs.get(p); if (tu) img.src = tu;
    var want = Math.min(3600, Math.round(w * (window.devicePixelRatio || 1)));
    var bucket = want > 2400 ? 3600 : want > 1600 ? 2400 : want > 1100 ? 1600 : want > 700 ? 1100 : 700;
    var key = p + ':' + bucket, u = E.pages.get(key);
    if (!u) {
      try { var r = await renderCanvas(E.pdf, p, bucket); var b = await toBlob(r.canvas, 'image/jpeg', 0.9); r.canvas.width = 0; u = URL.createObjectURL(b); E.pages.set(key, u); }
      catch (e) { return; }
      if (E.pages.size > 40) { var k0 = E.pages.keys().next().value; URL.revokeObjectURL(E.pages.get(k0)); E.pages.delete(k0); }
    }
    pg = $('.pg[data-p="' + p + '"]', E.ui.spread); if (pg) $('img', pg).src = u;
  }
  function itemClass(it) {
    var c = 'it', v = itemValid(it, N());
    if (it.kind === 'video') c += ' vid';
    else if (it.kind === 'audio' || it.kind === 'image') c += ' med';
    else if (groupOf(it).length > 1) c += ' grp';
    if (!v) c += ' bad';
    if (it.id === E.sel) c += ' sel';
    return c;
  }
  function drawItems() {
    $$('.ov', E.ui.spread).forEach(function (ov) {
      var p = +ov.dataset.p; ov.innerHTML = '';
      var pw = ov.clientWidth, ph = ov.clientHeight;
      pageItems(p).forEach(function (it) {
        var d = h('div', { class: itemClass(it), 'data-id': it.id, style: { left: it.x * 100 + '%', top: it.y * 100 + '%', width: it.w * 100 + '%', height: it.h * 100 + '%' } },
          h('span', { class: 'tag' }, itemLabel(it)));
        if (it.kind === 'video') d.appendChild(h('span', { class: 'play', html: I.play }));
        if (it.kind === 'audio') d.appendChild(h('span', { class: 'ic', html: I.audio }));
        if (it.kind === 'image' && it.file && it.mode !== 'area') { d.classList.add('shown'); d.appendChild(h('img', { class: 'shimg', src: E.book.files_url + it.file, alt: '', draggable: 'false', style: { objectFit: it.fit === 'cover' ? 'cover' : 'contain' } })); }
        if (it.kind === 'image') d.appendChild(h('span', { class: 'ic', html: I.zoomi }));
        if (it.h * ph < 34) d.classList.add('small');
        if (it.w * pw < 34) d.classList.add('narrow');
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (c) { d.appendChild(h('i', { class: 'hd hd-' + c, 'data-h': c })); });
        ov.appendChild(d);
      });
    });
  }
  function select(id) { E.sel = id; drawItems(); drawInspector(); }
  function setupOverlay(ov, page) {
    var drag = null;
    function pt(e) { var r = ov.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1), rw: r.width, rh: r.height }; }
    ov.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var p = pt(e), hd = e.target.closest('.hd'), box = e.target.closest('.it');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (box) {
        var it = itemById(box.dataset.id); if (!it) return;
        if (E.sel !== it.id) select(it.id);
        drag = { mode: hd ? 'resize' : 'move', handle: hd ? hd.dataset.h : null, it: it, start: p, orig: { x: it.x, y: it.y, w: it.w, h: it.h }, moved: false };
      } else if (E.tool !== 'select') {
        if (E.sel) select(null);
        var dr = h('div', { class: 'draft' }); ov.appendChild(dr);
        drag = { mode: 'create', start: p, el: dr };
      } else { if (E.sel) select(null); return; }
      ov.setPointerCapture(e.pointerId); e.preventDefault();
    });
    ov.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var p = pt(e), dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (Math.abs(dx * p.rw) + Math.abs(dy * p.rh) > 3) drag.moved = true;
      if (drag.mode === 'create') {
        Object.assign(drag.el.style, { left: Math.min(p.x, drag.start.x) * 100 + '%', top: Math.min(p.y, drag.start.y) * 100 + '%', width: Math.abs(dx) * 100 + '%', height: Math.abs(dy) * 100 + '%' });
        return;
      }
      if (!drag.moved) return;
      if (!drag.pushed) { pushUndo(); drag.pushed = true; }
      var it = drag.it, o = drag.orig;
      if (drag.mode === 'move') { it.x = clamp(o.x + dx, 0, 1 - o.w); it.y = clamp(o.y + dy, 0, 1 - o.h); }
      else {
        var x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h, hh = drag.handle;
        if (hh.indexOf('w') >= 0) x1 = clamp(o.x + dx, 0, x2 - 0.005);
        if (hh.indexOf('e') >= 0) x2 = clamp(o.x + o.w + dx, x1 + 0.005, 1);
        if (hh.indexOf('n') >= 0) y1 = clamp(o.y + dy, 0, y2 - 0.005);
        if (hh.indexOf('s') >= 0) y2 = clamp(o.y + o.h + dy, y1 + 0.005, 1);
        it.x = x1; it.y = y1; it.w = x2 - x1; it.h = y2 - y1;
      }
      var el2 = $('[data-id="' + it.id + '"]', ov);
      if (el2) Object.assign(el2.style, { left: it.x * 100 + '%', top: it.y * 100 + '%', width: it.w * 100 + '%', height: it.h * 100 + '%' });
    });
    function end(e) {
      if (!drag) return;
      var d = drag; drag = null;
      if (d.mode === 'create') {
        d.el.remove();
        var p = pt(e), w = Math.abs(p.x - d.start.x), hh = Math.abs(p.y - d.start.y);
        if (w * p.rw < 8 || hh * p.rh < 8) return;
        pushUndo();
        var it = { id: uid(), page: page, kind: E.tool, x: Math.min(p.x, d.start.x), y: Math.min(p.y, d.start.y), w: w, h: hh };
        if (E.tool === 'link') it.type = E.lastType;
        if (E.tool === 'video') { it.src = 'youtube'; it.mode = 'inline'; it.controls = true; }
        if (E.tool === 'audio') it.mode = 'button';
        if (E.tool === 'image') it.icon = true;
        E.d.items.push(it);
        E.sel = it.id; drawItems(); drawInspector(); changed();
        setTimeout(function () { var f = $('.ed-right [data-focus]'); if (f) f.focus(); }, 30);
      } else if (d.moved) {
        if (E.syncGroup && d.it.group) groupOf(d.it).forEach(function (m) { if (m !== d.it) { m.x = d.it.x; m.y = d.it.y; m.w = d.it.w; m.h = d.it.h; } });
        drawInspector(); changed();
      }
    }
    ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);
  }

  /* ---------- özellikler paneli ---------- */
  function sec(title, extra) { return h('div', { class: 'sec' }, h('h4', null, h('span', null, title), extra || null)); }
  function drawInspector() {
    var P = E.ui.props; P.innerHTML = '';
    var it = itemById(E.sel);
    if (!it) return drawPageInfo(P);
    var members = groupOf(it), inGroup = it.group && members.length > 1;
    function apply(fn, opts) {
      pushUndo();
      (inGroup && E.syncGroup ? members : [it]).forEach(fn);
      changed();
      if (opts && opts.redraw) drawInspector(); else softStatus();
    }
    var s1 = sec(KIND_LABEL[it.kind] + ' · Sayfa ' + (it.page + 1), h('button', { class: 'icon-btn', 'aria-label': 'Seçimi kaldır', html: I.x, onclick: function () { select(null); } }));
    if (inGroup) {
      var cb = h('input', { type: 'checkbox', checked: E.syncGroup }); cb.onchange = function () { E.syncGroup = cb.checked; };
      s1.appendChild(h('div', { class: 'callout grp', style: { marginBottom: '12px' } }, h('b', null, 'Bu öğe ' + members.length + ' sayfada ortak.'), h('label', { class: 'cbx', style: { margin: '6px 0 0' } }, cb, 'Değişiklikleri tüm kopyalara uygula')));
    }
    var status = h('p', { class: 'note tstatus', style: { margin: '6px 0 12px' } });
    function softStatus() { var v = itemValid(it, N()); status.textContent = v ? '✓ ' + itemLabel(it) : 'Henüz tamamlanmadı'; status.className = 'note tstatus ' + (v ? 'ok' : 'warn'); drawStatus(); }
    if (it.kind === 'link') linkFields(s1, it, apply);
    else if (it.kind === 'video') videoFields(s1, it, apply);
    else if (it.kind === 'audio') audioFields(s1, it, apply);
    else if (it.kind === 'image') imageFields(s1, it, apply);
    s1.appendChild(status); softStatus();
    if (it.kind !== 'image') {
      var tip = h('input', { class: 'in', value: it.title || '', placeholder: it.kind === 'link' ? 'Fareyle üzerine gelince görünür' : (it.kind === 'audio' ? 'Düğmede görünür, ör. Sesli anlatım' : 'Video başlığı') });
      tip.onchange = function () { apply(function (m) { m.title = tip.value.trim() || undefined; }); };
      s1.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, it.kind === 'link' ? 'İpucu metni (isteğe bağlı)' : 'Başlık (isteğe bağlı)'), tip));
    }
    P.appendChild(s1);
    // çoğalt
    var scope = h('select', { class: 'in' }, h('option', { value: 'all' }, 'Tüm sayfalar'), h('option', { value: 'nocover' }, 'Kapak hariç tüm sayfalar'), h('option', { value: 'nofirstlast' }, 'Kapak ve son sayfa hariç'), h('option', { value: 'odd' }, 'Tek numaralı sayfalar'), h('option', { value: 'even' }, 'Çift numaralı sayfalar'), h('option', { value: 'range' }, 'Sayfa aralığı…'));
    scope.value = E.copyScope;
    var ra = h('input', { class: 'in', type: 'number', min: 1, max: N(), value: E.rangeA || 2 }), rb = h('input', { class: 'in', type: 'number', min: 1, max: N(), value: E.rangeB || N() });
    var rr = h('div', { class: 'row', style: { marginTop: '6px', flexWrap: 'nowrap', display: scope.value === 'range' ? 'flex' : 'none' } }, ra, h('span', null, '–'), rb);
    scope.onchange = function () { E.copyScope = scope.value; rr.style.display = scope.value === 'range' ? 'flex' : 'none'; };
    ra.onchange = rb.onchange = function () { E.rangeA = +ra.value; E.rangeB = +rb.value; };
    var s2 = sec('Sayfalara çoğalt');
    s2.appendChild(h('div', { class: 'field' }, scope, rr));
    s2.appendChild(h('button', { class: 'btn primary', style: { width: '100%' }, html: I.copy + '<span>Sayfalara çoğalt</span>', onclick: function () { duplicate(it, scope.value, +ra.value, +rb.value); } }));
    s2.appendChild(h('p', { class: 'note', style: { margin: '8px 0 0' } }, 'Aynı konum ve hedefle seçilen sayfalara kopyalanır. Kopyalar bağlı kalır; birini düzenleyince hepsi güncellenir.'));
    P.appendChild(s2);
    // konum
    var s3 = sec('Konum (%)');
    var pos = h('div', { class: 'pos' });
    [['x', 'Sol'], ['y', 'Üst'], ['w', 'Genişlik'], ['h', 'Yükseklik']].forEach(function (k) {
      var x = h('input', { class: 'in', type: 'number', step: '0.1', value: (it[k[0]] * 100).toFixed(1) });
      x.onchange = function () { var v = clamp(parseFloat(x.value) / 100, 0, 1); if (isNaN(v)) return; apply(function (m) { m[k[0]] = v; if (m.x + m.w > 1) m.w = 1 - m.x; if (m.y + m.h > 1) m.h = 1 - m.y; }); drawItems(); };
      pos.appendChild(h('label', null, k[1], x));
    });
    s3.appendChild(pos);
    s3.appendChild(h('p', { class: 'note', style: { margin: '8px 0 0' } }, 'Ok tuşlarıyla kaydırın (Shift ile 10 kat). ', h('span', { class: 'kbd' }, 'Ctrl+C'), ' / ', h('span', { class: 'kbd' }, 'Ctrl+V'), ' ile başka sayfaya kopyalayın.'));
    P.appendChild(s3);
    // sil
    var s4 = sec('Sil');
    var r4 = h('div', { class: 'row' }, h('button', { class: 'btn sm danger', html: I.trash + '<span>' + (inGroup ? 'Bu sayfadan sil' : 'Sil') + '</span>', onclick: function () { removeItems([it]); } }));
    if (inGroup) r4.appendChild(h('button', { class: 'btn sm danger', html: I.trash + '<span>Tüm kopyaları sil (' + members.length + ')</span>', onclick: function () { removeItems(members); } }));
    s4.appendChild(r4);
    if (inGroup) s4.appendChild(h('button', { class: 'btn xs ghost', style: { marginTop: '8px' }, onclick: function () { pushUndo(); var g = it.group; delete it.group; var rest = E.d.items.filter(function (x) { return x.group === g; }); if (rest.length === 1) delete rest[0].group; changed(); drawInspector(); } }, 'Bu kopyayı gruptan ayır'));
    P.appendChild(s4);
  }
  function linkFields(box, it, apply) {
    box.appendChild(h('div', { class: 'lbl' }, 'Link türü'));
    var seg = h('div', { class: 'tseg', role: 'group', 'aria-label': 'Link türü', style: { marginBottom: '12px' } }, LINK_TYPES.map(function (t) {
      return h('button', { type: 'button', class: it.type === t.k ? 'on' : '', html: I[t.k] + '<span>' + t.label + '</span>', onclick: function () { E.lastType = t.k; apply(function (m) { m.type = t.k; }, { redraw: true }); } });
    }));
    box.appendChild(seg);
    if (it.type === 'page') {
      var sel = h('select', { class: 'in', 'data-focus': '' }, h('option', { value: '' }, 'Sayfa seçin…'));
      for (var i = 1; i <= N(); i++) sel.appendChild(h('option', { value: i }, 'Sayfa ' + i + (tocTitle(i) ? ' — ' + tocTitle(i) : '')));
      sel.value = it.target || '';
      sel.onchange = function () { apply(function (m) { m.target = parseInt(sel.value, 10) || undefined; }); drawItems(); };
      var pick = function (n) { sel.value = n; sel.onchange(); };
      var tocP = E.d.toc.find(function (x) { return /içindekiler|icindekiler|contents/.test(String(x.title).toLocaleLowerCase('tr')); });
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Gidilecek sayfa'), sel,
        h('div', { class: 'row', style: { marginTop: '6px', gap: '6px' } }, h('button', { class: 'btn xs', onclick: function () { pick(1); } }, 'Kapak'),
          tocP ? h('button', { class: 'btn xs', onclick: function () { pick(tocP.page); } }, 'İçindekiler') : null,
          h('button', { class: 'btn xs', onclick: function () { pick(N()); } }, 'Son sayfa'))));
    } else if (it.type === 'url') {
      var u = h('input', { class: 'in', 'data-focus': '', value: it.url || '', placeholder: 'https://www.ornek.com', inputmode: 'url' });
      u.onchange = function () { var v = u.value.trim(); if (v && !/^[a-z]+:\/\//i.test(v)) v = 'https://' + v; u.value = v; apply(function (m) { m.url = v; }); drawItems(); };
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Web adresi'), u, h('p', { class: 'note', style: { margin: '4px 0 0' } }, 'Yeni sekmede açılır.')));
    } else if (it.type === 'file') {
      fileField(box, it, apply, 'link', 'İndirilecek dosya', null);
    } else if (it.type === 'email') {
      var em = h('input', { class: 'in', 'data-focus': '', type: 'email', value: it.email || '', placeholder: 'ad@sirket.com' });
      em.onchange = function () { apply(function (m) { m.email = em.value.trim(); }); drawItems(); };
      var sb = h('input', { class: 'in', value: it.subject || '', placeholder: 'İsteğe bağlı' });
      sb.onchange = function () { apply(function (m) { m.subject = sb.value.trim() || undefined; }); };
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'E-posta adresi'), em));
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Konu'), sb));
    } else if (it.type === 'phone') {
      var ph = h('input', { class: 'in', 'data-focus': '', type: 'tel', value: it.phone || '', placeholder: '0850 000 00 00' });
      ph.onchange = function () { apply(function (m) { m.phone = ph.value.trim(); }); drawItems(); };
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Telefon'), ph));
    }
  }
  var ACCEPT = { link: null, video: '.mp4,.webm,.m4v,.mov,video/*', audio: '.mp3,.m4a,.wav,.ogg,audio/*', image: '.jpg,.jpeg,.png,.webp,.gif,image/*' };
  var EXT_OK = { link: null, video: /\.(mp4|webm|m4v|mov)$/i, audio: /\.(mp3|m4a|wav|ogg)$/i, image: /\.(jpe?g|png|webp|gif)$/i };
  function fileField(box, it, apply, kind, label, after) {
    var wrap = h('div', { class: 'field' }, h('label', { class: 'lbl' }, label));
    if (it.file) wrap.appendChild(h('div', { class: 'filechip' }, h('span', { html: I[kind === 'link' ? 'file' : kind] }), h('span', { class: 't' }, it.fileName || it.file), h('a', { href: E.book.files_url + it.file, target: '_blank', rel: 'noopener', class: 'note' }, 'aç')));
    var fin = h('input', { type: 'file', style: { display: 'none' }, accept: ACCEPT[kind] || (C.allowedExts || []).map(function (e) { return '.' + e; }).join(',') });
    var bar = h('i'), prog = h('div', { class: 'prog', style: { display: 'none' } }, bar);
    var btn = h('button', { class: 'btn sm', 'data-focus': '', html: I.up + '<span>' + (it.file ? 'Başka dosya yükle' : 'Bilgisayardan yükle') + '</span>', onclick: function () { fin.click(); } });
    fin.onchange = async function () {
      var f = fin.files[0]; if (!f) return;
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      if ((C.allowedExts || []).indexOf(ext) < 0 || (EXT_OK[kind] && !EXT_OK[kind].test(f.name))) { toast('Bu dosya türü yüklenemez: .' + ext, 'err'); return; }
      if (f.size > 500 * 1048576) { toast('Dosya 500 MB\'tan büyük olamaz.', 'err'); return; }
      if (f.size > 80 * 1048576) toast('Büyük dosya (' + fmtSize(f.size) + '): yükleme ve SCORM paketi büyür.');
      var path = 'files/' + uid().slice(0, 6) + '-' + safeFileName(f.name);
      btn.disabled = true; prog.style.display = '';
      try {
        await uploadFile(E.id, path, f, function (b, rec, tot) { bar.style.width = Math.round(rec / tot * 100) + '%'; });
        apply(function (m) { m.file = path; m.fileName = f.name; if (kind === 'video') m.src = 'file'; }, { redraw: true });
        drawItems();
        toast('Yüklendi: ' + f.name, 'ok');
      } catch (e) { toast('Yüklenemedi: ' + e.message, 'err'); btn.disabled = false; prog.style.display = 'none'; }
    };
    wrap.appendChild(h('div', { class: 'row' }, btn));
    wrap.appendChild(prog); wrap.appendChild(fin);
    var known = knownFiles(kind).filter(function (f) { return f.path !== it.file; });
    if (known.length) {
      var ks = h('select', { class: 'in', style: { marginTop: '8px' } }, h('option', { value: '' }, 'ya da daha önce yüklenen bir dosya…'), known.map(function (f) { return h('option', { value: f.path }, f.name); }));
      ks.onchange = function () { var f = known.find(function (x) { return x.path === ks.value; }); if (!f) return; apply(function (m) { m.file = f.path; m.fileName = f.name; if (kind === 'video') m.src = 'file'; }, { redraw: true }); drawItems(); };
      wrap.appendChild(ks);
    }
    if (after) wrap.appendChild(after);
    box.appendChild(wrap);
  }
  function radioOpt(name, on, title, sub, onpick) {
    var r = h('input', { type: 'radio', name: name, checked: on });
    var l = h('label', { class: 'ropt' + (on ? ' on' : '') }, r, h('span', null, h('b', null, title), h('span', null, sub)));
    r.onchange = onpick;
    return l;
  }
  function videoFields(box, it, apply) {
    var isFile = it.src === 'file';
    box.appendChild(h('div', { class: 'lbl' }, 'Kaynak'));
    box.appendChild(h('div', { class: 'tseg two media', style: { marginBottom: '12px' } },
      h('button', { type: 'button', class: !isFile ? 'on' : '', onclick: function () { if (isFile) apply(function (m) { m.src = m.vid ? (m._vsrc || 'youtube') : 'youtube'; }, { redraw: true }); } }, 'Web adresi'),
      h('button', { type: 'button', class: isFile ? 'on' : '', onclick: function () { if (!isFile) apply(function (m) { m.src = 'file'; }, { redraw: true }); } }, 'Dosya yükle (MP4)')));
    if (!isFile) {
      var u = h('input', { class: 'in', 'data-focus': '', value: it.url || (it.vid ? (it.src === 'vimeo' ? 'https://vimeo.com/' + it.vid : 'https://www.youtube.com/watch?v=' + it.vid) : ''), placeholder: 'https://www.youtube.com/watch?v=…' });
      var fb = h('p', { class: 'note', style: { margin: '4px 0 0' } });
      var check = function () { var r = parseVideoUrl(u.value); fb.textContent = u.value.trim() ? (r ? '✓ ' + (r.src === 'youtube' ? 'YouTube' : 'Vimeo') + ' videosu bulundu' : 'YouTube ya da Vimeo adresi tanınmadı') : 'YouTube ya da Vimeo video adresini yapıştırın.'; fb.className = 'note ' + (r ? 'ok' : (u.value.trim() ? 'warn' : '')); return r; };
      u.oninput = check;
      u.onchange = function () { var r = check(); apply(function (m) { m.url = u.value.trim(); if (r) { m.src = r.src; m.vid = r.vid; } else { delete m.vid; } }); drawItems(); };
      check();
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'YouTube ya da Vimeo adresi'), u, fb));
    } else fileField(box, it, apply, 'video', 'Video dosyası (MP4, WebM)', null);
    box.appendChild(h('div', { class: 'lbl' }, 'Okuyucu nasıl görsün?'));
    box.appendChild(radioOpt('vmode', it.mode !== 'popup', 'Sayfanın üzerinde oynat', 'Çizilen alanda oynatıcı görünür.', function () { apply(function (m) { m.mode = 'inline'; }, { redraw: true }); drawItems(); }));
    box.appendChild(radioOpt('vmode', it.mode === 'popup', 'Tıklayınca pencerede aç', 'Sayfada oynat simgesi; video büyük pencerede açılır.', function () { apply(function (m) { m.mode = 'popup'; m.autoplay = false; }, { redraw: true }); drawItems(); }));
    function cbx(key, label, def, disabled) { var c = h('input', { type: 'checkbox', checked: it[key] === undefined ? def : !!it[key], disabled: disabled }); c.onchange = function () { apply(function (m) { m[key] = c.checked; }); }; return h('label', { class: 'cbx', style: disabled ? { opacity: .5 } : null }, c, label); }
    box.appendChild(h('div', { style: { marginTop: '8px' } }, cbx('autoplay', 'Sayfa açılınca otomatik başlat (sessiz)', false, it.mode === 'popup'), cbx('loop', 'Sürekli tekrarla', false), cbx('controls', 'Oynatıcı kontrollerini göster', true)));
    box.appendChild(h('div', { class: 'callout info', style: { marginTop: '6px' } }, h('b', null, 'SCORM ve çevrimdışı paket: '), 'YouTube/Vimeo videoları internet bağlantısı ister. Yüklenen MP4 pakete gömülür ve internetsiz de oynar.'));
  }
  function audioFields(box, it, apply) {
    fileField(box, it, apply, 'audio', 'Ses dosyası (MP3, M4A, WAV)', null);
    box.appendChild(h('div', { class: 'lbl' }, 'Sayfada nasıl görünsün?'));
    box.appendChild(radioOpt('amode', it.mode !== 'area', 'Oynat düğmesi', 'Başlığıyla birlikte küçük bir düğme görünür.', function () { apply(function (m) { m.mode = 'button'; }, { redraw: true }); }));
    box.appendChild(radioOpt('amode', it.mode === 'area', 'Şeffaf alan', 'Görünmez; PDF\'teki bir simgeye tıklayınca çalar.', function () { apply(function (m) { m.mode = 'area'; }, { redraw: true }); }));
    box.appendChild(h('p', { class: 'note' }, 'Sayfa çevrilince ses durur.'));
  }
  function imageFields(box, it, apply) {
    fileField(box, it, apply, 'image', 'Görsel dosyası (JPG, PNG, WebP)', null);
    var shown = it.mode !== 'area';
    box.appendChild(h('div', { class: 'lbl' }, 'Sayfada nasıl görünsün?'));
    box.appendChild(radioOpt('imode', shown, 'Görseli sayfada göster', 'Çizilen alanın içine yerleşir.', function () { apply(function (m) { delete m.mode; }, { redraw: true }); drawItems(); drawInspector(); }));
    box.appendChild(radioOpt('imode', !shown, 'Şeffaf alan', 'Görünmez; PDF\'teki bir görsele tıklayınca büyük açılır.', function () { apply(function (m) { m.mode = 'area'; delete m.nozoom; }, { redraw: true }); drawItems(); drawInspector(); }));
    if (shown) {
      var fc = h('input', { type: 'checkbox', checked: it.fit === 'cover' }); fc.onchange = function () { apply(function (m) { if (fc.checked) m.fit = 'cover'; else delete m.fit; }, { redraw: true }); drawItems(); };
      box.appendChild(h('label', { class: 'cbx' }, fc, 'Alanı tamamen doldur (taşan kısım kırpılır)'));
      var zc = h('input', { type: 'checkbox', checked: !it.nozoom }); zc.onchange = function () { apply(function (m) { if (zc.checked) delete m.nozoom; else m.nozoom = true; }); drawInspector(); };
      box.appendChild(h('label', { class: 'cbx' }, zc, 'Tıklayınca büyük aç'));
    }
    if (!shown || !it.nozoom) {
      var cap = h('input', { class: 'in', value: it.caption || '', placeholder: 'Büyük görselin altında görünür' });
      cap.onchange = function () { apply(function (m) { m.caption = cap.value.trim() || undefined; }); };
      box.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Açıklama (isteğe bağlı)'), cap));
      var ic = h('input', { type: 'checkbox', checked: !!it.icon }); ic.onchange = function () { apply(function (m) { m.icon = ic.checked; }); };
      box.appendChild(h('label', { class: 'cbx' }, ic, 'Köşede "büyüt" simgesi göster'));
    }
  }
  function drawPageInfo(P) {
    var v = spreadOf(E.cur);
    var ls = E.d.items.filter(function (x) { return v.indexOf(x.page) >= 0; });
    var s = sec('Bu sayfalardaki öğeler (' + ls.length + ')');
    if (!ls.length) s.appendChild(h('p', { class: 'note', style: { margin: 0 } }, 'Henüz öğe yok. Soldan bir araç (Link, Video, Ses, Görsel) seçip sayfa üzerinde alan çizin.'));
    var list = h('div', { class: 'list' });
    ls.forEach(function (it) {
      var ok = itemValid(it, N());
      var ic = it.kind === 'link' ? (groupOf(it).length > 1 ? '<span style="color:var(--grp)">' + I.link + '</span>' : '<span style="color:var(--accent)">' + I.link + '</span>') : '<span style="color:var(--media)">' + I[it.kind] + '</span>';
      list.appendChild(h('button', { type: 'button', class: 'li' + (ok ? '' : ' bad'), onclick: function () { select(it.id); } }, h('span', { html: ic, style: { display: 'inline-flex' } }), h('span', { class: 't' }, itemLabel(it)), h('span', { class: 'm' }, 's. ' + (it.page + 1))));
    });
    s.appendChild(list); P.appendChild(s);
    var bad = E.d.items.filter(function (x) { return !itemValid(x, N()); });
    var cnt = { link: 0, video: 0, audio: 0, image: 0 }; E.d.items.forEach(function (x) { cnt[x.kind || 'link']++; });
    var s2 = sec('Doküman');
    s2.appendChild(h('p', { class: 'note', style: { margin: '0 0 6px' } }, N() + ' sayfa · ' + cnt.link + ' link · ' + cnt.video + ' video · ' + cnt.audio + ' ses · ' + cnt.image + ' görsel · ' + E.d.toc.length + ' içindekiler başlığı'));
    if (bad.length) {
      s2.appendChild(h('p', { class: 'note warn', style: { margin: '0 0 6px' } }, bad.length + ' öğe tamamlanmamış; yayınlanırken bunlar atlanır.'));
      s2.appendChild(h('button', { class: 'btn xs', onclick: function () { gotoPage(bad[0].page); select(bad[0].id); } }, 'İlk eksik öğeye git'));
    }
    P.appendChild(s2);
    var s3 = sec('Kısayollar');
    s3.appendChild(h('div', { class: 'note' },
      h('div', null, h('span', { class: 'kbd' }, 'Sürükle'), ' seçili araçla yeni alan'), h('div', null, h('span', { class: 'kbd' }, 'Del'), ' seçili öğeyi sil'),
      h('div', null, h('span', { class: 'kbd' }, 'Ctrl+C'), ' / ', h('span', { class: 'kbd' }, 'Ctrl+V'), ' öğeyi başka sayfaya kopyala'), h('div', null, h('span', { class: 'kbd' }, 'Ctrl+Z'), ' geri al'),
      h('div', null, h('span', { class: 'kbd' }, 'PgUp'), ' / ', h('span', { class: 'kbd' }, 'PgDn'), ' sayfa değiştir'), h('div', null, h('span', { class: 'kbd' }, 'V'), ' Seç aracı')));
    P.appendChild(s3);
  }
  function scopePages(scope, a, b) {
    var out = [];
    for (var i = 0; i < N(); i++) {
      var n = i + 1;
      if (scope === 'nocover' && n === 1) continue;
      if (scope === 'nofirstlast' && (n === 1 || n === N())) continue;
      if (scope === 'odd' && n % 2 === 0) continue;
      if (scope === 'even' && n % 2 === 1) continue;
      if (scope === 'range') { var lo = Math.min(a, b), hi = Math.max(a, b); if (n < lo || n > hi) continue; }
      out.push(i);
    }
    return out;
  }
  var COPY_SKIP = { id: 1, page: 1, group: 1, imported: 1 };
  function copyProps(from, to) { Object.keys(to).forEach(function (k) { if (!COPY_SKIP[k]) delete to[k]; }); Object.keys(from).forEach(function (k) { if (!COPY_SKIP[k]) to[k] = from[k]; }); }
  function duplicate(it, scope, a, b) {
    var pages = scopePages(scope, a, b).filter(function (p) { return p !== it.page; });
    if (!pages.length) return toast('Seçilen aralıkta başka sayfa yok');
    pushUndo();
    if (!it.group) it.group = uid();
    var added = 0, upd = 0;
    pages.forEach(function (p) {
      var ex = E.d.items.find(function (x) { return x.group === it.group && x.page === p; });
      if (ex) { copyProps(it, ex); upd++; }
      else { var c = { id: uid(), page: p, group: it.group }; copyProps(it, c); E.d.items.push(c); added++; }
    });
    changed(); drawInspector();
    toast(added + ' sayfaya eklendi' + (upd ? ', ' + upd + ' sayfada güncellendi' : '') + '. Geri almak için Ctrl+Z.', 'ok');
  }
  function removeItems(arr) {
    pushUndo();
    var ids = {}; arr.forEach(function (x) { ids[x.id] = true; });
    E.d.items = E.d.items.filter(function (x) { return !ids[x.id]; });
    var cnt = {}; E.d.items.forEach(function (x) { if (x.group) cnt[x.group] = (cnt[x.group] || 0) + 1; });
    E.d.items.forEach(function (x) { if (x.group && cnt[x.group] === 1) delete x.group; });
    E.sel = null; changed(); drawInspector();
    toast(arr.length > 1 ? arr.length + ' öğe silindi' : 'Silindi');
  }

  /* ---------- klavye ---------- */
  document.addEventListener('keydown', function (e) {
    if (!E || !E.active || $('.mbg') || $('.preview')) return;
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    var mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y' && !typing) { e.preventDefault(); redo(); return; }
    if (mod && k === 's') { e.preventDefault(); saveNow(); return; }
    if (mod && (e.key === '+' || e.key === '=')) { e.preventDefault(); zoomStep(1); return; }
    if (mod && (e.key === '-' || e.key === '_')) { e.preventDefault(); zoomStep(-1); return; }
    if (mod && e.key === '0') { e.preventDefault(); setZoom('fit'); return; }
    if (typing) return;
    if (!mod && (e.key === '+' || e.key === '=')) { zoomStep(1); return; }
    if (!mod && e.key === '-') { zoomStep(-1); return; }
    var it = itemById(E.sel);
    if (e.key === 'PageDown') { e.preventDefault(); stepSpread(1); }
    else if (e.key === 'PageUp') { e.preventDefault(); stepSpread(-1); }
    else if (e.key === 'Escape') { if (E.sel) select(null); else if (E.tool !== 'select') setTool('select'); }
    else if (!mod && k === 'v') setTool('select');
    else if ((e.key === 'Delete' || e.key === 'Backspace') && it) { e.preventDefault(); removeItems([it]); }
    else if (mod && k === 'c' && it) { E.clip = clone(it); toast('Öğe kopyalandı'); }
    else if (mod && k === 'v' && E.clip) {
      pushUndo(); var c = clone(E.clip); c.id = uid(); c.page = spreadOf(E.cur)[spreadOf(E.cur).length - 1]; delete c.group; delete c.imported;
      E.d.items.push(c); E.sel = c.id; changed(); drawInspector(); toast('Sayfa ' + (c.page + 1) + '\'e yapıştırıldı');
    }
    else if (it && e.key.indexOf('Arrow') === 0) {
      e.preventDefault();
      var ov = $('.ov[data-p="' + it.page + '"]', E.ui.spread); if (!ov) return;
      var r = ov.getBoundingClientRect(), st = e.shiftKey ? 10 : 1;
      if (!E._nudge) { pushUndo(); E._nudge = true; } clearTimeout(E._nudgeT); E._nudgeT = setTimeout(function () { E._nudge = false; }, 800);
      (it.group && E.syncGroup ? groupOf(it) : [it]).forEach(function (m) {
        if (e.key === 'ArrowLeft') m.x = clamp(m.x - st / r.width, 0, 1 - m.w);
        if (e.key === 'ArrowRight') m.x = clamp(m.x + st / r.width, 0, 1 - m.w);
        if (e.key === 'ArrowUp') m.y = clamp(m.y - st / r.height, 0, 1 - m.h);
        if (e.key === 'ArrowDown') m.y = clamp(m.y + st / r.height, 0, 1 - m.h);
      });
      changed();
    }
    else if (e.key === 'ArrowRight') stepSpread(1);
    else if (e.key === 'ArrowLeft') stepSpread(-1);
  });
  window.addEventListener('beforeunload', function (e) { if (E && E.active && (E.saving || JSON.stringify(E.d) !== E.lastSaved)) { saveNow(); e.preventDefault(); e.returnValue = ''; } });

  /* ---------- ayarlar ---------- */
  function openSettings() {
    var st = clone(E.d.settings), toc = clone(E.d.toc);
    var views = {}, tabsEl = h('div', { class: 'tabs' }), body = h('div', { class: 'mb' });
    function chk(key, title, sub) { var c = h('input', { type: 'checkbox', checked: !!st[key] }); c.onchange = function () { st[key] = c.checked; }; return h('label', { class: 'chk' }, c, h('span', null, h('b', null, title), sub ? h('small', null, sub) : null)); }
    var pv = h('div', { class: 'pvmini' }, h('div', { class: 'bk2' }, h('span'), h('span')));
    var sws = h('div', { class: 'swatches' });
    function paint() { pv.style.background = st.bg || BGS[0][0]; $$('.sw', sws).forEach(function (x) { x.classList.toggle('on', x.dataset.k === st.bg); }); }
    BGS.forEach(function (b) { var x = h('button', { type: 'button', class: 'sw', 'data-k': b[0], title: b[1], 'aria-label': b[1], style: { background: b[0] } }); x.onclick = function () { st.bg = b[0]; paint(); }; sws.appendChild(x); });
    var col = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(st.bg) ? st.bg : '#1e293b', style: { width: '40px', height: '40px', border: '1px solid var(--line2)', borderRadius: '9px', padding: '2px', background: '#fff' } });
    col.oninput = function () { st.bg = col.value; paint(); };
    sws.appendChild(h('label', { class: 'row', style: { gap: '6px', fontSize: '13px' } }, col, 'Özel renk'));
    var q = h('select', { class: 'in', style: { maxWidth: '360px' } }, h('option', { value: 'standard' }, 'Standart · 1400 px (en küçük)'), h('option', { value: 'high' }, 'Yüksek · 2000 px (önerilen)'), h('option', { value: 'max' }, 'Çok yüksek · 2800 px (yoğun metin)'));
    q.value = st.quality; q.onchange = function () { st.quality = q.value; };
    views.gor = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '24px' } },
      h('div', { style: { flex: '1 1 340px', minWidth: 0 } }, h('div', { class: 'lbl' }, 'Arka plan'), h('div', { style: { marginBottom: '16px' } }, sws),
        chk('showCover', 'Kapak tek sayfa', 'İlk sayfa kitap kapağı gibi ortada tek başına açılır.'), chk('singlePage', 'Her zaman tek sayfa göster', 'Kapalıyken geniş ekranda çift, mobilde tek sayfa.'),
        chk('sound', 'Sayfa çevirme sesi'), chk('linkHover', 'Linklerin üzerine gelince hafif vurgu', 'Kapalıyken link alanları tamamen görünmez.'),
        h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Sayfa görüntü kalitesi'), q, h('p', { class: 'note', style: { margin: '4px 0 0' } }, 'Kaliteyi değiştirirseniz yayınlarken sayfalar yeniden işlenir.'))),
      h('div', { style: { flex: '0 1 300px', minWidth: '240px' } }, h('div', { class: 'lbl' }, 'Önizleme'), pv));
    var tocBox = h('div');
    function drawToc() {
      tocBox.innerHTML = '';
      tocBox.appendChild(h('p', { class: 'note', style: { margin: '0 0 10px' } }, 'Okuyucunun içindekiler menüsünde görünür. Boşsa menü gösterilmez.'));
      toc.forEach(function (t, i) {
        var ti = h('input', { class: 'in', value: t.title, 'aria-label': 'Başlık' }); ti.oninput = function () { t.title = ti.value; };
        var pi = h('input', { class: 'in', type: 'number', min: 1, max: N(), value: t.page, style: { width: '64px' }, 'aria-label': 'Sayfa' }); pi.onchange = function () { t.page = clamp(parseInt(pi.value, 10) || 1, 1, N()); };
        var lv = h('select', { class: 'in', style: { width: '110px' }, 'aria-label': 'Seviye' }, h('option', { value: 0 }, 'Başlık'), h('option', { value: 1 }, 'Alt başlık'), h('option', { value: 2 }, 'Alt-alt')); lv.value = t.level || 0; lv.onchange = function () { t.level = +lv.value; };
        tocBox.appendChild(h('div', { class: 'toc-row', style: { paddingLeft: (t.level || 0) * 14 + 'px' } },
          h('button', { class: 'icon-btn', 'aria-label': 'Yukarı', disabled: i === 0, html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>', onclick: function () { var x = toc.splice(i, 1)[0]; toc.splice(i - 1, 0, x); drawToc(); } }),
          ti, pi, lv, h('button', { class: 'icon-btn', 'aria-label': 'Sil', html: I.trash, onclick: function () { toc.splice(i, 1); drawToc(); } })));
      });
      tocBox.appendChild(h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn sm', onclick: function () { toc.push({ title: 'Yeni başlık', page: E.cur + 1, level: 0 }); drawToc(); } }, '+ Başlık ekle (sayfa ' + (E.cur + 1) + ')'),
        h('button', { class: 'btn sm ghost', onclick: async function () { toc = await readOutline(E.pdf); drawToc(); toast(toc.length ? toc.length + ' başlık PDF\'ten alındı' : 'PDF\'te içindekiler bulunamadı'); } }, 'PDF\'ten yeniden al'),
        h('button', { class: 'btn sm ghost', onclick: function () { toc.sort(function (a, b) { return a.page - b.page; }); drawToc(); } }, 'Sayfaya göre sırala')));
    }
    drawToc();
    views.toc = tocBox;
    var cm = h('select', { class: 'in' }, h('option', { value: 'last' }, 'Son sayfaya ulaşınca'), h('option', { value: 'percent' }, 'Sayfaların belirli yüzdesi görülünce'), h('option', { value: 'open' }, 'Açılır açılmaz'));
    cm.value = st.completion.mode;
    var pc = h('input', { class: 'in', type: 'number', min: 1, max: 100, value: st.completion.percent || 80 });
    var pcRow = h('div', { class: 'field', style: { display: cm.value === 'percent' ? '' : 'none' } }, h('label', { class: 'lbl' }, 'Gereken yüzde'), pc);
    cm.onchange = function () { st.completion.mode = cm.value; pcRow.style.display = cm.value === 'percent' ? '' : 'none'; };
    pc.onchange = function () { st.completion.percent = clamp(parseInt(pc.value, 10) || 80, 1, 100); };
    views.pay = h('div', null, chk('noindex', 'Arama motorlarından gizle', 'Google vb. bu flipbook\'u listelemez.'),
      h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Herkese açık adres'), h('input', { class: 'in mono', readonly: true, value: E.book.url }), h('p', { class: 'note', style: { margin: '4px 0 0' } }, 'Adres değiştirilemez; böylece paylaşılmış linkler ve gömülü kopyalar hep çalışır.')),
      h('h4', { style: { margin: '18px 0 8px', fontSize: '14px' } }, 'SCORM'), h('div', { class: 'field' }, h('label', { class: 'lbl' }, 'Tamamlanma kuralı (varsayılan)'), cm), pcRow);
    var tabDefs = [['gor', 'Görünüm'], ['toc', 'İçindekiler'], ['pay', 'Paylaşım ve SCORM']];
    function show(k) { tabDefs.forEach(function (t) { views[t[0]].style.display = t[0] === k ? '' : 'none'; }); $$('button', tabsEl).forEach(function (b) { b.classList.toggle('on', b.dataset.k === k); }); }
    tabDefs.forEach(function (t) { tabsEl.appendChild(h('button', { type: 'button', 'data-k': t[0], onclick: function () { show(t[0]); } }, t[1])); body.appendChild(views[t[0]]); });
    show('gor'); paint();
    var md = modal('Flipbook ayarları', body, h('div', { class: 'mf' }, h('span', { class: 'note grow' }, 'Ayarlar taslağa kaydedilir; yayınlayınca herkese açık linke yansır.'),
      h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Vazgeç'),
      h('button', { class: 'btn primary', onclick: function () { pushUndo(); E.d.settings = st; E.d.toc = toc.filter(function (t) { return t.title.trim(); }); md.close(); gotoPage(E.cur, true); changed(); toast('Ayarlar taslağa kaydedildi', 'ok'); } }, 'Taslağa kaydet')), { cls: 'w10', tabs: tabsEl });
  }

  /* ---------- PDF'i değiştir ---------- */
  async function grayThumb(pdf, i) {
    var r = await renderCanvas(pdf, i, 72), c = r.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return { px: new Uint8Array(d), w: c.width, h: c.height };
  }
  function openReplace() {
    var body = h('div', { class: 'mb' }), foot = h('div', { class: 'mf' }), S = null, locked = false;
    var md = modal('PDF\'in yeni sürümünü yükle', body, foot, { cls: 'w8', onClose: function () { if (locked) { toast('Yükleme sürüyor, lütfen bekleyin.'); return false; } if (S && S.pdf) try { S.pdf.destroy(); } catch (e) { } } });
    function pickStep() {
      body.innerHTML = ''; foot.innerHTML = '';
      var input = h('input', { type: 'file', accept: 'application/pdf,.pdf', style: { display: 'none' } });
      var drop = h('div', { class: 'drop' }, h('div', { class: 'ic', html: I.pdf }), h('h3', null, 'Yeni PDF sürümünü seçin'), h('p', { class: 'muted', style: { margin: '0 0 16px' } }, 'Linkler, videolar ve diğer öğeler korunur. Yayınlayana kadar herkese açık link eski sürümü göstermeye devam eder.'), h('button', { class: 'btn primary', onclick: function () { input.click(); } }, 'PDF seç'), input);
      input.onchange = function () { if (input.files[0]) analyze(input.files[0]); };
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) analyze(f); });
      body.appendChild(drop);
    }
    async function analyze(file) {
      body.innerHTML = ''; var lab = h('p', null, 'Yeni sürüm inceleniyor…'), bar = h('i'); body.appendChild(lab); body.appendChild(h('div', { class: 'prog' }, bar));
      BG.start();
      try {
        var head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        if (!(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) throw new Error('Bu dosya bir PDF değil.');
        var bytes = await file.arrayBuffer();
        var pdf = await openPdf(bytes);
        S = { file: file, bytes: bytes, pdf: pdf, n: pdf.numPages, sizes: await pdfSizes(pdf), oldG: {}, newG: {} };
        S.withItems = []; E.d.items.forEach(function (it) { if (S.withItems.indexOf(it.page) < 0) S.withItems.push(it.page); });
        S.withItems.sort(function (a, b) { return a - b; });
        S.changed = await changedPages(function (p) { return p; }, function (f) { bar.style.width = Math.round(f * 100) + '%'; BG.progress(f); });
        S.cover = (await renderCanvas(pdf, 0, 120)).canvas.toDataURL('image/jpeg', 0.8);
        BG.end('✓ Hazır');
        summary();
      } catch (e) { BG.end('⚠ Hata'); toast('PDF açılamadı: ' + e.message, 'err'); pickStep(); }
    }
    async function changedPages(mapFn, onProg) {
      var out = [];
      for (var k = 0; k < S.withItems.length; k++) {
        var p = S.withItems[k], np = mapFn(p);
        if (np < 0 || np >= S.n) continue;
        var a = S.oldG[p] || (S.oldG[p] = await grayThumb(E.pdf, p)), b = S.newG[np] || (S.newG[np] = await grayThumb(S.pdf, np)), diff = 0;
        if (Math.abs(a.w / a.h - b.w / b.h) > 0.02 || a.px.length !== b.px.length) diff = 1;
        else {
          var bad = 0, tot = a.px.length / 4;
          for (var j = 0; j < a.px.length; j += 4) { if (Math.max(Math.abs(a.px[j] - b.px[j]), Math.abs(a.px[j + 1] - b.px[j + 1]), Math.abs(a.px[j + 2] - b.px[j + 2])) > 48) bad++; }
          diff = bad / tot;
        }
        if (diff > 0.015) out.push(np);
        if (onProg) onProg((k + 1) / S.withItems.length);
      }
      return out;
    }
    function summary() {
      body.innerHTML = ''; foot.innerHTML = '';
      var oldN = N(), map = { mode: 'same', from: Math.min(oldN, S.n), by: S.n - oldN || 1 };
      var cover0 = E.thumbs.get(0);
      body.appendChild(h('div', { class: 'row', style: { gap: '14px' } },
        h('div', { class: 'row grow', style: { flex: '1 1 240px', border: '1px solid var(--line)', borderRadius: '10px', padding: '12px', flexWrap: 'nowrap' } }, cover0 ? h('img', { src: cover0, alt: '', style: { width: '54px', borderRadius: '3px', boxShadow: '0 1px 3px rgba(0,0,0,.2)' } }) : null,
          h('div', null, h('div', { class: 'note' }, 'Şu anki sürüm'), h('b', null, E.d.pdf.name || 'Yayındaki PDF'), h('div', { class: 'note' }, oldN + ' sayfa'))),
        h('span', { class: 'muted' }, '→'),
        h('div', { class: 'row grow', style: { flex: '1 1 240px', border: '1.5px solid var(--accent)', background: '#F7F9FF', borderRadius: '10px', padding: '12px', flexWrap: 'nowrap' } }, h('img', { src: S.cover, alt: '', style: { width: '54px', borderRadius: '3px', boxShadow: '0 1px 3px rgba(0,0,0,.2)' } }),
          h('div', null, h('div', { class: 'note', style: { color: 'var(--accent-2)', fontWeight: 600 } }, 'Yeni sürüm'), h('b', null, S.file.name), h('div', { class: 'note' }, S.n + ' sayfa · ' + fmtSize(S.file.size))))));
      var list = h('ul', { class: 'chg' });
      body.appendChild(h('div', null, h('h3', { style: { margin: '0 0 4px', fontSize: '14.5px' } }, 'Ne olacak?'), list));
      var fs = h('div');
      function compute() {
        list.innerHTML = '';
        var keep = 0, lost = 0;
        E.d.items.forEach(function (it) { var np = mapPage(it.page); if (np >= 0 && np < S.n) keep++; else lost++; });
        function li(ic, t, s) { list.appendChild(h('li', null, h('span', { html: I[ic] }), h('span', null, h('b', null, t), s ? h('span', { class: 's' }, s) : null))); }
        li('check', keep + ' öğe korunuyor', map.mode === 'same' ? 'Aynı sayfa numaralarında kalır.' : 'Sayfa ' + map.from + ' ve sonrası ' + Math.abs(map.by) + ' sayfa ' + (map.by > 0 ? 'ileri' : 'geri') + ' kayar.');
        if (S.n > oldN) li('addc', (S.n - oldN) + ' yeni sayfa', 'Bu sayfalarda henüz öğe yok.');
        if (S.n < oldN) li('warn', (oldN - S.n) + ' sayfa azaldı', 'Artık olmayan sayfalardaki ' + lost + ' öğe kaldırılır.');
        else if (lost) li('warn', lost + ' öğe kaldırılacak', 'Kaydırma sonrası sayfa dışında kalıyorlar.');
        var chLi = h('li', null, h('span', { html: I.info, style: { color: 'var(--muted)' } }), h('span', null, h('b', null, 'Sayfa içerikleri karşılaştırılıyor…')));
        list.appendChild(chLi);
        var token = (compute.t = (compute.t || 0) + 1);
        changedPages(mapPage).then(function (ch) {
          if (token !== compute.t) return;
          chLi.remove();
          if (ch.length) li('warn', ch.length + ' sayfanın içeriği belirgin şekilde değişmiş: ' + ch.slice(0, 8).map(function (p) { return p + 1; }).join(', ') + (ch.length > 8 ? '…' : ''), 'Bu sayfalardaki öğelerin yeri kaymış olabilir; yayınlamadan önce kontrol edin.');
          else li('check', 'Öğe bulunan sayfaların içeriği yeni sürümde de aynı görünüyor');
        });
      }
      function mapPage(p) { if (map.mode === 'same') return p; return p >= map.from - 1 ? p + map.by : p; }
      var fromIn = h('input', { class: 'in', type: 'number', min: 1, max: oldN, value: map.from, style: { width: '64px', height: '32px' } });
      var bySel = h('select', { class: 'in', style: { width: 'auto', height: '32px' } }, [-3, -2, -1, 1, 2, 3].map(function (v) { return h('option', { value: v }, Math.abs(v) + ' sayfa ' + (v > 0 ? 'ileri' : 'geri')); }));
      bySel.value = clamp(map.by, -3, 3) || 1;
      fromIn.onchange = function () { map.from = clamp(parseInt(fromIn.value, 10) || 1, 1, oldN); compute(); };
      bySel.onchange = function () { map.by = +bySel.value; compute(); };
      var o1 = radioOpt('map', true, 'Aynı sayfa numaraları (önerilen)', 'Sayfa 4\'teki öğeler yeni PDF\'in 4. sayfasında kalır.', function () { map.mode = 'same'; o1.classList.add('on'); o2.classList.remove('on'); compute(); });
      var o2 = radioOpt('map', false, 'Araya sayfa eklendi ya da çıkarıldı', '', function () { map.mode = 'shift'; o2.classList.add('on'); o1.classList.remove('on'); compute(); });
      $('span span', o2).appendChild(h('span', { class: 'row', style: { marginTop: '6px', gap: '6px', color: 'var(--soft)', fontSize: '13px' } }, 'Sayfa', fromIn, 've sonrasını', bySel, 'kaydır'));
      [o1, o2].forEach(function (o) { o.classList.remove('on'); o.style.borderColor = ''; });
      o1.classList.add('on');
      fs.appendChild(h('h3', { style: { margin: '0 0 8px', fontSize: '14.5px' } }, 'Sayfa eşleştirme')); fs.appendChild(o1); fs.appendChild(o2);
      body.appendChild(fs);
      body.appendChild(h('div', { class: 'callout info' }, 'Yeni sürüm önce taslağa alınır. Siz yayınlayana kadar herkese açık link eski sürümü göstermeye devam eder; adres değişmez.'));
      compute();
      var go = h('button', { class: 'btn primary' }, 'Yeni sürümü taslağa al');
      foot.appendChild(h('span', { class: 'sp' }));
      foot.appendChild(h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Vazgeç'));
      foot.appendChild(go);
      go.onclick = async function () {
        locked = true; md.setLocked(true); go.disabled = true;
        var bar = h('i'), lab = h('div', { class: 'note' }, 'Yükleniyor…');
        body.appendChild(h('div', null, h('div', { class: 'prog' }, bar), lab));
        try {
          await uploadFile(E.id, 'draft/source.pdf', new Blob([S.bytes], { type: 'application/pdf' }), function (b, rec, tot) { bar.style.width = Math.round(rec / tot * 100) + '%'; lab.textContent = fmtSize(rec) + ' / ' + fmtSize(tot); });
          // öğeleri yeni sayfalara taşı
          var mapT = function (p) { return mapPage(p - 1) + 1; };
          E.d.items = E.d.items.map(function (it) { var c = clone(it); c.page = mapPage(it.page); if (c.kind === 'link' && c.type === 'page' && c.target && map.mode !== 'same') c.target = mapT(c.target); return c; }).filter(function (it) { return it.page >= 0 && it.page < S.n; });
          if (map.mode !== 'same') E.d.toc = E.d.toc.map(function (t) { return Object.assign({}, t, { page: mapT(t.page) }); });
          E.d.toc = E.d.toc.filter(function (t) { return t.page >= 1 && t.page <= S.n; });
          E.d.pdf = { rev: Math.max(E.pub.pdf.rev || 0, E.d.pdf.rev || 0) + 1, name: S.file.name, pages: S.n, sizes: S.sizes, pending: true };
          try { E.pdf.destroy(); } catch (e) { }
          E.pdf = S.pdf; E.bytes = S.bytes; E.numPages = S.n; E.sizes = S.sizes; S = null;
          E.thumbs.forEach(function (u) { URL.revokeObjectURL(u); }); E.thumbs.clear();
          E.pages.forEach(function (u) { URL.revokeObjectURL(u); }); E.pages.clear();
          E.undo = []; E.redo = []; E.sel = null; E.pvCache = null;
          locked = false; md.setLocked(false); md.close();
          await saveNow();
          buildEditor();
          changed({ noRedraw: true });
          toast('Yeni PDF sürümü taslağa alındı. Kontrol edip yayınlayın.', 'ok');
        } catch (e) { locked = false; md.setLocked(false); go.disabled = false; lab.textContent = 'Hata: ' + e.message; }
      };
    }
    pickStep();
  }

  /* ---------- sayfaları düzenle (sırala / ekle / sil) ---------- */
  function loadPdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (loadPdfLib.p) return loadPdfLib.p;
    loadPdfLib.p = new Promise(function (res, rej) {
      function tryLoad(src, cross, next) {
        var sc = document.createElement('script'); sc.src = src; sc.integrity = C.pdfLibSri; if (cross) sc.crossOrigin = 'anonymous';
        sc.onload = function () { if (window.PDFLib) res(window.PDFLib); else if (next) next(); else rej(new Error('pdf-lib yüklenemedi')); };
        sc.onerror = function () { sc.remove(); if (next) next(); else rej(new Error('Sayfa düzenleme kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.')); };
        document.head.appendChild(sc);
      }
      var cdn = function () { tryLoad(C.pdfLibCdn, true, null); };
      if (C.pdfLib) tryLoad(C.pdfLib, false, cdn); else cdn();
    });
    loadPdfLib.p.catch(function () { loadPdfLib.p = null; });
    return loadPdfLib.p;
  }
  function openPages() {
    var P = { list: [], sel: -1, docs: [], drag: null }, locked = false, urls = [];
    for (var i = 0; i < N(); i++) P.list.push({ k: 'o', i: i, w: E.sizes[i].w, h: E.sizes[i].h });
    var body = h('div', { class: 'mb pgx' }), foot = h('div', { class: 'mf' });
    var md = modal('Sayfaları düzenle', body, foot, { cls: 'w10', sub: 'Sürükleyip bırakarak sıralayın; yeni sayfalar seçili sayfanın arkasına eklenir.', onClose: function () {
      if (locked) { toast('İşlem sürüyor, lütfen bekleyin.'); return false; }
      urls.forEach(function (u) { URL.revokeObjectURL(u); }); P.docs.forEach(function (d) { try { d.pdf.destroy(); } catch (e) { } });
    } });
    loadPdfLib().catch(function () { });
    var pdfIn = h('input', { type: 'file', accept: 'application/pdf,.pdf', style: { display: 'none' } });
    var imgIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, style: { display: 'none' } });
    var info = h('span', { class: 'note' });
    var bar = h('div', { class: 'pgx-bar' },
      h('button', { class: 'btn sm', html: I.plus + '<span>Boş sayfa</span>', onclick: function () { var b = baseSize(); insert([{ k: 'b', w: b.w, h: b.h }]); } }),
      h('button', { class: 'btn sm', html: I.pdf + '<span>PDF\'ten sayfa ekle</span>', onclick: function () { pdfIn.click(); } }),
      h('button', { class: 'btn sm', html: I.image + '<span>Görsel ekle</span>', onclick: function () { imgIn.click(); } }),
      h('span', { class: 'sp' }), info, pdfIn, imgIn);
    var grid = h('div', { class: 'pgx-grid' });
    body.appendChild(bar); body.appendChild(grid);
    function baseSize() { var e = P.list[P.sel >= 0 ? P.sel : 0] || { w: E.sizes[0].w, h: E.sizes[0].h }; return { w: e.w, h: e.h }; }
    function insert(arr) {
      var at = P.sel >= 0 ? P.sel + 1 : P.list.length;
      P.list.splice.apply(P.list, [at, 0].concat(arr));
      P.sel = at + arr.length - 1; draw();
      var c = grid.children[P.sel]; if (c) c.scrollIntoView({ block: 'nearest' });
    }
    pdfIn.onchange = async function () {
      var f = pdfIn.files[0]; pdfIn.value = ''; if (!f) return;
      try {
        var bytes = await f.arrayBuffer(), head = new Uint8Array(bytes.slice(0, 5));
        if (!(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) throw new Error('Bu dosya bir PDF değil.');
        var pdf = await openPdf(bytes), sizes = await pdfSizes(pdf), di = P.docs.length;
        P.docs.push({ name: f.name, bytes: bytes, pdf: pdf });
        insert(sizes.map(function (sz, k) { return { k: 'p', d: di, i: k, w: sz.w, h: sz.h }; }));
        toast(f.name + ': ' + sizes.length + ' sayfa eklendi', 'ok');
      } catch (e) { toast('PDF eklenemedi: ' + e.message, 'err'); }
    };
    imgIn.onchange = async function () {
      var files = Array.prototype.slice.call(imgIn.files); imgIn.value = ''; if (!files.length) return;
      var b = baseSize(), add = [];
      for (var k = 0; k < files.length; k++) {
        try {
          var bmp = await createImageBitmap(files[k]);
          var c = document.createElement('canvas'), sc = Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
          c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
          var jpg = await toBlob(c, 'image/jpeg', 0.92); var u = URL.createObjectURL(jpg); urls.push(u);
          add.push({ k: 'img', blob: jpg, iw: c.width, ih: c.height, thumb: u, w: b.w, h: b.h, name: files[k].name });
        } catch (e) { toast(files[k].name + ' okunamadı', 'err'); }
      }
      if (add.length) insert(add);
    };
    function srcLabel(e, pos) {
      if (e.k === 'o') return e.i !== pos ? 'eski ' + (e.i + 1) : '';
      if (e.k === 'b') return 'Boş sayfa';
      if (e.k === 'img') return 'Görsel';
      return 'Yeni · ' + P.docs[e.d].name.replace(/\.pdf$/i, '').slice(0, 18);
    }
    async function thumbOf(e) {
      if (e.thumb) return e.thumb;
      if (e.k === 'o' && E.thumbs.get(e.i)) return (e.thumb = E.thumbs.get(e.i));
      var doc = e.k === 'o' ? E.pdf : e.k === 'p' ? P.docs[e.d].pdf : null; if (!doc) return '';
      var r = await renderCanvas(doc, e.i, 200), bl = await toBlob(r.canvas, 'image/jpeg', 0.8), u = URL.createObjectURL(bl);
      if (e.k === 'o') E.thumbs.set(e.i, u); else urls.push(u);
      return (e.thumb = u);
    }
    function move(from, to) {
      if (to < 0 || to > P.list.length || from === to || from + 1 === to) return;
      var e = P.list.splice(from, 1)[0]; if (to > from) to--;
      P.list.splice(to, 0, e); P.sel = to; draw();
    }
    function draw() {
      grid.innerHTML = '';
      var del = 0, nw = 0, mv = 0, seen = {};
      P.list.forEach(function (e, pos) {
        if (e.k === 'o') { seen[e.i] = 1; if (e.i !== pos) mv++; } else nw++;
        var cnt = e.k === 'o' ? pageItems(e.i).length : 0;
        var im = h('img', { alt: '', draggable: 'false' });
        var pic = h('div', { class: 'pgx-pic' + (e.k === 'b' ? ' blank' : ''), style: { aspectRatio: e.w + ' / ' + e.h } }, e.k === 'b' ? null : im);
        var card = h('div', { class: 'pgx-c' + (pos === P.sel ? ' sel' : '') + (e.k !== 'o' ? ' new' : ''), draggable: 'true', tabindex: '0', 'data-pos': pos, title: 'Sayfa ' + (pos + 1) },
          pic,
          h('div', { class: 'pgx-meta' }, h('b', null, String(pos + 1)), h('span', { class: 'src' }, srcLabel(e, pos)), cnt ? h('span', { class: 'cnt', title: cnt + ' öğe (link, medya) sayfayla birlikte taşınır' }, String(cnt)) : null),
          h('div', { class: 'pgx-act' },
            h('button', { type: 'button', title: 'Sola taşı', 'aria-label': 'Sola taşı', html: I.prev, onclick: function (ev) { ev.stopPropagation(); move(pos, pos - 1); } }),
            h('button', { type: 'button', title: 'Sağa taşı', 'aria-label': 'Sağa taşı', html: I.next, onclick: function (ev) { ev.stopPropagation(); move(pos, pos + 2); } }),
            h('button', { type: 'button', class: 'dz', title: 'Sayfayı kaldır', 'aria-label': 'Sayfayı kaldır', html: I.trash, onclick: function (ev) {
              ev.stopPropagation();
              if (P.list.length <= 1) return toast('En az bir sayfa kalmalı', 'err');
              P.list.splice(pos, 1); if (P.sel >= P.list.length) P.sel = P.list.length - 1; draw();
            } })));
        card.onclick = function () { P.sel = pos; $$('.pgx-c', grid).forEach(function (c, k) { c.classList.toggle('sel', k === pos); }); };
        card.onkeydown = function (ev) { if (ev.key === 'ArrowLeft' && ev.altKey) move(pos, pos - 1); else if (ev.key === 'ArrowRight' && ev.altKey) move(pos, pos + 2); else if (ev.key === 'Delete' && P.list.length > 1) { P.list.splice(pos, 1); draw(); } };
        card.addEventListener('dragstart', function (ev) { P.drag = pos; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(pos)); card.classList.add('dragging'); });
        card.addEventListener('dragend', function () { P.drag = null; card.classList.remove('dragging'); $$('.pgx-c', grid).forEach(function (c) { c.classList.remove('ins-l', 'ins-r'); }); });
        card.addEventListener('dragover', function (ev) {
          if (P.drag == null) return; ev.preventDefault();
          var r = card.getBoundingClientRect(), right = ev.clientX > r.left + r.width / 2;
          $$('.pgx-c', grid).forEach(function (c) { if (c !== card) c.classList.remove('ins-l', 'ins-r'); });
          card.classList.toggle('ins-r', right); card.classList.toggle('ins-l', !right);
        });
        card.addEventListener('dragleave', function () { card.classList.remove('ins-l', 'ins-r'); });
        card.addEventListener('drop', function (ev) {
          ev.preventDefault(); if (P.drag == null) return;
          var r = card.getBoundingClientRect(), right = ev.clientX > r.left + r.width / 2;
          move(P.drag, pos + (right ? 1 : 0));
        });
        grid.appendChild(card);
        thumbOf(e).then(function (u) { if (u) im.src = u; });
      });
      for (var k = 0; k < N(); k++) if (!seen[k]) del++;
      var parts = [P.list.length + ' sayfa'];
      if (mv) parts.push(mv + ' yer değiştirdi'); if (nw) parts.push(nw + ' yeni'); if (del) parts.push(del + ' kaldırıldı');
      info.textContent = parts.join(' · ');
      var lostItems = E.d.items.filter(function (it) { return !seen[it.page]; }).length;
      apply.disabled = !(mv || nw || del) && P.list.length === N();
      warn.textContent = lostItems ? 'Kaldırılan sayfalardaki ' + lostItems + ' öğe (link, medya) de silinecek.' : '';
    }
    var warn = h('span', { class: 'note warn' });
    var apply = h('button', { class: 'btn primary' }, 'Değişiklikleri uygula');
    foot.appendChild(warn); foot.appendChild(h('span', { class: 'sp' }));
    foot.appendChild(h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Vazgeç'));
    foot.appendChild(apply);
    apply.onclick = async function () {
      locked = true; md.setLocked(true); apply.disabled = true;
      var pbar = h('i'), lab = h('span', { class: 'note' }, 'Yeni sayfa düzeni hazırlanıyor…');
      foot.insertBefore(h('div', { class: 'prog', style: { width: '160px' } }, pbar), warn); warn.replaceWith(lab);
      try {
        var lib = await loadPdfLib();
        var out = await lib.PDFDocument.create();
        // Kaynak belgelerden yalnızca kullanılan sayfaları bir kez kopyala.
        async function copier(bytes, idxs) {
          var src = await lib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
          var uniq = idxs.filter(function (v, k, a) { return a.indexOf(v) === k; });
          var pages = await out.copyPages(src, uniq), m = {};
          uniq.forEach(function (v, k) { m[v] = pages[k]; });
          return m;
        }
        var origIdx = P.list.filter(function (e) { return e.k === 'o'; }).map(function (e) { return e.i; });
        var origPages = origIdx.length ? await copier(E.bytes, origIdx) : {};
        var docPages = {};
        for (var d = 0; d < P.docs.length; d++) {
          var used = P.list.filter(function (e) { return e.k === 'p' && e.d === d; }).map(function (e) { return e.i; });
          if (used.length) docPages[d] = await copier(P.docs[d].bytes, used);
        }
        pbar.style.width = '30%';
        var map = {};
        for (var pos = 0; pos < P.list.length; pos++) {
          var e = P.list[pos];
          if (e.k === 'o') { out.addPage(origPages[e.i]); map[e.i] = pos; }
          else if (e.k === 'p') out.addPage(docPages[e.d][e.i]);
          else if (e.k === 'b') out.addPage([e.w, e.h]);
          else if (e.k === 'img') {
            var pg = out.addPage([e.w, e.h]), img = await out.embedJpg(new Uint8Array(await e.blob.arrayBuffer()));
            var sc = Math.min(e.w / e.iw, e.h / e.ih), iw = e.iw * sc, ih = e.ih * sc;
            pg.drawImage(img, { x: (e.w - iw) / 2, y: (e.h - ih) / 2, width: iw, height: ih });
          }
        }
        var bytes = (await out.save({ useObjectStreams: true })).buffer;
        pbar.style.width = '45%'; lab.textContent = 'Yükleniyor…';
        await uploadFile(E.id, 'draft/source.pdf', new Blob([bytes], { type: 'application/pdf' }), function (b, rec, tot) { pbar.style.width = Math.round(45 + rec / tot * 50) + '%'; lab.textContent = 'Yükleniyor: ' + fmtSize(rec) + ' / ' + fmtSize(tot); });
        var pdf = await openPdf(bytes), sizes = await pdfSizes(pdf), n = pdf.numPages;
        var tgt = function (t) { var np = map[t - 1]; return np == null ? undefined : np + 1; };
        E.d.items = E.d.items.filter(function (it) { return map[it.page] != null; }).map(function (it) {
          var c = clone(it); c.page = map[it.page];
          if (c.kind === 'link' && c.type === 'page' && c.target) { c.target = tgt(c.target); if (c.target == null) delete c.target; }
          return c;
        });
        E.d.toc = E.d.toc.map(function (t) { var p = tgt(t.page); return p ? Object.assign({}, t, { page: p }) : null; }).filter(Boolean).sort(function (a, b) { return a.page - b.page; });
        E.d.pdf = { rev: Math.max(E.pub.pdf.rev || 0, E.d.pdf.rev || 0) + 1, name: E.d.pdf.name || '', pages: n, sizes: sizes, pending: true, edited: true };
        try { E.pdf.destroy(); } catch (er) { }
        E.pdf = pdf; E.bytes = bytes; E.numPages = n; E.sizes = sizes;
        E.thumbs.forEach(function (u) { URL.revokeObjectURL(u); }); E.thumbs.clear();
        E.pages.forEach(function (u) { URL.revokeObjectURL(u); }); E.pages.clear();
        E.undo = []; E.redo = []; E.sel = null; E.pvCache = null; E.searchCache = null;
        locked = false; md.setLocked(false); md.close();
        await saveNow();
        buildEditor();
        changed({ noRedraw: true });
        toast('Sayfa düzeni taslağa alındı. Kontrol edip yayınlayın.', 'ok');
      } catch (er) {
        locked = false; md.setLocked(false); apply.disabled = false;
        lab.textContent = 'Hata: ' + er.message; toast('Sayfa düzeni uygulanamadı: ' + er.message, 'err');
      }
    };
    draw();
  }

  /* ---------- önizleme ---------- */
  async function previewPages(onProg) {
    if (!needsRender()) {
      var base = E.book.files_url;
      return E.book.data.pages.map(function (p) { return { src: base + p.src, thumb: base + p.thumb, w: p.w, h: p.h }; });
    }
    var key = E.d.pdf.rev + ':' + E.d.settings.quality + ':' + E.numPages;
    if (E.pvCache && E.pvCache.key === key) return E.pvCache.pages;
    var out = [];
    for (var i = 0; i < E.numPages; i++) {
      var r = await renderPageBlobs(E.pdf, i, E.d.settings.quality === 'max' ? 'high' : E.d.settings.quality);
      out.push({ src: URL.createObjectURL(r.blob), thumb: URL.createObjectURL(r.thumb), w: r.w, h: r.h });
      if (onProg) onProg((i + 1) / E.numPages, i + 1);
    }
    E.pvCache = { key: key, pages: out };
    return out;
  }
  function draftPlayerData(pages) {
    var base = E.book.files_url, resolve = function (p) { return base + p; };
    return {
      title: E.d.title, pageW: pages[0].w, pageH: pages[0].h,
      pages: pages.map(function (p, i) { var pm = itemsToPlayer(E.d.items.filter(function (x) { return x.page === i; }), resolve); return { src: p.src, thumb: p.thumb, w: p.w, h: p.h, links: pm.links, media: pm.media }; }),
      toc: E.d.toc, settings: E.d.settings, scorm: null
    };
  }
  async function openPreview() {
    var md = null;
    if (needsRender() && !(E.pvCache && E.pvCache.key === E.d.pdf.rev + ':' + E.d.settings.quality + ':' + E.numPages)) {
      var bar = h('i'), lab = h('div', { class: 'note' }, 'Sayfalar hazırlanıyor…');
      md = modal('Önizleme hazırlanıyor', h('div', { class: 'mb' }, h('div', { class: 'prog' }, bar), lab), null, { locked: true });
      try { var pages = await previewPages(function (p, n) { bar.style.width = Math.round(p * 100) + '%'; lab.textContent = 'Sayfa ' + n + ' / ' + E.numPages; }); }
      catch (e) { md.setLocked(false); md.close(); return toast('Önizleme hazırlanamadı: ' + e.message, 'err'); }
      md.setLocked(false); md.close();
    }
    pages = pages || await previewPages();
    var bodyEl = h('div', { class: 'pv-body' });
    var close = function () { if (api2) api2.destroy(); pv.remove(); document.removeEventListener('keydown', onEsc, true); };
    var pv = h('div', { class: 'preview' }, h('div', { class: 'pv-bar' }, h('b', { style: { color: '#fff' } }, 'Taslak önizleme'),
      h('span', null, E.diff && E.diff.count ? '· yayınlanmamış ' + E.diff.count + ' değişiklik dahil' : '· yayındaki sürümle aynı'), h('span', { class: 'sp' }),
      h('button', { class: 'btn', onclick: function () { close(); openPublish(); } }, 'Yayınla…'), h('button', { class: 'btn', onclick: function () { close(); } }, 'Önizlemeyi kapat (Esc)')), bodyEl);
    document.body.appendChild(pv);
    var pvData = draftPlayerData(pages);
    try { pvData.searchIndex = await getSearchIndex(); } catch (e) { }
    var api2 = window.FlipbookPlayer.mount(bodyEl, pvData, {});
    function onEsc(e) { if (e.key === 'Escape' && !$('.fbp-zoom.open', pv) && !$('.fbp-panel.open', pv) && !$('.fbp-lb.open', pv)) { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onEsc, true);
  }

  /** Taslaktaki PDF'in arama dizini (PDF sürümü değişene kadar önbellekte). */
  async function getSearchIndex() {
    var key = E.d.pdf.rev + ':' + E.numPages + ':' + (E.d.pdf.pending ? 1 : 0);
    if (E.searchCache && E.searchCache.key === key) return E.searchCache.v;
    var v = await extractSearch(E.pdf);
    E.searchCache = { key: key, v: v };
    return v;
  }

  /* ---------- yayınla ---------- */
  function openPublish() {
    var dif = computeDiff(E.pub, E.d);
    var bad = E.d.items.filter(function (x) { return !itemValid(x, N()); });
    var body = h('div', { class: 'mb' }), foot = h('div', { class: 'mf' }), locked = false;
    var md = modal('Taslağı yayınla', body, foot, { cls: 'w8', onClose: function () { if (locked) { toast('Yayınlama sürüyor, lütfen bekleyin.'); return false; } } });
    var list = h('ul', { class: 'chg' });
    if (dif.lines.length) dif.lines.forEach(function (l) { list.appendChild(h('li', null, h('span', { html: I[l.ic] }), h('span', null, h('b', null, l.t), l.s ? h('span', { class: 's' }, l.s) : null))); });
    else list.appendChild(h('li', null, h('span', { html: I.check }), h('span', null, h('b', null, 'Yayındaki sürümle aynı'), h('span', { class: 's' }, 'Yayınlanacak değişiklik yok.'))));
    body.appendChild(h('div', null, h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '4px' } }, h('h3', { style: { margin: 0, fontSize: '14.5px' } }, 'Son yayından bu yana değişenler'), h('span', { class: 'note' }, 'Son yayın: ' + fmtDT(E.book.published_at))), list));
    if (bad.length) body.appendChild(h('div', { class: 'callout warn' }, bad.length + ' öğe tamamlanmamış (hedefi ya da dosyası yok); yayına alınmaz.'));
    if (E.book.data && !E.book.data.search) list.appendChild(h('li', null, h('span', { html: I.addc }), h('span', null, h('b', null, 'Doküman içi arama eklenecek'), h('span', { class: 's' }, 'PDF\'teki metinler aranabilir olacak.'))));
    if (needsRender()) body.appendChild(h('div', { class: 'callout info' }, 'PDF ya da kalite değiştiği için ' + N() + ' sayfa yeniden işlenip yüklenecek. Bu birkaç dakika sürebilir.'));
    var linkIn = h('input', { class: 'in mono', readonly: true, value: E.book.url });
    var cp = h('button', { class: 'btn', html: I.copy + '<span>Kopyala</span>' }); cp.onclick = function () { copyText(E.book.url, cp); };
    var emb = '<iframe src="' + E.book.url + '?embed=1" width="100%" height="640" style="border:0;max-width:100%" allow="fullscreen; autoplay" allowfullscreen loading="lazy"></iframe>';
    var embIn = h('textarea', { class: 'in mono', rows: 2, readonly: true, value: emb });
    var cp2 = h('button', { class: 'btn', html: I.copy + '<span>Kopyala</span>' }); cp2.onclick = function () { copyText(emb, cp2); };
    body.appendChild(h('div', null, h('label', { class: 'lbl', style: { fontWeight: 600, color: 'var(--text)', fontSize: '14px' } }, 'Herkese açık adres'), h('div', { class: 'row' }, h('div', { style: { flex: '1 1 360px' } }, linkIn), cp),
      h('p', { class: 'note', style: { margin: '6px 0 0' } }, 'Adres değişmez. Linki bilen herkes yayından hemen sonra yeni sürümü görür.' + (E.book.active ? '' : ' (Flipbook şu an pasif; aktif yapılana kadar link kapalı kalır.)'))));
    body.appendChild(h('div', null, h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '6px' } }, h('b', null, 'Embed kodu'), h('a', { href: '#', onclick: function (e) { e.preventDefault(); shareDialog(E.book, function (i) { Object.assign(E.book, i); }); } }, 'Boyut ve diğer seçenekler')),
      h('div', { class: 'row', style: { alignItems: 'flex-start' } }, h('div', { style: { flex: '1 1 360px' } }, embIn), cp2), h('p', { class: 'note', style: { margin: '6px 0 0' } }, 'Sitelere gömülü kopyalar da yayından sonra kendiliğinden güncellenir.')));
    var scCb = h('input', { type: 'checkbox', checked: E.book.scorm_count > 0 });
    if (E.book.scorm_count > 0) body.appendChild(h('div', { class: 'callout warn', style: { display: 'flex', gap: '10px' } }, h('span', { html: I.warn }), h('div', null, h('b', { style: { display: 'block' } }, 'Bu flipbook\'un SCORM paketi daha önce ' + E.book.scorm_count + ' kez indirildi.'),
      'LMS\'e yüklenmiş paketler kendiliğinden güncellenmez. Öğrencilerin yeni sürümü görmesi için paketi yeniden indirip LMS\'e yükleyin.', h('label', { class: 'cbx', style: { margin: '8px 0 0', color: 'var(--text)' } }, scCb, 'Yayından sonra SCORM paketini indir'))));
    var go = h('button', { class: 'btn primary', html: I.up + '<span>Yayınla</span>' });
    foot.appendChild(h('button', { class: 'btn', html: I.eye + '<span>Taslağı önizle</span>', onclick: function () { md.close(); openPreview(); } }));
    foot.appendChild(h('span', { class: 'sp' }));
    foot.appendChild(h('button', { class: 'btn', onclick: function () { md.close(); } }, 'Taslakta bırak'));
    foot.appendChild(go);
    go.onclick = async function () {
      locked = true; md.setLocked(true); go.disabled = true;
      var bar = h('i'), lab = h('div', { class: 'note' }, 'Hazırlanıyor…');
      body.appendChild(h('div', null, h('div', { class: 'prog', style: { height: '10px' } }, bar), lab));
      body.scrollTop = body.scrollHeight;
      var guard = function (e) { e.preventDefault(); e.returnValue = ''; };
      window.addEventListener('beforeunload', guard);
      BG.start();
      try {
        await saveNow();
        var prefix = null, pages;
        if (needsRender()) {
          prefix = 'v' + Date.now() + '/';
          pages = await renderAndUpload(E.pdf, E.id, prefix, E.d.settings.quality, function (p, d, t) { bar.style.width = Math.round(p * 90) + '%'; BG.progress(p * 0.9); lab.textContent = 'Sayfalar işleniyor ve yükleniyor: ' + d + ' / ' + t; });
        } else {
          pages = E.book.data.pages.map(function (p) { return { ext: /\.webp$/i.test(p.src) ? 'webp' : 'jpg', w: p.w, h: p.h }; });
        }
        lab.textContent = 'Arama dizini hazırlanıyor…'; bar.style.width = '93%';
        var search = null; try { search = await getSearchIndex(); } catch (e) { }
        lab.textContent = 'Yayınlanıyor…'; bar.style.width = '95%';
        var payload = pages.map(function (p, i) { var pm = itemsToPlayer(E.d.items.filter(function (x) { return x.page === i; })); return { ext: p.ext, w: p.w, h: p.h, links: pm.links, media: pm.media }; });
        var project = clone(E.d); project.pdf.pending = false; delete project.pdf.edited; project.pdf.pages = E.numPages; project.pdf.sizes = E.sizes;
        await api('POST', 'books/' + E.id + '/publish', { title: E.d.title, prefix: prefix, pdf_from_draft: !!E.d.pdf.pending, pages: payload, toc: E.d.toc, settings: E.d.settings, project: project, search: search || false });
        bar.style.width = '100%';
        BG.end('✓ Yayınlandı');
        var book = await api('GET', 'books/' + E.id);
        E.book = book; E.pub = publishedModel(book); E.d = clone(E.pub); E.lastSaved = JSON.stringify(E.d); E.savedAt = new Date(); E.pvCache = null;
        window.removeEventListener('beforeunload', guard);
        locked = false; md.setLocked(false); md.close();
        drawStatus(); drawItems(); drawBadges(); drawInspector();
        setSaveState('Yayınlandı · ' + fmtTime());
        toast('Yayınlandı. Herkese açık link güncellendi.', 'ok');
        if (scCb.checked && E.book.scorm_count > 0) zipDialog(E.book, 'scorm', function (i) { Object.assign(E.book, i); });
      } catch (e) {
        BG.end('⚠ Hata');
        window.removeEventListener('beforeunload', guard);
        locked = false; md.setLocked(false); go.disabled = false;
        lab.textContent = 'Yayınlanamadı: ' + e.message + ' Taslağınız kayıtlı; tekrar deneyebilirsiniz.'; lab.className = 'note warn';
      }
    };
  }
  async function discardDraft() {
    var ok = await confirmBox('Taslak silinsin mi?', 'Yayınlanmamış tüm değişiklikler (yeni PDF sürümü dahil) silinir ve editör yayındaki sürüme döner. Bu işlem geri alınamaz.', 'Taslağı sil', true);
    if (!ok) return;
    try { clearTimeout(E.saveT); await api('POST', 'books/' + E.id + '/draft', { discard: true }); var id = E.id; E.active = false; E = null; renderEditor(id).then(function () { if (E) E.active = true; }); toast('Taslak silindi', 'ok'); }
    catch (e) { toast(e.message, 'err'); }
  }

  /* ================= yönlendirme ================= */
  function route() {
    $$('.mbg,.menu,.preview').forEach(function (m) { m.remove(); });
    if (E && E.active) { E.active = false; saveNow(); }
    var m = location.hash.match(/^#\/edit\/(\d+)/);
    if (m) renderEditor(m[1]).then(function () { if (E) E.active = true; });
    else { E = null; renderHome(); }
  }
  window.addEventListener('hashchange', route);
  if (!pdfjsLib || !window.JSZip || !window.FlipbookPlayer) { $('#app').innerHTML = '<div class="boot">Gerekli dosyalar yüklenemedi. Sayfayı yenileyin.</div>'; return; }
  route();
  window.__dfbApp = { E: function () { return E; }, Home: Home, computeDiff: computeDiff, saveNow: saveNow, buildZip: buildZip };
})();
