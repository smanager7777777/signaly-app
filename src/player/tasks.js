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
   откроет приложение (не дольше срока запроса); открыл — телефон пишет on: false, ack; назначено — on: false.
   П51 (06, 930; Т83): «конец дня» — одно условие с «все дела сделаны» (SG.dayTasks, P.dayFiles); ответ на задание с выбором —
   wait мин; dayleft:<персонаж> = {ch, t, f} — сколько заданий и файлов держит (пульт). К6-г (06, 537, 620, 927; Т83-23 б):
   особые задания — ideoGive (ideo:<персонаж> = {first, got}), «Благодарность» — thanks, thanksimg (thanksTick, P.thanksOpen).
   П52 (06, 938, 939; Т85): P.dayRest — строка ЗДН «сейчас свободен, на главу ещё есть непришедшее»; повторное назначение — окно
   со своей надписью (taskOrder), назначающему — «отказались все» (taskAgain); награда — у самого задания (rnd — одно случайное
   из отмеченных, SG.taskReward); «Благодарность» — за выбранное задание; dayend с by: 'master' — завершил мастер.
   П53 (06, 944, 946, 947; Т87-8, 12, 13): завершил мастер — задания персонажа закрываются сразу (SG.taskDayKeys), окно
   (dayForced), предложенное общее — отказ; «Задание → снять» — taskdrop:<id> (SG.taskDropKeys); повторное назначение выбрала
   система — taskOrderSys; награда на нескольких (у кого меньше / остальным, случайное без повторов) — раздачу пишет телефон,
   выдающий награду: taskshare:<id>, взял — sharegot:<id>@<персонаж>; напарник — taskmate:<id> (P.taskMate — бейдж отсканирован
   прибором этого задания); rest:<персонаж> = {ch, at} — с какого времени «ОЖИДАЙТЕ» (пульт). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;

  // ключи центра, которые читают задания (П50: + taskans, idle, auto, dayend, daydone, busy)
  var KEYS = /^(task(open|asg|req|skew|ans|drop|mate|share)?:|sharegot:|daylimit:|here:|call:|idle:|auto:|dayend:|daydone:|busy:|ideo:|thanks$)/;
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
    if (sh.text && (k === 'now' || k === 'done')) parts.push(examText(t));   // П59
    if (sh.text && k === 'now' && P.perfInfo) parts.push(P.perfInfo(t));   // П60
    if (k === 'done' && P.letterInfo) parts.push(P.letterInfo(t));   // П72
    var pb = k === 'now' && P.perfBtn ? P.perfBtn(t) : null;
    if (k === 'done') parts.push(ideoText(t).trim());
    P.dialog({ title: t.title || 'ЗАДАНИЕ', cls: 'task-win task-' + (k || 'none'), text: parts.filter(Boolean).join('\n\n'), buttons: pb ? [pb, { label: 'ЗАКРЫТЬ', cls: 'dim' }] : null });
  };

  /* выдать награду (действия задания) — себе, один раз на ключ; co — только действия «всем участникам» (П48, Т78-4 в) */
  function reward(t, key, co) {
    var R = st('taskRw'), k = co ? key + '#co' : key;
    if (R[k] || (co && R[key])) return false;
    R[k] = Date.now();
    var acts = SG.taskReward(t, co);   // П52 (Т85-6 а): из отмеченных «случайно» — одно
    if (acts.length) P.doActions(acts);
    if (!co) shareDeal(t, key);
    return true;
  }
  /* П53 (06, 944, 946 (1)): раздача на нескольких — один раз на задание, этим телефоном; каждый берёт своё из taskshare */
  function shareDeal(t, key) {
    var s = stateMap(), k = 'taskshare:' + t.id;
    if (s[k] || !t.actions.some(function (a) { return SG.isShare(t, a); })) return;
    var o = SG.taskShare(P.game, t, s, key, P.state.vars || {});
    if (!o) return;
    setKey(k, { at: Net.now(), acts: o });
    shareTake(t, stateMap());
  }
  function shareTake(t, s) {
    var v = s['taskshare:' + t.id], who = me(), k = 'sharegot:' + t.id + '@' + who, l = v && v.acts && v.acts[who];
    if (!l || !l.length || s[k]) return false;
    setKey(k, true);
    P.doActions(l.map(function (i) { return t.actions[i]; }).filter(Boolean));
    // напарник: задание не его — окна «выполнено» не будет
    if (SG.taskStatus(P.game, t, who, s, P.state.chapter || 1) !== 'done') show(function () { P.notice(txt('taskReward'), t.title); });
    return true;
  }
  /* П53 (06, 922, 924, 944): прибор, который выдало текущее задание («при получении»), принял код бейджа — это напарник */
  P.taskMate = function (ap, code) {
    var a = ap && P.game && P.acc() && T().length ? SG.badgeAcc(P.game, code) : null;
    if (!a || a.id === me()) return;
    list('now').forEach(function (t) {
      if (t.getActions.some(function (x) { return x && x.type === 'app' && x.app === ap.id; })) setKey('taskmate:' + t.id, { acc: a.id, at: Net.now() });
    });
  };
  /* П59 (06, 928; Т83-22 а): осмотр — «осмотрено N из M»; все — выполнено. Счёт у исполнителя: mine().exam[<задание>] = [персонажи] */
  function examNeed(t) { return P.game.accounts.map(function (a) { return a.id; }).filter(function (id) { return !t.examWho.length || t.examWho.indexOf(id) >= 0; }); }
  P.taskExam = function (ap, code) {
    var a = P.game && P.acc() ? SG.badgeAcc(P.game, code) : null;
    if (!a) return;
    list('now').forEach(function (t) {
      if (t.examApp !== ap.id || examNeed(t).indexOf(a.id) < 0) return;
      var x = st('exam'), l = x[t.id] || (x[t.id] = []);
      if (l.indexOf(a.id) < 0) l.push(a.id);
      P.saveSoon();
      if (examNeed(t).every(function (id) { return l.indexOf(id) >= 0; })) P.taskDone(t.id);
    });
  };
  function examText(t) { return t.examApp ? txt('examCount') + ': ' + (st('exam')[t.id] || []).length + ' из ' + examNeed(t).length : ''; }
  function ideoText(t) { var x = st('ideoTxt')[t.id]; return x ? '\n\n**' + txt('ideoReward') + ':** ' + x : ''; }
  function doneWin(t) {
    var text = t.title + (t.reward ? '\n\n**' + txt('taskReward') + ':** ' + t.reward : '') + ideoText(t);
    show(function () { P.notice(txt('taskDone'), text); });
  }
  /* П51 (К6-г; 06, 537, 620): награда особого задания — за первое у персонажа своя, за следующие — общая; один раз на ключ.
     Что выдано — у центра (ideo:<персонаж>) и на телефоне: сменил телефон или был без сети — второй раз не выдаётся */
  function ideoGive(t, key) {
    if (!t.ideo) return;
    var who = me(), L = st('taskLoc')['ideo:' + who] || {}, C = (Net.state || {})['ideo:' + who] || {};
    var got = Object.assign({}, C.got, L.got), first = C.first || L.first || '';
    if (got[key]) return;
    var row = null, cfg0 = SG.ideoCfg(P.game);
    got[key] = 1;
    if (!first) { first = key; row = SG.ideoFirst(P.game, who); }
    else row = { text: cfg0.restText, actions: cfg0.rest };
    setKey('ideo:' + who, { first: first, got: got });
    if (!row) return;
    if (row.text) st('ideoTxt')[t.id] = row.text;
    P.save();
    if (row.actions.length) P.doActions(row.actions);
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
    ideoGive(t, key);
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
    var seen = st('taskSeen'), dseen = st('taskDoneSeen'), news = [], orders = [], sysOrders = [], offers = [], ch2 = false;
    T().forEach(function (t) {
      var key = SG.taskKey(t.id, t.mode === 'each' ? who : '');
      var v = s[key], k = SG.taskStatus(P.game, t, who, s, ch);
      if (v && v.st === 'done' && !v.rw && SG.taskRewarder(P.game, t, s, key) === who && !st('taskRw')[key] && !(Net.state || {})['claim:autorw:' + key]) {   // В4: за молчавший телефон уже выдано
        reward(t, key);
        setKey(key, Object.assign({}, v, { rw: true }));
        ch2 = true;
      }
      // П48 (Т78-4 в): участник, который не выполнял, — действия «всем участникам»
      if (v && v.st === 'done' && t.mode !== 'each' && SG.taskParts(P.game, t, s).indexOf(who) >= 0 &&
        (v.acc || SG.taskRewarder(P.game, t, s, key)) !== who && t.actions.some(function (a) { return a && a.co; }) && reward(t, key, true)) ch2 = true;
      if (v && v.st === 'done' && shareTake(t, s)) ch2 = true;   // П53
      if (v && v.st === 'done' && t.ideo && SG.ideoWho(P.game, t, s, key).indexOf(who) >= 0) ideoGive(t, key);   // П51 (К6-г)
      // П52 (Т84-9 б): повторное назначение (отказались все) — без выбора, окно со своей надписью
      if (k === 'now' && !seen[t.id]) { seen[t.id] = Date.now(); var ta = s['taskasg:' + t.id] || {}; (!ta.again ? news : ta.by === 'auto' ? sysOrders : orders).push(t); ch2 = true; }   // П53 (06, 947 (4))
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
    forcedWin(s, ch);
    [[news, 'taskNew'], [orders, 'taskOrder'], [sysOrders, 'taskOrderSys']].forEach(function (x) {
      if (x[0].length) show(function () {
        P.notice(txt(x[1]), x[0].length === 1 ? x[0][0].title : x[0].map(function (t) { return '— ' + t.title; }).join('\n'),
          { sound: 'task', buttons: [{ label: 'ЗДН', fn: function () { P.setTab('tasks'); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
      });
    });
    offers.forEach(function (t) { show(function () { if (P.tasksOffer().some(function (x) { return x.id === t.id; })) P.taskOfferOpen(t); }); });
    asks();
    offersCheck();
    closeAll();
    thanksTick();
    redraw();
  }

  /* П53 (06, 947 (2); Т87-13 б): день завершён мастером за персонажа — окно со звуком задания и вибрацией, один раз */
  function forcedWin(s, ch) {
    var v = s['dayend:' + me()];
    if (!SG.dayForced(s, me(), ch) || m().forcedShown === v.at) return;
    m().forcedShown = v.at;
    P.saveSoon();
    show(function () { P.notice(txt('dayForced'), '', { sound: 'task' }); });
  }

  /* ---------- П48 (К6-б): запрос назначающему ---------- */
  function cfg() { return SG.infCfg(P.game); }
  function accName(id) { var a = SG.byId(P.game.accounts || [], id); return a ? (a.num ? a.num + ' · ' : '') + (a.name || '?') : '?'; }
  function reqLeft(t, s) { if (SG.taskAuto(s, P.game.taskBoss)) return 0;   // В1 (06, 351, 604): назначающий в авторежиме — система решает сразу
    var r = s['taskreq:' + t.id]; return r && r.at ? r.at + cfg().wait * 60000 - Net.now() : cfg().wait * 60000; }
  P.taskAsks = function () { return P.game && P.acc() && P.game.taskBoss === me() ? SG.taskRequests(P.game, stateMap(), P.state.chapter || 1) : []; };
  /* окно запроса: отметить picks кандидатов → «НАЗНАЧИТЬ»; «СВЕРНУТЬ» — плашка в ЗДН */
  var askWin = null, askTimer = 0;
  P.taskAskOpen = function (t) {
    var s = stateMap(), ch = P.state.chapter || 1, pick = [];
    var c = SG.taskChoice(P.game, t, s, ch, true, Net.now());
    var box = document.createElement('div');
    box.className = 'task-ask';
    if ((s['taskasg:' + t.id] || {}).again) {   // П52 (Т84-10 б): без имён
      var ag = document.createElement('p');
      ag.className = 'ask-again';
      ag.textContent = txt('taskAgain');
      box.appendChild(ag);
    }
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
        count();
      });
      box.appendChild(b);
    });
    var cnt = document.createElement('p');
    function count() { cnt.textContent = 'ОТМЕЧЕНО: ' + pick.length + '/' + Math.min(t.picks, c.length); }   // В2 (06, 877): счётчик «0/3»
    cnt.className = 'hint ask-count';
    if (t.picks > 1) { count(); box.appendChild(cnt); }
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
        // П51 (06, 930): пока окно открыто, кандидат завершил день — окно заново, без него
        if (pick.some(function (id) { return SG.dayEnded(stateMap(), id, ch); })) { P.sound('err'); askWin = null; P.taskAskOpen(t); return; }
        if (pick.length !== Math.min(t.picks, c.length)) { P.sound('err'); return; }
        // П66 (689): исполнитель отдыхает — предупредить; дал — задание придёт после
        if (P.resting && pick.some(function (id) { return P.resting(id); }) && !box.getAttribute('data-rest')) { box.setAttribute('data-rest', '1'); P.sound('err'); var rw = document.createElement('p'); rw.className = 'warn'; rw.textContent = txt('restBusy'); box.appendChild(rw); return; }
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
    if ((stateMap()['taskasg:' + t.id] || {}).again) v.again = true;   // П51 (Т83-8 в): отказались все — теперь без выбора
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
    Object.keys(N).forEach(function (k) { if (k.indexOf(pre) === 0 && N[k] && N[k].on && !(N[k].from > Net.now())) Net.set(k, { on: false, at: N[k].at, end: Net.now(), why: 'ack' }); });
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
        // В1 (06, 351): кто в авторежиме, тому не звонить; отдыхает в Рекреации (929) — молчит служба Android (SgCalls), пока не отдохнул
        if (!SG.taskAuto(s, P.game.taskBoss)) Net.set(callKey(t), { on: true, at: at, until: at + cfg().wait * 60000, title: txt('taskAsk'), text: t.title || '' });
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
      if (!t.low || !SG.taskIn(t, ch) || s['taskskew:' + t.id] || !SG.taskIsOpen(P.game, t, s, '')) return;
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
    if (!req.length || P.game.taskBoss !== me() || (P.autoMe && P.autoMe())) return;
    var s0 = stateMap();
    function ak(t) { return t.id + ((s0['taskasg:' + t.id] || {}).again ? '@again' : ''); }   // П51: повторный запрос — снова окно
    req.filter(function (t) { return !askSeen[ak(t)]; }).forEach(function (t) {
      askSeen[ak(t)] = 1;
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
  /* П54 (06, 351): вернуть игрока — только с начала главы back: auto:<персонаж> = {on, back} */
  function autoBack(s, ch) {
    Object.keys(s).forEach(function (k) { var v = s[k]; if (/^auto:/.test(k) && v && v.back && ch >= v.back) Net.set(k, false); });
  }
  function closeAll() {
    if (!P.game || !P.acc() || !online() || !T().length) return;
    var s = stateMap(), ch = P.state.chapter || 1;
    putKeys(SG.taskDropKeys(P.game, s));   // П53: снятое событием — раньше остальных
    putKeys(SG.taskStubKeys(P.game, s));
    putKeys(SG.taskEndKeys(P.game, s, ch));
    putKeys(SG.taskLimitKeys(P.game, s, ch));   // П54 (938): предел главы
    autoBack(s, ch);
    putKeys(SG.taskAutoKeys(P.game, s, ch));
    putKeys(SG.taskDayKeys(P.game, s, ch));   // П53 (06, 947 (1)): завершил мастер
    putKeys(SG.taskNoneKeys(P.game, s, ch));   // П51 (Т83-8 б)
    if (!s['daydone:' + ch] && !SG.dayWaiting(P.game, s, ch).length) Net.set('daydone:' + ch, true);
    autoFx(s, ch);
  }
  /* В4 (604 — «другие не ждут»): задание закрыл авторежим — его последствия (событие, отсек, файл — SG.taskEffects) и награду, если
     телефон вышедшего молчит, выполняет за него один телефон в сети: кто первым взял у центра autofx: / autorw:<ключ> */
  var fxAt = {};
  function actFor(acc, acts) {
    var x = SG.expandActions(P.game, acts, { self: acc, now: Net.now(), vars: P.state.vars || {}, chapter: P.state.chapter, rooms: P.flatState().rooms });
    x.local.forEach(function (l) { if (l.kind !== 'game') Net.msg(['acc:' + acc], l.kind, l.body); });
    x.net.forEach(function (o) { o = Object.assign({}, o); delete o.local; delete o.delay; if (o.t === 'msg' && !o.id) Net.msg(o.to, o.kind, o.body); else Net.send(o); });
  }
  function fxOnce(key, fn) {
    var t = Date.now();
    if ((Net.state || {})['claim:' + key] || t - (fxAt[key] || 0) < 15000) return;
    fxAt[key] = t;
    Net.claim({ key: key, limit: 1 }).then(function (r) { if (r && r.ok) fn(); });
  }
  var fxT = 0;
  function autoFx(s, ch) {
    var N = Net.state || {}, wait = false;
    T().forEach(function (t) {
      if (!SG.taskIn(t, ch)) return;
      SG.taskKeysOf(P.game, t, s, true).forEach(function (o) {
        var v = s[o.key];
        if (!v || v.st !== 'done' || (v.by !== 'auto' && !N['claim:autofx:' + o.key])) return;   // событие задания могло переписать by на rule
        var who = v.acc || SG.taskRewarder(P.game, t, s, o.key), fx = SG.taskAuto(s, who) ? SG.taskEffects(P.game, t, who) : [];
        if (!SG.taskAuto(s, who)) return;
        if (fx.length && !N['claim:autofx:' + o.key]) { wait = true; fxOnce('autofx:' + o.key, function () { actFor(who, fx); }); }
        if (v.rw || who === me() || N['claim:autorw:' + o.key] || !SG.taskReward(t).length) return;
        wait = true;
        if (SG.taskOnline(s, who, Net.now()) && Net.now() - (v.at || 0) < 60000) return;
        fxOnce('autorw:' + o.key, function () { setKey(o.key, Object.assign({}, v, { rw: true })); actFor(who, SG.taskReward(t)); shareDeal(t, o.key); });
      });
    });
    clearTimeout(fxT);
    if (wait) fxT = setTimeout(function () { if (P.game && P.acc() && online()) autoFx(stateMap(), P.state.chapter || 1); }, 16000);
  }
  /* «Все дела сделаны» и «конец дня» — одно условие (06, 930; Т83-4 а): закрыты все задания главы персонажа и прочитаны все его
     сюжетные файлы, в том числе ещё не пришедшие. Держится idle мин (634) — окно и строка в ЗДН; в главе не было ничего своего — строка сразу, окно — через idle мин */
  var idleSince = 0;
  P.dayLeft = function () {
    var o = { t: [], f: [] };
    if (!P.game || !P.acc()) return o;
    o.t = SG.dayTasks(P.game, stateMap(), P.state.chapter || 1, me()).map(function (t) { return t.id; });
    o.f = (P.dayFiles ? P.dayFiles() : []).map(function (b) { return b.id; });
    return o;
  };
  /* П52 (06, 938 (2)): сейчас делать нечего (нет текущих, выбора и пришедших непрочитанных файлов), но на главу ещё что-то придёт */
  P.dayRest = function () {
    if (!P.game || !P.acc() || !T().length || SG.dayEnded(stateMap(), me(), P.state.chapter || 1) || stateMap()['daydone:' + (P.state.chapter || 1)]) return false;
    var l = P.dayLeft();
    if (!l.t.length && !l.f.length) return false;
    if (list('now').length || list('offer').length || (P.storyPending && P.storyPending())) return false;
    if (!l.f.length) return true;
    var vis = SG.visibleBlocks(P.game, P.flatState ? P.flatState() : P.state).map(function (b) { return b.id; });
    return !l.f.some(function (id) { return vis.indexOf(id) >= 0; });
  };
  function busyNow() { var l = P.dayLeft(); return l.t.length || l.f.length || (P.storyPending && P.storyPending()); }
  function idleMine() { var s = stateMap(), v = s['idle:' + me()]; return v && v.ch === (P.state.chapter || 1) ? v : null; }
  function idleTick() {
    if (!P.game || !P.acc() || !T().length) return;
    leftWrite();
    restWrite();
    if (stateMap()['daydone:' + (P.state.chapter || 1)]) { idleSince = 0; return; }   // П54: день уже завершён
    if (busyNow()) { idleSince = 0; return; }
    if (!idleSince) idleSince = Date.now();
    var ch = P.state.chapter || 1, long = Date.now() - idleSince >= cfg().idle * 60000, v = idleMine();
    // в главе не было ничего своего — строка «конец дня» сразу (Т83-У7), окно — всё равно через idle мин, не при входе
    if (!v && (long || !SG.dayHas(P.game, stateMap(), ch, me()))) { v = { ch: ch, at: Net.now() }; setKey('idle:' + me(), v); redraw(); }
    if (!v || !long || m().idleShown === v.at || SG.dayEnded(stateMap(), me(), ch)) return;
    m().idleShown = v.at;
    P.saveSoon();
    show(function () {
      P.notice(txt('idleTitle'), txt('idleText'), { buttons: [{ label: txt('dayBtn'), fn: function () { P.dayOpen(); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
    });
  }
  setInterval(idleTick, 2000);
  /* сколько держит «конец дня» — пульту (мастер видит, кто на чём застрял) */
  function leftWrite() {
    if (!Net.url || !Net.up) return;
    var l = P.dayLeft(), k = 'dayleft:' + me(), v = { ch: P.state.chapter || 1, t: l.t.length, f: l.f.length };
    if (JSON.stringify((Net.state || {})[k]) !== JSON.stringify(v)) Net.set(k, v);
  }
  /* П53 (06, 947 (3)): с какого времени персонаж ждёт («ОЖИДАЙТЕ») — пульту; снова занят — ключа нет */
  function restWrite() {
    if (!Net.url || !Net.up) return;
    var k = 'rest:' + me(), v = (Net.state || {})[k], ch = P.state.chapter || 1, on = P.dayRest();
    if (on && !(v && v.ch === ch)) Net.set(k, { ch: ch, at: Net.now() });
    if (!on && v) Net.set(k, null);
  }
  P.taskIdleOn = function () { return !!(P.game && P.acc() && idleMine() && !busyNow() && !SG.dayEnded(stateMap(), me(), P.state.chapter || 1)); };
  /* задание с выбором (Т72-37 а): принять — taskans; отказаться — задание другому (система, без отказавшихся), без последствий (634) */
  /* П51 (Т83-7 в): на ответ — wait мин (полоса); вышло — отказ, задание другому; Т83-8 — SG.taskRefuse */
  /* В3 (689): предложено отдыхающему — срок идёт с конца отдыха */
  function offerLeft(t, s, acc) { var w = cfg().wait * 60000; return Math.min(w, Math.max(+(s['taskasg:' + t.id] || {}).at || 0, P.restEndAt ? P.restEndAt(acc || me()) : 0) + w - Net.now()); }
  P.offerLeft = function (t, acc) { return offerLeft(t, stateMap(), acc); };   // проверки
  P.taskCfgWait = function () { return cfg().wait * 60000; };
  function offered(t) { return P.tasksOffer().some(function (x) { return x.id === t.id; }); }
  var offerTimer = 0;
  P.taskOfferOpen = function (t) {
    var sh = SG.taskShown(t, 'now'), box = document.createElement('div');
    var parts = ['**' + (t.title || '') + '**', sh.text ? t.text || '' : '', t.reward ? '**' + txt('taskReward') + ':** ' + (sh.reward ? t.reward : GREY) : ''];
    box.className = 'task-ask rich';
    var p = document.createElement('div');
    p.innerHTML = SG.markup(P.fillVars ? P.fillVars(parts.filter(Boolean).join('\n\n')) : parts.filter(Boolean).join('\n\n'));
    var bar = document.createElement('div');
    bar.className = 'ask-bar';
    bar.appendChild(document.createElement('i'));
    box.appendChild(p); box.appendChild(bar);
    function tick() {
      if (!box.isConnected) { clearInterval(offerTimer); return; }
      bar.firstChild.style.width = Math.max(0, Math.min(100, offerLeft(t, stateMap()) / (cfg().wait * 600))) + '%';
      if (!offered(t)) { clearInterval(offerTimer); if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); }
    }
    P.sound('task');
    P.dialog({ title: txt('offerTitle'), cls: 'task-offer-win', html: box, buttons: [
      { label: txt('offerYes'), fn: function () { offerAnswer(t, true); } },
      { label: txt('offerNo'), cls: 'dim', fn: function () { offerAnswer(t, false); } },
      { label: txt('taskAskLater'), cls: 'dim' }] });   // закрыть без ответа — плашка «ждут ответа» в ЗДН
    clearInterval(offerTimer);
    offerTimer = setInterval(tick, 1000);
    tick();
  };
  function refuse(t, who) {
    var s = stateMap(), ch = P.state.chapter || 1, nv = SG.taskRefuse(P.game, t, s, ch, who, Net.now());
    // все отказались: запрос назначающему заново — со своим сроком и вызовом (923); срок — раньше самого запроса, иначе
    // другой телефон увидит прежний, уже вышедший, и система назначит сразу. Все завершили день — снимет closeAll
    if (nv.again && online() && SG.taskAvail(P.game, t, s, ch).length) {
      Net.set('taskreq:' + t.id, { at: nv.at });
      if (P.game.taskBoss) Net.set(callKey(t), { on: true, at: nv.at, until: nv.at + cfg().wait * 60000, title: txt('taskAsk'), text: t.title || '' });
    }
    setKey('taskasg:' + t.id, nv);
  }
  /* вышло время ответа — отказ: сначала телефон самого персонажа, через 3 с — любой в сети (его телефон мог выключиться) */
  function offersCheck() {
    if (!P.game || !P.acc() || !online()) return;
    var s = stateMap(), ch = P.state.chapter || 1;
    T().forEach(function (t) {
      if (!SG.taskIn(t, ch) || t.mode !== 'one' || !s['taskasg:' + t.id] || SG.isTaskClosed(s[SG.taskKey(t.id)])) return;
      SG.taskAssignees(P.game, t, s).some(function (id) {
        var late = cfg().wait > 0 ? -offerLeft(t, s, id) : -1;   // 0 — ответа ждать сколько угодно
        if (!SG.taskOffered(P.game, t, s, id)) return false;
        // П53: день завершён мастером — ответа не ждать, сразу другому
        if (!SG.dayForced(s, id, ch) && (late < 0 || (id !== me() && late < 3000))) return false;
        refuse(t, id);
        return true;   // остальных — следующим проходом, по новому состоянию
      });
    });
  }
  setInterval(offersCheck, 2000);
  function offerAnswer(t, yes) {
    if (!offered(t)) return;
    if (yes) {
      st('taskSeen')[t.id] = Date.now();   // в «Текущие» без второго окна «новое задание»
      setKey('taskans:' + t.id + '@' + me(), { ok: true, at: Net.now() });
    } else refuse(t, me());
    P.sound('ok');
    redraw();
  }
  /* «Конец дня» (748, 861; Т72-39 а, Т72-40): строка в ЗДН — вместе с «все дела сделаны» (условие одно — 06, 930); экран с кнопкой —
     держать hold с. Кого ждём — номера (Т83-14 б; нет номера — «?», об этом предупреждает «Проверка») */
  function accNum(id) { var a = SG.byId(P.game.accounts || [], id); return (a && a.num) || '?'; }
  P.dayRow = function () {
    if (!P.game || !P.acc() || !T().length) return null;
    var s = stateMap(), ch = P.state.chapter || 1, v = s['dayend:' + me()], pressed = !!(v && v.ch === ch);
    var done = !!s['daydone:' + ch], wait = SG.dayWaiting(P.game, s, ch);
    if (!done && !pressed && !(idleMine() && !busyNow())) return null;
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
      if (busyNow()) { P.sound('err'); P.closeTop(); redraw(); return; }   // пока держал, что-то пришло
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
  /* ---------- П51 (К6-г; 06, 417, 927; Т72-41, Т83-23 б): «Благодарность» ----------
     Первый, кто сам выполнил особое задание главы N (SG.thanksWinner), — его телефон пишет thanks = {acc, name, num, task, at} и
     показывает текст; пролистал до 3/4 (весь текст на экране — через 3 с) — снимок фронтальной камерой; закрыл — thanksimg
     (data:image/jpeg…) и thanks.closed = время: терминал показывает строку, пока её не откроют (открыли — терминал пишет
     thanks.shown и стирает thanksimg: снимок ни в какие архивы не попадает). Не закрыл (телефон выключился) — окно придёт снова. */
  var thT = 0;
  function thanksTick() {
    if (!P.game || !P.acc() || !online() || !SG.ideoCfg(P.game).thanks.on) return;
    var N = Net.state || {}, v = N.thanks;
    if (!v) {
      var w = SG.thanksWinner(P.game, stateMap());
      if (!w || w.acc !== me() || thT) return;
      // двое выполнили почти вместе — даём состоянию дойти: победитель у всех один (раньше по времени центра)
      thT = setTimeout(function () {
        thT = 0;
        var x = P.game && P.acc() && online() && !(Net.state || {}).thanks && SG.thanksWinner(P.game, stateMap()), a = x && SG.byId(P.game.accounts, x.acc);
        if (x && x.acc === me()) Net.set('thanks', { acc: x.acc, name: (a && a.name) || '', num: (a && a.num) || '', task: x.title, ch: P.state.chapter || 1, at: Net.now() });
      }, 1500);
      return;
    }
    if (v.acc === me() && v.closed && m().thanksImg) { delete m().thanksImg; P.saveSoon(); }   // дошло до центра — на телефоне снимок не хранится
    if (v.acc !== me() || v.closed) return;
    if (m().thanksRead === v.at) { thanksSend(v); return; }   // прочитал без сети — отдать
    if (document.querySelector('#dlg.on.thanks-win')) return;
    show(function () { if (m().thanksRead !== v.at && !document.querySelector('#dlg.on.thanks-win')) P.thanksOpen(); });
  }
  setInterval(function () { var v = (Net.state || {}).thanks; if (v && v.acc === me() && !v.closed && !P.stack.length) thanksTick(); }, 3000);
  P.thanksSync = thanksTick;   // проверки
  // Сверка-1: пока центр не ответил, повторный вызов (таймер, состояние) уходил без снимка и стирал отметку shot — терминал его не показывал
  var thSent = 0, thSentAt = 0;
  function thanksSend(v) {
    if (thSent === v.at && Date.now() - thSentAt < 8000) return;
    thSent = v.at; thSentAt = Date.now();
    var img = m().thanksImg || '';
    if (img) Net.set('thanksimg', img);
    Net.set('thanks', Object.assign({}, v, { shot: !!img, closed: Net.now() }));
  }
  /* снимок фронтальной камерой: data:image/jpeg (до 640 пикс.), нет камеры или права — '' */
  P.frontShot = function () {
    if (window.SG_NO_CAM || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve('');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }).then(function (stream) {
      var v = document.createElement('video');
      v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
      function off() { stream.getTracks().forEach(function (t) { t.stop(); }); }
      return new Promise(function (ok) {
        var end = setTimeout(function () { ok(''); }, 5000);
        v.addEventListener('playing', function () {
          setTimeout(function () {   // камере — полсекунды на свет
            clearTimeout(end);
            var w = v.videoWidth, h = v.videoHeight, k = Math.min(1, 640 / Math.max(w, h, 1)), c = document.createElement('canvas');
            if (!w || !h) { ok(''); return; }
            c.width = Math.round(w * k); c.height = Math.round(h * k);
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            ok(c.toDataURL('image/jpeg', 0.72));
          }, 600);
        });
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () { clearTimeout(end); ok(''); });
      }).then(function (d) { off(); return d; });
    }).catch(function () { return ''; });
  };
  P.thanksOpen = function () {
    var th = SG.ideoCfg(P.game).thanks, box = document.createElement('div'), tx = document.createElement('div'), asked = false;
    box.className = 'thanks';
    tx.className = 'thanks-text rich';
    tx.innerHTML = SG.markup(P.fillVars ? P.fillVars(th.text) : th.text);
    box.appendChild(tx);
    function btnEl() { return document.querySelector('#dlg.thanks-win .dlg-btns .btn'); }
    function ready() { var b = btnEl(); if (b) b.disabled = false; }
    function reach() {
      if (asked || !tx.isConnected) return;
      asked = true;
      P.frontShot().then(function (d) { if (d) { m().thanksImg = d; P.saveSoon(); } ready(); });
    }
    function look() { if ((tx.scrollTop + tx.clientHeight) / Math.max(1, tx.scrollHeight) >= 0.75) reach(); }
    tx.addEventListener('scroll', look);
    P.sound('note');
    P.dialog({ title: th.title || txt('thanksTitle'), cls: 'thanks-win', html: box, buttons: [{ label: txt('thanksBtn'), fn: function () {
      m().thanksRead = ((Net.state || {}).thanks || {}).at || 1;
      P.save();
      thanksTick();
    } }] });
    var b0 = btnEl();
    if (b0) b0.disabled = true;   // закрыть можно, когда дочитал до 3/4 и снимок сделан (или камеры нет)
    if (tx.scrollHeight <= tx.clientHeight + 2) setTimeout(reach, 3000);
  };
  function redraw() {
    if (P.renderTasks && document.getElementById('tab-tasks').classList.contains('on')) P.renderTasks();
    if (P.alertSync) P.alertSync();
  }
  var later = 0;
  function soon() { clearTimeout(later); later = setTimeout(sync, 80); }
  Net.on('state', function (key) {
    if (/^(task(open|asg|req|skew|ans|drop|mate|share)?:|sharegot:|daylimit:|idle:|auto:|dayend:|daydone:|ideo:|thanks$)/.test(key)) soon();
    if (/^call:/.test(key)) setTimeout(callAck, 200);
  });
  Net.on('welcome', function () {
    soon();
    if (!P.game || !P.acc()) return;
    // своё записанное без сети — центру (выполнено монотонно: повтор не вредит)
    var L = st('taskLoc'), N = Net.state || {};
    Object.keys(L).forEach(function (k) { if (!N[k] || (L[k].st === 'done' && (!N[k].st || (L[k].rw && !N[k].rw)))) Net.set(k, L[k]); });
    var ik = 'ideo:' + me(), li = L[ik], ci = N[ik];   // П51: награды особых заданий, выданные без сети
    if (li && ci && Object.keys(li.got || {}).some(function (k) { return !(ci.got || {})[k]; })) Net.set(ik, { first: ci.first || li.first, got: Object.assign({}, ci.got, li.got) });
  });
  // местное (действие «Задание → открыть» без сети — onState без центра) — в свою копию
  P.on('state', function (k, v) { if (/^task(open|asg|drop)?:/.test(k) && v != null && P.acc() && !(Net.state || {})[k]) { st('taskLoc')[k] = v; P.saveSoon(); soon(); } });
  P.on('chapter', function () { idleSince = 0; soon(); });
  P.on('login', function () { first = true; askSeen = {}; idleSince = 0; soon(); setTimeout(busyWrite, 1500); });
  P.on('route', soon);
})();
