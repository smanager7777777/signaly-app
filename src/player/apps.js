/* СИГНАЛЫ — приборы (И): градусник, пульсоксиметр, детектор лжи и т. п.
   Прибор — только камера, без ручного ввода: результат зависит от отсканированного кода и прибора.
   П46 (К4-а; 06, 832 (2)): папки «ПРИБОРЫ» нет — каждый прибор отдельным предметом ИНВ (player.js, invItems). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;

  /* П17 (Т8-5 А) → П46 (Т69-5 а): скрытые приборы — скрытый инвентарь: в ИНВ не видны, пока их не откроет код
     (сразу на экране; в ИНВ — пока игрок не ушёл из ИНВ: shown — их id). */
  function list(shown) {
    shown = shown || [];
    var m = P.mine();
    return SG.appsFor(P.game, P.state.account, P.state.chapter, m.apps, { gone: m.invGone, got: m.invGot }).filter(function (a) {
      if (a.gone && left(a) === 0) return false;   // П55 (177): одноразовый — израсходован и пропал
      return !a.hidden || shown.indexOf(a.id) >= 0;
    });
  }
  P.appList = list;
  function left(a) { return a.uses ? Math.max(0, a.uses - (P.mine().appUses[a.id] || 0)) : null; }
  P.appLeftText = function (a) { var l = left(a); return l != null && a.showUses ? l + ' / ' + a.uses : ''; };
  function render() { if (P.invRefresh) P.invRefresh(); }
  function openApp(a, voice) {
    P.sound('key');
    giving = null;
    var l = left(a);
    var hint = (a.hint || 'Наведите камеру на QR-код') + (l != null && a.showUses ? ' · осталось: ' + l : '');
    if (l === 0) { P.sound('err'); P.dialog({ title: a.name, warn: true, cls: 'instr', text: a.emptyText || P.game.texts.used }); return; }
    P.scanOverlay((a.title || a.name).toUpperCase(), hint, curGot = function got(code, done) {
      if (a.steady && !done) { if (!measuring) steady(a, code, got); return; }
      var m = P.mine();
      var u = left(a);
      if (u === 0) { P.sound('err'); P.dialog({ title: a.name, warn: true, cls: 'instr', text: a.emptyText || P.game.texts.used }); return; }
      var r = SG.resolveCode(P.game, P.flatState(), code, a.id);
      // П55 (184; Т82-2 а): бейдж другого — передать (кнопка «ОТДАТЬ» или своего ответа на этот бейдж у предмета нет)
      var to = a.give ? SG.badgeAcc(P.game, code) : null;
      if (giving === a.id && !to) { P.sound('err'); $('scanlay-hint').textContent = 'НУЖЕН БЕЙДЖ ПОЛУЧАТЕЛЯ'; return; }
      if (to && to.id !== P.state.account && (giving === a.id || r.kind === 'badge' || (r.code && r.code.app !== a.id))) { giveAsk(a, to); return; }
      // не считать: чужой QR, карточку бейджа, отсек (заперт или просто описание), QR раньше своей главы, ответ «как осмотреть» (864);
      // у пропадающего — и отказ (В1: запертый отсек и ранний QR раньше тратили измерение)
      if (a.uses && r.kind === 'code' && r.code.app === a.id && !(a.gone && !r.ok)) {
        m.appUses[a.id] = (m.appUses[a.id] || 0) + 1;
        P.save();
        var nl = left(a);
        $('scanlay-hint').textContent = (a.hint || 'Наведите камеру на QR-код') + (a.showUses ? ' · осталось: ' + nl : '');
      }
      P.enter(code, 'scan', a.id);
      render();
    }, 'instr', { desc: a.desc, voice: SG.toolPhrase(P.game, P.acc(), a.voice), cam: !!voice,
      give: a.give ? function () { giving = a.id; $('scanlay-hint').textContent = 'НАВЕДИТЕ НА БЕЙДЖ ПОЛУЧАТЕЛЯ'; } : null });
    if (a.color) $('scanlay').style.setProperty('--instr', a.color);
  }
  P.openApp = openApp;
  /* ---------- П55 (К4-в; 06, 184, 415 (3); Т82-2 а): передать и обменять ----------
     item {op, app, left, price}: give — отдано (предмет уже у получателя); offer — предложен обмен: получатель отвечает yes
     (pay — есть чем) или no; yes — владелец отдаёт, получатель платит: себе −n, владельцу +n личной переменной. */
  var giving = null, offered = {};
  function T(k) { return P.game.texts[k] || SG.DEFAULT_TEXTS[k]; }
  function nameOf(id) { var x = SG.byId(P.game.accounts, id); return x ? x.name : '?'; }
  function up() { if (Net.url && Net.up) return true; P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return false; }
  function sendItem(acc, o) { Net.msg(['acc:' + acc], 'item', o); }
  function own(id) { return list([id]).filter(function (x) { return x.id === id; })[0] || null; }
  function giveAsk(a, to) {
    var paid = a.price && a.price.var;
    P.sound('key');
    P.dialog({ title: T('giveAsk'), cls: 'instr give-ask', text: '«' + a.name + '» → ' + to.name + (paid ? '\n\nВзамен: ' + priceText(a) : ''), buttons: [
      { label: paid ? 'ПРЕДЛОЖИТЬ' : 'ОТДАТЬ', fn: function () {
        if (!up() || !own(a.id)) return;
        giving = null;
        closeLay();
        if (paid) { offered[a.id + '|' + to.id] = Date.now(); sendItem(to.id, { op: 'offer', app: a.id }); P.sound('ok'); } else handOver(a, to.id, false);
      } }, { label: 'ОТМЕНА', cls: 'dim' }] });
  }
  function closeLay() { if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop(); }
  function priceText(a) { var v = SG.sharedVar(P.game, a.price.var); return a.price.n + ' × ' + ((v && v.label) || a.price.var); }
  function handOver(a, acc, pay) {
    var m = P.mine();
    m.invGone[a.id] = Date.now();
    delete m.invGot[a.id];
    m.apps = m.apps.filter(function (x) { return x !== a.id; });
    P.save();
    sendItem(acc, { op: 'give', app: a.id, left: left(a), pay: !!pay });
    P.sound('ok');
    render();
  }
  P.on('kind:item', function (b, o) {
    var a = P.game && P.acc() && b ? SG.byId(P.game.apps, b.app) : null, from = o && o.from && o.from.acc, m = P.acc() ? P.mine() : null;
    if (!a || !from || from === P.state.account) return;
    var pr = a.price && a.price.var, have = pr ? +SG.varValue(P.game, P.state.vars || {}, a.price.var, P.state.account) || 0 : 0;
    if (b.op === 'give') {
      delete m.invGone[a.id];
      m.invGot[a.id] = Date.now();
      delete m.invAt['app-' + a.id];
      if (a.uses && b.left != null) m.appUses[a.id] = Math.max(0, a.uses - b.left);
      P.save();
      if (b.pay && pr) P.doActions([{ type: 'term', name: a.price.var, op: 'add', value: -a.price.n, accs: [P.state.account] }, { type: 'term', name: a.price.var, op: 'add', value: a.price.n, accs: [from] }]);
      render();
      P.later(function () { P.notice(T('itemGot'), '«' + a.name + '» — ' + nameOf(from)); });
    } else if (b.op === 'offer') {
      var can = have >= a.price.n;
      var ans = function (yes) { sendItem(from, { op: yes ? 'yes' : 'no', app: a.id, pay: yes && can }); };
      if (P.autoMe && P.autoMe()) { ans(true); return; }
      P.sound('note');
      P.later(function () {
        P.dialog({ title: T('itemOffer'), cls: 'item-offer', text: nameOf(from) + ': «' + a.name + '».\n\nВзамен: ' + priceText(a) + (can ? '' : ' — у вас нет.'), buttons: [
          { label: can ? 'ОБМЕНЯТЬ' : 'ВЗЯТЬ ДАРОМ', fn: function () { ans(true); } }, { label: 'ОТКАЗАТЬСЯ', cls: 'dim', fn: function () { ans(false); } }] });
      });
    } else if (b.op === 'yes' || b.op === 'no') {
      var k = a.id + '|' + from;
      if (!offered[k]) return;
      delete offered[k];
      if (b.op === 'no') { P.later(function () { P.notice(T('itemNo'), nameOf(from) + ': «' + a.name + '»'); }); return; }
      if (own(a.id)) handOver(a, from, b.pay);
    }
  });
  /* ---------- П56 (К4-г; 06, 176): запрос «подтвердить / отклонить» — от правила, кода, пульта или терминала (kind 'ask') ----------
     Ответ — событие evYes / evNo (центру: терминал и правила) и сообщение терминалу {t: 'msg', kind: 'answer', body: {id, ok, acc,
     num}}; закрыл без ответа — окно придёт снова через 2 мин; в авторежиме — сразу «да». Ждут ответа — mine().asks */
  function asks() { var m = P.mine(); if (!Array.isArray(m.asks)) m.asks = []; return m.asks; }
  function answer(b, ok) {
    var m = P.mine(), ac = P.acc();
    m.asks = asks().filter(function (x) { return x.id !== b.id; });
    P.save();
    var ev = ok ? b.evYes : b.evNo;
    Net.msg(['role:terminal'], 'answer', { id: b.id, ok: ok, acc: P.state.account, num: (ac && ac.num) || '' });
    if (ev) Net.msg(['role:terminal'], 'event', { name: ev });
    P.sound('ok');
  }
  function askShow(b) {
    b.shown = Date.now();
    P.saveSoon();
    P.later(function () {
      if (!P.acc() || !asks().some(function (x) { return x.id === b.id; })) return;
      P.sound('task');
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      P.dialog({ title: b.title || 'ЗАПРОС', cls: 'ask-win', text: b.text || '', buttons: [
        { label: b.yes || T('askYes'), fn: function () { if (up()) answer(b, true); } }, { label: b.no || T('askNo'), cls: 'dim', fn: function () { if (up()) answer(b, false); } }] });
    });
  }
  P.on('kind:ask', function (b) {
    if (!P.acc() || !b) return;
    b = Object.assign({}, b, { id: b.id || String(b.title || '') + '|' + String(b.text || '') });
    if (P.autoMe && P.autoMe()) { answer(b, true); return; }
    P.mine().asks = asks().filter(function (x) { return x.id !== b.id; }).concat([b]);
    askShow(b);
  });
  setInterval(function () {
    if (!P.game || !P.acc() || document.querySelector('#dlg.on.ask-win')) return;
    var b = asks().filter(function (x) { return Date.now() - (x.shown || 0) > (window.SG_ASK_MS || 120000); })[0];
    if (b) askShow(b);
  }, 2000);
  P.on('chapter', function () { if (P.acc()) P.mine().asks = []; });
  /* голосом: «<имя> <команда>» — предмет открывается сразу с камерой */
  P.toolPhrases = function () {
    if (!P.game || !P.acc()) return [];
    var out = SG.BASE_TOOLS.map(function (t) { return { id: t.id, name: t.name, text: SG.toolPhrase(P.game, P.acc(), SG.baseInfo(P.game, t.id).voice) }; })
      .concat(list().map(function (a) { return { id: 'app-' + a.id, name: a.name, text: SG.toolPhrase(P.game, P.acc(), a.voice) }; }))
      .concat((P.game.res || []).filter(function (r) { return P.doseCount(r.id) > 0; }).map(function (r) { return { id: 'res-' + r.id, name: r.name, text: SG.toolPhrase(P.game, P.acc(), r.voice) }; }));
    if (P.activeGlitches) P.activeGlitches().forEach(function (a) { if (a.g.fix === 'say' && a.g.say) out.push({ id: 'gl-' + a.g.id, name: '', text: SG.glitchSay(a.g, P.acc()), hid: true }); });   // П60 (864): сбой снимает фраза
    if (P.depPhrase && P.depPhrase()) out.push({ id: 'dep-say', name: '', text: P.depPhrase(), hid: true });   // П59: конец фразы тяги
    return out.filter(function (x) { return x.text; });
  };
  P.toolVoice = function (key) {
    var x = P.toolPhrases().filter(function (y) { return y.id === key; })[0];
    if (!x) return false;
    if (key === 'dep-say') return P.depSaid();
    if (/^gl-/.test(key)) { P.fixGlitch(key.slice(3)); P.sound('ok'); P.glitchFixed(SG.byId(P.game.glitches, key.slice(3))); return true; }
    if ($('scanlay').classList.contains('on')) closeLay();
    setTimeout(function () { if (/^app-/.test(key)) { var a = own(key.slice(4)); if (a) openApp(a, true); } else if (/^res-/.test(key)) P.resOpen(key.slice(4)); else P.useTool(key, true); }, 60);
    return true;
  };
  /* П25 (06, 149): «держи ровно» — после QR измерение идёт a.steady с, пока телефон неподвижен; дрогнул — сначала. */
  var measuring = null, curGot = null;
  P.appScanned = function (code) { if (curGot) curGot(code); };   // проверки: прибор «увидел» QR
  var LIMIT = { 1: 1.2, 2: 0.6, 3: 0.3 };
  function steady(a, code, done) {
    var hint = $('scanlay-hint'), bar = document.getElementById('steady-bar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'steady-bar'; bar.innerHTML = '<div></div>'; hint.parentNode.insertBefore(bar, hint.nextSibling); }
    bar.hidden = false;
    var lim = LIMIT[a.steadyLevel] || 0.6, got = 0, last = Date.now(), shook = 0;
    measuring = { a: a, code: code };
    P.sound('key');
    var m = measuring;
    (function step() {
      if (measuring !== m) return;
      if (!document.getElementById('scanlay').classList.contains('on')) { measuring = null; bar.hidden = true; return; }
      var t = Date.now(), dt = t - last;
      last = t;
      if ((P.jitter ? P.jitter() : 0) > lim) { if (got > 0) { shook++; P.sound('err'); if (navigator.vibrate) navigator.vibrate(80); } got = 0; hint.textContent = 'ДЕРЖИТЕ РОВНО'; hint.classList.add('warn'); }
      else { got += dt; hint.textContent = 'ИЗМЕРЕНИЕ… ' + Math.min(100, Math.round(100 * got / (a.steady * 1000))) + ' %'; hint.classList.remove('warn'); }
      bar.firstChild.style.width = Math.min(100, 100 * got / (a.steady * 1000)) + '%';
      if (got >= a.steady * 1000) {
        measuring = null;
        bar.hidden = true;
        hint.classList.remove('warn');
        hint.textContent = a.hint || 'Наведите камеру на QR-код';
        done(m.code, true);
        return;
      }
      setTimeout(step, 100);
    })();
  }
  P.measuring = function () { return measuring ? { app: measuring.a.id } : null; };
  P.on('modules', render);
})();
