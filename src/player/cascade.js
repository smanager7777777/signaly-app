/* СИГНАЛЫ — П69 (К12, К14; 06, 241, 246, 286, 886, 893; Т45-3 б — П-115): каскад поломок на телефоне.
   Ход считает терминал: ключ центра cascade = {on, ok, total, last, fixed, at, end} (docs/06). Телефон:
   — пока каскад идёт, QR системы (game.cascade.rows — SG.normCascade) → мини-игра «круг» (games.js, P.startGame с готовой игрой);
     победа — событие ремонта, мимо на нулевом этапе — событие «внеочередная поломка»; без счёта ошибок, времени и облегчений;
   — у того, кто чинит: каждый ремонт (fixed вырос) — крик из динамика, чем дальше, тем громче (SG.cascadeLevel); починены все
     (end: win) — тишина delay с и последний, на полной громкости; не починены (fail) — ничего.
   Запись телефона: mine().casc = {f — ремонтов учтено, lv — прошлая громкость, end, said — какие крики уже были}. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, FRESH = 8000, lastT = 0, fixedAt = 0;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function C() { return P.game.cascade || (P.game.cascade = SG.normCascade(null)); }
  function V() { return (Net.state || {}).cascade || null; }
  function me() { return P.state && P.state.account; }
  function on() { var v = V(); return !!(v && v.on && !v.end); }
  function mineNow() { return C().who.length ? C().who.indexOf(me()) >= 0 : Net.now() - fixedAt < 15000; }
  function info(title, text, bad) { P.sound(bad ? 'err' : 'ok'); P.dialog({ title: title, warn: !!bad, cls: 'instr', text: text }); return true; }

  /* ---------- ремонт ---------- */
  function ring(r) {
    var g = SG.byId(P.game.games || [], C().game), base = g && g.kind === 'circle' ? g : {};
    return SG.normGame(Object.assign({}, base, { id: 'cascade', kind: 'circle', name: r.name || 'cascade', title: r.name, maxErr: 0, stageSec: 0, totalSec: 0, ease: false, repeat: 'any', failFrom: 'zero',
      forks: [], watch: false, qrHold: false, okText: base.okText || '', failText: '', failActions: [],
      okActions: [{ type: 'event', name: SG.cascadeEvent(r) }].concat(base.okActions || []),
      errActions: (C().miss.trim() ? [{ type: 'event', name: C().miss.trim() }] : []).concat(base.errActions || []) }));
  }
  /* скан QR системы (player.js, enter; app — предмет или прибор); true — разобрано. Каскада нет — QR значит то же, что обычно. */
  P.cascadeScan = function (raw, app) {
    if (!P.game || !P.acc() || !on()) return false;
    var r = SG.cascadeRow(P.game, raw), v = V(), c = C();
    if (!r) return false;
    if (Array.isArray(v.bad) && v.bad.indexOf(r.name) < 0) return info(r.name, T('cascWhole'));   // терминал может назвать сломанные
    if (app === 'look') return info(r.name, T('cascLook'), true);
    if (c.who.length && c.who.indexOf(me()) < 0) return info(r.name, T('cascNo'), true);
    if (!Net.up) return info(r.name, T('noLink'), true);
    if (P.startGame('', 1, ring(r)) && P.jr) P.jr('каскад: чинит', r.name);
    return true;
  };
  P.on('game', function (id, res) { if (id === 'cascade' && res === 'ok') fixedAt = Net.now(); });

  /* ---------- крики ---------- */
  function pick(c) {
    var l = C().screams.filter(function (f) { return P.mediaUrl(f); });
    if (!l.length) return '';
    var fresh = l.filter(function (f) { return c.said.indexOf(f) < 0; });
    if (!fresh.length) { c.said = []; fresh = l; }
    var f = fresh[Math.floor(Math.random() * fresh.length)];
    c.said.push(f);
    return f;
  }
  function cry(file, vol, cut) {
    P.cascadeCries.push({ file: file, vol: Math.round(vol * 100) / 100, cut: cut || 0 });   // проверки
    if (P.cascadeCries.length > 30) P.cascadeCries.shift();
    P.loudCry(file ? P.mediaUrl(file) : '', vol, cut);
    if (navigator.vibrate) navigator.vibrate(300);
  }
  P.cascadeCries = [];
  function tick() {
    if (!P.game || !P.state || P.preview || !P.acc()) return;
    var v = V(), m = P.mine(), c = m.casc, now = Net.now();
    if (!v) { if (c) { m.casc = null; P.saveSoon(); clearTimeout(lastT); } return; }
    var fixed = +v.fixed || 0, fresh = now - (+v.at || 0) < FRESH, was = JSON.stringify(c || null);
    if (!c || fixed < c.f || (c.end && !v.end)) c = m.casc = { f: v.end || !fresh ? fixed : Math.max(0, fixed - 1), lv: -1, end: v.end && !fresh ? v.end : '', said: [] };
    if (!v.on && v.end) P.mgAbort(T('cascEnd'));
    var ours = mineNow() && !(P.autoMe && P.autoMe());
    if (fixed > c.f) {
      c.f = fixed;
      c.lv = SG.cascadeLevel(C(), v, c.lv);
      if (ours && fresh && !v.end) cry(pick(c), SG.cascadeVol(C(), c.lv), 0);
    }
    if (v.end && c.end !== v.end) {
      c.end = v.end;
      if (ours && v.end === 'win' && fresh) {   // 241: звук последнего ремонта — на терминале, здесь — тишина и последний
        P.loudStop();
        clearTimeout(lastT);
        lastT = setTimeout(function () { if (P.acc()) cry(P.mediaUrl(C().last) ? C().last : '', 1, C().cut); }, Math.max(0, (+v.at || now) + C().delay * 1000 - now));
      }
    }
    if (JSON.stringify(c) !== was) P.saveSoon();
  }
  setInterval(tick, 200);
  P.on('login', function () { clearTimeout(lastT); });

  /* ---------- пульт ---------- */
  P.cascadeCard = function (U) {
    var v = V(), rows = C().rows, sel = U.h('select', {}, rows.map(function (r, i) { return U.h('option', { value: String(i), text: r.name || '?' }); }));
    function ev(name) { Net.msg(['role:terminal'], 'event', { name: name }); U.done(name); }
    return U.card('КАСКАД ПОЛОМОК', U.h('p', { text: !v ? 'Не начинался.' : (v.end === 'win' ? 'Починены все. ' : v.end ? 'Не починены. ' : v.on ? 'Идёт. ' : '') + 'Целых ' + (v.ok || 0) + ' из ' + (v.total || 0) + ', ремонтов ' + (v.fixed || 0) + (v.last ? ', сломалась «' + v.last + '»' : '') + '.' }),
      on() && rows.length ? U.h('div', { class: 'casc-row' }, sel, U.btn('ЗАСЧИТАТЬ РЕМОНТ', function () { if (U.need()) ev(SG.cascadeEvent(rows[+sel.value || 0])); }),
        C().miss.trim() ? U.btn('ВНЕОЧЕРЕДНАЯ ПОЛОМКА', function () { if (U.need()) ev(C().miss.trim()); }) : null) : null,
      U.h('p', { class: 'hint', text: 'Начинает и ведёт каскад терминал. «Засчитать» — если телефон того, кто чинит, не работает.' }));
  };
})();
