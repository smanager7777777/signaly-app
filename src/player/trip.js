/* СИГНАЛЫ — П65, блок К12 плана, часть б: экспедиция — режим, в котором QR значат другое (06, 191, 240, 288, 543, 882).
   Поля — SG.normTrip. Скан QR входа — «Начать»: началась, когда нажали все участники (кроме авторежима) — опоздавших нет. Пока идёт:
   строка-плашка с названием, любой QR — точка экспедиции (по персонажу) или «чужой» (wrongText, wrongActions). Точка с need > 1 — столько
   разных персонажей за 10 с. Все обязательные точки пройдены — doneActions, повторно не проходится.
   Центр: trip = {id, st: wait | on, ready, at, done: {точка: [персонажи]}, near: {точка: {персонаж: время}}}; tripdone:<id> = {at}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, was = '';
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function put(k, v) { Net.set(k, v); if (Net.state) Net.state[k] = v; }
  function who(x) { return (x.who.length ? x.who : P.game.accounts.filter(function (a) { return !a.tester; }).map(function (a) { return a.id; })).filter(function (id) { return !S()['auto:' + id]; }); }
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
    var v = S().trip, rd = v && v.id === e.id ? v.ready : [], all = who(e);
    P.sound('note');
    P.dialog({ title: e.name, cls: 'instr trip-ask', text: (e.text ? e.text + '\n\n' : '') + T('tripReady') + ': ' + rd.length + ' из ' + all.length, buttons: rd.indexOf(me()) >= 0 ? [{ label: 'OK' }] : [{ label: T('tripGo'), fn: function () {
      var n = S().trip, l = (n && n.id === e.id ? n.ready : []).filter(function (id) { return id !== me(); }).concat([me()]), on = who(e).every(function (id) { return l.indexOf(id) >= 0; });
      put('trip', { id: e.id, st: on ? 'on' : 'wait', ready: l, at: Net.now(), done: {}, near: {} });
      if (on) { P.doActions(e.startActions); Net.msg(['role:terminal'], 'event', { name: 'trip-start', trip: e.id }); }
    } }, { label: 'ОТМЕНА', cls: 'dim' }] });
  }
  function point(x, k) {
    var v = S().trip, i = -1;
    x.points.forEach(function (p, j) { if (i < 0 && SG.norm(p.code) === k && (!p.who.length || p.who.indexOf(me()) >= 0)) i = j; });
    if (i < 0) { P.sound('err'); P.dialog({ title: x.name, warn: true, cls: 'instr', text: x.wrongText || T('tripWrong') }); P.doActions(x.wrongActions); return; }
    var p = x.points[i], done = (v.done || {})[p.id] || [];
    if (p.need > 1 && !done.length) {
      var near = Object.assign({}, (v.near || {})[p.id]), t = Net.now();
      near[me()] = t;
      Object.keys(near).forEach(function (id) { if (t - near[id] > 10000) delete near[id]; });
      var nn = Object.assign({}, v.near); nn[p.id] = near;
      if (Object.keys(near).length < p.need) { put('trip', Object.assign({}, v, { near: nn })); P.sound('key'); P.dialog({ title: p.title || x.name, cls: 'instr trip-wait', text: T('tripMore') + ' ' + (p.need - Object.keys(near).length) }); return; }
      done = Object.keys(near).filter(function (id) { return id !== me(); });
    }
    var first = done.indexOf(me()) < 0, dn = Object.assign({}, v.done);
    dn[p.id] = first ? done.concat([me()]) : done;
    v = Object.assign({}, v, { done: dn });
    put('trip', v);
    P.sound('ok');
    P.dialog({ title: p.title || x.name, cls: 'instr trip-point', text: p.text || T('lookNone') });
    if (first) P.doActions(p.actions);
    if (x.points.every(function (q) { return q.opt || (dn[q.id] || []).length; })) finish(x);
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
    var x = P.tripNow(), k = x ? x.id : '';
    if (k === was) return;
    if (k) { P.sound('note'); if (document.querySelector('#dlg.on.trip-ask')) P.closeTop(); }
    was = k;
    document.body.classList.toggle('trip-on', !!k);
  }, 400);
  P.tripCard = function (U) {
    var v = S().trip, x = cur();
    return U.card('ЭКСПЕДИЦИЯ', U.h('p', { text: !x ? 'Не идёт.' : x.name + (v.st === 'on' ? ': пройдено точек ' + Object.keys(v.done || {}).length + ' из ' + x.points.length : ': готовы ' + v.ready.length + ' из ' + who(x).length) }),
      x && v.st !== 'on' ? U.btn('НАЧАТЬ БЕЗ ОСТАЛЬНЫХ', function () { if (!U.need()) return; put('trip', Object.assign({}, v, { st: 'on', at: Net.now() })); P.doActions(x.startActions); U.done(x.name); }) : null,
      x ? U.btn('ЗАВЕРШИТЬ', function () { if (!U.need()) return; finish(x); U.done(x.name); }, 'dim') : null);
  };
})();
