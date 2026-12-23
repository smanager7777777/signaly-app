/* СИГНАЛЫ — П58, блок К9 плана, часть 1: ресурсы — дозы веществ, медшкафчик, ящики (06, 184, 360, 402, 862, 902, 945; Т82-2 а).
   Поля — SG.normRes, SG.normCabinet, SG.normBox (src/common/logic.js). Сколько вещества у персонажа — его личная переменная
   (res.var): прибавляют находки, награды, выдача. В ИНВ — предмет «<вещество> ×N», пока N > 0. Окно предмета — сканер: свой бейдж —
   «Принять?», чужой — «Отдать?», ящик или шкафчик — «Убрать?». Приём: −1, действия вещества (takeActions), ключ центра take:<персонаж>
   = {res, at, stolen} и P.hook('dose', …) — зависимости (П59). Начиная с главы denyCh вещество не действует: через denyMin мин тишины —
   denyText. Украденное (mine().stolen[<вещество>]) принимается первым.
   Шкафчик: «осмотреть» — описание; «использовать» — лист выдачи (медику — и остаток); «особое» медика — выдать; «особое» другого —
   проникнуть (как в чужую каюту, 621), мини-игра stealGame: успех — 1 вещество, краденое. Остаток — общая переменная cabinet.var;
   выдано — issued:<персонаж>; терминалу — сообщение issue {name, acc, num, who}. Ящик: box:<ящик>:<вещество> — сколько лежит. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function me() { return P.state.account; }
  function S() { return Net.state || {}; }
  function nameOf(id) { var a = SG.byId(P.game.accounts, id); return a ? a.name : '?'; }
  function resOf(id) { return SG.byId((P.game && P.game.res) || [], id); }
  function online() { if (Net.url && Net.up) return true; P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return false; }
  function count(r, acc) { return Math.max(0, Math.floor(+SG.varValue(P.game, P.state.vars || {}, r.var, acc || me()) || 0)); }
  P.doseCount = function (id, acc) { var r = resOf(id); return r ? count(r, acc) : 0; };
  function add(r, acc, n) { P.doActions([{ type: 'term', name: r.var, op: 'add', value: n, accs: [acc] }]); }
  function stolen() { var m = P.mine(); if (!m.stolen || typeof m.stolen !== 'object') m.stolen = {}; return m.stolen; }

  /* предметы ИНВ (player.js, invItems) */
  P.resItems = function () {
    if (!P.game || !P.acc()) return [];
    return (P.game.res || []).filter(function (r) { return count(r) > 0; }).map(function (r) {
      return { key: 'res-' + r.id, label: r.name, icon: 'res', cnt: '×' + count(r), act: function () { openRes(r); } };
    });
  };
  function openRes(r, voice) {
    P.sound('key');
    P.scanOverlay(r.name.toUpperCase() + ' ×' + count(r), T('doseHint'), function (code) { got(r, code); }, 'instr', { desc: r.desc, voice: SG.toolPhrase(P.game, P.acc(), r.voice), cam: !!voice });
  }
  P.resOpen = function (id) { var r = resOf(id); if (r) openRes(r, true); };
  P.resScanned = function (id, code) { var r = resOf(id); if (r) got(r, code); };   // проверки
  function closeLay() { if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop(); }
  function ask(title, text, yes, fn) { P.sound('key'); P.dialog({ title: title, cls: 'instr dose-ask', text: text, buttons: [{ label: yes, fn: fn }, { label: 'ОТМЕНА', cls: 'dim' }] }); }
  function got(r, code) {
    var a = SG.badgeAcc(P.game, code), box = SG.boxOf(P.game, code), cab = SG.cabinetOf(P.game, code);
    if (count(r) < 1) { closeLay(); return; }
    if (a && a.id === me()) { ask(T('doseTake'), r.name, 'ПРИНЯТЬ', function () { take(r); }); return; }
    if (a) { ask(T('giveAsk'), r.name + ' → ' + a.name, 'ОТДАТЬ', function () { give(r, a.id); }); return; }
    if (box || (cab && cab.res === r.id && P.game.cabinet.medic === me())) {
      ask(T('dosePut'), r.name + ' → ' + (box ? box.name : cab.name), 'УБРАТЬ', function () {
        if (!online() || count(r) < 1) return;
        spendStolen(r);
        add(r, me(), -1);
        if (box) Net.send({ t: 'set', key: 'box:' + box.id + ':' + r.id, add: 1, base: 0 }); else P.doActions([{ type: 'term', name: cab.var, op: 'add', value: 1 }]);
        P.sound('ok'); closeLay();
      });
      return;
    }
    P.sound('err');
    P.dialog({ title: r.name, warn: true, cls: 'instr', text: T('notFit') + ' ' + T('doseFit') });
  }
  function spendStolen(r) { var s = stolen(); if (!(s[r.id] > 0)) return false; s[r.id]--; P.saveSoon(); return true; }
  function take(r) {
    if (count(r) < 1) return;
    closeLay();
    var st = spendStolen(r), at = Net.now(), ch = P.state.chapter || 1;
    add(r, me(), -1);
    if (Net.url) Net.set('take:' + me(), { res: r.id, at: at, ch: ch, stolen: st });
    P.sound('ok');
    if (r.denyCh > 0 && ch >= r.denyCh) {   // 360 (3): тишина, потом — «не нуждается»
      setTimeout(function () { P.later(function () { P.notice(r.name, r.denyText || T('doseDeny'), { sound: 'err' }); }); }, (window.SG_DENY_MS || r.denyMin * 60000));
      return;
    }
    if (r.takeText) P.dialog({ title: r.name, cls: 'instr', text: r.takeText });
    P.doActions(r.takeActions || []);
    if (P.hook) P.hook('dose', r.id, { at: at, stolen: st });
  }
  function give(r, acc) {
    if (!online() || count(r) < 1) return;
    closeLay();
    var st = spendStolen(r);
    P.doActions([{ type: 'term', name: r.var, op: 'add', value: -1, accs: [me()] }, { type: 'term', name: r.var, op: 'add', value: 1, accs: [acc] }]);
    Net.msg(['acc:' + acc], 'dose', { res: r.id, stolen: st });
    P.sound('ok');
  }
  P.on('kind:dose', function (b, o) {
    var r = b && P.game && P.acc() ? resOf(b.res) : null, from = o && o.from && o.from.acc;
    if (!r || from === me()) return;
    if (b.stolen) { stolen()[r.id] = (stolen()[r.id] || 0) + 1; P.saveSoon(); }
    P.later(function () { P.notice(T('itemGot'), r.name + (b.cab ? '' : ' — ' + nameOf(from))); });
  });

  /* ---------- медшкафчик (862) и ящики: скан QR — player.js, enter() ---------- */
  P.storeScan = function (raw, app) {
    if (!P.game || !P.acc() || !(app === 'look' || app === 'use' || app === 'spec')) return false;
    var cab = SG.cabinetOf(P.game, raw), box = cab ? null : SG.boxOf(P.game, raw);
    if (cab) { cabinet(cab, app); return true; }
    if (box) { boxOpen(box, app); return true; }
    return false;
  };
  function stock(cab) { return Math.max(0, Math.floor(+SG.varValue(P.game, P.state.vars || {}, cab.var) || 0)); }
  P.cabinetStock = function () { return P.game && P.game.cabinet ? stock(P.game.cabinet) : 0; };
  function cabinet(cab, app) {
    var medic = cab.medic === me(), r = resOf(cab.res);
    if (app === 'look') { P.sound('key'); P.dialog({ title: cab.name, cls: 'instr', text: cab.text || T('lookNone') }); return; }
    if (app === 'use') {
      var rows = P.game.accounts.map(function (a) { return [a.name, +S()['issued:' + a.id] || 0]; }).filter(function (x) { return x[1] > 0; });
      P.sound('key');
      P.dialog({ title: T('cabList'), cls: 'instr cab-list', text: (rows.length ? rows.map(function (x) { return x[0] + ' — ' + x[1]; }).join('\n\n') : T('cabNone')) + (medic ? '\n\n**' + T('cabLeft') + ' ' + stock(cab) + '**' : '') });
      return;
    }
    if (!r) return;
    if (!medic) { steal(cab, r); return; }
    if (stock(cab) < 1) { P.sound('err'); P.dialog({ title: cab.name, warn: true, cls: 'instr', text: T('empty') }); return; }
    var box = document.createElement('div');
    P.game.accounts.forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn cab-who';
      b.setAttribute('data-acc', a.id);
      b.textContent = a.name;
      b.addEventListener('click', function () { P.closeTop(); setTimeout(function () { ask(T('cabGive'), r.name + ' → ' + a.name, 'ВЫДАТЬ', function () { issue(cab, r, a); }); }, 60); });
      box.appendChild(b);
    });
    P.sound('key');
    P.dialog({ title: T('cabGive'), cls: 'instr cab-pick', html: box, buttons: [{ label: 'ОТМЕНА', cls: 'dim' }] });
  }
  function issue(cab, r, a) {
    if (!online() || stock(cab) < 1) { P.sound('err'); return; }
    P.doActions([{ type: 'term', name: cab.var, op: 'add', value: -1 }, { type: 'term', name: r.var, op: 'add', value: 1, accs: [a.id] }]);
    Net.send({ t: 'set', key: 'issued:' + a.id, add: 1, base: 0 });
    Net.msg(['role:terminal'], 'issue', { res: r.id, name: r.name, acc: a.id, num: a.num || '', who: a.name });
    if (a.id !== me()) Net.msg(['acc:' + a.id], 'dose', { res: r.id, cab: true });
    P.sound('ok');
  }
  /* «особое» не медика — кража: правила и последствия, как у кают (546) — К12; здесь — попытка и добыча */
  var stealing = null;
  function steal(cab, r) {
    var a = P.acc();
    if (stock(cab) < 1) { P.sound('err'); P.dialog({ title: cab.name, warn: true, cls: 'instr', text: T('empty') }); return; }
    P.sound('note');
    P.dialog({ title: T('cabinAsk'), cls: 'cabin-ask', text: (a && a.breakText) || cab.name, buttons: [{ label: 'ДА', fn: function () {
      if (!online()) return;
      P.doActions(cab.breakActions || []);
      Net.msg(['role:terminal'], 'event', { name: 'cabinet-break' });
      if (P.hook) P.hook('cabin', '@cabinet');
      if (cab.stealGame && P.startGame) { stealing = { game: cab.stealGame, res: r.id }; P.startGame(cab.stealGame, 1); } else loot(cab, r);
    } }, { label: 'НЕТ', cls: 'dim' }] });
  }
  function loot(cab, r) {
    if (stock(cab) < 1) return;
    P.doActions([{ type: 'term', name: cab.var, op: 'add', value: -1 }, { type: 'term', name: r.var, op: 'add', value: 1, accs: [me()] }]);
    stolen()[r.id] = (stolen()[r.id] || 0) + 1;
    if (P.hook) P.hook('loot', '@cabinet', r.id);   // П65
    P.saveSoon();
    P.later(function () { P.notice(T('itemGot'), r.name); });
  }
  P.on('game', function (id, res) {
    if (!stealing || stealing.game !== id) return;
    var s = stealing;
    stealing = null;
    if (res === 'ok' && P.game.cabinet) loot(P.game.cabinet, resOf(s.res));
  });
  /* П64 (863): хранилище-синтезатор — сколько отдать; складывается в общую переменную box.var, которую показывает терминал */
  function synth(box) {
    var r = resOf(box.res), n = r ? count(r) : 0;
    P.sound('key');
    if (!r || !n) { P.sound('err'); P.dialog({ title: box.name, warn: true, cls: 'instr', text: (r ? r.name + ': 0' : T('empty')) }); return; }
    var bt = [], k;
    function give(k) { return function () { if (!online() || count(r) < k) return; for (var i = 0; i < k; i++) spendStolen(r); P.doActions([{ type: 'term', name: r.var, op: 'add', value: -k, accs: [me()] }, { type: 'term', name: box.var, op: 'add', value: k }]); P.sound('ok'); }; }
    for (k = 1; k <= Math.min(n, 6); k++) bt.push({ label: String(k), fn: give(k) });
    if (n > 6) bt.push({ label: 'ВСЕ (' + n + ')', fn: give(n) });
    P.dialog({ title: T('synthGive'), cls: 'instr synth-win', text: r.name + ' ×' + n, buttons: bt.concat([{ label: 'ОТМЕНА', cls: 'dim' }]) });
  }
  function boxOpen(box, app) {
    if (box.var && app !== 'look') { synth(box); return; }
    var l = (P.game.res || []).map(function (r) { return { r: r, n: Math.max(0, +S()['box:' + box.id + ':' + r.id] || 0) }; }).filter(function (x) { return x.n > 0; });
    P.sound('key');
    if (app !== 'use' || !l.length) { P.dialog({ title: box.name, cls: 'instr', text: app === 'use' ? T('empty') : box.text || T('lookNone') }); return; }
    P.dialog({ title: box.name, cls: 'instr box-win', text: l.map(function (x) { return x.r.name + ' ×' + x.n; }).join('\n\n'), buttons: l.map(function (x) {
      return { label: 'ВЗЯТЬ: ' + x.r.name, fn: function () {
        if (!online() || !((+S()['box:' + box.id + ':' + x.r.id] || 0) > 0)) { P.sound('err'); return; }
        Net.send({ t: 'set', key: 'box:' + box.id + ':' + x.r.id, add: -1, base: 0 });
        add(x.r, me(), 1);
        P.sound('ok');
      } };
    }).concat([{ label: 'ЗАКРЫТЬ', cls: 'dim' }]) });
  }
  P.on('vars', function () { if (P.invRefresh) P.invRefresh(); });
})();
