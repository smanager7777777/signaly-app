/* СИГНАЛЫ — П60, блок К8 плана: голос — «произнесите» и фильтр цензуры (06, 354, 405, 406, 875, 877; Т76-У2).
   Услышанное целиком приходит сюда: в APK — от службы (voice: said — SgVoiceCore.fwd), в браузере — P.voiceHeard. Служба шлёт его, пока
   P.hearOn() (фильтр действует, идёт «произнесите» или рядом «тёмное» задание); слова — P.hearWords() — в грамматике распознавания.
   P.say(o) — окно на весь экран: {title, small, text, hide (текст не показывать), strict, tail (хватит последних N слов), kbd (после трёх
   неудач — ввод текстом), secs (срок), cancel (можно закрыть), cls, onOk, onFail, onTry}. Длинный текст засчитывается по частям;
   дочитал, а слов не хватает, — пропущенное (не подсвечено) можно прочесть ещё раз. С tail то, что поют до последних слов, — не неудача:
   неудача — когда спето почти столько же слов, сколько в тексте, или последние слова разобраны не все; припев, которым кончается текст, в середине концом не считается (В2).
   Голосовой ввод (feat.js) служба распознаёт отдельно и сюда не шлёт — P.censorHeard(текст) (06, 875: фильтр слушает и при записи).
   Фильтр: game.censor (SG.normCensor). Сработал — звук, красный экран: ответ крупно, над ним — что сработало; снять — произнести ответ.
   Молчит: пауза, интерлюдия, авторежим, своё «произнесите» и особое задание, censor:all / censor:<персонаж> = {off} или {until},
   P.censorHold(мс) — горячая линия (879); тревога на весь экран — в ней подтверждают лояльность голосом (06, 405 (8); В2); речь с телефонов (P.speechOn) — её слышат все микрофоны рядом. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function me() { return P.state && P.state.account; }
  function S() { return Net.state || {}; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function words(s) { return SG.voiceNorm(s).split(' ').filter(Boolean); }

  /* ---------- «произнесите» ---------- */
  var box = el('div'), cur = null;
  box.id = 'sayw'; box.hidden = true;
  document.body.appendChild(box);
  P.sayOn = function () { return !!cur; };
  P.sayCur = function () { return cur ? { text: cur.o.text, cls: cur.o.cls || '', miss: cur.miss, got: Object.keys(cur.got).length, tail: cur.o.tail || 0 } : null; };
  P.say = function (o) {
    if (cur) stop();
    cur = { o: o, got: {}, miss: 0, till: o.secs ? Date.now() + o.secs * 1000 : 0, words: words(o.text) };
    box.className = o.cls || '';
    box.innerHTML = '';
    if (o.title) box.appendChild(el('div', 'say-title', o.title));
    if (o.small) box.appendChild(el('div', 'say-small', o.small));
    var t = el('div', 'say-text' + (cur.words.length > 14 ? ' long' : ''));
    if (!o.hide) String(o.text).split(/(\s+)/).forEach(function (x) { if (/^\s+$/.test(x)) t.appendChild(document.createTextNode(x)); else if (x) t.appendChild(el('span', '', x)); });
    box.appendChild(t);
    if (o.extra) box.appendChild(el('div', 'say-extra', o.extra));
    if (o.secs) box.appendChild(el('div', 'say-time'));
    box.appendChild(el('div', 'say-hint'));
    var btns = el('div', 'say-btns');
    if (o.cancel) { var c = el('button', 'btn dim', 'ОТМЕНА'); c.addEventListener('click', function () { stop(); if (o.onCancel) o.onCancel(); }); btns.appendChild(c); }
    box.appendChild(btns);
    box.hidden = false;
    box.scrollTop = 0;
    if (P.voiceSync) P.voiceSync();
    if (o.kbd && P.micDead && P.micDead()) kbd();
    tick();
    return cur;
  };
  function stop() { cur = null; box.hidden = true; box.innerHTML = ''; if (P.voiceSync) P.voiceSync(); }
  P.sayStop = stop;
  function done(ok) { var o = cur.o; stop(); if (ok) { if (o.onOk) o.onOk(); } else if (o.onFail) o.onFail(); }
  function strict() { return cur.o.strict || P.game.voice.strict; }
  function kbd() {
    if (!cur || box.querySelector('.say-in')) return;
    var f = el('div', 'say-in'), i = el('input'), b = el('button', 'btn', 'OK');
    i.type = 'text'; i.autocomplete = 'off'; i.placeholder = T('sayKbd');
    function go() { var v = i.value; i.value = ''; if (v.trim()) heard(v, true); }
    b.addEventListener('click', go);
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    f.appendChild(i); f.appendChild(b);
    box.insertBefore(f, box.lastChild);
    if (P.attachKbd) P.attachKbd(i, i, { start: 'ru' });
  }
  /* сколько раз последние k слов встречаются в тексте */
  function tails(w, k) {
    var end = w.slice(-k), n = 0;
    for (var i = 0; i + end.length <= w.length; i++) if (end.every(function (x, j) { return w[i + j] === x; })) n++;
    return n;
  }
  /* сказано или введено */
  function heard(text, typed) {
    var o = cur.o, n = cur.words.length;
    if (o.onTry && o.onTry(text)) return;
    if (o.tail) {
      var last = cur.words.slice(-o.tail).join(' '), said = words(text).length;
      cur.sung = (cur.sung || 0) + said; cur.all = (cur.all || 0) + said;
      if (SG.sayOk(last, text, strict())) {
        // те же слова есть и раньше (припев) — ждём конца: последние слова прозвучали столько раз, сколько их в тексте, или спето почти всё
        cur.ends = (cur.ends || 0) + 1;
        if (typed || cur.ends >= tails(cur.words, o.tail) || cur.all >= n * 0.7) { done(true); return; }
        cur.sung = 0;
        return;
      }
      if (!typed && cur.sung < n * 0.7 && SG.sayMatch(last, text).length < Math.max(2, Math.ceil(o.tail / 2))) return;   // ещё поют
      cur.sung = 0;
    }
    else {
      var l = [], best = 0;
      if (n <= 14) { cur.got = {}; l = SG.sayMatch(cur.words.join(' '), text); }
      else for (var k0 = 0; k0 < n; k0++) {   // с каждого места, где слова ещё не засчитаны: продолжение или повтор пропущенного — где новых слов больше
        if (cur.got[k0] || (k0 && !cur.got[k0 - 1])) continue;
        var l2 = SG.sayMatch(cur.words.slice(k0, k0 + 40).join(' '), text).map(function (k) { return k + k0; }), fresh = l2.filter(function (k) { return !cur.got[k]; }).length;
        if (l2.length > 1 && fresh >= Math.max(1, best)) { best = fresh; l = l2; }
      }
      l.forEach(function (k) { cur.got[k] = 1; });
      paint();
      if (Object.keys(cur.got).length >= Math.ceil(n * strict() / 100 - 1e-9)) { done(true); return; }
      if (n > 14 && (l.length || SG.sayMatch(cur.words.join(' '), text).length * 2 > words(text).length)) return;   // прочёл ещё раз то, что уже засчитано, — не неудача
    }
    if (words(text).filter(function (x) { return x !== '[unk]'; }).length < 2 && !typed) return;   // одно слово — не попытка
    cur.miss++;
    P.sound('err');
    if (o.onMiss && o.onMiss(cur.miss)) return;
    if (cur.miss >= 3) { box.querySelector('.say-hint').textContent = T('sayHint'); if (o.kbd) kbd(); }
  }
  function paint() {
    var i = 0, last = null;
    box.querySelectorAll('.say-text span').forEach(function (s) { var k = words(s.textContent).length, all = k > 0; for (var j = 0; j < k; j++) if (!cur.got[i + j]) all = false; i += k; s.classList.toggle('got', all); if (all) last = s; });
    if (last && cur.words.length > 14 && last.scrollIntoView) last.scrollIntoView({ block: 'center' });   // читают вслух — экран идёт следом
  }
  function tick() {
    if (!cur || !cur.till) return;
    var l = Math.ceil((cur.till - Date.now()) / 1000), e = box.querySelector('.say-time');
    if (e) e.textContent = Math.max(0, l) + ' С';
    if (l <= 0) done(false);
  }
  setInterval(tick, 500);

  /* ---------- услышанное ---------- */
  P.hearOn = function () { return !!(P.game && P.acc() && (cur || (P.lineOn && P.lineOn()) || (P.psyWords && P.psyWords().length) || (P.tabletWords && P.tabletWords().length) || P.censorOn() || (P.perfHear && P.perfHear()))); };
  P.hearFree = function () { return !!(P.lineOn && P.lineOn()) || !!(P.game.censor && P.game.censor.free) || !!(cur && cur.words.length > 14); };
  P.hearWords = function () {
    var out = {};
    if (P.censorOn()) SG.censorWords(P.game.censor).forEach(function (x) { out[x] = 1; });
    if (cur) { out[cur.words.join(' ')] = 1; cur.words.forEach(function (x) { out[x] = 1; }); }
    if (P.psyWords) P.psyWords().forEach(function (x) { words(x).forEach(function (y) { out[y] = 1; }); });
    if (P.tabletWords) P.tabletWords().forEach(function (x) { words(x).forEach(function (y) { out[y] = 1; }); });
    if (P.perfWords) P.perfWords().forEach(function (x) { words(x).forEach(function (y) { out[y] = 1; }); });
    return Object.keys(out).filter(Boolean);
  };
  P.heardAll = function (text) {
    if (!P.game || !P.acc()) return;
    if (P.lineHeard && P.lineHeard(text)) return;   // П63
    if (P.psyHeard && P.psyHeard(text)) return;   // П66
    if (P.tabletHeard && P.tabletHeard(text)) return;   // П68
    if (P.perfHeard && P.perfHeard(text)) return;
    if (cur) { heard(text, false); return; }
    if (!P.censorOn()) return;
    var f = SG.censorFind(P.game.censor, text);
    if (f) fire(f.hit, f.a[Math.floor(Math.random() * f.a.length)]);
  };

  /* ---------- фильтр ---------- */
  var holdTo = 0;
  P.censorHold = function (ms) { holdTo = ms ? Date.now() + ms : 0; if (P.voiceSync) P.voiceSync(); };
  P.censorOff = function (acc) {
    var s = S(), t = Net.now();
    return [s['censor:all'], s['censor:' + (acc || me())]].some(function (v) { return v && (v.off || (v.until && v.until > t)); });
  };
  P.censorOn = function () {
    var c = P.game && P.game.censor;
    return !!(c && c.on && P.acc() && !P.preview && (P.state.chapter || 1) >= c.fromCh && !P.censorOff() && !(P.greyOn && P.greyOn()) && !(P.autoMe && P.autoMe()) &&
      !(P.restOn && P.restOn()) && !(P.alarmFull && P.alarmFull()) && !(P.speechOn && P.speechOn()) && Date.now() > holdTo && !cur && !(P.perfOn && P.perfOn()));
  };
  /* В2 (06, 875): фильтр слушает и голосовой ввод — его текст приходит отдельно (feat.js) */
  P.censorHeard = function (text) {
    var f = P.game && P.acc() && P.censorOn() ? SG.censorFind(P.game.censor, text) : null;
    if (f) fire(f.hit, f.a[Math.floor(Math.random() * f.a.length)]);
  };
  function fire(hit, answer) {
    P.sound('censor');
    if (navigator.vibrate) navigator.vibrate([80, 40, 80, 40, 300]);
    P.mine().censorNow = { hit: hit, a: answer };
    P.saveSoon();
    if (P.hook) P.hook('censor', hit);
    screen(hit, answer);
  }
  function screen(hit, answer) {
    P.say({ cls: 'censor', small: hit, text: answer, kbd: true, onOk: function () { P.mine().censorNow = null; P.save(); P.sound('ok'); } });
  }
  /* перезапустили приложение с неснятым сбоем — он на месте; фильтр выключили — сбой уходит */
  var was = null;
  setInterval(function () {
    if (!P.game || !P.state) return;
    var n = P.acc() && !P.preview ? P.mine().censorNow : null;
    if (cur && cur.o.cls === 'censor' && (!n || P.censorOff() || (P.greyOn && P.greyOn()))) { stop(); if (P.acc()) { P.mine().censorNow = null; P.saveSoon(); } }
    else if (n && !cur && P.censorOn()) screen(n.hit, n.a);
    var on = P.hearOn();
    if (on !== was) { was = on; if (P.voiceSync) P.voiceSync(); }
  }, 1000);
  P.on('login', function () { if (cur) stop(); });
  /* короткая красная вспышка: «сопротивление» в «Дебатах», «вас услышали» */
  P.redFlash = function (text, ms) {
    var f = el('div', 'red-flash', text);
    document.body.appendChild(f);
    P.sound('err');
    if (navigator.vibrate) navigator.vibrate([200, 60, 200]);
    setTimeout(function () { f.remove(); }, ms || 2500);
  };

  /* ---------- пульт: фильтр и проверка фразы (888) ---------- */
  P.censorCard = function (U) {
    var s = S(), off = P.game.accounts.filter(function (a) { return P.censorOff(a.id); }), all = s['censor:all'] && s['censor:all'].off;
    var i = U.h('input', { type: 'text', placeholder: 'фраза для проверки' }), r = U.h('p', { class: 'hint cen-res' });
    return U.card('ФИЛЬТР', U.h('p', { text: all ? 'Выключен у всех.' : 'Снят: ' + (off.map(function (a) { return a.name; }).join(', ') || 'ни у кого') }),
      U.btn(all ? 'ВКЛЮЧИТЬ У ВСЕХ' : 'ВЫКЛЮЧИТЬ У ВСЕХ', function () { if (!U.need()) return; P.doActions([{ type: 'censor', op: all ? 'on' : 'off', to: [] }]); U.done('ФИЛЬТР'); }), i,
      U.btn('ПРОВЕРИТЬ ФРАЗУ', function () { var f = SG.censorFind(P.game.censor, i.value); r.textContent = f ? 'Сработает: «' + f.hit + '» → «' + f.a.join('» / «') + '»' : 'Не сработает.'; }), r);
  };
})();
