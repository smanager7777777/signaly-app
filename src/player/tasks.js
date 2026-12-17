/* СИГНАЛЫ — П47, блок К6 плана, часть К6-а: задания ЗДН (06, 299, 307, 352, 417, 551, 600, 815; Т72-30 б, Т72-36 а).
   Задания — game.tasks (SG.normTask); что видит персонаж — SG.taskStatus по общему состоянию центра (taskopen:, taskasg:,
   task:) и своей копии (st('taskLoc') — записанное этим телефоном; без сети — очередь, уходит при подключении).
   ЗДН: «ТЕКУЩИЕ» (свои невыполненные; жёлтый «!») и «ЖДУТ НАЗНАЧЕНИЯ» (одно задание на нескольких кандидатов, пока его не
   назначили: пульт мастера, Капитан — К6-б); «ВЫПОЛНЕННОЕ» — кнопкой сверху (П37). Скрытое по виду задания (352, 417) —
   серой плашкой: текст — до назначения, награда — до выполнения.
   Выполнение: действие «Задание → выполнено» с телефона (код, кнопка кода, мини-игра) засчитывается, только если задание у
   этого персонажа в «Текущих»; тогда телефон пишет task:<id> (у each — task:<id>@<персонаж>) с rw: true и сам выдаёт награду
   (действия задания, «тому, кто выполнил» — себе). Выполнено с пульта или правилом центра (rw нет) — награду выдаёт телефон
   исполнителя (SG.taskRewarder) один раз и пишет rw: true. Уведомления: новое задание в «Текущих» — «НОВОЕ ЗАДАНИЕ»
   (несколько сразу — одним окном), выполнено — «ЗАДАНИЕ ВЫПОЛНЕНО» с наградой (Т72-36 а: и когда выполнено не им —
   заглушкой, пультом, событием, 06, 600). Первое чтение сюжетного файла — окна ждут (P.storyHold). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;

  function m() { return P.mine(); }
  function st(k) { var x = m(); if (!x[k] || typeof x[k] !== 'object' || Array.isArray(x[k])) x[k] = {}; return x[k]; }
  function me() { return P.state && P.state.account; }
  function T() { return ((P.game && P.game.tasks) || []).map(SG.taskNorm); }
  function txt(k) { return (P.game && P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  /* общее состояние заданий: своё записанное (без сети) + центр (центр новее) */
  function stateMap() {
    var o = {};
    if (P.acc()) { var L = st('taskLoc'); Object.keys(L).forEach(function (k) { o[k] = L[k]; }); }
    var N = Net.state || {};
    Object.keys(N).forEach(function (k) { if (/^task(open|asg)?:/.test(k) && N[k] != null) o[k] = N[k]; });
    return o;
  }
  function list(kind) {
    if (!P.game || !P.acc()) return [];
    var s = stateMap(), ch = P.state.chapter || 1, id = me();
    return T().filter(function (t) { return SG.taskStatus(P.game, t, id, s, ch) === kind; });
  }
  P.tasksOpen = function () { return list('now'); };
  P.tasksWait = function () { return list('wait'); };
  P.tasksDone = function () { return list('done'); };
  P.taskState = stateMap;   // для проверок и пульта

  function setKey(key, value) {
    st('taskLoc')[key] = value;
    P.save();
    if (Net.url) Net.set(key, value);
  }
  /* П47: окно задания — текст и награда; скрытое — серой плашкой */
  var GREY = '▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒';
  P.taskOpen = function (t) {
    var s = stateMap(), k = SG.taskStatus(P.game, t, me(), s, P.state.chapter || 1);
    var sh = SG.taskShown(t, k);
    var parts = [sh.text ? (t.text || '') : GREY];
    if (t.reward) parts.push('**' + txt('taskReward') + ':** ' + (sh.reward ? t.reward : GREY));
    P.dialog({ title: t.title || 'ЗАДАНИЕ', cls: 'task-win task-' + (k || 'none'), text: parts.filter(Boolean).join('\n\n') });
  };

  /* выдать награду (действия задания) — себе, один раз на ключ */
  function reward(t, key) {
    var R = st('taskRw');
    if (R[key]) return false;
    R[key] = Date.now();
    if (t.actions.length) P.doActions(t.actions);
    return true;
  }
  function doneWin(t) {
    var text = t.title + (t.reward ? '\n\n**' + txt('taskReward') + ':** ' + t.reward : '');
    show(function () { P.notice(txt('taskDone'), text); });
  }
  function show(fn) { if (P.storyHold && P.storyHold(false, fn)) return; P.later(fn); }

  /* «Задание → выполнено» с этого телефона (P.on('kind:task')) */
  P.taskDone = function (id) {
    var t = SG.byId(T(), id), who = me();   // T() — копии с умолчаниями (сырые объекты)
    if (!t || !who) return false;
    var s = stateMap();
    if (SG.taskStatus(P.game, t, who, s, P.state.chapter || 1) !== 'now') return false;
    var key = SG.taskKey(t.id, t.mode === 'each' ? who : '');
    setKey(key, { st: 'done', acc: who, at: Net.now(), by: 'phone', rw: true });
    reward(t, key);
    st('taskDoneSeen')[key] = 1;
    st('taskSeen')[t.id] = st('taskSeen')[t.id] || Date.now();
    P.save();
    doneWin(t);
    redraw();
    return true;
  };
  P.on('kind:task', function (b) { if (b && b.id) P.taskDone(b.id); });

  /* сверка: награды за выполненное не с телефона, новые и выполненные — окна; перерисовка ЗДН и «!» */
  var first = true;
  function sync() {
    if (!P.game || !P.acc() || !T().length) return;
    var s = stateMap(), who = me(), ch = P.state.chapter || 1;
    var seen = st('taskSeen'), dseen = st('taskDoneSeen'), news = [], ch2 = false;
    T().forEach(function (t) {
      var key = SG.taskKey(t.id, t.mode === 'each' ? who : '');
      var v = s[key], k = SG.taskStatus(P.game, t, who, s, ch);
      if (v && v.st === 'done' && !v.rw && SG.taskRewarder(P.game, t, s, key) === who && !st('taskRw')[key]) {
        reward(t, key);
        setKey(key, Object.assign({}, v, { rw: true }));
        ch2 = true;
      }
      if (k === 'now' && !seen[t.id]) { seen[t.id] = Date.now(); news.push(t); ch2 = true; }
      if (k === 'done' && !dseen[key]) {
        dseen[key] = 1; ch2 = true;
        if (seen[t.id] && !first) doneWin(t);
        seen[t.id] = seen[t.id] || Date.now();
      }
    });
    first = false;
    if (ch2) P.save();
    if (news.length) show(function () {
      P.notice(txt('taskNew'), news.length === 1 ? news[0].title : news.map(function (t) { return '— ' + t.title; }).join('\n'),
        { buttons: [{ label: 'ЗДН', fn: function () { P.setTab('tasks'); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
    });
    redraw();
  }
  function redraw() {
    if (P.renderTasks && document.getElementById('tab-tasks').classList.contains('on')) P.renderTasks();
    if (P.alertSync) P.alertSync();
  }
  var later = 0;
  function soon() { clearTimeout(later); later = setTimeout(sync, 80); }
  Net.on('state', function (key) { if (/^task(open|asg)?:/.test(key)) soon(); });
  Net.on('welcome', function () {
    soon();
    if (!P.game || !P.acc()) return;
    // своё записанное без сети — центру (выполнено монотонно: повтор не вредит)
    var L = st('taskLoc'), N = Net.state || {};
    Object.keys(L).forEach(function (k) { if (!N[k] || (L[k].st === 'done' && (!N[k].st || (L[k].rw && !N[k].rw)))) Net.set(k, L[k]); });
  });
  // местное (действие «Задание → открыть» без сети — onState без центра) — в свою копию
  P.on('state', function (k, v) { if (/^task(open|asg)?:/.test(k) && v != null && P.acc() && !(Net.state || {})[k]) { st('taskLoc')[k] = v; P.saveSoon(); soon(); } });
  P.on('chapter', soon);
  P.on('login', function () { first = true; soon(); });
  P.on('route', soon);
})();
