/* СИГНАЛЫ — П71 (К1; 06, 345, 867): ознакомительная версия, блокировка после игры, запрет копирования и снимков экрана.
   Ознакомительный пакет (SG.introPack, редактор → «Общее») — game.intro = {acc}: один персонаж, файлы, выданные до игры («ЗАГРУЗ»), общий
   раздел 1 и правила; входа и сети нет, остальные вкладки серые. Полный пакет поверх — обычное приложение, вход паролем.
   Блокировка — ключ центра lock = {on, at} (пульт, действие «Блокировка приложений», терминал): телефон запоминает (state.locked) и без
   сети, и после перезапуска; снимает lock = {on: false} или мастерский код на самом экране. Телефон мастера не блокируется.
   Запреты — game.protect {copy, shots}: выделение и копирование везде, кроме полей ввода (копировать — и из них нельзя); снимки и запись
   экрана — в APK (FLAG_SECURE); у мастера и тестировщика снимки разрешены. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, box = document.createElement('div'), hush0 = P.hushOn, secure = null, typed = '';
  box.id = 'lockw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game && P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  P.introOn = function () { return !!(P.game && P.game.intro); };
  P.introShut = function () { P.sound('err'); P.dialog({ title: T('introTitle'), text: T('introShut') }); };

  /* ---------- блокировка ---------- */
  P.lockedOn = function () { return !!(P.state && P.state.locked && !P.state.masterDev); };
  P.hushOn = function () { return P.lockedOn() || !!(hush0 && hush0()); };
  function setLock(on) {
    if (!P.state || !!P.state.locked === on) return;
    if (on) P.state.locked = { at: Date.now() }; else delete P.state.locked;
    P.save();
    draw();
  }
  function sync() {
    var v = (Net.state || {}).lock;
    if (!P.state || !v || typeof v !== 'object' || (P.game && P.game.intro)) return;
    if (v.on && P.state.lockSkip === v.at) return;   // этот телефон уже открыли мастерским кодом
    setLock(!!v.on);
  }
  function draw() {
    var on = P.lockedOn();
    if (box.hidden === !on) return;
    box.hidden = !on;
    box.innerHTML = '';
    if (!on) return;
    document.querySelectorAll('audio,video').forEach(function (a) { a.pause(); });
    if (P.stopCam) P.stopCam();
    if (P.voiceSync) P.voiceSync();
    var t = document.createElement('p'), x = document.createElement('p'), inp = document.createElement('input'), hold = 0;
    t.className = 'lock-t'; t.textContent = T('lockTitle'); x.textContent = T('lockText');
    // мастеру: подержать заголовок 2 с — поле мастерского кода
    inp.type = 'password'; inp.hidden = true; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Код');
    inp.addEventListener('input', function () {
      typed = inp.value;
      if (P.game && SG.norm(P.game.masterCode) && SG.norm(typed) === SG.norm(P.game.masterCode)) { inp.value = ''; P.state.lockSkip = ((Net.state || {}).lock || {}).at || 0; setLock(false); }
    });
    t.addEventListener('pointerdown', function () { clearTimeout(hold); hold = setTimeout(function () { inp.hidden = false; inp.focus(); }, 2000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e) { t.addEventListener(e, function () { clearTimeout(hold); }); });
    [t, x, inp].forEach(function (e) { box.appendChild(e); });
  }
  Net.on('state', function (key) { if (key === 'lock') sync(); });
  Net.on('welcome', sync);

  /* ---------- копирование и снимки ---------- */
  function cfg() { return (P.game && P.game.protect) || { copy: false, shots: false }; }
  function master() { return !!(P.state && P.state.masterDev); }
  P.noCopy = function () { return !P.preview && cfg().copy && !master(); };
  function field(e) { return !!(e.target && e.target.closest && e.target.closest('input,textarea')); }
  ['copy', 'cut', 'dragstart'].forEach(function (n) { document.addEventListener(n, function (e) { if (P.noCopy()) { e.preventDefault(); e.stopPropagation(); } }, true); });
  ['contextmenu', 'selectstart'].forEach(function (n) { document.addEventListener(n, function (e) { if (P.noCopy() && !field(e)) e.preventDefault(); }, true); });
  function guard() {
    if (!P.state) return;
    var a = P.game ? P.acc() : null, shots = !!(P.lockedOn() || (cfg().shots && !master() && !(a && a.tester)));
    document.body.classList.toggle('nocopy', P.noCopy());
    draw();
    if (shots !== secure) {
      secure = shots;
      if (Net.plugin && Net.plugin.secure) Net.plugin.secure({ on: shots }).catch(function () { /* старая сборка */ });
    }
  }
  P.on('route', guard);
  P.on('login', guard);
  setInterval(guard, 2000);
  P.guardStat = function () { return { locked: P.lockedOn(), secure: secure, copy: P.noCopy(), intro: P.introOn() }; };   // проверки

  /* ---------- пульт ---------- */
  P.lockCard = function (U, ask) {
    var v = (Net.state || {}).lock, on = !!(v && v.on);
    return U.card('ПОСЛЕ ИГРЫ', U.h('p', { text: on ? 'Приложения заблокированы.' : 'Приложения открыты.' }),
      on ? U.btn('СНЯТЬ БЛОКИРОВКУ', function () { if (U.need()) { Net.set('lock', { on: false, at: Net.now() }); U.done('СНЯТО'); } })
        : U.btn('ЗАБЛОКИРОВАТЬ ПРИЛОЖЕНИЯ', function () { ask('ЗАБЛОКИРОВАТЬ?', 'На всех телефонах игроков приложение закроется — и после перезапуска, и без сети. Телефоны мастера останутся.', 'Заблокировать', function () { Net.set('lock', { on: true, at: Net.now() }); }); }, 'dim'),
      U.h('p', { class: 'hint', text: 'Телефон не в сети заблокируется, как только в неё вернётся. Снять на одном телефоне — подержать заголовок 2 секунды и ввести мастерский код.' }));
  };
})();
