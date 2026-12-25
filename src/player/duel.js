/* СИГНАЛЫ — П64, блок К12 плана, часть а: потасовка «камень-ножницы-бумага», выстрел, сцена после него (06, 187, 188, 245, 418, 420, 798,
   863, 881, 882). Поля — SG.normDuel (src/common/logic.js).
   Ведущего телефона нет: каждый шаг пишет первый по списку участник в сети; молчит — через 2,5 с следующий.
   В3: выбыл (авторежим) посреди турнира — бой не ждёт, проходит соперник; выбыл победитель — победа последнему, кто проиграл.
   Центр: duelreq = {at, to}; duel = {id, n, at, pl, pairs, free, out, win, all — все участники}; dp:<пара> = {id, n, a, b, la, lb, dr, t, at, res, win};
   dc:<персонаж> = {k, c}; shot = {by, list, victim, at}; scene = {st, victim, at}: fall — у остальных только два раздела, у жертвы
   темно и запись; gone — тишина и заставка; dead — жертве не доставляется; back — минута без уведомлений, жертва выбирает цвет;
   end — остаются doseLeft доз на всех. Мошенник (cheat) видит выбор соперника; в финале проиграет: части 1 и 3 — всегда. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var C = [['r', 'КАМЕНЬ'], ['s', 'НОЖНИЦЫ'], ['p', 'БУМАГА']], box = el('div'), sbox = el('div'), drawn = '', sdrawn = '', mineC = 'r', aud = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  box.id = 'duelw'; box.hidden = true; document.body.appendChild(box);
  sbox.id = 'scenew'; sbox.hidden = true; document.getElementById('dlg').parentNode.appendChild(sbox);   // рядом с окнами: они — поверх разделов сцены
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function D() { return P.game && P.game.duel && P.game.duel.on ? P.game.duel : null; }
  function nameOf(id) { var a = SG.byId(P.game.accounts, id); return a ? a.name : '?'; }
  function put(k, v) { Net.set(k, v); if (Net.state) Net.state[k] = v; }
  function ev(name, more) { Net.msg(['role:terminal'], 'event', Object.assign({ name: name }, more || {})); }
  /* моя очередь писать шаг, назревший в момент since */
  function lead(list, since) { var l = list.filter(function (id) { return !S()['auto:' + id]; }).sort(), i = l.indexOf(me()); return i >= 0 && Net.now() - since >= i * 2500; }

  P.leadOf = lead;   // В3: и экспедиции (trip.js)
  function gone(id) { return !!S()['auto:' + id]; }
  /* 187: мошенник не побеждает никогда — даже если соперники выбыли вничью */
  function winner(x, on, out) {
    var c = [on, out, x.out].concat(x.pl, x.all || []).filter(function (id) { return id && !gone(id); });
    return c.filter(function (id) { return id !== D().cheat; })[0] || c[0] || on || x.pl[0];
  }

  function everyone() { return P.game.accounts.filter(function (a) { return !a.tester && !gone(a.id); }).map(function (a) { return a.id; }); }

  /* ---------- турнир ---------- */
  function step() {
    var d = D(), s = S(), q = s.duelreq, x = s.duel, now = Net.now();
    if (!d || !Net.up) return;
    if (q && q.at && (!x || x.id !== q.at)) {
      var pl = (q.to && q.to.length ? q.to : P.game.accounts.map(function (a) { return a.id; })).filter(function (id) { var a = SG.byId(P.game.accounts, id); return a && !a.tester && !s['auto:' + id]; });
      if (q.to && q.to.length === 1 && !pl.length) pl = everyone();   // Р5: названный выбыл — обычная потасовка
      else if (q.to && q.to.length === 1) {   // Р5 (796; П-115): назван один — он и победитель, без боя
        var ev1 = everyone();
        if (lead(ev1, q.at)) { put('duel', { id: q.at, n: 1, at: now, pl: pl, all: ev1, pairs: [], free: '', out: '', win: pl[0] }); ev('duel-start'); ev('duel-win', { acc: pl[0] }); }
        return;
      }
      if (pl.length > 1 && lead(pl, q.at)) { put('duel', Object.assign({ id: q.at, n: 1, at: now + d.restSec * 1000 / 3, pl: pl, all: pl, out: '' }, SG.duelPairs(pl))); ev('duel-start'); }
      return;
    }
    if (!x || !x.id) return;
    if (x.win) {   // победитель выбыл, не выстрелив
      var w = gone(x.win) && !(s.shot && s.shot.at >= x.id) ? winner(x, '', '') : '';
      if (w && w !== x.win && !gone(w) && lead(P.game.accounts.filter(function (a) { return !a.tester; }).map(function (a) { return a.id; }), s['auto:' + x.win].at || x.at)) { put('duel', Object.assign({}, x, { win: w, at: now })); ev('duel-win', { acc: w }); }
      return;
    }
    x.pairs.forEach(function (p, i) { pairStep(d, x, p, i, now); });
    var all = x.pairs.map(function (p, i) { return cur(x, i); });
    if (!all.every(function (y) { return y && y.win; })) return;
    var end = Math.max.apply(null, all.map(function (y) { return y.at; }).concat([x.at]));
    if (!lead(x.pl, end)) return;
    var on = all.map(function (y) { return y.win; }).filter(function (w) { return w !== '-'; }).concat(x.free ? [x.free] : []).filter(function (id) { return !gone(id); });
    var lost = all.filter(function (y) { return y.win !== '-'; }).map(function (y) { return y.win === y.a ? y.b : y.a; }), out = lost.length ? lost[lost.length - 1] : x.out;
    if (on.length < 2) { var win = winner(x, on[0], out); put('duel', Object.assign({}, x, { win: win, at: now })); ev('duel-win', { acc: win }); return; }
    put('duel', Object.assign({ id: x.id, n: x.n + 1, at: now + d.restSec * 1000, pl: on, all: x.all || x.pl, out: out }, SG.duelPairs(on)));
  }
  function cur(x, i) { var y = S()['dp:' + i]; return y && y.id === x.id && y.n === x.n ? y : null; }
  function key(x, i, t) { return x.id + '/' + x.n + '/' + i + '/' + t; }
  function pairStep(d, x, p, i, now) {
    var y = cur(x, i), who = p.filter(function (id) { return !gone(id); });
    if (who.length < 2) {   // выбыл — не ждём; оба — никто не проходит
      if (!(y && y.win) && now >= x.at && lead(who.length ? who : x.all || x.pl, x.at)) put('dp:' + i, Object.assign({ id: x.id, n: x.n, a: p[0], b: p[1], la: 0, lb: 0, dr: 0, t: 1 }, y || {}, { at: now, win: who[0] || '-' }));
      return;
    }
    if (p.indexOf(me()) < 0) return;
    if (!y) { if (now >= x.at && lead(who, x.at)) put('dp:' + i, { id: x.id, n: x.n, a: p[0], b: p[1], la: 0, lb: 0, dr: 0, t: 1, at: x.at }); return; }
    if (y.win) return;
    var due = y.at + d.pickSec * 1000 + 1000;
    if (now < due || !lead(who, due)) return;
    function ch(id) { var v = S()['dc:' + id]; return v && v.k && v.k.split('/').slice(0, 3).join('/') === x.id + '/' + x.n + '/' + i ? v.c : 'r'; }
    var fin = x.pairs.length === 1 && !x.free, r = SG.duelTurn(y, ch(p[0]), ch(p[1]), { cheat: d.cheat, final: fin, lives: d.lives, maxDraw: d.maxDraw });
    r.at = now + 3000;
    put('dp:' + i, r);
  }

  /* ---------- экран игрока ---------- */
  var ICON = { r: 'M-9 4 q-3 -9 4 -11 q6 -4 11 0 q6 4 3 11 q-9 5 -18 0z', s: 'M-8 9 L7 -8 M8 9 L-7 -8 M-8 9 a3 3 0 1 0 .1 0 M8 9 a3 3 0 1 0 .1 0', p: 'M-7 -9 H4 L8 -5 V9 H-7z M4 -9 V-5 H8' };
  function rad(sel, mid, midCol) {
    var s = '<svg viewBox="-60 -60 120 120" class="duel-rad">';
    C.forEach(function (c, i) {
      var a = -90 + i * 120, r1 = 20, r2 = 56;
      function pt(r, g) { var q = g * Math.PI / 180; return (r * Math.cos(q)).toFixed(1) + ' ' + (r * Math.sin(q)).toFixed(1); }
      var m = (a) * Math.PI / 180;
      s += '<g class="ray' + (sel === c[0] ? ' on' : '') + '" data-c="' + c[0] + '"><path d="M' + pt(r1, a - 32) + ' L' + pt(r2, a - 32) + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + pt(r2, a + 32) + ' L' + pt(r1, a + 32) + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + pt(r1, a - 32) + 'z"/>' +
        '<path class="ic" transform="translate(' + (39 * Math.cos(m)).toFixed(1) + ' ' + (39 * Math.sin(m)).toFixed(1) + ')" d="' + ICON[c[0]] + '"/></g>';
    });
    if (/^[rsp]$/.test(mid || '')) s += '<path class="mid" style="stroke:' + (midCol || '#fff') + '" d="' + ICON[mid] + '"/>';
    else if (mid) s += '<text class="midt" y="6">' + mid + '</text>';
    return s + '</svg>';
  }
  function hearts(n, l) { var s = ''; for (var i = 0; i < l; i++) s += i < l - n ? '♥ ' : '♡ '; return s; }
  function view() {
    var d = D(), x = S().duel, now = Net.now(), sh = S().shot;
    if (!d || !x || !x.id || !P.acc() || (P.autoMe && P.autoMe()) || (sh && sh.at >= x.id) || P.acc().tester) { hide(); return; }
    if (now - x.id > 7200000) { hide(); return; }
    if (x.win) { winView(d, x); return; }
    var i = -1;
    x.pairs.forEach(function (p, j) { if (p.indexOf(me()) >= 0) i = j; });
    if (i < 0) { set('w' + (x.free === me()), '<p class="duel-out">' + SG.esc(x.free === me() ? T('duelFree') : T('duelOut')) + '</p>', 'out'); return; }
    var y = cur(x, i), p = x.pairs[i], opp = p[0] === me() ? p[1] : p[0];
    if (!y || now < y.at) {
      if (y && y.res && y.at - now > 0 && !y.win) { result(d, y, opp); return; }
      set('r' + opp + Math.ceil((x.at - now) / 1000), '<p class="duel-t">' + SG.esc(T('duelOpp')) + '</p><p class="duel-n">' + SG.esc(nameOf(opp)) + '</p><p class="duel-sec">' + Math.max(0, Math.ceil(((y ? y.at : x.at) - now) / 1000)) + '</p>', '');
      return;
    }
    if (y.win) { if (y.res && now < y.at + 1) { result(d, y, opp); return; } set('e' + y.win, '<p class="duel-out">' + SG.esc(y.win === me() ? T('duelNext') : T('duelOut')) + '</p>', y.win === me() ? '' : 'out'); return; }
    var left = Math.ceil((y.at + d.pickSec * 1000 - now) / 1000), k = key(x, i, y.t), v = S()['dc:' + me()], ov = S()['dc:' + opp];
    if (!v || v.k !== k) { put('dc:' + me(), { k: k, c: mineC }); }
    var part = y.la + y.lb, fin = x.pairs.length === 1 && !x.free, peek = d.cheat === me() && !(fin && (part === 0 || part === 2));
    var mid = left <= 0 ? '…' : peek ? (ov && ov.k === k ? ov.c : 'r') : String(left);
    set('p' + k + mineC + mid + left, head(d, y, opp) + rad(mineC, mid, P.sendHex(opp)) + lives(d, y) + (peek && left > 0 ? '<p class="duel-sec">' + left + '</p>' : ''), 'play');
  }
  function head(d, y, opp) { return '<p class="duel-n">' + SG.esc(nameOf(opp)) + '</p>'; }
  function lives(d, y) { return '<p class="duel-h">' + hearts(y.a === me() ? y.la : y.lb, d.lives) + '</p>'; }
  function result(d, y, opp) {
    var r = y.res, oc = y.a === me() ? r.cb : r.ca, my = y.a === me() ? r.ca : r.cb, w = r.w === '-' ? T('duelDraw') : r.w === me() ? T('duelWon') : T('duelLost');
    set('q' + y.t + y.win, head(d, y, opp) + rad(my, oc, P.sendHex(opp)) + '<p class="duel-t">' + SG.esc(w) + '</p>' + lives(d, y), '');
  }
  var pick = [];
  function winView(d, x) {
    var w = x.win === me(), got = +S()['duelgot:' + x.id] >= x.at;
    if (!w) { set('W' + x.win, '<p class="duel-out">' + SG.esc(T('duelGive')) + '</p><p class="duel-n">' + SG.esc(nameOf(x.win)) + '</p>', ''); return; }
    if (!got) { set('G', '<p class="duel-t">' + SG.esc(T('duelTake')) + '</p><button class="btn" data-a="got">' + SG.esc(T('duelGot')) + '</button>', ''); return; }
    var can = pick.length >= d.minPick || pick.indexOf(me()) >= 0;
    set('V' + pick.join() + can, '<p class="duel-t">' + SG.esc(T('duelPick')) + '</p><div class="duel-list">' + P.game.accounts.filter(function (a) { return !a.tester && !S()['auto:' + a.id]; }).map(function (a) {
      return '<button class="btn dim' + (pick.indexOf(a.id) >= 0 ? ' on' : '') + '" data-v="' + SG.esc(a.id) + '">' + SG.esc(a.name) + '</button>'; }).join('') + '</div><button class="btn" data-a="fire"' + (can ? '' : ' disabled') + '>' + SG.esc(T('duelFire')) + '</button>', '');
  }
  function set(k, html, cls) { if (box.hidden) { box.hidden = false; P.sound('note'); if (P.voiceSync) P.voiceSync(); } if (k === drawn) return; drawn = k; box.className = cls || ''; box.innerHTML = html; }
  function hide() { if (box.hidden) return; box.hidden = true; box.innerHTML = ''; drawn = ''; pick = []; mineC = 'r'; }
  box.addEventListener('click', function (e) {
    var g = e.target.closest ? e.target.closest('[data-c],[data-a],[data-v]') : null, x = S().duel, d = D();
    if (!g || !x || !d) return;
    if (g.getAttribute('data-c')) { if (box.className === 'play') choose(g.getAttribute('data-c')); return; }
    P.sound('key');
    if (g.getAttribute('data-v')) { var v = g.getAttribute('data-v'), j = pick.indexOf(v); if (j < 0) pick.push(v); else pick.splice(j, 1); }
    else if (g.getAttribute('data-a') === 'got') { put('duelgot:' + x.id, Net.now()); ev('duel-got'); }
    else if (g.getAttribute('data-a') === 'fire' && (pick.length >= d.minPick || pick.indexOf(me()) >= 0)) {
      var vic = SG.duelVictim(pick, me(), d.cheat), at = Net.now();
      put('shot', { by: me(), list: pick.slice(), victim: vic, at: at });
      if (d.scene) put('scene', { st: 'fall', victim: vic, at: at });
      ev('shot', { acc: vic });
    }
    view();
  });
  function choose(c) {
    mineC = c;
    var x = S().duel, i = -1;
    x.pairs.forEach(function (p, j) { if (p.indexOf(me()) >= 0) i = j; });
    var y = i >= 0 && cur(x, i);
    if (y && !y.win && Net.now() < y.at + D().pickSec * 1000) put('dc:' + me(), { k: key(x, i, y.t), c: c });
    if (navigator.vibrate) navigator.vibrate(20);
    view();
  }
  P.duelPick = choose;   // проверки

  /* ---------- сцена после выстрела ---------- */
  function SC() { var s = S().scene; return D() && s && s.st && s.st !== 'end' ? s : null; }
  var NEXT = { fall: 'gone', gone: 'dead', dead: 'back', back: 'end' };
  function len(d, st) { var v = { fall: d.fallMin * 60, gone: d.goneSec, dead: d.deadMin * 60, back: d.backSec }[st] || 0; return (window.SG_SCENE && window.SG_SCENE[st] != null ? window.SG_SCENE[st] : v) * 1000; }
  P.sceneNow = function () { return SC(); };
  P.sceneOn = function () { var s = SC(), x = S().duel, sh = S().shot; return !!s || !!(D() && x && x.id && !(sh && sh.at >= x.id) && Net.now() - x.id < 7200000 && P.acc() && !P.acc().tester); };
  if (!P.restOn) P.restOn = function () { return P.sceneOn(); };
  /* уведомления ждут: жертва — всю сцену, остальные — заставку и последнюю минуту */
  P.hushOn = function () { var s = P.game && P.acc() ? SC() : null; return !!(s && (s.victim === me() || s.st === 'gone' || s.st === 'back')); };
  P.isDead = function (acc) { var s = P.game && SC(); return !!(s && s.victim === acc && s.st !== 'back'); };
  function sceneNext(s) {
    var n = NEXT[s.st];
    put('scene', { st: n, victim: s.victim, at: Net.now() });
    ev('scene-' + n);
    if (n === 'end' && D().doseLeft >= 0 && P.game.res.length) P.doActions(SG.doseReset(P.game, P.state.vars || {}, D().doseLeft, s.victim));
  }
  P.sceneSkip = function () { var s = SC(); if (s) sceneNext(s); };   // пульт
  function sceneStep() {
    var s = SC(), d = D();
    if (!s || !Net.up) return;
    var due = s.at + len(d, s.st);
    if (Net.now() >= due && lead(P.game.accounts.filter(function (a) { return a.id !== s.victim && !a.tester; }).map(function (a) { return a.id; }), due)) sceneNext(s);
  }
  /* since — когда запись началась: перезапустили приложение — продолжает с нужного места, а не с начала */
  function play(name, loop, since) { var u = name && P.mediaUrl ? P.mediaUrl(name) : ''; if (aud && aud.nm === name) return; if (aud) { aud.pause(); aud = null; } if (!u) return; try { aud = new Audio(u); aud.nm = name; aud.loop = !!loop; if (since) (function (a) { a.addEventListener('loadedmetadata', function () { var t = (Net.now() - since) / 1000; if (t > 3 && isFinite(a.duration) && a.duration > 0) a.currentTime = loop ? t % a.duration : Math.min(t, a.duration); }); })(aud); if (window.SG_STAND && window.SG_STAND.mute) aud.muted = true; P.audioOut(aud, 't'); aud.play().catch(function () {}); } catch (e) { /* без звука */ } }
  /* сканер сцены: только синтезатор */
  P.sceneScan = function (code) {
    var b = SG.boxOf(P.game, code);
    if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop();
    if (!b || !b.var) { P.sound('err'); P.dialog({ title: T('sceneSynth'), warn: true, cls: 'instr', text: T('lookNone') }); return; }
    setTimeout(function () { P.storeScan(code, 'use'); }, 60);
  };
  var hushed = false;
  function sceneView() {
    var s = P.game && P.acc() && !(P.autoMe && P.autoMe()) ? SC() : null, d = D(), h = P.hushOn();
    if (hushed && !h && P.flushLater) P.flushLater();
    hushed = h;
    if (!s || P.acc().tester) { if (!sbox.hidden) { sbox.hidden = true; sbox.innerHTML = ''; sdrawn = ''; play('', false); } return; }
    var v = s.victim === me(), k = s.st + s.at + v + (v && s.st === 'back' ? P.mine().sceneCol || '' : '');
    if (v && s.st !== 'back') play(s.st === 'fall' ? d.fallBy[me()] || d.fallAudio : d.deadAudio, s.st !== 'fall', s.at); else play('', false);
    if (k === sdrawn) return;
    sdrawn = k;
    sbox.innerHTML = '';
    sbox.className = s.st + (v ? ' victim' : '');
    sbox.hidden = !v && (s.st === 'dead' || s.st === 'back');
    if (v && s.st !== 'back') { sbox.appendChild(el('div', 'pulse')); if (s.st !== 'fall') sbox.appendChild(el('p', 'duel-t', T('sceneLeave'))); }
    else if (v) {
      if (P.mine().sceneCol) { sbox.hidden = true; return; }
      sbox.appendChild(el('p', 'duel-t', T('sceneBack')));
      SG.allowedColors(P.game, P.state.chapter).forEach(function (c) {
        var b = el('button', 'btn', c.name);
        b.style.color = c.color; b.style.borderColor = c.color; b.setAttribute('data-col', c.id);
        b.addEventListener('click', function () { P.mine().sceneCol = c.id; P.mine().sceneColTo = Date.now() + (window.SG_COL_MS || 60000); P.setColor(c.id, 'scene'); P.save(); sceneView(); });
        sbox.appendChild(b);
      });
    } else if (s.st === 'fall') {
      [[d.fallInfo, 'sceneInfo'], [d.fallSynth, 'sceneSynth']].forEach(function (x) {
        var bl = SG.byId(P.game.blocks, x[0]);
        if (!bl) return;
        var b = el('button', 'btn', bl.title || T(x[1]));
        b.addEventListener('click', function () { P.sound('key'); P.openBlock(bl); if (x[1] === 'sceneInfo') ev('scene-info'); });
        sbox.appendChild(b);
      });
      if (P.game.boxes.some(function (x) { return x.code && x.var; })) {   // В3 (863): остальные вкладки скрыты — сканер синтезатора здесь же
        var sc = el('button', 'btn scene-scan', T('sceneScan'));
        sc.addEventListener('click', function () { P.sound('key'); P.scanOverlay(T('sceneSynth'), T('sceneScanHint'), P.sceneScan, 'instr', { cam: true }); });
        sbox.appendChild(sc);
      }
    } else if (s.st === 'gone') {
      var u = d.goneImg && P.mediaUrl(d.goneImg);
      if (u) { var im = el('img'); im.src = u; sbox.appendChild(im); } else sbox.appendChild(el('p', 'duel-out', T('sceneCut')));
    }
    if (P.stack.length && (v || s.st === 'gone')) while (P.stack.length) { var n0 = P.stack.length; P.closeTop(); if (P.stack.length >= n0) break; }
  }
  setInterval(function () {
    if (!P.game || !P.state || P.preview) return;
    if (P.acc()) { step(); sceneStep(); }
    view(); sceneView();
    var m = P.acc() ? P.mine() : null;
    if (m && m.sceneColTo && Date.now() > m.sceneColTo) { m.sceneColTo = 0; P.setColor(D() ? D().backColor : '', 'scene'); }   // 188: минуту — выбранный, потом прежний
  }, 250);
  P.on('login', function () { hide(); sdrawn = ''; sbox.hidden = true; });

  /* ---------- пульт ---------- */
  P.duelCard = function (U) {
    var x = S().duel, sh = S().shot, s = SC(), N = { fall: 'после выстрела', gone: 'заставка', dead: '«смерть»', back: 'возвращение' };
    var st = s ? 'СЦЕНА: ' + N[s.st] + ', ' + nameOf(s.victim) : x && x.id && !(sh && sh.at >= x.id) ? (x.win ? 'ПОБЕДИЛ: ' + nameOf(x.win) : 'РАУНД ' + x.n + ': ' + x.pairs.map(function (p) { return p.map(nameOf).join(' — '); }).join('; ')) : 'Не идёт.';
    return U.card('ПОТАСОВКА', U.h('p', { text: st }), U.btn('НАЧАТЬ', function () { if (!U.need()) return; P.doActions([{ type: 'duel', to: [] }]); U.done('ПОТАСОВКА'); }),
      s ? U.btn('ДАЛЬШЕ', function () { if (!U.need()) return; P.sceneSkip(); U.done('ДАЛЬШЕ'); }) : null,
      (x && x.id) || s ? U.btn('ПРЕКРАТИТЬ', function () { if (!U.need()) return; put('duel', null); put('scene', null); put('duelreq', null); U.done('ПРЕКРАЩЕНО'); }, 'dim') : null);
  };
})();
