/* СИГНАЛЫ — П61, П62, блок К10 плана: временный инструмент перехвата (06, 366, 403, 513, 514, 602, 684, 894, 912), «доступ запрещён» и
   экран-заслонка (429, 431, 878), строка журнала на сеанс (878). Поля — SG.normTemp (src/common/logic.js).
   Предмет ИНВ появляется действием «Временный перехват → открыть» (центр: temp:<персонаж> = {at}) и держится до конца главы temp.ch; после
   действия «больше не открывать» (temp:stop = {at}) новые не появляются. Вид — захват речи, аудио и видео, взлом — меняется раз в kindMin
   минут по часам главы, у всех со сдвигом: в одно время виды разные, за главу — все три. Цели — случайные каналы шкалы, без except.
   Не открывал noticeMin минут — одно уведомление. Сами программы — spy.js и hack.js: на время работы P.tempMod() открывает их модуль. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var using = false;
  function me() { return P.state && P.state.account; }
  function S() { return Net.state || {}; }
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  P.tempNow = function () {
    if (!P.game || !P.acc()) return null;
    var t = P.game.temp, v = t && t.on ? S()['temp:' + me()] : null, st = S()['temp:stop'], ch = P.state.chapter || 1;
    if (!t || !t.who.length && ['spy', 'hack'].some(function (k) { return (P.mine().mods || {})[k] === 'on'; })) return null;   // В2: свою программу выдали по ходу игры — временная не положена
    if (!v || !v.at || ch !== t.ch || (st && st.at && v.at >= st.at) || (P.greyOn && P.greyOn()) || (P.autoMe && P.autoMe())) return null;
    return { at: v.at, kind: SG.tempKind(P.game, me(), (Net.now() - (P.state.chapterAt || 0)) / 60000) };
  };
  function busy() { return !!((P.spyBusy && P.spyBusy()) || (P.hackBusy && P.hackBusy())); }
  function tab() { var n = P.tempNow(); return n ? (n.kind === 'hack' ? 'hack' : 'spy') : ''; }
  /* модуль программы на время работы инструмента; null — как в пакете */
  P.tempMod = function (id) { return using && (id === 'spy' || id === 'hack') ? 'on' : null; };
  P.tempUse = function () { return using; };
  P.tempKinds = function () { var n = using && P.tempNow(); return n ? { text: n.kind === 'text', sound: n.kind === 'av', video: n.kind === 'av' } : null; };
  P.tempTune = function () { var t = P.game.temp; return { targets: SG.tempTargets(P.game, me()), real: t.real, noise: t.noise }; };
  P.tempItems = function () {
    return P.tempNow() ? [{ key: 'temp', label: P.game.temp.name, icon: 'temp', cls: ' inv-temp', act: open }] : [];
  };
  function open() {
    var t = tab();
    if (!t) return;
    P.mine().tempSeen = P.tempNow().at;
    P.saveSoon();
    using = true;
    P.setTab(t);
  }
  P.tempOpen = open;
  P.on('tab', function (t) { if (using && t !== 'spy' && t !== 'hack' && !busy()) using = false; });
  P.on('login', function () { using = false; });
  var had = false;
  setInterval(function () {
    if (!P.game || !P.state) return;
    var n = P.tempNow(), t = P.game.temp;
    if (!!n !== had) { had = !!n; if (P.invRefresh) P.invRefresh(); }
    if (using && !busy()) {   // кончилось (глава, конфликт) или сменился час: другая программа
      if (!n) { using = false; if (P.tab === 'spy' || P.tab === 'hack' || P.tab === 'off') P.setTab('data'); }
      else if ((P.tab === 'spy' || P.tab === 'hack') && P.tab !== tab()) P.setTab(tab());
    }
    if (n && t.noticeMin && P.mine().tempSeen !== n.at && P.mine().tempTold !== n.at && Net.now() - n.at > (window.SG_TEMP_MS || t.noticeMin * 60000)) {
      P.mine().tempTold = n.at;
      P.saveSoon();
      var fn = function () { P.notice('', t.noticeText || T('tempNew')); };
      if (!(P.storyHold && P.storyHold(false, fn))) P.later(fn);
    }
  }, 1000);

  /* 429, 431 (6): пары «всегда нельзя» — цель закрыта от этого персонажа */
  P.spyDenied = function (target) { var a = SG.byId(P.game.accounts, target); return !!(a && a.spyDeny.indexOf(me()) >= 0); };
  /* 431 (7), 878: заслонка — один неподвижный снимок (картинка из пакета или названия разделов), «СИНХРОНИЗАЦИЯ…», через sec — обрыв */
  P.fwShow = function (a, sec, done) {
    var d = document.createElement('div');
    d.id = 'fwlay';
    var u = a.firewallImg && P.mediaUrl ? P.mediaUrl(a.firewallImg) : '';
    if (u) { var i = document.createElement('img'); i.src = u; i.alt = ''; d.appendChild(i); }
    else SG.MENU_GROUPS.forEach(function (g) { var p = document.createElement('p'); p.textContent = g[1]; d.appendChild(p); });
    var s = document.createElement('div');
    s.className = 'fw-sync';
    s.textContent = T('fwSync');
    d.appendChild(s);
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); done(); }, window.SG_FW_MS || sec * 1000);
  };
  /* 878: мастеру — строка на сеанс: кто, кого, вид, сколько */
  P.spyLog = function (o) { if (Net.url) Net.msg(['role:master'], 'spylog', { target: o.target, src: o.src && o.src !== o.target ? o.src : '', kind: o.kind, sec: Math.round(o.ms / 1000), why: o.why || '', temp: using }); };
})();
