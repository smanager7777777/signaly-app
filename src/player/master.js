/* СИГНАЛЫ — пульт мастера (открывается из режима мастера; на мастерском телефоне — с экрана входа).
   Сеть: центр на этом телефоне, QR «СЕТЬ», список телефонов. Игра: глава всем, авария, уведомления,
   сбои, отсчёт, голосования, автоматика, переменные терминала. Переписка. Сброс центра. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  var plugin = Net.plugin;
  var TAB_KEY = 'sg-ctab' + (window.SG_SLOT ? '-' + window.SG_SLOT : '');
  var tab = window.SG_DESK ? 'chapter' : 'net', GAME_TABS = ['chapter', 'tasks', 'effects', 'voices', 'vars'];   // П52: бывшая «ИГРА»
  /* П53 (Т86-13 б): открывается та вкладка, что была последней (помнит этот телефон); в первый раз — СЕТЬ */
  try { var tb0 = localStorage.getItem(TAB_KEY); if (tb0 && GAME_TABS.concat(['net', 'phones', 'log', 'over']).indexOf(tb0) >= 0) tab = tb0; } catch (e) { /* память недоступна */ }
  function setTab(t) {
    tab = t;
    delete dots[t];
    try { localStorage.setItem(TAB_KEY, t); } catch (e) { /* до перезапуска */ }
  }
  /* П53 (Т86-15 б; Т87-У19): точка на вкладке — что-то ждёт: ЗАДАНИЯ — задание ждёт назначения, ПЕРЕПИСКА — сообщение мастеру;
     открыли вкладку — пропала, снова — только от нового */
  var dots = {}, dotSeen = {};
  function seeing(t) { return tab === t && $('console').classList.contains('on'); }
  function dotOn(t) { if (seeing(t) || dots[t]) return; dots[t] = 1; dotDraw(); }
  function dotDraw() { Array.prototype.forEach.call(document.querySelectorAll('#console-tabs button'), function (b) { b.classList.toggle('dot', !!dots[b.getAttribute('data-ctab')]); }); }
  function dotTasks() {
    var g = P.game, s = Net.state || {}, ch = (s.chapter && s.chapter.n) || (P.state && P.state.chapter) || 1, now = {};
    if (!g || !P.state || !P.state.masterDev || !(g.tasks || []).length) return;
    g.tasks.map(SG.taskNorm).forEach(function (t) {
      if (t.mode !== 'one' || !SG.taskIn(t, ch) || SG.isTaskClosed(s[SG.taskKey(t.id)]) || !SG.taskIsOpen(g, t, s, '') || SG.taskAssignees(g, t, s).length) return;
      var k = t.id + ((s['taskasg:' + t.id] || {}).again ? '@again' : '');
      now[k] = 1;
      if (!dotSeen[k]) dotOn('tasks');
    });
    dotSeen = now;
  }
  var dotT = 0;
  Net.on('state', function (k) { if (/^(task|chapter$)/.test(k)) { clearTimeout(dotT); dotT = setTimeout(dotTasks, 150); } });
  Net.on('welcome', function () { clearTimeout(dotT); dotT = setTimeout(dotTasks, 150); });
  /* ---------- ЦУ-1: два пульта сразу (телефон и ноутбук) ----------
     Нажатие на пульте помечается (Net.act): подпись — карточка, строка, что выбрано и кнопка; центр рассылает её всем пультам
     («НОУТБУК: …») и не выполняет одно и то же дважды. Окно подтверждения, открытое нажатием, несёт ту же подпись. */
  var DESK = !!window.SG_DESK;
  function asAct(label, fn) {
    if (!P.state || !P.state.masterDev) return fn();
    var was = Net.act;
    Net.act = { id: SG.uid('a') + Date.now().toString(36), n: String(label || '').replace(/\s+/g, ' ').slice(0, 160), at: Net.now() };
    try { return fn(); } finally { Net.act = was; }
  }
  P.asAct = asAct;
  function actLabel(el, label) {
    var c = el.closest && el.closest('.ccard'), out = [];
    if (c) {
      out.push(String(c.firstChild.textContent || '').replace(/( — | · | \().*$/, ''));
      var row = el.closest('.ctask,.cdep,tr,.shared-var,.spy-row,.spy-kr,.cl');
      if (row) out.push((row.querySelector('b,td,p,span,div') || row).textContent.slice(0, 60));
      else {
        Array.prototype.forEach.call(c.querySelectorAll('select'), function (x) { if (!x.closest('tr,.ctask') && x.selectedIndex >= 0 && !/^— /.test(x.options[x.selectedIndex].textContent)) out.push(x.options[x.selectedIndex].textContent.slice(0, 50)); });
        var who = c.querySelector('.cwho,.mg-who');
        if (who) out.push(Array.prototype.filter.call(who.querySelectorAll('input'), function (x) { return x.checked; }).map(function (x) { return x.parentNode.textContent; }).join(', ') || 'всем');
      }
    }
    out.push(label);
    return out.filter(Boolean).join(' · ');
  }
  var dialog0 = P.dialog;
  P.dialog = function (o) {
    var a = Net.act;
    if (a && o && o.buttons) o = Object.assign({}, o, { buttons: o.buttons.map(function (b) {
      return b && b.fn ? Object.assign({}, b, { fn: function () { return asAct(a.n + (a.n.slice(-b.label.length) === b.label ? '' : ' · ' + b.label), b.fn); } }) : b;
    }) });
    return dialog0(o);
  };
  /* с какого пульта: «ТЕЛЕФОН МАСТЕРА», «НОУТБУК», телефон ассистента — по имени персонажа, если вошёл */
  P.actBy = function (by) {
    if (!by) return 'ДРУГОЙ ПУЛЬТ';
    if (P.state && by.dev === P.state.dev) return DESK ? 'ЭТОТ НОУТБУК' : 'ЭТОТ ТЕЛЕФОН';
    if (/^Ноутбук/.test(by.name || '')) return 'НОУТБУК';
    return (DESK ? '' : 'ДРУГОЙ ') + 'ТЕЛЕФОН МАСТЕРА' + (by.acc ? ' (' + accName(by.acc) + ')' : '');
  };
  Net.on('acted', function (o) {
    if (o.dup) { P.sound('err'); toast('УЖЕ СДЕЛАНО — ' + P.actBy(o.by) + ': ' + (o.was || o.n || ''), true); return; }
    if (o.late) { P.sound('err'); toast('НЕ ВЫПОЛНЕНО: связь пропадала. Повторите, если ещё нужно — ' + (o.n || ''), true); return; }
    if (P.state && o.by && o.by.dev === P.state.dev) return;
    actLine(o);
    if ($('console').classList.contains('on')) toast(P.actBy(o.by) + ': ' + (o.n || ''));
  });
  Net.on('lost', function () { P.sound('err'); toast('НЕТ СВЯЗИ — НЕ ВЫПОЛНЕНО', true); });
  var actSeen = {};
  function actLine(a) {   // чужое и своё — строкой в «ПЕРЕПИСКЕ»
    if (!a || actSeen[a.id]) return;
    actSeen[a.id] = 1;
    log.push({ kind: 'act', at: a.at, from: { role: 'master' }, body: a });
    if (log.length > 500) log.shift();
    if (tab === 'log' && $('console').classList.contains('on') && !typing()) render();
  }
  Net.on('welcome', function (w) { (w.acts || []).forEach(actLine); });
  Net.on('acted', function (o) { if (!o.dup && !o.late) actLine(o); });

  var log = [];          // вся переписка, которую видит мастерский телефон
  var center = null;     // состояние центра на этом телефоне (APK)

  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'on') Object.keys(v).forEach(function (e) { el.addEventListener(e, v[e]); });
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    function add(x) {
      if (x == null || x === false) return;
      if (Array.isArray(x)) x.forEach(add);
      else el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x);
    }
    for (var i = 2; i < arguments.length; i++) add(arguments[i]);
    return el;
  }
  function sel(list, cur) {
    return h('select', {}, list.map(function (o) { return h('option', { value: o[0], text: o[1], selected: String(o[0]) === String(cur) }); }));
  }
  function varsNow() {
    var o = {};
    Object.keys(Net.state || {}).forEach(function (k) { if (/^var:/.test(k)) o[k.slice(4)] = Net.state[k]; else if (/^win:/.test(k)) o[k] = Net.state[k]; });
    return o;
  }
  /* ---------- П20: личные переменные на пульте ---------- */
  var pvSel = {}, pvForm = { v: '', val: '' }, pvLog = [];
  try { pvLog = JSON.parse(localStorage.getItem('sg-pvlog' + (window.SG_SLOT ? '-' + window.SG_SLOT : '')) || '[]') || []; } catch (e) { pvLog = []; }
  function winsOf(g, name) {
    var out = [];
    ((g.header || {}).items || []).forEach(function (it) { if (it.var === name && it.win && out.indexOf(it.win) < 0) out.push(it.win); });
    (g.rules || []).forEach(function (r) { if (r.on === 'var' && r.var === name && r.win && out.indexOf(r.win) < 0) out.push(r.win); });
    (g.codes || []).forEach(function (c) { (c.when || []).forEach(function (w) { if (w.var === name && w.win && out.indexOf(w.win) < 0) out.push(w.win); }); });
    (g.termWins || []).forEach(function (w) { if (w.var === name && out.indexOf(w.min) < 0) out.push(w.min); });   // П23: окна терминала
    return out.sort(function (a, b) { return a - b; });
  }
  Net.on('state', function (key, value) {
    var g = P.game;
    if (!g || !/^var:[^@]+@/.test(key)) return;
    var m = key.slice(4).split('@'), a = SG.byId(g.accounts, m[1]), sv = SG.sharedVar(g, m[0]);
    if (!a || !sv || !sv.personal) return;
    var last = pvLog[0];
    if (last && last.k === key && last.v === value) return;
    pvLog.unshift({ k: key, t: Date.now(), who: a.name || a.id, n: sv.label || sv.name, v: value });
    if (pvLog.length > 50) pvLog.length = 50;
    try { localStorage.setItem('sg-pvlog' + (window.SG_SLOT ? '-' + window.SG_SLOT : ''), JSON.stringify(pvLog)); } catch (e) {}
  });
  function personalCard(g, pvs) {
    var vals = varsNow();
    if (!pvForm.v || !SG.sharedVar(g, pvForm.v)) pvForm.v = pvs[0].name;
    var head = h('tr', {}, h('th', { text: '' }), h('th', { text: 'Персонаж' }), pvs.map(function (v) {
      var w = winsOf(g, v.name);
      return h('th', { text: (v.label || v.name) + (w.length ? ' (за ' + w.join('/') + ' мин)' : '') });
    }));
    var rows = g.accounts.map(function (a) {
      var cb = h('input', { type: 'checkbox', 'data-acc': a.id });
      cb.checked = !!pvSel[a.id];
      cb.addEventListener('change', function () { pvSel[a.id] = cb.checked; });
      return h('tr', {}, h('td', {}, cb), h('td', { text: a.name || a.id }), pvs.map(function (v) {
        var x = SG.varValue(g, vals, v.name, a.id), mx = SG.maxOf(v, a.id, 0);
        var w = winsOf(g, v.name).map(function (n) { return fmtVar(SG.winValue(g, vals, v.name, a.id, n)); });
        return h('td', { class: 'pv-cell', 'data-var': v.name, 'data-acc': a.id, text: fmtVar(x) + (mx ? '/' + mx : '') + (w.length ? ' · ' + w.join('/') : '') });
      }));
    });
    var vs = sel(pvs.map(function (v) { return [v.name, v.label || v.name]; }), pvForm.v);
    vs.addEventListener('change', function () { pvForm.v = vs.value; });
    var inp = h('input', { type: 'text', class: 'cin pv-val', value: pvForm.val, placeholder: 'значение' });
    inp.addEventListener('input', function () { pvForm.val = inp.value; });
    function chosen() {
      var ids = g.accounts.filter(function (a) { return pvSel[a.id]; }).map(function (a) { return a.id; });
      if (!ids.length) { P.dialog({ title: 'НИКТО НЕ ВЫБРАН', warn: true, text: 'Отметьте персонажей галочками.' }); return null; }
      return ids;
    }
    function act(o) { if (!need()) return; var ids = chosen(); if (!ids) return; P.doActions([Object.assign({ type: 'term', name: pvForm.v, accs: ids }, o)]); done(); }
    var log = pvLog.slice(0, 50).map(function (e) {
      var d = new Date(e.t);
      return h('div', { class: 'pv-log', text: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + ' · ' + e.who + ' · ' + e.n + ' = ' + fmtVar(e.v) });
    });
    return card('ЛИЧНЫЕ ПЕРЕМЕННЫЕ',
      h('div', { class: 'pv-wrap' }, h('table', { class: 'pv-table' }, head, rows)),
      h('div', { class: 'row2' }, btn('Выбрать всех', function () { g.accounts.forEach(function (a) { pvSel[a.id] = true; }); render(); }, 'dim'),
        btn('Снять выбор', function () { pvSel = {}; render(); }, 'dim')),
      h('label', { class: 'field' }, 'Переменная', vs),
      h('div', { class: 'row2' }, btn('−1 выбранным', function () { act({ op: 'add', value: -1 }); }, 'dim'), btn('+1 выбранным', function () { act({ op: 'add', value: 1 }); }, 'dim')),
      h('div', { class: 'row2' }, inp, btn('Записать выбранным', function () { act({ value: SG.termValue(pvForm.val) }); }, 'dim')),
      h('p', { class: 'hint', text: 'У каждого персонажа своё значение (видят центр, пульт и терминал). Через «·» — сумма прибавлений за окно «за N мин». В текстах: {{имя}} — своё, {{имя@Имя персонажа}} или {{имя@#номер}} — чужое.' }),
      h('div', { class: 'ct2', text: 'ИЗМЕНЕНИЯ (последние ' + log.length + ')' }), log.length ? log : h('p', { class: 'hint', text: 'Пока нет.' }));
  }
  /* П47 (К6-а; 06, 352, 600): задания текущей главы на пульте. Назначить — ключ taskasg:<id> (кандидатов больше одного);
     «Выполнено» — ключ task:<id> (у each — у всех кандидатов, кто не выполнил) без rw: награду выдаст телефон исполнителя;
     «Открыть» — taskopen:<id> (задание ждёт события, времени или действия). */
  var taskPick = {};
  function tasksCard(g) {
    var s = Object.assign({}, Net.state || {}), ch = (Net.state.chapter && Net.state.chapter.n) || P.state.chapter || 1;
    var reqs = SG.taskRequests(g, s, ch).map(function (t) { return t.id; }), wait = SG.infCfg(g).wait * 60000;
    var rows = g.tasks.map(SG.taskNorm).filter(function (t) { return SG.taskIn(t, ch) && (!pick.length || SG.taskCands(g, t).some(function (id) { return pick.indexOf(id) >= 0; })); }).map(function (t) {
      var cands = SG.taskCands(g, t), asgs = SG.taskAssignees(g, t, s), asg = asgs[0] || '', isOpen = SG.taskIsOpen(g, t, s, '');
      var doneBy = t.mode === 'each' ? cands.filter(function (id) { var v = s[SG.taskKey(t.id, id)]; return v && v.st === 'done'; })
        : (s[SG.taskKey(t.id)] && s[SG.taskKey(t.id)].st === 'done' ? [s[SG.taskKey(t.id)].acc || asg || ''] : []);
      var allDone = t.mode === 'each' ? doneBy.length === cands.length && cands.length > 0 : doneBy.length > 0;
      // П51: снято (все кандидаты завершили день) — без награды; П53: и с пульта, событием; «каждому» — сняты все, кто не выполнил
      var dropped = t.mode !== 'each' ? [] : cands.filter(function (id) { var v = s[SG.taskKey(t.id, id)]; return v && v.st === 'drop'; });
      var v0 = t.mode === 'each' ? (dropped.length ? s[SG.taskKey(t.id, dropped[0])] : null) : s[SG.taskKey(t.id)];
      var gone = v0 && v0.st === 'drop' && (t.mode !== 'each' || dropped.length + doneBy.length === cands.length);
      var stTxt = gone ? 'СНЯТО' + (v0.by === 'none' ? ' — все кандидаты завершили день' : v0.by === 'master' ? ' — с пульта' : v0.by === 'event' ? ' — событием' : '') + (doneBy.length ? '; выполнили: ' + doneBy.map(accName).join(', ') : '') : allDone ? 'ВЫПОЛНЕНО' + (doneBy[0] ? ' — ' + doneBy.map(accName).join(', ') : '') :
        !isOpen ? 'ЗАКРЫТО' : t.mode === 'one' ? (asg ? 'У: ' + asgs.map(accName).join(', ') + (s['taskasg:' + t.id] && s['taskasg:' + t.id].by === 'auto' ? ' (выбрала система)' : '') :
          'ЖДЁТ НАЗНАЧЕНИЯ' + ((s['taskasg:' + t.id] || {}).again ? ' · ОТКАЗАЛИСЬ ВСЕ' : '') + (reqs.indexOf(t.id) >= 0 ? reqLine(s['taskreq:' + t.id], wait) + callLine(g, s, t) : '')) :
        t.mode === 'each' ? 'КАЖДОМУ — ВЫПОЛНИЛИ ' + doneBy.length + ' ИЗ ' + cands.length : 'ВМЕСТЕ: ' + cands.map(accName).join(', ');
      var btns = [];
      if (gone) allDone = true;
      if (!allDone && t.open && !s['taskopen:' + t.id]) btns.push(btn('Открыть', function () { if (!need()) return; P.taskHand.open(t); done('ОТКРЫТО'); }, 'dim'));
      if (!allDone && t.mode === 'one' && cands.length > t.picks && t.picks === 1) {
        var ps = sel(cands.map(function (id) { return [id, accName(id) + (SG.dayEnded(s, id, ch) ? ' (конец дня)' : '')]; }), taskPick[t.id] || asg || cands[0]);
        ps.addEventListener('change', function () { taskPick[t.id] = ps.value; });
        btns.push(ps, btn(asg ? 'Переназначить' : 'Назначить', function () {
          if (!need()) return;
          P.taskHand.assign(t, [ps.value]);
          done('НАЗНАЧЕНО');
        }, 'dim'));
      }
      // П48 (Т72-42 а): назначить нескольких — отметить picks
      if (!allDone && t.mode === 'one' && cands.length > t.picks && t.picks > 1) {
        var pl = taskPick[t.id] = Array.isArray(taskPick[t.id]) ? taskPick[t.id] : asgs.slice();
        btns.push(h('div', { class: 'cwho' }, cands.map(function (id) {
          var c = h('input', { type: 'checkbox', checked: pl.indexOf(id) >= 0 });
          c.addEventListener('change', function () { var i = pl.indexOf(id); if (c.checked && i < 0) pl.push(id); if (!c.checked && i >= 0) pl.splice(i, 1); });
          return h('label', {}, c, accName(id) + (SG.dayEnded(s, id, ch) ? ' (конец дня)' : ''));
        })), btn((asg ? 'Переназначить' : 'Назначить') + ' (' + t.picks + ')', function () {
          if (!need()) return;
          if (pl.length !== t.picks) { P.dialog({ title: 'ОТМЕТЬТЕ ' + t.picks, warn: true, text: 'Отмечено: ' + pl.length + '.' }); return; }
          P.taskHand.assign(t, pl.slice());
          done('НАЗНАЧЕНО');
        }, 'dim'));
      }
      // П48 (Т78-5 б): «Выполнено» — через окно «Точно выполнено?»
      if (!allDone) btns.push(btn('Выполнено', function () {
        if (!need()) return;
        P.dialog({ title: 'ТОЧНО ВЫПОЛНЕНО?', text: '«' + t.title + '» — засчитать как выполненное' + (t.actions.length ? ' и выдать награду' : '') + '?', buttons: [
          { label: 'Выполнено', fn: function () {
            P.taskHand.done(t);
            done('ВЫПОЛНЕНО');
          } }, { label: 'Отмена', cls: 'dim' }] });
      }, 'dim'));
      // П53 (06, 946 (3); Т87-12 б): «Снять» — у любого незакрытого, без награды, через окно
      if (!allDone) btns.push(btn('Снять', function () {
        if (!need()) return;
        P.dialog({ title: 'СНЯТЬ ЗАДАНИЕ?', text: '«' + t.title + '» пропадёт у игроков без награды; задания, которые его ждали, откроются. Отменить нельзя.', buttons: [
          { label: 'Снять', fn: function () {
            P.taskHand.drop(t);
            done('СНЯТО');
          } }, { label: 'Отмена', cls: 'dim' }] });
      }, 'dim ctask-drop'));
      if (!allDone) btns.push(btn('Почему?', function () { P.flowWhy('task', t.id); }, 'dim ctask-why'));   // ЦУ-3: чего ждёт или чем закончится
      return h('div', { class: 'ctask', 'data-task': t.id, 'data-o': allDone ? 3 : !isOpen ? 2 : /^ЖДЁТ/.test(stTxt) ? 0 : 1 }, h('b', { text: t.title }), h('div', { class: 'hint', text: stTxt + (t.note ? ' · ' + t.note : '') }),
        btns.length ? h('div', { class: 'tbtns' }, btns) : null);
    });
    if (DESK) rows.sort(function (a, b) { return +a.getAttribute('data-o') - +b.getAttribute('data-o'); });   // ноутбук: ждут назначения, идут, закрытые, сделанные
    return card('ЗАДАНИЯ — ГЛАВА ' + ch, pick.length ? h('p', { class: 'hint pickh', text: 'Показаны только задания: ' + pick.map(accName).join(', ') + '.' }) : null, rows.length ? rows : h('p', { class: 'hint', text: 'В этой главе заданий нет.' }));
  }
  /* задание с пульта: вкладка «ЗАДАНИЯ» и «Ход» (flow.js). late — открыть, не дожидаясь «после» (их закроет заглушка, как «не позже») */
  function handKeys(t) { var g = P.game, s = Net.state || {}, a = SG.taskAssignees(g, t, s)[0] || ''; return (t.mode === 'each' ? SG.taskCands(g, t) : ['']).map(function (id) { return { k: SG.taskKey(t.id, id), acc: id || a }; }).filter(function (o) { return !SG.isTaskClosed(s[o.k]); }); }   // пока окно было открыто, могли выполнить
  P.taskHand = {
    open: function (t, late) { Net.set('taskopen:' + t.id, late ? { at: Net.now(), late: true } : { at: Net.now() }); },
    assign: function (t, ids) { Net.set('taskasg:' + t.id, ids.length > 1 ? { acc: ids[0], accs: ids, at: Net.now(), by: 'master' } : { acc: ids[0], at: Net.now(), by: 'master' }); callStop(P.game, t); },
    done: function (t) { handKeys(t).forEach(function (o) { Net.set(o.k, { st: 'done', acc: o.acc, at: Net.now(), by: 'master' }); }); },
    drop: function (t) { handKeys(t).forEach(function (o) { Net.set(o.k, { st: 'drop', acc: o.acc, at: Net.now(), by: 'master' }); }); callStop(P.game, t); }
  };
  /* П49 (923; Т81-18 а): вызов назначающего идёт — «ВЫЗОВ: <имя>, M:SS» (сколько звонит); назначили с пульта — снять */
  function callLine(g, s, t) {
    var v = s['call:' + g.taskBoss + ':task:' + t.id];
    if (!v || !v.on || !v.at) return '';
    var sec = Math.max(0, Math.round((Net.now() - v.at) / 1000));
    return ' · ВЫЗОВ: ' + accName(g.taskBoss) + ', ' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
  }
  function callStop(g, t) {
    var k = 'call:' + g.taskBoss + ':task:' + t.id, v = (Net.state || {})[k];
    if (v && v.on) Net.set(k, { on: false, at: v.at, end: Net.now(), why: 'master' });
  }
  function reqLine(r, wait) {
    if (!r || !r.at) return ' · ЗАПРОС ОТПРАВЛЯЕТСЯ';
    var left = Math.max(0, Math.round((r.at + wait - Net.now()) / 1000));
    return ' · ЗАПРОС: ' + (left ? 'ОСТАЛОСЬ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) : 'РЕШАЕТ СИСТЕМА');
  }
  /* ---------- П54 (К7; 06, 351, 859, 868, 887, 933): ход главы ---------- */
  /* глава n для всех; начали заново — отметки её дня и интерлюдии снимаются */
  function chapterGo(g, n) {
    var N = Net.state || {};
    ['daydone:' + n, 'daylimit:' + n, 'interdone:' + n].forEach(function (k) { if (N[k] != null) Net.set(k, null); });
    Object.keys(N).forEach(function (k) { if ((/^(dayend:|idle:)/.test(k) && N[k] && N[k].ch === n) || (/^interready:/.test(k) && N[k] && N[k].n === n)) Net.set(k, null); });
    if (N.inter) Net.set('inter', null);
    Net.set('chapter', { n: n, at: Net.now(), force: true });
  }
  function hm(ms) { var t = Math.max(0, Math.floor(ms / 60000)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function flowCard(g) {
    var s = Net.state || {}, c = s.chapter || {}, n = c.n || P.state.chapter || 1, f = SG.chapterFlow(g, n), rows = [], btns = [];
    var dd = !!s['daydone:' + n], i = SG.interNow(s, n), id = !!s['interdone:' + n], next = n < g.chapters.length;
    if (i) {
      var w = SG.interWaiting(g, s, n), gone = Net.now() - i.at;
      rows.push('ИНТЕРЛЮДИЯ идёт ' + hm(gone) + (f.inter.autoMin ? ' из ' + hm(f.inter.autoMin * 60000) : '') + (gone < f.inter.btnMin * 60000 ? '. Кнопка у игроков — с ' + hm(f.inter.btnMin * 60000) : '. Ждём: ' + (w.map(accNum).join(' ') || '—')) + '.');
      btns.push(btn('Закончить интерлюдию', function () { ask('ЗАКОНЧИТЬ ИНТЕРЛЮДИЮ?', 'Сработают правила «интерлюдия окончена»' + (f.inter.dark ? '; экраны телефонов станут чёрными до новой главы.' : '.'), 'Закончить', function () { Net.set('interdone:' + n, true); }); }));
    } else if (id) rows.push('ИНТЕРЛЮДИЯ ОКОНЧЕНА.' + (next ? ' Дальше — «' + g.chapters[n].name + '».' : ''));
    else if (dd) {
      rows.push('ДЕНЬ ЗАВЕРШЁН' + (s['daylimit:' + n] ? ' — по пределу главы' : '') + (f.pause ? '. Пауза: часы главы стоят.' : '.'));
      if (f.inter.on) btns.push(btn('Начать интерлюдию', function () { ask('НАЧАТЬ ИНТЕРЛЮДИЮ?', 'У всех — экран интерлюдии и темы для разговора; через ' + f.inter.btnMin + ' мин — кнопка.', 'Начать', function () { Net.set('inter', { n: n, at: Net.now() }); }); }));
    } else {
      rows.push(c.at ? 'Идёт ' + hm(Net.now() - c.at) + (f.limit ? ' из ' + hm(f.limit * 60000) : '') + '.' : 'Глава с пульта ещё не начата — часы не идут.');
      if (f.limit && c.at) btns.push(btn('Перемотать к пределу', function () {
        ask('ПЕРЕМОТАТЬ К ПРЕДЕЛУ?', 'Всё, что назначено на время этой главы («не позже», напоминания, события), сработает сейчас, и день закончится. Отменить нельзя.', 'Перемотать', function () {
          Net.send({ t: 'admin', op: 'chapterEnd' });
        });
      }, 'dim'));
    }
    if ((dd || id) && next) btns.push(btn('Начать «' + g.chapters[n].name + '»', function () { ask('НАЧАТЬ НОВУЮ ГЛАВУ?', 'Все телефоны перейдут в «' + g.chapters[n].name + '».', 'Начать', function () { chapterGo(g, n + 1); }); }));
    if (c.at) btns.push(btn('Ход главы: что идёт и чего ждёт', function () { P.flowGo(); }, 'dim'));   // ЦУ-3
    var late = c.at ? g.accounts.filter(function (a) { return !SG.taskAuto(s, a.id) && s['chgo:' + a.id] !== n; }) : [];
    return card('ХОД ГЛАВЫ — ' + (g.chapters[n - 1] || {}).name, h('div', { class: 'cflow' }, rows.map(function (t) { return h('p', { class: 'cf-t', text: t }); })), btns,
      late.length ? h('p', { class: 'hint warn cf-late', text: 'Ещё не начали главу: ' + late.map(function (a) { return a.name || '?'; }).join(', ') + ' — начнут сами, как будет связь.' }) : null);
  }
  function accNum(id) { var a = SG.byId(P.game.accounts, id); return (a && (a.num || a.name)) || '?'; }
  function ask(title, text, yes, fn) {
    if (!need()) return;
    P.dialog({ title: title, text: text, buttons: [{ label: yes, fn: function () { fn(); done(); } }, { label: 'Отмена', cls: 'dim' }] });
  }
  /* сколько мс телефон персонажа неподвижен или без связи (933, 868); −1 — неизвестно (не входил, датчика нет) */
  var handsAt = {};
  Net.on('peers', function () {
    (Net.peers || []).forEach(function (p) {
      if (!p.acc || !p.hands) return;
      var k = JSON.stringify(p.hands), h0 = handsAt[p.acc];
      if (!h0 || h0.k !== k) handsAt[p.acc] = { k: k, move: p.hands.on ? Date.now() : p.hands.ago >= 0 ? Date.now() - p.hands.ago : h0 ? h0.move : 0 };
      else if (p.hands.on && p.online) h0.move = Date.now();
    });
  });
  function silent(id) {
    var ps = (Net.peers || []).filter(function (p) { return p.acc === id && p.role !== 'terminal'; }), c = (Net.state || {}).chapter || {}, base = c.at || 0;
    if (!ps.length) return -1;
    var last = Math.max.apply(null, ps.map(function (p) {
      if (!p.online) return p.last || 0;
      var x = handsAt[id];
      return !p.hands ? Net.now() : p.hands.on ? Net.now() : x && x.move ? x.move + Net.offset : Net.now();
    }));
    return Math.max(0, Net.now() - Math.max(last, base));
  }
  P.masterSilent = silent;   // проверки
  var askedAway = {}, awayWin = '';
  /* ЦУ-1: ответили на другом пульте — окно здесь закрывается само */
  Net.on('state', function (k, v) {
    if (!awayWin || k !== 'auto:' + awayWin || !v || !v.on) return;
    awayWin = '';
    if ($('dlg').classList.contains('on') && $('dlg-title').textContent === 'ВКЛЮЧИТЬ АВТОРЕЖИМ?') P.closeTop();
  });
  function awayTick() {
    var g = P.game, s = Net.state || {};
    if (!g || !P.state || !P.state.masterDev || !Net.url || !Net.up || !(g.tasks || []).length) return;
    var n = (s.chapter && s.chapter.n) || 0, cfg = SG.awayCfg(g);
    if (!n || s['daydone:' + n] || SG.interNow(s, n)) { askedAway = {}; return; }   // на паузе телефоны лежат у всех
    g.accounts.forEach(function (a) {
      var ms = silent(a.id);
      if (SG.taskAuto(s, a.id) || ms < 0) return;
      if (cfg.self > 0 && ms >= cfg.self * 60000) {
        Net.set('auto:' + a.id, { on: true, at: Net.now(), self: true });
        P.sound('note');
        P.later(function () { P.dialog({ title: 'АВТОРЕЖИМ ВКЛЮЧЁН', text: (a.name || '?') + ': телефон неподвижен или без связи ' + Math.floor(ms / 60000) + ' мин. Если игрок здесь — «ГЛАВА» → «ДЕНЬ И АВТОРЕЖИМ» → «АВТО: ВКЛ» → «Вернуть сейчас».' }); });
        return;
      }
      if (!(cfg.ask > 0) || ms < cfg.ask * 60000) { if (ms < 60000) delete askedAway[a.id]; return; }
      if (askedAway[a.id]) return;
      askedAway[a.id] = 1;
      P.sound('note');
      P.later(function () {
        if (SG.taskAuto(Net.state, a.id)) return;
        P.dialog({ title: 'ВКЛЮЧИТЬ АВТОРЕЖИМ?', text: (a.name || '?') + ': телефон неподвижен или без связи ' + Math.floor(ms / 60000) + ' мин.' + (cfg.self > 0 ? ' Не ответите — через ' + Math.max(1, Math.round(cfg.self - ms / 60000)) + ' мин включится сам.' : ''), buttons: [
          { label: 'Включить', fn: function () { asAct('АВТОРЕЖИМ · ' + (a.name || '?') + ' · Включить', function () { Net.set('auto:' + a.id, { on: true, at: Net.now() }); }); done('АВТОРЕЖИМ ВКЛЮЧЁН'); } }, { label: 'Нет, играет', cls: 'dim' }] });
        awayWin = a.id;
      });
    });
  }
  setInterval(awayTick, 5000);
  P.awayTick = awayTick;   // проверки
  /* «Связь экстра» (206, 887): сообщение игрока вне игры — окном; ответ — ему же */
  var quietTo = -1;   // ЦУ-1: ноутбук при запуске получает прошлую переписку заново — её окнами не показывать (она на карточках и в ленте)
  Net.on('welcome', function (w) { if (DESK && quietTo < 0) quietTo = +w.seq || 0; });
  function extraIn(o) {
    if (DESK && o.seq <= quietTo) return;
    var b = o.body || {}, who = (b.num ? b.num + ' · ' : '') + (b.name || accName(b.acc));
    if (Net.now() - (+o.at || 0) > 30 * 60000) return;   // старое (повтор журнала)
    P.sound(b.help ? 'err' : 'note');
    if (navigator.vibrate) navigator.vibrate(b.help ? [400, 150, 400, 150, 400] : 200);
    if (b.note) { P.later(function () { P.dialog({ title: '⚠ ' + (b.name || 'МАСТЕРУ'), warn: true, cls: 'master-note', text: b.text || '' }); }); return; }   // Р5 (796, 811): от правила или кода — отвечать некому
    P.later(function () { P.dialog({ title: (b.help ? '⚠ ' : '') + who, warn: !!b.help, text: b.text || '', buttons: [{ label: 'ОТВЕТИТЬ', fn: function () { extraReply(b.acc, who); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); });
  }
  P.extraReply = function (acc) { extraReply(acc, accName(acc)); };   // ЦУ-1: кнопка на карточке игрока
  function extraReply(acc, who) {
    var ta = h('textarea', { class: 'cin extra-reply', rows: 3 });
    P.dialog({ title: who, html: ta, buttons: [{ label: 'ОТПРАВИТЬ', fn: function () { if (!ta.value.trim() || !need()) return; asAct('ОТВЕТ МАСТЕРА · ' + who, function () { Net.msg(['acc:' + acc], 'extra', { text: ta.value.trim() }); }); done(); } }, { label: 'Отмена', cls: 'dim' }] });
  }
  /* П50 (К6-в; 06, 351, 530, 604, 748, 861; Т72-16 б, Т72-44 б): кто свободен («все дела сделаны»), кто нажал «конец дня»,
     авторежим (auto:<персонаж> — его задания выполняются сразу, в выборе его нет; игрокам и терминалу не видно), «за всех» */
  function dayCard(g) {
    var s = Object.assign({}, Net.state || {}), ch = (Net.state.chapter && Net.state.chapter.n) || P.state.chapter || 1;
    var rows = g.accounts.map(function (a) {
      var idle = s['idle:' + a.id], de = s['dayend:' + a.id], au = SG.taskAuto(s, a.id);
      // П51 (06, 930): что ещё держит «конец дня» — задания (считает пульт) и файлы (сообщает телефон: dayleft)
      var lf = s['dayleft:' + a.id], nt = SG.dayTasks(g, s, ch, a.id).length, nf = lf && lf.ch === ch ? +lf.f || 0 : null;
      var left = nt || nf ? 'осталось: ' + [nt ? 'заданий ' + nt : '', nf ? 'файлов ' + nf : ''].filter(Boolean).join(', ') : '';
      // П53 (06, 947 (3); Т87-У14): «ОЖИДАЙТЕ» дольше rest мин — жёлтым; в авторежиме — нет
      var rw = s['rest:' + a.id], rm = rw && rw.ch === ch && !au && !(de && de.ch === ch) ? Math.floor((Net.now() - rw.at) / 60000) : -1, rl = SG.infCfg(g).rest;
      var late = rl > 0 && rw && rm >= 0 && Net.now() - rw.at >= rl * 60000;
      return h('tr', { 'data-acc': a.id, class: pick.indexOf(a.id) >= 0 ? 'picked' : '' }, h('td', { text: (a.num ? a.num + ' · ' : '') + (a.name || '?') }),
        h('td', { class: 'cleft' }, left || (idle && idle.ch === ch ? 'свободен' : ''), late ? h('div', { class: 'crest', text: 'ждёт ' + rm + ' мин' }) : null),
        // П52 (Т84-6 б, Т85-У24): «завершить за него» — с подтверждением, отменить нельзя
        h('td', {}, de && de.ch === ch ? 'конец дня' + (de.by === 'master' ? ' (мастер)' : '') : au ? null : btn('ЗАВЕРШИТЬ', function () {
          if (!need()) return;
          P.dialog({ title: 'ЗАВЕРШИТЬ ДЕНЬ ЗА ПЕРСОНАЖА?', text: (a.name || '?') + (left ? ' — ' + left : '') + '. Его невыполненные задания закроются сразу, как в конце главы, и чужие, которые их ждали, откроются; новые общие ему не придут. Отменить нельзя.', buttons: [
            { label: 'Завершить', fn: function () { Net.set('dayend:' + a.id, { ch: ch, at: Net.now(), by: 'master' }); done('ДЕНЬ ЗАВЕРШЁН'); } }, { label: 'Отмена', cls: 'dim' }] });
        }, 'dim cday-end')),
        h('td', {}, btn(au ? 'АВТО: ВКЛ' : 'АВТО: ВЫКЛ', function () {
          if (!need()) return;
          // П54 (06, 351): вернуть игрока — с начала следующей главы; включили по ошибке — сразу
          if (au) {
            var back = ch < g.chapters.length, av = s['auto:' + a.id];
            P.dialog({ title: 'ВЕРНУТЬ ИГРОКА?', text: (a.name || '?') + (av && av.back ? ' вернётся с начала главы ' + av.back + '.' : ' — за него играет авторежим.') + ' Обычно возвращают с начала следующей главы: его задания этой главы уже выполнены.', buttons: [
              back ? { label: 'С главы ' + (ch + 1), fn: function () { Net.set('auto:' + a.id, { on: true, at: Net.now(), back: ch + 1 }); done('ВЕРНЁТСЯ С ГЛАВЫ ' + (ch + 1)); } } : null,
              { label: 'Вернуть сейчас', cls: back ? 'dim' : '', fn: function () { Net.set('auto:' + a.id, false); done('АВТОРЕЖИМ ВЫКЛЮЧЕН'); } }, { label: 'Отмена', cls: 'dim' }] });
            return;
          }
          P.dialog({ title: 'ВКЛЮЧИТЬ АВТОРЕЖИМ?', text: 'Задания «' + (a.name || '?') + '» будут выполняться сразу, как назначены; в выборе кандидатов его не будет. Игроки этого не видят.', buttons: [
            { label: 'Включить', fn: function () { Net.set('auto:' + a.id, { on: true, at: Net.now() }); done('АВТОРЕЖИМ ВКЛЮЧЁН'); } }, { label: 'Отмена', cls: 'dim' }] });
        }, au ? '' : 'dim')));
    });
    var wait = SG.dayWaiting(g, s, ch).map(function (id) { var a = SG.byId(g.accounts, id); return a ? String(a.num || a.name || '?') : '?'; });
    var dd = !!s['daydone:' + ch];
    return card('ДЕНЬ И АВТОРЕЖИМ — ГЛАВА ' + ch, h('table', { class: 'cday' }, h('tbody', {}, rows)),
      h('p', { class: 'hint' + (dd ? ' warn' : ''), text: (dd ? 'ДЕНЬ ЗАВЕРШЁН.' : 'Не завершили: ' + (wait.join(' ') || '—') + '.') }),
      dd ? null : btn('Завершить день за всех', function () {
        if (!need()) return;
        P.dialog({ title: 'ЗАВЕРШИТЬ ДЕНЬ ЗА ВСЕХ?', text: 'Сработают правила «день завершён» этой главы.', buttons: [
          { label: 'Завершить', fn: function () { Net.set('daydone:' + ch, true); done('ДЕНЬ ЗАВЕРШЁН'); } }, { label: 'Отмена', cls: 'dim' }] });
      }, 'dim'));
  }
  /* П48 (Т72-35 а; 06, 348, 599): влияние главы — мастеру (игрокам не видно) */
  function influenceCard(g) {
    var s = Object.assign({}, Net.state || {}), ch = (Net.state.chapter && Net.state.chapter.n) || P.state.chapter || 1;
    var inf = SG.taskInfluence(g, s, ch), cfg = SG.infCfg(g);
    var rows = g.accounts.map(function (a) {
      var side = a.id === g.taskBoss ? 'назначает' : inf.top.indexOf(a.id) >= 0 ? 'верхние' : 'нижние';
      return h('tr', { 'data-acc': a.id }, h('td', { text: a.name || '?' }), h('td', { class: 'n', text: String(inf.pts[a.id] || 0) }), h('td', { text: side }));
    });
    // П51 (927): «Благодарность» — кому и что с ней (снимок — только терминалу, здесь не показывается: Т72-41)
    var tc = SG.ideoCfg(g).thanks, th = s.thanks;
    var thl = !tc.on ? null : h('p', { class: 'hint cthanks', text: 'БЛАГОДАРНОСТЬ (' + (tc.task ? '«' + ((SG.byId(g.tasks || [], tc.task) || {}).title || '?') + '»' : 'глава ' + tc.chapter + ' и дальше') + '): ' + (!th ? 'ещё никому.' :
      accName(th.acc) + ' — ' + (!th.closed ? 'читает.' : (th.shown ? 'открыта на терминале.' : 'ждёт на терминале.') + (th.shot ? '' : ' Снимка нет.'))) });
    // П60 (Т87-7 в): «особо важное» никто не доделал — мастер решает сам, кому
    var thw = !tc.on || th ? null : (function () {
      var sl = h('select', { class: 'cth-who' }, g.accounts.map(function (a) { return h('option', { value: a.id, text: accName(a.id) }); }));
      return h('label', { class: 'field cth' }, sl, btn('ВЫДАТЬ БЛАГОДАРНОСТЬ', function () {
        if (!need()) return;
        var a = SG.byId(g.accounts, sl.value);
        Net.set('thanks', { acc: a.id, name: a.name || '', num: a.num || '', task: (SG.byId(g.tasks || [], tc.task) || {}).title || '', ch: ch, at: Net.now() });
        done('БЛАГОДАРНОСТЬ');
      }));
    })();
    return card('ВЛИЯНИЕ — ГЛАВА ' + ch, thl, thw, h('table', { class: 'cinf' }, h('tbody', {}, rows)),
      h('p', { class: 'hint' + (inf.skew ? ' warn' : ''), text: 'Доля верхних: ' + inf.share + ' % (порог ' + cfg.share + ' %, считается с ' + cfg.min + ' очков; всего ' + inf.total + '). ' +
        (inf.skew ? 'ПЕРЕКОС — в запросах выбор только из нижних.' : 'Перекоса нет.') }));
  }
  function fmtVar(x) { return x === true ? 'да' : x === false ? 'нет' : x == null ? '—' : String(x); }
  /* П52 (Т85-28 б): карточка сворачивается нажатием на заголовок; что свёрнуто — помнит этот телефон. Ключ — заголовок без
     меняющегося хвоста (« — ИДЁТ», « · 3 из 8», « (2)») */
  var FOLD_KEY = 'sg-cfold' + (window.SG_SLOT ? '-' + window.SG_SLOT : ''), folds = {};
  try { folds = JSON.parse(localStorage.getItem(FOLD_KEY) || '{}') || {}; } catch (e) { folds = {}; }
  function foldSet(k, on) {
    if (on) folds[k] = 1; else delete folds[k];
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(folds)); } catch (e) { /* память недоступна — до перезапуска */ }
  }
  function card(title) {
    var k = String(title).replace(/( — | · | \().*$/, '');
    var c = h('div', { class: 'ccard' + (folds[k] ? ' fold' : '') }, h('button', { class: 'ct', type: 'button', 'aria-expanded': folds[k] ? 'false' : 'true', text: title, on: { click: function () {
      var f = !c.classList.contains('fold');
      foldSet(k, f);
      c.classList.toggle('fold', f);
      c.firstChild.setAttribute('aria-expanded', f ? 'false' : 'true');
    } } }), Array.prototype.slice.call(arguments, 1));
    return c;
  }
  function btn(label, fn, cls) { return h('button', { class: 'btn ' + (cls || ''), text: label, on: { click: function (e) { asAct(actLabel(e.currentTarget, label), fn); } } }); }
  function need() {
    if (DESK && !Net.up) {   // ЦУ-1: с ноутбука — только пока связь есть: накопленное выполнилось бы поздно и второй раз
      P.dialog({ title: 'НЕТ СВЯЗИ С ЦЕНТРОМ', warn: true, text: 'Действие не выполнено. Связь восстановится сама; срочное — с пульта в телефоне.' });
      return false;
    }
    if (Net.url) return true;
    P.dialog({ title: 'НЕТ СЕТИ', warn: true, text: 'Сначала подключите телефон к центру (вкладка «СЕТЬ» пульта).' });
    return false;
  }
  function done(t) { P.sound('ok'); toast(t || 'ОТПРАВЛЕНО'); }
  function toast(t, warn) {
    var el = h('div', { class: 'toast' + (warn ? ' warn' : ''), text: t });
    Array.prototype.forEach.call(document.querySelectorAll('.toast'), function (x) { x.remove(); });
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, warn ? 5000 : t.length > 40 ? 3200 : 1600);
  }
  function whoPicker(list) {
    var g = P.game;
    return h('div', { class: 'cwho' }, g.accounts.map(function (a) {
      var c = h('input', { type: 'checkbox', checked: list.indexOf(a.id) >= 0 });
      c.addEventListener('change', function () {
        var i = list.indexOf(a.id);
        if (c.checked && i < 0) list.push(a.id);
        if (!c.checked && i >= 0) list.splice(i, 1);
      });
      return h('label', {}, c, a.name || '?');
    }), h('div', { class: 'hint', text: 'ничего не отмечено — всем' }));
  }
  /* ЦУ-1: на карточках выбраны персонажи — они отмечены во всех «Кому» пульта, список заданий — только их; никого — всем */
  var pick = [];
  P.consolePick = function (ids) {
    pick = (ids || []).slice();
    [form.cto, form.gto, form.to, sysTo].forEach(function (l) { l.length = 0; pick.forEach(function (id) { l.push(id); }); });
    pvSel = {};
    pick.forEach(function (id) { pvSel[id] = true; });
    if (P.gamesPick) P.gamesPick(pick);
    if ($('console').classList.contains('on')) render();
  };
  function to(list) { return list.length ? list.map(function (id) { return 'acc:' + id; }) : ['all']; }
  function accName(id) { if (id === '@boss') return (P.game.chat || SG.DEFAULT_CHAT).master; var a = SG.byId(P.game.accounts, id); return a ? a.name : id || '—'; }
  function dest(list) { return (list || []).map(function (t) { return t === 'all' ? 'всем' : t === 'role:master' ? 'мастеру' : t === 'role:terminal' ? 'терминалу' : t.indexOf('acc:') === 0 ? accName(t.slice(4)) : t; }).join(', '); }

  /* ---------- открыть ---------- */
  P.console = function () {
    if (!P.game) return;
    if (!$('console').classList.contains('on')) P.pushLayer('console', function () { P.route(); });
    render();
    refreshCenter();
  };
  $('console-back').addEventListener('click', function () { P.closeTop(); });
  P.on('route', function () {
    var b = $('login-console');
    if (!b) {
      b = h('button', { class: 'btn', id: 'login-console', text: 'ПУЛЬТ МАСТЕРА', on: { click: P.console } });
      $('login-scan').parentNode.appendChild(b);
    }
    b.style.display = P.state && P.state.masterDev ? '' : 'none';
  });
  /* П46 (Т68-3 в — П-132): о раскрытии файла знает только мастер — строка в журнале «ПЕРЕПИСКИ» (ключ reveal: центра). */
  var revSeen = {};
  function revLog(key, v) {
    if (!/^reveal:/.test(key) || !v || revSeen[key]) return;
    revSeen[key] = 1;
    log.push({ kind: 'reveal', at: v.at, from: { acc: v.acc }, body: v });
    if (log.length > 500) log.shift();
    if (tab === 'log' && $('console').classList.contains('on') && !typing()) render();
  }
  Net.on('state', revLog);
  Net.on('welcome', function () { Object.keys(Net.state || {}).forEach(function (k) { revLog(k, Net.state[k]); }); });
  P.on('msg', function (o) {
    // П53 (Т86-15 б): сообщение мастеру (чат с Руководителем, заметка) — точка у ПЕРЕПИСКИ
    if (P.state && P.state.masterDev && o.kind === 'extra') { dotOn('log'); extraIn(o); }   // П54
    if (P.state && P.state.masterDev && (o.kind === 'report' || (o.kind === 'chat' && (o.to || []).indexOf('acc:@boss') >= 0)) && !(o.from && o.from.role === 'master')) dotOn('log');
    if (o.kind === 'chat' || o.kind === 'notify' || o.kind === 'vote-close' || o.kind === 'event' || o.kind === 'report' || o.kind === 'game' || o.kind === 'new' || o.kind === 'extra' || o.kind === 'item' || o.kind === 'dose' || o.kind === 'issue' || o.kind === 'deplog' || o.kind === 'spylog') {
      log.push(o);
      if (log.length > 500) log.shift();
      if (tab === 'log' && $('console').classList.contains('on')) render();
    }
  });
  P.on('vars', function () { if ($('console').classList.contains('on') && GAME_TABS.indexOf(tab) >= 0 && !document.activeElement.matches('#console input, #console textarea')) render(); });
  P.on('net', function () { if ($('console').classList.contains('on')) { dot(); if (tab === 'net') render(); } });
  Net.on('later', function () { if ($('console').classList.contains('on') && tab === 'log' && !typing()) render(); });
  Net.on('peers', function () { if ($('console').classList.contains('on') && (tab === 'net' || tab === 'phones') && !typing()) { render(); refreshCenter(); } });
  Net.on('state', function (k) { if ((k === 'probe' || k === 'handsProbe' || /^spyk:/.test(k)) && $('console').classList.contains('on') && tab === 'phones' && !typing()) render(); });
  Net.on('state', function (k) {   // П47; П52: задания, влияние — вкладка ЗАДАНИЯ, день — ГЛАВА (только своя карточка: выбор главы не сбивать)
    if (!$('console').classList.contains('on') || typing()) return;
    if (tab === 'tasks' && /^(task(open|asg|drop)?:|room:|thanks$)/.test(k)) render();
    if (tab === 'chapter' && /^(task(open|asg)?:|idle:|auto:|dayend:|daydone:|dayleft:|rest:|inter$|interdone:|interready:|chgo:|chapter$)/.test(k)) dayRefresh();
  });
  setInterval(function () { if ($('console').classList.contains('on') && tab === 'chapter' && !typing() && Object.keys(Net.state || {}).some(function (k) { return /^rest:/.test(k); })) dayRefresh(); }, 15000);   // П53: минуты ожидания
  function flowRefresh() { var b = $('cflow-box'); if (b && P.game) { b.innerHTML = ''; b.appendChild(flowCard(P.game)); } }
  function dayRefresh() {
    flowRefresh();
    var b = $('cday-box'); if (b && P.game) { b.innerHTML = ''; b.appendChild(dayCard(P.game)); } }
  // П16: проба голоса — что услышал каждый телефон (центр шлёт только мастеру)
  var heardLog = [];
  Net.on('heard', function (o) {
    heardLog.push(o);
    if (heardLog.length > 300) heardLog.shift();
    var pr = (Net.peers || []).filter(function (p) { return p.dev === o.dev; })[0];
    if (pr) pr.heard = o;
    if ($('console').classList.contains('on') && tab === 'phones' && !typing()) render();
  });
  Net.on('link', function () { if ($('console').classList.contains('on') && tab === 'net' && !typing()) render(); });
  // счёт «подключено» и проверка сети обновляются сами, пока открыта вкладка СЕТЬ (раньше застывал на 0)
  setInterval(function () { if ($('console').classList.contains('on') && tab === 'net') refreshCenter(); }, 3000);
  function typing() { var a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && $('console').contains(a); }
  function dot() { var d = $('console-net'); d.classList.toggle('up', Net.up); d.textContent = Net.up ? '● СВЯЗЬ' : Net.url ? '○ НЕТ СВЯЗИ' : '○ НЕТ СЕТИ'; }

  /* П52 (дополнение к Т84; Т85-26 б…28 б): «ИГРА» разделена по вкладкам; уведомление — в ПЕРЕПИСКЕ (всё, что мастер пишет игрокам) */
  /* П53 (Т86-14 б): частое — вперёд */
  var TABS = [['chapter', 'ГЛАВА'], ['over', 'ОБЗОР'], ['tasks', 'ЗАДАНИЯ'], ['log', 'ПЕРЕПИСКА'], ['effects', 'ЭФФЕКТЫ'], ['phones', 'ТЕЛЕФОНЫ'], ['voices', 'ГОЛОСА'], ['vars', 'ПЕРЕМЕННЫЕ'], ['net', 'СЕТЬ']];
  var tabAt = '', tabsX = 0;
  $('console-tabs').addEventListener('scroll', function () { tabsX = $('console-tabs').scrollLeft; });
  function render() {
    dot();
    var tabs = $('console-tabs');
    tabs.innerHTML = '';
    if (DESK && tab === 'over') tab = 'chapter';   // на ноутбуке обзор — весь экран
    TABS.forEach(function (t) {
      if (DESK && t[0] === 'over') return;
      tabs.appendChild(h('button', { class: tab === t[0] ? 'on' : '', 'data-ctab': t[0], text: t[1], on: { click: function () { setTab(t[0]); render(); } } }));
    });
    if (dots[tab]) delete dots[tab];
    dotDraw();
    // П52 (Т85-27 б): строка вкладок листается; открытая — на виду
    tabs.scrollLeft = tabsX;
    var on = tabs.querySelector('.on');
    if (on && tabAt !== tab) tabs.scrollLeft = tabsX = Math.max(0, on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2);
    var body = $('console-body');
    var keep = tabAt === tab ? body.scrollTop : 0;
    tabAt = tab;
    body.innerHTML = '';
    ({ net: pNet, phones: pPhones, over: pOver, chapter: pChapter, tasks: pTasks, effects: pEffects, voices: pVoices, vars: pVars, log: pLog })[tab](body);
    body.scrollTop = keep;
  }

  /* ЦУ-1: вкладка ОБЗОР на телефоне — те же карточки игроков, что на экране ноутбука (over.js) */
  function pOver(box) { if (P.overList) P.overList(box); }
  /* ЦУ-1: открыть вкладку и нужную карточку (кнопки экрана ноутбука) */
  P.consoleGo = function (t, title) {
    setTab(t);
    if (title && folds[title]) foldSet(title, false);
    render();
    if (!title) return;
    var c = Array.prototype.filter.call(document.querySelectorAll('#console-body .ccard'), function (x) { return x.firstChild.textContent.indexOf(title) === 0; })[0];
    if (!c) return;
    c.scrollIntoView({ block: 'start' });
    c.classList.add('flash');
    setTimeout(function () { c.classList.remove('flash'); }, 1200);
  };
  P.consoleApi = { h: h, btn: btn, need: need, done: done, ask: ask, toast: toast, accName: accName, stamp: stamp, save: saveState, render: function () { render(); } };

  /* ---------- СЕТЬ ---------- */
  function refreshCenter() {
    if (!plugin) return;
    plugin.status().then(function (s) {
      var was = center ? [center.center, center.online, center.vpn, (center.ips || []).join(), center.up, center.rep && center.rep.has].join('|') : '';
      center = s;
      var now = [s.center, s.online, s.vpn, (s.ips || []).join(), s.up, s.rep && s.rep.has].join('|');
      if (was !== now && tab === 'net' && $('console').classList.contains('on') && !typing()) render();
    }).catch(function () {});
  }
  function centerUrl(ip) { return 'ws://' + ip + ':' + ((center && center.port) || 8790); }
  function pNet(box) {
    var st = P.state;
    // центр на этом телефоне
    var cBox;
    if (!plugin) cBox = h('p', { class: 'hint', text: 'Центр сети запускается только в приложении на телефоне (APK). Здесь можно подключиться к центру по адресу.' });
    else if (center && center.center) {
      var ip = (center.ips || [])[0];
      cBox = h('div', {},
        h('p', { text: 'ЦЕНТР РАБОТАЕТ · подключено: ' + center.online + (Net.up && /127\.0\.0\.1/.test(Net.url || '') ? ' (вместе с этим телефоном)' : '') }),
        center.vpn ? h('p', { class: 'warn', text: 'На этом телефоне включён VPN (значок ключа вверху). Если телефоны не подключаются — выключите его на время игры.' }) : null,
        ip ? h('div', { class: 'cqr' }, P.qr('SGNET:' + centerUrl(ip), 300), h('div', { class: 'big', text: ip + ':' + center.port })) :
          h('p', { class: 'warn', text: 'Нет адреса Wi-Fi: включите Wi-Fi или точку доступа.' }),
        (center.ips || []).length > 1 ? h('p', { class: 'hint', text: 'Другие адреса: ' + center.ips.slice(1).join(', ') }) : null,
        h('p', { class: 'hint', text: 'Игроки сканируют этот QR на экране входа («СКАНЕР QR») или кнопкой «СКАНИРОВАТЬ QR» во вкладке КОД. QR можно сохранить снимком экрана и распечатать.' }),
        ip ? h('p', { class: 'hint', text: 'Проверка сети: на другом телефоне откройте в Chrome http://' + ip + ':' + center.port + ' — должно показаться SIGNALY CENTER OK.' }) : null,
        h('p', { class: 'hint', text: 'На игре: на этом телефоне включена точка доступа, все телефоны и терминал подключены к ней (11 устройств — проверьте в настройках точки «максимум устройств»). Если точку выключили и включили — телефоны переподключатся сами; адрес сменился — найдут центр по шлюзу сети.' }),
        btn('Не гасить экран (телефон на зарядке)', function () { plugin.keepScreen({ on: true }); done('ЭКРАН НЕ ГАСНЕТ'); }, 'dim'),
        btn('Остановить центр', function () {
          P.dialog({ title: 'ОСТАНОВИТЬ ЦЕНТР?', warn: true, text: 'Телефоны игроков потеряют связь, пока центр не запустят снова. Переписка и счёт сохранятся.', buttons: [
            { label: 'Остановить', cls: 'warn', fn: function () { plugin.stopCenter().then(refreshCenter); } }, { label: 'Отмена', cls: 'dim' }] });
        }, 'warn'));
    } else {
      cBox = h('div', {},
        h('p', { class: 'hint', text: 'Центр — телефон, через который идут все сообщения. На игре это телефон мастера с включённой точкой доступа (через роутер телефоны друг друга не видят). Сначала включите точку доступа, затем запустите центр.' }),
        btn('Запустить центр на этом телефоне', function () {
          plugin.startCenter().then(function (s) {
            center = s;
            var ipx = (s.ips || [])[0];
            st.masterDev = true;
            P.joinNet('ws://127.0.0.1:' + s.port);
            render();
            if (!ipx) P.dialog({ title: 'НЕТ WI-FI', warn: true, text: 'Центр запущен, но у телефона нет адреса в сети Wi-Fi.' });
          }).catch(function (e) { P.dialog({ title: 'ЦЕНТР НЕ ЗАПУЩЕН', warn: true, text: String(e.message || e) }); });
        }));
    }
    if (!DESK) box.appendChild(card('ЦЕНТР СЕТИ НА ЭТОМ ТЕЛЕФОНЕ', cBox));
    box.appendChild(card('ЗАПАСНОЙ ЦЕНТР', backupBox()));

    // подключение
    var addr = h('input', { type: 'text', class: 'cin', value: Net.url ? Net.url.replace(/^ws:\/\//, '') : '', placeholder: '192.168.1.20' });
    box.appendChild(card(DESK ? 'ПОДКЛЮЧЕНИЕ НОУТБУКА' : 'ПОДКЛЮЧЕНИЕ ЭТОГО ТЕЛЕФОНА',
      h('p', { text: Net.url ? (Net.up ? '● Связь есть: ' : '○ Нет связи: ') + Net.url.replace(/^ws:\/\//, '') + (!Net.up && Net.info ? ' — ' + Net.info : '') : 'Не подключён' }),
      DESK ? btn('Найти центр', function () { P.findCenter(); }) : null,
      DESK ? h('p', { class: 'hint', text: 'Центр — телефон мастера. Ноутбук — в той же сети Wi-Fi (точка доступа телефона мастера); адрес ищется сам. Не нашёлся — впишите тот, что показан на пульте телефона: «СЕТЬ», под QR.' }) : null,
      Net.url && !Net.up ? btn('Проверить сеть', function () { P.netStatus(); }, 'dim') : null,
      h('label', { class: 'field' }, 'Адрес центра', addr),
      h('div', { class: 'row2' },
        btn('Подключить', function () { if (addr.value.trim()) { P.closeTop(); P.joinNet(addr.value); } }),
        btn('Отключить', function () { Net.stop(); st.net = null; P.save(); render(); }, 'dim')),
      DESK ? null : h('label', { class: 'field chk' }, (function () {
        var c = h('input', { type: 'checkbox', checked: !!st.masterDev });
        c.addEventListener('change', function () { st.masterDev = c.checked; P.save(); P.helloNet(); render(); });
        return c;
      })(), 'Этот телефон — мастерский (видит всю переписку, отправляет правила центру)'),
      plugin ? btn('Разрешить работу в фоне (батарея)', function () { plugin.battery({ ask: true }); }, 'dim') : null));

    // телефоны
    var peers = peerList();
    var terms = peers.filter(function (p) { return p.role === 'terminal'; });
    var termOn = terms.some(function (p) { return p.online; });
    box.appendChild(card('В СЕТИ · ' + netCount(peers),
      st.masterDev ? h('div', { class: 'row2' }, h('span', { class: 'term-line', text: 'Терминал: ' + (termOn ? '● в сети' : terms.length ? '○ нет связи' : '○ не подключался') }),
        btn('Записать в терминал', function () { setTab('vars'); if (folds['АВТОМАТИКА И ТЕРМИНАЛ']) foldSet('АВТОМАТИКА И ТЕРМИНАЛ', false); render(); setTimeout(function () { var x = document.querySelector('#console .term-name'); if (x) { x.scrollIntoView(); x.focus(); } }, 50); }, 'dim')) : null,
      st.masterDev ? (peers.length ? h('div', { class: 'peers' }, peers.map(function (p) {
        var ago = p.online ? '' : ' · ' + Math.round((Net.now() - p.last) / 60000) + ' мин назад';
        return h('div', { class: 'peer' + (p.online ? ' on' : '') }, h('span', { text: (p.online ? '● ' : '○ ') + (p.dev === st.dev ? (DESK ? 'ЭТОТ НОУТБУК · ' : 'ЭТОТ ТЕЛЕФОН · ') : '') + (p.role === 'terminal' ? 'ТЕРМИНАЛ' : p.role === 'master' ? 'МАСТЕР' + (p.acc ? ' · ' + accName(p.acc) : '') : accName(p.acc)) }),
          h('span', { class: 'sm', text: (p.name && p.role !== 'phone' ? p.name : '') + ago }));
      })) : h('p', { class: 'hint', text: 'Пока никого.' })) : h('p', { class: 'hint', text: 'Список виден на мастерском телефоне (галочка выше).' })));
  }

  /* ---------- П17 (Т8-1 А): запасной центр и восстановление ---------- */
  var dumps = {};
  Net.on('dump', function (o) { var f = dumps[o.id]; if (f) { delete dumps[o.id]; f(o.data); } });
  /* всё состояние центра; o.light — без снимков переписки (копии по времени, журнал) */
  P.dumpCenter = function (o) {
    return new Promise(function (yes, no) {
      var id = SG.uid('d') + Date.now();
      if (!Net.up) { no(new Error('нет связи')); return; }
      dumps[id] = yes;
      setTimeout(function () { if (dumps[id]) { delete dumps[id]; no(new Error('нет ответа')); } }, 20000);
      Net.send({ t: 'admin', op: 'dump', id: id, light: !!(o && o.light) });
    });
  };
  function stamp(t) {
    var d = new Date(t || Date.now());
    function z(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
  }
  /* Сохранить состояние файлом: в APK — в «Загрузки», в браузере — скачиванием. */
  function saveState(text, nm) {
    var name = nm || 'signaly-sostoyanie-' + stamp() + '.json', put = plugin && plugin.saveFile ? function (o) { return plugin.saveFile(o); } : window.sgDesk && window.sgDesk.save ? function (o) { return window.sgDesk.save(o.name, o.text, ''); } : null;
    if (put) {
      put({ name: name, text: text }).then(function (r) {
        if (nm) { done('СОХРАНЕНО: ' + name); return; }
        P.dialog({ title: 'СОСТОЯНИЕ ВЫГРУЖЕНО', text: 'Файл: ' + r.where + '. Его можно загрузить с любого пульта («СЕТЬ» → «Загрузить состояние из файла»).' });
      }).catch(function (e) { P.dialog({ title: 'НЕ ЗАПИСАНО', warn: true, text: String(e.message || e) }); });
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    a.id = 'dump-link';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    done('ВЫГРУЖЕНО');
  }
  function dumpState() {
    if (Net.up && P.state.masterDev) {
      P.dumpCenter().then(function (d) { saveState(JSON.stringify(d)); }, function () { P.dialog({ title: 'НЕТ ОТВЕТА', warn: true, text: 'Центр не прислал состояние (старая версия приложения на телефоне-центре?).' }); });
      return;
    }
    if (plugin && plugin.replicaDump) {
      plugin.replicaDump().then(function (r) {
        if (!r.text || r.text.indexOf('"epoch":null') >= 0) { P.dialog({ title: 'НЕТ КОПИИ', warn: true, text: 'На этом телефоне ещё нет копии игры.' }); return; }
        saveState(r.text);
      });
      return;
    }
    P.dialog({ title: 'НЕТ СВЯЗИ', warn: true, text: Net.up ? 'Выгружать может мастерский телефон (вкладка «СЕТЬ» → «Этот телефон — мастерский»).' : 'Подключите телефон к центру.' });
  }
  function loadState(inp) {
    var f = inp.files && inp.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var text = String(r.result || ''), data = null;
      try { data = JSON.parse(text); } catch (e) { /* ниже */ }
      inp.value = '';
      if (!data || !data.epoch) { P.dialog({ title: 'НЕ ТОТ ФАЙЛ', warn: true, text: 'Это не файл состояния СИГНАЛОВ.' }); return; }
      var what = (data.log || []).length + ' сообщений, переменных: ' + Object.keys(data.state || {}).filter(function (k) { return /^var:/.test(k); }).length;
      // ЦУ-3: чем загрузка обернётся — файл старый, телефоны назад не возвращаются
      var c = (data.state || {}).chapter || {}, last = (data.log || [])[(data.log || []).length - 1], at = +data.at || (last && +last.at) || 0, old = at ? Net.now() - at : 0, min = Math.max(0, Math.round(old / 60000));
      var note = '\n\n' + (at ? 'Сохранено ' + (min < 1 ? 'только что' : min < 90 ? min + ' мин назад' : hm(old) + ' назад') + (c.n ? ', глава ' + c.n + (c.at ? ', ' + hm(at - c.at) : '') : '') + '. ' : '') +
        (Net.epoch && data.epoch !== Net.epoch ? 'Это файл ДРУГОЙ игры (или до сброса центра). ' : '') +
        (min > 2 ? 'Назад вернётся только центр. Телефоны останутся как сейчас: открытые файлы, «Прочтено» и приборы не пропадут, а сделанное после сохранения придётся отметить заново. Всё, что по часам главы пришлось на это время, придёт сразу. Это способ спасти потерянный центр, а не отмотать игру.' : '');
      if (Net.up && P.state.masterDev) {
        P.dialog({ title: 'ЗАГРУЗИТЬ В ЦЕНТР?', warn: true, text: 'Состояние центра заменится файлом (' + what + '). Все телефоны и терминал переподключатся сами.' + note, buttons: [
          { label: 'Загрузить', cls: 'warn', fn: function () { var act = Net.act, go = function () { Net.act = act; Net.send({ t: 'admin', op: 'restore', data: data }); Net.act = null; done('ЗАГРУЖЕНО'); }; if (P.copyNow) P.copyNow().then(go, go); else go(); } }, { label: 'Отмена', cls: 'dim' }] });
      } else if (plugin && plugin.takeover && !(center && center.center)) {
        P.dialog({ title: 'ПОДНЯТЬ ЦЕНТР ИЗ ФАЙЛА?', warn: true, text: 'На этом телефоне запустится центр с состоянием из файла (' + what + '). Телефоны и терминал найдут его сами.' + note, buttons: [
          { label: 'Поднять', cls: 'warn', fn: function () { raise(text); } }, { label: 'Отмена', cls: 'dim' }] });
      } else P.dialog({ title: 'НЕКУДА ЗАГРУЗИТЬ', warn: true, text: Net.up ? 'Загружать в центр может мастерский телефон (вкладка «СЕТЬ» → «Этот телефон — мастерский»).' : 'Нет связи с центром. Поднять центр из файла можно только в приложении на телефоне.' });
    };
    r.readAsText(f);
  }
  function raise(data) {
    plugin.takeover(data ? { data: data } : {}).then(function (s) {
      center = s;
      P.state.masterDev = true;
      P.joinNet('ws://127.0.0.1:' + s.port);
      render();
      P.dialog({ title: 'ЦЕНТР ПОДНЯТ', text: 'Центр работает на этом телефоне. Телефоны и терминал найдут его сами (до минуты). Если центр был на точке доступа — включите на этом телефоне точку доступа с тем же именем и паролем.' });
    }).catch(function (e) { P.dialog({ title: 'ЦЕНТР НЕ ПОДНЯТ', warn: true, text: String(e.message || e) }); });
  }
  function backupBox() {
    var rep = center && center.rep, line;
    if (DESK) line = h('p', { class: 'hint', text: 'Ноутбук центром не становится: копия игры — на телефонах, и поднимают центр с телефона.' });
    else if (!plugin) line = h('p', { class: 'hint', text: 'Копия игры хранится в приложении на каждом телефоне. Поднять центр из копии можно только в приложении (APK).' });
    else if (center && center.center) line = h('p', { class: 'hint', text: 'Центр — этот телефон. Копия игры есть у всех остальных телефонов.' });
    else line = h('p', { id: 'rep-line', text: rep && rep.has ? 'Копия игры на этом телефоне: ' + rep.msgs + ' сообщений, обновлена ' + hhmmss(rep.at) + '.' : 'Копии игры на этом телефоне пока нет (появится после подключения к центру).' });
    var file = h('input', { type: 'file', accept: '.json,application/json', id: 'state-file', style: 'display:none' });
    file.addEventListener('change', function () { loadState(file); });
    return h('div', {},
      h('p', { class: 'hint', text: 'Если телефон-центр сел или сломался: на любом другом телефоне войдите в режим мастера (мастерский код) → пульт → «Поднять центр отсюда». Центр запустится с копией игры этого телефона; телефоны и терминал найдут его сами. Если старый центр вернётся — он уступит сам. Если центр был на точке доступа — включите точку доступа на новом телефоне с тем же именем и паролем.' }),
      line,
      plugin && !(center && center.center) ? (Net.up ? h('p', { class: 'hint', text: 'Сейчас центр в сети — второй центр поднимать нельзя (кнопка появится, когда связь с центром пропадёт).' }) :
        btn('Поднять центр отсюда', function () {
          P.dialog({ title: 'ПОДНЯТЬ ЦЕНТР ЗДЕСЬ?', warn: true, text: 'Делайте это, только если старый центр не работает: на этом телефоне запустится центр с копией игры' + (rep && rep.has ? ' (' + rep.msgs + ' сообщений, ' + hhmmss(rep.at) + ')' : '') + '.', buttons: [
            { label: 'Поднять', cls: 'warn', fn: function () { raise(null); } }, { label: 'Отмена', cls: 'dim' }] });
        }, 'warn')) : null,
      h('div', { class: 'row2' },
        btn('Выгрузить состояние в файл', dumpState, 'dim'),
        btn('Загрузить состояние из файла', function () { file.click(); }, 'dim')),
      P.copyLine ? P.copyLine() : null,   // ноутбук: копии по времени (desk.js)
      file);
  }

  /* ---------- П16: ТЕЛЕФОНЫ — наблюдение за телефонами и проба голоса (основа 1, раздел 6в) ---------- */
  var VMODES = { off: 'выкл', button: 'по кнопке', screen: 'при разблокированном экране', always: 'всегда в фоне' };
  function ago(t) {
    if (!t) return '';
    var m = Math.round((Net.now() - t) / 60000);
    return m < 1 ? 'сейчас' : m < 60 ? m + ' мин назад' : Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин назад';
  }
  function hhmmss(t) { var d = new Date(t || Date.now()); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
  /* Пакет телефона против своего: '' — тот же, 'old' — старее, 'other' — другой пакет, 'new' — новее, '?' — не сообщил. */
  P.packCmp = function (pk) {
    var g = P.game;
    if (!pk) return '?';
    if ((pk.t || '') !== (g.title || '')) return 'other';
    return +pk.v < +g.version ? 'old' : +pk.v > +g.version ? 'new' : '';
  };
  var heardFilter = '';
  /* П19 (замечание 3): один список для «СЕТИ» и «ТЕЛЕФОНОВ» — с этим (мастерским) телефоном; из старых записей центра
     без связи — только персонажи, которых нет на другом телефоне, и один терминал. */
  function peerList() {
    var seen = {};
    return (Net.peers || []).slice().sort(function (a, b) { return (b.online ? 1 : 0) - (a.online ? 1 : 0) || (b.last || 0) - (a.last || 0); }).filter(function (p) {
      var key = p.role === 'terminal' ? 'term' : p.acc ? 'acc:' + p.acc : p.role === 'master' ? 'dev:' + p.dev : '';
      if (p.online) { if (key) seen[key] = true; return true; }
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    }).sort(function (a, b) {
      return (b.dev === P.state.dev ? 1 : 0) - (a.dev === P.state.dev ? 1 : 0) || (b.online ? 1 : 0) - (a.online ? 1 : 0) || String(accName(a.acc)).localeCompare(String(accName(b.acc)));
    });
  }
  P.peerList = peerList;
  /* «телефонов в сети: 1 из 1 (с этим) · персонажей: 0 из 0 · терминал: нет» */
  function netCount(peers) {
    var ph = peers.filter(function (p) { return p.role !== 'terminal'; }), ac = ph.filter(function (p) { return p.acc; });
    var on = function (l) { return l.filter(function (p) { return p.online; }).length; };
    var tm = peers.filter(function (p) { return p.role === 'terminal'; });
    var me = ph.some(function (p) { return p.dev === P.state.dev; });
    return 'телефонов в сети: ' + on(ph) + ' из ' + ph.length + (me ? ' (с этим)' : '') + ' · персонажей: ' + on(ac) + ' из ' + ac.length +
      ' · терминал: ' + (on(tm) ? 'в сети' : tm.length ? 'нет связи' : 'нет');
  }
  P.netCount = netCount;
  /* П26 (Т37-6 А): строка «в руках / лежит» у телефона (что прислал телефон; пока пульт следит — дрожание и порог). */
  function handsLine(p) {
    var x = p.hands;
    if (!x || p.role === 'terminal') return null;
    var on = Net.state.handsProbe && Net.state.handsProbe.on;
    var t = (x.on ? '✋ в руках' : x.lock ? '▭ лежит (экран выключен)' : '▭ лежит') +
      (on ? ' · дрожание ' + String(x.peak).replace('.', ',') + ' / порог ' + String(x.thr).replace('.', ',') + (x.ago >= 0 ? ' · движение ' + Math.round(x.ago / 1000) + ' с назад' : '') : '');
    return h('div', { class: 'pr4 sm' + (x.on ? ' hands' : ''), text: t });
  }
  function pPhones(box) {
    var st = P.state, g = P.game;
    if (!st.masterDev) { box.appendChild(card('ТЕЛЕФОНЫ', h('p', { class: 'hint', text: 'Список виден на мастерском телефоне (вкладка «СЕТЬ» → галочка «Этот телефон — мастерский»).' }))); return; }
    var peers = peerList(), phones = peers.filter(function (p) { return p.role !== 'terminal'; });
    var bad = phones.filter(function (p) { var c = P.packCmp(p.pack); return c === 'old' || c === 'other'; });
    var low = phones.filter(function (p) { return p.online && p.bat && p.bat.l >= 0 && p.bat.l < 20 && !p.bat.c; });
    var warn = [];
    if (bad.length) warn.push('⚠ Старый или другой пакет: ' + bad.map(function (p) { return accName(p.acc) || p.name || p.dev; }).join(', ') + ' — загрузите «' + (g.title || '') + '» v' + g.version + '.');
    if (low.length) warn.push('⚠ Заряд меньше 20 %: ' + low.map(function (p) { return accName(p.acc); }).join(', ') + '.');
    var off = phones.filter(function (p) { return !p.online && p.acc; });
    if (off.length) warn.push('○ Нет связи: ' + off.map(function (p) { return accName(p.acc) + ' (' + ago(p.last) + ')'; }).join(', ') + '.');
    box.appendChild(card('ТЕЛЕФОНЫ · ' + netCount(peers) + ' · пакет мастера: «' + (g.title || '') + '» v' + g.version,
      warn.length ? h('div', { class: 'ph-warn' }, warn.map(function (t) { return h('p', { class: 'warn', text: t }); })) : h('p', { class: 'hint', text: phones.length ? 'Все телефоны с этим пакетом.' : 'Пока никого.' }),
      h('div', { class: 'phones' }, peers.map(function (p) {
        var cmp = P.packCmp(p.pack), v = p.voice || {}, hd = p.heard || (v.at ? { text: v.last, what: v.what, at: v.at } : null);
        var who = (p.dev === st.dev ? (DESK ? 'ЭТОТ НОУТБУК · ' : 'ЭТОТ ТЕЛЕФОН · ') : '') + (p.role === 'terminal' ? 'ТЕРМИНАЛ' : p.role === 'master' ? 'МАСТЕР' + (p.acc ? ' · ' + accName(p.acc) : p.name ? ' · ' + p.name : '') : accName(p.acc) || 'без персонажа');
        var pack = p.role === 'terminal' ? '' : p.pack ? 'пакет v' + p.pack.v + (cmp === 'old' ? ' — СТАРЫЙ' : cmp === 'other' ? ' — ДРУГОЙ («' + p.pack.t + '»)' : cmp === 'new' ? ' — новее, чем у мастера' : '') : 'пакет: не сообщил (старое приложение)';
        var bat = p.bat && p.bat.l >= 0 ? '🔋 ' + p.bat.l + ' %' + (p.bat.c ? ' ⚡' : '') : '';
        var vm = p.vmode || v.mode;
        var voice = vm && vm !== 'off' ? 'голос: ' + (VMODES[vm] || vm) + (p.voice ? (v.on ? ' · 🎙 слушает' : ' · 🎙 не слушает' + (v.err ? ' (' + v.err + ')' : '')) + (v.free ? ' · свободное' : '') : '') : vm === 'off' ? 'голос: выкл' : '';
        return h('div', { class: 'phone-row' + (p.online ? ' on' : '') + (cmp === 'old' || cmp === 'other' ? ' bad' : ''), 'data-dev': p.dev },
          h('div', { class: 'pr1' }, h('b', { text: (p.online ? '● ' : '○ ') + who }), h('span', { class: 'sm', text: [pack, bat].filter(Boolean).join(' · ') })),
          h('div', { class: 'pr2 sm', text: [voice, 'связь: ' + (p.online ? ago(p.last) : 'нет, ' + ago(p.last)), p.apk || p.ver ? 'прил. ' + (p.apk || p.ver) : ''].filter(Boolean).join(' · ') }),
          hd && hd.text ? h('div', { class: 'pr3 sm', text: 'последнее: «' + hd.text + '» → ' + (hd.what || '—') + ' · ' + ago(hd.at) }) : null,
          handsLine(p));
      }))));
    // проба голоса
    var pr = Net.state.probe || {};
    var freeC = h('input', { type: 'checkbox', checked: !!pr.free });
    freeC.addEventListener('change', function () { if (pr.on && need()) { Net.set('probe', { on: true, free: freeC.checked, at: Net.now() }); setTimeout(render, 300); } });
    var flt = sel([['', 'все телефоны']].concat(phones.filter(function (p) { return p.acc; }).map(function (p) { return [p.dev, accName(p.acc)]; })), heardFilter);
    flt.addEventListener('change', function () { heardFilter = flt.value; render(); });
    var lines = heardLog.filter(function (o) { return !heardFilter || o.dev === heardFilter; }).slice(-120).reverse();
    var area = h('div', { class: 'heard-log' }, lines.length ? lines.map(function (o) {
      return h('div', { class: 'hl' + (/^сработала/.test(o.what || '') ? ' hit' : '') }, h('span', { class: 'sm', text: hhmmss(o.at) + ' ' + (accName(o.acc) || o.name || o.dev) + (o.free ? ' · своб.' : '') + ': ' }),
        '«' + (o.text || '') + '» → ' + (o.what || '—') + (o.conf != null && o.conf !== 1 ? ' (' + Math.round(o.conf * 100) + ' %)' : ''));
    }) : h('p', { class: 'hint', text: pr.on ? 'Говорите рядом с телефонами — здесь появится всё, что они распознали.' : 'Проба выключена.' }));
    box.appendChild(card('ПРОБА ГОЛОСА' + (pr.on ? ' — ИДЁТ' : ''),
      h('p', { class: 'hint', text: 'Все телефоны с голосом присылают сюда всё, что распознали (и не-фразы: «не разобрано», «не фраза»). Так видно, какие пароли и какой длины ещё узнаются. Коды при этом срабатывают как обычно.' }),
      h('label', { class: 'field chk' }, freeC, 'Свободное распознавание (весь текст, а не только фразы кодов; ошибается чаще)'),
      h('div', { class: 'row2' },
        btn(pr.on ? 'Остановить пробу' : 'Начать пробу', function () {
          if (!need()) return;
          Net.set('probe', pr.on ? null : { on: true, free: freeC.checked, at: Net.now() });
          setTimeout(render, 300);
        }, pr.on ? 'dim' : ''),
        btn('Очистить', function () { heardLog = []; render(); }, 'dim')),
      h('label', { class: 'field' }, 'Показывать', flt),
      area));
    // П26 (Т37-6 А): «в руках / лежит» — настройка порога датчика
    var hp = Net.state.handsProbe || {};
    var thrSel = sel([0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.5].map(function (x) { return [x, String(x).replace('.', ',') + (x === g.handsThr ? ' (в пакете)' : '')]; }), hp.thr || g.handsThr);
    thrSel.addEventListener('change', function () { if (hp.on && need()) { Net.set('handsProbe', { on: true, thr: +thrSel.value, at: Net.now() }); setTimeout(render, 300); } });
    box.appendChild(card('В РУКАХ — НАСТРОЙКА ДАТЧИКА' + (hp.on ? ' — СЛЕЖУ' : ''),
      h('p', { class: 'hint', text: 'У каждого телефона выше — «в руках» или «лежит». «Следить» включает датчик движения на всех телефонах (батарея!), и раз в 3 с они присылают дрожание: лежащий на столе телефон должен быть ниже порога, в руке — выше. Подобранный порог впишите в пакет (редактор: «Сеть и события» → «Правила» → «Порог «в руках»»); сейчас в пакете — ' + String(g.handsThr).replace('.', ',') + '.' }),
      h('label', { class: 'field' }, 'Порог движения, м/с²', thrSel),
      h('div', { class: 'row2' }, btn(hp.on ? 'Перестать следить' : 'Следить у всех', function () {
        if (!need()) return;
        Net.set('handsProbe', hp.on ? null : { on: true, thr: +thrSel.value, at: Net.now() });
        setTimeout(render, 300);
      }, hp.on ? 'dim' : ''))));
    // П25 (06, 146): кто кого слушает (шпионаж текстом) — и прервать
    if (P.spyCard) { var sc = P.spyCard(card, h, btn, need); if (sc) box.appendChild(sc); }
  }

  /* ---------- ГЛАВА, ЗАДАНИЯ, ЭФФЕКТЫ, ГОЛОСА, ПЕРЕМЕННЫЕ (П52; до П52 — одна вкладка «ИГРА») ---------- */
  var form = { cto: [], color: '', notice: '', title: '', text: '', to: [], glitch: '', gto: [], cd: 10, cdTitle: '', vote: '', alarm: '', term: '', termv: '' };
  function pChapter(box) {
    var g = P.game;
    // глава для всех
    var ch = sel(g.chapters.map(function (c, i) { return [i + 1, c.name]; }), form.ch || (Net.state.chapter && Net.state.chapter.n) || P.state.chapter);
    ch.addEventListener('change', function () { form.ch = +ch.value; });   // П52: выбор не сбивает перерисовка
    box.appendChild(card('ГЛАВА ДЛЯ ВСЕХ', h('label', { class: 'field' }, 'Глава', ch),
      btn('Перевести все телефоны', function () {
        if (!need()) return;
        var n = +ch.value;
        P.dialog({ title: 'ГЛАВА ДЛЯ ВСЕХ?', text: 'Все телефоны перейдут в «' + g.chapters[n - 1].name + '» (и назад тоже).' + (SG.chapterFlow(g, n).wipe ? ' Переписка и системные события прошлой главы у игроков сотрутся.' : ''), buttons: [
          { label: 'Да', fn: function () { chapterGo(g, n); form.ch = 0; done(); } }, { label: 'Отмена', cls: 'dim' }] });
      }),
      h('p', { class: 'hint', text: 'Запасной путь — QR перехода с терминала: он меняет главу только на отсканировавшем телефоне.' })));

    box.appendChild(h('div', { id: 'cflow-box' }, flowCard(g)));   // П54 (К7)
    if ((g.tasks || []).length) box.appendChild(h('div', { id: 'cday-box' }, dayCard(g)));   // П50 (К6-в)
    countdownCard(box);
    voteCard(box);
  }
  function pTasks(box) {
    var g = P.game;
    // П47 (К6-а): задания главы — состояние, открыть, назначить, выполнено
    if ((g.tasks || []).length) box.appendChild(tasksCard(g));
    if (g.taskBoss && (g.tasks || []).length) box.appendChild(influenceCard(g));   // П48 (Т72-35 а)
    if ((g.rooms || []).length && P.roomsCard) box.appendChild(P.roomsCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П57 (К5)
    if (P.logCard) box.appendChild(P.logCard({ h: h, card: card, btn: btn, need: need, done: done, stamp: stamp, save: function (n, t) { saveState(t, n); } }));   // П67 (888)
    if ((g.trips || []).length && P.tripCard) box.appendChild(P.tripCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П65
    if (g.tasks.some(function (t) { return t.perf === 'letter'; })) box.appendChild(P.letterCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П72
    box.appendChild(P.finalCard({ h: h, card: card, btn: btn, need: need, done: done }));
    if (P.lockCard) box.appendChild(P.lockCard({ h: h, card: card, btn: btn, need: need, done: done }, ask));   // П71
    if (P.cascadeCard && ((g.cascade && g.cascade.rows.length) || (Net.state || {}).cascade)) box.appendChild(P.cascadeCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П69
    if (P.tabletCard && g.blocks.some(function (b) { return b.tablet; })) box.appendChild(P.tabletCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П68
    if (g.theft && g.theft.on && P.theftCard) box.appendChild(P.theftCard({ h: h, card: card, btn: btn, need: need, done: done }));
    if (g.duel && g.duel.on && P.duelCard) box.appendChild(P.duelCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П64 (К12)
    if (g.temp && g.temp.on) box.appendChild(tempCard());   // П61 (К10)
    if (g.censor && g.censor.on && P.censorCard) box.appendChild(P.censorCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П60 (К8)
    if ((g.deps || []).length && P.depsCard) box.appendChild(P.depsCard({ h: h, card: card, btn: btn, need: need, done: done }));   // П59 (К9)
    // П25 (06, 147): мини-игры — запустить выбранным
    if (P.gamesCard) { var gc = P.gamesCard(card, h, btn, need, sel); if (gc) box.appendChild(gc); }
    if (!box.children.length) box.appendChild(h('p', { class: 'hint', text: 'В пакете нет заданий и мини-игр.' }));
  }
  function pVoices(box) {
    // П49: «Новые голоса» — свои голосовые команды со звуком (vox.js)
    if (P.voxCard) box.appendChild(P.voxCard({ h: h, card: card, btn: btn, need: need, render: render }));
  }
  function pEffects(box) {
    var g = P.game;
    // авария
    var al = Net.state.alarm && Net.state.alarm.on ? Net.state.alarm : null;
    var as = sel([['', 'общий (все эффекты)']].concat(g.alarms.map(function (a) { return [a.id, a.name]; })), form.alarm);
    as.addEventListener('change', function () { form.alarm = as.value; });
    box.appendChild(card('АВАРИЙНЫЙ РЕЖИМ' + (al ? ' — ВКЛЮЧЁН' : ''),
      h('label', { class: 'field' }, 'Режим', as),
      h('div', { class: 'row2' },
        btn('ВКЛЮЧИТЬ', function () { if (!need()) return; P.doActions([{ type: 'alarm', alarm: form.alarm, on: true }]); done('АВАРИЯ ВКЛЮЧЕНА'); }, 'warn'),
        btn('ВЫКЛЮЧИТЬ', function () { if (!need()) return; P.doActions([{ type: 'alarm', on: false }]); done('АВАРИЯ ВЫКЛЮЧЕНА'); }))));
    if (P.lightCard && !(g.light && g.light.on === false)) box.appendChild(P.lightCard({ h: h, card: card, btn: btn, need: need, done: done, ask: ask }));   // С3-2
    if (P.assistCard && g.assist && g.assist.on) box.appendChild(P.assistCard({ h: h, card: card, btn: btn, need: need, done: done, ask: ask }));   // С3-5

    // цвет интерфейса (П-53): предложить выбрать или поставить мастеру
    var cs = sel([['', 'цвет по умолчанию (из редактора)']].concat(g.palette.map(function (c) { return [c.id, c.name]; })), form.color);
    cs.addEventListener('change', function () { form.color = cs.value; });
    box.appendChild(card('ЦВЕТ ИНТЕРФЕЙСА', h('div', { class: 'field', text: 'Кому' }), whoPicker(form.cto),
      btn('Предложить сменить цвет', function () { if (!need()) return; Net.msg(to(form.cto), 'color', { offer: true }); done('ПРЕДЛОЖЕНО'); }),
      h('div', { class: 'row2' },
        btn('◐ Разрешить', function () { if (!need()) return; Net.msg(to(form.cto), 'color', { any: true }); done('ВКЛЮЧЕНО'); }, 'dim'),
        btn('◐ Запретить', function () { if (!need()) return; Net.msg(to(form.cto), 'color', { any: false }); done('ВЫКЛЮЧЕНО'); }, 'dim')),
      h('label', { class: 'field' }, 'Или поставить цвет', cs),
      btn('Поставить', function () { if (!need()) return; Net.msg(to(form.cto), 'color', { set: form.color }); done('ЦВЕТ ПОСТАВЛЕН'); }, 'dim'),
      h('p', { class: 'hint', text: 'Игрок видит «Хотите сменить цвет?» — «Да» / «Нет» и выбирает из цветов, разрешённых в главе. «◐ Разрешить» — игрок меняет цвет в любое время кнопкой ◐ в шапке, до конца главы. Цвет главы для всех (редактор) перебивает всё.' })));

    // сбой
    if (g.glitches.length) {
      var gs = sel(g.glitches.map(function (x) { return [x.id, (x.state ? 'состояние: ' : 'сбой: ') + x.name]; }), form.glitch || g.glitches[0].id);
      gs.addEventListener('change', function () { form.glitch = gs.value; });
      box.appendChild(card('СБОЙ / СОСТОЯНИЕ', h('label', { class: 'field' }, 'Что', gs), h('div', { class: 'field', text: 'Кому' }), whoPicker(form.gto),
        h('div', { class: 'row2' },
          btn('Запустить', function () { if (!need()) return; Net.msg(to(form.gto), 'glitch', { id: gs.value }); done(); }),
          btn('Снять', function () { if (!need()) return; Net.msg(to(form.gto), 'fix', { id: gs.value }); done('СНЯТО'); }, 'dim'))));
    }
  }
  // уведомление — вкладка ПЕРЕПИСКА (П52, Т85-26 б)
  /* П61: временный перехват — у кого открыт, какой вид сейчас, открыть / больше не открывать */
  function tempCard() {
    var g = P.game, s = Net.state || {}, c = s.chapter || {}, min = c.at ? (Net.now() - c.at) / 60000 : 0, st = s['temp:stop'], KN = { hack: 'взлом', text: 'речь', av: 'аудио и видео' };
    return card(g.temp.name, h('p', { class: 'hint', text: SG.tempWho(g).map(function (id) { var v = s['temp:' + id]; return accName(id) + ' — ' + (v && !(st && st.at && v.at >= st.at) ? KN[SG.tempKind(g, id, min)] : 'нет'); }).join('; ') + (st ? '. Новым больше не открывается.' : '.') }),
      btn('ОТКРЫТЬ ВСЕМ', function () { if (!need()) return; P.doActions([{ type: 'temp', op: 'open', to: SG.tempWho(g) }]); done('ОТКРЫТО'); }),
      btn('БОЛЬШЕ НЕ ОТКРЫВАТЬ', function () { if (!need()) return; P.doActions([{ type: 'temp', op: 'stop' }]); done('ГОТОВО'); }, 'dim'));
  }
  function noticeCard(box) {
    var g = P.game;
    var ns = sel([['', '— свой текст —']].concat(g.notices.map(function (n) { return [n.id, n.name || n.title]; })), form.notice);
    var ti = h('input', { type: 'text', class: 'cin', value: form.title, placeholder: 'Заголовок' });
    var tx = h('textarea', { class: 'cin', rows: 3, value: form.text, placeholder: 'Текст' });
    ns.addEventListener('change', function () { form.notice = ns.value; var n = SG.byId(g.notices, ns.value); if (n) { ti.value = form.title = n.title; tx.value = form.text = n.text; } });
    ti.addEventListener('input', function () { form.title = ti.value; });
    tx.addEventListener('input', function () { form.text = tx.value; });
    // П20 (основа 4, Т18-3 А): «в бегущую строку» — N проходов (0 — пока не уберут); шаблон несёт картинку, звук и настройки события
    var tkc = h('input', { type: 'checkbox', id: 'cn-ticker' });
    tkc.checked = !!form.tk;
    tkc.addEventListener('change', function () { form.tk = tkc.checked; });
    var tkn = h('input', { type: 'number', class: 'cin', id: 'cn-repeat', min: 0, max: 99, value: form.tkn || '', placeholder: '0 — пока не уберут' });
    tkn.addEventListener('input', function () { form.tkn = Math.max(0, Math.min(99, Math.round(+tkn.value) || 0)); });
    box.appendChild(card('УВЕДОМЛЕНИЕ', h('label', { class: 'field' }, 'Шаблон', ns), ti, tx, h('div', { class: 'field', text: 'Кому' }), whoPicker(form.to),
      h('label', { class: 'field chk' }, tkc, ' В бегущую строку'), h('label', { class: 'field' }, 'Проходов строки', tkn),
      h('div', { class: 'row2' },
        btn('Отправить', function () {
          if (!need() || !(form.title || form.text)) return;
          var body = { title: form.title, text: form.text }, n = SG.byId(g.notices, form.notice);
          if (n) { SG.EVENT_KEYS.forEach(function (k) { body[k] = n[k]; }); body.ev = n.id; }
          if (form.tk) { body.ticker = true; body.repeat = form.tkn || 0; if (!body.ev) body.ev = 'p' + Date.now().toString(36); }
          Net.msg(to(form.to), 'notify', body);
          done();
        }),
        btn('Убрать строку', function () { if (!need()) return; Net.msg(to(form.to), 'unticker', { ev: '' }); done('УБРАНО'); }, 'dim'))));

  }
  function countdownCard(box) {
    // отсчёт
    var cd = Net.state.countdown && Net.state.countdown.on ? Net.state.countdown : null;
    var cm = h('input', { type: 'number', class: 'cin', value: form.cd, min: 1 });
    var ct = h('input', { type: 'text', class: 'cin', value: form.cdTitle, placeholder: 'Надпись, например: ДО ОТКАЗА РЕАКТОРА' });
    cm.addEventListener('input', function () { form.cd = +cm.value || 1; });
    ct.addEventListener('input', function () { form.cdTitle = ct.value; });
    box.appendChild(card('ОБРАТНЫЙ ОТСЧЁТ' + (cd ? ' — ИДЁТ' : ''), h('label', { class: 'field' }, 'Минут', cm), ct,
      h('div', { class: 'row2' },
        btn('Запустить', function () { if (!need()) return; P.doActions([{ type: 'countdown', seconds: form.cd * 60, title: form.cdTitle, on: true }]); done(); }),
        btn('Остановить', function () { if (!need()) return; P.doActions([{ type: 'countdown', on: false }]); done('ОСТАНОВЛЕН'); }, 'dim'))));

  }
  function voteCard(box) {
    var g = P.game;
    // голосование
    var v = Net.state.vote;
    var vs = sel(g.votes.map(function (x) { return [x.id, x.name]; }), form.vote);
    vs.addEventListener('change', function () { form.vote = vs.value; });
    var res = v ? h('div', { class: 'tally' }, h('p', { text: (v.on ? 'ИДЁТ: ' : 'ПОСЛЕДНЕЕ: ') + (v.title || '') }),
      P.tally(v).map(function (n, i) { return h('div', { text: v.options[i] + ': ' + n }); })) : null;
    box.appendChild(card('ГОЛОСОВАНИЕ', g.votes.length ? [h('label', { class: 'field' }, 'Какое', vs),
      btn('Начать сейчас', function () { if (!need()) return; P.doActions([{ type: 'vote', vote: vs.value || g.votes[0].id }]); done('НАЧАТО'); })] :
      h('p', { class: 'hint', text: 'Голосования задаются в редакторе (вкладка «Сеть и события»).' }), res));

  }
  function pVars(box) {
    var g = P.game;
    // П13 (Т4-3): общие переменные терминала и телефонов
    if ((g.shared || []).some(function (v) { return !v.personal; })) {
      var vals = SG.sharedValues(g, varsNow());
      box.appendChild(card('ОБЩИЕ ПЕРЕМЕННЫЕ', g.shared.filter(function (v) { return !v.personal; }).map(function (v) {
        var inp = h('input', { type: 'text', class: 'cin', value: String(vals[v.name]), 'data-var': v.name });
        var isNum = typeof v.value === 'number';
        return h('div', { class: 'shared-var' },
          h('div', { text: (v.label || v.name) + ' ($' + v.name + '): ' + fmtVar(vals[v.name]) }),
          h('div', { class: 'row2' }, inp,
            btn('Записать', function () { if (!need()) return; P.doActions([{ type: 'term', name: v.name, value: SG.termValue(inp.value) }]); done(); }, 'dim')),
          isNum ? h('div', { class: 'row2' },
            btn('−1', function () { if (!need()) return; P.doActions([{ type: 'term', name: v.name, op: 'add', value: -1 }]); done(); }, 'dim'),
            btn('+1', function () { if (!need()) return; P.doActions([{ type: 'term', name: v.name, op: 'add', value: 1 }]); done(); }, 'dim')) : null);
      }), h('p', { class: 'hint', text: 'Видят и меняют терминал, коды телефонов и пульт. В текстах блоков, ответов и уведомлений — {{имя}}. Правила «общая переменная» — в редакторе («Сеть и события» → «Правила»).' })));
    }

    // П20 (Т17-1 А): личные переменные — таблица «персонаж × переменная» (значение у центра, Т17-2 А: и у тех, кто не в сети),
    // окна «за N мин» — в той же ячейке; «выбранным» −1 / +1 / записать; журнал последних 50 изменений (Т17-3 Б)
    var pvs = (g.shared || []).filter(function (v) { return v.personal; });
    if (pvs.length) box.appendChild(personalCard(g, pvs));

    // автоматика и терминал
    var auto = Net.state.auto !== false;
    var tn = h('input', { type: 'text', class: 'cin term-name', value: form.term, placeholder: 'переменная' });
    var tv = h('input', { type: 'text', class: 'cin', value: form.termv, placeholder: 'значение' });
    tn.addEventListener('input', function () { form.term = tn.value; });
    tv.addEventListener('input', function () { form.termv = tv.value; });
    box.appendChild(card('АВТОМАТИКА И ТЕРМИНАЛ',
      h('p', { text: 'Правила, таймеры и повторы (голосования) — ' + (auto ? 'РАБОТАЮТ' : 'ВЫКЛЮЧЕНЫ') }),
      h('div', { class: 'row2' },
        btn(auto ? 'Выключить автоматику' : 'Включить автоматику', function () { if (!need()) return; Net.set('auto', !auto); setTimeout(render, 300); }, auto ? 'dim' : ''),
        btn('Отправить правила заново', function () { if (!need()) return; Net.send({ t: 'rules', ver: 'manual-' + Date.now(), list: SG.centerRules(g) }); done(); }, 'dim')),
      h('div', { class: 'row2' }, tn, tv),
      btn('Записать в терминал', function () { if (!need() || !form.term) return; P.doActions([{ type: 'term', name: form.term.replace(/^\$/, ''), value: SG.termValue(form.termv) }]); done(); }, 'dim'),
      h('p', { class: 'hint', text: 'Терминал (Twine СИГНАЛЫ, движок 28+) запишет переменную сразу; без связи — когда подключится. Число пишется числом, «да»/«нет» (true/false) — включено/выключено, остальное — текстом.' })));

    box.appendChild(card('СБРОС ЦЕНТРА',
      h('p', { class: 'hint', text: 'Перед новой игрой: стирает переписку, общее состояние, счёт выдач (ящики, ампулы) и голоса. Правила останутся.' }),
      btn('Сбросить центр', function () {
        if (!need()) return;
        P.dialog({ title: 'СБРОСИТЬ ЦЕНТР?', warn: true, text: 'Переписка, состояние и счёт выдач будут стёрты на центре.', buttons: [
          { label: 'Сбросить', cls: 'warn', fn: function () { Net.send({ t: 'admin', op: 'reset' }); done('ЦЕНТР СБРОШЕН'); } }, { label: 'Отмена', cls: 'dim' }] });
      }, 'warn')));
  }

  /* Сообщение центра одной строкой: кто, кому, что («ПЕРЕПИСКА», лента ноутбука). */
  P.msgLine = function (o) {
    if (o.kind === 'act') { var da = new Date((o.at || Date.now()) - Net.offset); return { at: o.at, hm: ('0' + da.getHours()).slice(-2) + ':' + ('0' + da.getMinutes()).slice(-2), who: P.actBy((o.body || {}).by), to: '', text: (o.body || {}).n || '' }; }
    var b = o.body || {}, f = o.from || {};
    var who = f.role === 'center' ? 'ЦЕНТР' : f.role === 'terminal' ? 'ТЕРМИНАЛ' :
      f.role === 'master' && !f.acc ? (b.sys ? 'СИСТЕМА' : b.as ? b.as.name : 'МАСТЕР') + ' (мастер)' :
      f.role === 'master' && b.as ? b.as.name + ' (мастер)' : accName(f.acc) + (b.anon ? ' (анонимно)' : '');
    var d = new Date((o.at || Date.now()) - Net.offset);
    var text = o.kind === 'chat' ? (b.grp && b.grp.name ? '[«' + b.grp.name + '»' + (b.made ? ' создан' : '') + '] ' : '') + (b.photo ? '[снимок] ' : '') + (b.text || '') :   // П43: свой чат
      o.kind === 'notify' ? '[уведомление] ' + [b.title, b.text].filter(Boolean).join(': ') :
      o.kind === 'event' ? '[событие] ' + b.name : o.kind === 'reveal' ? '[раскрыт файл] «' + (b.title || b.id || '') + '»' + (b.auto ? ' — сразу после прочтения' : '') : o.kind === 'report' ? '[ЗАМЕТКА ТЕСТИРОВЩИКА] ' + ((b.report || {}).name || '') + ' · ' + ((b.report || {}).build || '') + '\n' + (b.text || '') :
      o.kind === 'spylog' ? '[перехват] → ' + accName(b.target) + (b.src ? ' (на деле ' + accName(b.src) + ')' : '') + ' — ' + (b.kind || '') + ', ' + Math.floor((b.sec || 0) / 60) + ' мин ' + ((b.sec || 0) % 60) + ' с' + ({ cut: ', прервали', heat: ', перегрев', lost: ', сбой', firewall: ', заслонка' }[b.why] || '') + (b.temp ? ' (временный)' : '') :
      o.kind === 'deplog' ? '[зависимость] ' + ((SG.byId(P.game.deps || [], b.dep) || {}).name || '?') + ' — ' + (b.what || '') :
      o.kind === 'dose' || o.kind === 'issue' ? '[' + (o.kind === 'issue' || b.cab ? 'выдано из шкафчика' : 'передано') + '] ' + ((SG.byId(P.game.res || [], b.res) || {}).name || '?') + (b.who ? ' → ' + b.who : '') + (b.stolen ? ' (краденое)' : '') :
      o.kind === 'item' ? '[предмет] «' + ((SG.byId(P.game.apps, b.app) || {}).name || '?') + '» — ' + ({ give: 'передан' + (b.pay ? ' в обмен' : ''), offer: 'предложен обмен', yes: 'согласен', no: 'отказ' }[b.op] || '') :
      o.kind === 'extra' ? (b.note ? '[МАСТЕРУ] ' + (b.name ? b.name + ': ' : '') : '[ВНЕ ИГРЫ] ') + (b.text || '') :
      o.kind === 'new' ? '[новое] «' + (b.label || '') + '»' + (b.code ? ' · код ' + b.code : '') + (b.note ? ' (' + b.note + ')' : '') :
      o.kind === 'game' ? '[мини-игра] ' + (b.name || '') + ': ' + (b.fork ? 'исход «' + (b.branchName || '') + '»' : (b.res === 'ok' ? 'УСПЕХ' : 'ПРОВАЛ') + (b.branches && b.branches.length ? ' («' + b.branches.join('», «') + '»)' : '')) :
      '[итог голосования] ' + (b.id || '');
    return { at: o.at, hm: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), who: who, to: dest(o.to), text: text };
  };

  /* ---------- ПЕРЕПИСКА ---------- */
  // П-40: мастер пишет от имени «Руководителя» (по умолчанию), «Системы» или любого персонажа; можно отложить (П-43)
  var sysTo = [], asWho = '@boss', inMin = 0, draft = '';
  function chatCfg() { return P.game.chat || SG.DEFAULT_CHAT; }
  function pLog(box) {
    var g = P.game;
    var tx = h('textarea', { class: 'cin', rows: 2, value: draft, placeholder: 'Текст сообщения' });
    tx.addEventListener('input', function () { draft = tx.value; });
    var ws = sel([['@boss', chatCfg().master + ' (мастер)'], ['@sys', 'Система (канал «СИСТЕМА»)']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; }))
      .concat([['@anon', chatCfg().anon + ' (анонимно)']]), asWho);
    ws.id = 'clog-as';
    ws.addEventListener('change', function () { asWho = ws.value; });
    var mi = h('input', { type: 'number', class: 'cin', id: 'clog-min', min: 0, max: 240, value: inMin || '', placeholder: '0 — сразу' });
    mi.addEventListener('input', function () { inMin = Math.max(0, Math.min(240, Math.round(+mi.value) || 0)); });
    tx.id = 'clog-text';
    box.appendChild(card('СООБЩЕНИЕ', h('label', { class: 'field' }, 'От имени', ws), tx,
      h('div', { class: 'field', text: 'Кому (личное) — или никого: в общий канал' }), whoPicker(sysTo),
      h('label', { class: 'field' }, 'Отправить через, минут', mi),
      h('button', { class: 'btn', id: 'clog-send', text: 'Отправить', on: { click: function () {
        if (!need() || !tx.value.trim()) return;
        var body = { text: tx.value.trim() };
        if (asWho === '@sys') body.sys = true;
        else if (asWho === '@anon') body.anon = true;
        else {
          body.as = { acc: asWho, name: accName(asWho) };
          var col = P.sendHex(asWho);   // закреплённый цвет персонажа виден и в сообщениях «от его имени» (П-51)
          if (col) body.color = col;
        }
        asAct('СООБЩЕНИЕ · от: ' + ws.options[ws.selectedIndex].textContent + ' · ' + (sysTo.length ? sysTo.map(accName).join(', ') : 'в общий канал'), function () {
          Net.msg(to(sysTo), 'chat', body, inMin ? { at: Net.now() + inMin * 60000 } : null);
        });
        tx.value = draft = '';
        done(inMin ? 'ОТПРАВИТСЯ ЧЕРЕЗ ' + inMin + ' МИН' : null);
        setTimeout(render, 400);
      } } }),
      h('p', { class: 'hint', text: 'Меняется только имя отправителя: в чужой аккаунт входить не нужно. «Система» — в канал «СИСТЕМА».' })));

    noticeCard(box);
    // отложенные сообщения на центре: мастер может удалить
    var later = (Net.later || []).slice().sort(function (a, b) { return a.at - b.at; });
    box.appendChild(card('ОТЛОЖЕННЫЕ (' + later.length + ')', h('div', { id: 'clog-later' }, later.length ? later.map(function (x) {
      var b = x.body || {}, f = x.from || {};
      var who = f.role === 'master' ? (b.sys ? 'Система' : b.as ? b.as.name : 'мастер') + ' (мастер)' : accName(f.acc) + (b.anon ? ' (анонимно)' : '');
      var d = new Date(x.at - Net.offset);
      return h('div', { class: 'cl' },
        h('div', { class: 'sm', text: '⏱ ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ' · ' + who + ' → ' + dest(x.to) }),
        h('div', { text: b.text || '' }),
        btn('Удалить', function () {
          P.dialog({ title: 'УДАЛИТЬ СООБЩЕНИЕ?', text: 'Оно не будет отправлено. У отправителя оно пропадёт из чата.', buttons: [
            { label: 'Удалить', cls: 'warn', fn: function () { Net.send({ t: 'admin', op: 'drop', id: x.id }); done('УДАЛЕНО'); } }, { label: 'Отмена', cls: 'dim' }] });
        }, 'dim'));
    }) : h('p', { class: 'hint', text: P.state.masterDev ? 'Нет.' : 'Список виден на мастерском телефоне.' }))));
    if (!P.state.masterDev) box.appendChild(h('p', { class: 'hint', text: 'Чужую переписку видит только мастерский телефон (вкладка «СЕТЬ»).' }));
    var list = h('div', { class: 'clog' });
    log.slice().reverse().forEach(function (o) {
      var x = P.msgLine(o);
      list.appendChild(h('div', { class: 'cl' + (o.kind === 'act' ? ' act' : '') }, h('div', { class: 'sm', text: x.hm + ' · ' + x.who + (x.to ? ' → ' + x.to : '') }),
        h('div', { text: x.text })));
    });
    if (!log.length) list.appendChild(h('p', { class: 'hint', text: 'Сообщений пока нет.' }));
    box.appendChild(list);
  }
})();
