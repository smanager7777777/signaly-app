/* СИГНАЛЫ — звуки, настройки игрока, уведомления, аварийный режим, сбои и состояния,
   обратный отсчёт, голосования, подключение к сети, передача блока по QR. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  var plugin = Net.plugin;

  /* ---------- звуки интерфейса (Л4) ---------- */
  var actx = null;
  function ac() {
    if (window.SG_STAND && window.SG_STAND.mute) return null;   // П24: стенд — звук только у выбранного «телефона»
    if (!actx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; actx = new A(); }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  /* ---------- П40 (06, 540): наушник; П41 (06, 828): три ползунка громкости ----------
     Выбор наушника (левый / правый / оба) — с первого запуска (look.js) и в настройках. Громкость — три ползунка по 12 уровней,
     один экран (первый вход и раздел «ЗВУК» настроек; системную громкость телефона держат на максимуме): «Тихий» (q) — звуки,
     отмеченные «шёпот» (quiet); «Текст» (t) — озвучка файлов, записи в блоках данных, новости, голос напоминания, перехват;
     «Уведомления» (n) — сигналы интерфейса, свои звуки событий, «Короткий сигнал». Громкие (провал взлома, авария, отмеченные
     loud — Т61-3 в) — на максимуме, в APK — из динамика телефона (Java: SgNetService.loud, сирена). Ползунки не тронуты —
     полная громкость (старое m.vol одной проверки П40 — на все три). Узлы громкости — свой на каждый ползунок (P.audioDest),
     <audio> — P.audioOut(a, ползунок). */
  var LEVELS = [1, 0.7, 0.5, 0.35, 0.25, 0.17, 0.12, 0.08, 0.055, 0.04, 0.028, 0.02];
  P.SOUND_LEVELS = LEVELS;
  var MID = 6;   // уровень 6 из 12 — начальное положение ползунков (06, 828)
  P.VOL_CH = [['q', 'ТИХИЙ', 'шёпот'], ['t', 'ТЕКСТ', 'озвучка, записи'], ['n', 'УВЕДОМЛ.', 'сигналы']];
  function myOut() { return P.state && P.game && P.acc() ? P.mine() : null; }
  function earNow() { var m = myOut(); return m && (m.ear === 'l' || m.ear === 'r') ? m.ear : 'b'; }
  function volNow(ch) {
    var m = myOut();
    if (!m) return 1;
    var v = m.vols && typeof m.vols === 'object' ? +m.vols[ch || 'n'] : +m.vol;
    return v > 0 && v <= 1 ? v : 1;
  }
  function volOf(x) { return typeof x === 'number' ? x : volNow(x); }
  function levelOf(v) { var i = LEVELS.indexOf(v); return i >= 0 ? LEVELS.length - i : LEVELS.length; }
  P.earVol = function () { return { ear: earNow(), vol: volNow('n'), vols: { q: volNow('q'), t: volNow('t'), n: volNow('n') } }; };
  P.volLevel = function (ch) { return levelOf(volNow(ch)); };
  var dests = [];
  /* Узел громкости и наушника для AudioContext c; how — ползунок ('q', 't', 'n') или число (проверка). */
  P.audioDest = function (c, how) {
    var key = typeof how === 'number' ? 'x' : how || 'n';
    var o = dests.filter(function (x) { return x.ctx === c && x.key === key; })[0];
    if (!o) {
      o = { ctx: c, key: key, gain: c.createGain(), pan: c.createStereoPanner ? c.createStereoPanner() : null };
      if (o.pan) { o.gain.connect(o.pan); o.pan.connect(c.destination); } else o.gain.connect(c.destination);
      dests.push(o);
    }
    var e = earNow();
    o.gain.gain.value = volOf(how == null ? 'n' : how);
    if (o.pan) o.pan.pan.value = e === 'l' ? -1 : e === 'r' ? 1 : 0;
    return o.gain;
  };
  function destsApply() { dests.forEach(function (o) { if (o.key !== 'x') P.audioDest(o.ctx, o.key); }); }
  /* <audio>: громкость — свойством; один наушник — через AudioContext (только когда он уже играет или идёт нажатие:
     подключённый к спящему AudioContext элемент молчит). Вызывать перед каждым play(). how — ползунок или число. */
  P.audioOut = function (a, how) {
    how = how == null ? 'n' : how;
    var v = volOf(how);
    try {
      var c = a.sgCtx || (earNow() !== 'b' ? ac() : null);
      if (c && !a.sgCtx && c.createMediaElementSource && (c.state === 'running' || (navigator.userActivation && navigator.userActivation.isActive))) {
        c.createMediaElementSource(a).connect(P.audioDest(c, how));
        a.sgCtx = c;
      }
      if (a.sgCtx) { P.audioDest(a.sgCtx, how); a.volume = 1; } else a.volume = v;
    } catch (e) { a.volume = v; }
    return a;
  };
  /* Образец звука ползунка: «Тихий» и «Текст» — число голосом из пакета (game.soundCheck — файлы 1…9, от трёх записей —
     только записанные), иначе синтез речи телефона (русский голос), иначе — столько коротких сигналов, какое число (1…5);
     «Уведомления» — звук «уведомление» (свой из пакета или встроенный). */
  var WORDS = ['один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  function ruVoice() {
    try { var vs = window.speechSynthesis ? speechSynthesis.getVoices() : []; return vs.filter(function (v) { return /^ru/i.test(v.lang); })[0] || null; } catch (e) { return null; }
  }
  function checkSource(ch) {
    var g = P.game || {}, files = Array.isArray(g.soundCheck) ? g.soundCheck : [];
    // П43 (Т63-2 б; П-127): у «Текста» — своя запись автора «образец текста» (game.textSample); нет — числа, как у «Тихого»
    if (ch === 't' && g.textSample && P.mediaUrl && P.mediaUrl(g.textSample)) return { kind: 'text', digits: [] };
    var ds = [];
    files.forEach(function (f, i) { if (i < 9 && f && P.mediaUrl && P.mediaUrl(f)) ds.push(i + 1); });
    if (ds.length >= 3) return { kind: 'file', digits: ds };
    if (ruVoice()) return { kind: 'tts', digits: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
    return { kind: 'beeps', digits: [1, 2, 3, 4, 5] };
  }
  var sample = null;   // { ch, box, t, n, src, digit }
  P.soundNow = function () { return sample ? { ch: sample.ch, n: sample.n, kind: sample.src.kind, digit: sample.digit } : null; };
  function sayDigit(d, ch) {
    var c = ac(), lv = volNow(ch);
    if (sample.src.kind === 'file') {
      try { var a = new Audio(P.mediaUrl(P.game.soundCheck[d - 1])); if (window.SG_STAND && window.SG_STAND.mute) a.muted = true; P.audioOut(a, ch); a.play().catch(function () {}); } catch (e) { /* без звука */ }
    } else if (sample.src.kind === 'tts') {
      try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(WORDS[d - 1]); u.voice = ruVoice(); u.lang = 'ru-RU'; u.volume = lv; speechSynthesis.speak(u); } catch (e) { /* без звука */ }
    } else if (c) {
      for (var k = 0; k < d; k++) tone(c, 1000, 0.09, k * 0.28, ch);
    }
  }
  function tone(c, f, dur, at, ch) {
    var t = c.currentTime + 0.05 + at, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.06, t); g.gain.setValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(P.audioDest(c, ch));
    o.start(t); o.stop(t + dur + 0.02);
  }
  function samplePlay() {
    var s = sample;
    if (!s) return;
    if (!document.body.contains(s.box) || !s.box.closest('.overlay.on')) { P.soundStop(); return; }   // вышли из экрана звука
    if (s.src.kind === 'text') {   // образец текста — целиком; следующий раз — когда кончится
      if (s.a && !s.a.paused && !s.a.ended) return;
      s.n++;
      try { s.a = new Audio(P.mediaUrl(P.game.textSample)); if (window.SG_STAND && window.SG_STAND.mute) s.a.muted = true; P.audioOut(s.a, 't'); s.a.play().catch(function () {}); } catch (e) { /* без звука */ }
      P.lastSound = 'sample-t';
      return;
    }
    s.n++;
    if (s.ch === 'n') {
      var x = P.game && P.state ? SG.soundEntry(P.game, 'note', P.state.account, P.state.chapter) : null, u = x && P.mediaUrl ? P.mediaUrl(x.file) : '';
      if (u) { try { var a = new Audio(u); if (window.SG_STAND && window.SG_STAND.mute) a.muted = true; P.audioOut(a, 'n'); a.play().catch(function () {}); } catch (e) { /* без звука */ } }
      else pattern('note', function (f1, f2, dur, type, vol, at) { beep(f1, f2, dur, type, vol, at, false, 'n'); });
      P.lastSound = 'sample-n';
      return;
    }
    var ds = s.src.digits, d;
    do { d = ds[Math.floor(Math.random() * ds.length)]; } while (ds.length > 1 && d === s.digit);
    s.digit = d;
    sayDigit(d, s.ch);
    P.lastSound = 'sample-' + s.ch;
  }
  /* Звучит ползунок ch — сразу и потом по кругу (раз в 1,8 с), пока не возьмутся за другой или не уйдут с экрана. */
  function sampleStart(ch, box) {
    if (sample && sample.ch === ch && sample.box === box) return;
    P.soundStop();
    sample = { ch: ch, box: box, n: 0, src: checkSource(ch), digit: 0 };
    samplePlay();
    sample.t = setInterval(samplePlay, 1800);
  }
  P.soundStop = function () { if (sample) { clearInterval(sample.t); if (sample.a) sample.a.pause(); sample = null; } };
  /* Ползунок: 12 клеток сверху вниз (сверху — громче); нажать или вести пальцем. */
  function slider(box, ch) {
    var c = P.VOL_CH.filter(function (x) { return x[0] === ch; })[0];
    var w = document.createElement('div');
    w.className = 'vsl';
    w.setAttribute('data-ch', ch);
    w.innerHTML = '<b></b><span class="vsl-col"></span><small class="vsl-lv"></small><small class="vsl-why"></small>';
    w.querySelector('b').textContent = c[1];
    w.querySelector('.vsl-why').textContent = c[2];
    var col = w.querySelector('.vsl-col');
    for (var L = LEVELS.length; L >= 1; L--) { var i = document.createElement('i'); i.setAttribute('data-l', L); col.appendChild(i); }
    function paint() {
      var L = levelOf(volNow(ch));
      col.querySelectorAll('i').forEach(function (i) { i.classList.toggle('on', +i.getAttribute('data-l') <= L); });
      w.querySelector('.vsl-lv').textContent = L + ' из ' + LEVELS.length;
    }
    function at(y) {
      var r = col.getBoundingClientRect();
      if (!r.height) return;
      var L = Math.round(LEVELS.length - (y - r.top) / r.height * LEVELS.length + 0.5);
      P.volSet(ch, Math.max(1, Math.min(LEVELS.length, L)));
      paint();
    }
    var drag = false;
    col.addEventListener('pointerdown', function (e) {
      drag = true;
      try { col.setPointerCapture(e.pointerId); } catch (x) { /* как есть */ }
      box.querySelectorAll('.vsl').forEach(function (v) { v.classList.toggle('act', v === w); });
      at(e.clientY);
      sampleStart(ch, box);
    });
    col.addEventListener('pointermove', function (e) { if (drag) at(e.clientY); });
    ['pointerup', 'pointercancel'].forEach(function (k) { col.addEventListener(k, function () { drag = false; }); });
    paint();
    return w;
  }
  /* Уровень L (1…12) ползунка ch — у персонажа на этом телефоне. */
  P.volSet = function (ch, L) {
    var m = myOut();
    if (!m) return;
    if (!m.vols || typeof m.vols !== 'object') volInit(m);
    m.vols[ch] = LEVELS[LEVELS.length - Math.max(1, Math.min(LEVELS.length, L))];
    m.volAt = Date.now();
    P.saveSoon ? P.saveSoon() : P.save();
    destsApply();
  };
  function volInit(m) { var v = +m.vol > 0 && +m.vol <= 1 ? +m.vol : LEVELS[MID]; m.vols = { q: v, t: v, n: v }; }
  /* Экран звука (06, 828): первый вход (opts.first) и раздел «ЗВУК» настроек (с наушником). */
  P.soundUI = function (box, onDone, opts) {
    opts = opts || {};
    P.soundStop();
    var m = myOut();
    if (m && (!m.vols || typeof m.vols !== 'object')) { volInit(m); P.save(); }
    box.innerHTML = '<p class="tab-title">ЗВУК</p><p class="hint"></p>';
    box.querySelector('.hint').textContent = (opts.first ? 'Выставьте громкость телефона на максимум (кнопками сбоку) и больше её не трогайте — ' +
      'громкость игры настраивается здесь. ' : 'Громкость телефона держите на максимуме. ') +
      'Ведите ползунок — звучит его звук; отпустили — звук повторяется, пока не возьмётесь за другой ползунок или не нажмёте «ГОТОВО». ' +
      'Тревоги звучат из динамика телефона на полной громкости.';
    if (opts.ear) {
      var er = document.createElement('div');
      er.className = 'ears sndv-ear';
      P.EARS.forEach(function (e) {
        var b = document.createElement('button');
        b.className = 'btn' + (earNow() === e[0] ? ' on' : '');
        b.setAttribute('data-ear', e[0]);
        b.textContent = e[1];
        b.addEventListener('click', function () {
          P.mine().ear = e[0]; P.save(); destsApply();
          er.querySelectorAll('.btn').forEach(function (x) { x.classList.toggle('on', x === b); });
          P.sound('note');
        });
        er.appendChild(b);
      });
      var eh = document.createElement('p');
      eh.className = 'set-head';
      eh.textContent = 'НАУШНИК';
      box.appendChild(eh);
      box.appendChild(er);
    }
    var row = document.createElement('div');
    row.className = 'sndv-row';
    P.VOL_CH.forEach(function (c) { row.appendChild(slider(box, c[0])); });
    box.appendChild(row);
    var go = document.createElement('button');
    go.className = 'btn';
    go.id = 'sndv-done';
    go.textContent = 'ГОТОВО';
    go.addEventListener('click', function () { P.soundStop(); P.sound('ok'); onDone(); });
    box.appendChild(go);
  };
  /* Короткий сигнал: в узел ползунка ch (по умолчанию «Уведомления»); loud — мимо громкости и наушника; ctx — свой контекст
     (OfflineAudioContext — перевести громкий сигнал в звук для динамика, П41). */
  function beep(f1, f2, dur, type, vol, at, loud, ch, ctx) {
    var c = ctx || ac(); if (!c) return;
    var t = (ctx ? 0 : c.currentTime) + (at || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.linearRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(loud || ctx ? c.destination : P.audioDest(c, ch || 'n'));
    o.start(t); o.stop(t + dur + 0.02);
  }
  /* Встроенные звуки: B(f1, f2, dur, type, vol, at) — рисует один сигнал. */
  function pattern(kind, B) {
    if (kind === 'key') B(1400, 0, 0.025, 'square', 0.025);
    else if (kind === 'ok') { B(880, 0, 0.07, 'square', 0.04); B(1320, 0, 0.09, 'square', 0.04, 0.08); }
    else if (kind === 'err') B(180, 140, 0.22, 'sawtooth', 0.05);
    else if (kind === 'note') { B(1000, 0, 0.06, 'square', 0.05); B(1000, 0, 0.06, 'square', 0.05, 0.12); B(1500, 0, 0.1, 'square', 0.05, 0.24); }
    else if (kind === 'cry') { B(520, 1150, 0.35, 'sawtooth', 0.12); B(1150, 980, 0.5, 'sawtooth', 0.14, 0.3); B(1000, 700, 0.5, 'sawtooth', 0.12, 0.75); }   // П69: замена крика, пока нет записи
    else if (kind === 'glitch') B(90, 2400, 0.25, 'sawtooth', 0.03);
  }
  P.sounds = function () { var g = P.game; return !!(g && g.sounds && !(P.state && P.state.mute)); };
  var FALLBACK = { msg: 'note', scan: 'none', win: 'ok', lose: 'err', remind: 'note', read: 'ok', task: 'note', ask: 'note', censor: 'err' }, own = null;   // scan без своего — тихо (дальше и так звук ответа); П38: remind, read (Т49-6 б)
  var LOUD = { loud: true };   // П40 (06, 540 (2)): громкий сигнал (провал взлома) — на максимуме, из динамика
  /* П41 (Т61-3 в): громкий звук в APK — переводится в 16 бит моно 22050 Гц и уходит в Java (динамик, громкость тревог на
     максимум); своё — до 10 с. Не вышло — встроенный громкий сигнал Java. */
  var RATE = 22050, pcmCache = {};
  function toB64(f32, vol) {
    var peak = 0, k;
    for (k = 0; k < f32.length; k++) peak = Math.max(peak, Math.abs(f32[k]));
    var m = (peak > 0 ? 0.9 / peak : 1) * (vol == null ? 1 : vol), by = new Uint8Array(f32.length * 2);
    for (k = 0; k < f32.length; k++) { var v = Math.max(-32768, Math.min(32767, Math.round(f32[k] * m * 32767))); by[2 * k] = v & 255; by[2 * k + 1] = (v >> 8) & 255; }
    var s = '';
    for (k = 0; k < by.length; k += 8192) s += String.fromCharCode.apply(null, by.subarray(k, k + 8192));
    return btoa(s);
  }
  /* o (П69): vol — доля громкости 0–1, cut — оборвать через столько секунд */
  function pcmOf(kind, url, o) {
    var key = (url || kind) + (o ? '@' + o.vol + ':' + o.cut : '');
    if (pcmCache[key]) return Promise.resolve(pcmCache[key]);
    var O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!O) return Promise.reject(new Error('нет OfflineAudioContext'));
    var job;
    if (url) {
      job = fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
        return new Promise(function (ok, no) { new O(1, RATE, RATE).decodeAudioData(ab, ok, no); });
      }).then(function (buf) {
        var off = new O(1, Math.max(1, Math.min(RATE * ((o && o.cut) || 10), Math.ceil(buf.duration * RATE))), RATE), src = off.createBufferSource();
        src.buffer = buf; src.connect(off.destination); src.start(0);
        return off.startRendering();
      });
    } else {
      var off = new O(1, Math.ceil(RATE * (kind === 'cry' ? 1.3 : 0.6)), RATE);
      pattern(FALLBACK[kind] || kind, function (f1, f2, dur, type, vol, at) { beep(f1, f2, dur, type, vol, at, true, null, off); });
      job = off.startRendering();
    }
    return job.then(function (r) { var b = toB64(r.getChannelData(0), o && o.vol); pcmCache[key] = b; return b; });
  }
  var loudEl = null, loudT = 0;
  function loudPlay(kind, url, o) {
    P.lastLoud = { url: url || '', kind: kind, vol: o ? o.vol : 1, cut: o ? o.cut : 0 };   // проверки
    P.lastSound = 'loud:' + (url ? 'file' : kind);
    if (plugin && plugin.loud) {
      pcmOf(kind, url, o).then(function (b) { return plugin.loud({ kind: kind, pcm: b, rate: RATE }); })
        .catch(function () { if (plugin && plugin.loud) plugin.loud({ kind: kind }).catch(function () { /* без звука */ }); });
      return;
    }
    try {
      if (o) P.loudStop();
      if (url) { var a = new Audio(url); if (window.SG_STAND && window.SG_STAND.mute) a.muted = true; a.volume = o ? o.vol : 1; a.play().catch(function () {}); if (o) { loudEl = a; if (o.cut) loudT = setTimeout(P.loudStop, o.cut * 1000); } }
      else pattern(FALLBACK[kind] || kind, function (f1, f2, dur, type, vol, at) { beep(f1, f2, dur, type, Math.min(0.3, (vol || 0.05) * 2.4) * (o ? o.vol : 1), at, true); });
    } catch (e) { /* без звука */ }
  }
  P.loudFile = function (url) { loudPlay('note', url); };   // П67 (367): кусок речи — из динамика
  /* П69 (241, 886): крик каскада — из динамика, громкость и обрыв заданы; нет записи — встроенный сигнал 'cry' */
  P.loudCry = function (url, vol, cut) { loudPlay('cry', url, { vol: vol, cut: cut || 0 }); };
  P.loudStop = function () {
    clearTimeout(loudT);
    if (loudEl) { try { loudEl.pause(); } catch (e) { /* уже */ } loudEl = null; }
    if (plugin && plugin.loud) plugin.loud({ kind: 'cry', pcm: toB64(new Float32Array(400)), rate: RATE }).catch(function () { /* без звука */ });   // короткая тишина вместо прежнего звука
  };
  /* opt (П41): loud — громко, из динамика (действие «Короткий сигнал», Т61-3 в); quiet — на ползунке «Тихий» (06, 828).
     Свой звук из пакета: его loud / quiet (SG.soundLoud: без поля громкий только «мини-игра: провал»); у действия — важнее. */
  P.sound = function (kind, opt) {
    opt = opt || {};
    // П32 (06, 185): первое чтение сюжетного файла — прочие звуки вибрацией
    if (kind !== 'key' && P.hushOn && P.hushOn()) return;   // П64 (418)
    if (kind !== 'key' && P.storyQuiet && P.storyQuiet()) { if (navigator.vibrate) navigator.vibrate(60); return; }
    if (!P.sounds() || (kind !== 'key' && P.autoMe && P.autoMe())) return;   // П54 (351): авторежим — молча
    if (LOUD[kind]) {
      if (plugin && plugin.loud) { plugin.loud({ kind: kind }).catch(function () { beep(180, 140, 0.22, 'sawtooth', 0.12, 0, true); }); P.lastSound = kind; return; }
      P.lastSound = kind;
      try { beep(180, 140, 0.22, 'sawtooth', 0.12, 0, true); } catch (e) { /* без звука */ }
      return;
    }
    // П25 (06, 152): свой звук из пакета (по главе и персонажу)
    var x = kind !== 'key' && P.game && P.state ? SG.soundEntry(P.game, kind, P.state.account, P.state.chapter) : null;
    var u = x && P.mediaUrl ? P.mediaUrl(x.file) : '';
    var loud = opt.loud != null ? !!opt.loud : !!(u && SG.soundLoud(x));
    var ch = opt.quiet || (u && x.quiet) ? 'q' : 'n';
    if (loud && kind !== 'key') { loudPlay(kind, u); return; }
    if (u) {
      try { if (own) own.pause(); own = new Audio(u); if (window.SG_STAND && window.SG_STAND.mute) own.muted = true; P.audioOut(own, ch); own.play().catch(function () {}); P.lastSound = x.file; } catch (e) { /* без звука */ }
      return;
    }
    P.lastSound = kind;
    if (FALLBACK[kind]) kind = FALLBACK[kind];
    try { pattern(kind, function (f1, f2, dur, type, vol, at) { beep(f1, f2, dur, type, vol, at, false, ch); }); } catch (e) { /* без звука */ }
  };


  /* П40 (06, 544): окно правил — текст как есть (переносы строк), без разметки; П41 (Т61-5 б) — и с экрана ожидания. */
  P.rulesShow = function (title, text) {
    var t = document.createElement('div');
    t.className = 'rules-text';
    t.textContent = text;
    P.dialog({ title: title, html: t, buttons: [{ label: 'Закрыть', cls: 'dim' }] });
  };

  /* ---------- настройки игрока: код настроек (П39, К3-б2) ----------
     Окно — по образцу «Первого входа» (Т44-2 в — П-115): название — краткое описание — выбор. Код — один у всех (0000), во всех
     главах (06, 791; свои коды и «до главы N» П39 не действуют). Ниже — «Функции» (доступные персонажу пароли и
     голосовые команды — коды с названием funcTitle, 06, 178) и «Программы»: ПЕРЕХВАТ и ВЗЛОМ открываются отсюда временной
     вкладкой (Т56-6 б; в ИНВ их нет), «РАСКРЫТИЕ» (П45; story.js), дальше — действия других модулей (P.settingsMore: «Проверка линии»). */
  function setRow(box, key, name, why, opts, cur, fn) {
    var row = document.createElement('div');
    row.className = 'perm set';
    row.setAttribute('data-set', key);
    row.innerHTML = '<span class="pt"><b></b><small></small></span><span class="opts"></span>';
    row.querySelector('b').textContent = name;
    row.querySelector('small').textContent = why;
    var o = row.querySelector('.opts');
    opts.forEach(function (x) {
      var b = document.createElement('button');
      var on = typeof cur === 'function' ? cur(x[0]) : cur === x[0];
      b.className = 'btn small' + (on ? ' on' : '');
      b.setAttribute('data-v', x[0]);
      b.textContent = x[1];
      b.addEventListener('click', function () { P.sound('key'); fn(x[0]); P.save(); if (P.menuSync) P.menuSync(); P.settings(); });
      o.appendChild(b);
    });
    box.appendChild(row);
  }
  function setHead(box, t) {
    var h = document.createElement('p');
    h.className = 'set-head';
    h.textContent = t;
    box.appendChild(h);
  }
  P.settings = function () {
    var st = P.state, g = P.game, box = $('setwin-body');
    var keepScroll = $('setwin').classList.contains('on') ? box.scrollTop : 0;
    box.innerHTML = '<p class="tab-title">НАСТРОЙКИ</p>';
    setRow(box, 'mute', 'Звуки интерфейса', g.sounds ? 'Щелчки кнопок, сигналы окон и уведомлений.' : 'Отключены в пакете игры.',
      [['on', 'ВКЛ'], ['off', 'ВЫКЛ']], st.mute ? 'off' : 'on', function (v) { st.mute = v === 'off'; });
    // П40 (06, 540 (4)), П41 (06, 828): раздел «ЗВУК» — наушник и три ползунка громкости (отдельный экран)
    if (P.acc()) {
      var vr = document.createElement('div');
      vr.className = 'perm set';
      vr.setAttribute('data-set', 'snd');
      vr.innerHTML = '<span class="pt"><b>Звук</b><small></small></span><span class="opts"><button class="btn small" id="set-sound">НАСТРОИТЬ</button></span>';
      vr.querySelector('small').textContent = 'Наушник: ' + P.EARS.filter(function (e) { return e[0] === earNow(); })[0][1] + '. ' +
        (myOut() && (myOut().vols || myOut().vol) ? P.VOL_CH.map(function (c) { return c[1] + ' ' + P.volLevel(c[0]); }).join(', ') + ' (из ' + LEVELS.length + ').' :
          'Громкость не настроена: полная.');
      vr.querySelector('#set-sound').addEventListener('click', function () { P.sound('key'); P.soundUI(box, function () { P.settings(); }, { ear: true }); box.scrollTop = 0; });
      box.appendChild(vr);
    }
    if (g.keyboard !== 'sys') setRow(box, 'kbd', 'Клавиатура', 'Чем набирать текст в чатах и заметках; меняется для новых окон и полей.',   // П-54
      [['own', 'ПРИЛОЖЕНИЯ'], ['sys', 'ТЕЛЕФОНА']], st.kbd === 'sys' ? 'sys' : 'own', function (v) { st.kbd = v; });
    setRow(box, 'menu', 'Нижнее меню', 'Вкладки внизу экрана: пиксельные иконки или три буквы.',   // П37 (Т54-18 а)
      [['icons', 'ИКОНКИ'], ['classic', 'КЛАССИКА']], st.menuLook === 'classic' ? 'classic' : 'icons', function (v) { st.menuLook = v; });
    setRow(box, 'sec', 'Разделы вкладок', 'Экран разделов: иконки сеткой или строки, как папки.',   // Т57-2 б
      [['icons', 'ИКОНКИ'], ['classic', 'КЛАССИКА']], st.secLook === 'classic' ? 'classic' : 'icons', function (v) { st.secLook = v; });
    if (P.acc() && P.modState('chat') !== 'hidden') setRow(box, 'vf', 'Голосовой ввод в чатах', 'Сообщения, набранные голосом: свёрнуты до слова «голос» (раскрыть — нажать) или видны целиком.',   // П40 (06, 179)
      [['fold', 'СВОРАЧИВАТЬ'], ['show', 'ПОКАЗЫВАТЬ']], st.voiceShow ? 'show' : 'fold', function (v) { st.voiceShow = v === 'show'; if (P.voiceFoldReset) P.voiceFoldReset(); });
    // П41 (К3-г (3); Т44-2 в — П-115): порядок чатов в СВЗ
    if (P.acc() && P.modState('chat') !== 'hidden') setRow(box, 'corder', 'Порядок чатов', 'Система, общий, персонажи по порядку — или сверху чат с последним сообщением.',
      [['def', 'ПО ПОРЯДКУ'], ['last', 'ПО ПОСЛЕДНЕМУ']], st.chatOrder === 'last' ? 'last' : 'def', function (v) { st.chatOrder = v === 'last' ? 'last' : ''; if (P.renderChat) P.renderChat(); });
    // П46 (06, 834): строки «Отдельные вкладки» (Т56-5 а) нет — закрепление вкладкой предметом «Настройка» в ИНВ
    // П40 (06, 544): «Правила» — «Общие правила» (игры) и «Личные правила» (персонажа)
    var me = P.acc(), rl = [['all', 'ОБЩИЕ ПРАВИЛА', String(g.rulesText || '')], ['me', 'ЛИЧНЫЕ ПРАВИЛА', me ? String(me.rulesText || '') : '']]
      .filter(function (x) { return x[2].trim(); });
    if (rl.length) {
      setHead(box, 'ПРАВИЛА');
      rl.forEach(function (x) {
        var b = document.createElement('button');
        b.className = 'btn';
        b.setAttribute('data-rules', x[0]);
        b.textContent = x[1];
        b.addEventListener('click', function () { P.sound('key'); P.rulesShow(x[1], x[2]); });
        box.appendChild(b);
      });
    }
    // «Функции» — пароли и голосовые команды, доступные персонажу
    setHead(box, 'ФУНКЦИИ');
    var fs = SG.funcsFor(g, P.flatState()).concat(P.acc() && P.toolPhrases && P.modState('voice') === 'on' ? P.toolPhrases().filter(function (x) { return !x.hid; }).map(function (x) { return { title: x.name, code: '', voice: x.text }; }) : []);   // П55: и предметы
    if (!fs.length) { var e = document.createElement('p'); e.className = 'hint set-none'; e.textContent = 'Доступных паролей и голосовых команд нет.'; box.appendChild(e); }
    fs.forEach(function (f) {
      var r = document.createElement('div');
      r.className = 'perm func';
      r.innerHTML = '<span class="pt"><b></b><small></small></span>';
      r.querySelector('b').textContent = f.title;
      r.querySelector('small').textContent = [f.code ? 'пароль: ' + f.code : '', f.voice ? 'голосом: «' + f.voice + '»' : ''].filter(Boolean).join(' · ');
      box.appendChild(r);
    });
    // «Программы» — ПЕРЕХВАТ и ВЗЛОМ временной вкладкой; действия модулей
    var acts = ['spy', 'hack'].filter(function (t) { var b = document.querySelector('#tabs button[data-tab=' + t + ']'); return b && !b.hidden; })
      .map(function (t) { return { act: t, label: document.querySelector('#tabs button[data-tab=' + t + ']').textContent, fn: function () { P.openProg(t); } }; })
      .concat(P.acc() && P.revealOpen ? [{ act: 'reveal', label: 'РАСКРЫТИЕ', fn: P.revealOpen }] : [])   // П45 (Т67-9 а; 06, 675): у всех
      .concat(P.acc() && P.extraOpen ? [{ act: 'extra', label: (g.texts && g.texts.extraTitle) || SG.DEFAULT_TEXTS.extraTitle, fn: P.extraOpen }] : [])   // П54 (06, 887)
      .concat((P.settingsMore ? P.settingsMore() : []).map(function (b, i) { return { act: 'more' + i, label: b.label, fn: b.fn }; }));
    if (acts.length) setHead(box, 'ПРОГРАММЫ');
    acts.forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn';
      b.setAttribute('data-act', a.act);
      b.textContent = a.label;
      b.addEventListener('click', function () { P.sound('key'); P.closeSettings(); setTimeout(a.fn, 30); });
      box.appendChild(b);
    });
    var c = document.createElement('button');
    c.className = 'btn dim';
    c.id = 'setwin-close';
    c.textContent = 'ЗАКРЫТЬ';
    c.addEventListener('click', function () { P.sound('key'); P.closeSettings(); });
    box.appendChild(c);
    if (!$('setwin').classList.contains('on')) P.pushLayer('setwin');
    box.scrollTop = keepScroll;
  };
  P.closeSettings = function () { if (P.stack.length && P.stack[P.stack.length - 1].id === 'setwin') P.closeTop(); };

  /* ---------- уведомления (Е) ---------- */
  P.notice = function (title, text, o) {
    if (P.autoMe && P.autoMe()) return;   // П54 (351)
    if ((P.hushOn && P.hushOn()) || P.glitchHush()) { P.later(function () { P.notice(title, text, o); }); return; }   // П64; Р5
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    var snd = o && typeof o.sound === 'string' ? o.sound : 'note';   // П38 (Т49-6 б): своё событие звука окна ('remind'); '' — без звука
    if (snd) P.sound(snd);
    var jam = P.jamLevel();
    var seed = o && o.seq ? o.seq : Date.now();
    P.dialog({ title: SG.jam(P.fillVars(title) || 'СООБЩЕНИЕ', jam, seed + 't'), cls: 'notice', text: SG.jam(P.fillVars(text || ''), jam, seed),
      buttons: o && o.buttons });   // П35 (Т50-3 в): окно-напоминание — со своими кнопками
  };

  /* ---------- помехи: глава, авария, сбой ---------- */
  P.jamLevel = function () {
    var g = P.game, st = P.state;
    if (!g || !st) return 0;
    var ch = g.chapters[(st.chapter || 1) - 1];
    var lv = ch ? ch.jam || 0 : 0;
    if (alarm && alarm.on && alarm.jam) lv = Math.max(lv, 2);
    if (active().some(function (a) { return a.g.fx.indexOf('jam') >= 0; })) lv = Math.max(lv, 2);
    return lv;
  };

  /* ---------- аварийный режим (Ж) ---------- */
  var alarm = null, siren = null, alarmAll = null, alarmMine = null;
  function alarmApply(v) {
    var was = alarm && alarm.on;
    if (P.autoMe && P.autoMe()) v = null;   // П54 (351)
    alarm = v && v.on ? v : null;
    var on = !!alarm;
    document.body.classList.toggle('alarm-on', on && alarm.red !== false);
    $('alarm-title').textContent = on ? alarm.title || P.game.texts.alarm : '';
    $('alarm-text').textContent = on ? alarm.text || '' : '';
    $('alarm').classList.toggle('on', on && alarm.full !== false && !hidden);
    if (on && !was) { hidden = false; $('alarm').classList.toggle('on', alarm.full !== false); P.glitch(); }
    // звук, вибрация, фонарик: в APK — служба (из сети) или местно через плагин; в браузере — здесь
    if (plugin) {
      if (!Net.up) plugin.alarm({ on: on, siren: on && alarm.siren !== false, vibrate: on && alarm.vibrate !== false, torch: on && alarm.torch !== false,
        title: on ? alarm.title || '' : '', text: on ? alarm.text || '' : '' });
    } else {
      if (on && alarm.siren !== false && !siren && !window.SG_DESK) sirenStart();
      if (!on || alarm.siren === false) sirenStop();
      if (navigator.vibrate) navigator.vibrate(on && alarm.vibrate !== false ? [700, 300, 700, 300, 700, 300, 700] : 0);
    }
    banners();
  }
  P.alarmFull = function () { return !!(alarm && alarm.on && alarm.full !== false); };   // В2: идёт тревога на весь экран
  var hidden = false;
  $('alarm-hide').addEventListener('click', function () { hidden = true; $('alarm').classList.remove('on'); });
  function sirenStart() {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 1000;
    l.frequency.value = 0.5; lg.gain.value = 380;
    l.connect(lg); lg.connect(o.frequency);
    g.gain.value = 0.08;
    o.connect(g); g.connect(c.destination);
    o.start(); l.start();
    siren = { o: o, l: l };
    var my = siren, ss = alarm && alarm.sirenSec != null ? +alarm.sirenSec : 10;   // П67 (192): на телефонах — только sirenSec с
    if (ss > 0) setTimeout(function () { if (siren === my) { sirenStop(); siren = { o: { stop: function () {} }, l: { stop: function () {} } }; } }, ss * 1000);
  }
  function sirenStop() { if (siren) { try { siren.o.stop(); siren.l.stop(); } catch (e) { /* уже */ } siren = null; } }

  /* ---------- сбои и состояния персонажа (З, М5) ---------- */
  function mineG() { var m = P.acc() ? P.mine() : null; if (m && !Array.isArray(m.glitches)) m.glitches = []; return m ? m.glitches : []; }
  function active() {
    var g = P.game; if (!g) return [];
    var now = Date.now();
    return mineG().filter(function (x) { return !x.until || x.until > now; })
      .map(function (x) { return { x: x, g: SG.byId(g.glitches, x.id) }; }).filter(function (a) { return a.g; });
  }
  P.activeGlitches = active;
  /* Р5 (864): сбой с отметкой «уведомления ждут»; без срока — держит не дольше 5 минут: фразу могут и не расслышать */
  P.glitchHush = function () { return !!(P.game && P.state && P.acc()) && active().some(function (a) { return a.g.hush && (a.x.until || Date.now() - (a.x.at || 0) < 300000); }); };
  P.scanBlocked = function () { return active().some(function (a) { return a.g.kind === 'scanner'; }); };
  P.startGlitch = function (id) {
    var g = SG.byId(P.game.glitches, id);
    if (!g || !P.acc()) return;
    if (P.resting && P.resting()) return;   // П66 (412): во время отдыха сбоев нет
    if (g.kind === 'fake') { P.notice(g.name, g.text); return; }
    var list = mineG().filter(function (x) { return x.id !== id; });
    var m = P.mine();
    m.glitches = list.concat([{ id: id, at: Date.now(), until: g.seconds ? Date.now() + g.seconds * 1000 : 0 }]);
    P.save();
    P.glitch();
    P.sound('glitch');
    if (navigator.vibrate) navigator.vibrate([40, 30, 40, 30, 200]);
    if (g.text) P.dialog({ title: g.name, warn: !g.state, text: g.text });
    if (g.fix === 'say' && P.voiceSync) P.voiceSync();
    paint();
  };
  P.fixGlitch = function (id) {
    var m = P.mine();
    var before = mineG().length;
    m.glitches = mineG().filter(function (x) { return id && x.id !== id; });
    P.save();
    paint();
    return before !== m.glitches.length;
  };
  /* П73: игрок снял сбой сам — действия сбоя (fixActions) */
  P.glitchFixed = function (g) { var l = (g && g.fixActions) || []; if (l.length) setTimeout(function () { P.doActions(l); }, 60); };
  var FX = ['noise', 'shift', 'blur', 'invert', 'dark', 'bright', 'tunnel', 'shake', 'tint', 'scramble', 'jam'];
  function paint() {
    var app = $('app');
    var act = active();
    FX.forEach(function (f) { app.classList.toggle('gl-' + f, act.some(function (a) { return a.g.kind === 'visual' && a.g.fx.indexOf(f) >= 0; })); });
    var bar = $('glitchbar');
    var heavy = act.filter(function (a) { return a.g.fix !== 'time' || !a.x.until; });
    bar.classList.toggle('on', !!heavy.length);
    bar.textContent = heavy.map(function (a) {
      return (a.g.state ? '◆ ' : '⚠ ') + a.g.name.toUpperCase() + (a.g.fix === 'shake' ? ' — ВСТРЯХНИТЕ ТЕЛЕФОН' : a.g.fix === 'code' ? ' — НУЖЕН КОД РЕМОНТА' : a.g.fix === 'say' && a.g.say ? ' — ' + (P.game.texts.sayTitle || 'ПРОИЗНЕСИТЕ') + ': ' + (/\{роль\}/i.test(a.g.say) ? P.game.texts.sayRole || SG.DEFAULT_TEXTS.sayRole : '«' + a.g.say + '»') : '');
    }).join(' · ');
  }
  P.paintGlitches = paint;
  /* П25 (06, 141): сбои «0/1» (везде или только в чатах) и «не те буквы» — доля растёт со временем сбоя. */
  function growLv(a) { var t = (Date.now() - (a.x.at || Date.now())) / 60000; return Math.min(a.g.max, a.g.start + t * a.g.grow) / 100; }
  function fxLv(f) { return active().filter(function (a) { return a.g.kind === 'visual' && a.g.fx.indexOf(f) >= 0; }).reduce(function (m, a) { return Math.max(m, growLv(a)); }, 0); }
  P.typoLevel = function () { return P.state && P.acc() ? fxLv('typo') : 0; };
  setInterval(function () { if (!P.bitsSet || !P.game || !P.state) return; var on = !!P.acc(); P.bitsSet('glitch', on ? fxLv('bits') : 0, on ? fxLv('bitschat') : 0); }, 1000);
  // встряхнуть: 3 сильных рывка за 2 секунды
  var jolts = [];
  P.shake = function () {
    P.hook('shake');   // П16: событие телефона «встряхнули»
    var fixed = active().filter(function (a) { return a.g.fix === 'shake'; });
    if (!fixed.length) return;
    var m = P.mine();
    m.glitches = mineG().filter(function (x) { return !fixed.some(function (a) { return a.x === x; }); });
    P.save();
    paint();
    P.sound('ok');
    if (navigator.vibrate) navigator.vibrate(60);
    fixed.forEach(function (a) { P.glitchFixed(a.g); });
  };
  window.addEventListener('devicemotion', function (e) {
    var a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    var mag = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (Math.abs(mag - 9.8) < 14) return;
    var t = Date.now();
    jolts = jolts.filter(function (x) { return t - x < 2000; });
    if (!jolts.length || t - jolts[jolts.length - 1] > 150) jolts.push(t);
    if (jolts.length >= 3) { jolts = []; P.shake(); }
  });
  // случайные сбои по главам (З2): раз в минуту с вероятностью 1/«раз в N минут»
  setInterval(function () {
    var g = P.game, st = P.state;
    if (!g || !st || !P.acc() || P.preview) return;
    g.glitches.forEach(function (x) {
      if (!x.every) return;
      if (x.chapters.length && x.chapters.indexOf(st.chapter) < 0) return;
      if (!SG.allowed(x.who, st.account)) return;
      if (active().some(function (a) { return a.g.id === x.id; })) return;
      if (Math.random() < 1 / x.every) P.startGlitch(x.id);
    });
  }, 60000);
  var hushWas = false;
  setInterval(function () { if (P.game && P.acc()) { paint(); tickBanners(); } var h = P.glitchHush(); if (hushWas && !h && P.flushLater) P.flushLater(); hushWas = h; }, 1000);

  P.on('kind:glitch', function (b) { P.startGlitch(b.id); });
  P.on('kind:fix', function (b) {
    var ok = P.fixGlitch(b.id);
    if (ok) { P.sound('ok'); P.dialog({ title: 'СИСТЕМА ВОССТАНОВЛЕНА' }); }
  });

  /* ---------- состояние сети: авария, отсчёт, голосование ---------- */
  var countdown = null, vote = null;
  P.on('state', function (key, v) {
    if (key === 'alarm') { alarmAll = v; alarmApply(alarmMine && alarmMine.on ? alarmMine : v); }
    // П20 (Т20-3 А): авария одному телефону — «alarm@<персонаж>»; своя перебивает общую, снимается только на этом телефоне
    else if (P.state && P.state.account && key === 'alarm@' + P.state.account) { alarmMine = v; alarmApply(v && v.on ? v : alarmAll); }
    else if (key === 'countdown') { countdown = v && v.on ? v : null; banners(); }
    else if (key === 'vote') voteState(v);
  });
  P.on('route', function () { banners(); paint(); });

  function mmss(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function banners() {
    var box = $('banners');
    box.innerHTML = '';
    if (alarm) {
      var a = document.createElement('button');
      a.className = 'banner warn';
      a.textContent = '⚠ ' + (alarm.title || P.game.texts.alarm);
      a.addEventListener('click', function () { hidden = false; $('alarm').classList.add('on'); });
      box.appendChild(a);
    }
    if (countdown && !countdown.line) {
      var c = document.createElement('div');
      c.className = 'banner cd';
      c.innerHTML = '<span class="t"></span><span class="v"></span>';
      c.querySelector('.t').textContent = countdown.title || 'ОТСЧЁТ';
      box.appendChild(c);
    }
    if (vote && voteForMe()) {
      var v = document.createElement('button');
      v.className = 'banner vote';
      v.innerHTML = '<span class="t"></span><span class="v"></span>';
      v.querySelector('.t').textContent = 'ГОЛОСОВАНИЕ: ' + (vote.title || '') + (myVote() != null ? ' ✓' : '');
      v.addEventListener('click', voteDialog);
      box.appendChild(v);
    }
    tickBanners();
  }
  function tickBanners() {
    var c = document.querySelector('#banners .cd .v');
    if (c && countdown) {
      var left = countdown.until - Net.now();
      c.textContent = mmss(left);
      c.parentNode.classList.toggle('zero', left <= 0);
      if (left <= 0 && !countdown.buzzed) { countdown.buzzed = true; if (navigator.vibrate) navigator.vibrate([300, 100, 300]); P.sound('err'); }
    }
    var v = document.querySelector('#banners .vote .v');
    if (v && vote) v.textContent = mmss(vote.until - Net.now());
  }

  /* ---------- голосования (В6) ---------- */
  function voteForMe() { return P.acc() && (!vote.to || !vote.to.length || vote.to.indexOf(P.state.account) >= 0); }
  function myVote() { var x = Net.state['v:' + vote.id + ':' + P.state.account]; return x == null ? null : x; }
  function tally(v) {
    var n = v.options.map(function () { return 0; });
    Object.keys(Net.state).forEach(function (k) {
      if (k.indexOf('v:' + v.id + ':') === 0) { var i = Net.state[k]; if (n[i] != null) n[i]++; }
    });
    return n;
  }
  P.tally = tally;
  function voteState(v) {
    var prev = vote;
    vote = v && v.on ? v : null;
    if (!vote && prev && v && v.id === prev.id && !v.quiet && !(P.finalOn && P.finalOn()) && P.acc() && (!v.to || !v.to.length || v.to.indexOf(P.state.account) >= 0)) {
      var n = tally(v), best = Math.max.apply(null, n.concat([0]));
      var win = v.options.filter(function (o, i) { return n[i] === best && best > 0; });
      P.dialog({ title: 'ИТОГ ГОЛОСОВАНИЯ', text: '**' + (v.title || '') + '**\n\n' + v.options.map(function (o, i) { return o + ': ' + n[i]; }).join('\n') +
        (win.length ? '\n\nВыбрано: **' + win.join(', ') + '**' : '') });
    }
    if (vote && voteForMe() && (!prev || prev.id !== vote.id)) { P.sound('note'); if (navigator.vibrate) navigator.vibrate([100, 50, 100]); if (vote.win && !(P.finalOn && P.finalOn())) P.later(function () { if (vote && myVote() == null) voteDialog(); }); }
    banners();
  }
  function voteDialog() {
    if (!vote) return;
    var mineV = myVote();
    P.dialog({ title: 'ГОЛОСОВАНИЕ', text: '**' + (vote.title || '') + '**' + (mineV != null ? '\n\nВаш голос: ' + vote.options[mineV] + '. Можно изменить.' : ''),
      buttons: vote.options.map(function (o, i) {
        return { label: (i === mineV ? '✓ ' : '') + o, fn: function () {
          if (!Net.up) { P.dialog({ title: P.game.texts.offline, warn: true }); return; }
          Net.set('v:' + vote.id + ':' + P.state.account, i);
          P.sound('ok');
          setTimeout(banners, 300);
        } };
      }).concat([{ label: 'Закрыть', cls: 'dim' }]) });
  }

  /* ---------- подключение к сети по QR «СЕТЬ» (А6) ---------- */
  P.netUrl = function (u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^wss?:\/\//i.test(u)) u = 'ws://' + u;
    if (!/:\d+(\/|$)/.test(u.replace(/^wss?:\/\//, ''))) u = u.replace(/\/?$/, '') + ':8790';
    return u;
  };
  P.joinNet = function (url) {
    var st = P.state;
    url = P.netUrl(url);
    if (!url) return;
    var same = st.net && st.net.url === url;
    // другой адрес того же центра (шлюз, новый IP) — отметку «до какого сообщения видели» сохраняем:
    // центр сам сверит epoch и пришлёт всё, если это другой центр
    st.net = same ? st.net : { url: url, epoch: st.net && st.net.epoch || null, seq: st.net && st.net.seq || 0 };
    P.save();
    P.startNet();
    P.sound('ok');
    P.route();
    P.netStatus();
  };

  /* Окно «СЕТЬ»: живая проверка — почему нет связи и что сделать (замечание автора 16.11: «висит на подключении»). */
  var netTimer = 0;
  P.netText = function (url, up, d) {
    var host = String(url || '').replace(/^wss?:\/\//, '');
    var L = [url === Net.AUTO ? 'Центр: **ищу сам** (точка доступа мастера, затем вся сеть Wi-Fi)' : 'Центр: **' + host + '**', ''];
    if (url === Net.AUTO && !up) {
      L.push('○ ' + ((d && d.errText) || Net.info || 'Поиск…'));
      L.push('', 'Что сделать: подключите телефон к **точке доступа мастера**; на телефоне мастера должен быть запущен центр (пульт мастера → «Запустить центр»). Телефон найдёт его сам. Не находит — отсканируйте QR «СЕТЬ» с пульта мастера.');
      return L.join('\n');
    }
    if (up) { L.push('**● СВЯЗЬ ЕСТЬ**'); return L.join('\n'); }
    d = d || {};
    L.push('○ Подключение… ' + (d.tries ? 'попытка ' + d.tries : ''));
    if (d.errText) L.push('Последняя попытка: **' + d.errText + '**');
    if (!d.tries && !d.errText) return L.join('\n');
    L.push('', 'ПРОВЕРКА СЕТИ');
    if (d.wifi === false) L.push('✗ Нет Wi-Fi. Включите Wi-Fi и подключитесь к сети игры.');
    else if (d.wifi) L.push('✓ Wi-Fi есть' + (d.ips && d.ips.length ? ', адрес этого телефона ' + d.ips[0] : ''));
    if (d.same === false) L.push('✗ Центр в другой сети. Подключите оба телефона к одной сети Wi-Fi (не к гостевой).');
    else if (d.same === true) L.push('✓ Центр в той же сети');
    if (d.vpn) L.push('✗ **Включён VPN** (значок ключа вверху экрана). Выключите его на время игры: VPN уводит адрес центра в интернет.');
    else if (d.vpn === false) L.push('✓ VPN выключен');
    var e = d.err || '';
    L.push('');
    if (e === 'refused') L.push('Что сделать: на телефоне-центре откройте пульт мастера → «Запустить центр».');
    else if (e === 'notcenter' || e === 'badaddr') L.push('Что сделать: отсканируйте QR «СЕТЬ» заново.');
    else if (d.vpn) L.push('Что сделать: выключите VPN на этом телефоне и на телефоне-центре. Связь появится сама.');
    else if (e === 'timeout' || e === 'unreach' || d.browser) {
      L.push('Что сделать: проверьте, что телефон подключён к **точке доступа мастера**, а не к домашнему Wi-Fi (телефон мог перескочить сам). Связь вернётся сама; если нет — «Переподключить».');
      L.push('• Откройте в Chrome на этом телефоне **http://' + host.replace(/\/.*$/, '') + '** — должно показаться SIGNALY CENTER OK.');
      L.push('• Не открывается — проверьте, что на телефоне мастера включена точка доступа и запущен центр; если точку перезапускали и адрес сменился — покажите QR «СЕТЬ» заново.');
      L.push('• Открывается — напишите разработчику, что видно в этом окне.');
    }
    return L.join('\n');
  };
  P.netStatus = function () {
    if (!Net.url) return;
    P.dialog({ title: 'СЕТЬ', text: P.netText(Net.url, Net.up, null), buttons: [
      { label: 'Переподключить', keep: true, fn: function () { P.startNet(); P.sound('key'); } }, { label: 'Закрыть', cls: 'dim' }] });
    clearInterval(netTimer);
    var tick = function () {
      if ($('dlg-title').textContent !== 'СЕТЬ' || !$('dlg').classList.contains('on') || !Net.url) { clearInterval(netTimer); return; }
      Net.diag().then(function (d) {
        if ($('dlg-title').textContent !== 'СЕТЬ' || !$('dlg').classList.contains('on')) return;
        $('dlg-text').innerHTML = SG.markup(P.netText(Net.url, Net.up, d));
      });
    };
    netTimer = setInterval(tick, 1500);
    tick();
  };
  function loginNet() {
    var ln = $('login-net');
    if (!ln) return;
    if (!Net.url) { ln.textContent = ''; return; }
    var host = Net.url === Net.AUTO ? 'поиск центра' : Net.url.replace(/^ws:\/\//, '');
    ln.textContent = Net.up ? '● СЕТЬ: ' + host : '○ НЕТ СВЯЗИ: ' + host + (Net.info ? ' — ' + Net.info : '') + ' · ПРОВЕРИТЬ';
  }
  P.on('net', loginNet);
  P.on('route', loginNet);
  Net.on('link', loginNet);
  $('login-net').addEventListener('click', function () { P.netStatus(); });
  $('bar-net').addEventListener('click', function () { P.netStatus(); });

  /* ---------- QR на экране телефона (передача блока, адрес сети) ---------- */
  P.qr = function (text, size) {
    var q = window.qrcode(0, 'M');
    q.addData(String(text));
    q.make();
    var n = q.getModuleCount(), cell = Math.max(3, Math.floor((size || 260) / (n + 8)));
    var c = document.createElement('canvas');
    c.width = c.height = cell * (n + 8);
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * cell, (r + 4) * cell, cell, cell);
    c.className = 'qr-show';
    return c;
  };
  P.shareBlock = function (b) {
    var box = document.createElement('div');
    box.style.textAlign = 'center';
    box.appendChild(P.qr('SGB:' + b.id));
    var p = document.createElement('p');
    p.className = 'hint';
    p.textContent = 'Пусть другой игрок отсканирует этот код: КОД → «СКАНИРОВАТЬ QR».';
    box.appendChild(p);
    P.dialog({ title: 'ПЕРЕДАТЬ: ' + (b.title || ''), html: box });
  };

  /* ---------- П40 (06, 248, 179): голосовой ввод «нажми и говори» ----------
     Кнопка 🎤 (функция «Голосовой ввод») в «СВЯЗИ» и «ЗАМЕТКАХ»: нажал — кнопка горит, говоришь; отпустил — надиктованное
     текстом сразу уходит (fn): что надиктовано, до отправки не видно. В APK слушает служба (свободное распознавание Vosk,
     плагин voiceDictate; текст — событие {t:'voice', dictation}); в браузере — проба: сказанное набирают. */
  var dict = null;
  function toast(t) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = t;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1800);
  }
  function heardNothing() { P.sound('err'); toast('НИЧЕГО НЕ РАССЛЫШАНО'); }
  /* В2 (06, 875): микрофон — и записи, и фильтру, и шпиону (в APK шпиону шлёт служба) */
  function spoken(d, t) { d.fn(t); if (P.spyRelay) P.spyRelay(t, false); if (P.censorHeard) setTimeout(function () { P.censorHeard(t); }, 60); }
  P.dictateOn = function () { return !!(dict && !dict.wait); };
  P.dictateBtn = function (b, fn, free) {   // free — П72: письмо; и без функции «Голосовой ввод»
    function down(e) {
      if ((!free && P.modState('dictate') !== 'on') || dict) return;
      e.preventDefault();
      dict = { fn: fn, b: b };
      b.classList.add('on');
      if (navigator.vibrate) navigator.vibrate(30);
      if (plugin && plugin.voiceDictate) plugin.voiceDictate({ on: true }).catch(function () {});
    }
    function up() {
      if (!dict || dict.b !== b || dict.wait) return;
      b.classList.remove('on');
      var d = dict;
      if (plugin && plugin.voiceDictate) {
        d.wait = setTimeout(function () { if (dict === d) { dict = null; heardNothing(); } }, 6000);
        plugin.voiceDictate({ on: false }).catch(function () {});
        return;
      }
      dict = null;
      var form = document.createElement('div');
      form.innerHTML = '<p class="dim">Распознавание есть только в приложении на телефоне. Здесь сказанное можно набрать.</p>' +
        '<label class="field">Что сказано<input id="dict-say" type="text" autocomplete="off"></label>';
      P.dialog({ title: 'ГОЛОСОВОЙ ВВОД (ПРОБА)', html: form, buttons: [
        { label: 'Отправить', fn: function () { var v = form.querySelector('input').value.trim(); if (v) spoken(d, v); else heardNothing(); } },
        { label: 'Отмена', cls: 'dim' }] });
    }
    b.addEventListener('pointerdown', down);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { b.addEventListener(k, up); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      var st = P.modState('dictate');
      if (free || st === 'on') return;
      P.sound('err');
      P.dialog({ title: st === 'broken' ? P.game.texts.broken : P.game.texts.denied, warn: true });
    });
  };
  Net.on('voice', function (o) {
    if (o.dictation == null || !dict || !dict.wait) return;
    clearTimeout(dict.wait);
    var d = dict;
    dict = null;
    var t = String(o.dictation || '').trim();
    if (t) spoken(d, t); else heardNothing();
  });
})();
