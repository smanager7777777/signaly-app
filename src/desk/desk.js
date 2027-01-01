/* СИГНАЛЫ — ЦУ-1: центр управления мастера на ноутбуке (программа для Windows — папка desk/, страница — dist/desk/index.html).
   Это то же приложение игрока с window.SG_DESK: пульт — master.js (он справа, со всеми вкладками телефона), карточки — over.js,
   сеть — net.js (роль «мастер», имя «Ноутбук мастера»; центр ищет window.sgDesk.find). Здесь — только широкая раскладка: вход
   мастерским кодом, шапка (глава, время, что идёт), восемь карточек, терминал, лента событий, общие кнопки и выбор «Кому».
   Щелчок по карточке — персонаж отмечен во всех «Кому» пульта, в «Заданиях» — только его; ещё щелчок или «ВСЕМ» — снять.
   Игру ноутбук не держит: закрыли — центр на телефоне мастера ведёт её дальше. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$, U = P.consoleApi, h = U.h;
  Net.strict = true;
  document.body.classList.add('desk');

  /* ---------- разметка ---------- */
  var root = h('section', { id: 'desk', hidden: true },
    h('header', { id: 'dk-head' },
      h('div', { class: 'dk-ch' }, h('b', { id: 'dk-chap' }), h('span', { id: 'dk-time' }), h('i', { id: 'dk-bar' }, h('i', {}))),
      h('div', { id: 'dk-mode' }, [['cards', 'Обзор'], ['scr', 'Экраны'], ['flow', 'Ход']].map(function (x) { return h('button', { type: 'button', 'data-m': x[0], class: x[0] === 'cards' ? 'on' : '', text: x[1], on: { click: function () { setMode(x[0]); } } }); })),
      h('div', { id: 'dk-on' }),
      h('div', { class: 'dk-net' }, h('button', { type: 'button', id: 'dk-link', title: 'Связь с центром' }), h('span', { id: 'dk-ph' }), h('span', { id: 'dk-term' }), h('button', { type: 'button', id: 'dk-light', hidden: true }), h('time', { id: 'dk-clock' }))),
    h('div', { id: 'dk-main' },
      h('div', { id: 'dk-warn', hidden: true }),
      h('div', { id: 'dk-cards' }),
      h('div', { id: 'dk-scr' }), h('div', { id: 'dk-big' }), h('div', { id: 'dk-flow' }),
      h('nav', { id: 'dk-btns' }),
      h('div', { id: 'dk-low' },
        h('section', { id: 'dk-feed' }, h('div', { class: 'dk-t' }, h('b', { text: 'ЛЕНТА' }), h('span', { id: 'dk-flt' })), h('div', { id: 'dk-list' })),
        h('section', { id: 'dk-tbox' }, h('div', { class: 'dk-t' }, h('b', { text: 'ТЕРМИНАЛ' }), h('span', { id: 'dk-tst' })), h('div', { id: 'dk-tinfo' })))),
    h('aside', { id: 'dk-side' }, h('div', { id: 'dk-who' })));
  $('app').appendChild(root);
  $('dk-side').appendChild($('console'));
  $('console').classList.add('on');   // открыт всегда и не слой (P.stack): «назад» и Esc его не закроют

  /* ---------- вход: мастерский код ---------- */
  var code = h('input', { type: 'password', class: 'cin', id: 'dk-code', autocomplete: 'off', placeholder: 'Мастерский код' });
  var addr = h('input', { type: 'text', class: 'cin', id: 'dk-addr', autocomplete: 'off', placeholder: 'найти самому' });
  var bad = h('p', { class: 'warn', id: 'dk-bad', hidden: true, text: 'Код не подходит к этому пакету.' });
  var login = h('form', { id: 'dk-login', hidden: true },
    h('h1', { text: 'Центр управления' }), h('p', { id: 'dk-pack' }), code, bad,
    h('label', { class: 'field' }, 'Адрес центра', addr),
    h('p', { class: 'hint', text: 'Ноутбук — в той же сети Wi-Fi, что и телефон мастера. Пустой адрес — центр найдётся сам.' }),
    h('button', { class: 'btn', id: 'dk-in', type: 'submit', text: 'Войти' }),
    h('button', { class: 'btn dim', id: 'dk-other', type: 'button', text: 'Загрузить другой пакет', on: { click: function () { $('file').click(); } } }));
  $('app').appendChild(login);
  $('boot-hint').textContent = 'Тот же файл .sgpack, что на телефонах';
  login.addEventListener('submit', function (e) {
    e.preventDefault();
    var want = SG.norm(P.game.masterCode);
    if (want && SG.norm(code.value) !== want) { bad.hidden = false; code.select(); P.sound('err'); return; }
    code.value = ''; bad.hidden = true;
    enter(addr.value.trim());
  });
  function enter(a) {
    var st = P.state, n = st.net;
    P.deskIn = true;
    st.masterDev = true;
    st.account = null;
    // переписку и события центр отдаёт заново (последние 400): лента и карточки собираются и после перезапуска
    st.net = { url: a ? P.netUrl(a) : n && n.manual ? Net.AUTO : (n && n.url) || Net.AUTO, epoch: null, seq: 0, manual: !!a };
    Net.epoch = null; Net.seq = 0;
    P.save();
    P.startNet();
    P.route();
    P.console();
    paint();
  }
  /* «Найти центр»: забыть адрес и искать во всех сетях ноутбука */
  P.findCenter = function () {
    var n = P.state.net || {};
    P.state.net = { url: Net.AUTO, epoch: n.epoch || Net.epoch, seq: n.seq || 0 };
    P.save();
    P.startNet();
    P.netStatus();
  };
  P.on('route', function () {
    var g = P.game, on = !!(g && P.deskIn);
    root.hidden = !on;
    login.hidden = !g || on;
    if (!g) return;
    $('dk-pack').textContent = '«' + (g.title || 'СИГНАЛЫ') + '», версия ' + g.version;
    var n = P.state.net;
    if (!on) { if (n && n.manual && n.url) addr.value = n.url.replace(/^ws:\/\//, ''); setTimeout(function () { code.focus(); }, 50); }
    else { P.console(); paint(); if (mode !== 'cards') setMode(mode); }
  });

  /* ---------- «Кому»: выбранные персонажи ---------- */
  var pick = [];
  function setPick(ids) {
    var g = P.game;
    pick = ids.filter(function (id) { return SG.byId(g.accounts, id); });
    P.consolePick(pick);
    whoLine(); cards(); feed();
  }
  P.deskPick = setPick;
  function whoLine() {
    var w = $('dk-who');
    w.innerHTML = '';
    w.appendChild(h('span', { text: 'Кому:' }));
    if (!pick.length) { w.appendChild(h('b', { text: 'всем' })); w.appendChild(h('em', { text: 'щелчок по карточке — только этому игроку' })); return; }
    pick.forEach(function (id) { w.appendChild(h('button', { type: 'button', class: 'dk-p', title: 'Убрать', text: U.accName(id) + ' ✕', on: { click: function () { setPick(pick.filter(function (x) { return x !== id; })); } } })); });
    w.appendChild(h('button', { type: 'button', class: 'dk-p all', id: 'dk-all', text: 'ВСЕМ', on: { click: function () { setPick([]); } } }));
  }

  /* ---------- карточки ---------- */
  var was = {};
  function cards() {
    if (!P.deskIn || !P.game) return;
    var box = $('dk-cards'), ids = P.game.accounts.map(function (a) { return a.id; });
    if (box.children.length !== ids.length) { box.innerHTML = ''; was = {}; ids.forEach(function () { box.appendChild(h('div', {})); }); }
    box.className = ids.length > 8 ? 'many' : '';
    ids.forEach(function (id, i) {
      var c = P.overCard(id);
      if (pick.indexOf(id) >= 0) c.classList.add('picked');
      var t = c.outerHTML;
      if (was[id] === t) return;
      was[id] = t;
      box.replaceChild(c, box.children[i]);
    });
  }
  // pointerdown: карточка перерисовывается и между нажатием и отпусканием — щелчок бы пропал
  $('dk-cards').addEventListener('pointerdown', function (e) {
    if (e.button) return;
    var c = e.target.closest('.ovc'), f = e.target.closest('[data-flag]');
    if (!c) return;
    if (e.target.closest('[data-scr]')) { setMode('scr'); bigOn(c.getAttribute('data-acc')); return; }
    var id = c.getAttribute('data-acc'), k = f && f.getAttribute('data-flag');
    if (f) { if (k !== 'wrote') setPick([id]); setTimeout(function () { P.overFlag(id, k); }, 0); return; }
    setPick(pick.indexOf(id) >= 0 ? pick.filter(function (x) { return x !== id; }) : e.ctrlKey || e.shiftKey ? pick.concat([id]) : [id]);
  });

  /* ---------- ЦУ-2: экраны телефонов (screen.js) ----------
     Вместо карточек — восемь маленьких окон; щелчок — крупное справа, и «Кому» — этот игрок; ещё щелчок, ✕ или Esc — закрыть. */
  var mode = 'cards';
  function setMode(m) {
    var was = P.screens.who();
    mode = m;
    $('dk-main').classList.toggle('scr', m === 'scr');
    $('dk-main').classList.toggle('flow', m === 'flow');
    Array.prototype.forEach.call($('dk-mode').children, function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
    if (m === 'scr') { P.screens.grid($('dk-scr'), function (id) { bigOn(P.screens.who() === id ? '' : id); }); if (was) bigOn(SG.byId(P.game.accounts, was) ? was : ''); }
    else { bigOn(''); P.screens.gridOff(); $('dk-scr').innerHTML = ''; }
    if (m === 'flow') P.flowView($('dk-flow')); else { P.flowOff(); $('dk-flow').innerHTML = ''; }   // ЦУ-3: ход главы — во всю ширину
  }
  function bigOn(id) {
    var was = P.screens.who();
    $('dk-main').classList.toggle('big', !!id);   // сначала место, потом окно: спрятанное не измерить
    if (id) P.screens.big(id, $('dk-big')); else P.screens.bigOff();
    if (id) $('dk-big').querySelector('.sw-h').appendChild(h('button', { type: 'button', class: 'dk-x', title: 'Закрыть', text: '✕', on: { click: function () { bigOn(''); } } }));
    P.screens.redraw();
    if (id) setPick([id]);
    else if (was && pick.length === 1 && pick[0] === was) setPick([]);
  }
  P.deskMode = setMode;
  if (window.sgDesk && window.sgDesk.seen) window.sgDesk.seen(P.scrSeen);   // окно свёрнуто — экраны не просить

  /* ---------- шапка ---------- */
  function hm(ms) { var t = Math.max(0, Math.floor(ms / 60000)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function ms(x) { var s = Math.max(0, Math.round(x / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function set(id, t, cls) { var e = $(id); if (e.textContent !== t) e.textContent = t; if (cls != null && e.className !== cls) e.className = cls; }
  function chip(t, cls, tab, card) { return h('button', { type: 'button', class: 'dk-c ' + (cls || ''), text: t, on: { click: function () { if (tab === 'flow') setMode('flow'); else P.consoleGo(tab, card); } } }); }
  var onWas = '';
  function head() {
    var g = P.game, s = Net.state || {}, c = s.chapter || {}, n = c.n || P.state.chapter || 1, f = SG.chapterFlow(g, n), i = SG.interNow(s, n);
    set('dk-chap', (g.chapters[n - 1] || {}).name || 'Глава ' + n);
    var gone = c.at ? Net.now() - c.at : 0;
    set('dk-time', i ? 'интерлюдия ' + hm(Net.now() - i.at) : s['interdone:' + n] ? 'интерлюдия окончена' : s['daydone:' + n] ? 'день завершён' : c.at ? hm(gone) + (f.limit ? ' из ' + hm(f.limit * 60000) : '') : 'ещё не начата');
    $('dk-bar').hidden = !(f.limit && c.at && !s['daydone:' + n]);
    $('dk-bar').firstChild.style.width = Math.min(100, f.limit ? gone / f.limit / 600 : 0) + '%';
    var l = [];
    if (s.alarm && s.alarm.on) l.push(['⚠ АВАРИЯ: ' + (s.alarm.title || ''), 'red', 'effects', 'АВАРИЙНЫЙ РЕЖИМ']);
    if (s.countdown && s.countdown.on && s.countdown.until > Net.now()) l.push(['⏱ ' + ms(s.countdown.until - Net.now()) + ' ' + (s.countdown.title || ''), 'yel', 'chapter', 'ОБРАТНЫЙ ОТСЧЁТ']);
    if (s.vote && s.vote.on) l.push(['ГОЛОСОВАНИЕ: ' + P.tally(s.vote).join(' / '), 'yel', 'chapter', 'ГОЛОСОВАНИЕ']);
    if (s.cascade && s.cascade.on && !s.cascade.end) l.push(['КАСКАД', 'red', 'tasks', 'КАСКАД']);
    if (s.auto === false) l.push(['АВТОМАТИКА ВЫКЛЮЧЕНА', 'yel', 'vars', 'АВТОМАТИКА И ТЕРМИНАЛ']);
    if (s.lock && s.lock.on) l.push(['ПРИЛОЖЕНИЯ ЗАБЛОКИРОВАНЫ', 'yel', 'tasks', 'ПОСЛЕ ИГРЫ']);
    if (s.final && s.final.st) l.push(['ФИНАЛ', 'yel', 'tasks', 'ФИНАЛ']);
    var k = JSON.stringify(l);
    if (k !== onWas) { onWas = k; $('dk-on').innerHTML = ''; l.forEach(function (x) { $('dk-on').appendChild(chip.apply(null, x)); }); }
    var ps = (Net.peers || []), acc = {}, terms = ps.filter(function (p) { return p.role === 'terminal'; });
    ps.forEach(function (p) { if (p.online && p.acc && p.role !== 'terminal') acc[p.acc] = 1; });
    var on = Object.keys(acc).length, t = terms.some(function (p) { return p.online; });
    set('dk-link', Net.up ? '● ЦЕНТР' : Net.url === Net.AUTO ? '○ ИЩУ ЦЕНТР' : '○ НЕТ СВЯЗИ', Net.up ? 'ok' : 'bad');
    $('dk-link').title = (Net.url === Net.AUTO ? 'поиск' : String(Net.url || '').replace(/^ws:\/\//, '')) + (Net.info ? ' — ' + Net.info : '');
    set('dk-ph', 'телефоны ' + on + '/' + g.accounts.length, Net.up && on < g.accounts.length ? 'yel' : '');
    set('dk-term', 'терминал ' + (t ? '●' : '○'), t ? '' : 'yel');
    var lt = P.lightSum();   // С3-2
    $('dk-light').hidden = !lt;
    if (lt) { set('dk-light', lt.t, ['ok', 'yel', 'bad'][lt.lv]); $('dk-light').title = lt.long || 'Лентой управляет «Свет», центр сообщает ему ход игры'; }
    var d = new Date();
    set('dk-clock', ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
  }
  $('dk-light').addEventListener('click', function () { P.consoleGo('effects', 'СВЕТ'); });
  $('dk-link').addEventListener('click', function () { P.consoleGo('net', 'ПОДКЛЮЧЕНИЕ НОУТБУКА'); });

  /* ---------- общее внимание: не об одном игроке ---------- */
  var warnWas = '', late = 0;
  function lateNow() { if (P.deskIn && P.game) late = P.flowStat().late; }   // ЦУ-3: что должно было случиться само, а не случилось
  P.flowChanged = lateNow;
  setInterval(lateNow, 15000);
  function warns() {
    var g = P.game, l = [], w = P.overWaiting();
    if (!Net.up) l.push(['Нет связи с центром' + (Net.info ? ' (' + String(Net.info).replace(/[.…]+$/, '') + ')' : '') + ' — на экране последнее, что было. Действия — с телефона мастера.', 'red', 'net', 'ПОДКЛЮЧЕНИЕ НОУТБУКА']);
    if (w.length) l.push(['Ждут назначения (' + w.length + '): ' + w.slice(0, 3).map(function (t) { return '«' + t.title + '»'; }).join(', ') + (w.length > 3 ? '…' : ''), 'yel', 'tasks', 'ЗАДАНИЯ']);
    var lt = P.lightSum();
    if (lt && lt.lv) l.push(['Свет. ' + lt.long + '.', lt.lv > 1 ? 'red' : 'yel', 'effects', 'СВЕТ']);   // С3-2
    var as = P.assistSum();
    if (as) l.push(['Ассистент. ' + as.long + '.', as.lv > 1 ? 'red' : 'yel', 'effects', 'АССИСТЕНТ']);   // С3-5
    if (late && mode !== 'flow') l.push(['Не сработало само: ' + late + ' — показать', 'yel', 'flow']);
    var other = (Net.peers || []).filter(function (p) { return p.online && p.role !== 'terminal' && p.dev !== P.state.dev && p.pack && P.packCmp(p.pack); });
    var mst = other.filter(function (p) { return p.role === 'master'; })[0];
    if (mst || other.length > 3) { var q = (mst || other[0]).pack; l.push(['Пакет на ноутбуке другой: «' + (g.title || '') + '» версия ' + g.version + ', у ' + (mst ? 'телефона мастера' : 'телефонов') + ' — «' + q.t + '» версия ' + q.v + '. Загрузите тот же файл.', 'red', 'net', 'ПОДКЛЮЧЕНИЕ НОУТБУКА']); }
    var k = JSON.stringify(l);
    if (k === warnWas) return;
    warnWas = k;
    $('dk-warn').innerHTML = '';
    $('dk-warn').hidden = !l.length;
    l.forEach(function (x) { $('dk-warn').appendChild(chip.apply(null, x)); });
  }

  /* ---------- общие кнопки ---------- */
  function go(t, tab, card) { return h('button', { type: 'button', text: t, on: { click: function () { P.consoleGo(tab, card); } } }); }
  function buttons() {
    var n = $('dk-btns'), g = P.game, s = Net.state || {}, k = [g.title, g.version, s.auto !== false, !!(s.alarm && s.alarm.on)].join();
    if (n.getAttribute('data-k') === k) return;
    n.setAttribute('data-k', k);
    n.innerHTML = '';
    [go('Сообщение', 'log', 'СООБЩЕНИЕ'), go('Уведомление', 'log', 'УВЕДОМЛЕНИЕ'), go('Задания', 'tasks', 'ЗАДАНИЯ'), go('Глава', 'chapter', 'ХОД ГЛАВЫ'), go('Отсчёт', 'chapter', 'ОБРАТНЫЙ ОТСЧЁТ'),
      g.votes.length ? go('Голосование', 'chapter', 'ГОЛОСОВАНИЕ') : null, g.glitches.length ? go('Сбой', 'effects', 'СБОЙ / СОСТОЯНИЕ') : null, go('Голоса', 'voices', 'НОВЫЕ ГОЛОСА'),
      s.alarm && s.alarm.on ? h('button', { type: 'button', class: 'red', id: 'dk-aloff', text: 'Выключить аварию', on: { click: function () { if (!U.need()) return; P.asAct('АВАРИЯ · Выключить', function () { P.doActions([{ type: 'alarm', on: false }]); }); U.done('АВАРИЯ ВЫКЛЮЧЕНА'); } } }) : go('Авария', 'effects', 'АВАРИЙНЫЙ РЕЖИМ'),
      g.glitches.length ? h('button', { type: 'button', id: 'dk-fix', text: 'Снять сбои', on: { click: function () {
        var to = pick.length ? pick.map(function (id) { return 'acc:' + id; }) : ['all'], who = pick.length ? pick.map(U.accName).join(', ') : 'всем';
        P.asAct('СНЯТЬ ВСЕ СБОИ · ' + who, function () { U.ask('СНЯТЬ ВСЕ СБОИ?', 'У кого: ' + who + '. Сбои, которые игрок должен починить сам, тоже пропадут.', 'Снять', function () { Net.msg(to, 'fix', { id: '' }); }); });
      } } }) : null,
      h('button', { type: 'button', id: 'dk-auto', class: s.auto === false ? 'red' : '', text: s.auto === false ? 'Включить автоматику' : 'Автоматика: вкл', on: { click: function () {
        var off = (Net.state || {}).auto === false;
        P.asAct('АВТОМАТИКА · ' + (off ? 'Включить' : 'Выключить'), function () { U.ask(off ? 'ВКЛЮЧИТЬ АВТОМАТИКУ?' : 'ВЫКЛЮЧИТЬ АВТОМАТИКУ?', off ? 'Правила, таймеры и повторы снова заработают.' : 'Правила, таймеры и повторы остановятся: события главы сами приходить не будут, пока не включите.', off ? 'Включить' : 'Выключить', function () { Net.set('auto', off); }); });
      } } })].forEach(function (b) { if (b) n.appendChild(b); });
  }

  /* ---------- лента ---------- */
  var items = [], seen = {}, flt = 'all', FLT = [['all', 'главное'], ['game', 'игра'], ['msg', 'сообщения'], ['act', 'пульты'], ['net', 'связь'], ['ev', 'служебное']], feedT = 0;
  function push(k, kind, at, who, text, accs) {
    at = +at || Net.now();
    var key = k + '|' + Math.round(at / 1000);
    if (seen[key]) return;
    seen[key] = 1;
    var x = { kind: kind, at: at, who: who || '', text: text, accs: accs || [] }, i = items.length;
    while (i > 0 && items[i - 1].at > at) i--;
    items.splice(i, 0, x);
    if (items.length > 1500) items.splice(0, items.length - 1500);
    clearTimeout(feedT);
    feedT = setTimeout(feed, 120);
  }
  P.deskFeed = function () { return items.slice(); };
  function T(id) { var t = SG.byId(P.game.tasks || [], id); return '«' + (t ? t.title : id) + '»'; }
  var N = function (id) { return U.accName(id); }, LV = ['отпустило', 'тяга', 'сильная тяга', 'ПИК'], BY = { master: ' (мастер)', auto: ' (выбрала система)', boss: '', day: ' (конец дня)', none: ' (все завершили день)', event: ' (событие)' };
  /* ключ центра → строка ленты (только то, что важно по ходу игры) */
  function line(k, v) {
    var g = P.game, m;
    if (v == null) return;
    if (k === 'chapter') return push(k, 'game', v.at, '', '— ' + ((g.chapters[v.n - 1] || {}).name || 'Глава ' + v.n) + ' —');
    if ((m = /^task:([^@]+)(?:@(.+))?$/.exec(k))) return push(k, 'game', v.at, N(v.acc || m[2]), (v.st === 'drop' ? 'снято: ' : 'выполнено: ') + T(m[1]) + (BY[v.by] || ''), [v.acc || m[2]]);
    if ((m = /^taskopen:(.+)$/.exec(k))) return push(k, 'game', v.at, '', 'открылось: ' + T(m[1]) + (v.late ? ' (по времени)' : ''));
    if ((m = /^taskasg:(.+)$/.exec(k)) && (v.acc || (v.accs || []).length)) return push(k, 'game', v.at, (v.accs || [v.acc]).map(N).join(', '), 'назначено: ' + T(m[1]) + (BY[v.by] || ''), v.accs || [v.acc]);
    if ((m = /^take:(.+)$/.exec(k))) return push(k, 'game', v.at, N(m[1]), 'принял: ' + ((SG.byId(g.res || [], v.res) || {}).name || v.res), [m[1]]);
    if ((m = /^dep:(.+)$/.exec(k))) { var d = SG.byId(g.deps || [], m[1]); return push(k, 'game', v.at, N(v.acc), (d ? d.name : 'зависимость') + ': ' + (LV[v.lv] || ''), [v.acc]); }
    if ((m = /^room:(.+)$/.exec(k))) { var r = SG.byId(g.rooms || [], m[1]); return push(k, 'game', v.at, '', 'отсек «' + (r ? r.name : m[1]) + '»: ' + ({ unknown: 'неизвестен', locked: 'закрыт', open: 'открыт', better: 'улучшен', truth: 'правда' }[v.st] || v.st)); }
    if ((m = /^dayend:(.+)$/.exec(k))) return push(k, 'game', v.at, N(m[1]), 'завершил день' + (BY[v.by] || ''), [m[1]]);
    if ((m = /^auto:(.+)$/.exec(k))) return push(k, 'game', v.at, N(m[1]), v.on ? 'авторежим включён' + (v.self ? ' (сам: телефон молчит)' : '') : 'авторежим снят', [m[1]]);
    if ((m = /^reveal:([^:]+):/.exec(k))) return push(k, 'game', v.at, N(v.acc || m[1]), 'раскрыл файл «' + (v.title || v.id || '') + '»', [v.acc || m[1]]);
    if (k === 'alarm') return push(k, 'game', v.at, '', v.on ? 'АВАРИЯ: ' + (v.title || '') : 'авария снята');
    if (k === 'countdown' && v.on) return push(k, 'game', v.at, '', 'отсчёт: ' + (v.title || '') + ' ' + ms(v.until - v.at));
    if (k === 'vote') return push(k + (v.on ? 1 : 0) + v.id, 'game', v.on ? +String(v.id).split('-').pop() : 0, '', (v.on ? 'голосование: ' : 'голосование окончено: ') + (v.title || ''));
    if (k === 'inter') return push(k, 'game', v.at, '', 'началась интерлюдия');
    if (k === 'thanks') return push(k, 'game', v.at, N(v.acc), 'получил «Благодарность»', [v.acc]);
    if (k === 'lock') return push(k, 'game', v.at, '', v.on ? 'приложения заблокированы' : 'блокировка снята');
    if (k === 'final' && v.st) return push(k, 'game', v.at, '', v.st === 'wait' ? 'финал: ожидание решения' : 'финал: личное «после»');
  }
  Net.on('state', function (k, v) {
    if (!P.game || !P.deskIn) return;
    if (/^daydone:/.test(k) && v) push(k, 'game', 0, '', 'день завершён у всех');
    else if (/^interdone:/.test(k) && v) push(k, 'game', 0, '', 'интерлюдия окончена');
    else line(k, v);
  });
  function actIn(a) { push('act' + a.id, 'act', a.at, P.actBy(a.by), a.n || ''); }
  Net.on('welcome', function (w) {
    if (!P.game || !P.deskIn) return;
    Object.keys(w.state || {}).forEach(function (k) { line(k, w.state[k]); });
    (w.acts || []).forEach(actIn);
    push('link', 'net', 0, 'НОУТБУК', 'связь с центром есть');
    online(true);
    paint();
  });
  Net.on('acted', function (o) { if (!o.dup && !o.late) actIn(o); });
  Net.on('status', function (up) { if (!up && P.deskIn) push('link0', 'net', 0, 'НОУТБУК', 'связь с центром пропала'); });
  P.on('msg', function (o) {
    if (!P.deskIn || !/^(chat|notify|report|extra|event|vote-close|game|new|item|dose|issue|spylog|code|glitch|fix|open)$/.test(o.kind)) return;
    var x, b = o.body || {}, f = o.from || {};
    if (o.kind === 'code') x = { who: U.accName(f.acc), to: '', text: 'код: ' + (b.label || b.phrase || b.code || '') };
    else if (o.kind === 'glitch' || o.kind === 'fix') { var y = SG.byId(P.game.glitches || [], b.id); x = { who: '', to: '', text: (o.kind === 'glitch' ? 'сбой: ' : 'сняты сбои: ') + (y ? y.name : 'все') }; }
    else if (o.kind === 'open') x = { who: '', to: '', text: 'пришло: ' + (b.blocks || []).map(function (id) { var z = SG.byId(P.game.blocks, id); return '«' + (z ? z.title : id) + '»'; }).join(', ') };
    else x = P.msgLine(o);
    var to = (o.to || []).filter(function (t) { return /^acc:/.test(t); }).map(function (t) { return t.slice(4); }), dst = x.to || (/^(glitch|fix|open)$/.test(o.kind) ? to.length ? to.map(U.accName).join(', ') : 'всем' : '');
    var text = x.text || (o.kind === 'notify' ? [b.title, b.text].filter(Boolean).join(' — ') : '');
    push('m' + (o.id || o.seq), /^(chat|notify|report|extra)$/.test(o.kind) ? 'msg' : o.kind === 'event' ? 'ev' : 'game', o.at, x.who + (dst ? ' → ' + dst : ''), text, [f.acc || b.acc].concat(to));
  });
  /* телефоны вышли из сети и вернулись */
  var onl = null;
  function online(first) {
    var now = {};
    (Net.peers || []).forEach(function (p) {
      if (p.dev === P.state.dev) return;
      var who = p.role === 'terminal' ? 'ТЕРМИНАЛ' : p.role === 'master' ? 'ТЕЛЕФОН МАСТЕРА' : p.acc ? U.accName(p.acc) : '';
      if (!who) return;
      now[p.dev] = { on: p.online, who: who, acc: p.acc };
      if (!first && onl && (onl[p.dev] || {}).on !== p.online && (onl[p.dev] || p.online)) push('net' + p.dev + p.online, 'net', 0, who, p.online ? 'на связи' : 'связь пропала', [p.acc]);
    });
    onl = now;
  }
  Net.on('peers', function () { if (P.deskIn && P.game) { online(!onl); head(); term(); } });
  function feed() {
    var f = $('dk-flt'), box = $('dk-list');
    if (!f.children.length) FLT.forEach(function (x) { f.appendChild(h('button', { type: 'button', 'data-f': x[0], text: x[1], on: { click: function () { flt = x[0]; feed(); } } })); });
    Array.prototype.forEach.call(f.children, function (b) { b.classList.toggle('on', b.getAttribute('data-f') === flt); });
    var l = items.filter(function (x) { return (flt === 'all' ? x.kind !== 'ev' : x.kind === flt) && (!pick.length || !x.accs.filter(Boolean).length && x.kind !== 'msg' || x.accs.some(function (a) { return pick.indexOf(a) >= 0; })); }).slice(-200).reverse();
    var top = box.scrollTop, hgt = box.scrollHeight;
    box.innerHTML = '';
    l.forEach(function (x) {
      var d = new Date(x.at - Net.offset);
      box.appendChild(h('div', { class: 'dk-l k-' + x.kind }, h('time', { text: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) }), h('p', {}, x.who ? h('b', { text: x.who + ' ' }) : null, x.text)));
    });
    if (!l.length) box.appendChild(h('p', { class: 'hint', text: 'Пока ничего не случилось.' }));
    if (top > 0) box.scrollTop = top + (box.scrollHeight - hgt);   // читают старое — не дёргать
  }

  /* ---------- терминал ---------- */
  var tWas = '';
  function term() {
    var g = P.game, s = Net.state || {}, ts = (Net.peers || []).filter(function (p) { return p.role === 'terminal'; }), on = ts.filter(function (p) { return p.online; })[0], p = on || ts[0], l = [];
    set('dk-tst', on ? '● на связи' : ts.length ? '○ нет связи ' + Math.max(0, Math.round((Net.now() - p.last) / 60000)) + ' мин' : '○ не подключался', on ? 'ok' : 'bad');
    var bz = s.termbusy && (s.termbusy.until ? s.termbusy.until > Net.now() : Net.now() - s.termbusy.at < 600000) ? s.termbusy : null;
    l.push(['Занят', bz ? (bz.acc ? U.accName(bz.acc) : bz.num || 'да') : 'свободен']);
    var ev = items.filter(function (x) { return /^ТЕРМИНАЛ/.test(x.who) && x.kind !== 'net'; }).slice(-1)[0];
    if (ev) l.push(['Последнее', ev.text.replace(/^\[событие\] /, '')]);
    if (s.radio) l.push(['Радио', s.radio.level ? s.radio.view || 'уровень ' + s.radio.level : 'нет сигнала']);
    var vals = SG.sharedValues ? SG.sharedValues(g, vars()) : {};
    (g.shared || []).filter(function (v) { return !v.personal && String(vals[v.name]) !== String(v.value); }).slice(0, 20).forEach(function (v) { var x = vals[v.name];   // только то, что изменилось с начала игры
      l.push([v.label || v.name, x === true ? 'да' : x === false ? 'нет' : String(x)]); });
    var k = JSON.stringify(l);
    if (k === tWas) return;
    tWas = k;
    var b = $('dk-tinfo');
    b.innerHTML = '';
    b.appendChild(h('button', { type: 'button', class: 'dk-go', text: 'Изменить переменную', on: { click: function () { P.consoleGo('vars', (g.shared || []).some(function (v) { return !v.personal; }) ? 'ОБЩИЕ ПЕРЕМЕННЫЕ' : 'АВТОМАТИКА И ТЕРМИНАЛ'); } } }));
    l.forEach(function (x) { b.appendChild(h('div', { class: 'dk-kv' }, h('span', { text: x[0] }), h('b', { text: x[1] }))); });
  }
  function vars() { var o = {}, s = Net.state || {}; Object.keys(s).forEach(function (k) { if (/^var:/.test(k)) o[k.slice(4)] = s[k]; }); return o; }

  /* ---------- ЦУ-3: копии игры на ноутбуке ----------
     Раз в COPY минут, с новой главой и перед загрузкой файла — всё состояние центра без снимков переписки, в «Документы/СИГНАЛЫ Пульт/Копии».
     Только чтение: игре копия не мешает. Журнал игры — сам, когда приложения заблокированы (конец игры). */
  var COPY = 10 * 60000, copy = { at: 0, ch: 0, err: '', where: '' }, busy = null, logged = 0, can = window.sgDesk && window.sgDesk.save;
  P.copyNow = !can ? null : function () {
    if (busy) return busy;
    var c = (Net.state || {}).chapter || {};
    copy.at = Net.now(); copy.ch = c.at || 0;
    busy = P.dumpCenter({ light: true }).then(function (d) { return window.sgDesk.save('signaly-kopiya-' + U.stamp() + (c.n ? '-g' + c.n : '') + '.json', JSON.stringify(d), 'copy'); })
      .then(function (r) { copy.where = r.where; copy.err = ''; copy.ok = Net.now(); }, function (e) { copy.err = String(e.message || e); }).then(function () { busy = null; if ($('dk-copy')) $('dk-copy').textContent = copyText(); });
    return busy;
  };
  function copyText() { return copy.err ? 'Копия не записана: ' + copy.err + '.' : copy.ok ? 'Последняя копия — ' + new Date(copy.ok - Net.offset).toTimeString().slice(0, 5) + '.' : 'Копий в этот раз ещё не было.'; }
  P.copyLine = !can ? null : function () {
    return h('div', { class: 'dk-copy' }, h('p', { class: 'hint', text: 'Ноутбук сам сохраняет игру каждые 10 минут и с новой главой: «Документы» → «СИГНАЛЫ Пульт» → «Копии».' }), h('p', { id: 'dk-copy', text: copyText() }),
      h('div', { class: 'row2' }, U.btn('Сохранить сейчас', function () { if (!U.need()) return; P.copyNow().then(function () { U.toast(copy.err ? 'НЕ ЗАПИСАНО' : 'СОХРАНЕНО', !!copy.err); }); }, 'dim'), U.btn('Открыть папку', function () { window.sgDesk.folder(); }, 'dim')));
  };
  function keeping() {
    if (!can || !P.deskIn || !P.game || !Net.up) return;
    var s = Net.state || {}, c = s.chapter || {};
    if (c.at && (Net.now() - copy.at >= COPY || (copy.ch && copy.ch !== c.at))) P.copyNow();
    if (s.lock && s.lock.on && s.lock.at && Net.now() - s.lock.at < 600000 && logged !== s.lock.at) { logged = s.lock.at; P.copyNow(); P.logSave({ done: U.done, stamp: U.stamp, save: function (n, t) { U.save(t, n); } }); }
  }
  P.keeping = keeping;
  setInterval(keeping, 15000);

  /* ---------- перерисовка ---------- */
  function paint() {
    if (!P.deskIn || !P.game || !P.state) return;
    head(); warns(); buttons(); cards(); term(); whoLineOnce();
  }
  var whoWas = false;
  function whoLineOnce() { if (whoWas) return; whoWas = true; whoLine(); feed(); }
  P.overChanged = paint;
  setInterval(function () { if (P.deskIn && P.game) { head(); warns(); buttons(); } }, 1000);
  Net.on('state', function () { if (P.deskIn) { clearTimeout(paint.t); paint.t = setTimeout(paint, 200); } });
  ['link', 'status', 'reset'].forEach(function (k) { Net.on(k, function () { if (P.deskIn && P.game) { head(); warns(); } }); });
  Net.on('reset', function () { items = []; seen = {}; feed(); });
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (P.stack.length) P.closeTop(); else if (P.screens.who()) bigOn(''); });
})();
