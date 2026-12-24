/* СИГНАЛЫ — П65, блок К12 плана, часть б: экспедиция — режим, в котором QR значат другое (06, 191, 240, 288, 543, 882).
   Поля — SG.normTrip. Скан QR входа — «Начать»: началась, когда нажали все участники (кроме авторежима) — опоздавших нет. Пока идёт:
   строка-плашка с названием, любой QR — точка экспедиции (по персонажу) или «чужой» (wrongText, wrongActions). Точка с need > 1 — столько
   разных персонажей за 10 с. Все обязательные точки пройдены — doneActions, повторно не проходится.
   Центр: trip = {id, st: wait | on, at}; tripdone:<id> = {at}. В3: каждый пишет только своё — «Начать» и точки жмут и сканируют разом,
   общая запись теряла бы чужое: tripok:<персонаж> = {id, at}; trippt:<точка>:<персонаж> = {t: trip.at, at}; tripmet:<точка> = {t, at} —
   точка на нескольких сошлась. Общие шаги (начало, действия такой точки, конец) — первый по списку участник в сети (P.leadOf). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, was = '';
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function put(k, v) { Net.set(k, v); if (Net.state) Net.state[k] = v; }
  function who(x) { return (x.who.length ? x.who : P.game.accounts.filter(function (a) { return !a.tester; }).map(function (a) { return a.id; })).filter(function (id) { return !S()['auto:' + id]; }); }
  /* готовые; отметки точки; пройдена ли */
  function ready(x) { return who(x).filter(function (id) { var v = S()['tripok:' + id]; return !!(v && v.id === x.id); }); }
  function marks(p) { var v = S().trip, r = {}; Object.keys(S()).forEach(function (k) { var m = /^trippt:(.+):([^:]+)$/.exec(k), q = S()[k]; if (m && m[1] === p.id && v && q && q.t === v.at) r[m[2]] = q.at; }); return r; }
  function met(p) { var q = S()['tripmet:' + p.id], v = S().trip; return q && v && q.t === v.at ? q.at : 0; }
  /* 10 с: сошлись ли need персонажей; ответ — время последнего из них */
  function near(p) { var m = marks(p), l = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a - b; }); for (var i = 0; i + p.need <= l.length; i++) if (l[i + p.need - 1] - l[i] <= 10000) return l[i + p.need - 1]; return 0; }
  function passed(p) { return p.need > 1 ? met(p) : Math.max.apply(null, [0].concat(Object.keys(marks(p)).map(function (k) { return marks(p)[k]; }))); }
  function cur() { var v = P.game && S().trip; return v && v.id ? SG.byId(P.game.trips, v.id) : null; }
  P.tripNow = function () { var x = P.game && P.acc() ? cur() : null; return x && S().trip.st === 'on' && who(x).indexOf(me()) >= 0 ? x : null; };
  P.tripScan = function (raw) {
    if (!P.game || !P.acc() || !P.game.trips.length) return false;
    var x = P.tripNow(), k = SG.norm(raw);
    if (x) { point(x, k); return true; }
    var e = P.game.trips.filter(function (t) { return t.code && SG.norm(t.code) === k && who(t).indexOf(me()) >= 0; })[0];
    if (!e || S()['tripdone:' + e.id]) return false;
    if (!Net.up) { P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return true; }
    ask(e);
    return true;
  };
  function ask(e) {
    var rd = ready(e), all = who(e);
    P.sound('note');
    P.dialog({ title: e.name, cls: 'instr trip-ask', text: (e.text ? e.text + '\n\n' : '') + T('tripReady') + ': ' + rd.length + ' из ' + all.length, buttons: rd.indexOf(me()) >= 0 ? [{ label: 'OK' }] : [{ label: T('tripGo'), fn: function () {
      var n = S().trip;
      put('tripok:' + me(), { id: e.id, at: Net.now() });
      if (!n || n.id !== e.id) put('trip', { id: e.id, st: 'wait', at: Net.now() });
      step();
    } }, { label: 'ОТМЕНА', cls: 'dim' }] });
  }
  function start(x) {
    put('trip', { id: x.id, st: 'on', at: Net.now() });
    P.doActions(x.startActions);
    Net.msg(['role:terminal'], 'event', { name: 'trip-start', trip: x.id });
  }
  /* общие шаги; told — точки на нескольких, о которых этому телефону уже показано */
  var told = {};
  function step() {
    var x = P.game && P.acc() && Net.up ? cur() : null, v = S().trip;
    if (!x || who(x).indexOf(me()) < 0) return;
    if (v.st !== 'on') {
      var rd = ready(x);
      if (rd.length && rd.length === who(x).length && P.leadOf(who(x), Math.max.apply(null, rd.map(function (id) { return S()['tripok:' + id].at; })))) start(x);
      return;
    }
    x.points.forEach(function (p) {
      if (p.need < 2) return;
      var t = met(p) || near(p), mine = marks(p)[me()], k = v.at + p.id;
      if (!t) return;
      if (!met(p) && P.leadOf(who(x), t)) { put('tripmet:' + p.id, { t: v.at, at: t }); P.doActions(p.actions); }
      if (mine && !told[k]) {
        told[k] = 1;
        if (document.querySelector('#dlg.on.trip-wait')) P.closeTop();
        P.sound('ok');
        P.later(function () { P.dialog({ title: p.title || x.name, cls: 'instr trip-point', text: p.text || T('lookNone') }); });
      }
    });
    var l = x.points.filter(function (p) { return !p.opt; }).map(passed);
    if (!l.length) l = x.points.map(passed);
    if (l.length && l.every(Boolean) && P.leadOf(who(x), Math.max.apply(null, l))) finish(x);
  }
  P.tripStep = step;   // проверки
  function point(x, k) {
    var v = S().trip, i = -1;
    x.points.forEach(function (p, j) { if (i < 0 && SG.norm(p.code) === k && (!p.who.length || p.who.indexOf(me()) >= 0)) i = j; });
    if (i < 0) { P.sound('err'); P.dialog({ title: x.name, warn: true, cls: 'instr', text: x.wrongText || T('tripWrong') }); P.doActions(x.wrongActions); return; }
    if (!Net.up) { P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return; }
    var p = x.points[i], first = !marks(p)[me()], t = Net.now();
    if (p.need > 1 && !met(p)) {
      put('trippt:' + p.id + ':' + me(), { t: v.at, at: t });
      if (!near(p)) {
        var m = marks(p), n = Object.keys(m).filter(function (id) { return t - m[id] <= 10000; }).length;
        P.sound('key'); P.dialog({ title: p.title || x.name, cls: 'instr trip-wait', text: T('tripMore') + ' ' + (p.need - n) });
      }
      step();
      return;
    }
    if (first) put('trippt:' + p.id + ':' + me(), { t: v.at, at: t });
    told[v.at + p.id] = 1;
    P.sound('ok');
    P.dialog({ title: p.title || x.name, cls: 'instr trip-point', text: p.text || T('lookNone') });
    if (first && p.need < 2) P.doActions(p.actions);
    step();
  }
  function finish(x) {
    put('tripdone:' + x.id, { at: Net.now() });
    put('trip', null);
    P.doActions(x.doneActions);
    Net.msg(['role:terminal'], 'event', { name: 'trip-done', trip: x.id });
  }
  P.on('kind:tripstop', function () { /* заканчивает пульт: ключ trip снят */ });
  setInterval(function () {
    if (!P.game || !P.state) return;
    if (!P.preview) step();
    var x = P.tripNow(), k = x ? x.id : '';
    if (k === was) return;
    if (k) { P.sound('note'); if (document.querySelector('#dlg.on.trip-ask')) P.closeTop(); }
    was = k;
    document.body.classList.toggle('trip-on', !!k);
  }, 400);
  P.tripCard = function (U) {
    var v = S().trip, x = cur();
    return U.card('ЭКСПЕДИЦИЯ', U.h('p', { text: !x ? 'Не идёт.' : x.name + (v.st === 'on' ? ': пройдено точек ' + x.points.filter(passed).length + ' из ' + x.points.length : ': готовы ' + ready(x).length + ' из ' + who(x).length) }),
      x && v.st !== 'on' ? U.btn('НАЧАТЬ БЕЗ ОСТАЛЬНЫХ', function () { if (!U.need()) return; start(x); U.done(x.name); }) : null,
      x ? U.btn('ЗАВЕРШИТЬ', function () { if (!U.need()) return; finish(x); U.done(x.name); }, 'dim') : null);
  };
})();
