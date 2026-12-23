/* СИГНАЛЫ — П68, блок К12 плана, часть г: планшеты и их ремонт (06, 695, 734–742, 803, 811, 836, 870). Поля — SG.normTablets
   (game.tablets), SG.normTablet (block.tablet), доля и текст — SG.tabletStat, SG.tabletText (src/common/logic.js).
   Файл с tablet, который открылся владельцу, — не в «Документах», а предметом ИНВ: сломан → починен (проступают буквы, 10–70 %) →
   восстановлен (mine().tabOpen) — предмет пропал, файл пришёл как новый. Центр: tablet:<владелец>:<блок> = {found, at, by, way, p, open}:
   найден; at — починен; by — кем ('' — сам); p — доля; open — открыть целиком (пульт).
   Чинят: владелец показывает код (SGTAB:…), мастер по ремонту сканирует — инструментом (предмет ИНВ есть, пока есть что чинить; потом
   перегрев coolMin мин), «действием» или начинает «допрос»: tabtalk:<владелец>:<блок> = {by, acc, id, at, got, last, off, fails} —
   фразы на его экране, засчитывает телефон владельца (услышал сам; со второй попытки — и кнопкой), после каждой — «реакция».
   Сам чинится: пришла минута tablet.at; все файлы перед ним прочитаны — через autoMin мин (от последнего или от находки); чинить
   некому (все в авторежиме или исчерпали своё) — через autoMin мин после находки. Глава прошла — открывается целиком. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), drawn = '', sig = '', win = null, GRACE = 3000;
  box.id = 'tabw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function C() { return P.game.tablets || (P.game.tablets = SG.normTablets(null)); }
  function me() { return P.state && P.state.account; }
  function M() { return window.SG_TAB_MIN || 60000; }
  function put(k, v) { Net.set(k, v); if (Net.state) Net.state[k] = v; }
  function say(fn) { if (!(P.storyHold && P.storyHold(false, fn))) P.later(fn); }
  function info(title, text, bad) { P.sound(bad ? 'err' : 'ok'); P.dialog({ title: title, warn: !!bad, cls: 'instr tablet-info', text: text }); return true; }
  function minNow() { return Math.max(0, (Net.now() - (P.state.chapterAt || Net.now())) / M()); }
  function roleOf(id) { var a = SG.byId(P.game.accounts, id); return a ? a.profession || a.name || '?' : '?'; }
  function free(b, owner) { return SG.tabletFixers(P.game, b, owner, S()).filter(function (f) { return f.left !== 0 && !S()['auto:' + f.acc]; }); }
  function needText(b, owner) {   // 741: кто может починить
    var l = free(b, owner).map(function (f) { return roleOf(f.acc) + (f.way === 'solder' ? ' (' + T('tabTool').toLowerCase() + ')' : ''); });
    return l.length ? T('tabNeed') + ' ' + l.join(' или ') + '.' : T('tabNobody');
  }

  /* ---------- владелец ---------- */
  function list() { return P.game && P.acc() ? SG.tabletBlocks(P.game, P.flatState()).filter(function (b) { return b.tablet; }) : []; }
  function rec(b) { return P.mine().tabAt[b.id]; }
  function cen(b) { return S()[SG.tabletKey(me(), b.id)] || null; }
  function fixed(b) { var v = cen(b), r = rec(b); return !!((v && v.at) || (r && r.fix)); }
  function stat(b) {
    var r = rec(b), past = !!r && (P.state.chapter || 1) > Math.max(+b.chapter || 1, r.ch || 1);
    var s = SG.tabletStat(P.game, b, me(), { read: P.mine().storyRead, st: S(), min: minNow(), past: past });
    s.past = past;
    return s;
  }
  P.tabletCls = function (b) { return b.tablet && P.acc() && !fixed(b) ? ' broken' : ''; };
  P.tabletStat = function (id) { var b = SG.byId(P.game.blocks, id), s = stat(b); s.fixed = fixed(b); s.open = !!P.mine().tabOpen[id]; return s; };   // проверки

  P.tabletWin = function (b) {
    var d = document.createElement('div'), st = document.createElement('div'), tx = document.createElement('div'), ok = fixed(b);
    d.appendChild(st); d.appendChild(tx);
    win = { b: b, st: st, tx: tx, n: 0, ok: ok };
    paintWin();
    P.dialog({ title: T('tabName'), warn: !ok, cls: 'tablet tablet-win', html: d, buttons: ok ? [{ label: 'ЗАКРЫТЬ', cls: 'dim' }] : [{ label: T('tabCode'), fn: function () { showCode(b); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
  };
  function paintWin() {
    var b = win.b, ok = win.ok, s = ok ? stat(b).share : 0, pc = Math.round(s * 100);
    win.n++;
    win.st.className = 'tabl-st' + (ok ? ' on' : '');
    win.st.textContent = ok ? T('tabRest') + ': ' + pc + ' %' : T('tabBroken') + '. ' + needText(b, me());
    if (ok) { var bar = document.createElement('div'), i = document.createElement('i'); bar.className = 'tabl-bar'; i.style.width = pc + '%'; bar.appendChild(i); win.st.appendChild(bar); }
    win.tx.className = 'rich garbled tabl-tx' + (ok ? '' : ' off');
    win.tx.innerHTML = (b.items || []).filter(function (it) { return it.type === 'text'; }).map(function (it, j) { return SG.markup(SG.tabletText(P.fillVars(it.text), s, b.id + ':' + j, win.n)); }).join('');
  }
  function showCode(b) {
    if (fixed(b)) return;
    var d = document.createElement('div');
    d.style.textAlign = 'center';
    if (window.qrcode) d.appendChild(P.qr(SG.tabletCode(me(), b.id), 260));
    var p = document.createElement('p'); p.textContent = T('tabCodeHint') + ' ' + needText(b, me()); d.appendChild(p);
    P.dialog({ title: T('tabName'), cls: 'tablet tablet-qr', html: d, buttons: [{ label: 'ЗАКРЫТЬ', cls: 'dim' }] });
  }
  function shown(cls) { return document.querySelector('#dlg.on.' + cls); }

  function owner() {
    var m = P.mine(), ch = false, now = Net.now();
    list().forEach(function (b) {
      var k = SG.tabletKey(me(), b.id), v = cen(b), r = rec(b);
      if (!r) {
        r = m.tabAt[b.id] = { t: now, ch: P.state.chapter || 1 }; ch = true;
        if (P.jr) P.jr('нашёл планшет', b.id);
        say(function () { P.notice(T('itemGot'), T('tabName') + '. ' + (fixed(b) ? '' : T('tabBroken') + '. ' + needText(b, me()))); });
      }
      if (!v && Net.up) { v = r.fix ? { found: r.t, at: r.fix, by: '' } : { found: r.t }; put(k, v); }
      if (v && !v.found && Net.up) { v = Object.assign({}, v, { found: r.t }); put(k, v); }
      var s = stat(b), done = fixed(b);
      if (!done) {
        var from = Math.max(r.t, s.last ? s.last + now - Date.now() : 0), late = now - (s.files ? r.t : from) >= C().autoMin * M();
        if ((b.tablet.at && s.due) || s.past || (v && v.open) || (late && (!s.files || !free(b, me()).length))) {
          r.fix = now; ch = done = true;
          if (Net.up) put(k, Object.assign({}, v, { at: now, by: '', way: 'auto' }));
        }
      }
      if (done && !m.tabTold[b.id]) {
        m.tabTold[b.id] = now; ch = true;
        if (shown('tablet-qr') || shown('tablet-win')) P.closeTop();
        if (!s.full) say(function () { P.notice(T('tabName'), T('tabOn')); });
      }
      if (done && v && v.at && v.p !== s.share && Net.up && !s.full) put(k, Object.assign({}, cen(b), { p: s.share }));
      if ((done && s.full) || (v && v.open)) {
        m.tabOpen[b.id] = now; ch = true;
        if (shown('tablet-win') || shown('tablet-qr')) P.closeTop();
        if (Net.up) { put(k, Object.assign({}, cen(b), { p: 1, open: true })); Net.msg(['role:terminal'], 'event', { name: 'tablet-open', acc: me() }); }
        if (P.jr) P.jr('планшет восстановлен', b.id);
        P.renderData();
        say(function () { P.notice(T('tabOpen'), b.title || '', { buttons: [{ label: 'ОТКРЫТЬ', fn: function () { P.openBlock(b); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); });
      }
    });
    if (ch) P.save();
  }

  /* ---------- кто чинит ---------- */
  function mineWay() { return C().fixers.filter(function (f) { return f.acc === me(); })[0] || null; }
  function left() { var f = mineWay(); return f ? (f.n ? Math.max(0, f.n - SG.tabletUsed(S(), me())) : 99) : 0; }
  /* 740: инструмент появляется с первым найденным планшетом; починил всё своё или чинить больше нечего — пропадает */
  function work() {
    return Object.keys(S()).some(function (k) { return /^tablet:/.test(k) && S()[k]; }) && P.game.blocks.some(function (b) {
      return b.tablet && (b.who.length ? b.who : P.game.accounts.map(function (a) { return a.id; })).some(function (o) {
        var v = S()[SG.tabletKey(o, b.id)];
        return o !== me() && (v ? !v.at : (P.state.chapter || 1) <= (+b.chapter || 1)) && (!b.tablet.fix.length || b.tablet.fix.indexOf(me()) >= 0);
      });
    });
  }
  function hot() { return Math.max(0, (P.mine().tabHot || 0) - Net.now()); }
  P.tabletItems = function () {
    var f = P.game && P.acc() ? mineWay() : null;
    return f && f.way === 'solder' && ((left() && work()) || hot()) ? [{ key: 'solder', label: T('tabTool'), icon: 'solder', act: tool }] : [];
  };
  function tool() {
    P.sound('key');
    if (hot()) { info(T('tabTool'), T('tabHot'), true); return; }
    P.scanOverlay(T('tabTool').toUpperCase(), T('tabToolHint'), function (c) { if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop(); if (!P.tabletScan(c, 'solder')) { P.sound('err'); P.dialog({ title: T('tabTool'), warn: true, cls: 'instr', text: T('lookNone') }); } }, 'instr', { cam: true });
  }
  P.tabletTool = tool;

  /* скан кода планшета (player.js, enter; app — предмет или прибор); true — разобрано */
  P.tabletScan = function (raw, app) {
    if (!P.game || !P.acc()) return false;
    var x = SG.tabletByCode(P.game, raw);
    if (!x) return false;
    var b = x.b, k = SG.tabletKey(x.acc, b.id), v = S()[k], name = T('tabName');
    if (x.acc === me()) return info(name, T('tabOwn'), true);   // 737
    if (v && v.at) return info(name, T('tabAlready'), true);
    var need = T('tabBroken') + '. ' + needText(b, x.acc);
    if (app === 'look') return info(name, need);
    var f = SG.tabletFixers(P.game, b, x.acc, S()).filter(function (q) { return q.acc === me(); })[0];
    if (!f) return info(name, need, true);
    if (!f.left) return info(name, T('tabLimit'), true);
    if (f.way === 'solder' ? app !== 'solder' : app && app !== 'use' && app !== 'spec') return info(name, need, true);
    if (!Net.up) return info(name, T('noLink'), true);
    if (f.way === 'talk' && SG.rowsOf(C().phrases).length) return talkGo(x);
    fix(x, f.way);
    return true;
  };
  function fix(x, way) {
    var k = SG.tabletKey(x.acc, x.b.id), v = S()[k];
    if (v && v.at) return info(T('tabName'), T('tabAlready'), true);
    put(k, Object.assign({}, v, { at: Net.now(), by: me(), way: way }));
    if (way === 'solder') { P.mine().tabHot = Net.now() + C().coolMin * M(); P.save(); }
    Net.msg(['role:terminal'], 'event', { name: 'tablet-fixed', acc: x.acc, by: me() });
    if (P.jr) P.jr('починил планшет', '', roleOf(x.acc));
    P.doActions(x.b.tablet.fixActions);
    return info(T('tabName'), T('tabFixed'));
  }

  /* ---------- «допрос» (739, 803) ---------- */
  function talkKey(v) { return 'tabtalk:' + v.acc + ':' + v.id; }
  function talkGo(x) {
    var k = 'tabtalk:' + x.acc + ':' + x.b.id, v = S()[k], now = Net.now();
    if (v && v.off && now - v.at < C().againSec * 1000) return info(T('tabName'), T('tabSilent'), true);
    put(k, { by: me(), acc: x.acc, id: x.b.id, at: now, got: [], last: 0, fails: v ? v.fails || 0 : 0 });
    P.sound('ok');
    draw();
    return true;
  }
  function cur() {
    var r = null;
    if (P.game && P.acc()) Object.keys(S()).forEach(function (k) {
      var v = /^tabtalk:/.test(k) ? S()[k] : null, b = v && !v.off && SG.byId(P.game.blocks, v.id);
      if (!r && b && b.tablet && (v.by === me() || v.acc === me()) && Net.now() - v.at < C().talkSec * 1000 + (v.by === me() ? 1e9 : GRACE)) r = { v: v, b: b, role: v.by === me() ? 'by' : 'acc' };
    });
    return r;
  }
  function phrases() { return SG.rowsOf(C().phrases); }
  function need() { return Math.min(C().talkN, phrases().length); }
  P.tabletTalk = function () { return !!cur(); };
  P.tabletWords = function () { return cur() ? phrases() : []; };
  P.tabletHeard = function (text) {
    var c = cur(), hit = -1;
    if (!c) return false;
    if (c.role === 'acc') { phrases().forEach(function (p, i) { if (hit < 0 && c.v.got.indexOf(i) < 0 && SG.sayOk(p, text, P.game.voice.strict)) hit = i; }); if (hit >= 0) count(c, hit); }
    return true;   // пока идёт «допрос», фильтр на обоих телефонах молчит
  };
  function wait(v) { return v.last ? Math.max(0, C().talkGap * 1000 - (Net.now() - v.last)) : 0; }
  function count(c, i) {
    if (wait(c.v) || c.v.got.length >= need()) return;
    put(talkKey(c.v), Object.assign({}, c.v, { got: c.v.got.concat([i]), last: Net.now() }));
    react();
    draw();
  }
  function react() {   // 803: реплики — случайно, без повторов, пока не прозвучат все
    var l = C().sounds.filter(function (f) { return P.mediaUrl(f); }), m = P.mine();
    if (navigator.vibrate) navigator.vibrate([80, 60, 200]);
    if (!l.length) { P.sound('note', { loud: true }); return; }
    if (!Array.isArray(m.tabSnd)) m.tabSnd = [];
    var fresh = l.filter(function (f) { return m.tabSnd.indexOf(f) < 0; });
    if (!fresh.length) { m.tabSnd = []; fresh = l; }
    var f = fresh[Math.floor(Math.random() * fresh.length)];
    m.tabSnd.push(f); P.saveSoon();
    P.tabletReact = f;   // проверки
    P.loudFile(P.mediaUrl(f));
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, fn, cls) { var b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', function () { P.sound('key'); fn(); }); box.appendChild(b); return b; }
  function draw() {
    var c = cur();
    if (c && c.role === 'by') {
      var x = { acc: c.v.acc, b: c.b }, done = S()[SG.tabletKey(x.acc, x.b.id)];
      if (done && done.at) { put(talkKey(c.v), null); c = null; }   // починил другой или сам
      else if (c.v.got.length >= need()) { put(talkKey(c.v), null); c = null; P.later(function () { fix(x, 'talk'); }); }
      else if (Net.now() - c.v.at >= C().talkSec * 1000) { put(talkKey(c.v), Object.assign({}, c.v, { off: true, at: Net.now(), fails: c.v.fails + 1 })); c = null; P.later(function () { info(T('tabName'), T('tabSilent'), true); }); }
    }
    if (!c) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; drawn = ''; if (P.voiceSync) P.voiceSync(); } return; }
    var v = c.v, key = c.role + v.at + v.got.join();
    if (key !== drawn) {
      var opened = box.hidden;
      drawn = key; box.hidden = false; box.innerHTML = ''; box.className = c.role;
      box.appendChild(el('div', 'say-title', c.role === 'by' ? T('tabSay') : T('tabHear')));
      if (c.role === 'by') phrases().forEach(function (p, i) { box.appendChild(el('div', 'deb-line' + (v.got.indexOf(i) >= 0 ? ' got' : ''), p)); });
      box.appendChild(el('div', 'say-text', v.got.length + ' из ' + need()));
      box.appendChild(el('div', 'say-hint'));
      box.appendChild(el('div', 'say-time'));
      if (c.role === 'by') btn('ПРЕРВАТЬ', function () { put(talkKey(v), null); draw(); }, 'dim');
      else if (v.fails) btn(T('tabHeard'), function () { var q = cur(), i = q ? phrases().map(function (p, j) { return j; }).filter(function (j) { return q.v.got.indexOf(j) < 0; })[0] : null; if (q && i != null) count(q, i); });
      if (opened) { if (c.role === 'acc') P.sound('note'); if (P.voiceSync) P.voiceSync(); }
    }
    var w = Math.ceil(wait(v) / 1000);
    box.querySelector('.say-hint').textContent = w ? '…' + w + ' С' : '';
    box.querySelector('.say-time').textContent = Math.max(0, Math.ceil((v.at + C().talkSec * 1000 - Net.now()) / 1000)) + ' С';
  }

  setInterval(function () {
    if (!P.game || !P.state || P.preview) return;
    if (P.acc() && P.game.blocks.some(function (b) { return b.tablet; })) {
      owner();
      var n = list().map(function (b) { return b.id + fixed(b); }).join() + P.tabletItems().length;
      if (n !== sig) { sig = n; if (P.invRefresh) P.invRefresh(); }
    }
    draw();
  }, 500);
  setInterval(function () { if (win) { if (win.tx.isConnected && shown('tablet-win')) { if (!document.hidden) paintWin(); } else win = null; } }, 700);
  P.on('login', function () { drawn = ''; sig = ''; win = null; });

  /* ---------- пульт ---------- */
  P.tabletCard = function (U) {
    var l = [];
    P.game.blocks.forEach(function (b) {
      if (!b.tablet) return;
      P.game.accounts.forEach(function (a) { var v = S()[SG.tabletKey(a.id, b.id)]; if (v || (b.who.indexOf(a.id) >= 0)) l.push({ a: a, b: b, v: v || {} }); });
    });
    return U.card('ПЛАНШЕТЫ', l.length ? l.map(function (x) {
      var v = x.v, k = SG.tabletKey(x.a.id, x.b.id), st = v.open ? 'восстановлен' : v.at ? 'починен' + (v.by ? ' (' + roleOf(v.by) + ')' : ' (сам)') + ', раскрыто ' + Math.round((v.p || 0.1) * 100) + ' %' : v.found ? 'найден, сломан' : 'не найден';
      function go(o) { return function () { if (!U.need()) return; put(k, Object.assign({}, S()[k], o)); U.done(x.a.name); }; }
      return U.h('div', { class: 'tablet-row' }, U.h('p', { text: x.a.name + ' — ' + st }), v.found && !v.at ? U.btn('ПОЧИНИТЬ', go({ at: Net.now(), by: '', way: 'master' })) : null, v.found && !v.open ? U.btn('ВОССТАНОВИТЬ ЦЕЛИКОМ', go({ at: v.at || Net.now(), by: v.by || '', open: true })) : null);
    }) : U.h('p', { class: 'hint', text: 'Владельцы не выбраны.' }));
  };
})();
