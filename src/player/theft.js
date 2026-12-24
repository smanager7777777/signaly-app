/* СИГНАЛЫ — П65, блок К12 плана, часть б: кража из чужой каюты и медшкафчика — тревога, блок, долг (06, 186, 546, 591, 621–623, 862); багаж
   (186, 309, 882). Поля — SG.normTheft, SG.normBag (src/common/logic.js). Числа — по главам: первое — глава 1, последнее — дальше.
   «Проникнуть → да» (rooms.js): доза владельца переходит вору краденой (нет дозы — попытка), центр — brk:<отсек> = {by, at, res, used}.
   Владелец сканирует свою каюту раньше detectMin минут — «Поднять тревогу?»: виновный, двое случайных (без except) и отмена, 60 с.
   Верно — виновному блок (употребил — дольше), не употреблённое возвращается; неверно — блок самому. blk:<персонаж> = {until, why, …}:
   экран закрыт, на нём QR; капитан (theft.boss) — продлить / ничего / простить, с главы shameCh вместо «продлить» — объявить всем
   (shame — терминалу); владелец с этой главы — простить / не прощать / «будешь должен» (debt:<вор> = {to}). Должник к этой каюте — сразу блок.
   Багаж: коробка с QR, находки по персонажу и главе, на коробку — не больше n: bag:<id> = {n, got: {находка: персонаж}, by, at}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var box = document.createElement('div'), drawn = '', alarm = null;
  box.id = 'blkw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function ch() { return P.state.chapter || 1; }
  function H() { return P.game && P.game.theft && P.game.theft.on ? P.game.theft : null; }
  function at(l) { return l[Math.min(ch(), l.length) - 1]; }
  function M() { return window.SG_THEFT_MIN || 60000; }
  function nameOf(id) { var a = SG.byId(P.game.accounts, id); return a ? a.name : '?'; }
  function put(k, v) { Net.set(k, v); if (Net.state) Net.state[k] = v; }
  function ownerOf(id) { if (id === '@cabinet') return P.game.cabinet && P.game.cabinet.medic; var r = SG.byId(P.game.rooms, id); return r && r.owner; }
  function roomName(id) { if (id === '@cabinet') return P.game.cabinet.name; var r = SG.byId(P.game.rooms, id); return r ? r.name : '?'; }
  function cnt(r, acc) { return Math.max(0, Math.floor(+SG.varValue(P.game, P.state.vars || {}, r.var, acc) || 0)); }
  function term(r, op, n, acc) { return { type: 'term', name: r.var, op: op, value: n, accs: [acc] }; }
  /* дозы персонажа: сначала — вещество шкафчика (546 (6)) */
  function dosesOf(acc) { var m = P.game.cabinet && P.game.cabinet.res; return P.game.res.filter(function (r) { return cnt(r, acc) > 0; }).sort(function (a, b) { return (b.id === m ? 1 : 0) - (a.id === m ? 1 : 0); }); }

  /* ---------- вор ---------- */
  P.on('cabin', function (id) {
    if (!H() || !P.acc()) return;
    if (id === '@cabinet') { put('brk:@cabinet', { by: me(), at: Net.now() }); return; }
    rob(id);
  });
  function rob(id) {
    var o = ownerOf(id);
    if (!o || o === me()) return;
    var db = S()['debt:' + me()];
    if (db && db.to === o) { block(me(), at(H().falseMin), { why: 'debt' }); return; }   // долг: к этой каюте больше не подойти
    var l = dosesOf(o), r = l.length ? l[Math.floor(Math.random() * l.length)] : null, v = { by: me(), at: Net.now() };
    if (r) {
      v.res = r.id;
      P.doActions([term(r, 'add', -1, o), term(r, 'add', 1, me())]);
      stolen()[r.id] = (stolen()[r.id] || 0) + 1;
      P.later(function () { P.notice(T('itemGot'), r.name); });
    } else P.later(function () { P.notice(roomName(id), T('robNone')); });
    put('brk:' + id, v);
    P.save();
  }
  P.robRoom = rob;
  function stolen() { var m = P.mine(); if (!m.stolen || typeof m.stolen !== 'object') m.stolen = {}; return m.stolen; }
  P.on('loot', function (id, res) { var v = S()['brk:' + id]; if (H() && v && v.by === me()) put('brk:' + id, Object.assign({}, v, { res: res })); });
  P.on('dose', function (id, o) {
    if (!H() || !o || !o.stolen) return;
    Object.keys(S()).forEach(function (k) { var v = S()[k]; if (/^brk:/.test(k) && v && v.by === me() && v.res === id && !v.used) put(k, Object.assign({}, v, { used: true })); });
  });

  /* ---------- скан: своя каюта, экран заблокированного, багаж, вход по заданию (player.js, enter); true — разобрано ---------- */
  P.theftScan = function (raw, app) {
    if (!P.game || !P.acc()) return false;
    var k = SG.norm(raw), m = /^SGBLK(.+)$/.exec(k), h = H();
    if (h && m) { var who = P.game.accounts.filter(function (a) { return SG.norm(a.id) === m[1]; })[0]; if (who) { judge(who.id); return true; } }
    var bag = P.game.bags.filter(function (b) { return b.code && SG.norm(b.code) === k; })[0];
    if (bag && app !== 'spec') { bagScan(bag, app); return true; }
    var room = (P.game.rooms || []).filter(function (r) { return r.code && r.owner && SG.norm(r.code) === k; })[0], cab = SG.cabinetOf(P.game, raw), id = room ? room.id : cab ? '@cabinet' : '';
    if (!id) return false;
    if (room && room.owner !== me() && app === 'use' && visitAsk(room)) return true;
    var v = h && ownerOf(id) === me() ? S()['brk:' + id] : null;
    if (v && !v.seen && v.by !== me() && Net.now() - v.at < at(h.detectMin) * M()) { put('brk:' + id, Object.assign({}, v, { seen: true })); raise(id, v); return true; }
    return false;
  };
  function raise(id, v) {
    var h = H(), ex = h.except[me()] || [], l = P.game.accounts.filter(function (a) { return a.id !== me() && a.id !== v.by && !a.tester && ex.indexOf(a.id) < 0; }).map(function (a) { return a.id; });
    var names = [v.by], no = SG.rowsOf(h.noTexts);
    while (names.length < 3 && l.length) names.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]);
    names.sort(function () { return Math.random() - 0.5; });
    alarm = { id: id, v: v, names: names, till: Date.now() + (window.SG_ALARM_MS || 60000), no: no.length ? no[Math.floor(Math.random() * no.length)] : 'НЕТ' };
    P.sound('err'); P.sound('loud');
    if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
    paint();
  }
  function accuse(id) {
    var h = H(), a = alarm, v = S()['brk:' + a.id] || a.v;
    alarm = null; paint();
    if (!id) return;
    if (id !== v.by) { block(me(), at(h.falseMin), { why: 'false' }); return; }
    var r = v.res && !v.used ? SG.byId(P.game.res, v.res) : null;
    if (r) P.doActions([term(r, 'add', -1, v.by), a.id === '@cabinet' ? { type: 'term', name: P.game.cabinet.var, op: 'add', value: 1 } : term(r, 'add', 1, me())]);
    block(v.by, at(v.used ? h.usedMin : h.blockMin), { why: 'theft', room: a.id, owner: me(), res: r ? r.id : '' });
    P.sound('ok');
    P.later(function () { P.notice(roomName(a.id), nameOf(v.by) + ' — ' + T('blkOther')); });
  }
  function block(acc, min, o) { put('blk:' + acc, Object.assign({ until: Net.now() + min * M(), ch: ch(), at: Net.now() }, o)); }
  P.blockOf = function (acc) { var v = S()['blk:' + (acc || me())]; return v && v.until > Net.now() ? v : null; };

  /* ---------- капитан и владелец у экрана заблокированного ---------- */
  function judge(acc) {
    var v = P.blockOf(acc), h = H(), late = v && v.ch >= h.shameCh, bs = [];
    if (!v || v.why !== 'theft') { P.sound('err'); P.dialog({ title: nameOf(acc), warn: true, cls: 'instr', text: T('lookNone') }); return; }
    function free() { put('blk:' + acc, null); }
    if (v.owner === me() && late) {
      bs = [{ label: T('blkFree'), fn: free }, { label: T('blkNo'), cls: 'dim' }, { label: T('blkDebt'), fn: function () { Net.msg(['acc:' + acc], 'debtask', { to: me(), room: v.room }); } }];
    } else if (h.boss === me() && acc !== me()) {
      bs = [late ? { label: T('blkShame'), fn: function () { var a = SG.byId(P.game.accounts, acc); put('shame', { acc: acc, name: a.name, role: a.profession || '', photo: v.photo || '', at: Net.now() }); Net.msg(['role:terminal'], 'event', { name: 'shame', acc: acc }); } }
        : { label: T('blkMore'), fn: function () { put('blk:' + acc, Object.assign({}, v, { until: v.until + h.moreMin * M() })); } }, { label: T('blkNothing'), cls: 'dim' }, { label: T('blkFree'), fn: free }];
    } else { P.sound('err'); P.dialog({ title: nameOf(acc), warn: true, cls: 'instr', text: T('blkText') }); return; }
    P.sound('note');
    P.dialog({ title: nameOf(acc), cls: 'blk-judge', text: roomName(v.room) + ' — ' + nameOf(v.owner) + '.', buttons: bs });
  }
  P.on('kind:debtask', function (b) {
    var v = P.blockOf();
    if (!b || !v) return;
    P.mine().debtAsk = b.to; P.save(); paint();
  });
  function debt(yes) {
    var to = P.mine().debtAsk, l = dosesOf(me());
    P.mine().debtAsk = ''; P.save();
    if (yes) {
      put('blk:' + me(), null);
      if (l.length) pay(l[0], to); else put('debt:' + me(), { to: to, open: true });
      if (l.length) put('debt:' + me(), { to: to });
    }
    paint();
  }
  function pay(r, to) {
    P.doActions([term(r, 'add', -1, me()), term(r, 'add', 1, to)]);
    if (stolen()[r.id] > cnt(r, me())) stolen()[r.id] = cnt(r, me());
    Net.msg(['acc:' + to], 'dose', { res: r.id });
    P.later(function () { P.notice(T('blkDebt'), r.name + ' → ' + nameOf(to)); });
  }

  /* ---------- экран заблокированного и тревога ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, fn, cls) { var b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', function () { P.sound('key'); fn(); }); return b; }
  function paint() {
    var v = P.game && P.acc() && H() ? P.blockOf() : null, m = P.game && P.acc() ? P.mine() : {};
    if (!alarm && !v) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; drawn = ''; } return; }
    var key = alarm ? 'a' + alarm.till : 'b' + v.at + (m.debtAsk || '') + !!v.qr;
    if (key !== drawn) {
      drawn = key; box.hidden = false; box.innerHTML = '';
      box.className = alarm ? 'alarm' : '';
      if (alarm) {
        box.appendChild(el('div', 'say-time'));
        box.appendChild(el('div', 'say-title', T('alarmAsk')));
        alarm.names.forEach(function (id) { var b = btn(nameOf(id), function () { accuse(id); }); b.setAttribute('data-acc', id); box.appendChild(b); });
        box.appendChild(btn(alarm.no, function () { accuse(''); }, 'dim'));
      } else {
        box.appendChild(el('div', 'duel-out', T('blkTitle')));
        if (m.debtAsk) { box.appendChild(el('div', 'say-title', T('debtAsk'))); box.appendChild(btn('ДА', function () { debt(true); })); box.appendChild(btn('НЕТ', function () { debt(false); }, 'dim')); }
        else if (v.why === 'theft') {
          var late = v.ch >= H().shameCh;
          if (late && !v.qr) box.appendChild(btn(T('blkCall'), function () {   // 591: снимок — для «порицания»
            var w = Object.assign({}, v, { qr: true });
            put('blk:' + me(), w); paint();
            P.frontShot().then(function (img) { var n = P.blockOf(); if (img && n) put('blk:' + me(), Object.assign({}, n, { photo: img })); }).catch(function () { /* без снимка */ });
          }));
          else if (late || H().boss !== me()) {   // В3 (621 (4)): пойман сам капитан в главе 1 — обращаться не к кому
            box.appendChild(el('div', 'say-title', late ? (H().boss === me() ? T('blkOwner') : T('blkBoth')) : T('blkText'))); if (window.qrcode) box.appendChild(P.qr('SGBLK' + me(), 220)); }
        }
        box.appendChild(el('div', 'say-time'));
      }
    }
    var left = Math.ceil((alarm ? alarm.till - Date.now() : v.until - Net.now()) / 1000);
    box.querySelector('.say-time').textContent = left > 99 ? Math.ceil(left / 60) + ' МИН' : Math.max(0, left) + ' С';
    if (alarm && left <= 0) accuse('');
  }

  /* ---------- вход по заданию (623): perf 'visit', perfSys — отсек ---------- */
  var asked = 0;
  function visitAsk(room) {
    var t = (P.tasksOpen ? P.tasksOpen() : []).filter(function (x) { return x.perf === 'visit' && x.perfSys === room.id; })[0];
    if (!t || !Net.up) return false;
    asked = Date.now();
    if (S()['auto:' + room.owner]) { allowed({ room: room.id, task: t.id }); return true; }   // В3 (351): хозяин в авторежиме — впускает система, не ждём
    Net.msg(['acc:' + room.owner], 'visitask', { room: room.id, task: t.id, title: t.title });
    P.dialog({ title: room.name, cls: 'instr visit-wait', text: T('visitWait'), buttons: [{ label: 'ОТМЕНА', cls: 'dim' }] });
    setTimeout(function () { if (document.querySelector('#dlg.on.visit-wait')) { P.closeTop(); P.sound('err'); P.later(function () { P.dialog({ title: room.name, warn: true, cls: 'instr', text: T('cabinShut') }); }); } }, window.SG_VISIT_MS || 30000);
    return true;
  }
  P.on('kind:visitask', function (b, o) {
    var from = o && o.from && o.from.acc;
    if (!b || !from) return;
    P.sound('note');
    P.later(function () { P.dialog({ title: roomName(b.room), cls: 'instr visit-ask', text: T('visitAsk') + '\n\n' + nameOf(from) + ' — ' + b.title, buttons: [{ label: 'ДА', fn: function () { Net.msg(['acc:' + from], 'visitok', b); } }, { label: 'НЕТ', cls: 'dim' }] }); });
  });
  P.on('kind:visitok', function (b) {
    if (!b || !document.querySelector('#dlg.on.visit-wait') || Date.now() - asked > (window.SG_VISIT_MS || 30000)) return;
    P.closeTop();
    allowed(b);
  });
  function allowed(b) {
    P.taskDone(b.task);
    if (H() && dosesOf(ownerOf(b.room)).length) P.later(function () { P.dialog({ title: roomName(b.room), cls: 'instr visit-rob', text: T('visitRob'), buttons: [{ label: 'ДА', fn: function () { rob(b.room); } }, { label: 'НЕТ', cls: 'dim' }] }); });
  }

  /* ---------- багаж (186, 309, 882) ---------- */
  function bagScan(b, app) {
    var s = S()['bag:' + b.id] || { n: 0, got: {} };
    P.sound('key');
    if (ch() < b.ch || app === 'look') { P.dialog({ title: b.name, cls: 'instr', text: b.text || T('lookNone') }); return; }
    if (!Net.up) { P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return; }
    var pre = b.owner === me() && s.by && !s.told ? T('bagOpened') + '\n\n' : '';
    var it = s.n < b.n ? b.items.filter(function (x) { return !(s.got || {})[x.id] && x.ch <= ch() && (!x.who.length || x.who.indexOf(me()) >= 0); })[0] : null;
    var v = Object.assign({}, s, { got: Object.assign({}, s.got) });
    if (pre) v.told = true;
    if (it) { v.n++; v.got[it.id] = me(); }
    if (b.owner && b.owner !== me()) { v.by = me(); v.at = Net.now(); v.told = false; v.heard = false; }
    put('bag:' + b.id, v);
    P.dialog({ title: b.name, cls: 'instr bag-win', text: pre + (it ? it.text || T('itemGot') : T('bagEmpty')) });
    if (it) P.doActions(it.actions);
  }
  /* владельцу — «шум»: через noise минут после чужого скана (622) */
  function noise() {
    if (!P.acc() || !Net.up) return;
    P.game.bags.forEach(function (b) {
      var s = b.owner === me() ? S()['bag:' + b.id] : null;
      if (!s || !s.by || s.heard || !s.at || Net.now() - s.at < at(P.game.theft.noiseMin) * M()) return;
      put('bag:' + b.id, Object.assign({}, s, { heard: true }));
      var fn = function () { P.notice(b.name, T('bagNoise')); };
      if (!(P.storyHold && P.storyHold(false, fn))) P.later(fn);
    });
  }
  setInterval(function () {
    if (!P.game || !P.state || P.preview) return;
    paint(); noise();
    // открытый долг: первая же полученная доза уходит
    var d = P.acc() && H() ? S()['debt:' + me()] : null;
    if (d && d.open && Net.up) { var l = dosesOf(me()); if (l.length) { put('debt:' + me(), { to: d.to }); pay(l[0], d.to); } }
  }, 500);
  P.on('login', function () { alarm = null; drawn = ''; });
  P.theftCard = function (U) {
    var l = P.game.accounts.filter(function (a) { return P.blockOf(a.id); });
    return U.card('БЛОКИРОВКИ', l.length ? l.map(function (a) { return U.h('div', {}, U.h('p', { text: a.name + ' — ' + Math.ceil((P.blockOf(a.id).until - Net.now()) / 60000) + ' мин' }), U.btn('СНЯТЬ', function () { if (!U.need()) return; put('blk:' + a.id, null); U.done(a.name); })); }) : U.h('p', { class: 'hint', text: 'Никто не заблокирован.' }));
  };
})();
