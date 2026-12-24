/* СИГНАЛЫ — П66, блок К12 плана, часть в: Рекреация (06, 369, 412, 606, 689, 799, 882). Поля — SG.normRest (src/common/logic.js).
   Скан помещения (rest.code), потом кода музыки — min минут покоя: уведомления ждут, тяга, сбои и фильтр молчат, отсчёт — строкой вверху.
   Другой код музыки — другая запись, срок не меняется; музыка без скана помещения — просто играет. Любой другой QR — конец.
   За главу — не больше perCh, между ними — не меньше gapMin минут. Центр: relax:<персонаж> = {until, ch, n, last}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var armed = 0, au = null, was = false, scene0 = P.restOn, hush0 = P.hushOn;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function R() { return P.game && P.game.rest && P.game.rest.on ? P.game.rest : null; }
  function me() { return P.state && P.state.account; }
  function M() { return window.SG_REST_MIN || 60000; }
  /* В3 (689): когда кончится или кончился отдых — срок ответа на задание считается отсюда (tasks.js) */
  P.restEndAt = function (acc) { var v = R() ? rec(acc) : {}; return +v.until || +v.last || 0; };
  function rec(acc) { return (Net.state || {})['relax:' + (acc || me())] || {}; }
  P.resting = function (acc) { return !!(P.game && R() && (acc || (P.state && P.acc())) && +rec(acc).until > Net.now()); };
  P.restOn = function () { return !!(P.resting() || (scene0 && scene0())); };
  P.hushOn = function () { return !!(P.resting() || (hush0 && hush0())); };
  P.restLine = function () { if (!P.resting()) return ''; var s = Math.ceil((rec().until - Net.now()) / 1000); return T('restLine') + ' ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  function put(v) { Net.set('relax:' + me(), v); if (Net.state) Net.state['relax:' + me()] = v; }
  function play(m) {
    stop();
    var u = m.file && P.mediaUrl(m.file);
    if (!u) return;
    try { au = new Audio(u); au.loop = true; if (window.SG_STAND && window.SG_STAND.mute) au.muted = true; P.audioOut(au, 't'); au.play().catch(function () {}); } catch (e) { au = null; }
  }
  function stop() { if (au) { au.pause(); au = null; } }
  P.restMusic = function () { return !!au; };   // проверки
  function say(text, cls) { P.dialog({ title: R().name, cls: 'instr rest-win' + (cls || ''), text: text }); }
  /* скан QR (player.js, enter); true — код Рекреации. Чужой код во время отдыха — конец, дальше как обычно */
  P.restScan = function (raw) {
    var r = R(), k = SG.norm(raw);
    if (!r || !P.acc()) return false;
    var mus = r.music.filter(function (m) { return m.code && SG.norm(m.code) === k; })[0], door = r.code && SG.norm(r.code) === k;
    var mate = !mus && !door && SG.badgeAcc(P.game, raw);
    if (mate && mate.id !== me() && P.resting() && P.resting(mate.id)) return false;   // В3 (412): бейдж того, кто тоже отдыхает, отдых не прерывает
    if (!mus && !door) { if (P.resting()) end(); else if (au) stop(); return false; }
    var v = rec(), ch = P.state.chapter || 1, n = v.ch === ch ? v.n || 0 : 0, now = Net.now();
    if (door) {
      if (P.resting()) { say(P.restLine()); return true; }
      if (n >= r.perCh) { P.sound('err'); say(r.enoughText || T('restEnough')); return true; }
      if (v.last && now - P.restEndAt() < r.gapMin * M()) { P.sound('err'); say(r.earlyText || T('restEarly')); return true; }
      armed = Date.now();
      P.sound('key');
      say(r.text || T('restPick'));
      return true;
    }
    play(mus);
    if (P.resting() || Date.now() - armed > 300000 || !armed) { P.dialog({ title: mus.title || r.name, cls: 'instr rest-win', text: '' }); return true; }
    armed = 0;
    P.dialog({ title: r.name, cls: 'instr rest-win go', text: r.startText || T('restStart').replace('{n}', r.min) });
    put({ until: now + r.min * M(), ch: ch, n: n + 1, last: now });
    if (Net.url) Net.msg(['role:terminal'], 'event', { name: 'rest-start', acc: me() });
    return true;
  };
  function end() { stop(); put(Object.assign({}, rec(), { until: 0, last: Net.now() })); }
  P.restEnd = end;
  setInterval(function () {
    if (!P.game || !P.state) return;
    var on = P.resting();
    if (on === was) return;
    was = on;
    document.body.classList.toggle('rest-on', on);
    if (!on) { stop(); if (P.flushLater) P.flushLater(); }
  }, 500);
  P.on('login', function () { armed = 0; stop(); });
})();
