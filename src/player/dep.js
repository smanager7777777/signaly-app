/* СИГНАЛЫ — П59, блок К9 плана, часть 2: зависимости (06, 185, 302, 303, 355–360, 362, 401, 402, 422, 546, 592, 868; Т72-49…56).
   Поля — SG.normDep (src/common/logic.js). Одна зависимость — один персонаж; у персонажа их может быть несколько.
   Ход: включилась (глава fromCh, fromMin минут от её начала) → покой → первое уведомление → следующие через steps минут, последний
   шаг повторяется (пик). Полоса под шапкой — сколько до пика; ступени: 1 — слабо, 2 — сильнее (сбой glitch2, вибрация), 3 — пик (glitch3,
   камера, «отложил телефон»). Подходящая доза (P.on('dose')) или высказывание — все окна тяги закрыты, покой gap минут главы (краденое
   — 1/2 в главе 1, 1/3 дальше; res.calmMin — свой срок вещества). Фразу уведомления можно произнести: последние до трёх слов — отсрочка
   60 / 45 / 10 с, смотря сколько до следующего. Не «say», а вещество у того, кто высказывается (any): сбои и случайный цвет sub минут.
   Счётчики стоят: пауза, интерлюдия, авторежим, первое чтение файла, P.restOn (Рекреация), действие «Зависимость → приостановить».
   Глава lateCh: один раз в случайную минуту lateFrom…lateTo — «…тягу» → «…но уже не хочется»; больше ничего (шёпот — без перерыва,
   пока лист stopSheet не прочитан). Затухание: общая переменная game.depFade не пустая и подходящего вещества нет (снимает любое — никакого нет) — промежутки растут,
   фразы fadeLines, после четвёртой — навсегда.
   Запись телефона — mine().dep[<id>] = {left, step, calm, n: {глава: число}, off, hold, late, gone, sub}; центру — dep:<id> = {acc, lv, at}
   (пульт), мастеру — сообщение deplog. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  var last = 0, win = null, au = null, volAt = 0, vol = 0, volTo = 0, vibAt = 0, stillLv = 0, colAt = 0, hue = '', saved = 0;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function me() { return P.state && P.state.account; }
  function ch() { return P.state.chapter || 1; }
  function S() { return Net.state || {}; }
  function mine() { return P.game && P.acc() ? (P.game.deps || []).filter(function (d) { return d.acc === me(); }) : []; }
  function rec(d) { var m = P.mine(); if (!m.dep || typeof m.dep !== 'object') m.dep = {}; return m.dep[d.id] || (m.dep[d.id] = { left: 0, step: -1, n: {} }); }
  function minNow() { return Math.max(0, (Net.now() - (P.state.chapterAt || Net.now())) / 60000); }
  function K() { return window.SG_DEP_MIN || 60; }   // секунд в минуте (проверки — быстрее)
  function gapOf(d) { return d.gap[Math.min(ch(), d.gap.length) - 1] * K(); }
  function late(d) { return d.lateCh > 0 && ch() >= d.lateCh; }
  function on(d) { var r = rec(d); return !r.off && !r.gone && (r.force || ch() > d.fromCh || (ch() === d.fromCh && minNow() * 60 >= d.fromMin * K())); }
  function lvOf(d, r) { var n = d.steps.length - 1; return r.step < 0 ? 0 : d.soft ? 1 : r.step >= n ? 3 : r.step >= n / 2 ? 2 : 1; }
  function stopped(d) { var r = rec(d); return !!(r.hold || (P.greyOn && P.greyOn()) || (P.autoMe && P.autoMe()) || (P.restOn && P.restOn())); }
  P.depList = function () { return mine().map(function (d) { var r = rec(d); return { id: d.id, on: on(d), lv: lvOf(d, r), left: Math.round(r.left), step: r.step, stop: stopped(d) }; }); };
  function maxLv(f) { return mine().reduce(function (m, d) { return on(d) && !late(d) && (!f || f(d)) ? Math.max(m, lvOf(d, rec(d))) : m; }, 0); }

  /* ---------- ход ---------- */
  function tick() {
    var t = Date.now(), dt = last ? Math.min(600, (t - last) / 1000) : 0;
    last = t;
    if (!P.game || !P.state || !P.acc() || P.preview) { bar(); whisper(); return; }
    var quiet = !!(P.storyQuiet && P.storyQuiet());
    mine().forEach(function (d) {
      var r = rec(d);
      if (late(d)) { lateTick(d, r); return; }
      if (!on(d) || stopped(d) || quiet) return;
      if (!r.began) { r.began = true; r.left = r.force || ch() === d.fromCh ? 0 : Math.random() * 10 * K(); r.step = -1; }   // новая глава — не у всех в одну секунду
      r.left -= dt;
      if (r.sub > 0) r.sub -= dt;
      if (r.left <= 0) next(d, r);
    });
    bar(); whisper(); buzz(); still(); colors();
    if (t - saved > 15000) { saved = t; if (mine().length) P.saveSoon(); }
  }
  setInterval(tick, 1000);
  P.depTick = tick;   // проверки
  function readLately(d) {
    if (!d.calmRead) return false;
    var x = P.mine().storyRead || {}, t = 0;
    Object.keys(x).forEach(function (k) { if (+x[k] > t) t = +x[k]; });
    return (P.storyOpenNow && P.storyOpenNow()) || Net.now() - t < d.calmRead * K() * 1000;
  }
  function fading(d) {
    if (!P.game.depFade) return false;
    var v = SG.varValue(P.game, P.state.vars || {}, P.game.depFade, me());
    // В2 (06, 185): затухает и тяга «высказаться» — у неё своего вещества нет; снимает любое — смотрим все
    return !!v && v !== '0' && (d.any ? (P.game.res || []).map(function (r) { return r.id; }) : d.res).every(function (id) { return P.doseCount(id) < 1; });
  }
  function next(d, r) {
    var was = lvOf(d, r), n = r.n[ch()] || 0, f = fading(d);
    if (r.step < 0 && ((d.max && n >= d.max) || readLately(d))) { r.left = K(); return; }
    r.step++;
    if (r.step === 0) { r.n[ch()] = n + 1; r.sub = 0; }
    var iv = d.soft ? 0 : d.steps[Math.min(r.step, d.steps.length - 1)] * K();
    if (f) { r.fade = (r.fade || 0) + 1; iv = Math.max(iv, 5 * K()) * Math.pow(2, r.fade); r.step = Math.min(r.step, 1); }
    r.left = iv;
    if (d.soft) { r.step = -1; r.left = gapOf(d); }
    r.cur = iv;
    var lv = d.soft ? 1 : lvOf(d, r), x = line(d, r, f ? d.fadeLines || d.lines1 : lv === 3 ? d.lines3 || d.lines2 || d.lines1 : lv === 2 ? d.lines2 || d.lines1 : d.lines1);
    show(d, x, lv);
    if (!f && lv !== was) { if (lv > 1) hit(d, lv); report(d, lv, lv === 1 ? 'тяга' : lv === 2 ? 'тяга сильнее' : 'пик'); }
    if (f && r.fade >= 4) { r.gone = true; r.step = -1; report(d, 0, 'прошла совсем'); }
    P.save();
  }
  function hit(d, lv) { var g = lv === 3 ? d.glitch3 || d.glitch2 : d.glitch2; if (g) P.startGlitch(g); }
  function report(d, lv, what) {
    if (!Net.url) return;
    Net.set('dep:' + d.id, { acc: me(), lv: lv, at: Net.now() });
    Net.msg(['role:master'], 'deplog', { dep: d.id, what: what });
  }
  /* фраза: «текст | кнопка», без повтора подряд */
  function line(d, r, text) {
    var l = SG.depLines(text), i = Math.floor(Math.random() * l.length);
    if (l.length > 1 && l[i].text === r.lastText) i = (i + 1) % l.length;
    var x = l[i] || { text: d.name, btn: '' };
    r.lastText = x.text;
    return x;
  }

  /* ---------- окно тяги ---------- */
  function show(d, x, lv) {
    var fn = function () {
      if (P.autoMe && P.autoMe()) return;
      closeWin();
      if (navigator.vibrate) navigator.vibrate(lv > 2 ? [200, 80, 200, 80, 400] : [120, 60, 120]);
      if (d.voices.length && lv > 1 && P.mediaUrl) playOne(d.voices[Math.floor(Math.random() * d.voices.length)]); else P.sound(lv > 1 ? 'glitch' : 'note');
      win = { d: d, text: x.text };
      P.dialog({ title: d.name, cls: 'notice dep-win dep-lv' + lv, text: x.text, buttons: [
        d.say ? { label: T('depSay'), fn: function () { sayScan(d); } } : null,
        { label: x.btn || T('depClose'), cls: d.say ? 'dim' : '' }] });
      $('dlg').setAttribute('data-dep', d.id);
      if (P.voiceSync) P.voiceSync();
    };
    if (P.storyHold && P.storyHold(true, fn)) return;
    if (winOn()) fn(); else P.later(function () { var r = rec(d); if (r.step >= 0 || d.soft || late(d) || r.gone) fn(); });
  }
  function winOn() { return $('dlg').classList.contains('on') && $('dlg').classList.contains('dep-win'); }
  function closeWin() { if (winOn() && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); win = null; }
  P.on('closed', function () { if (win && !winOn()) { win = null; if (P.voiceSync) P.voiceSync(); } });
  function playOne(name) { var u = P.mediaUrl(name); if (!u) return; try { var a = new Audio(u); if (window.SG_STAND && window.SG_STAND.mute) a.muted = true; P.audioOut(a, 'q'); a.play().catch(function () {}); } catch (e) { /* без звука */ } }
  /* произнёс конец фразы (voice.js: фраза «tool:dep-say») */
  P.depPhrase = function () { var w = win && winOn() ? SG.depWords(win.text) : ''; return w && !win.d.say ? w : ''; };
  P.depSaid = function () {
    if (!win || !winOn()) return false;
    var d = win.d, r = rec(d), left = r.left / K(), b = left >= 8 ? 60 : left >= 3 ? 45 : 10;
    r.left += b * K() / 60;
    closeWin();
    P.sound('ok');
    P.dialog({ title: d.name, cls: 'dep-thanks', text: T('depThanks').replace('{n}', b === 60 ? '1 МИНУТА' : b + ' СЕКУНД') });
    setTimeout(function () { if ($('dlg').classList.contains('dep-thanks') && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); }, 5000);
    P.save();
    return true;
  };

  /* ---------- доза и высказывание ---------- */
  function calm(d, k, what) {
    var r = rec(d);
    r.step = -1; r.fade = 0; r.left = k;
    if (win && win.d === d) closeWin();
    [d.glitch2, d.glitch3].forEach(function (g) { if (g) P.fixGlitch(g); });
    if (what) report(d, 0, what);
    P.save();
    bar();
  }
  P.on('dose', function (id, o) {
    var res = SG.byId(P.game.res, id);
    if (!res) return;
    mine().forEach(function (d) {
      if (!on(d) || late(d) || !(d.any || res.any || d.res.indexOf(id) >= 0)) return;
      var k = res.calmMin ? res.calmMin * K() : gapOf(d);
      if (o && o.stolen) k /= ch() === 1 ? 2 : 3;   // 546; игроку не говорим (Т72-53)
      calm(d, k, 'доза: ' + res.name + (o && o.stolen ? ' (краденое)' : ''));
      if (d.say && d.sub) { rec(d).sub = d.sub * K(); colAt = 0; }
    });
  });
  function sayScan(d) {
    var to = SG.byId(P.game.accounts, d.sayTo);
    P.scanOverlay(d.name.toUpperCase(), T('depBadge') + (to ? ': ' + to.name : ''), function (code) { P.depScanned(d.id, code); }, 'instr', { cam: true });
  }
  P.depScanned = function (id, code) {
    var d = SG.byId(P.game.deps, id), a = SG.badgeAcc(P.game, code);
    if (!d || d.acc !== me()) return;
    if (!a || a.id === me() || (d.sayTo && a.id !== d.sayTo)) { P.sound('err'); $('scanlay-hint').textContent = T('depBadge') + (d.sayTo ? ': ' + (SG.byId(P.game.accounts, d.sayTo) || {}).name : ''); return; }
    if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop();
    P.sound('key');
    P.dialog({ title: a.name, cls: 'dep-say', text: line(d, { lastText: '' }, d.says).text, buttons: [{ label: T('depDone'), fn: function () { P.sound('ok'); calm(d, gapOf(d), 'высказано'); } }, { label: 'ОТМЕНА', cls: 'dim' }] });
  };

  /* ---------- глава 3 (422) ---------- */
  function lateTick(d, r) {
    if (r.step >= 0) calm(d, 0, '');
    if (!d.lateText || r.lateDone || r.off || stopped(d)) return;
    if (!r.late) { r.late = d.lateFrom + Math.random() * Math.max(0, d.lateTo - d.lateFrom); P.save(); }
    if (ch() === d.lateCh && minNow() * 60 < r.late * K()) return;
    r.lateDone = true;
    P.save();
    report(d, 0, 'последняя');
    P.later(function () {
      P.sound('note');
      P.dialog({ title: d.name, cls: 'notice dep-late', text: d.lateText, buttons: [{ label: T('depOk'), fn: function () { if (d.lateText2) P.dialog({ title: d.name, cls: 'notice dep-late', text: d.lateText2 }); } }] });
    });
  }

  /* ---------- полоса, вибрация, цвет, камера ---------- */
  var box = document.createElement('div');
  box.id = 'depbar'; box.hidden = true;
  $('dayline').parentNode.insertBefore(box, $('dayline').nextSibling);
  box.addEventListener('click', function () {
    var d = SG.byId((P.game && P.game.deps) || [], box.getAttribute('data-dep'));
    if (!d || !P.acc()) return;
    if (d.say) { P.sound('key'); P.dialog({ title: d.name, cls: 'instr', text: d.sayHint || T('depSay'), buttons: [{ label: T('depSay'), fn: function () { sayScan(d); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); return; }
    show(d, { text: rec(d).lastText || d.name, btn: '' }, lvOf(d, rec(d)));
  });
  function bar() {
    var top = null;
    if (P.game && P.state && P.acc()) mine().forEach(function (d) {
      var r = rec(d);
      if (!on(d) || late(d) || r.step < 0 || d.soft) return;
      var all = d.steps.slice(0, -1).reduce(function (a, b) { return a + b; }, 0) * K() || 1, gone = d.steps.slice(0, r.step).reduce(function (a, b) { return a + b; }, 0) * K() + Math.max(0, (r.cur || 0) - r.left);
      var f = Math.max(0.04, Math.min(1, lvOf(d, r) === 3 ? 1 : gone / all));
      if (!top || f > top.f) top = { d: d, f: f, lv: lvOf(d, r) };
    });
    box.hidden = !top;
    if (!top) return;
    box.setAttribute('data-dep', top.d.id);
    box.className = 'dep-lv' + top.lv;
    box.innerHTML = '<i></i><span></span>';
    box.firstChild.style.width = Math.round(top.f * 100) + '%';
    box.lastChild.textContent = top.d.name;
  }
  /* надоедливая вибрация: ступень 2 — раз в 40 с, 3 — в 20 с; встряхнули — минуту тихо */
  function buzz() {
    var lv = maxLv(function (d) { return d.vib && !stopped(d); }), t = Date.now();
    if (lv < 2 || t < vibAt || !navigator.vibrate || (P.storyQuiet && P.storyQuiet())) return;
    vibAt = t + (lv === 3 ? 20000 : 40000);
    navigator.vibrate([60, 40, 60, 40, 60]);
  }
  P.on('shake', function () { vibAt = Date.now() + 60000; });
  /* 868 (185): на пике отложил телефон — 2 мин неподвижен — вибрация, 3 — громкий сигнал и фраза */
  function still() {
    var l = mine().filter(function (d) { return d.still && on(d) && !late(d) && !stopped(d) && lvOf(d, rec(d)) === 3; }), h = P.handsStat ? P.handsStat() : null;
    var ago = window.SG_STILL_MS != null ? window.SG_STILL_MS : h && h.sensor && h.ago >= 0 ? h.ago : 0;
    if (!l.length || ago < 120000) { stillLv = 0; return; }
    if (stillLv < 1) { stillLv = 1; if (navigator.vibrate) navigator.vibrate([400, 200, 400]); }
    if (stillLv < 2 && ago >= 180000) {
      stillLv = 2;
      P.sound('note', { loud: true });
      show(l[0], line(l[0], rec(l[0]), l[0].stillLines || l[0].lines3 || l[0].lines1), 3);
    }
  }
  /* 359: вещество вместо высказывания — цвет интерфейса меняется раз в 1–2 мин, пока идёт sub */
  P.depHex = function () { return hue; };
  function colors() {
    var s = mine().some(function (d) { return rec(d).sub > 0 && !late(d); }), t = Date.now();
    if (!s) { if (hue) { hue = ''; P.applyTheme(); } return; }
    if (t < colAt) return;
    colAt = t + (60 + Math.random() * 60) * 1000;
    var l = P.game.palette.filter(function (c) { return c.color !== hue; });
    if (l.length) { hue = l[Math.floor(Math.random() * l.length)].color; P.applyTheme(); if (P.glitch) P.glitch(); }
  }
  /* 357: на пике камера рябит и наводится только через 10 с (player.js, scanOverlay) */
  P.depCam = function () { return maxLv(function (d) { return d.cam && !stopped(d); }) === 3; };
  /* 358: ложные признаки взлома — сбой «проходит от проверки линии» */
  P.on('linecheck', function () {
    if (!P.acc()) return;
    P.activeGlitches().filter(function (a) { return a.g.fix === 'line'; }).forEach(function (a) { P.fixGlitch(a.g.id); });
  });

  /* ---------- шёпот (356, 401, 422): длинная запись по кругу, громкость гуляет, чем сильнее тяга — тем громче и чаще ---------- */
  function whisper() {
    var d = null;
    if (P.game && P.state && P.acc() && !P.preview) mine().forEach(function (x) {
      var sh = x.stopSheet && S()['sheet:' + x.stopSheet];
      if (!d && x.whisper && P.mediaUrl && P.mediaUrl(x.whisper) && !stopped(x) && (late(x) ? !(sh && sh.st === 'true') : on(x))) d = x;
    });
    if (!d || (P.storyQuiet && P.storyQuiet()) || !P.sounds()) { if (au) { au.pause(); if (!d) au = null; } P.depVol = 0; return; }
    if (!au || au.dep !== d.id) {
      if (au) au.pause();
      try { au = new Audio(P.mediaUrl(d.whisper)); au.loop = true; au.dep = d.id; if (window.SG_STAND && window.SG_STAND.mute) au.muted = true; } catch (e) { au = null; return; }
    }
    var lv = late(d) ? 2 : lvOf(d, rec(d)), t = Date.now();
    if (t > volAt) {
      volAt = t + (lv === 3 ? 4 : lv === 2 ? 8 : 20) * 1000 * (0.5 + Math.random());
      volTo = Math.random() < [0.05, 0.15, 0.3, 0.5][lv] ? 1 : [0.06, 0.12, 0.25, 0.4][lv] * (0.6 + Math.random() * 0.8);
    }
    vol += (volTo - vol) * 0.4;
    if (au.paused) { P.audioOut(au, 'q'); au.play().catch(function () { /* до первого нажатия */ }); }
    if (!au.sgCtx) au.volume = Math.max(0, Math.min(1, vol * (P.earVol().vols.q || 1)));
    else P.audioOut(au, 'q');
    P.depVol = vol;
  }

  /* ---------- действие «Зависимость» и пульт ---------- */
  P.on('kind:depset', function (b) {
    mine().forEach(function (d) {
      if (b.dep && b.dep !== d.id) return;
      var r = rec(d);
      if (b.op === 'calm') calm(d, gapOf(d), 'снята');
      else if (b.op === 'start') { r.began = true; r.off = false; r.gone = false; r.step = -1; r.left = 0; r.force = true; }
      else if (b.op === 'hold' || b.op === 'go') r.hold = b.op === 'hold';
      else if (b.op === 'off') { calm(d, 0, 'выключена'); r.off = true; }
      P.save();
    });
    tick();
  });
  P.on('login', function () { last = 0; win = null; });
  P.depsCard = function (U) {
    var g = P.game, LV = ['спокойно', 'тяга', 'сильно', 'ПИК'];
    var stock = g.cabinet && g.cabinet.on ? [U.h('p', { class: 'hint', text: g.cabinet.name + ': ' + P.cabinetStock() })] : [];
    return U.card('ЗАВИСИМОСТИ', stock.concat((g.deps || []).map(function (d) {
      var a = SG.byId(g.accounts, d.acc), s = S()['dep:' + d.id];
      function b(label, op) { return U.btn(label, function () { if (!U.need()) return; Net.msg(['acc:' + d.acc], 'depset', { dep: d.id, op: op }); U.done(d.name.toUpperCase()); }); }
      return U.h('div', { class: 'cdep', 'data-dep': d.id }, U.h('p', { text: (a ? a.name : '?') + ' — ' + d.name + ': ' + LV[(s && s.lv) || 0] + (s && s.lv ? ', ' + Math.max(0, Math.round((Net.now() - s.at) / 60000)) + ' мин' : '') }), b('СНЯТЬ', 'calm'), b('НАЧАТЬ', 'start'));
    })), U.h('p', { class: 'hint', text: '«Снять» — как доза; «Начать» — первое уведомление сразу.' }));
  };
})();
