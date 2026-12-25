/* СИГНАЛЫ — ЦУ-3: «Ход» — ход главы и помощь мастеру: вид пульта на телефоне (ОБЗОР → «Ход главы») и на ноутбуке (вверху «Ход»).
   Что случилось, что идёт, что придёт по часам, что ждёт условия и какого; щелчок — «почему не происходит»: чего не хватает и кнопки
   сделать вручную, каждая — с подтверждением; кто без дела — что ему можно дать. Считает SG.flow (logic.js) — из пакета (задания,
   правила, termPlan — что терминал шлёт сам) и того, что знает центр: состояние и flow из welcome (какие события были, какие правила
   сработали; docs/06, раздел 2г). Новых правил игры здесь нет: «вручную» — те же задания, события, файлы и правила пакета.
   P.flowView(куда) — списки; P.flowWhy(вид, id) — разбор; P.flowGive(персонаж) — что дать; P.flowStat() — числа для ноутбука.
   Телефон игрока отвечает пульту, есть ли у него файл и прочитан ли (живой поток fask → fans): коды открывают файлы без центра. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, info = { ev: {}, fired: {}, at: 0 };
  function isMaster() { return !!(P.state && P.state.masterDev); }

  /* ---------- что знает центр ---------- */
  Net.on('welcome', function (w) { if (w.flow) info = { ev: w.flow.ev || {}, fired: w.flow.fired || {}, at: +w.flow.at || 0 }; else info = { ev: info.ev, fired: {}, at: 0, old: true }; dirty(); });
  Net.on('flow', function (o) {
    if (o.miss) { P.sound('err'); P.consoleApi.toast('ЦЕНТР НЕ ЗНАЕТ ЭТОГО ПРАВИЛА: ПАКЕТЫ РАЗНЫЕ', true); return; }
    Object.keys(o.fired || {}).forEach(function (k) { info.fired[k] = o.fired[k]; });
    dirty();
  });
  Net.on('msg', function (o) {
    if (o.kind !== 'event' || !o.body || !o.body.name || !isMaster()) return;
    var e = info.ev[o.body.name];
    if (e && o.at <= e.at) return;   // повтор журнала после входа: центр уже посчитал
    info.ev[o.body.name] = { at: o.at, n: (e ? e.n || 0 : 0) + 1 };
    dirty();
  });
  Net.on('status', function () { dirty(); });
  Net.on('reset', function () { info = { ev: {}, fired: {}, at: Net.now() }; dirty(); });
  Net.on('state', function (k) { if (/^(chapter$|auto$|day|task|var:|inter|psydone|tripdone|tablet|room:)/.test(k)) dirty(); });
  P.flowInfo = function () { return info; };
  // нет связи — о последних минутах ничего не известно: «не сработало» не говорить
  P.flow = function () { return SG.flow(P.game, Net.state || {}, Net.up ? info : { ev: info.ev, fired: info.fired, at: 0 }, Net.now()); };

  /* ---------- телефон игрока: есть ли файл, прочитан ли ---------- */
  Net.on('live', function (o) {
    var b = o.body || {};
    if (b.k === 'fask' && P.game && P.state && !P.state.masterDev && P.acc()) {
      var m = P.mine(), f = SG.byId(P.game.blocks, b.f);
      if (!f) return;
      var tab = SG.tabletOf(P.flatState(), f), has = SG.visibleBlocks(P.game, P.flatState()).some(function (x) { return x.id === b.f; });
      Net.send({ t: 'live', to: ['role:master'], body: { k: 'fans', id: b.id, acc: P.state.account, s: tab ? 'tab' : !has ? 'no' : (m.storyRead || {})[b.f] ? 'read' : (m.seen || []).indexOf(b.f) >= 0 ? 'open' : 'has' } });
    } else if (b.k === 'fans' && ask && b.id === ask.id) { ask.r[b.acc] = b.s; askDraw(); }
  });
  var ask = null, SAY = { no: 'нет у него', has: 'пришёл, не открывал', open: 'открывал, не дочитал', read: 'прочитал', tab: 'в инфопланшете — ещё не починен' };
  function askDraw() {
    if (!ask || !ask.box) return;
    var f = SG.byId(P.game.blocks, ask.f) || {};
    ask.box.innerHTML = '';
    ask.who.forEach(function (id) {
      var on = (Net.peers || []).some(function (p) { return p.acc === id && p.online && p.role !== 'terminal'; }), s = ask.r[id];
      ask.box.appendChild(h('p', { class: 'fl-w ' + (s === 'read' ? 'go-done' : s ? 'go-now' : 'go-wait') }, U().accName(id) + ' — ' + (s ? (s === 'open' && !f.story ? 'открывал' : SAY[s]) : !on ? 'нет связи' : ask.end ? 'телефон не ответил' : 'спрашиваю…')));
    });
  }

  function U() { return P.consoleApi; }
  function h() { return P.consoleApi.h.apply(null, arguments); }

  /* ---------- «почему не происходит» ---------- */
  var trail = [];
  P.flowWhy = function (k, id, back) {
    if (!back) trail = [];
    trail.push([k, id]);
    show();
  };
  function show() {
    var k = trail[trail.length - 1][0], id = trail[trail.length - 1][1], F = P.flow(), o = F.why(k, id), box = h('div', { class: 'fl-why', 'data-why': k + ':' + id });
    ask = null;
    box.appendChild(h('p', { class: 'fl-line s-' + o.s, text: o.line }));
    function part(t, l) { if (l.length) { box.appendChild(h('h4', { text: t })); l.forEach(function (x) { box.appendChild(x); }); } }
    if (k === 'file' && o.who && Net.up) {
      ask = { id: SG.uid('fa'), f: id, who: o.who.slice(0, 12), r: {}, box: h('div', {}), end: false };
      box.appendChild(h('h4', { text: 'На телефонах' })); box.appendChild(ask.box); askDraw();
      Net.send({ t: 'live', to: ask.who.map(function (a) { return 'acc:' + a; }), body: { k: 'fask', id: ask.id, f: id } });
      (function (a) { setTimeout(function () { a.end = true; if (ask === a) askDraw(); }, 5000); })(ask);
    }
    part(o.s === 'now' ? 'Закончится, когда' : 'Чего не хватает', o.why.slice(0, 12).map(whyRow));
    if (o.why.length > 12) box.appendChild(h('p', { class: 'hint', text: 'и ещё ' + (o.why.length - 12) }));
    if (o.root) part('Всё держится на этом', [whyRow(o.root)]);
    part(o.read ? 'Когда прочтут' : o.s === 'done' ? 'Дало' : 'Что даст', o.then.slice(0, 14).map(function (t) { return h('p', { class: 'fl-w', text: t }); }));
    if (o.hid.length) box.appendChild(h('p', { class: 'hint', text: 'Служебное: ' + o.hid.slice(0, 8).join('; ') + (o.hid.length > 8 ? '…' : '') }));
    var btns = o.acts.map(function (a) { return { label: a.t, cls: a.op === 'drop' ? 'dim' : '', keep: true, fn: function () { hand(o, a); } }; });
    if (trail.length > 1) btns.push({ label: 'НАЗАД', cls: 'dim', keep: true, fn: function () { trail.pop(); show(); } });
    btns.push({ label: 'ЗАКРЫТЬ', cls: 'dim' });
    P.dialog({ title: o.t, cls: 'flowdlg', html: box, buttons: btns });
  }
  function whyRow(x) {
    var link = x.k && !trail.some(function (t) { return t[0] === x.k && t[1] === x.id; });
    return h(link ? 'button' : 'p', { class: 'fl-w go-' + x.go + (link ? ' link' : ''), type: link ? 'button' : null, text: x.t.charAt(0).toUpperCase() + x.t.slice(1), on: link ? { click: function () { P.flowWhy(x.k, x.id, true); } } : {} });
  }

  /* ---------- сделать вручную: всегда — окно «точно?» с тем, что случится ---------- */
  function sure(o, title, text, label, fn, warn) {
    P.dialog({ title: title, warn: !!warn, cls: 'flowdlg', text: text, buttons: [{ label: label, cls: warn ? 'warn' : '', fn: function () {
      if (!U().need()) return;
      P.asAct('ХОД ГЛАВЫ · ' + String(o.t).slice(0, 80) + ' · ' + label, fn);
    } }, { label: 'НАЗАД', cls: 'dim', keep: true, fn: function () { if (trail.length) show(); else P.closeTop(); } }] });
  }
  function what(o) { return o.then.length ? '\n\nСлучится: ' + o.then.slice(0, 8).join('; ') + (o.then.length > 8 ? ' и ещё ' + (o.then.length - 8) : '') + '.' : ''; }
  function pickWho(o, title, ids, all, fn) {
    P.dialog({ title: title, cls: 'flowdlg', text: o.t, buttons: (all ? [{ label: ids.length > 1 ? 'ВСЕМ, КОМУ ПОЛОЖЕНО (' + ids.length + ')' : U().accName(ids[0]), keep: true, fn: function () { fn(ids); } }] : []).concat(ids.length > 1 || !all ? ids.map(function (id) {
      return { label: U().accName(id) + (SG.dayEnded(Net.state || {}, id, P.flow().n) ? ' (конец дня)' : ''), cls: all ? 'dim' : '', keep: true, fn: function () { fn([id]); } };
    }) : [], [{ label: 'НАЗАД', cls: 'dim', keep: true, fn: function () { if (trail.length) show(); else P.closeTop(); } }]) });
  }
  function names(ids) { return ids.map(U().accName).join(', '); }
  function hand(o, a, who) {
    var g = P.game, t = a.op !== 'event' && o.k === 'task' ? SG.byId((g.tasks || []).map(SG.taskNorm), o.id) : null, warn = a.warn ? '\n\n' + a.warn : '', off = (Net.state || {}).auto === false ? '\n\nАвтоматика выключена: то, что идёт следом, само не сработает.' : '';
    if (!U().need()) return;
    if (a.op === 'open') sure(o, 'ОТКРЫТЬ ЗАДАНИЕ?', '«' + t.title + '» появится у игроков сейчас, не дожидаясь условия.' + warn, 'Открыть', function () { P.taskHand.open(t, !!a.warn); U().done('ОТКРЫТО'); }, !!a.warn);
    else if (a.op === 'opento') sure(o, 'ОТКРЫТЬ ЗАДАНИЕ?', '«' + t.title + '» — ' + (t.mode === 'one' ? 'сейчас, исполнитель: ' + names([who]) : 'откроется у всех, кому положено') + '.' + warn, 'Открыть', function () { P.taskHand.open(t, false); if (t.mode === 'one' && SG.taskCands(g, t).length > t.picks) P.taskHand.assign(t, [who]); U().done('ОТКРЫТО'); });
    else if (a.op === 'assign' && who) sure(o, 'НАЗНАЧИТЬ?', '«' + t.title + '» — ' + names([who]) + '.', 'Назначить', function () { P.taskHand.assign(t, [who]); U().done('НАЗНАЧЕНО'); });
    else if (a.op === 'assign' && t.picks > 1) { P.closeTop(); setTimeout(function () { P.consoleGo('tasks', 'ЗАДАНИЯ'); }, 40); }   // нескольких отмечают галочками
    else if (a.op === 'assign') pickWho(o, 'КОМУ?', a.who, false, function (ids) { hand(o, a, ids[0]); });
    else if (a.op === 'done') sure(o, 'ТОЧНО ВЫПОЛНЕНО?', '«' + t.title + '» — засчитать как выполненное' + (t.actions.length ? ' и выдать награду' : '') + '.' + what(o), 'Выполнено', function () { P.taskHand.done(t); U().done('ВЫПОЛНЕНО'); });
    else if (a.op === 'drop') sure(o, 'СНЯТЬ ЗАДАНИЕ?', '«' + t.title + '» пропадёт у игроков без награды; задания, которые его ждали, откроются. Отменить нельзя.', 'Снять', function () { P.taskHand.drop(t); U().done('СНЯТО'); }, true);
    else if (a.op === 'event') sure(o, 'ПРИСЛАТЬ СОБЫТИЕ?', o.t + ' (' + o.id + ').' + what(o) + warn + off, a.t, function () { Net.msg(['role:terminal'], 'event', { name: o.id, hand: true }); U().done('СДЕЛАНО'); }, true);
    else if (a.op === 'fire' && info.old) P.dialog({ title: 'ЦЕНТР СТАРОЙ СБОРКИ', warn: true, text: 'Он ещё не умеет «Сделать сейчас». Обновите приложение на телефоне мастера.' });
    else if (a.op === 'fire') {
      // правило «у каждого своё» центр знает под номером персонажа
      var ids = SG.centerRules(g).map(function (r) { return r.id; }).filter(function (x) { return x === o.id || x.indexOf(o.id + '@') === 0; });
      var fire = function (l, w) { sure(o, 'СДЕЛАТЬ СЕЙЧАС?', o.t + (w ? ' — ' + w : '') + '.' + what(o) + warn + off, a.t, function () { l.forEach(function (x) { Net.send({ t: 'admin', op: 'fire', id: x }); }); U().done('СДЕЛАНО'); }, true); };
      if (ids.length < 2) fire(ids.length ? ids : [o.id]);
      else pickWho(o, 'КОМУ?', ids.map(function (x) { return x.split('@').pop(); }), true, function (w) { fire(w.map(function (x) { return o.id + '@' + x; }), names(w)); });
    } else if (a.op === 'file') {
      var give = function (l) { sure(o, 'ОТКРЫТЬ ФАЙЛ?', '«' + o.t + '» — ' + names(l) + '. Файл придёт сразу; закрыть его потом нельзя.', 'Открыть', function () {
        var b = SG.byId(g.blocks, o.id), pr = SG.mPair(g, b);
        Net.msg(l.map(function (x) { return 'acc:' + x; }), 'open', { blocks: pr ? [pr.id, b.id] : [b.id], title: '' });
        U().done('ОТКРЫТО');
      }, true); };
      if (who) give([who]); else if (a.who.length < 2) give(a.who); else pickWho(o, 'КОМУ?', a.who, true, give);
    }
  }

  /* ---------- кому нечего делать ---------- */
  P.flowGive = function (acc) {
    trail = [];
    var F = P.flow(), l = F.give(acc), v = P.over(acc), box = h('div', { class: 'fl-why', 'data-give': acc });
    if (v.freeAt) box.appendChild(h('p', { class: 'fl-line', text: 'Без дела ' + F.dur(Net.now() - v.freeAt) + '. Можно дать из этой главы:' }));
    else box.appendChild(h('p', { class: 'fl-line', text: v.tasks.length ? 'Сейчас занят: ' + v.tasks.map(function (t) { return '«' + t.title + '»'; }).join(', ') + '.' : 'Можно дать из этой главы:' }));
    l.slice(0, 10).forEach(function (x) {
      box.appendChild(h('div', { class: 'fl-give', 'data-give-id': x.id }, h('div', {}, h('b', { text: x.t }), h('span', { text: x.sub })), h('button', { type: 'button', class: 'btn', text: x.act, on: { click: function () {
        if (x.op === 'help') { P.closeTop(); setTimeout(function () { P.extraReply(acc); }, 40); return; }
        trail = [];
        hand(Object.assign(F.why(x.k, x.id), { k: x.k, id: x.id }), { op: x.op, t: x.act }, acc);
      } } })));
    });
    if (!l.length) box.appendChild(h('p', { class: 'hint', text: 'В этой главе для него больше ничего нет: можно написать, позвать помочь другому или запустить мини-игру.' }));
    P.dialog({ title: 'ЧТО ДАТЬ: ' + U().accName(acc), cls: 'flowdlg', html: box, buttons: [
      { label: 'НАПИСАТЬ ЕМУ', cls: 'dim', fn: function () { P.extraReply(acc); } },
      (P.game.games || []).length ? { label: 'МИНИ-ИГРА…', cls: 'dim', fn: function () { if (P.deskPick) P.deskPick([acc]); P.consoleGo('tasks', 'МИНИ-ИГРЫ'); } } : null,
      { label: 'ДЕНЬ И АВТОРЕЖИМ', cls: 'dim', fn: function () { P.consoleGo('chapter', 'ДЕНЬ И АВТОРЕЖИМ'); } },
      { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
  };
  function idle() { return P.overAll().filter(function (o) { return o.flags.some(function (f) { return f.k === 'idle'; }); }); }

  /* ---------- списки ---------- */
  var view = null, tech = false, more = false, last = {}, T = 0, find = '';
  function openNow() { return !!(view && document.body.contains(view) && view.offsetParent); }
  function dirty() { clearTimeout(T); T = setTimeout(function () { if (openNow()) draw(); if (P.flowChanged) P.flowChanged(); }, 600); }
  setInterval(function () { if (openNow()) draw(); }, 10000);
  function row(F, x) {
    var time = x.at ? h('time', { text: F.hm(x.at) }) : null, sub = [].concat(x.need && !(x.hold || []).length ? [x.need] : x.cnt ? [x.cnt] : [], x.sub || []);
    return h(x.k ? 'button' : 'div', { type: x.k ? 'button' : null, class: 'fl-r' + (x.warn ? ' warn' : '') + (x.scene ? ' scene' : '') + (x.opt ? ' opt' : '') + (x.tech ? ' tech' : ''), 'data-k': x.k || null, 'data-id': x.id == null ? null : String(x.id) }, time,
      h('div', {}, h('b', { text: x.t }), x.until ? h('em', { text: 'ещё ' + F.dur(x.until - Net.now()) }) : x.live && x.at ? h('em', { class: Net.now() - x.at > 1800000 && !x.opt ? 'long' : '', text: F.dur(Net.now() - x.at) }) : null,
        sub.length ? h('span', { text: sub.slice(0, 4).join('; ') + (sub.length > 4 ? '; и ещё ' + (sub.length - 4) : '') }) : null,
        (x.gives || []).length ? h('span', { class: 'fl-gv', text: 'Даст: ' + x.gives.slice(0, 3).join('; ') + (x.gives.length > 3 ? '; и ещё ' + (x.gives.length - 3) : '') }) : null,
        (x.hold || []).slice(0, 2).map(function (y) { return h('span', { class: 'fl-h go-' + y.go, text: y.go === 'time' ? y.t.charAt(0).toUpperCase() + y.t.slice(1) : 'Ждёт: ' + y.t }); }),
        x.root ? h('span', { class: 'fl-h go-' + x.root.go, text: 'Держит: ' + x.root.t }) : null,
        x.by ? h('span', { class: 'fl-h go-time', text: 'Задание откроется само — не позже ' + F.hm(x.by) }) : null));
  }
  function put(id, nodes, empty) {
    var box = view.querySelector('[data-l="' + id + '"]'), d = document.createElement('div');
    (nodes.length ? nodes : [h('p', { class: 'hint', text: empty })]).forEach(function (x) { d.appendChild(x); });
    if (last[id] === d.innerHTML && box.firstChild) return;
    last[id] = d.innerHTML;
    var y = box.scrollTop;
    box.innerHTML = '';
    while (d.firstChild) box.appendChild(d.firstChild);
    box.scrollTop = y;
  }
  function draw() {
    if (!P.game || !view) return;
    if (!isMaster()) { view.innerHTML = ''; view.appendChild(h('p', { class: 'hint', text: 'Ход главы виден на мастерском телефоне (вкладка «СЕТЬ»).' })); return; }
    var F = P.flow(), L = F.lists(), vis = function (x) { return tech || !x.tech; }, rows = function (l) { return l.filter(vis).map(function (x) { return row(F, x); }); };
    var note = !Net.up ? 'Нет связи с центром: показано последнее, что известно.' : info.old ? 'Центр — старой сборки: что уже сработало, видно не всё. Обновите приложение на телефоне мастера.' : L.off ? 'Автоматика выключена: правила и часы главы ждут.' : L.day ? (L.hold ? 'День завершён, часы главы стоят.' : 'День завершён.') : !L.at ? 'Глава ещё не начата: часы не идут.' : '';
    put('top', [note ? h('p', { class: 'fl-note', text: note }) : null].concat(idle().map(function (o) {
      return h('button', { type: 'button', class: 'fl-idle', 'data-idle': o.id, text: o.name + ' — без дела ' + F.dur(Net.now() - o.freeAt) + '. Что дать?' });
    }), L.late.filter(vis).slice(0, 6).map(function (x) { return h('button', { type: 'button', class: 'fl-late', 'data-k': x.k, 'data-id': x.id, text: 'Не сработало' + (x.at ? ' в ' + F.hm(x.at) : '') + ': ' + x.t }); })).filter(Boolean), '');
    view.querySelector('[data-l="top"]').hidden = !(note || idle().length || L.late.some(vis));
    L.live.forEach(function (x) { x.live = true; });
    put('live', rows(L.live), 'Сейчас ничего не идёт.');
    put('soon', rows(L.soon).slice(0, 40), 'По часам до конца главы больше ничего.');
    var near = L.wait.filter(function (x) { return vis(x) && x.d === 0; }), far = L.wait.filter(function (x) { return vis(x) && x.d > 0; }), w = near.map(function (x) { return row(F, x); });
    if (far.length) w = w.concat([h('h4', { text: 'Дальше по цепочке — ' + far.length })], far.map(function (x) { return row(F, x); }));
    if (L.hand.length) w = w.concat([h('button', { type: 'button', class: 'fl-more', 'data-more': '1', text: (more ? '▾ ' : '▸ ') + 'Открывает только мастер — ' + L.hand.length })], more ? L.hand.map(function (x) { return row(F, x); }) : []);
    put('wait', w, 'Условий больше никто не ждёт.');
    put('past', rows(L.past).reverse().slice(0, 150), 'Пока ничего не случилось.');
    [['live', L.live], ['soon', L.soon], ['wait', L.wait], ['past', L.past]].forEach(function (x) { view.querySelector('[data-n="' + x[0] + '"]').textContent = String(x[1].filter(vis).length || ''); });
    if (find) found(F);
  }
  function found(F) {
    var box = view.querySelector('.fl-found'), l = find.length > 1 ? (F || P.flow()).find(find) : [], K = { task: 'задание', file: 'файл', ev: 'событие', rule: 'правило' };
    box.hidden = find.length < 2;
    box.innerHTML = '';
    l.slice(0, 12).forEach(function (x) { box.appendChild(h('button', { type: 'button', class: 'fl-r', 'data-k': x.k, 'data-id': x.id }, h('div', {}, h('b', { text: x.t }), h('span', { text: K[x.k] + (x.ch ? ' · глава ' + x.ch : '') })))); });
    if (!l.length) box.appendChild(h('p', { class: 'hint', text: 'Такого в пакете нет.' }));
  }
  P.flowView = function (box) {
    var inp = h('input', { type: 'text', class: 'cin fl-find', placeholder: 'Почему не происходит: задание, файл, событие', autocomplete: 'off', value: find }), tc = h('input', { type: 'checkbox', checked: tech });
    inp.addEventListener('input', function () { find = inp.value; found(); });
    tc.addEventListener('change', function () { tech = tc.checked; draw(); });
    function sec(id, t) { return h('section', { class: 'fl-s fl-s-' + id }, h('h3', {}, t, h('i', { 'data-n': id })), h('div', { class: 'fl-l', 'data-l': id })); }
    last = {};
    view = h('div', { class: 'flv' }, h('div', { class: 'fl-top' }, h('div', { class: 'fl-fb' }, inp, h('div', { class: 'fl-found', hidden: true })), h('label', { class: 'fl-tech' }, tc, 'служебное')),
      h('div', { class: 'fl-tp', 'data-l': 'top', hidden: true }), h('div', { class: 'fl-cols' }, sec('past', 'Случилось'), h('div', { class: 'fl-mid' }, sec('live', 'Идёт сейчас'), sec('soon', 'Придёт по часам')), sec('wait', 'Ждёт условия')));
    view.addEventListener('click', function (e) {
      var b = e.target.closest('[data-idle],[data-more],[data-k]');
      if (!b) return;
      if (b.hasAttribute('data-idle')) P.flowGive(b.getAttribute('data-idle'));
      else if (b.hasAttribute('data-more')) { more = !more; draw(); }
      else { find = inp.value = ''; view.querySelector('.fl-found').hidden = true; P.flowWhy(b.getAttribute('data-k'), b.getAttribute('data-id')); }
    });
    box.innerHTML = '';
    box.appendChild(view);
    draw();
  };
  P.flowOff = function () { view = null; };
  /* для ноутбука: сколько не сработало вовремя */
  P.flowStat = function () { return isMaster() && P.game ? { late: P.flow().lists().late.filter(function (x) { return !x.tech; }).length } : { late: 0 }; };
})();
