/* СИГНАЛЫ — П66, блок К12 плана, часть в: психотест (06, 182, 603, 882). Поля — SG.normPsy (src/common/logic.js).
   Ведущий (psy.by) открывает предмет ИНВ, выбирает тест, сканирует бейдж. Вопрос: у ведущего — картинка и фраза; произнёс (или нажал
   «СПРОСИЛ») — у опрашиваемого на flashSec секунд другая картинка, потом прежняя и два длинных ответа; у ведущего через FOG с проявляются
   два коротких — он отмечает, что услышал. Что показано опрашиваемому, ведущий не видит. У ответа с отметкой stop через 10 с — «НЕ ГОВОРИ»
   (если опрашиваемый включил подсказки). Конец — вывод по главе и шкалы по отмеченным ответам.
   Центр: psy:<ведущий> = {id, acc, i, st: ask | flash | ans | end, at, picks, hints}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), drawn = '', FOG = 4000;
  box.id = 'psyw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function put(by, v) { Net.set('psy:' + by, v); if (Net.state) Net.state['psy:' + by] = v; }
  function testOf(v) { return v && SG.byId(P.game.psy, v.id); }
  function mineTests() { return P.game.psy.filter(function (t) { return t.by === me() && (P.state.chapter || 1) >= t.ch && !S()['psydone:' + t.id]; }); }
  P.psyItems = function () { return P.game && P.acc() && P.game.psy.some(function (t) { return t.by === me(); }) ? [{ key: 'psy', label: T('psyName'), icon: 'apps', act: list }] : []; };
  function list() {
    var l = mineTests();
    P.sound('key');
    P.dialog({ title: T('psyName'), cls: 'instr psy-list', text: l.length ? '' : T('lookNone'), buttons: l.map(function (t) { return { label: t.title, fn: function () { P.scanOverlay(t.title.toUpperCase(), T('depBadge'), function (c) { P.psyScan(t.id, c); }, 'instr', { cam: true }); } }; }).concat([{ label: 'ЗАКРЫТЬ', cls: 'dim' }]) });
  }
  P.psyScan = function (id, code) {
    var t = SG.byId(P.game.psy, id), a = SG.badgeAcc(P.game, code);
    if (!t || !a || a.id === me() || (t.who.length && t.who.indexOf(a.id) < 0)) { P.sound('err'); return; }
    if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop();
    if (!Net.up) { P.sound('err'); return; }
    put(me(), { id: id, acc: a.id, i: 0, st: 'hint', at: Net.now(), picks: [], hints: null });
  };
  function cur() {   // {v, t, by, role}
    var r = null;
    if (P.game && P.acc()) Object.keys(S()).forEach(function (k) {
      var v = S()[k], by = k.slice(4);
      if (r || !/^psy:/.test(k) || !v || !testOf(v) || Net.now() - v.at > 1800000) return;
      if (by === me()) r = { v: v, t: testOf(v), by: by, role: 'by' }; else if (v.acc === me() && v.st !== 'end') r = { v: v, t: testOf(v), by: by, role: 'acc' };
    });
    return r;
  }
  P.psyOn = function () { return !!cur(); };
  function go(c, ch) { put(c.by, Object.assign({}, c.v, { at: Net.now() }, ch)); draw(); }
  function asked(c) { var q = c.t.steps[c.v.i]; go(c, { st: q.flash ? 'flash' : 'ans' }); }
  P.psyHeard = function (text) { var c = cur(); if (!c || c.role !== 'by' || c.v.st !== 'ask') return false; var q = c.t.steps[c.v.i]; if (!q || !SG.sayOk(q.q, text, P.game.voice.strict)) return false; asked(c); return true; };
  P.psyWords = function () { var c = cur(), q = c && c.role === 'by' && c.v.st === 'ask' ? c.t.steps[c.v.i] : null; return q ? [q.q] : []; };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, fn, cls) { var b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', function () { P.sound('key'); fn(); }); box.appendChild(b); return b; }
  function pic(name, cls) { var u = name && P.mediaUrl(name); if (!u) return; var i = el('img', cls || ''); i.src = u; i.alt = ''; box.appendChild(i); }
  function draw() {
    var c = cur();
    if (!c) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; drawn = ''; if (P.voiceSync) P.voiceSync(); } return; }
    var v = c.v, t = c.t, q = t.steps[v.i], ago = Net.now() - v.at;
    if (v.st === 'flash' && ago > (window.SG_FLASH_MS || t.flashSec * 1000) && (c.role === 'by' || ago > t.flashSec * 1000 + 2500)) { go(c, { st: 'ans' }); return; }
    var fog = v.st === 'ans' && ago > (window.SG_FOG_MS != null ? window.SG_FOG_MS : FOG), stopIt = v.st === 'ans' && ago > (window.SG_STOP_MS || 10000) && v.hints;
    var key = c.role + v.st + v.i + v.at + fog + stopIt;
    if (key === drawn) return;
    if (box.hidden) P.sound('note');
    drawn = key; box.hidden = false; box.innerHTML = ''; box.className = c.role + ' ' + v.st;
    if (c.role === 'by') {
      if (v.st === 'end') { result(c); return; }
      box.appendChild(el('div', 'say-title', t.title + (q ? ' · ' + (v.i + 1) + ' из ' + t.steps.length : '')));
      if (v.st === 'hint') { box.appendChild(el('div', 'duel-t', T('psyWait'))); }
      else {
        pic(q.pic);
        box.appendChild(el('div', 'psy-q', q.q));
        if (v.st === 'ask') btn(T('psyAsked'), function () { asked(c); });
        else if (fog) q.a.forEach(function (a, j) { btn(a.short, function () { next(c, j); }, 'psy-fog').setAttribute('data-j', j); });
        else box.appendChild(el('div', 'psy-mist'));
      }
      btn('ПРЕРВАТЬ', function () { put(me(), null); draw(); }, 'dim');
    } else {
      if (v.st === 'hint') { box.appendChild(el('div', 'say-title', T('psyHints'))); btn('ДА', function () { go(c, { st: 'ask', hints: true }); }); btn('НЕТ', function () { go(c, { st: 'ask', hints: false }); }, 'dim'); }
      else if (v.st === 'flash') pic(q.flash, 'flash');
      else {
        pic(q.pic);
        if (v.st === 'ans') q.a.forEach(function (a) { var p = el('p', 'psy-a', a.long || a.short); if (a.stop && stopIt) p.appendChild(el('span', 'psy-stop', T('psyStop'))); box.appendChild(p); });
      }
    }
    if (P.voiceSync) P.voiceSync();
  }
  function next(c, j) {
    var picks = c.v.picks.concat([j]), last = picks.length >= c.t.steps.length;
    go(c, last ? { st: 'end', picks: picks } : { st: 'ask', i: c.v.i + 1, picks: picks });
    if (last) { Net.set('psydone:' + c.t.id, { acc: c.v.acc, at: Net.now(), picks: picks }); Net.msg(['role:terminal'], 'event', { name: 'psy-done', acc: c.v.acc, test: c.t.id }); P.doActions(c.t.doneActions); }
  }
  function result(c) {
    box.appendChild(el('div', 'say-title', c.t.title));
    SG.psyScore(c.t, c.v.picks).forEach(function (s) { var d = el('div', 'psy-par'); d.appendChild(el('span', '', s.name + ' — ' + s.pct + ' %')); var b = el('i'); b.style.width = s.pct + '%'; d.appendChild(b); box.appendChild(d); });
    if (c.t.result) box.appendChild(el('div', 'psy-q', c.t.result));
    btn('ЗАКРЫТЬ', function () { put(me(), null); draw(); });
  }
  setInterval(function () { if (P.game && P.state && !P.preview) draw(); }, 300);
  P.on('login', function () { drawn = ''; });
})();
