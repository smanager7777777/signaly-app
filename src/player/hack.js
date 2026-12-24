/* СИГНАЛЫ — П25 (06, 141, 148): взлом — ловля волны и чтение экрана жертвы.
   Шкала (P.waveTuner): каналы раскладываются случайно при каждом взломе — настоящие (телефоны, подпись — «частота»
   SG.freqOf), помехи и волны-ловушки (дольше trapSec — сбой у взломщика); поймать — держать в канале holdSec
   (0 — «ПОДКЛЮЧИТЬ» на канале). Та же шкала — режим «ловля волны» у «ПЕРЕХВАТА».
   Программа «ВЗЛОМ»: сеанс — состояние центра «hack:<жертва>:<взломщик>» = {sid, at, until, spy}. Жертва шлёт снимок
   своего экрана (текст и разметка, без картинок и полей) живым потоком {k:'hk', sid, html, css, w, h}; у взломщика
   экран размыт, читается полоса высотой strip строк — её двигают пальцем, положение уходит жертве {k:'hk-strip', y}:
   у неё эта полоса отличается (шум, глитчи, оттенок, монохром; сила растёт). Через from–to с у жертвы — 0/1 и «не те
   буквы». Защита — встряхнуть shakes раз (промежуток gap) или код / фраза defendCode. Итог — result. */
(function () {
  'use strict';
  var P = window.SGP, Net = window.SGNet, SG = window.SG;
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return SG.esc(String(t == null ? '' : t)); }
  function mm(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function me() { return P.state && P.state.account; }
  function G() { return P.game; }
  function accName(id) { var a = G() && SG.byId(G().accounts, id); return a ? a.name || a.id : '?'; }

  /* ---------- шкала: ловля волны ---------- */
  /* box — куда нарисовать; o: {targets: [id], onCatch(id), onTrap()} → {stop()} */
  /* П28 (06, 166 — Т40-5): название сигнала «проявляется»: 2 с набираются 0 и 1 на длину названия, ещё 2 с они в случайном
     порядке меняются на буквы. P.rvText — чистая функция времени (перерисовка не сбивает), P.rvSpan — элемент, который обновляет таймер. */
  function rvHash(a, b) { var h = 2166136261, x = a + ':' + b; for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  P.rvMs = 4000;
  P.rvText = function (text, at, now) {
    text = String(text || ''); now = now || Date.now();
    var L = text.length, t = (now - (at || 0)) / P.rvMs * 4, step = Math.floor(now / 90);
    if (!L || t >= 4) return text;
    function bit(i) { return text[i] === ' ' && t >= 2 ? ' ' : String(rvHash(i, step) & 1); }
    var out = '', i;
    if (t < 2) { var n = Math.max(1, Math.ceil(L * t / 2)); for (i = 0; i < n; i++) out += bit(i); return out; }
    var k = Math.floor(L * (t - 2) / 2), rank = [];
    for (i = 0; i < L; i++) rank.push([rvHash(text, i), i]);
    rank.sort(function (a, b) { return a[0] - b[0]; });
    var open = {};
    for (i = 0; i < k; i++) open[rank[i][1]] = true;
    for (i = 0; i < L; i++) out += open[i] ? text[i] : bit(i);
    return out;
  };
  P.rvSpan = function (text, at) {
    at = at || Date.now();
    var done = Date.now() - at >= P.rvMs;
    return '<span class="rv"' + (done ? '' : ' data-rv="' + SG.esc(String(text)) + '" data-rv-at="' + at + '"') + '>' + SG.esc(P.rvText(text, at)) + '</span>';
  };
  setInterval(function () {
    var l = document.querySelectorAll('[data-rv]');
    for (var i = 0; i < l.length; i++) {
      var e = l[i], at = +e.getAttribute('data-rv-at'), tx = e.getAttribute('data-rv');
      e.textContent = P.rvText(tx, at);
      if (Date.now() - at >= P.rvMs) e.removeAttribute('data-rv');
    }
  }, 90);

  /* ---------- шкала ловли волны (взлом, перехват) ----------
     П28 (06, 166 — Т40-5): вертикальная, в стиле радиотерминала: кнопка ВКЛ подсвечивает шкалу (до неё — темно и тихо),
     ▲ / ▼ двигают её вручную (держать — едет), индикатор силы сигнала, табло частоты; название сигнала проявляется из 0/1.
     o: {targets, onCatch(id, label), onTrap(), onTune(канал, сила) — каждый кадр (П28: обрывки при ловле), key — помнить ВКЛ, sound} */
  var rdOn = {};
  P.on('tab', function () { rdOn = {}; });
  P.waveTuner = function (box, o) {
    var w = G().wave, t = o.targets.slice();
    for (var i = t.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = t[i]; t[i] = t[j]; t[j] = x; }
    var real = t.slice(0, Math.min(o.real || w.real, t.length)), traps = o.real ? 0 : w.trap;   // П61: у временного инструмента — свои числа
    var n = o.real ? real.length + o.noise : Math.max(real.length + traps, w.channels), chans = [], pos = [];
    function free() {
      for (var k = 0; k < 200; k++) { var p = 6 + Math.random() * 88; if (pos.every(function (q) { return Math.abs(q - p) > w.tol * 3; })) { pos.push(p); return p; } }
      var p2 = 6 + Math.random() * 88; pos.push(p2); return p2;
    }
    real.forEach(function (id) { chans.push({ at: free(), kind: 'real', id: id, label: SG.freqOf(SG.byId(G().accounts, id)) }); });
    for (var k = 0; k < traps; k++) chans.push({ at: free(), kind: 'trap', label: 'К-' + (100 + Math.floor(Math.random() * 900)) });
    // П26 (06, 150, 153): mp3 «для шкалы» — каналы-музыка (поймать нельзя, слышно, если звук шкалы включён)
    var air = (w.music || []).filter(function (m) { return !(+w.musicCh[m] > 0 && +w.musicCh[m] !== (P.state.chapter || 1)) && P.mediaUrl && P.mediaUrl(m); });
    // В3 (06, 403): у временного инструмента запись «для шкалы» звучит на месте помех, а не сверх них
    if (o.real) { air = air.map(function (m) { return [Math.random(), m]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, o.noise).map(function (x) { return x[1]; }); n -= air.length; }
    air.forEach(function (m) { chans.push({ at: free(), kind: 'music', file: m, label: 'FM ' + (87 + Math.floor(Math.random() * 210) / 10).toFixed(1) }); });
    while (chans.length < n + chans.filter(function (c) { return c.kind === 'music'; }).length) chans.push({ at: free(), kind: 'noise' });
    var cur = 50, hold = 0, onTrap = 0, last = Date.now(), done = false, on = !!(o.key && rdOn[o.key]), radio = null, rvCh = null, rvAt = 0;
    var lbl = '';
    for (var f = 88; f <= 108; f += 2) lbl += '<span style="bottom:' + ((f - 86.5) / 23 * 100).toFixed(1) + '%">' + f + '</span>';
    var leds = '';
    for (var q = 9; q >= 0; q--) leds += '<i data-n="' + q + '"></i>';
    box.innerHTML = '<div class="wv rd' + (on ? ' on' : '') + '">' +
      '<div class="rd-top"><button class="rd-pow" id="wv-pow" aria-label="Включить"><span class="rd-led"></span>ВКЛ</button>' +
        '<div class="rd-lcd"><span class="rd-mhz" id="wv-mhz">--.- МГц</span><span class="rd-info" id="wv-info">' + (on ? 'ШУМ' : 'ВЫКЛЮЧЕНО') + '</span></div></div>' +
      '<div class="rd-body"><div class="wv-scale rd-scale" id="wv-scale"><div class="rd-ticks"></div><div class="rd-lbl">' + lbl + '</div><div class="wv-needle rd-needle" id="wv-needle"></div></div>' +
        '<div class="rd-side"><button class="rd-btn" id="wv-up" aria-label="Выше">▲</button><div class="rd-meter" id="wv-sig">' + leds + '</div>' +
        '<button class="rd-btn" id="wv-dn" aria-label="Ниже">▼</button></div></div>' +
      '<div class="rd-holdl">ЗАХВАТ СИГНАЛА</div><div class="wv-hold rd-hold"><div id="wv-hold"></div></div>' +
      (w.holdSec ? '' : '<button class="btn" id="wv-go" disabled>ПОДКЛЮЧИТЬ</button>') + '</div>';
    var rd = box.querySelector('.rd'), scale = box.querySelector('#wv-scale');
    function power(v) {
      if (v === on) return;
      on = v;
      if (o.key) rdOn[o.key] = v;
      rd.classList.toggle('on', v);
      if (v && !radio && w.sound && o.sound !== false) radio = P.radio(chans);   // П26: шум, музыка, сигналы персонажей
      if (!v && radio) { radio.stop(); radio = null; }
      if (!v) { hold = 0; box.querySelector('#wv-info').textContent = 'ВЫКЛЮЧЕНО'; if (o.onTune) o.onTune(null, 0); }
      if (box.wave) box.wave.radio = radio;
    }
    box.querySelector('#wv-pow').addEventListener('click', function () { P.sound('key'); power(!on); });
    function move(v) { if (!on) return; cur = Math.max(0, Math.min(100, v)); if (radio) radio.wake(); }
    function drag(e) {
      var r = scale.getBoundingClientRect(), y = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
      move(100 - 100 * y / r.height);
    }
    scale.addEventListener('pointerdown', function (e) { if (!on) return; drag(e); scale.setPointerCapture && scale.setPointerCapture(e.pointerId); });
    scale.addEventListener('pointermove', function (e) { if (e.buttons) drag(e); });
    // ▲ / ▼: нажатие — шаг, держать — едет (на телефонах, где касание шкалы считывается плохо)
    ['up', 'dn'].forEach(function (d) {
      var b = box.querySelector('#wv-' + d), tm = null, sgn = d === 'up' ? 1 : -1;
      function go1() { move(cur + sgn * 0.5); }
      function end() { clearInterval(tm); tm = null; b.classList.remove('dn'); }
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!on) return; b.classList.add('dn'); go1(); clearInterval(tm); tm = setInterval(go1, 70); });
      b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end); b.addEventListener('pointercancel', end);
    });
    function near() {
      var best = null, d = 1e9;
      chans.forEach(function (c) { var x = Math.abs(c.at - cur); if (x < d) { d = x; best = c; } });
      return { c: best, d: d, sig: Math.max(0, 1 - d / (w.tol * 2)) };
    }
    var go = box.querySelector('#wv-go');
    if (go) go.addEventListener('click', function () { var q = near(); if (on && q.d <= w.tol && q.c.kind === 'real') caught(q.c); });
    function caught(c) { if (done) return; done = true; if (radio) radio.stop(); P.sound('ok'); o.onCatch(c.id, c.label); }
    var ledEls = box.querySelectorAll('#wv-sig i');
    function step() {
      if (done || !box.isConnected) { if (radio) radio.stop(); return; }
      var now = Date.now(), dt = (now - last) / 1000;
      last = now;
      box.querySelector('#wv-needle').style.top = (100 - cur) + '%';
      box.querySelector('#wv-mhz').textContent = on ? (86.5 + cur * 0.23).toFixed(1) + ' МГц' : '--.- МГц';
      if (!on) { for (var a = 0; a < ledEls.length; a++) ledEls[a].className = ''; requestAnimationFrame(step); return; }
      var q = near(), hit = q.d <= w.tol;
      var lv = Math.round((q.c.kind === 'noise' ? q.sig * 0.45 : q.sig) * 10 + (Math.random() < 0.3 ? 1 : 0) * (q.sig > 0.1 ? 1 : 0));
      for (var b2 = 0; b2 < ledEls.length; b2++) { var nn = +ledEls[b2].getAttribute('data-n'); ledEls[b2].className = nn < lv ? (nn >= 8 ? 'hot' : 'lit') : ''; }
      var info = 'ШУМ';
      if (q.sig > 0.4) {
        if (q.c.kind === 'noise') info = 'ПОМЕХИ';
        else {
          if (rvCh !== q.c) { rvCh = q.c; rvAt = now; }
          info = (q.c.kind === 'music' ? 'ЭФИР ' : 'СИГНАЛ ') + P.rvText(q.c.label, rvAt, now);
        }
      } else if (q.sig < 0.2) rvCh = null;
      if (radio) radio.set(q.c, q.sig);
      if (o.onTune) o.onTune(q.c, q.sig);
      box.querySelector('#wv-info').textContent = info;
      if (hit && q.c.kind === 'real') hold += dt; else hold = 0;
      if (hit && q.c.kind === 'trap') onTrap += dt; else onTrap = Math.max(0, onTrap - dt);
      box.querySelector('#wv-hold').style.width = w.holdSec ? Math.min(100, 100 * hold / w.holdSec) + '%' : '0';
      if (go) go.disabled = !(hit && (q.c.kind === 'real' || q.c.kind === 'trap'));
      if (w.holdSec && hold >= w.holdSec) { caught(q.c); return; }
      if (onTrap >= w.trapSec) { done = true; if (radio) radio.stop(); if (o.onTrap) o.onTrap(); return; }
      requestAnimationFrame(step);
    }
    if (on && w.sound && o.sound !== false) radio = P.radio(chans);
    requestAnimationFrame(step);
    // для проверок: где каналы; set включает шкалу
    box.wave = { chans: chans, set: function (v) { power(true); cur = v; }, go: function () { if (go) go.click(); }, radio: radio, power: power, on: function () { return on; }, level: function () { return cur; } };
    return { stop: function () { done = true; if (radio) radio.stop(); } };
  };

  /* П26 (06, 150, 153): звук шкалы. Везде — шум; ближе к каналу-музыке — её mp3, к сигналу персонажа — его позывные
     (свой ритм писка у каждого), к ловушке — низкий гул. Громкость — по силе сигнала (как полоса на шкале). */
  var noiseBuf = null;
  P.radio = function (chans) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    var ctx = new C(), out = ctx.createGain(), nG = ctx.createGain(), pG = ctx.createGain(), osc = ctx.createOscillator();
    out.gain.value = 0.8; out.connect(P.audioDest ? P.audioDest(ctx) : ctx.destination);   // П40: наушник и громкость
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; ns.connect(nG); nG.connect(out); nG.gain.value = 0.15;
    osc.type = 'square'; osc.frequency.value = 880; osc.connect(pG); pG.connect(out); pG.gain.value = 0;
    try { ns.start(); osc.start(); } catch (e) { /* уже */ }
    var music = {}, stopped = false, cur = null, sig = 0;
    chans.forEach(function (c) {
      if (c.kind !== 'music') return;
      var a = new Audio(P.mediaUrl(c.file)); a.loop = true; a.volume = 0; music[c.file] = a;
    });
    // позывные: ритм из подписи канала (у каждого персонажа свой)
    function pattern(label) { var h = 0; String(label || '').split('').forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return [1 + h % 3, 1 + (h >> 3) % 3]; }
    var lv = { noise: 0.15, music: 0, pips: 0, kind: 'noise' };
    var beat = setInterval(function () {
      if (stopped) return;
      var on = false;
      if (cur && (cur.kind === 'real' || cur.kind === 'trap') && sig > 0.05) {
        var p = pattern(cur.label), t = Math.floor(Date.now() / 150) % (p[0] + p[1] + 4);
        on = cur.kind === 'trap' ? true : t < p[0] || (t > p[0] && t <= p[0] + p[1]);
      }
      lv.pips = on ? sig * 0.25 : 0;
      pG.gain.setTargetAtTime(lv.pips, ctx.currentTime, 0.01);
    }, 50);
    var r = {
      wake: function () {
        if (ctx.state === 'suspended') ctx.resume().catch(function () {});
        Object.keys(music).forEach(function (k) { var a = music[k]; if (a.paused) { var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } });
      },
      set: function (c, s) {
        if (stopped) return;
        cur = c; sig = s;
        var tune = c.kind === 'noise' ? 0 : s;
        lv.kind = c.kind;
        lv.noise = 0.18 * (1 - tune) + 0.02;
        nG.gain.setTargetAtTime(lv.noise, ctx.currentTime, 0.05);
        osc.frequency.value = c.kind === 'trap' ? 140 : 880;
        lv.music = 0;
        Object.keys(music).forEach(function (k) { var v = c.kind === 'music' && c.file === k ? s : 0; music[k].volume = Math.max(0, Math.min(1, v)); if (v) lv.music = v; });
      },
      levels: function () { return lv; },
      stop: function () {
        if (stopped) return;
        stopped = true; clearInterval(beat);
        Object.keys(music).forEach(function (k) { music[k].pause(); music[k].src = ''; });
        try { ns.stop(); osc.stop(); } catch (e) { /* уже */ }
        ctx.close().catch(function () {});
      }
    };
    r.wake();
    return r;
  };

  /* ---------- программа «ВЗЛОМ» ---------- */
  var sess = null, note = '', tuner = null, coolKey = 'hackCool', wasCool = false;
  function coolLeft() { var m = P.acc() ? P.mine() : null; return m && m[coolKey] ? m[coolKey] - Net.now() : 0; }
  function coolFor(min, why) { if (!min) return; var m = P.mine(); m[coolKey] = Net.now() + min * 60000; m.hackCoolWhy = why; P.save(); }
  function targets() { return SG.spyTargets(G(), me(), G().hack.list).map(function (a) { return a.id; }); }

  function start(target, label) {
    var g = G();
    if (!g || !target || target === me()) return;
    if (P.modState('hack') !== 'on' || coolLeft() > 0) { paint(); return; }
    if (!Net.up) { P.sound('err'); P.dialog({ title: 'НЕТ СВЯЗИ', warn: true, text: 'Взлом работает только через центр сети.' }); return; }
    stop('');
    var ta = SG.byId(g.accounts, target);
    if (P.spyDenied && P.spyDenied(target)) { P.sound('err'); note = g.texts.spyDeny; paint(); return; }   // П62 (431 (6))
    if (ta && ta.firewall && P.fwShow) {   // П62 (431 (7), 878): заслонка — снимок, «синхронизация», обрыв; у цели — ничего
      var t0 = Net.now();
      P.fwShow(ta, g.hack.fwSec, function () { note = g.texts.fwLost; P.sound('err'); if (P.spyLog) P.spyLog({ target: target, kind: 'взлом', ms: Net.now() - t0, why: 'firewall' }); paint(); });
      return;
    }
    var now = Net.now(), sid = SG.uid('h');
    var until = g.hack.maxMin ? now + g.hack.maxMin * 60000 : 0;
    sess = { at0: Date.now(), sid: sid, key: 'hack:' + target + ':' + me(), target: target, label: label || SG.freqOf(SG.byId(g.accounts, target)), at: now, until: until, frame: null, y: 0.3, lastFrame: 0 };
    note = '';
    Net.set(sess.key, { sid: sid, at: now, until: until, spy: me() });
    if (g.hack.okActions.length) P.doActions(g.hack.okActions);
    paint();
  }
  function stop(why, how) {
    if (!sess) return;
    var s = sess;
    sess = null;
    layOff();
    if (P.spyLog) P.spyLog({ target: s.target, kind: 'взлом', ms: Net.now() - s.at, why: why });   // П62 (878)
    if (why !== 'cut' && Net.state && Net.state[s.key] && Net.state[s.key].sid === s.sid) Net.set(s.key, null);
    var g = G();
    if (why === 'heat') { note = 'ПЕРЕГРЕВ'; coolFor(g.hack.coolMin, 'heat'); P.sound('err'); }
    else if (why === 'cut') {
      note = 'ВЗЛОМ ОБНАРУЖЕН';
      if (how === 'block' || how === 'blockbeep') coolFor(g.hack.blockMin, 'cut');
      if (how === 'beep') loud();
      P.sound('err');
    }
    paint();
  }
  /* Писк, выдающий шпиона (громко, 3 с). */
  function loud() {
    P.hackBeeps = (P.hackBeeps || 0) + 1;
    if (P.phoneFx) P.phoneFx('beep', { sound: 'err', vibrate: true });
    // П40 (06, 540 (2)): громко и мимо наушников — в APK из динамика телефона
    var n = 0, t = setInterval(function () { P.sound('loud'); if (navigator.vibrate) navigator.vibrate(300); if (++n >= Math.max(1, Math.round(G().hack.beepSec * 2))) clearInterval(t); }, 500);
  }

  function paint() {
    var box = $('tab-hack');
    if (!box || !G()) return;
    var g = G(), html = '<p class="tab-title">' + esc(g.hack.name) + '</p>';
    if (tuner) { tuner.stop(); tuner = null; }
    var cl = coolLeft();
    if (sess) {
      // П27: экран цели — окно поверх на весь экран, целиком; времени сеанса шпион не видит (следит за глитчами цели сам)
      box.innerHTML = html + '<p class="hint">Канал ' + P.rvSpan(sess.label, sess.at0) + ' открыт.</p>';
      layOn();
      drawFrame();
      return;
    }
    if (cl > 0) {
      var cut = P.mine().hackCoolWhy === 'cut';
      box.innerHTML = html + '<div class="spy-heat"><div class="big">' + (cut ? 'ВЗЛОМ ОБНАРУЖЕН' : 'ПЕРЕГРЕВ') + '</div><p>' +
        (cut ? 'Цель защитилась. Программа заблокирована.' : 'Программа перегрелась и недоступна.') + '</p><p class="spy-left">' + mm(cl) + '</p></div>';
      return;
    }
    if (note) html += '<p class="warn spy-note">' + esc(note) + '</p>';
    var tmp = P.tempUse && P.tempUse(), mode = tmp ? 'wave' : g.hack.mode;   // П61
    if (mode === 'wave') {
      html += '<p class="hint">Найдите сигнал на шкале и удержите его' + (g.wave.holdSec ? ' ' + g.wave.holdSec + ' с' : '') + '.</p><div id="hk-wave"></div>';
      box.innerHTML = html;
      tuner = P.waveTuner($('hk-wave'), Object.assign({ key: 'hack', targets: targets() }, tmp ? P.tempTune() : {}, { onCatch: function (id, label) { start(id, label); },
        onTrap: function () { trapHit(); } }));
      return;
    }
    if (mode === 'code') {
      html += '<label class="field">КОД ЦЕЛИ<input id="hk-code" type="text" autocomplete="off"></label><div class="cam-btns"><button class="btn" id="hk-go">ВЗЛОМАТЬ</button></div>';
    } else if (mode === 'random') html += '<button class="btn" id="hk-rand">СЛУЧАЙНАЯ ЦЕЛЬ</button>';
    else html += '<div class="spy-list">' + targets().map(function (id) { return '<button class="btn dim hk-who" data-acc="' + esc(id) + '">' + esc(accName(id)) + '</button>'; }).join('') + '</div>';
    box.innerHTML = html;
    if ($('hk-rand')) $('hk-rand').addEventListener('click', function () { var t = targets(); if (t.length) start(t[Math.floor(Math.random() * t.length)], ''); });
    box.querySelectorAll('.hk-who').forEach(function (b) { b.addEventListener('click', function () { start(b.dataset.acc, ''); }); });
    if ($('hk-go')) {
      var go = function () {
        var v = SG.norm($('hk-code').value);
        var a = g.accounts.filter(function (x) { return x.id !== me() && v && (SG.norm(x.spyCode) === v || SG.norm(SG.freqOf(x)) === v); })[0];
        if (a) start(a.id, ''); else { P.sound('err'); note = 'НЕТ ТАКОЙ ЦЕЛИ'; paint(); }
      };
      $('hk-go').addEventListener('click', go);
      if (P.attachKbd) P.attachKbd($('hk-code'), $('hk-go').parentNode, { start: 'ru', enter: go });
    }
  }
  function trapHit() {
    var g = G();
    P.sound('err');
    note = 'ЛОЖНАЯ ВОЛНА — СБОЙ';
    if (g.wave.trapGlitch && P.startGlitch) P.startGlitch(g.wave.trapGlitch);
    else if (P.glitch) P.glitch();
    if (navigator.vibrate) navigator.vibrate([100, 50, 300]);
    paint();
  }
  P.hackTrap = trapHit;
  function stat() {
    if (!sess) return '';
    if (!sess.frame) return Net.now() - sess.at > 6000 ? '○ НЕТ КАРТИНКИ — цель вне сети' : '… ПОДКЛЮЧЕНИЕ';
    return Net.now() - sess.lastFrame > 5000 ? '○ ЭКРАН ЦЕЛИ ПОГАШЕН (последний снимок)' : '● ЭКРАН ЦЕЛИ';
  }
  /* П27: окно взломщика. Снимок жертвы — не HTML, а раскладка: прямоугольники (фон, рамки) и строки текста с их местом
     на экране жертвы (в её точках). Так полоса и строки стоят там же, где у жертвы, при любом Android, разрешении и
     размере шрифта; снимок вписан в экран целиком. Две копии: размытая и чёткая полоса (clip-path). */
  var lay = document.createElement('section');
  lay.id = 'hklay';
  lay.className = 'overlay nobits';
  lay.innerHTML = '<div class="hk-stage" id="hk-view"></div><p class="hk-st" id="hk-stat"></p><button class="hk-x" id="hk-stop" aria-label="Отключиться">✕</button>' +
    '<p class="hk-tip" id="hk-tip">Ведите пальцем по экрану — полоса читается</p>';
  document.body.appendChild(lay);
  var view = lay.querySelector('#hk-view');
  lay.querySelector('#hk-stop').addEventListener('click', function () { P.sound('key'); stop(''); });
  function move(e) {
    if (!sess || !sess.frame) return;
    var r = view.getBoundingClientRect(), y = ((e.touches ? e.touches[0].clientY : e.clientY) - r.top) / (r.height || 1);
    sess.y = Math.max(0, Math.min(1, y));
    place();
    var t = Date.now();
    if (t - (sess.sentAt || 0) > 150) { sess.sentAt = t; Net.send({ t: 'live', to: ['acc:' + sess.target], body: { k: 'hk-strip', sid: sess.sid, y: sess.y } }); }
  }
  lay.addEventListener('pointerdown', function (e) { if (e.target.id !== 'hk-stop') move(e); });
  lay.addEventListener('pointermove', function (e) { if (e.buttons) move(e); });
  lay.addEventListener('touchmove', function (e) { move(e); e.preventDefault(); }, { passive: false });
  window.addEventListener('resize', function () { if (sess) drawFrame(); });
  function layOn() {
    if (lay.classList.contains('on')) return;
    P.pushLayer('hklay', function () { if (sess) stop(''); });
    var tip = $('hk-tip');
    tip.style.opacity = 1;
    setTimeout(function () { tip.style.opacity = 0; }, 5000);
  }
  function layOff() {
    if (!lay.classList.contains('on')) return;
    var st = P.stack || [];
    if (st.length && st[st.length - 1].id === 'hklay') { P.closeTop(); return; }
    for (var i = st.length - 1; i >= 0; i--) if (st[i].id === 'hklay') st.splice(i, 1);
    lay.classList.remove('on');
  }
  function items(f) {
    var C = f.C || [], F = f.F || [], out = [];
    (f.items || []).forEach(function (it) {
      var pos = 'left:' + it[1] + 'px;top:' + it[2] + 'px;';
      if (it[0] === 'b') {
        var st = pos + 'width:' + it[3] + 'px;height:' + it[4] + 'px;';
        if (it[5] >= 0) st += 'background:' + C[it[5]] + ';';
        if (it[6] >= 0) st += 'border-style:solid;border-color:' + C[it[6]] + ';border-width:' + (it[7] || [1, 1, 1, 1]).join('px ') + 'px;';
        if (it[8]) st += 'border-radius:' + it[8] + 'px;';
        out.push('<i class="hk-b" style="' + esc(st) + '"></i>');
      } else {
        out.push('<b class="hk-t" data-w="' + it[3] + '" data-h="' + it[4] + '" style="' + esc(pos + 'color:' + C[it[6]] + ';font-size:' + it[7] + 'px;font-weight:' + it[8] +
          ';font-family:' + (F[it[9]] || 'inherit')) + '">' + esc(it[5]) + '</b>');
      }
    });
    return out.join('');
  }
  /* Строка текста — точно в свой прямоугольник (ширина и высота — как у жертвы, шрифт у шпиона может быть другим). */
  function fit(layer) {
    var list = layer.querySelectorAll('.hk-t'), m = [];
    for (var i = 0; i < list.length; i++) m.push([list[i].offsetWidth || 1, list[i].offsetHeight || 1]);
    for (var j = 0; j < list.length; j++) {
      var e = list[j], sx = (+e.dataset.w || m[j][0]) / m[j][0], sy = (+e.dataset.h || m[j][1]) / m[j][1];
      e.style.transform = 'scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    }
  }
  function drawFrame() {
    if (!sess) return;
    var f = sess.frame, s = $('hk-stat');
    if (s) s.textContent = stat();
    lay.classList.toggle('mono', !!G().hack.spyMono);
    if (!f) { view.style.cssText = 'width:100%;height:100%'; view.innerHTML = '<div class="hk-wait">…</div>'; return; }
    var W = lay.clientWidth || window.innerWidth, H = lay.clientHeight || window.innerHeight, k = Math.min(W / f.w, H / f.h);
    view.style.width = f.w + 'px'; view.style.height = f.h + 'px'; view.style.background = f.bg || '#000';
    view.style.transform = 'translate(' + Math.round((W - f.w * k) / 2) + 'px,' + Math.round((H - f.h * k) / 2) + 'px) scale(' + k.toFixed(4) + ')';
    view.innerHTML = '<div class="hk-l hk-blur">' + items(f) + '</div><div class="hk-l hk-clear"></div><div class="hk-line"></div>';
    fit(view.firstChild);
    view.children[1].innerHTML = view.firstChild.innerHTML;
    place();
  }
  function place() {
    if (!sess || !sess.frame) return;
    var f = sess.frame, hpx = G().hack.strip * 22, top = Math.max(0, Math.min(f.h - hpx, sess.y * f.h - hpx / 2));
    var c = view.querySelector('.hk-clear');
    if (c) c.style.clipPath = c.style.webkitClipPath = 'inset(' + top + 'px 0 ' + (f.h - top - hpx) + 'px 0)';
    var l = view.querySelector('.hk-line');
    if (l) { l.style.top = top + 'px'; l.style.height = hpx + 'px'; }
  }
  P.hackBusy = function () { return !!sess; };   // П40 (Т59-7 б): идёт сеанс — вкладка ВЗЛОМ остаётся
  P.hackView = function () {
    if (!sess || !sess.frame || !lay.classList.contains('on')) return null;
    var r = view.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, fw: sess.frame.w, fh: sess.frame.h, W: lay.clientWidth, H: lay.clientHeight, items: (sess.frame.items || []).length };
  };

  P.on('tab', function (t) { if (t === 'hack') paint(); else { if (sess) stop(''); if (tuner) { tuner.stop(); tuner = null; } } });
  P.on('login', function () { stop(''); note = ''; });
  Net.on('live', function (o) {
    var b = o.body || {};
    if (b.k === 'hk' && sess && b.sid === sess.sid) {
      sess.frame = { items: b.items || [], C: b.C || [], F: b.F || [], bg: b.bg || '', w: b.w, h: b.h };
      sess.lastFrame = Net.now();
      drawFrame();
    } else if (b.k === 'hk-cut' && sess && b.sid === sess.sid) stop('cut', b.how);
    else if (b.k === 'hk-strip') victimStrip(b);
    else if (b.k === 'hk-ask') { if (!document.hidden && (P.inHands ? P.inHands() : true) && me() && o.from && o.from.acc !== me()) Net.send({ t: 'live', to: ['acc:' + o.from.acc], body: { k: 'hk-yes', id: b.id } }); }
    else if (b.k === 'hk-yes') { if (asking && asking.id === b.id && o.from && o.from.acc) asking.yes.push(o.from.acc); }
    else if (b.k === 'hk-beep') loud();
  });
  Net.on('state', function (key, value) {
    if (sess && key === sess.key && (!value || value.sid !== sess.sid)) stop('cut', sess.cutHow || 'off');
    if (String(key).indexOf('hack:') === 0) victim();
  });
  Net.on('welcome', function () {
    var st = Net.state || {};
    Object.keys(st).forEach(function (k) { var x = k.split(':'); if (x[0] === 'hack' && x[2] === me() && (!sess || k !== sess.key)) Net.set(k, null); });
    victim();
  });
  setInterval(function () {
    if (sess && sess.until && Net.now() >= sess.until) stop('heat');
    if (P.tab === 'hack') {
      if (sess) { var s = $('hk-stat'); if (s) s.textContent = stat(); }
      else if (coolLeft() > 0 || wasCool) paint();
    }
    wasCool = coolLeft() > 0;
    victimTick();
  }, 1000);

  /* ---------- жертва ---------- */
  function mine() {
    var st = Net.state || {}, out = [], now = Net.now(), id = me();
    if (!id) return out;
    Object.keys(st).forEach(function (k) {
      var x = k.split(':'), v = st[k];
      if (x[0] !== 'hack' || x[1] !== id || !v || !v.sid || (v.until && now > v.until + 5000)) return;
      out.push({ key: k, spy: x[2], sid: v.sid, at: v.at || now, until: v.until || 0 });
    });
    return out;
  }
  P.hackSessions = mine;
  var vict = { start: 0, y: 0.3, sent: '', sentAt: 0, delay: 0 };
  function victim() {
    var list = mine();
    if (!list.length) { vict.start = 0; ownStrip(0); if (P.bitsSet) P.bitsSet('hack', 0, 0); return; }
    if (!vict.start) { var h = G().hack; vict.start = Math.min.apply(null, list.map(function (s) { return s.at; })); vict.delay = (h.from + Math.random() * (h.to - h.from)) * 1000; vict.strip = (h.stripFrom + Math.random() * (h.stripTo - h.stripFrom)) * 1000; vict.sent = ''; }
    sendFrame();
  }
  function victimTick() {
    if (!G() || !me() || !vict.start) return;
    var list = mine();
    if (!list.length) { victim(); return; }
    sendFrame();
    var h = G().hack, t = Net.now() - vict.start - vict.delay;
    var on = t > 0, min = Math.max(0, t) / 60000;
    // П27: 0/1 после задержки from–to растут с 1 % на bitsGrow % в минуту и мигают (буква меняется на bitsOnMin–bitsOnMax с)
    if (P.bitsSet) P.bitsSet('hack', on && h.bits ? Math.min(h.bitsMax, 1 + min * h.bitsGrow) / 100 : 0, 0, { min: h.bitsOnMin, max: h.bitsOnMax });
    vict.typo = on && h.typo ? Math.min(0.5, 0.05 + min * 0.2) : 0;
    // П27: полоса без скачка — с начала сеанса от power % на powerGrow % в минуту (в начале почти незаметна)
    // П62 (895, 913): раньше stripFrom–stripTo с её нет
    var ago = Net.now() - vict.start - vict.strip;
    ownStrip(ago < 0 ? 0 : Math.min(100, h.power + ago / 60000 * h.powerGrow) / 100);
  }
  var typo0 = P.typoLevel;
  P.typoLevel = function () { return Math.max(typo0 ? typo0() : 0, vict.typo || 0); };
  /* П27: снимок своего экрана — раскладка (см. окно взломщика): прямоугольники с фоном или рамкой и строки текста
     с местом на экране; картинки и видео — серые прямоугольники; поле ввода — его текст. Цвета и шрифты — списками C и F. */
  var rg = document.createRange(), cv = document.createElement('canvas').getContext('2d');
  function snap() {
    var W = window.innerWidth, H = window.innerHeight, out = [], C = [], F = [], cm = {}, fm = {};
    function ci(c) { if (!(c in cm)) { cm[c] = C.length; C.push(c); } return cm[c]; }
    function fi(f) { f = String(f || '').replace(/"/g, "'").slice(0, 80); if (!(f in fm)) { fm[f] = F.length; F.push(f); } return fm[f]; }
    function clear(c) { return !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c); }
    function cut(r, k) { var x0 = Math.max(r.left, k[0]), y0 = Math.max(r.top, k[1]), x1 = Math.min(r.right, k[2]), y1 = Math.min(r.bottom, k[3]); return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null; }
    function R(v) { return Math.round(v * 10) / 10; }
    function tt(s, t) { return s.textTransform === 'uppercase' ? t.toUpperCase() : s.textTransform === 'lowercase' ? t.toLowerCase() : t; }
    function line(x0, y0, x1, y1, t, s, k) {
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (cx < k[0] || cx > k[2] || cy < k[1] || cy > k[3] || x1 <= x0 || y1 <= y0) return;
      out.push(['t', R(x0), R(y0), R(x1 - x0), R(y1 - y0), tt(s, t), ci(s.color), R(parseFloat(s.fontSize) || 14), s.fontWeight, fi(s.fontFamily)]);
    }
    function text(tn, s, k) {
      var txt = tn.nodeValue;
      if (!txt || !/\S/.test(txt)) return;
      var re = /\S+/g, m, L = null;
      while ((m = re.exec(txt)) && out.length < 2000) {
        rg.setStart(tn, m.index); rg.setEnd(tn, m.index + m[0].length);
        var r = rg.getClientRects()[0];
        if (!r || !r.width) continue;
        if (L && Math.abs(r.top - L[1]) < r.height / 2 && r.left >= L[2] - 2) { L[2] = Math.max(L[2], r.right); L[3] = Math.max(L[3], r.bottom); L[4] += ' ' + m[0]; }
        else { if (L) line(L[0], L[1], L[2], L[3], L[4], s, k); L = [r.left, r.top, r.right, r.bottom, m[0]]; }
      }
      if (L) line(L[0], L[1], L[2], L[3], L[4], s, k);
    }
    function walk(el, k) {
      if (out.length > 2000) return;
      var t = el.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|AUDIO|LINK|META)$/.test(t) || el.id === 'hk-own' || el.id === 'hklay' || el.id === 'spy-ripple') return;
      var s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return;
      if (s.position === 'fixed') k = [0, 0, W, H];
      var r = el.getBoundingClientRect(), v = cut(r, k), media = /^(IMG|VIDEO|CANVAS|IFRAME|svg)$/.test(t);
      if (v) {
        var bc = [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor];
        var bw = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(function (x, i) { return clear(bc[i]) ? 0 : Math.round(parseFloat(x) || 0); });
        var bi = -1;
        for (var i = 0; i < 4; i++) if (bw[i]) { bi = ci(bc[i]); break; }
        var bg = media ? 'rgba(60,60,80,.85)' : s.backgroundColor;
        if (!clear(bg) || bi >= 0) out.push(['b', R(v[0]), R(v[1]), R(v[2] - v[0]), R(v[3] - v[1]), clear(bg) ? -1 : ci(bg), bi, bw, Math.round(parseFloat(s.borderTopLeftRadius) || 0)]);
      }
      if (media) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t)) {
        var val = t === 'SELECT' ? (el.options[el.selectedIndex] || {}).text : el.value || el.placeholder;
        if (v && val) {
          cv.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
          var fs = parseFloat(s.fontSize) || 14, x0 = r.left + (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.borderLeftWidth) || 0), y0 = r.top + (r.height - fs * 1.2) / 2;
          val = String(val).split('\n')[0];
          line(x0, y0, Math.min(r.right - 2, x0 + cv.measureText(val).width), y0 + fs * 1.2, val, s, k);
        }
        return;
      }
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { if (!v) return; k = v; }
      for (var n = el.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3) text(n, s, k); else if (n.nodeType === 1) walk(n, k); }
    }
    walk(document.body, [0, 0, W, H]);
    var bg = getComputedStyle(document.body).backgroundColor;
    if (clear(bg)) bg = getComputedStyle(document.documentElement).backgroundColor;
    return { items: out, C: C, F: F, bg: clear(bg) ? '#000' : bg, w: W, h: H };
  }
  P.hackSnap = snap;
  function sendFrame() {
    if (!Net.up || document.hidden) return;
    var t = Date.now();
    if (t - vict.sentAt < 1200) return;
    var f = snap(), js = JSON.stringify(f);
    if (js === vict.sent && t - vict.sentAt < 4000) return;
    vict.sentAt = t;
    vict.sent = js;
    mine().forEach(function (s) {
      Net.send({ t: 'live', to: ['acc:' + s.spy], body: { k: 'hk', v: 2, sid: s.sid, items: f.items, C: f.C, F: f.F, bg: f.bg, w: f.w, h: f.h } });
    });
  }
  /* Своя полоса жертвы: там, где читает взломщик. */
  var own = document.createElement('div');
  own.id = 'hk-own';
  own.className = 'nobits';
  document.body.appendChild(own);
  function victimStrip(b) {
    if (!mine().some(function (s) { return s.sid === b.sid; })) return;
    vict.y = b.y;
    victimTick();
  }
  function ownStrip(power) {
    var h = G() && G().hack;
    if (!(power > 0) || !h || !vict.start) { own.className = 'nobits'; own.style.display = 'none'; return; }
    var hpx = h.strip * 22, H = window.innerHeight, top = Math.max(0, Math.min(H - hpx, vict.y * H - hpx / 2));
    own.style.display = 'block';
    own.style.top = top + 'px';
    own.style.height = hpx + 'px';
    own.className = 'nobits hk-' + h.look;
    own.style.setProperty('--hkp', power.toFixed(2));
  }
  P.hackOwn = function () { return own.style.display === 'block' ? { top: parseFloat(own.style.top), cls: own.className, p: +own.style.getPropertyValue('--hkp') } : null; };

  /* Защита: встряхнуть N раз или код / фраза. */
  var shakes = [];
  P.on('shake', function () {
    var h = G() && G().hack;
    if (!h || !h.shakes || !mine().length) return;
    var t = Date.now();
    if (shakes.length && t - shakes[shakes.length - 1] > h.gap * 1000) shakes = [];
    shakes.push(t);
    if (shakes.length >= h.shakes) { shakes = []; defend(); }
  });
  P.hackDefend = function (fromCode) { if (!mine().length) { if (fromCode) P.dialog({ title: 'ЗАЩИТА', text: 'Взлома нет.' }); return; } defend(); };
  var asking = null;
  function defend() {
    var h = G().hack, list = mine();
    list.forEach(function (s) {
      Net.send({ t: 'live', to: ['acc:' + s.spy], body: { k: 'hk-cut', sid: s.sid, how: h.result } });
      Net.set(s.key, null);
      if (Net.state) delete Net.state[s.key];
    });
    victim();
    P.sound('ok');
    if (navigator.vibrate) navigator.vibrate(120);
    P.dialog({ title: 'ВЗЛОМ ОТРАЖЁН', cls: 'nobits', text: 'Постороннее подключение разорвано.' });
    // писк у нескольких случайных телефонов, открытых и в руках (сами отвечают, кто в руках)
    if (h.result === 'blockbeep' && h.beepN) {
      asking = { id: SG.uid('q'), yes: [] };
      // П62 (430 (6), 515): первое прерывание взломщика — только у других; дальше — и у него самого
      var who = list.map(function (s) { return s.spy; }), again = who.filter(function (id) { return h.turn && (Net.state || {})['hkcut:' + id]; });
      who.forEach(function (id) { Net.send({ t: 'set', key: 'hkcut:' + id, add: 1, base: 0 }); });
      again.forEach(function (id) { Net.send({ t: 'live', to: ['acc:' + id], body: { k: 'hk-beep' } }); });
      var q = asking;
      Net.send({ t: 'live', to: ['all'], body: { k: 'hk-ask', id: q.id } });
      setTimeout(function () {
        var y = q.yes.filter(function (id) { return !h.turn || who.indexOf(id) < 0; });
        for (var i = y.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = y[i]; y[i] = y[j]; y[j] = x; }
        y.slice(0, h.beepN).forEach(function (acc) { Net.send({ t: 'live', to: ['acc:' + acc], body: { k: 'hk-beep' } }); });
        if (asking === q) asking = null;
      }, 1500);
    }
  }
})();
