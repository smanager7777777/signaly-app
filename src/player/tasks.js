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
   заглушкой, пультом, событием, 06, 600). Первое чтение сюжетного файла — окна ждут (P.storyHold).
   П48 (К6-б; 06, 348, 352, 595, 599; Т72-31…35 а, Т72-42 а; Т78-4 в, Т78-8 б): у назначающего (game.taskBoss) — окно
   запроса: кандидаты, отметить picks, полоса до решения системы, звук ask; «СВЕРНУТЬ» — плашка в ЗДН (раздел «НАЗНАЧИТЬ»).
   Время запроса — taskreq:<id> = {at} у центра (пишет первый телефон в сети, который видит запрос); прошло wait мин, а
   назначения нет — любой телефон в сети пишет taskasg с by: 'auto' (тот же выбор у всех: SG.taskChoice — меньше влияния).
   Награда «всем участникам» (действие с co): выполнивший выдаёт себе всё, остальные участники — только действия с co.
   П49 (Т80-1 а, Т80-3 б, Т81-8 в, Т81-14…21; 06, 923, 924): телефоны в сети пишут центру признак перекоса (skew, skew@<персонаж>
   — для правил), снимок «нижних» у задания с галочкой «только нижним» (taskskew:<id>), «я в сети» (here:<персонаж> раз в 20 с);
   действия «при получении» задания (getActions) — телефон исполнителя один раз. «Вызов» (923): вместе с taskreq пишется
   call:<назначающий>:task:<id> = {on, at, until, title, text} — служба Android телефона назначающего вибрирует, пока он не
   откроет приложение (не дольше срока запроса); открыл — телефон пишет on: false, ack; назначено — on: false. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;

  // ключи центра, которые читают задания (П50: + taskans, idle, auto, dayend, daydone, busy)
  var KEYS = /^(task(open|asg|req|skew|ans)?:|here:|call:|idle:|auto:|dayend:|daydone:|busy:)/;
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
    Object.keys(N).forEach(function (k) { if (KEYS.test(k) && N[k] != null) o[k] = N[k]; });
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
  P.tasksOffer = function () { return list('offer'); };   // П50 (Т72-37 а): задание с выбором «принять / отказаться»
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

  /* выдать награду (действия задания) — себе, один раз на ключ; co — только действия «всем участникам» (П48, Т78-4 в) */
  function reward(t, key, co) {
    var R = st('taskRw'), k = co ? key + '#co' : key;
    if (R[k] || (co && R[key])) return false;
    R[k] = Date.now();
    var acts = co ? t.actions.filter(function (a) { return a && a.co; }) : t.actions;
    if (acts.length) P.doActions(acts);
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
    var seen = st('taskSeen'), dseen = st('taskDoneSeen'), news = [], offers = [], ch2 = false;
    T().forEach(function (t) {
      var key = SG.taskKey(t.id, t.mode === 'each' ? who : '');
      var v = s[key], k = SG.taskStatus(P.game, t, who, s, ch);
      if (v && v.st === 'done' && !v.rw && SG.taskRewarder(P.game, t, s, key) === who && !st('taskRw')[key]) {
        reward(t, key);
        setKey(key, Object.assign({}, v, { rw: true }));
        ch2 = true;
      }
      // П48 (Т78-4 в): участник, который не выполнял, — действия «всем участникам»
      if (v && v.st === 'done' && t.mode !== 'each' && SG.taskParts(P.game, t, s).indexOf(who) >= 0 &&
        (v.acc || SG.taskRewarder(P.game, t, s, key)) !== who && t.actions.some(function (a) { return a && a.co; }) && reward(t, key, true)) ch2 = true;
      if (k === 'now' && !seen[t.id]) { seen[t.id] = Date.now(); news.push(t); ch2 = true; }
      // П50 (Т72-37 а): задание с выбором — окно один раз на назначение; закрыл без выбора — плашка «ждут ответа» в ЗДН
      if (k === 'offer') { var ok = t.id + '@' + ((s['taskasg:' + t.id] || {}).at || 0); if (!st('taskOfferSeen')[ok]) { st('taskOfferSeen')[ok] = Date.now(); offers.push(t); ch2 = true; } }
      // П49 (Т81-8 в; 06, 924): действия при получении — один раз на задание у этого персонажа (выдать прибор и т. п.)
      if (k === 'now' && t.getActions.length && !st('taskGot')[key]) { st('taskGot')[key] = Date.now(); ch2 = true; P.doActions(t.getActions); }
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
        { sound: 'task', buttons: [{ label: 'ЗДН', fn: function () { P.setTab('tasks'); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
    });
    offers.forEach(function (t) { show(function () { if (P.tasksOffer().some(function (x) { return x.id === t.id; })) P.taskOfferOpen(t); }); });
    asks();
    closeAll();
    redraw();
  }

  /* ---------- П48 (К6-б): запрос назначающему ---------- */
  function cfg() { return SG.infCfg(P.game); }
  function accName(id) { var a = SG.byId(P.game.accounts || [], id); return a ? (a.num ? a.num + ' · ' : '') + (a.name || '?') : '?'; }
  function reqLeft(t, s) { var r = s['taskreq:' + t.id]; return r && r.at ? r.at + cfg().wait * 60000 - Net.now() : cfg().wait * 60000; }
  P.taskAsks = function () { return P.game && P.acc() && P.game.taskBoss === me() ? SG.taskRequests(P.game, stateMap(), P.state.chapter || 1) : []; };
  /* окно запроса: отметить picks кандидатов → «НАЗНАЧИТЬ»; «СВЕРНУТЬ» — плашка в ЗДН */
  var askWin = null, askTimer = 0;
  P.taskAskOpen = function (t) {
    var s = stateMap(), ch = P.state.chapter || 1, pick = [];
    var c = SG.taskChoice(P.game, t, s, ch, true, Net.now());
    var box = document.createElement('div');
    box.className = 'task-ask';
    var p = document.createElement('p');
    p.innerHTML = SG.markup('**' + t.title + '**' + (t.text && SG.taskShown(t, 'now').text ? '\n' + t.text : ''));
    box.appendChild(p);
    var bar = document.createElement('div');
    bar.className = 'ask-bar';
    bar.appendChild(document.createElement('i'));
    box.appendChild(bar);
    c.forEach(function (id) {
      var b = document.createElement('button');
      b.className = 'ask-cand';
      b.setAttribute('data-acc', id);
      var off = !SG.taskOnline(s, id, Net.now());   // П49 (Т80-3 б): не в сети — с пометкой (60 с без знака о себе)
      b.textContent = accName(id) + (off ? ' — ' + txt('taskOffline') : '');
      if (off) b.classList.add('off');
      b.addEventListener('click', function () {
        P.sound('key');
        var k = pick.indexOf(id);
        if (k >= 0) pick.splice(k, 1); else { if (t.picks === 1) pick = []; if (pick.length < t.picks) pick.push(id); }
        Array.prototype.forEach.call(box.querySelectorAll('.ask-cand'), function (x) { x.classList.toggle('on', pick.indexOf(x.getAttribute('data-acc')) >= 0); });
      });
      box.appendChild(b);
    });
    if (t.picks > 1) { var n = document.createElement('p'); n.className = 'hint'; n.textContent = 'ОТМЕТЬТЕ: ' + t.picks; box.appendChild(n); }
    function tick() {
      var left = reqLeft(t, stateMap()), w = Math.max(0, Math.min(100, left / (cfg().wait * 600)));
      bar.firstChild.style.width = w + '%';
      if (!P.taskAsks().some(function (x) { return x.id === t.id; }) && askWin === t.id) { askWin = null; clearInterval(askTimer); if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); }
    }
    clearInterval(askTimer);
    askWin = t.id;
    P.sound('ask');
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    P.dialog({ title: txt('taskAsk'), cls: 'task-ask-win', html: box, buttons: [
      { label: txt('taskAskBtn'), keep: true, fn: function () {
        if (pick.length !== Math.min(t.picks, c.length)) { P.sound('err'); return; }
        assign(t, pick, 'boss');
        askWin = null; clearInterval(askTimer);
        P.closeTop();
      } },
      { label: txt('taskAskLater'), cls: 'dim', fn: function () { askWin = null; clearInterval(askTimer); } }] });
    tick();
    askTimer = setInterval(tick, 1000);
  };
  function assign(t, accs, by) {
    var v = { acc: accs[0], at: Net.now(), by: by };
    if (accs.length > 1) v.accs = accs.slice();
    setKey('taskasg:' + t.id, v);
    callOff(t, 'done');
    redraw();
  }
  /* П49 (923; Т81-15…18 а): вызов назначающего — ключ центра; снимает назначивший (или выбравшая система) и сам назначающий,
     открыв приложение (ack) */
  function callKey(t) { return 'call:' + P.game.taskBoss + ':task:' + t.id; }
  function callOff(t, why) {
    if (!P.game.taskBoss || !Net.url || !Net.up) return;
    var k = callKey(t), v = (Net.state || {})[k];
    if (v && v.on) Net.set(k, { on: false, at: v.at, end: Net.now(), why: why });
  }
  function callAck() {
    if (!P.game || !P.acc() || P.game.taskBoss !== me() || document.visibilityState !== 'visible' || !Net.up) return;
    var N = Net.state || {}, pre = 'call:' + me() + ':';
    Object.keys(N).forEach(function (k) { if (k.indexOf(pre) === 0 && N[k] && N[k].on) Net.set(k, { on: false, at: N[k].at, end: Net.now(), why: 'ack' }); });
  }
  P.taskCallAck = callAck;
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(callAck, 300); });
  /* время запроса — у центра; истекло — выбор системы (любой телефон в сети; выбор у всех один) */
  var askSeen = {}, autoT = 0;
  /* запись времени запроса и выбор системы; пока запросы есть — проверка раз в 1,5 с (без перерисовки ЗДН) */
  function autoTick() {
    clearTimeout(autoT);
    if (!P.game || !P.acc() || !P.game.taskBoss) return [];
    var s = stateMap(), ch = P.state.chapter || 1, req = SG.taskRequests(P.game, s, ch), online = Net.url && Net.up;
    req.forEach(function (t) {
      var r = s['taskreq:' + t.id];
      if (!r && online) {
        var at = Net.now();
        Net.set('taskreq:' + t.id, { at: at });
        // П49 (923): вызов назначающего — до решения системы
        Net.set(callKey(t), { on: true, at: at, until: at + cfg().wait * 60000, title: txt('taskAsk'), text: t.title || '' });
      }
      else if (r && online && reqLeft(t, s) <= 0) assign(t, SG.taskChoice(P.game, t, s, ch, false, Net.now()).slice(0, t.picks), 'auto');
    });
    if (online) { skewWrite(s, ch); lowSnaps(s, ch); }
    if (req.length) autoT = setTimeout(autoTick, 1500);
    return req;
  }
  /* П49 (Т80-1 а, Т81-20 б): признак перекоса — центру, когда изменился (правила «перекос влияния») */
  function skewWrite(s, ch) {
    var K = SG.taskSkewKeys(P.game, s, ch), N = Net.state || {};
    Object.keys(K).forEach(function (k) { var was = N[k] == null ? (k === 'skew' ? false : '') : N[k]; if (was !== K[k]) Net.set(k, K[k]); });
  }
  /* П49 (Т81-21 б): снимок «нижних» у открывшегося задания с галочкой «только нижним» — видят одни и те же, пока задание живо */
  function lowSnaps(s, ch) {
    T().forEach(function (t) {
      if (!t.low || t.chapter !== ch || s['taskskew:' + t.id] || !SG.taskIsOpen(P.game, t, s, '')) return;
      var inf = SG.taskInfluence(P.game, s, ch);
      Net.set('taskskew:' + t.id, { on: !!inf.skew, low: inf.skew ? inf.bottom.slice() : [], at: Net.now() });
    });
  }
  /* П49 (Т80-3 б): «я в сети» — раз в 20 с, пока есть назначающий заданий */
  function here() {
    if (!P.game || !P.acc() || !P.game.taskBoss || !Net.url || !Net.up) return;
    Net.set('here:' + me(), Net.now());
  }
  setInterval(here, 20000);
  /* П50 (595; Т82-10): сколько осталось читать (минут непрочитанных сюжетных файлов) — центру, когда изменилось */
  function busyWrite() {
    if (!P.game || !P.acc() || !P.game.taskBoss || !Net.url || !Net.up || !P.storyLeft) return;
    var v = Math.round(P.storyLeft().min), N = Net.state || {};
    if (N['busy:' + me()] !== v) Net.set('busy:' + me(), v);
  }
  setInterval(busyWrite, 20000);
  Net.on('welcome', function () { setTimeout(here, 500); setTimeout(busyWrite, 900); });
  function asks() {
    var req = autoTick();
    if (!req.length || P.game.taskBoss !== me()) return;
    req.filter(function (t) { return !askSeen[t.id]; }).forEach(function (t) {
      askSeen[t.id] = 1;
      show(function () { if (askWin == null && P.taskAsks().some(function (x) { return x.id === t.id; })) P.taskAskOpen(t); });
    });
  }
  /* ---------- П50 (К6-в; 06, 350, 530, 600, 604, 634, 748, 861, 919…921; Т72-37…40 а; Т79-1…4 а) ---------- */
  /* заглушки «после» при «не позже», конец прошлой главы, авторежим, «день завершён» — пишет любой телефон в сети (одно и то же) */
  function online() { return !!(Net.url && Net.up); }
  function putKeys(map) {
    var N = Net.state || {}, at = Net.now();
    Object.keys(map).forEach(function (k) { if (!SG.isTaskClosed(N[k])) Net.set(k, Object.assign({ at: at }, map[k])); });
  }
  function closeAll() {
    if (!P.game || !P.acc() || !online() || !T().length) return;
    var s = stateMap(), ch = P.state.chapter || 1;
    putKeys(SG.taskStubKeys(P.game, s));
    putKeys(SG.taskEndKeys(P.game, s, ch));
    putKeys(SG.taskAutoKeys(P.game, s, ch));
    if (!s['daydone:' + ch] && !SG.dayWaiting(P.game, s, ch).length) Net.set('daydone:' + ch, true);
  }
  /* «Все дела сделаны» (530, 634; Т72-38 а): idle мин без заданий и непрочитанных сюжетных файлов — окно и строка в ЗДН */
  var idleSince = 0;
  function busyNow() { return P.tasksOpen().length || P.tasksOffer().length || (P.storyLeft ? P.storyLeft().n : 0); }
  function idleMine() { var s = stateMap(), v = s['idle:' + me()]; return v && v.ch === (P.state.chapter || 1) ? v : null; }
  function idleTick() {
    if (!P.game || !P.acc() || !T().length) return;
    if (busyNow()) { idleSince = 0; return; }
    if (!idleSince) idleSince = Date.now();
    if (idleMine() || Date.now() - idleSince < cfg().idle * 60000) return;
    setKey('idle:' + me(), { ch: P.state.chapter || 1, at: Net.now() });
    show(function () { P.notice(txt('idleTitle'), txt('idleText')); });
    redraw();
  }
  setInterval(idleTick, 2000);
  P.taskIdleOn = function () { return !!(P.game && P.acc() && idleMine() && !busyNow()); };
  /* задание с выбором (Т72-37 а): принять — taskans; отказаться — задание другому (система, без отказавшихся), без последствий (634) */
  P.taskOfferOpen = function (t) {
    var sh = SG.taskShown(t, 'now');
    var parts = ['**' + (t.title || '') + '**', sh.text ? t.text || '' : '', t.reward ? '**' + txt('taskReward') + ':** ' + (sh.reward ? t.reward : GREY) : ''];
    P.sound('task');
    P.dialog({ title: txt('offerTitle'), cls: 'task-offer-win', text: parts.filter(Boolean).join('\n\n'), buttons: [
      { label: txt('offerYes'), fn: function () { offerAnswer(t, true); } },
      { label: txt('offerNo'), cls: 'dim', fn: function () { offerAnswer(t, false); } },
      { label: txt('taskAskLater'), cls: 'dim' }] });   // закрыть без ответа — плашка «ждут ответа» в ЗДН
  };
  function offerAnswer(t, yes) {
    var s = stateMap(), ch = P.state.chapter || 1, who = me();
    if (!P.tasksOffer().some(function (x) { return x.id === t.id; })) return;
    if (yes) {
      st('taskSeen')[t.id] = Date.now();   // в «Текущие» без второго окна «новое задание»
      setKey('taskans:' + t.id + '@' + who, { ok: true, at: Net.now() });
    } else {
      var v = s['taskasg:' + t.id] || {}, no = (Array.isArray(v.no) ? v.no : []).concat([who]);
      var rest = SG.taskAssignees(P.game, t, s).filter(function (id) { return id !== who; });
      var s2 = Object.assign({}, s);
      s2['taskasg:' + t.id] = Object.assign({}, v, { no: no });
      var pick = SG.taskChoice(P.game, t, s2, ch, false, Net.now()).filter(function (id) { return rest.indexOf(id) < 0; }).slice(0, Math.max(0, t.picks - rest.length));
      var accs = rest.concat(pick), nv = { at: Net.now(), by: 'auto', no: no };
      if (accs.length) { nv.acc = accs[0]; if (accs.length > 1) nv.accs = accs; }
      setKey('taskasg:' + t.id, nv);
    }
    P.sound('ok');
    redraw();
  }
  /* «Конец дня» (748, 861; Т72-39 а, Т72-40): строка в ЗДН, когда все открытые задания главы закрыты, своих дел нет и нет
     непрочитанных файлов, от которых что-то зависит (действия после «прочтено»); экран с кнопкой — держать hold с */
  function accNum(id) { var a = SG.byId(P.game.accounts || [], id); return a ? String(a.num || a.name || '?') : '?'; }
  P.dayRow = function () {
    if (!P.game || !P.acc() || !T().length) return null;
    var s = stateMap(), ch = P.state.chapter || 1, v = s['dayend:' + me()], pressed = !!(v && v.ch === ch);
    var done = !!s['daydone:' + ch], wait = SG.dayWaiting(P.game, s, ch);
    var free = !P.tasksOpen().length && !P.tasksOffer().length && !(P.storyLeft && P.storyLeft().dep);
    if (!done && !pressed && !(free && SG.dayReady(P.game, s, ch))) return null;
    return { pressed: pressed, done: done, wait: wait.map(accNum),
      text: done ? txt('dayDone') : pressed ? txt('dayWait') + ' ' + wait.map(accNum).join(' ') : txt('dayBtn') };
  };
  P.dayOpen = function () {
    var r = P.dayRow();
    if (!r || r.pressed || r.done) return;
    var box = document.createElement('div');
    box.className = 'day-box';
    var q = document.createElement('p');
    q.textContent = txt('dayAsk');
    var b = document.createElement('button');
    b.className = 'day-pwr';
    b.innerHTML = '<span class="sym">⏻</span>';
    var bar = document.createElement('div');
    bar.className = 'day-bar';
    bar.appendChild(document.createElement('i'));
    var hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = txt('dayHold');
    var w = document.createElement('p');
    w.className = 'day-wait';
    w.textContent = txt('dayWait') + ' ' + r.wait.join(' ');
    box.appendChild(q); box.appendChild(b); box.appendChild(bar); box.appendChild(hint); box.appendChild(w);
    var t0 = 0, raf = 0, ms = cfg().hold * 1000;
    function stop() { t0 = 0; cancelAnimationFrame(raf); bar.firstChild.style.width = '0'; b.classList.remove('on'); }
    function step() {
      if (!t0) return;
      var p = Math.min(1, (Date.now() - t0) / ms);
      bar.firstChild.style.width = Math.round(p * 100) + '%';
      if (p < 1) { raf = requestAnimationFrame(step); return; }
      t0 = 0;
      setKey('dayend:' + me(), { ch: P.state.chapter || 1, at: Net.now() });
      if (navigator.vibrate) navigator.vibrate(200);
      P.sound('ok');
      if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop();
      redraw();
    }
    function start(e) { if (e && e.preventDefault) e.preventDefault(); if (t0) return; t0 = Date.now(); b.classList.add('on'); P.sound('key'); step(); }
    b.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { b.addEventListener(n, stop); });
    P.dialog({ title: txt('dayBtn'), cls: 'day-win', html: box, buttons: [{ label: 'ЗАКРЫТЬ', cls: 'dim', fn: stop }] });
  };
  function redraw() {
    if (P.renderTasks && document.getElementById('tab-tasks').classList.contains('on')) P.renderTasks();
    if (P.alertSync) P.alertSync();
  }
  var later = 0;
  function soon() { clearTimeout(later); later = setTimeout(sync, 80); }
  Net.on('state', function (key) {
    if (/^(task(open|asg|req|skew|ans)?:|idle:|auto:|dayend:|daydone:)/.test(key)) soon();
    if (/^call:/.test(key)) setTimeout(callAck, 200);
  });
  Net.on('welcome', function () {
    soon();
    if (!P.game || !P.acc()) return;
    // своё записанное без сети — центру (выполнено монотонно: повтор не вредит)
    var L = st('taskLoc'), N = Net.state || {};
    Object.keys(L).forEach(function (k) { if (!N[k] || (L[k].st === 'done' && (!N[k].st || (L[k].rw && !N[k].rw)))) Net.set(k, L[k]); });
  });
  // местное (действие «Задание → открыть» без сети — onState без центра) — в свою копию
  P.on('state', function (k, v) { if (/^task(open|asg)?:/.test(k) && v != null && P.acc() && !(Net.state || {})[k]) { st('taskLoc')[k] = v; P.saveSoon(); soon(); } });
  P.on('chapter', function () { idleSince = 0; soon(); });
  P.on('login', function () { first = true; askSeen = {}; idleSince = 0; soon(); setTimeout(busyWrite, 1500); });
  P.on('route', soon);
})();
