/* СИГНАЛЫ — П73 (К12; 06, 541 (6)): «цвета» — слово показывает терминал, цвет надписи выбирают на телефонах. Ключ центра
   ink = {id, n, of, opts, ok, at}: игра, раунд n из of, названия цветов (кнопки — серые), номер верного; пишет терминал, null — конец.
   Один ответ за раунд: верно — зелёный экран, неверно — красный, до следующего раунда. Ответ — ключ центра inka:<персонаж> = {id, n, pick, ok, at}
   (терминал видит, кто ответил). Не показывается на телефоне мастера, в авторежиме и на экране первого входа. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), key = '', hush0 = P.hushOn, pick = null;
  box.id = 'inkw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function first() { var e = document.getElementById('first'); return (P.waitOn && P.waitOn()) || (e && e.classList.contains('on')); }
  function now() {
    var v = P.game && P.state && !P.preview && !P.state.masterDev && P.acc() && !(P.autoMe && P.autoMe()) && !first() ? S().ink : null;
    return v && Array.isArray(v.opts) && v.opts.length ? v : null;
  }
  P.inkOn = function () { return !!now(); };
  P.hushOn = function () { return !!(P.inkOn() || (hush0 && hush0())); };
  /* свой ответ в этом раунде: у центра или только что нажатый (ключ придёт с ответом центра) */
  function mine(v) { return [S()['inka:' + me()], pick].filter(function (a) { return a && a.id === v.id && a.n === v.n && a.at >= v.at; })[0] || null; }
  function add(cls, text, fn) { var e = document.createElement(fn ? 'button' : 'p'); e.className = cls; e.textContent = text; if (fn) e.addEventListener('click', fn); box.appendChild(e); }
  function draw() {
    var v = now(), a = v && mine(v), k = v ? [v.id, v.n, v.at, me(), a ? a.ok : ''].join('|') : '';
    if (k === key) return;
    key = k;
    box.innerHTML = ''; box.hidden = !v; box.className = a ? (a.ok ? 'ok' : 'no') : '';
    if (!v) { if (P.flushLater) P.flushLater(); return; }
    if (a) { add('', T(a.ok ? 'inkOk' : 'inkNo')); return; }
    P.sound('note');
    add('', T('inkAsk'));
    if (v.of > 1) add('ink-n', v.n + ' / ' + v.of);
    v.opts.forEach(function (o, i) {
      add('ink-o', o, function () {
        var ok = i === v.ok;
        if (mine(v)) return;
        pick = { id: v.id, n: v.n, pick: i, ok: ok, at: Math.max(Net.now(), v.at) };
        Net.set('inka:' + me(), pick);
        P.sound(ok ? 'ok' : 'err');
        if (!ok && navigator.vibrate) navigator.vibrate(200);
        draw();
      });
    });
  }
  setInterval(draw, 500);
  P.on('state', function (k) { if (k === 'ink') setTimeout(draw, 30); });
})();
