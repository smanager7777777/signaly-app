/* СИГНАЛЫ — П57, блок К5 плана: отсеки и QR в них на телефоне (06, 311, 347, 411, 423, 621, 864, 874).
   Поля и статусы — SG.normRoom (src/common/logic.js). Телефон ничего не хранит: ответ QR — только в момент скана (874).
   «Неизвестен» — серое окно без названия и звука; «заблокирован» — окно с названием и замком, звук ошибки; открыт, а своего ответа
   у QR нет — описание отсека. Чужая каюта: «использовать» — «заперто»; «особое» — свой у персонажа способ (accounts[].breakText)
   и «да / нет»: «да» — действия отсека breakActions и событие cabin:<id отсека>. Ловушка: сначала «осмотреть». Красный лист. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function me() { return P.state.account; }

  P.roomScan = function (r, ap) {
    var m = r.room;
    if (r.kind === 'cabin') { cabin(m, r.how); return false; }
    if (r.st === 'unknown') { P.dialog({ title: '', cls: 'room-unknown', text: m.unknownText || T('roomUnknown') }); return false; }
    if (r.st === 'locked') {
      if (navigator.vibrate) navigator.vibrate(200);
      P.sound('err');
      P.dialog({ title: m.name, warn: true, cls: 'room-locked', text: m.lockedText || T('roomLocked') });
      return false;
    }
    P.sound('key');
    P.dialog({ title: m.name, cls: 'instr room-open', text: m.text || T('lookNone') });
    return true;
  };

  /* ---------- чужая каюта (621) ---------- */
  function cabin(m, how) {
    if (how === 'use') { P.sound('err'); P.dialog({ title: m.name, warn: true, cls: 'room-locked', text: T('cabinShut') }); return; }
    var a = P.acc();
    P.sound('note');
    P.dialog({ title: T('cabinAsk'), cls: 'cabin-ask', text: (a && a.breakText) || m.name, buttons: [
      { label: 'ДА', fn: function () {
        P.doActions(m.breakActions || []);
        if (Net.url) Net.msg(['role:terminal'], 'event', { name: 'cabin:' + m.id });
        if (P.hook) P.hook('cabin', m.id);
      } }, { label: 'НЕТ', cls: 'dim' }] });
  }

  /* ---------- ловушка (864): использовали, не осмотрев этот QR в этой главе; trapAny — первое же сканирование любым прибором, и
     «осмотреть» (глава 3), — В1: раньше «осмотреть» её снимало ---------- */
  function looked() { var m = P.mine(); if (!m.looked || typeof m.looked !== 'object') m.looked = {}; return m.looked; }
  P.trapScan = function (r, app, ap, raw) {
    var k = SG.norm(raw), ch = P.state.chapter || 1, L = looked(), any = app ? SG.trapOf(P.game, P.flatState(), raw) : null;
    var c = any || (r.kind === 'code' ? r.code : null);
    if (any && (any.trapWho || []).length && any.trapWho.indexOf(me()) < 0) { any = null; c = r.kind === 'code' ? r.code : null; }
    if (app === 'look' && !(any && L[k] !== ch)) { L[k] = ch; P.saveSoon(); return false; }
    if (!c || !c.trap || (!any && !r.ok) || L[k] === ch) return false;
    if ((c.trapWho || []).length && c.trapWho.indexOf(me()) < 0) return false;
    if (!c.trapAny && app !== 'use') return false;
    L[k] = ch;   // один раз: дальше QR отвечает как обычно
    P.save();
    P.sound('err');
    P.dialog({ title: ap ? ap.title || ap.name : '', warn: true, cls: 'instr trap', text: c.trapText || T('roomLocked') });
    P.doActions(c.trapActions || []);
    return true;
  };

  /* ---------- красный лист (311, 423, 874): до главы sheet — «данные повреждены»; скан — центру (терминал) ---------- */
  P.sheetScan = function (c, o) {
    var ch = P.state.chapter || 1, bad = ch < +c.sheet, k = 'sheet:' + c.id, was = (Net.state || {})[k];
    if (bad) o.text = [o.text, '**' + T('sheetBad') + '**'].filter(Boolean).join('\n\n');
    if (!Net.url || (was && (was.st === 'true' || bad))) return;
    Net.set(k, { at: Net.now(), ch: ch, st: bad ? 'bad' : 'true', acc: me() });
  };

  /* ---------- пульт: статусы отсеков ---------- */
  P.roomsCard = function (U) {
    var g = P.game, s = Net.state || {}, ch = (s.chapter && s.chapter.n) || P.state.chapter || 1;
    return U.card('ОТСЕКИ', (g.rooms || []).map(function (r) {
      var cur = SG.roomStatus(r, s, ch), sl = U.h('select', { 'data-room': r.id }, SG.ROOM_ST.map(function (x) { return U.h('option', { value: x[0], text: x[1], selected: x[0] === cur }); }));
      sl.addEventListener('change', function () {
        if (!U.need()) { sl.value = cur; return; }
        P.doActions([{ type: 'room', room: r.id, st: sl.value }]);
        U.done(r.name.toUpperCase());
      });
      return U.h('label', { class: 'field croom' }, r.name, sl);
    }), U.h('p', { class: 'hint', text: 'Открыли — всем уведомление и новый отсек на терминале. Обычно отсеки открывают задания и QR.' }));
  };
})();
