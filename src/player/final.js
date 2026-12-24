/* СИГНАЛЫ — П72 (К14; 06, 204, 598): финал на телефоне. Ключ центра final = {st, end, at} (действие «Финал», терминал, пульт):
   wait — чёрный экран «ожидание решения»; идёт голосование (ключ vote) — варианты и время здесь же, крупно, голос можно изменить;
   after — личное «после» персонажа (game.final.after; end — итог 1–3, 0 — любой); у кого текста нет — экран закрывается; кнопка
   «ЗАКРЫТЬ» — game.final.close. null — убрать. Пока экран есть, уведомления ждут, тяга, сбои, фильтр и записи молчат. Не закрываются
   телефоны мастера и тестировщика. Состояние — у центра: экран вернётся после перезапуска приложения и появления связи. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), hush0 = P.hushOn, rest0 = P.restOn, key = '', at = 0;
  box.id = 'finw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function now() {
    var v = P.game && P.state && !P.preview && !P.state.masterDev && P.acc() && !P.acc().tester ? S().final : null;
    if (!v || (v.st !== 'wait' && v.st !== 'after')) return null;
    if (v.st === 'after' && (P.mine().finalShut === v.at || !SG.finalText(P.game, me(), v.end))) return null;
    return v;
  }
  P.finalOn = function () { return !!now(); };
  P.hushOn = function () { return !!(P.finalOn() || (hush0 && hush0())); };
  P.restOn = function () { return !!(P.finalOn() || (rest0 && rest0())); };
  function vote() {
    var v = S().vote;
    return v && v.on && Array.isArray(v.options) && (!v.to || !v.to.length || v.to.indexOf(me()) >= 0) && (!v.until || v.until > Net.now() - 2000) ? v : null;
  }
  function draw() {
    var f = now(), v = f && f.st === 'wait' ? vote() : null, my = v ? S()['v:' + v.id + ':' + me()] : null, k = f ? JSON.stringify([f, me(), v && [v.id, v.title, v.options], my]) : '';
    if (k !== key) {
      if (f && f.at !== at) {   // экран только что появился или сменился
        document.querySelectorAll('audio,video').forEach(function (a) { a.pause(); });
        if (navigator.vibrate) navigator.vibrate(f.st === 'after' ? [80, 60, 80] : 200);
      } else if (v && !box.querySelector('.fin-v')) { P.sound('note'); if (navigator.vibrate) navigator.vibrate([100, 50, 100]); }
      at = f ? f.at : 0; key = k;
      box.innerHTML = '';
      box.className = f ? f.st : '';
      box.hidden = !f;
      if (f && f.st === 'after') {
        var t = el('div', 'fin-text'); t.innerHTML = SG.markup(P.fillVars(SG.finalText(P.game, me(), f.end))); box.appendChild(t);
        if (P.game.final.close) { var c = el('button', 'btn dim', 'ЗАКРЫТЬ'); c.addEventListener('click', function () { P.sound('key'); P.mine().finalShut = f.at; P.save(); draw(); }); box.appendChild(c); }
      } else if (v) {
        box.appendChild(el('p', 'fin-t', v.title || T('finalVote')));
        v.options.forEach(function (o, i) {
          var b = el('button', 'btn fin-v' + (my === i ? ' got' : ' dim'), o);
          b.addEventListener('click', function () { if (!Net.up) { P.sound('err'); return; } P.sound('ok'); Net.set('v:' + v.id + ':' + me(), i); setTimeout(draw, 300); });
          box.appendChild(b);
        });
        if (my != null && v.options[my] != null) box.appendChild(el('p', 'dim', T('finalVote') + ': ' + v.options[my]));
        if (v.until) box.appendChild(el('div', 'say-time'));
      } else if (f) box.appendChild(el('p', 'fin-t', T('finalWait')));
      if (P.voiceSync) P.voiceSync();
      if (!f && P.flushLater) P.flushLater();
    }
    var e = v ? box.querySelector('.say-time') : null;
    if (e) { var s = Math.max(0, Math.ceil((v.until - Net.now()) / 1000)); e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  }
  setInterval(draw, 500);
  P.on('state', function (k) { if (k === 'final' || k === 'vote' || /^v:/.test(k)) setTimeout(draw, 30); });

  /* пульт */
  P.finalCard = function (U) {
    var v = S().final, on = v && v.st, names = ['ЛИЧНОЕ «ПОСЛЕ» — ЛЮБОЙ ИТОГ', 'ИТОГ 1', 'ИТОГ 2', 'ИТОГ 3'];
    function put(x, d) { return function () { if (!U.need()) return; Net.set('final', x && Object.assign({ end: 0, at: Net.now() }, x)); U.done(d); }; }
    return U.card('ФИНАЛ', U.h('p', { text: !on ? 'Телефоны обычные.' : on === 'wait' ? 'На телефонах — ожидание решения.' : 'На телефонах — личное «после»' + (v.end ? ' (итог ' + v.end + ')' : '') + '.' }),
      U.btn('ОЖИДАНИЕ РЕШЕНИЯ', put({ st: 'wait' }, 'ВКЛЮЧЕНО')), names.map(function (n, i) { return U.btn(n, put({ st: 'after', end: i }, 'ПОКАЗАНО'), 'dim'); }),
      on ? U.btn('УБРАТЬ', put(null, 'УБРАНО'), 'dim') : null,
      U.h('p', { class: 'hint', text: 'Обычно это делает сам терминал. Голосование идёт прямо на экране ожидания.' }));
  };
})();
