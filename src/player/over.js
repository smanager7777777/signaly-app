/* СИГНАЛЫ — ЦУ-1: «ОБЗОР» — карточки игроков для мастера: вкладка пульта на телефоне и главный экран программы на ноутбуке (src/desk).
   На телефоне игрока: раз в 3 с, если изменилось, — центру {t:'stat', ui: {sc — что на экране, f — непрочитанные сюжетные файлы (id),
   n — сколько их, gl — действующие сбои (id)}}; центр отдаёт это только пультам ({t:'ui'}; docs/06, раздел 2).
   На пульте: P.over(id) — всё о персонаже одним объектом (связь, заряд, задания и сколько длятся, файлы, дозы, зависимости, сбои,
   авторежим, «написал мастеру») и что требует внимания (flags); P.overCard(id) — карточка; P.overList(box) — вкладка на телефоне.
   Считает только из того, что уже есть у центра (docs/06, раздел 3): новых правил игры здесь нет. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  /* пороги внимания, минут (заряд — %) */
  var LIM = P.overLim = { bat: 20, batRed: 10, idle: 15, stuck: 30, off: 1 };

  /* ---------- телефон игрока: что на экране ---------- */
  var LAY = { view: 'ФАЙЛ', scanlay: 'СКАНЕР', camlay: 'КАМЕРА', chatview: 'ПЕРЕПИСКА', radioview: 'РАДИО', mg: 'МИНИ-ИГРА', hklay: 'ВЗЛОМ', zoom: 'КАРТИНКА', posters: 'ПЛАКАТЫ', setwin: 'НАСТРОЙКИ', dlg: 'ОКНО', first: 'ПЕРВЫЙ ВХОД', wait: 'ОЖИДАНИЕ' };
  function txt(sel) { var e = document.querySelector(sel); return e ? e.textContent.trim().slice(0, 48) : ''; }
  function screenNow() {
    var top = P.stack && P.stack.length ? P.stack[P.stack.length - 1].id : '';
    if (top) {
      var t = top === 'dlg' ? txt('#dlg-title') : top === 'view' ? txt('#view-body h2') : top === 'chatview' ? txt('#chatview-title') : top === 'mg' ? txt('#mg h2,#mg .mg-title') : '';
      return (LAY[top] || top.toUpperCase()) + (t ? ': ' + t : '');
    }
    var b = document.querySelector('#menu button.on') || document.querySelector('#tabs button.on');
    return b ? b.textContent.trim().slice(0, 48) : P.tab || '';
  }
  P.uiNow = function () {
    var f = P.unreadList ? P.unreadList() : [];
    return { sc: document.hidden ? '' : screenNow(), n: f.length, f: f.slice(0, 6).map(function (b) { return b.id; }), gl: P.activeGlitches ? P.activeGlitches().map(function (a) { return a.g.id; }) : [] };
  };
  var told = '';
  function tell() {
    if (P.preview || !P.game || !P.state || P.state.masterDev || !Net.url || !Net.up || !P.acc()) { told = ''; return; }
    var u = P.uiNow(), k = JSON.stringify(u);
    if (k === told) return;
    told = k;
    Net.send({ t: 'stat', ui: u });
  }
  setInterval(tell, 3000);
  Net.on('welcome', function () { told = ''; });

  /* ---------- кто написал мастеру (и ещё не получил ответа) ---------- */
  var wrote = {}, SEEN = 'sg-overseen' + (window.SG_SLOT ? '-' + window.SG_SLOT : ''), seen = {};
  try { seen = JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; } catch (e) { seen = {}; }
  function isMaster() { return !!(P.state && P.state.masterDev); }
  P.on('msg', function (o) {
    if (!isMaster() || !/^(extra|report|chat)$/.test(o.kind)) return;
    var b = o.body || {}, f = o.from || {}, to = o.to || [];
    if (f.role === 'master') {   // ответ персонажу (или всем в общий канал — не ответ)
      to.forEach(function (t) { var a = String(t).slice(4); if (/^acc:/.test(t) && wrote[a] && o.at >= wrote[a].at) { delete wrote[a]; changed(); } });
      return;
    }
    var acc = f.acc || b.acc;
    if (!acc || b.note || (o.kind === 'chat' && to.indexOf('acc:@boss') < 0)) return;
    if (o.at <= (seen[acc] || 0)) return;
    wrote[acc] = { at: o.at, text: String(b.text || (b.photo ? '[снимок]' : '') || 'заметка').slice(0, 120), help: !!b.help };
    changed();
  });
  P.overRead = function (acc) {
    if (!wrote[acc]) return;
    seen[acc] = wrote[acc].at;
    delete wrote[acc];
    try { localStorage.setItem(SEEN, JSON.stringify(seen)); } catch (e) { /* до перезапуска */ }
    changed();
  };
  Net.on('reset', function () { wrote = {}; changed(); });

  /* ---------- всё о персонаже ---------- */
  function min(t) { return t ? Math.max(0, Math.floor((Net.now() - t) / 60000)) : 0; }
  function chNow() { var c = (Net.state || {}).chapter; return (c && c.n) || (P.state && P.state.chapter) || 1; }
  function closedAt(v) { return v && (v.st === 'done' || v.st === 'drop') ? +v.at || 0 : 0; }
  P.over = function (id) {
    var g = P.game, s = Net.state || {}, ch = chNow(), a = SG.byId(g.accounts, id), c = s.chapter || {};
    var ps = (Net.peers || []).filter(function (p) { return p.acc === id && p.role !== 'terminal'; });
    var p = ps.filter(function (x) { return x.online; })[0] || ps.sort(function (x, y) { return (y.last || 0) - (x.last || 0); })[0] || null;
    var o = { id: id, num: a.num || '', name: a.name || '?', prof: a.profession || '', on: !!(p && p.online), ever: !!p, last: p ? +p.last || 0 : 0, bat: p && p.bat && p.bat.l >= 0 ? p.bat : null,
      hands: p && p.hands ? (p.hands.lock ? 'экран погашен' : p.hands.on ? 'в руках' : 'лежит') : '', ui: (p && p.ui) || null, dev: p ? p.dev : '',
      tasks: [], wait: [], offer: [], doneAt: 0, flags: [], auto: SG.taskAuto(s, id), ended: SG.dayEnded(s, id, ch), wrote: wrote[id] || null };
    (g.tasks || []).map(SG.taskNorm).forEach(function (t) {
      var st = SG.taskStatus(g, t, id, s, ch), d = closedAt(s[SG.taskKey(t.id, t.mode === 'each' ? id : '')]);
      if (st === 'done') { o.doneAt = Math.max(o.doneAt, d); return; }
      if (st === 'now') o.tasks.push({ id: t.id, title: t.title, at: SG.taskSince(g, t, s, id), opt: !!t.opt });
      else if (st === 'offer') o.offer.push(t.title);
      else if (st === 'wait') o.wait.push(t.title);
    });
    o.tasks.sort(function (x, y) { return x.opt === y.opt ? x.at - y.at : x.opt ? 1 : -1; });
    var lf = s['dayleft:' + id];
    o.files = o.ui ? +o.ui.n || 0 : null;
    o.fileNames = o.ui ? (o.ui.f || []).map(function (x) { var b = SG.byId(g.blocks, x); return b ? b.title : x; }) : [];
    o.left = lf && lf.ch === ch ? lf : null;
    o.gl = o.ui ? (o.ui.gl || []).map(function (x) { var y = SG.byId(g.glitches || [], x); return y ? y.name : x; }) : [];
    var tk = s['take:' + id];
    o.dose = tk ? { name: (SG.byId(g.res || [], tk.res) || {}).name || tk.res, at: +tk.at || 0, stolen: !!tk.stolen } : null;
    o.issued = +s['issued:' + id] || 0;
    o.deps = (g.deps || []).filter(function (d) { return d.acc === id; }).map(function (d) { var v = s['dep:' + d.id]; return { name: d.name, lv: (v && +v.lv) || 0, at: (v && +v.at) || 0 }; });
    // без дела: своих открытых заданий нет и читать нечего; с какого времени — «ОЖИДАЙТЕ», «все дела сделаны» или последнее закрытое
    var rw = s['rest:' + id], id0 = s['idle:' + id], day = !s['daydone:' + ch] && !SG.interNow(s, ch) && !s['interdone:' + ch];
    if (c.at && day && o.on && !o.tasks.length && !o.offer.length && !o.files && !o.auto && !o.ended) {
      o.freeAt = Math.max(+c.at || 0, o.doneAt, rw && rw.ch === ch ? +rw.at || 0 : id0 && id0.ch === ch ? +id0.at || 0 : 0);
    }
    /* ---------- внимание ---------- */
    function flag(k, lv, t) { o.flags.push({ k: k, lv: lv, t: t }); }
    if (o.wrote) flag('wrote', o.wrote.help ? 2 : 1, (o.wrote.help ? 'НУЖЕН МАСТЕР' : 'НАПИСАЛ МАСТЕРУ') + ' · ' + dur(o.wrote.at));
    if (!o.auto) {
      if (!o.on && o.ever && Net.now() - o.last > LIM.off * 60000) flag('off', 2, 'НЕТ СВЯЗИ ' + dur(o.last));
      else if (!o.on) flag('off', 1, o.ever ? 'СВЯЗЬ ПРОПАЛА' : 'НЕ ВХОДИЛ');
      if (o.bat && !o.bat.c && o.bat.l < LIM.bat) flag('bat', o.bat.l < LIM.batRed ? 2 : 1, 'ЗАРЯД ' + o.bat.l + ' %');
      if (o.freeAt && min(o.freeAt) >= LIM.idle) flag('idle', 1, 'БЕЗ ДЕЛА ' + dur(o.freeAt));
      if (o.on && o.wait.length && !o.tasks.length) flag('wait', 1, 'ЖДЁТ НАЗНАЧЕНИЯ');
      var main = o.tasks.filter(function (t) { return !t.opt; })[0];
      if (day && main && main.at && min(main.at) >= LIM.stuck) flag('stuck', 1, 'ДОЛГО НА ОДНОМ ДЕЛЕ');
      if (o.deps.some(function (d) { return d.lv >= 3; })) flag('dep', 1, 'ПИК ЗАВИСИМОСТИ');
    }
    o.lv = o.flags.reduce(function (m, f) { return Math.max(m, f.lv); }, 0);
    return o;
  };
  P.overAll = function () { return P.game && P.state ? P.game.accounts.map(function (a) { return P.over(a.id); }) : []; };
  /* задания главы, у которых ещё нет исполнителя: ждут назначения */
  P.overWaiting = function () {
    var g = P.game, s = Net.state || {}, ch = chNow();
    return (g.tasks || []).map(SG.taskNorm).filter(function (t) {
      return t.mode === 'one' && SG.taskIn(t, ch) && !SG.isTaskClosed(s[SG.taskKey(t.id)]) && SG.taskIsOpen(g, t, s, '') && !SG.taskAssignees(g, t, s).length;
    });
  };

  /* ---------- карточка ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function dur(t) { var m = min(t); return m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'; }
  var LV = ['', 'тяга', 'сильная тяга', 'ПИК'];
  P.overCard = function (id) {
    var o = P.over(id), c = el('div', 'ovc lv' + o.lv + (o.on ? ' on' : '') + (o.auto ? ' auto' : ''));
    c.setAttribute('data-acc', id);
    var h = el('div', 'ov-h');
    h.appendChild(el('i', 'ov-dot'));
    h.appendChild(el('b', 'ov-n', (o.num ? o.num + ' · ' : '') + o.name));
    if (o.bat) h.appendChild(el('span', 'ov-bat' + (!o.bat.c && o.bat.l < LIM.bat ? ' low' : ''), (o.bat.c ? '⚡' : '') + o.bat.l + '%'));
    c.appendChild(h);
    c.appendChild(el('div', 'ov-p', [o.prof && o.name.indexOf(o.prof) < 0 ? o.prof : '', !o.ever ? 'не входил' : o.on ? o.hands || 'на связи' : 'нет связи ' + dur(o.last)].filter(Boolean).join(' · ')));
    if (o.on && o.ui && o.ui.sc) { var sc = el('div', 'ov-p ov-sc', 'на экране: ' + o.ui.sc); sc.setAttribute('data-scr', id); sc.title = 'Показать экран'; c.appendChild(sc); }
    var fl = el('div', 'ov-f');
    o.flags.forEach(function (f) {
      var x = el('button', 'ov-fl lv' + f.lv, f.t);
      x.type = 'button';
      x.setAttribute('data-flag', f.k);
      fl.appendChild(x);
    });
    if (o.auto) fl.appendChild(el('span', 'ov-fl au', 'АВТОРЕЖИМ'));
    if (o.ended) fl.appendChild(el('span', 'ov-fl au', 'КОНЕЦ ДНЯ'));
    c.appendChild(fl);
    if (o.wrote) c.appendChild(el('div', 'ov-w', '«' + o.wrote.text + '»'));
    var t = el('div', 'ov-t');
    if (o.tasks.length) o.tasks.slice(0, 3).forEach(function (x, i) {
      var r = el('div', 'ov-tk' + (i ? ' more' : '') + (x.opt ? ' opt' : ''));
      r.appendChild(el('span', '', x.title));
      if (x.at) r.appendChild(el('em', '', dur(x.at)));
      t.appendChild(r);
    });
    else t.appendChild(el('div', 'ov-tk none', o.offer.length ? 'Решает: «' + o.offer[0] + '»' : o.wait.length ? 'Кандидат: «' + o.wait[0] + '»' : o.auto ? 'Играет система' : o.ended ? 'День завершён' : o.files ? 'Читает файлы' : o.freeAt && min(o.freeAt) < LIM.idle ? 'Свободен' + (min(o.freeAt) ? ' ' + dur(o.freeAt) : '') : 'Заданий нет'));
    if (o.tasks.length > 3) t.appendChild(el('div', 'ov-tk more', 'ещё ' + (o.tasks.length - 3)));
    c.appendChild(t);
    var b = el('div', 'ov-b');
    function bit(cls, text, tip) { var x = el('span', cls, text); if (tip) x.title = tip; b.appendChild(x); }
    bit('ov-files' + (o.files ? ' has' : ''), 'не прочитано: ' + (o.files == null ? '?' : o.files), o.fileNames.join('\n'));
    if (o.fileNames.length) bit('ov-fn', o.fileNames.slice(0, 2).map(function (x) { return '«' + x + '»'; }).join(', ') + (o.files > 2 ? '…' : ''));
    if (o.dose || o.issued) bit('ov-dose', (o.dose ? 'принял ' + o.dose.name + ' ' + dur(o.dose.at) + ' назад' + (o.dose.stolen ? ' (украдено)' : '') : 'не принимал') + (o.issued ? ' · выдано ' + o.issued : ''));
    o.deps.filter(function (d) { return d.lv; }).forEach(function (d) { bit('ov-dep d' + d.lv, d.name + ': ' + LV[d.lv] + ' ' + dur(d.at)); });
    if (o.gl.length) bit('ov-gl', '⚠ ' + o.gl.join(', '));
    c.appendChild(b);
    return c;
  };

  /* ---------- вкладка ОБЗОР на телефоне мастера ---------- */
  var box = null, T = 0;
  var mode = 'cards';   // ЦУ-2: вместо карточек — экраны телефонов (screen.js); ЦУ-3: ход главы (flow.js)
  function openTab() { return box && document.body.contains(box); }
  function changed() { clearTimeout(T); T = setTimeout(function () { if (openTab()) draw(); if (P.overChanged) P.overChanged(); }, 250); }
  P.overDirty = changed;
  function draw() {
    var w = P.overWaiting(), U = P.consoleApi;
    if (mode === 'scr' && box.querySelector('.sw')) return;   // окна обновляет сам screen.js
    if (mode === 'flow' && box.querySelector('.flv')) return;   // списки обновляет сам flow.js
    box.innerHTML = '';
    if (!isMaster()) { box.appendChild(U.h('p', { class: 'hint', text: 'Обзор виден на мастерском телефоне (вкладка «СЕТЬ»).' })); return; }
    box.appendChild(U.h('div', { class: 'ov-mode' }, [['Карточки', 'cards'], ['Экраны', 'scr'], ['Ход главы', 'flow']].map(function (x) {
      return U.h('button', { type: 'button', class: mode === x[1] ? 'on' : '', 'data-m': x[1], text: x[0], on: { click: function () { setMode(x[1]); } } });
    })));
    var gr = el('div', '');
    if (mode !== 'cards') box.appendChild(gr);
    if (mode === 'scr') { P.screens.grid(gr, P.screenBig); return; }
    if (mode === 'flow') { P.flowView(gr); return; }
    if (w.length) box.appendChild(U.h('button', { class: 'btn ov-wait', text: 'ЖДУТ НАЗНАЧЕНИЯ: ' + w.length, on: { click: function () { P.consoleGo('tasks', 'ЗАДАНИЯ'); } } }));
    var lt = P.lightSum && P.lightSum();   // С3-2: лента без связи, перехвачена, аварийный свет
    if (lt && lt.lv) box.appendChild(U.h('button', { class: 'btn ov-wait ov-light', text: 'СВЕТ. ' + lt.long + '.', on: { click: function () { P.consoleGo('effects', 'СВЕТ'); } } }));
    var as = P.assistSum && P.assistSum();   // С3-5: похоже на беду, ассистент не знает ответа, вопросы стоят
    if (as) box.appendChild(U.h('button', { class: 'btn ov-wait ov-light', text: 'АССИСТЕНТ. ' + as.long + '.', on: { click: function () { P.consoleGo('effects', 'АССИСТЕНТ'); } } }));
    P.overAll().sort(function (a, b) { return b.lv - a.lv; }).forEach(function (o) { box.appendChild(P.overCard(o.id)); });
  }
  function setMode(m) { mode = m; if (box) box.innerHTML = ''; P.screens.gridOff(); P.flowOff(); draw(); }
  /* ход главы: на ноутбуке — вид «Ход», на телефоне — ОБЗОР → «Ход главы» */
  P.flowGo = function () { if (P.deskMode) P.deskMode('flow'); else { mode = 'flow'; P.consoleGo('over'); } };
  P.overList = function (b) {
    box = document.createElement('div');
    box.className = 'ov-list';
    box.addEventListener('click', function (e) {
      var f = e.target.closest('[data-flag]'), c = e.target.closest('.ovc');
      if (f && c) P.overFlag(c.getAttribute('data-acc'), f.getAttribute('data-flag'));
      else if (c && e.target.closest('[data-scr]')) P.screenBig(c.getAttribute('data-acc'));
    });
    b.appendChild(box);
    draw();
  };
  /* нажали на пометку внимания: написал — ответить или отметить прочитанным; остальное — туда, где это решают */
  P.overFlag = function (acc, k) {
    if (k === 'wrote') {
      var w = wrote[acc], n = P.consoleApi.accName(acc);
      if (w) P.dialog({ title: n, warn: w.help, text: w.text, buttons: [{ label: 'ОТВЕТИТЬ', fn: function () { P.extraReply(acc); } }, { label: 'ПРОЧИТАНО', cls: 'dim', fn: function () { P.overRead(acc); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
    } else if (k === 'wait' || k === 'stuck') P.consoleGo('tasks', 'ЗАДАНИЯ');
    else if (k === 'idle') P.flowGive(acc);
    else if (k === 'dep') P.consoleGo('tasks', 'ЗАВИСИМОСТИ');
    else P.consoleGo('phones', 'ТЕЛЕФОНЫ');
  };
  ['peers', 'ui', 'welcome', 'status'].forEach(function (k) { Net.on(k, changed); });
  Net.on('state', function (k) { if (/^(chapter$|task|idle:|rest:|auto:|day|dep:|take:|issued:|inter)/.test(k)) changed(); });
  setInterval(function () { if (openTab() || P.overChanged) changed(); }, 15000);
})();
