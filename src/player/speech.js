/* СИГНАЛЫ — П67, блок К13 плана (телефон): речь по кускам с телефонов, строка вверху экрана, журнал игры (06, 192, 367, 884, 885, 888).
   Речь: game.speeches — [{id, name, files, sec, spread}]; действие «Речь с телефонов» — центр speech = {id, at}. Кому какой кусок и когда,
   каждый телефон считает сам — одинаково (SG.speechPlan: порядок по at): кусок за куском, со случайным разносом до spread с. Играет громко,
   из динамика; пока речь идёт, другие уведомления ждут. Кусок прозвучал — терминалу событие speech-piece {i}.
   Строка: ключ центра topline = {text, until} (пишет терминал или правило) и отсчёт с отметкой «строкой» — P.topLine (day.js).
   Журнал: телефон копит события игры (P.jr), пульт собирает живым потоком (jrask → jr) и сохраняет файл для чтения и файл для разбора. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, timers = [], doneAt = '', hush0 = P.hushOn;
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }

  /* ---------- речь ---------- */
  function plan() { var v = P.game && S().speech, x = v && SG.byId(P.game.speeches, v.id); return x ? { v: v, x: x, l: SG.speechPlan(P.game, x, v.at, S()) } : null; }
  P.speechOn = function () { var p = plan(); if (!p || !p.l.length) return false; var e = p.l[p.l.length - 1], n = Net.now(); return n >= p.v.at && n < e.at + p.x.sec * 1000; };
  P.hushOn = function () { return !!((P.game && P.acc() && P.speechOn()) || (hush0 && hush0())); };
  function arm() {
    var p = P.acc() ? plan() : null, k = p ? p.v.id + p.v.at + me() : '';
    if (k === doneAt) return;
    doneAt = k;
    timers.forEach(clearTimeout); timers = [];
    if (!p) return;
    p.l.forEach(function (q) {
      if (q.acc !== me() || q.at < Net.now() - 1000) return;
      timers.push(setTimeout(function () {
        if ((P.autoMe && P.autoMe()) || !P.mediaUrl(q.file)) return;
        P.speechPlayed = (P.speechPlayed || []).concat([q.i]);   // проверки
        P.loudFile(P.mediaUrl(q.file));
        Net.msg(['role:terminal'], 'event', { name: 'speech-piece', i: q.i, speech: p.v.id });
      }, Math.max(0, q.at - Net.now())));
    });
    var end = p.l.length ? p.l[p.l.length - 1].at + p.x.sec * 1000 : 0;
    if (end > Net.now()) timers.push(setTimeout(function () { if (P.flushLater) P.flushLater(); }, end - Net.now() + 300));
  }

  /* ---------- строка вверху ---------- */
  P.topLine = function () {
    if (!P.game) return '';
    var c = S().countdown, t = S().topline, n = Net.now();
    if (c && c.on && c.line && c.until > n - 5000) { var s = Math.max(0, Math.ceil((c.until - n) / 1000)); return (c.title || 'ОТСЧЁТ') + ' ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    return t && t.text && (!t.until || t.until > n) ? P.fillVars(t.text) : '';
  };

  /* ---------- журнал: телефон ---------- */
  var seenKeys = null, taskSeen = null;
  P.jr = function (k, id, x) {
    if (!P.game || !P.acc() || P.preview) return;
    var m = P.mine();
    if (!Array.isArray(m.jr)) m.jr = [];
    var e = { t: Net.now(), c: P.state.chapter || 1, k: k };
    if (id != null && id !== '') e.i = id;
    if (x != null) e.x = x;
    m.jr.push(e);
    if (m.jr.length > 1500) m.jr.splice(0, m.jr.length - 1500);
    P.saveSoon();
  };
  P.on('chapter', function () { P.jr('глава'); });
  P.on('dose', function (id, o) { P.jr('доза', id, o && o.stolen ? 'краденая' : null); });
  P.on('censor', function (hit) { P.jr('фильтр', '', hit); });
  P.on('game', function (id, res) { P.jr('мини-игра', id, res); });
  P.on('cabin', function (id) { P.jr('проник', id); });
  P.on('login', function () { seenKeys = null; taskSeen = null; });
  /* раз в 3 с: что нового открыто, прочитано, выполнено */
  function watch() {
    if (!P.game || !P.acc() || P.preview) return;
    var m = P.mine(), op = {}, rd = {}, tk = {};
    (m.seen || []).forEach(function (id) { op[id] = 1; });
    Object.keys(m.storyRead || {}).forEach(function (id) { rd[id] = 1; });
    (P.tasksDone ? P.tasksDone() : []).forEach(function (t) { tk[t.id] = 1; });
    (P.tasksOpen ? P.tasksOpen() : []).forEach(function (t) { tk['+' + t.id] = 1; });
    var now = { a: me(), op: op, rd: rd, tk: tk }, w = seenKeys;
    seenKeys = now;
    if (!w || w.a !== now.a) return;
    Object.keys(op).forEach(function (id) { if (!w.op[id]) P.jr('открыл', id); });
    Object.keys(rd).forEach(function (id) { if (!w.rd[id]) P.jr('прочёл', id); });
    Object.keys(tk).forEach(function (id) { if (!w.tk[id]) P.jr(id.charAt(0) === '+' ? 'задание' : 'выполнил', id.replace(/^\+/, '')); });
  }
  setInterval(watch, 3000);
  P.jrWatch = watch;   // проверки
  setInterval(arm, 300);

  /* ---------- журнал: пульт ---------- */
  var got = null;
  Net.on('live', function (o) {
    var b = o.body || {}, from = o.from || {};
    if (b.k === 'jrask' && P.game && P.acc()) {
      watch();
      var l = P.mine().jr || [], parts = Math.max(1, Math.ceil(l.length / 200));
      for (var i = 0; i < parts; i++) Net.send({ t: 'live', to: ['role:master'], body: { k: 'jr', id: b.id, acc: me(), part: i, of: parts, list: l.slice(i * 200, i * 200 + 200) } });
    } else if (b.k === 'jr' && got && b.id === got.id) { (got.l[b.acc] || (got.l[b.acc] = []))[b.part] = b.list; }
  });
  function collect(cb) {
    got = { id: SG.uid('jr'), l: {} };
    Net.send({ t: 'live', to: ['all'], body: { k: 'jrask', id: got.id } });
    setTimeout(function () { var g = got, out = {}; got = null; Object.keys(g.l).forEach(function (a) { out[a] = [].concat.apply([], g.l[a].filter(Boolean)); }); cb(out); }, window.SG_JR_MS || 5000);
  }
  P.jrBuild = function (all, d) {
    var log = SG.gameLog(P.game, all, S(), d);
    return { text: log.text, json: JSON.stringify(log.data) };
  };
  /* ЦУ-3: вместе с журналами телефонов — выгрузка центра без снимков (события, правила, действия мастера; журнал того, кто не в сети) */
  P.logSave = function (U) {
    U.done('СОБИРАЮ…');
    var dump = P.dumpCenter({ light: true }).catch(function () { return null; });   // центр не ответил — журнал без общего хода
    collect(function (all) { dump.then(function (d) {
      var x = P.jrBuild(all, d), n = U.stamp();
      P.lastLog = x;
      U.save('signaly-zhurnal-' + n + '.txt', x.text);
      setTimeout(function () { U.save('signaly-zhurnal-' + n + '.json', x.json); }, 1200);
    }); });
  };
  P.logCard = function (U) {
    return U.card('ЖУРНАЛ ИГРЫ', U.h('p', { class: 'hint', text: 'После игры, пока телефоны в сети: кто что открыл, прочёл и выполнил, когда и чего не нашли; общий ход — события и что делал мастер. Два файла — для чтения и для разбора.' + (window.SG_DESK ? ' Приложения после игры заблокированы — ноутбук сохранит журнал сам.' : '') }),
      U.btn('СОБРАТЬ И СОХРАНИТЬ', function () {
        if (!U.need()) return;
        P.logSave(U);
      }));
  };
})();
