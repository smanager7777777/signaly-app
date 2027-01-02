/* СИГНАЛЫ — С3-5: вопрос ассистенту с телефона (docs/06, 2е). Отвечает вслух ноутбук со «Светом»; здесь — строка в СВЗ, окно с полем и
   голосовым вводом (работает и без функции «Голосовой ввод»), что с вопросом. Центр (SgAsk.java) держит очередь и шлёт телефону
   {t:'asst', list: [{id, text, at, st, kind, say}], err}; вопрос уходит {t:'asst', id, text}. Связи нет — вопрос остаётся в поле.
   С4-2: вопрос о своём задании (SG.assistOwn) отвечает сам телефон — буквами, ему одному: уведомлением и в переписке (хранится здесь,
   asLog); центру — {t:'asown', id, text, say}: пульту и на ленту, «Свету» ни вопрос, ни ответ не уходят.
   Пульт: P.assistCard (вкладка ЭФФЕКТЫ и ноутбук мастера) — открытые вопросы сверху, ответ мастера голосом ассистента, снять, замолчать;
   P.assistSum — одной строкой для шапки и внимания. Пультам центр шлёт {t:'asks', list, on, quiet, live}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), cur = null, mine = [], note = '', all = null, U = null, form = {}, sending = '', again = '', wait = null;
  box.id = 'asw'; box.hidden = true; document.getElementById('dlg').parentNode.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function chapter() { var c = (Net.state || {}).chapter; return (c && c.n) || 0; }
  function master() { return !!(P.state && P.state.masterDev); }
  function busy(q) { return /^(hold|wait|think|ready|say)$/.test(q.st); }
  P.assistCan = function () { return !!(P.game && P.acc() && SG.assistOpen(P.game, chapter())); };
  P.assistOn = function () { return !!cur; };
  function status(q) {
    return q.st === 'hold' ? T(q.line ? 'asWait' : 'asHold') : q.st === 'wait' ? T('asWait') : q.st === 'think' || q.st === 'ready' ? T('asThink') : q.st === 'say' ? T('asSay') : q.st === 'done' ? '' : T('asLate');
  }
  function answer(q) { return q.say && (P.game.assist.text || q.kind === 'own') && (q.st === 'done' || q.st === 'say') ? q.say : ''; }
  /* переписка: отвеченное — у телефона (центр помнит только последние и до перезапуска), открытое — как сказал центр */
  function log() { var m = P.mine(); if (!Array.isArray(m.asLog)) m.asLog = []; return m.asLog; }
  function keep(q) {
    var l = log(), x = l.filter(function (y) { return y.id === q.id; })[0], n = { id: q.id, text: q.text, at: q.at, st: 'done', kind: q.kind || '', say: q.say || '' };
    if (x) { if (x.say === n.say) return; Object.assign(x, n); } else l.push(n);
    l.sort(function (a, b) { return a.at - b.at; });
    if (l.length > 40) l.splice(0, l.length - 40);
    P.saveSoon();
  }
  function talk() { var l = log(), have = {}; l.forEach(function (q) { have[q.id] = 1; }); return l.concat(mine.filter(function (q) { return !have[q.id]; }), wait ? [wait] : []).sort(function (a, b) { return a.at - b.at; }).slice(-20); }
  /* вариант текста — не тот, что в прошлый раз */
  function vary(k) { var l = String(T(k) || '').split('|').map(function (x) { return x.trim(); }).filter(Boolean), m = P.mine(), v = m.asVar && typeof m.asVar === 'object' ? m.asVar : (m.asVar = {}), i = l.length > 1 && v[k] != null ? (v[k] + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length : Math.floor(Math.random() * l.length); v[k] = i; return l[i] || ''; }
  /* ответ на «что мне делать»: свои открытые задания — название и с чего начать; тайное — без названия */
  P.assistOwnText = function () {
    var open = P.tasksOpen().concat(P.tasksOffer()), secret = open.filter(SG.taskSecret), l = open.filter(function (t) { return !SG.taskSecret(t); }), w = P.tasksWait().filter(function (t) { return !SG.taskSecret(t); }), out = [];
    l.sort(function (a, b) { return (a.opt ? 1 : 0) - (b.opt ? 1 : 0) || (a.chapter - b.chapter); });
    function names(x) { var n = x.slice(0, 3).map(function (t) { return '«' + t.title + '»'; }).join(', '); return n + (x.length > 3 ? ' и ещё ' + (x.length - 3) : ''); }
    function fill(s, o) { return s.replace(/\{(задание|шаг|список|число)\}/g, function (a, k) { return o[k] == null ? '' : o[k]; }).replace(/\s+/g, ' ').trim(); }
    if (l.length) out.push(fill(vary(l.length > 1 ? 'asOwnMany' : 'asOwnOne'), { 'задание': l[0].title, 'шаг': SG.taskStep(l[0].text), 'список': names(l), 'число': l.length }));
    else if (w.length) out.push(fill(vary('asOwnWait'), { 'список': names(w), 'число': w.length }));
    if (secret.length) out.push(vary('asOwnSecret'));
    return out.join(' ') || vary('asOwnNone');
  };
  /* ответ не мгновенный: полторы секунды «обдумывает», потом уведомление; связи нет — отвечает всё равно, только лента не загорится */
  function own(text) {
    var q = wait = { id: SG.uid('o'), text: text, at: Net.now(), st: 'think', kind: 'own', say: '' };
    draw();
    setTimeout(function () {
      if (wait !== q) return;
      wait = null;
      if (!P.game || !P.acc()) return;
      q.say = P.assistOwnText(); q.st = 'done'; keep(q);
      if (Net.up) Net.send({ t: 'asown', id: q.id, text: q.text, say: q.say });
      if (P.jr) { P.jr('вопрос', 'assist', q.text); P.jr('ответ', 'assist', q.say); }
      draw();
      var was = !!cur;
      P.later(function () { P.notice(P.game.assist.name, q.say, { buttons: was ? null : [{ label: T('asOwnOpen'), fn: open }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); });
      if (P.renderChat) P.renderChat();
    }, window.SG_OWN_MS || 1500);
  }

  /* строка в СВЗ (chat.js) */
  P.assistRow = function () {
    if (!P.assistCan()) return null;
    var b = el('button', 'item chan'), t = el('span', 't'), q = mine.filter(busy)[0];
    b.id = 'asst-row';
    b.appendChild(el('span', 'ic', '◈')); t.appendChild(el('span', 'cn', P.game.assist.name)); t.appendChild(el('span', 'lm', q ? status(q) : T('asRow'))); b.appendChild(t);
    b.addEventListener('click', function () { P.sound('key'); open(); });
    return b;
  };

  function open() {
    var A = P.game.assist, ta = el('textarea', 'let-in'), log = el('div', 'as-log'), err = el('p', 'let-ask as-err'), mic = el('button', 'btn dim dict-note', '🎤 ДЕРЖАТЬ И ГОВОРИТЬ'), go = el('button', 'btn let-go', T('asSend')), no = el('button', 'btn dim let-no', 'ЗАКРЫТЬ');
    box.innerHTML = '';
    box.appendChild(el('div', 'say-title', A.name));
    if (A.hint) box.appendChild(el('p', 'let-ask', P.fillVars(A.hint)));
    box.appendChild(log); box.appendChild(err);
    ta.rows = 3; ta.maxLength = A.max; ta.value = P.mine().assistDraft || '';
    box.appendChild(ta);
    cur = { ta: ta, log: log, err: err, go: go };
    function put(s) { s = s.slice(0, A.max); if (ta.value !== s) ta.value = s; P.mine().assistDraft = s; P.saveSoon(); }
    ta.addEventListener('input', function () { put(ta.value); });
    P.dictateBtn(mic, function (s) { if (cur && cur.ta === ta) put(ta.value + (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + s); }, true);
    go.addEventListener('click', send);
    no.addEventListener('click', function () { P.sound('key'); close(); });
    box.appendChild(mic); box.appendChild(go); box.appendChild(no);
    box.hidden = false; box.scrollTop = 0; note = '';
    P.attachKbd(ta, ta, { auto: true, open: false });
    if (P.voiceSync) P.voiceSync();
    Net.send({ t: 'asst' });
    draw();
  }
  function close() { if (!cur) return; cur = null; box.hidden = true; box.innerHTML = ''; if (P.voiceSync) P.voiceSync(); }
  function send() {
    var s = cur.ta.value.replace(/\s+/g, ' ').trim();
    if (!s) { P.sound('err'); cur.ta.focus(); return; }
    if (SG.assistOwn(P.game, P.acc(), s)) { P.sound('key'); note = ''; P.mine().assistDraft = ''; cur.ta.value = ''; P.saveSoon(); own(s); return; }
    if (!Net.up) { P.sound('err'); note = 'НЕТ СВЯЗИ'; draw(); return; }
    P.sound('key'); note = ''; sending = SG.uid('q');
    Net.send({ t: 'asst', id: sending, text: s });
    draw();
  }
  function draw() {
    if (!cur) return;
    cur.log.innerHTML = '';
    talk().forEach(function (q) {
      var d = el('div', 'as-q'), a = answer(q), t = status(q);
      d.appendChild(el('p', 'as-t', q.text));
      if (t) d.appendChild(el('p', 'as-s', t));
      if (a) d.appendChild(el('p', 'as-a', a));
      cur.log.appendChild(d);
    });
    cur.log.scrollTop = cur.log.scrollHeight;
    cur.err.textContent = note; cur.err.hidden = !note;
    cur.go.disabled = mine.some(busy) || !!wait;
  }
  Net.on('asst', function (o) {
    var was = {}, lost = mine.filter(function (q) { return busy(q) && Array.isArray(o.list) && !o.list.some(function (x) { return x.id === q.id; }); }); mine.forEach(function (q) { was[q.id] = q.st; });
    mine = Array.isArray(o.list) ? o.list : [];
    if (P.game && P.acc()) mine.forEach(function (q) { if (q.st === 'done') keep(q); });
    if (sending && mine.some(function (q) { return q.id === sending; })) {   // центр принял — поле пустое
      sending = '';
      if (P.game && P.acc()) { P.mine().assistDraft = ''; P.saveSoon(); if (P.jr) P.jr('вопрос', 'assist', mine[mine.length - 1].text); }
      if (cur) cur.ta.value = '';
    }
    if (P.jr && P.acc() && P.game) mine.forEach(function (q) { if (was[q.id] && was[q.id] !== 'done' && q.st === 'done' && q.say) P.jr('ответ', 'assist', q.say); });   // С3-7: что он сказал — в журнал игры
    // С3-8: центр перезапустился и вопроса не помнит — спросить ещё раз, под тем же id (после сброса игры список здесь уже пуст)
    if (lost.length && !o.err && lost[0].id !== again && Net.now() - lost[0].at < 900000) { again = lost[0].id; Net.send({ t: 'asst', id: lost[0].id, text: lost[0].text }); }
    if (o.err) { sending = ''; note = T(o.err === 'busy' ? 'asBusy' : o.err === 'soon' ? 'asSoon' : 'asOff'); if (cur) P.sound('err'); } else if (o.list) note = '';
    draw();
    if (P.renderChat && P.game) P.renderChat();
  });
  Net.on('status', function () { if (!Net.up) sending = ''; if (cur) draw(); });
  Net.on('welcome', function (w) { if (w.asks) { all = w.asks; drawCard(); } if (P.assistCan() && !master()) Net.send({ t: 'asst' }); });
  Net.on('reset', function () { mine = []; wait = null; if (P.game && P.acc()) { P.mine().asLog = []; P.saveSoon(); } close(); });
  P.on('login', function () { mine = []; wait = null; close(); });
  P.on('state', function (k) { if (k === 'chapter') { if (cur && !P.assistCan()) close(); } });

  /* ---------- пульт ---------- */
  var ST = { hold: 'ждёт у центра', wait: 'в очереди', think: 'обдумывает', ready: 'готов отвечать', say: 'отвечает вслух', done: 'отвечено', late: 'не дождался', drop: 'снят', fail: 'не смог ответить' };
  function old(q) { return q.seen || seen[q.id]; }   // С3-7: отметка — у центра, видна всем пультам; seen — до его ответа
  function urgent(q) { return q.kind === 'alarm' && !old(q); }
  function need(q) { return (q.kind === 'no' && q.by !== 'master' || q.st === 'fail') && !old(q) && Net.now() - q.at < 600000; }
  var seen = {}, WHY = { off: 'Ассистент на ноутбуке выключен: программа «Свет» → «Игра» → «Ассистент»', able: 'Ассистенту отвечать нечем: в программе «Свет» нет ассистента «Для игры» или файла моделей' };
  P.assistSum = function () {
    if (!all || !all.on || !Net.up) return null;
    var l = all.list || [], bad = l.filter(urgent)[0], no = l.filter(need), hold = l.filter(busy);
    if (bad) return { lv: 2, t: 'ИГРОКУ ПЛОХО?', long: 'Ассистенту сказали то, что похоже на настоящую беду: ' + (bad.name || 'микрофон') + ' — «' + bad.text + '». Подойдите' };
    if (all.why && (hold.length || chapter() >= Math.max(1, P.game.assist.from))) return { lv: 1, t: 'ассистент ○', long: WHY[all.why] + (hold.length ? '. Вопросов ждёт — ' + hold.length : '') };
    if (!all.live && hold.length) return { lv: 1, t: 'ассистент ○', long: 'Вопросов ассистенту — ' + hold.length + ', а программа «Свет» не на связи' };
    if (no.length) return { lv: 1, t: 'ассистент не знает: ' + no.length, long: 'Ассистент не нашёл ответа: ' + (no[0].name || 'микрофон') + ' — «' + no[0].text + '». Ответить за него — карточка «АССИСТЕНТ»' };
    return null;
  };
  /* С4-2: что он знает сейчас — то, что центр последним отправил «Свету», словами */
  var STN = { work: 'работает', repair: 'ремонт не закончен', broken: 'сломана', closed: 'закрыта' };
  function knows(h) {
    var k = all.know, l = [], sys;
    if (!k) return h('p', { class: 'hint', text: 'Об игре он не знает ничего: в пакете «Рассказывает об игре» выключено.' });
    l.push((k.chapter || 'глава ещё не началась') + (k.cycle ? '; цикл ' + k.cycle : '') + (k.ship != null ? '; корабль — ' + k.ship + ' %' : '') + (k.alarm ? '; авария: ' + (k.alarm.title || 'идёт') : ''));
    sys = (k.sys || []).map(function (s) { return s.name + ' — ' + STN[s.s] + (s.pct != null ? ', ' + s.pct + ' %' : '') + (s.s === 'broken' || s.s === 'repair' ? (s.fix ? '; как чинить — знает' : '; как чинить — НЕ знает') : ''); });
    if (sys.length) l.push('Системы: ' + sys.join('. ') + '.');
    l.push((k.tasks || []).length ? 'Общие задания: ' + k.tasks.map(function (t) { return '«' + t.name + '»'; }).join(', ') : 'Общих заданий, о которых можно говорить вслух, сейчас нет.');
    if ((k.said || []).length) l.push('Объявил: ' + k.said.map(function (x) { return '«' + x.text + '»'; }).join(' '));
    return l.map(function (x) { return h('p', { class: 'as-s', text: x }); });
  }
  var ROOM = [['say', 'ОЗВУЧИТЬ'], ['none', 'ТИШИНА'], ['light', 'ТОЛЬКО ЛЕНТА']], ROOMS = { say: 'звучит «{}»', none: 'в комнате — ничего', light: 'лента горит {} с, как при речи, без звука' }, showKnow = false;
  function roomRow(h) {
    var A = P.game.assist, r = all.room || A.room;
    return h('div', { class: 'as-room' }, h('p', { text: 'Игрок спросил о своём задании — ответ только ему, а ' + ROOMS[r].replace('{}', r === 'say' ? A.roomSay.replace(/\.$/, '') : A.roomSec) + '.' }),
      h('div', { class: 'as-rooms' }, ROOM.map(function (x) { return U.btn((r === x[0] ? '● ' : '') + x[1], function () { if (adm({ room: x[0] })) U.done(); }, r === x[0] ? '' : 'dim'); })));
  }
  Net.on('asks', function (o) {
    var was = JSON.stringify(P.assistSum());
    all = o; drawCard();
    if (was !== JSON.stringify(P.assistSum()) && P.overDirty) P.overDirty();
  });
  function drawCard() {
    var b = document.getElementById('casst-box'), a = document.activeElement;
    if (!b || !U || !P.game || (a && b.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName))) return;
    b.innerHTML = ''; b.appendChild(card());
  }
  Net.on('status', function () { setTimeout(drawCard, 0); });
  function adm(o) { if (!U.need()) return false; Net.send(Object.assign({ t: 'admin', op: 'assist' }, o)); return true; }
  function card() {
    var h = U.h, A = P.game.assist, l = ((all && all.list) || []).slice().reverse(), sum = P.assistSum(), hacks = l.filter(function (q) { return q.kind === 'hack'; });
    if (!Net.up || !all) return U.card('АССИСТЕНТ', h('p', { class: 'hint', text: !Net.up ? 'Нет связи с центром.' : 'Центр этой сборки об ассистенте не знает — обновите приложение на телефоне, где центр.' }));
    if (!all.on) return U.card('АССИСТЕНТ', h('p', { class: 'hint', text: 'Правила ещё не отправлены: игроки спросить не могут.' }));
    l.sort(function (x, y) { function w(q) { return urgent(q) ? 0 : need(q) ? 1 : busy(q) ? 2 : 3; } return w(x) - w(y) || y.at - x.at; });
    function one(q) {
      var inp = h('input', { type: 'text', class: 'cin as-in', value: form[q.id] || '', placeholder: 'ответить его голосом', autocomplete: 'off' });
      inp.addEventListener('input', function () { form[q.id] = inp.value; });
      return h('div', { class: 'as-one' + (urgent(q) ? ' u' : need(q) ? ' n' : '') },
        h('p', { class: 'as-t', text: (q.name || 'микрофон') + ': ' + q.text }),
        h('p', { class: 'as-s', text: (ST[q.st] || q.st) + (q.kind === 'own' ? ', буквами, только ему: о своём задании' : q.kind === 'hack' ? ', ПЫТАЛСЯ СЛОМАТЬ' : q.kind === 'no' ? ', в записях нет' : q.kind === 'alarm' ? ', ПОХОЖЕ НА НАСТОЯЩУЮ БЕДУ' : '') + (q.why ? ' — ' + q.why : '') + (q.by === 'master' ? ' — вами' : '') }),
        q.say ? h('p', { class: 'as-a', text: q.say }) : null,
        h('div', { class: 'row2' }, inp, U.btn('Сказать', function () { var s = (form[q.id] || '').trim(); if (!s || !adm({ id: q.id, text: s })) return; seen[q.id] = 1; delete form[q.id]; inp.value = ''; inp.blur(); U.done(); }, 'dim')),
        busy(q) ? U.btn('Снять вопрос', function () { if (adm({ id: q.id, drop: true })) U.done(); }, 'dim') : urgent(q) || need(q) ? U.btn(urgent(q) ? 'Подошли, всё в порядке' : 'Не отвечать', function () { if (!adm({ id: q.id, seen: true })) return; seen[q.id] = 1; drawCard(); if (P.overDirty) P.overDirty(); }, 'dim') : null);
    }
    var say = h('input', { type: 'text', class: 'cin as-in', id: 'casst-say', value: form['+'] || '', placeholder: 'сказать в зал его голосом', autocomplete: 'off' });
    say.addEventListener('input', function () { form['+'] = say.value; });
    return U.card('АССИСТЕНТ «' + A.name + '»' + (sum && sum.lv ? ' — ' + sum.t : ''),
      h('p', { text: (all.why ? WHY[all.why] + '. Вопросы ждут у центра.' : all.live ? 'Программа «Свет» на связи.' : 'Программа «Свет» не на связи: вопросы ждут у центра.') + (all.quiet ? ' Идёт сцена, на которой он молчит, — вопросы ждут её конца.' : '') }),
      h('div', { class: 'row2' }, say, U.btn('Сказать', function () { var s = (form['+'] || '').trim(); if (!s || !adm({ text: s })) return; delete form['+']; say.value = ''; say.blur(); U.done(); }, 'dim')),
      U.btn('ЗАМОЛЧАТЬ СЕЙЧАС', function () { if (adm({ hush: true })) U.done(); }, 'dim'),
      all.room ? roomRow(h) : null,
      h('div', { class: 'as-know' }, U.btn('ЧТО ОН ЗНАЕТ СЕЙЧАС ' + (showKnow ? '▾' : '▸'), function () { showKnow = !showKnow; drawCard(); }, 'dim'), showKnow ? knows(h) : null),
      hacks.length ? h('p', { class: 'as-hack', text: 'Пытались сломать: ' + hacks.length + ' (' + hacks.map(function (q) { return q.name || 'микрофон'; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ') + '). Он не поддаётся; слова — ниже.' }) : null,
      l.length ? l.slice(0, 12).map(one) : h('p', { class: 'hint', text: 'Вопросов ещё не было.' }));
  }
  P.assistCard = function (u) { U = u; return U.h('div', { id: 'casst-box' }, card()); };
})();
