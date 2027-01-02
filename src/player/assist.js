/* СИГНАЛЫ — С3-5: вопрос ассистенту с телефона (docs/06, 2е). Отвечает вслух ноутбук со «Светом»; здесь — строка в СВЗ, окно с полем и
   голосовым вводом (работает и без функции «Голосовой ввод»), что с вопросом. Центр (SgAsk.java) держит очередь и шлёт телефону
   {t:'asst', list: [{id, text, at, st, kind, say}], err}; вопрос уходит {t:'asst', id, text}. Связи нет — вопрос остаётся в поле.
   Пульт: P.assistCard (вкладка ЭФФЕКТЫ и ноутбук мастера) — открытые вопросы сверху, ответ мастера голосом ассистента, снять, замолчать;
   P.assistSum — одной строкой для шапки и внимания. Пультам центр шлёт {t:'asks', list, on, quiet, live}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), cur = null, mine = [], note = '', all = null, U = null, form = {}, sending = '', again = '';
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
  function answer(q) { return q.say && P.game.assist.text && (q.st === 'done' || q.st === 'say') ? q.say : ''; }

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
    if (!Net.up) { P.sound('err'); note = 'НЕТ СВЯЗИ'; draw(); return; }
    P.sound('key'); note = ''; sending = SG.uid('q');
    Net.send({ t: 'asst', id: sending, text: s });
    draw();
  }
  function draw() {
    if (!cur) return;
    cur.log.innerHTML = '';
    mine.slice(-4).forEach(function (q) {
      var d = el('div', 'as-q'), a = answer(q), t = status(q);
      d.appendChild(el('p', 'as-t', q.text));
      if (t) d.appendChild(el('p', 'as-s', t));
      if (a) d.appendChild(el('p', 'as-a', a));
      cur.log.appendChild(d);
    });
    cur.err.textContent = note; cur.err.hidden = !note;
    cur.go.disabled = mine.some(busy);
  }
  Net.on('asst', function (o) {
    var was = {}, lost = mine.filter(function (q) { return busy(q) && Array.isArray(o.list) && !o.list.some(function (x) { return x.id === q.id; }); }); mine.forEach(function (q) { was[q.id] = q.st; });
    mine = Array.isArray(o.list) ? o.list : [];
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
  Net.on('reset', function () { mine = []; close(); });
  P.on('login', function () { mine = []; close(); });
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
    var h = U.h, A = P.game.assist, l = ((all && all.list) || []).slice().reverse(), sum = P.assistSum();
    if (!Net.up || !all) return U.card('АССИСТЕНТ', h('p', { class: 'hint', text: !Net.up ? 'Нет связи с центром.' : 'Центр этой сборки об ассистенте не знает — обновите приложение на телефоне, где центр.' }));
    if (!all.on) return U.card('АССИСТЕНТ', h('p', { class: 'hint', text: 'Правила ещё не отправлены: игроки спросить не могут.' }));
    l.sort(function (x, y) { function w(q) { return urgent(q) ? 0 : need(q) ? 1 : busy(q) ? 2 : 3; } return w(x) - w(y) || y.at - x.at; });
    function one(q) {
      var inp = h('input', { type: 'text', class: 'cin as-in', value: form[q.id] || '', placeholder: 'ответить его голосом', autocomplete: 'off' });
      inp.addEventListener('input', function () { form[q.id] = inp.value; });
      return h('div', { class: 'as-one' + (urgent(q) ? ' u' : need(q) ? ' n' : '') },
        h('p', { class: 'as-t', text: (q.name || 'микрофон') + ': ' + q.text }),
        h('p', { class: 'as-s', text: (ST[q.st] || q.st) + (q.kind === 'no' ? ', в записях нет' : q.kind === 'alarm' ? ', ПОХОЖЕ НА НАСТОЯЩУЮ БЕДУ' : '') + (q.why ? ' — ' + q.why : '') + (q.by === 'master' ? ' — вами' : '') }),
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
      l.length ? l.slice(0, 12).map(one) : h('p', { class: 'hint', text: 'Вопросов ещё не было.' }));
  }
  P.assistCard = function (u) { U = u; return U.h('div', { id: 'casst-box' }, card()); };
})();
