/* Flipbook Player — Digitallica Flipbook Stüdyo
   FlipbookPlayer.mount(rootEl, data, opts) -> api
   data: { title, pageW, pageH, pages:[{src, thumb, links:[{x,y,w,h,type,page,url,file,fileName,email,subject,phone,title}]}],
           toc:[{title,page,level}], settings:{showCover,sound,bg,linkHover,completion:{mode,percent}}, scorm:{version}|null }
   opts:  { hash:bool, scorm:{version}|null, onClose:fn }  */
(function (global) {
  'use strict';

  var ICONS = {
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    first: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18l-6-6 6-6M7 6v12"/></svg>',
    last: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18l6-6-6-6M17 6v12"/></svg>',
    toc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8.5v5M8.5 11h5"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
  };

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------- Arama: Türkçe duyarlı katlama (karakter sayısı korunur) ---------------- */
  var FOLD = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c', 'â': 'a', 'Â': 'a', 'î': 'i', 'Î': 'i', 'û': 'u', 'Û': 'u', '’': "'", '‘': "'", '\u00a0': ' ' };
  function fold(str) {
    var o = '';
    for (var i = 0; i < str.length; i++) {
      var c = str[i], f = FOLD[c];
      if (f === undefined) { var l = c.toLowerCase(); f = l.length === 1 ? l : c; }
      o += f;
    }
    return o;
  }
  function prepSearch(raw) {
    return (raw || []).map(function (items) {
      var text = '', spans = [];
      (items || []).forEach(function (it) {
        var str = String(it[0] || '');
        if (text && !it[5] && !/\s$/.test(text) && !/^\s/.test(str)) text += ' ';
        var a = text.length; text += str;
        spans.push({ a: a, b: text.length, x: +it[1], y: +it[2], w: +it[3], h: +it[4] });
      });
      return { text: text, f: fold(text), spans: spans };
    });
  }

  /* ---------------- Ses: sentezlenmiş sayfa çevirme sesi ---------------- */
  var audioCtx = null, noiseBuf = null;
  function playFlip() {
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var sr = audioCtx.sampleRate, len = Math.floor(sr * 0.42);
      if (!noiseBuf) {
        noiseBuf = audioCtx.createBuffer(1, len, sr);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          var t = i / len;
          // kâğıt hışırtısı: iki tepeli zarf + ince taneli gürültü
          var env = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.6) * (0.55 + 0.45 * Math.sin(t * 9.0));
          d[i] = (Math.random() * 2 - 1) * env * (Math.random() < 0.985 ? 0.6 : 1.4);
        }
      }
      var src = audioCtx.createBufferSource(); src.buffer = noiseBuf;
      var bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(1400, audioCtx.currentTime);
      bp.frequency.linearRampToValueAtTime(3600, audioCtx.currentTime + 0.35);
      var hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
      var g = audioCtx.createGain(); g.gain.value = 0.22;
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(audioCtx.destination);
      src.start();
    } catch (e) { /* ses opsiyonel */ }
  }

  /* ---------------- SCORM köprüsü (1.2 / 2004) ---------------- */
  function Scorm(version) {
    this.v = version === '2004' ? '2004' : '1.2';
    this.api = null; this.ok = false; this.done = false; this.start = Date.now();
  }
  Scorm.prototype.find = function () {
    var name = this.v === '2004' ? 'API_1484_11' : 'API';
    function scan(w) {
      var n = 0;
      try {
        while (w && n < 12) {
          if (w[name]) return w[name];
          if (w.parent === w) break;
          w = w.parent; n++;
        }
      } catch (e) { }
      return null;
    }
    var api = scan(global);
    if (!api) { try { if (global.opener) api = scan(global.opener); } catch (e) { } }
    if (!api) { try { if (global.top && global.top.opener) api = scan(global.top.opener); } catch (e) { } }
    return api;
  };
  Scorm.prototype.init = function () {
    this.api = this.find();
    if (!this.api) return false;
    var r = this.v === '2004' ? this.api.Initialize('') : this.api.LMSInitialize('');
    this.ok = String(r) === 'true';
    if (this.ok) {
      var st = this.get(this.v === '2004' ? 'cmi.completion_status' : 'cmi.core.lesson_status');
      if (this.v === '2004') {
        if (st !== 'completed') this.set('cmi.completion_status', 'incomplete');
      } else if (st === 'not attempted' || st === '' || st == null) {
        this.set('cmi.core.lesson_status', 'incomplete');
      }
      this.commit();
    }
    return this.ok;
  };
  Scorm.prototype.get = function (k) {
    if (!this.ok) return '';
    try { return this.v === '2004' ? this.api.GetValue(k) : this.api.LMSGetValue(k); } catch (e) { return ''; }
  };
  Scorm.prototype.set = function (k, val) {
    if (!this.ok) return;
    try { this.v === '2004' ? this.api.SetValue(k, String(val)) : this.api.LMSSetValue(k, String(val)); } catch (e) { }
  };
  Scorm.prototype.commit = function () {
    if (!this.ok) return;
    try { this.v === '2004' ? this.api.Commit('') : this.api.LMSCommit(''); } catch (e) { }
  };
  Scorm.prototype.isCompleted = function () {
    var st = this.get(this.v === '2004' ? 'cmi.completion_status' : 'cmi.core.lesson_status');
    return st === 'completed' || st === 'passed';
  };
  Scorm.prototype.location = function (v) {
    var k = this.v === '2004' ? 'cmi.location' : 'cmi.core.lesson_location';
    if (v === undefined) return this.get(k);
    this.set(k, v);
  };
  Scorm.prototype.complete = function () {
    if (this.v === '2004') { this.set('cmi.completion_status', 'completed'); this.set('cmi.progress_measure', '1'); }
    else this.set('cmi.core.lesson_status', 'completed');
    this.commit();
  };
  Scorm.prototype.finish = function () {
    if (!this.ok || this.done) return;
    this.done = true;
    var secs = Math.round((Date.now() - this.start) / 1000);
    if (this.v === '2004') {
      this.set('cmi.session_time', 'PT' + secs + 'S');
      this.set('cmi.exit', this.isCompleted() ? 'normal' : 'suspend');
      this.commit();
      try { this.api.Terminate(''); } catch (e) { }
    } else {
      var h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60;
      function p(n) { return (n < 10 ? '0' : '') + n; }
      this.set('cmi.core.session_time', (h < 10 ? '000' : h < 100 ? '00' : h < 1000 ? '0' : '') + h + ':' + p(m) + ':' + p(s));
      this.set('cmi.core.exit', this.isCompleted() ? '' : 'suspend');
      this.commit();
      try { this.api.LMSFinish(''); } catch (e) { }
    }
  };
  // görülen sayfalar -> "1-5,8,10-12"
  function packSeen(set, n) {
    var out = [], i = 0;
    while (i < n) {
      if (set[i]) { var j = i; while (j + 1 < n && set[j + 1]) j++; out.push(i === j ? (i + 1) : (i + 1) + '-' + (j + 1)); i = j + 1; }
      else i++;
    }
    return out.join(',');
  }
  function unpackSeen(str, n) {
    var set = new Array(n);
    String(str || '').split(',').forEach(function (part) {
      var m = part.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return;
      var a = +m[1], b = m[2] ? +m[2] : a;
      for (var k = a; k <= b && k <= n; k++) set[k - 1] = true;
    });
    return set;
  }

  /* ---------------- Oynatıcı ---------------- */
  function mount(root, data, opts) {
    opts = opts || {};
    var S = data.settings || {};
    var pages = data.pages || [];
    var N = pages.length;
    var showCover = S.showCover !== false && N > 2;
    var soundOn = S.sound !== false;
    var ratio = (data.pageH || 1122) / (data.pageW || 794);
    var current = 0, landscape = true, pf = null, pw = 0, ph = 0;
    var seen = new Array(N), completed = false;
    var scorm = null;

    root.innerHTML = '';
    var R = el('div', 'fbp' + (S.linkHover ? ' fbp-hover' : ''));
    if (S.bg) R.style.setProperty('--fbp-bg', S.bg);
    R.style.setProperty('--fbp-ar', String(1 / ratio));
    root.appendChild(R);

    var top = el('div', 'fbp-top'); top.appendChild(el('div', 'fbp-title', esc(data.title || '')));
    var stage = el('div', 'fbp-stage');
    var bookHolder = el('div', 'fbp-book');
    stage.appendChild(bookHolder);
    var btnPrev = el('button', 'fbp-nav prev', ICONS.prev); btnPrev.title = 'Önceki sayfa';
    var btnNext = el('button', 'fbp-nav next', ICONS.next); btnNext.title = 'Sonraki sayfa';
    stage.appendChild(btnPrev); stage.appendChild(btnNext);

    var bar = el('div', 'fbp-bar');
    function btn(icon, title, cls) { var b = el('button', 'fbp-btn ' + (cls || ''), ICONS[icon]); b.title = title; b.setAttribute('aria-label', title); return b; }
    var bSearch = btn('search', 'Ara'), bToc = btn('toc', 'İçindekiler'), bGrid = btn('grid', 'Sayfalar'), bFirst = btn('first', 'İlk sayfa', 'fbp-hide-sm'),
      bP = btn('prev', 'Önceki'), bN = btn('next', 'Sonraki'), bLast = btn('last', 'Son sayfa', 'fbp-hide-sm'),
      bZoom = btn('zoom', 'Yakınlaştır'), bSound = btn(soundOn ? 'sound' : 'mute', 'Ses'), bFull = btn('full', 'Tam ekran');
    var count = el('div', 'fbp-count'); var inp = el('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.setAttribute('aria-label', 'Sayfa');
    var total = el('span', '', '/ ' + N); count.appendChild(inp); count.appendChild(total);
    var hasSearch = !!(data.search || data.searchIndex);
    if (hasSearch) bar.appendChild(bSearch);
    if (data.toc && data.toc.length) bar.appendChild(bToc);
    bar.appendChild(bGrid); bar.appendChild(el('div', 'fbp-sep'));
    [bFirst, bP, count, bN, bLast].forEach(function (b) { bar.appendChild(b); });
    bar.appendChild(el('div', 'fbp-sep'));
    [bZoom, bSound, bFull].forEach(function (b) { bar.appendChild(b); });

    // paneller
    var pToc = el('div', 'fbp-panel', '<h3>İçindekiler</h3>'); var tocScroll = el('div', 'fbp-scroll'); pToc.appendChild(tocScroll);
    (data.toc || []).forEach(function (t) {
      var b = el('button', 'fbp-toc-item l' + Math.min(2, t.level || 0), '<span>' + esc(t.title) + '</span><span class="n">' + t.page + '</span>');
      b.addEventListener('click', function () { goTo(t.page - 1); closePanels(); });
      tocScroll.appendChild(b);
    });
    var pGrid = el('div', 'fbp-panel', '<h3>Sayfalar</h3>'); var gridScroll = el('div', 'fbp-scroll'); var grid = el('div', 'fbp-thumbs'); gridScroll.appendChild(grid); pGrid.appendChild(gridScroll);
    var thumbEls = pages.map(function (p, i) {
      var t = el('button', 'fbp-thumb', '<img loading="lazy" alt="" src="' + esc(p.thumb || p.src) + '"><span>' + (i + 1) + '</span>');
      t.addEventListener('click', function () { goTo(i); closePanels(); });
      grid.appendChild(t); return t;
    });

    // arama paneli
    var pSearch = el('div', 'fbp-panel fbp-search', '<h3>Dokümanda ara</h3>');
    var sBox = el('div', 'fbp-sbox'); var sIn = el('input'); sIn.type = 'search'; sIn.placeholder = 'Kelime ya da ifade yazın'; sIn.setAttribute('aria-label', 'Dokümanda ara');
    var sClr = el('button', 'fbp-sclr', ICONS.close); sClr.title = 'Temizle'; sClr.setAttribute('aria-label', 'Aramayı temizle');
    sBox.appendChild(sIn); sBox.appendChild(sClr);
    var sInfo = el('div', 'fbp-sinfo'); var sNav = el('div', 'fbp-snav'); var sPrev = btn('prev', 'Önceki sonuç'), sNext = btn('next', 'Sonraki sonuç');
    sNav.appendChild(sInfo); sNav.appendChild(sPrev); sNav.appendChild(sNext);
    var sList = el('div', 'fbp-scroll fbp-sres');
    pSearch.appendChild(sBox); pSearch.appendChild(sNav); pSearch.appendChild(sList);

    // zoom
    var Z = el('div', 'fbp-zoom');
    var zBar = el('div', 'fbp-zoom-bar'); var zMinus = btn('minus', 'Uzaklaştır'), zPlus = btn('plus', 'Yakınlaştır'), zLvl = el('span', 'lvl'), zClose = btn('close', 'Kapat', 'fbp-zoom-close');
    zBar.appendChild(zMinus); zBar.appendChild(zLvl); zBar.appendChild(zPlus); zBar.appendChild(zClose);
    var zScroll = el('div', 'fbp-zoom-scroll'); var zInner = el('div', 'fbp-zoom-inner'); zScroll.appendChild(zInner);
    Z.appendChild(zBar); Z.appendChild(zScroll);

    R.appendChild(top); R.appendChild(stage); R.appendChild(bar); R.appendChild(pToc); R.appendChild(pGrid); R.appendChild(pSearch); R.appendChild(Z);
    if (opts.hideFullscreen) bFull.style.display = 'none';

    /* --- link katmanı --- */
    function buildLinks(layer, links) {
      (links || []).forEach(function (L) {
        var a = el('a', 'fbp-link');
        a.style.left = (L.x * 100) + '%'; a.style.top = (L.y * 100) + '%';
        a.style.width = (L.w * 100) + '%'; a.style.height = (L.h * 100) + '%';
        var tip = L.title || '';
        if (L.type === 'page') {
          a.href = '#'; tip = tip || ('Sayfa ' + L.page);
          a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (Z.classList.contains('open')) closeZoom(); goTo((L.page || 1) - 1); });
        } else if (L.type === 'url') {
          a.href = L.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; tip = tip || L.url;
        } else if (L.type === 'file') {
          a.href = L.file || '#'; a.target = '_blank'; a.rel = 'noopener'; if (L.fileName) a.setAttribute('download', L.fileName); tip = tip || ('İndir: ' + (L.fileName || ''));
        } else if (L.type === 'email') {
          a.href = 'mailto:' + (L.email || '') + (L.subject ? '?subject=' + encodeURIComponent(L.subject) : ''); a.target = '_blank'; tip = tip || L.email;
        } else if (L.type === 'phone') {
          a.href = 'tel:' + String(L.phone || '').replace(/[^\d+]/g, ''); tip = tip || L.phone;
        }
        if (tip) { a.title = tip; a.setAttribute('aria-label', tip); }
        a.addEventListener('mousedown', function (e) { e.stopPropagation(); });
        a.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
        layer.appendChild(a);
      });
    }
    /* --- medya katmanı: video, ses, görsel --- */
    var MI = {
      play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
      zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>'
    };
    function embedUrl(m, autoplay, muted) {
      var q = [];
      if (m.src === 'youtube') {
        q.push('rel=0', 'playsinline=1', 'modestbranding=1');
        if (autoplay) q.push('autoplay=1');
        if (muted) q.push('mute=1');
        if (m.loop) q.push('loop=1', 'playlist=' + m.vid);
        if (m.controls === false) q.push('controls=0');
        return 'https://www.youtube-nocookie.com/embed/' + m.vid + '?' + q.join('&');
      }
      if (m.src === 'vimeo') {
        if (autoplay) q.push('autoplay=1');
        if (muted) q.push('muted=1');
        if (m.loop) q.push('loop=1');
        q.push('playsinline=1', 'dnt=1');
        return 'https://player.vimeo.com/video/' + m.vid + '?' + q.join('&');
      }
      return '';
    }
    function videoNode(m, autoplay, muted) {
      if (m.src === 'file') {
        var v = document.createElement('video');
        v.src = m.file; v.playsInline = true; v.setAttribute('playsinline', '');
        if (m.controls !== false) v.controls = true;
        if (m.loop) v.loop = true;
        if (muted) { v.muted = true; v.setAttribute('muted', ''); }
        if (autoplay) { v.autoplay = true; setTimeout(function () { try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { } }, 30); }
        return v;
      }
      var f = document.createElement('iframe');
      f.src = embedUrl(m, autoplay, muted);
      f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
      f.setAttribute('allowfullscreen', ''); f.setAttribute('frameborder', '0');
      f.title = m.title || 'Video';
      return f;
    }
    // açılır pencere
    var LB = el('div', 'fbp-lb'); var lbBox = el('div', 'fbp-lb-box'); var lbClose = el('button', 'fbp-lb-close', ICONS.close);
    lbClose.setAttribute('aria-label', 'Kapat'); LB.appendChild(lbBox); LB.appendChild(lbClose);
    function openLightbox(node, caption, wide) {
      stopAudio();
      lbBox.innerHTML = ''; lbBox.className = 'fbp-lb-box' + (wide ? ' wide' : '');
      lbBox.appendChild(node);
      if (caption) lbBox.appendChild(el('div', 'fbp-lb-cap', esc(caption)));
      LB.classList.add('open');
    }
    function closeLightbox() { LB.classList.remove('open'); lbBox.innerHTML = ''; }
    lbClose.onclick = closeLightbox; R.appendChild(LB);
    LB.addEventListener('mousedown', function (e) { if (e.target === LB) closeLightbox(); });
    // ses
    var audioEl = null, audioBtn = null, audioPage = -1;
    function stopAudio() { if (audioEl) { try { audioEl.pause(); } catch (e) { } } if (audioBtn) audioBtn.classList.remove('playing'); setAudioIcon(audioBtn, false); audioBtn = null; audioPage = -1; }
    function setAudioIcon(b, on) { if (!b) return; var ic = b.querySelector('.fbp-ic'); if (ic) ic.innerHTML = on ? MI.pause : MI.play; }
    function toggleAudio(m, b, pageIndex) {
      if (audioBtn === b && audioEl && !audioEl.paused) { stopAudio(); return; }
      stopAudio();
      if (!audioEl) { audioEl = new Audio(); audioEl.addEventListener('ended', function () { if (audioBtn) { audioBtn.classList.remove('playing'); setAudioIcon(audioBtn, false); } audioBtn = null; }); }
      if (audioEl.getAttribute('data-src') !== m.file) { audioEl.src = m.file; audioEl.setAttribute('data-src', m.file); }
      audioBtn = b; audioPage = pageIndex; b.classList.add('playing'); setAudioIcon(b, true);
      try { var pr = audioEl.play(); if (pr && pr.catch) pr.catch(function () { stopAudio(); }); } catch (e) { }
    }
    function startInline(m, b, muted) {
      if (b.classList.contains('playing')) return;
      b.classList.add('playing'); b.innerHTML = '';
      var holder = el('div', 'fbp-vhold'); holder.appendChild(videoNode(m, true, muted)); b.appendChild(holder);
    }
    function stopInline(b) {
      if (!b.classList.contains('playing')) return;
      b.classList.remove('playing'); b.innerHTML = ''; fillVideoPoster(b, b._m);
    }
    function fillVideoPoster(b, m) {
      if (m.src === 'youtube') { var im = el('img', 'fbp-vposter'); im.alt = ''; im.loading = 'lazy'; im.onerror = function () { im.remove(); }; im.src = 'https://i.ytimg.com/vi/' + m.vid + '/hqdefault.jpg'; b.appendChild(im); }
      b.appendChild(el('span', 'fbp-vplay', MI.play));
      if (m.title) b.appendChild(el('span', 'fbp-vtitle', esc(m.title)));
    }
    function buildMedia(layer, list, pageIndex, forcePopup) {
      (list || []).forEach(function (m) {
        var still = m.type === 'image' && m.mode === 'show' && m.nozoom;
        var b = el(still ? 'div' : 'button', 'fbp-media fbp-m-' + m.type);
        if (!still) b.type = 'button';
        b._m = m; b._page = pageIndex; b._popup = !!forcePopup;
        b.style.left = (m.x * 100) + '%'; b.style.top = (m.y * 100) + '%';
        b.style.width = (m.w * 100) + '%'; b.style.height = (m.h * 100) + '%';
        var label = m.title || '';
        if (m.type === 'video') { fillVideoPoster(b, m); label = 'Videoyu oynat' + (m.title ? ': ' + m.title : ''); }
        else if (m.type === 'audio') {
          if (m.mode !== 'area') { b.classList.add('fbp-chip'); b.appendChild(el('span', 'fbp-ic', MI.play)); b.appendChild(el('span', 'fbp-chip-t', esc(m.title || 'Dinle'))); }
          label = 'Sesi çal' + (m.title ? ': ' + m.title : '');
        } else if (m.type === 'image') {
          if (m.mode === 'show') {
            b.classList.add('fbp-shown');
            var pic = el('img', 'fbp-mimg'); pic.alt = m.caption || ''; pic.decoding = 'async'; pic.loading = 'lazy'; pic.draggable = false;
            if (m.fit === 'cover') pic.style.objectFit = 'cover';
            pic.src = m.file; b.appendChild(pic);
          }
          if (m.icon && !still) b.appendChild(el('span', 'fbp-zbadge', MI.zoom));
          label = still ? (m.caption || '') : 'Görseli büyüt' + (m.caption ? ': ' + m.caption : '');
        }
        if (still) { if (label) { b.setAttribute('role', 'img'); b.setAttribute('aria-label', label); } b.addEventListener('mousedown', function (e) { e.stopPropagation(); }); layer.appendChild(b); return; }
        b.title = label; b.setAttribute('aria-label', label);
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          if (m.type === 'video') {
            if (m.mode === 'popup' || b._popup) { var n = videoNode(m, true, false); openLightbox(n, m.title, true); }
            else startInline(m, b, false);
          } else if (m.type === 'audio') toggleAudio(m, b, pageIndex);
          else if (m.type === 'image') { var im = el('img'); im.src = m.file; im.alt = m.caption || ''; openLightbox(im, m.caption, false); }
        });
        b.addEventListener('mousedown', function (e) { e.stopPropagation(); });
        b.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
        layer.appendChild(b);
      });
    }
    function syncMedia(vis) {
      // görünmeyen sayfalardaki videoları ve sesi durdur, görünenlerde otomatik başlat
      pageEls.forEach(function (pe, i) {
        var on = vis.indexOf(i) >= 0;
        Array.prototype.forEach.call(pe.querySelectorAll('.fbp-m-video'), function (b) {
          if (!on) stopInline(b);
          else if (b._m.autoplay && b._m.mode !== 'popup' && !b.classList.contains('playing')) setTimeout(function () { if (pf && pf.getState() === 'read') startInline(b._m, b, true); }, 120);
        });
      });
      if (audioPage >= 0 && vis.indexOf(audioPage) < 0) stopAudio();
    }

    function makePage(i, eager) {
      var p = pages[i];
      var d = el('div', 'fbp-page');
      d.setAttribute('data-density', (showCover && (i === 0 || (i === N - 1 && N % 2 === 0))) ? 'hard' : 'soft');
      var img = el('img', 'fbp-img'); img.alt = ''; img.decoding = 'async'; img.draggable = false;
      if (p.w && p.h && Math.abs((p.h / p.w) - ratio) / ratio < 0.02) img.style.objectFit = 'fill';
      if (eager) img.src = p.src; else img.setAttribute('data-src', p.src);
      d.appendChild(img);
      addHL(d, i);
      var layer = el('div', 'fbp-links'); buildLinks(layer, p.links); buildMedia(layer, p.media, i, false); d.appendChild(layer);
      return d;
    }
    var pageEls = [];
    function loadNear(idx) {
      var span = landscape ? 5 : 3;
      for (var k = Math.max(0, idx - span); k <= Math.min(N - 1, idx + span + 1); k++) {
        var img = pageEls[k] && pageEls[k].querySelector('img[data-src]');
        if (img) { img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); }
      }
    }

    /* --- görünen sayfalar --- */
    function visible(idx) {
      if (!landscape) return [idx];
      var s;
      if (showCover) { if (idx === 0) return [0]; s = idx - ((idx - 1) % 2); }
      else s = idx - (idx % 2);
      var out = [s]; if (s + 1 < N) out.push(s + 1);
      return out;
    }
    function updateShift() {
      var v = visible(current);
      if (!landscape || !showCover) { bookHolder.style.transform = ''; bookHolder.classList.toggle('fbp-spread', landscape && v.length === 2); return; }
      bookHolder.classList.toggle('fbp-spread', v.length === 2 && pf && pf.getState && pf.getState() === 'read');
      if (v.length === 1 && v[0] === 0) bookHolder.style.transform = 'translateX(' + (-pw / 2) + 'px)';
      else if (v.length === 1 && v[0] === N - 1) bookHolder.style.transform = 'translateX(' + (pw / 2) + 'px)';
      else bookHolder.style.transform = '';
    }
    function onPage(idx) {
      current = idx;
      var v = visible(idx);
      inp.value = v.length > 1 ? (v[0] + 1) + '-' + (v[1] + 1) : String(v[0] + 1);
      btnPrev.disabled = bP.disabled = v[0] === 0;
      btnNext.disabled = bN.disabled = v[v.length - 1] >= N - 1;
      thumbEls.forEach(function (t, i) { t.classList.toggle('cur', v.indexOf(i) >= 0); });
      loadNear(idx);
      updateShift();
      v.forEach(function (i) { seen[i] = true; });
      syncMedia(v);
      track();
      if (opts.hash) { try { history.replaceState(null, '', location.pathname + location.search + '#sayfa-' + (v[0] + 1)); } catch (e) { } }
    }

    /* --- yerleşim & PageFlip --- */
    function layout() {
      var sw = stage.clientWidth - (global.innerWidth > 600 ? 120 : 16), sh = stage.clientHeight - 24;
      if (sw < 50 || sh < 50) return null;
      var pwL = Math.min(sw / 2, sh / ratio), pwP = Math.min(sw, sh / ratio);
      var land = S.singlePage ? false : (pwL >= pwP * 0.72);
      var w = Math.floor(land ? pwL : pwP);
      return { land: land, w: w, h: Math.floor(w * ratio) };
    }
    var lastKey = '';
    function build(startIdx) {
      var L = layout(); if (!L) return;
      var key = L.land + ':' + L.w + ':' + L.h;
      if (key === lastKey && pf) return;
      lastKey = key;
      if (pf) { try { pf.destroy(); } catch (e) { } pf = null; }
      bookHolder.innerHTML = '';
      landscape = L.land; pw = L.w; ph = L.h;
      bookHolder.classList.toggle('fbp-land', landscape);
      var host = el('div'); bookHolder.appendChild(host);
      bookHolder.style.width = (landscape ? pw * 2 : pw) + 'px'; bookHolder.style.height = ph + 'px';
      pageEls = pages.map(function (p, i) { return makePage(i, Math.abs(i - startIdx) <= 3); });
      if (!global.St || !global.St.PageFlip) { bookHolder.innerHTML = '<div class="fbp-loading">Görüntüleyici yüklenemedi.</div>'; return; }
      pf = new global.St.PageFlip(host, {
        width: pw, height: ph, size: 'fixed', showCover: showCover, usePortrait: true,
        mobileScrollSupport: false, maxShadowOpacity: 0.45, flippingTime: 750, drawShadow: true,
        showPageCorners: true, autoSize: true, startPage: startIdx, swipeDistance: 25
      });
      pf.loadFromHTML(pageEls);
      pf.on('flip', function (e) { onPage(e.data); });
      pf.on('changeState', function (e) {
        if (e.data === 'flipping' || e.data === 'user_fold') { bookHolder.classList.remove('fbp-spread'); }
        if (e.data === 'read') syncMedia(visible(current));
        if (e.data === 'flipping') { if (soundOn) throttleSound(); if (landscape && showCover) bookHolder.style.transform = ''; }
        if (e.data === 'read') updateShift();
      });
      onPage(pf.getCurrentPageIndex());
    }
    var lastSound = 0;
    function throttleSound() { var t = Date.now(); if (t - lastSound > 300) { lastSound = t; playFlip(); } }

    function goTo(i) {
      i = Math.max(0, Math.min(N - 1, i | 0));
      if (!pf) return;
      if (visible(current).indexOf(i) >= 0) return;
      loadNear(i);
      if (Math.abs(i - current) > 2) { if (soundOn) throttleSound(); pf.turnToPage(i); onPage(pf.getCurrentPageIndex()); }
      else pf.flip(i);
    }
    function next() { if (pf) pf.flipNext(); }
    function prev() { if (pf) pf.flipPrev(); }

    /* --- olaylar --- */
    btnPrev.onclick = bP.onclick = prev; btnNext.onclick = bN.onclick = next;
    bFirst.onclick = function () { goTo(0); }; bLast.onclick = function () { goTo(N - 1); };
    inp.addEventListener('focus', function () { inp.select(); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var n = parseInt(inp.value, 10); if (n) goTo(n - 1); inp.blur(); } e.stopPropagation(); });
    inp.addEventListener('blur', function () { onPage(current); });
    function closePanels() { pToc.classList.remove('open'); pGrid.classList.remove('open'); pSearch.classList.remove('open'); bToc.classList.remove('on'); bGrid.classList.remove('on'); bSearch.classList.remove('on'); }

    /* --- doküman içi arama --- */
    var SI = null, sLoading = false, hits = [], hitCur = -1, sTimer = null, sWaiters = [];
    function loadSearch(cb) {
      if (SI) return cb(SI);
      sWaiters.push(cb);
      if (sLoading) return;
      sLoading = true;
      var done = function (raw) { SI = raw ? prepSearch(raw) : []; sLoading = false; var w = sWaiters; sWaiters = []; w.forEach(function (f) { f(SI); }); };
      if (data.searchIndex) return done(data.searchIndex);
      if (global.FLIPBOOK_SEARCH) return done(global.FLIPBOOK_SEARCH);
      var sc = document.createElement('script');
      sc.src = (opts.searchUrl || 'search.js') + '?v=' + encodeURIComponent(data.created || '');
      sc.onload = function () { done(global.FLIPBOOK_SEARCH || null); };
      sc.onerror = function () { done(null); };
      document.head.appendChild(sc);
    }
    function snippet(pg, a, b) {
      var t = pg.text, s0 = Math.max(0, a - 38), e0 = Math.min(t.length, b + 60);
      while (s0 > 0 && s0 > a - 55 && !/\s/.test(t[s0 - 1])) s0--;
      return (s0 > 0 ? '…' : '') + esc(t.slice(s0, a)) + '<mark>' + esc(t.slice(a, b)) + '</mark>' + esc(t.slice(b, e0)) + (e0 < t.length ? '…' : '');
    }
    function runSearch() {
      var q = fold(sIn.value.replace(/\s+/g, ' ').trim());
      sClr.style.visibility = sIn.value ? 'visible' : 'hidden';
      hits = []; hitCur = -1; sList.innerHTML = '';
      if (q.length < 2) { sInfo.textContent = q ? 'En az 2 harf yazın' : ''; sNav.classList.toggle('on', false); refreshHL(); return; }
      loadSearch(function (idx) {
        if (!idx.length) { sInfo.textContent = 'Bu dokümanda aranabilir metin yok.'; refreshHL(); return; }
        for (var p = 0; p < idx.length && hits.length < 1000; p++) {
          var f = idx[p].f, k = f.indexOf(q);
          while (k >= 0 && hits.length < 1000) { hits.push({ p: p, a: k, b: k + q.length }); k = f.indexOf(q, k + q.length); }
        }
        var pagesHit = {}; hits.forEach(function (h) { pagesHit[h.p] = 1; });
        sInfo.textContent = hits.length ? (hits.length >= 1000 ? '1000+' : hits.length) + ' sonuç · ' + Object.keys(pagesHit).length + ' sayfada' : 'Sonuç bulunamadı';
        sNav.classList.toggle('on', hits.length > 0);
        var frag = document.createDocumentFragment();
        hits.slice(0, 300).forEach(function (h, n) {
          var b = el('button', 'fbp-sitem', '<span class="n">Sayfa ' + (h.p + 1) + '</span><span class="t">' + snippet(idx[h.p], h.a, h.b) + '</span>');
          b.addEventListener('click', function () { showHit(n); if (global.innerWidth < 700) closePanels(); });
          h.el = b; frag.appendChild(b);
        });
        if (hits.length > 300) frag.appendChild(el('div', 'fbp-smore', 'İlk 300 sonuç gösteriliyor. Aramayı daraltın.'));
        sList.appendChild(frag);
        refreshHL();
      });
    }
    function showHit(n) {
      if (!hits.length) return;
      hitCur = (n + hits.length) % hits.length;
      var h = hits[hitCur];
      hits.forEach(function (x, i) { if (x.el) x.el.classList.toggle('cur', i === hitCur); });
      if (h.el) h.el.scrollIntoView({ block: 'nearest' });
      sInfo.textContent = (hitCur + 1) + ' / ' + (hits.length >= 1000 ? '1000+' : hits.length);
      if (Z.classList.contains('open')) closeZoom();
      goTo(h.p); refreshHL();
    }
    function hlRects(i) {
      if (!SI || !SI[i] || !hits.length) return [];
      var out = [], spans = SI[i].spans;
      hits.forEach(function (h, n) {
        if (h.p !== i) return;
        spans.forEach(function (sp) {
          var a = Math.max(h.a, sp.a), b = Math.min(h.b, sp.b); if (b <= a) return;
          var L = Math.max(1, sp.b - sp.a);
          out.push({ x: sp.x + sp.w * (a - sp.a) / L, y: sp.y, w: sp.w * (b - a) / L, h: sp.h, cur: n === hitCur });
        });
      });
      return out;
    }
    function addHL(d, i) {
      var old = d.querySelector('.fbp-hls'); if (old) old.remove();
      var rs = hlRects(i); if (!rs.length) return;
      var lay = el('div', 'fbp-hls');
      rs.forEach(function (r) {
        var m = el('i', 'fbp-hl' + (r.cur ? ' cur' : ''));
        m.style.left = (r.x * 100 - 0.25) + '%'; m.style.top = (r.y * 100) + '%'; m.style.width = (r.w * 100 + 0.5) + '%'; m.style.height = (r.h * 100) + '%';
        lay.appendChild(m);
      });
      var links = d.querySelector('.fbp-links');
      d.insertBefore(lay, links || null);
    }
    function refreshHL() {
      pageEls.forEach(function (d, i) { addHL(d, i); });
      if (Z.classList.contains('open')) { var zs = zInner.querySelectorAll('.fbp-page'), v = visible(current); for (var k = 0; k < zs.length; k++) addHL(zs[k], v[k]); }
    }
    function openSearch() {
      var o = !pSearch.classList.contains('open'); closePanels();
      if (o) { pSearch.classList.add('open'); bSearch.classList.add('on'); setTimeout(function () { sIn.focus(); sIn.select(); }, 60); loadSearch(function () { }); }
    }
    bSearch.onclick = openSearch;
    sIn.addEventListener('input', function () { clearTimeout(sTimer); sTimer = setTimeout(runSearch, 220); });
    sIn.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); clearTimeout(sTimer); if (!hits.length) runSearch(); else showHit(e.shiftKey ? hitCur - 1 : hitCur + 1); }
      else if (e.key === 'Escape') { e.preventDefault(); closePanels(); sIn.blur(); }
    });
    sClr.onclick = function () { sIn.value = ''; runSearch(); sIn.focus(); };
    sPrev.onclick = function () { showHit(hitCur - 1); }; sNext.onclick = function () { showHit(hitCur + 1); };
    sClr.style.visibility = 'hidden';
    bToc.onclick = function () { var o = !pToc.classList.contains('open'); closePanels(); if (o) { pToc.classList.add('open'); bToc.classList.add('on'); } };
    bGrid.onclick = function () {
      var o = !pGrid.classList.contains('open'); closePanels();
      if (o) { pGrid.classList.add('open'); bGrid.classList.add('on'); var c = grid.querySelector('.cur'); if (c) c.scrollIntoView({ block: 'center' }); }
    };
    stage.addEventListener('mousedown', function () { closePanels(); });
    bSound.onclick = function () { soundOn = !soundOn; bSound.innerHTML = soundOn ? ICONS.sound : ICONS.mute; if (soundOn) playFlip(); };
    var fakeFull = false;
    bFull.onclick = function () {
      var d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      if (fakeFull) { fakeFull = false; R.classList.remove('fbp-full'); setTimeout(function () { build(current); }, 50); return; }
      var req = R.requestFullscreen || R.webkitRequestFullscreen;
      var done = function () { };
      try {
        var pr = req ? req.call(R) : null;
        if (!req) throw 0;
        if (pr && pr.catch) pr.catch(function () { fakeFull = true; R.classList.add('fbp-full'); setTimeout(function () { build(current); }, 50); });
      } catch (e) { fakeFull = true; R.classList.add('fbp-full'); setTimeout(function () { build(current); }, 50); }
      return done;
    };

    // zoom
    var zLevels = [1, 1.5, 2, 3, 4], zi = 2;
    function renderZoom() {
      zInner.innerHTML = '';
      var base = Math.min(stage.clientWidth / (visible(current).length) - 40, (stage.clientHeight + 60) / ratio);
      var w = Math.floor(base * zLevels[zi]);
      visible(current).forEach(function (i) {
        var d = el('div', 'fbp-page'); d.style.width = w + 'px'; d.style.height = Math.floor(w * ratio) + 'px';
        var img = el('img', 'fbp-img'); img.src = pages[i].src; img.alt = ''; d.appendChild(img);
        addHL(d, i);
        var layer = el('div', 'fbp-links'); buildLinks(layer, pages[i].links); buildMedia(layer, pages[i].media, i, true); d.appendChild(layer);
        zInner.appendChild(d);
      });
      zLvl.textContent = Math.round(zLevels[zi] * 100) + '%';
    }
    function openZoom(level) { zi = level == null ? 2 : level; Z.classList.add('open'); renderZoom(); bZoom.classList.add('on');
      zScroll.scrollLeft = (zScroll.scrollWidth - zScroll.clientWidth) / 2; zScroll.scrollTop = (zScroll.scrollHeight - zScroll.clientHeight) / 2; }
    function closeZoom() { Z.classList.remove('open'); zInner.innerHTML = ''; bZoom.classList.remove('on'); }
    function setZoom(d) {
      var cx = (zScroll.scrollLeft + zScroll.clientWidth / 2) / Math.max(1, zScroll.scrollWidth), cy = (zScroll.scrollTop + zScroll.clientHeight / 2) / Math.max(1, zScroll.scrollHeight);
      zi = Math.max(0, Math.min(zLevels.length - 1, zi + d)); renderZoom();
      zScroll.scrollLeft = cx * zScroll.scrollWidth - zScroll.clientWidth / 2; zScroll.scrollTop = cy * zScroll.scrollHeight - zScroll.clientHeight / 2;
    }
    bZoom.onclick = function () { Z.classList.contains('open') ? closeZoom() : openZoom(); };
    zClose.onclick = closeZoom; zPlus.onclick = function () { setZoom(1); }; zMinus.onclick = function () { setZoom(-1); };
    bookHolder.addEventListener('dblclick', function (e) { if (e.target.closest('.fbp-link') || e.target.closest('.fbp-media')) return; openZoom(2); });
    (function dragScroll() {
      var down = false, sx = 0, sy = 0, sl = 0, st = 0, moved = false;
      zScroll.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.target.closest('.fbp-link')) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; sl = zScroll.scrollLeft; st = zScroll.scrollTop; zScroll.classList.add('drag'); });
      global.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; zScroll.scrollLeft = sl - dx; zScroll.scrollTop = st - dy; });
      global.addEventListener('pointerup', function () { down = false; zScroll.classList.remove('drag'); });
      zScroll.addEventListener('wheel', function (e) { if (e.ctrlKey) { e.preventDefault(); setZoom(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
    })();

    function onKey(e) {
      if (!root.isConnected) { global.removeEventListener('keydown', onKey); return; }
      var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (LB.classList.contains('open') && e.key !== 'Escape') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (!Z.classList.contains('open')) { next(); e.preventDefault(); } }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (!Z.classList.contains('open')) { prev(); e.preventDefault(); } }
      else if (e.key === 'Home') goTo(0);
      else if (e.key === 'End') goTo(N - 1);
      else if (hasSearch && (e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); if (!pSearch.classList.contains('open')) openSearch(); else sIn.focus(); }
      else if (e.key === 'Escape') { if (LB.classList.contains('open')) closeLightbox(); else if (Z.classList.contains('open')) closeZoom(); else closePanels(); }
    }
    global.addEventListener('keydown', onKey);

    var rT = null;
    function onResize() { clearTimeout(rT); rT = setTimeout(function () { if (root.isConnected) build(current); }, 180); }
    global.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);

    /* --- SCORM / takip --- */
    function track() {
      if (!scorm || !scorm.ok) return;
      var n = 0; for (var i = 0; i < N; i++) if (seen[i]) n++;
      scorm.location(String(current + 1));
      scorm.set('cmi.suspend_data', packSeen(seen, N));
      if (scorm.v === '2004') scorm.set('cmi.progress_measure', (n / N).toFixed(2));
      if (!completed) {
        var C = S.completion || { mode: 'last' };
        var done = C.mode === 'open' ||
          (C.mode === 'percent' && n / N * 100 >= (C.percent || 80)) ||
          (C.mode !== 'percent' && C.mode !== 'open' && seen[N - 1]);
        if (done) { completed = true; scorm.complete(); }
      }
      scorm.commit();
    }

    var start = opts.start > 0 ? Math.min(N - 1, opts.start - 1) : 0;
    var sc = opts.scorm || data.scorm;
    if (sc && sc.version) {
      scorm = new Scorm(sc.version);
      if (scorm.init()) {
        completed = scorm.isCompleted();
        var prevSeen = unpackSeen(scorm.get('cmi.suspend_data'), N);
        for (var i = 0; i < N; i++) if (prevSeen[i]) seen[i] = true;
        var loc = parseInt(scorm.location(), 10);
        if (loc > 0 && loc <= N) start = loc - 1;
        var fin = function () { scorm.finish(); };
        global.addEventListener('pagehide', fin); global.addEventListener('beforeunload', fin);
      } else { scorm = null; }
    }
    if (opts.hash) { var m = String(location.hash).match(/sayfa-(\d+)/); if (m) start = Math.max(0, Math.min(N - 1, +m[1] - 1)); }

    function boot() { if (stage.clientWidth > 0) build(start); else setTimeout(boot, 50); }
    boot();

    return {
      goTo: goTo, next: next, prev: prev,
      search: function (q) { if (!pSearch.classList.contains('open')) openSearch(); sIn.value = q || ''; runSearch(); },
      current: function () { return current; },
      visible: function () { return visible(current); },
      destroy: function () {
        stopAudio(); closeLightbox();
        global.removeEventListener('keydown', onKey); global.removeEventListener('resize', onResize);
        document.removeEventListener('fullscreenchange', onResize);
        if (pf) { try { pf.destroy(); } catch (e) { } } root.innerHTML = '';
      },
      _scorm: function () { return scorm; }
    };
  }

  global.FlipbookPlayer = { mount: mount, version: '1.2' };
})(typeof window !== 'undefined' ? window : this);
