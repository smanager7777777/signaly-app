/* СИГНАЛЫ — П63, блок К11 плана: горячая линия (06, 201, 516, 879, 896, 897, 914). Поля — game.line (SG.normLine).
   Номер набирают в КОД (с главы line.ch). Окно: заголовок, поле, куда идёт всё, что слышит микрофон (можно и набрать), таймер secs;
   фильтр в это время молчит. Прозвучал повод (line.triggers — по строке; line.useCensor — и всё, на что срабатывает фильтр) — «вас
   слышат» и действия okActions (открыть задание, временный перехват); нет — попробуйте позже, можно звонить снова. Удалось — один раз
   (line:<персонаж> = {at}). denyWho — «линия недоступна» всегда. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var cur = null, box = document.createElement('div');
  box.id = 'linew'; box.hidden = true;
  document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function L() { return P.game && P.game.line && P.game.line.on ? P.game.line : null; }
  function me() { return P.state && P.state.account; }
  function win(text, warn) { P.sound(warn ? 'err' : 'ok'); P.dialog({ title: L().title, warn: warn, cls: 'line-win', text: text }); }
  P.lineOn = function () { return !!cur; };
  P.lineDone = function () { return !!((Net.state || {})['line:' + me()] || P.mine().lineAt); };
  /* набран номер (player.js, enter); true — это он */
  P.lineCode = function (raw) {
    var l = L();
    if (!l || !P.acc() || !l.code || SG.norm(raw) !== SG.norm(l.code) || (P.state.chapter || 1) < l.ch) return false;
    if (l.denyWho.indexOf(me()) >= 0) { win(l.denyText || T('lineDeny'), true); return true; }
    if (P.lineDone()) { win(l.noText || T('lineNo'), true); return true; }
    open(l);
    return true;
  };
  function el(tag, cls, text) { var e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }
  function open(l) {
    P.sound('key');
    box.innerHTML = '';
    box.appendChild(el('div', 'say-title', l.title));
    box.appendChild(el('div', 'line-ask', l.ask || T('lineAsk')));
    var t = document.createElement('textarea');
    t.className = 'line-in'; t.rows = 8;
    box.appendChild(t);
    box.appendChild(el('div', 'say-time'));
    var b = el('button', 'btn dim', 'ЗАВЕРШИТЬ');
    b.addEventListener('click', end);
    box.appendChild(b);
    box.hidden = false;
    cur = { t: t, till: Date.now() + (window.SG_LINE_MS || l.secs * 1000) };
    if (P.censorHold) P.censorHold(cur.till - Date.now() + 3000);
    if (P.attachKbd) P.attachKbd(t, t, { start: 'ru' });
    if (P.voiceSync) P.voiceSync();
    tick();
  }
  P.lineHeard = function (text) {
    if (!cur) return false;
    var x = SG.voiceNorm(text).replace(/\[unk\]/g, '…');
    cur.t.value += (cur.t.value ? '\n' : '') + x;
    cur.t.scrollTop = cur.t.scrollHeight;
    return true;
  };
  function tick() {
    if (!cur) return;
    var s = Math.ceil((cur.till - Date.now()) / 1000);
    box.querySelector('.say-time').textContent = Math.max(0, s) + ' С';
    if (s <= 0) end();
  }
  setInterval(tick, 500);
  function hide() { cur = null; box.hidden = true; box.innerHTML = ''; if (P.voiceSync) P.voiceSync(); }
  function end() {
    if (!cur) return;
    var l = L(), ok = SG.lineHit(P.game, cur.t.value);
    hide();
    if (P.censorHold) P.censorHold(0);
    if (!l || !P.acc()) return;
    if (!ok) { win(l.noText || T('lineNo'), true); return; }
    var at = Net.now();
    P.mine().lineAt = at;
    P.save();
    if (Net.url) { Net.set('line:' + me(), { at: at }); Net.msg(['role:terminal'], 'event', { name: 'line-ok' }); }
    win(l.okText || T('lineOk'), false);
    P.doActions(l.okActions);
  }
  P.on('login', function () { if (cur) hide(); });
})();
