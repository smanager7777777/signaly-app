/* СИГНАЛЫ — П72 (К6; 06, 203, 517, 793): письмо — особое задание, tasks[].perf = 'letter'. Окно на весь экран: подсказка (perfText), поле,
   голосовой ввод (работает и без функции «Голосовой ввод»), счёт времени (letterMin, минут; вышло — только напоминание, текст не
   пропадает) и знаков (letterMax). «ОТЛОЖИТЬ» — черновик остаётся на телефоне. Отправил (второе нажатие подтверждает) — ключ центра
   letter:<персонаж> = {text, at, task, acc, name, num}: печатает терминал; задание выполнено. Без сети — уходит при подключении.
   letterback = {at} (действие «Письма вернулись», терминал, пульт) — у каждого, кто отправил, один раз: окно «не доставлено» и письмо. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), cur = null, sentAt = 0;
  box.id = 'letw'; box.hidden = true; document.getElementById('dlg').parentNode.appendChild(box);   // рядом с окнами: они — поверх письма
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function open() { return P.game && P.acc() && P.tasksOpen ? P.tasksOpen().filter(function (t) { return t.perf === 'letter'; }) : []; }
  function drafts() { var m = P.mine(); if (!m.drafts || typeof m.drafts !== 'object') m.drafts = {}; return m.drafts; }
  function mine() { return S()['letter:' + me()] || P.mine().letter || null; }
  P.letterNeed = function () { return open().length > 0; };
  P.letterOn = function () { return !!cur; };
  /* окно выполненного задания (tasks.js) — своё письмо */
  P.letterInfo = function (t) { var v = t.perf === 'letter' ? mine() : null; return v && v.task === t.id ? '**' + T('letterYour') + '**\n' + v.text : ''; };

  P.letterOpen = function (t) {
    if (cur) close();
    var d = drafts()[t.id] || (drafts()[t.id] = { text: '', at: Date.now() }), ta = el('textarea', 'let-in'), time = el('span', 'let-time'), n = el('span', 'let-n'), row = el('div', 'let-row');
    box.innerHTML = '';
    box.appendChild(el('div', 'say-title', t.title));
    if (t.perfText) box.appendChild(el('p', 'let-ask', P.fillVars(t.perfText)));
    row.appendChild(time); row.appendChild(n); box.appendChild(row);
    ta.rows = P.kbdMode() === 'sys' ? 10 : 7; ta.value = d.text;
    box.appendChild(ta);
    cur = { t: t, d: d, ta: ta, time: time, n: n, sure: 0 };
    ta.addEventListener('input', function () { put(ta.value); });
    var mic = el('button', 'btn dim dict-note', '🎤 ДЕРЖАТЬ И ГОВОРИТЬ');
    P.dictateBtn(mic, function (s) { if (cur && cur.ta === ta) { put(ta.value + (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + s); ta.scrollTop = ta.scrollHeight; } }, true);
    box.appendChild(mic);
    var go = el('button', 'btn let-go', T('letterSend')), no = el('button', 'btn dim let-no', T('letterHold'));
    cur.go = go;
    go.addEventListener('click', function () {
      if (!ta.value.trim()) { P.sound('err'); ta.focus(); return; }
      if (Date.now() > cur.sure) { P.sound('key'); cur.sure = Date.now() + 4000; go.textContent = T('letterSure'); return; }
      send();
    });
    no.addEventListener('click', function () { P.sound('key'); close(); });
    box.appendChild(go); box.appendChild(no);
    box.hidden = false; box.scrollTop = 0;
    P.attachKbd(ta, ta, { auto: true, open: true, newline: true });
    if (P.voiceSync) P.voiceSync();
    tick();
  };
  function put(s) {
    var max = cur.t.letterMax;
    if (max && s.length > max) { s = s.slice(0, max); P.sound('err'); }
    if (cur.ta.value !== s) cur.ta.value = s;
    cur.d.text = s; cur.sure = 0;
    P.saveSoon(); tick();
  }
  function close() { cur = null; box.hidden = true; box.innerHTML = ''; if (P.game && P.state) P.save(); if (P.voiceSync) P.voiceSync(); }
  function send() {
    var t = cur.t, a = P.acc(), v = { text: cur.ta.value.trim(), at: Net.now(), task: t.id, acc: me(), name: a.name || '', num: a.num || '' };
    delete drafts()[t.id];
    P.mine().letter = v;
    close();
    push();
    if (P.jr) P.jr('письмо', t.id);
    P.taskDone(t.id);
  }
  /* отправить центру: без ответа — снова (ключ приходит только с ответом центра) */
  function push() {
    var v = P.game && P.acc() && !P.preview ? P.mine().letter : null, k = 'letter:' + me(), c = S()[k];
    if (!v || !Net.up || (c && c.at >= v.at) || Date.now() - sentAt < 8000) return;
    sentAt = Date.now();
    Net.set(k, v);
  }
  function tick() {
    if (!cur) return;
    if (!open().some(function (t) { return t.id === cur.t.id; })) { close(); return; }   // закрыли не здесь; черновик остаётся
    var x = cur.t, s = x.letterMin ? Math.ceil((cur.d.at + x.letterMin * (window.SG_LET_MIN || 60000) - Date.now()) / 1000) : -1;
    cur.time.textContent = !x.letterMin ? '' : s > 0 ? Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) : T('letterLate');
    cur.time.classList.toggle('late', !!x.letterMin && s <= 0);
    cur.n.textContent = x.letterMax ? cur.ta.value.length + ' / ' + x.letterMax : '';
    if (cur.sure && Date.now() > cur.sure) cur.sure = 0;
    if (!cur.sure) cur.go.textContent = T('letterSend');
  }
  /* письма вернулись */
  function back() {
    var b = P.game && P.acc() && !P.preview ? S().letterback : null, v = b && b.at ? mine() : null, m;
    if (!v || (P.autoMe && P.autoMe())) return;
    m = P.mine();
    if (m.letBack === b.at) return;
    m.letBack = b.at; P.save();
    P.notice(T('letterBack'), T('letterBackWhy') + '\n\n' + v.text);
  }
  setInterval(function () { tick(); push(); back(); }, 1000);
  P.on('login', function () { if (cur) close(); sentAt = 0; });

  /* пульт */
  P.letterCard = function (U) {
    var l = P.game.accounts.map(function (a) { return S()['letter:' + a.id]; }).filter(Boolean);
    return U.card('ПИСЬМА', U.h('p', { text: 'Отправлено: ' + l.length }),
      l.map(function (v) { return U.h('details', {}, U.h('summary', { text: (v.num ? v.num + ' · ' : '') + v.name }), U.h('p', { class: 'let-text', text: v.text })); }),
      U.btn('ПИСЬМА ВЕРНУЛИСЬ', function () { if (!U.need()) return; Net.set('letterback', { at: Net.now() }); U.done('ОТПРАВЛЕНО'); }, 'dim'),
      U.h('p', { class: 'hint', text: 'У каждого, кто отправил, — окно «не доставлено» и его письмо.' }));
  };
})();
