/* СИГНАЛЫ — П54, блок К7 плана: ход главы на телефоне (06, 199, 206, 244, 351, 859, 868, 887, 933, 938; Т72-14 а, 45 а, 47 а).
   Описание полей главы и ключей центра — SG.normFlow (src/common/logic.js). Здесь:
   — пауза после конца дня (daydone:<глава> и у главы pause): плашка вместо бегущей строки, серый вид, окно endTitle / endText;
   — интерлюдия (inter = {n, at}): экран, темы для разговора и кнопка — вверху ЗДН (P.dayTop), interready:<персонаж>; нажали все
     или вышло время — interdone:<глава> (пишет любой телефон в сети); потом чёрный экран до новой главы (dark);
   — экран главы на весь телефон (P.chapterScreen), «выберите цвет» на 60 с (reboot), стирание переписки (wipe), имена по главам;
     chgo:<персонаж> = N — телефон начал главу N (пульт: кто ещё не начал);
   — нет связи дольше 2 мин — плашка; догоняющие сообщения (старше LATE_MS): сбои, звуки и мини-игры не играют, уведомления — одной
     сводкой, прошлой главы — не показываются (P.lateMsg; 199);
   — авторежим (auto:<персонаж>; 351): без звуков, сбоев и окон уведомлений, новый сюжетный файл — вибрация (P.autoMe);
   — чат с мастером вне игры: P.extraOpen (настройки) и «нужна помощь» — сообщение extra {text, help} мастеру и обратно. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  var LATE_MS = 60000, LINK_MS = 120000, GREY = '#a9a9a9';
  function me() { return P.state && P.state.account; }
  function ch() { return (P.state && P.state.chapter) || 1; }
  function txt(k) { return (P.game && P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function S() { return Net.state || {}; }
  function online() { return !!(Net.url && Net.up); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  P.autoMe = function () { return !!(me() && S()['auto:' + me()]); };
  P.pauseOn = function () { return !!(P.game && P.acc() && SG.dayPaused(P.game, S(), ch())); };
  P.interOn = function () { return P.game && P.acc() ? SG.interNow(S(), ch()) : null; };
  /* серый вид — на паузе и в интерлюдии (look.js: P.themeNow, P.curHex) */
  P.greyOn = function () { return !!(P.pauseOn() || P.interOn()); };
  P.greyTheme = function () { return SG.colorTheme((P.game.chapters[ch() - 1] || P.game.chapters[0]).theme, GREY); };

  /* ---------- плашка вместо бегущей строки ---------- */
  var downAt = 0, wasGrey = false, lineNow = '';
  Net.on('status', function (up) { downAt = up ? 0 : downAt || Date.now(); });
  P.dayLine = function () {
    if (!P.game || !P.acc()) return '';
    if (Net.url && !Net.up && downAt && Date.now() - downAt > (window.SG_LINK_MS || LINK_MS)) return txt('noLink');
    var i = P.interOn();
    if (i) return SG.chapterFlow(P.game, i.n).inter.title || txt('pauseLine');
    var tr = P.tripNow && P.tripNow();   // П65 (882): строка экспедиции
    return P.pauseOn() ? txt('pauseLine') : P.topLine && P.topLine() ? P.topLine() : P.restLine && P.restLine() ? P.restLine() : tr ? tr.line || tr.name : busyLine();
  };
  /* П70 (06, 885, 886): терминал занят другим */
  function busyLine() {
    var a = P.acc(), n = SG.termBusy((Net.state || {}).termbusy, a && a.id, Net.now());
    return n ? txt('termBusy') + (n === '?' ? '' : ': ' + n) : '';
  }
  function sync() {
    if (!P.game || !P.state) return;
    var l = P.dayLine(), g = P.acc() ? P.greyOn() : false, box = $('dayline');
    if (l !== lineNow) {
      lineNow = l;
      box.textContent = l;
      box.hidden = !l;
      if (P.tickerRefresh) P.tickerRefresh();
    }
    if (g !== wasGrey) { wasGrey = g; document.body.classList.toggle('day-grey', g); P.applyTheme(); }
    if (!P.acc()) { black(false); return; }
    pauseWin();
    inter();
    black(SG.interDark(P.game, S(), ch()));
    var k = 'chgo:' + me();
    if (online() && S()[k] !== ch()) Net.set(k, ch());
  }
  setInterval(sync, 1000);
  function show(fn) { if (P.storyHold && P.storyHold(false, fn)) return; P.later(fn); }
  function pauseWin() {
    var m = P.mine();
    var key = ch() + '@' + (P.state.chapterAt || 0);   // мастер начал главу заново — снова
    if (!P.pauseOn() || m.pauseCh === key) return;
    m.pauseCh = key;
    P.saveSoon();
    var f = SG.chapterFlow(P.game, ch());
    if (!f.endTitle && !f.endText.trim()) return;   // без своего текста — только плашка
    show(function () { P.notice(f.endTitle || txt('pauseLine'), f.endText); });
  }

  /* ---------- интерлюдия ---------- */
  var interKey = '';
  function ready() { var v = S()['interready:' + me()]; return !!(v && v.n === ch()); }
  function inter() {
    var i = P.interOn(), key = '';
    if (i) {
      var f = SG.chapterFlow(P.game, i.n).inter, gone = Net.now() - i.at, m = P.mine();
      if (m.interAt !== i.at) {
        m.interAt = i.at;
        P.saveSoon();
        var win = function () {
          P.setTab('tasks');
          var t = SG.interTopics(P.game, i.n, me());
          if (t.length) P.dialog({ title: txt('interTopics'), cls: 'inter-win', text: t.map(function (x) { return '— ' + x; }).join('\n\n') });
        };
        if (gone < 60000 && SG.screenColor(f.screen)) screen({ title: f.title || txt('pauseLine'), sub: f.sub, color: f.screen, done: win }); else show(win);
      }
      key = i.n + '|' + (gone >= f.btnMin * 60000) + '|' + ready() + '|' + SG.interWaiting(P.game, S(), i.n).join();
      if (online() && (!SG.interWaiting(P.game, S(), i.n).length || (f.autoMin > 0 && gone >= f.autoMin * 60000))) Net.set('interdone:' + i.n, true);
    }
    if (key !== interKey) { interKey = key; if (P.renderTasks && $('tab-tasks').classList.contains('on')) P.renderTasks(); }
  }
  /* верх ЗДН: темы и кнопка */
  P.dayTop = function (box) {
    var i = P.interOn();
    if (!i) return;
    var f = SG.chapterFlow(P.game, i.n).inter, t = SG.interTopics(P.game, i.n, me());
    if (t.length) {
      box.appendChild(el('div', 'section inter-sec', txt('interTopics')));
      t.forEach(function (x) { var p = el('p', 'inter-topic'); p.innerHTML = SG.markup(P.fillVars ? P.fillVars(x) : x); box.appendChild(p); });
    }
    if (Net.now() - i.at < f.btnMin * 60000) return;
    if (ready()) {
      box.appendChild(el('p', 'inter-wait', txt('interWait') + ' ' + SG.interWaiting(P.game, S(), i.n).map(function (id) { var a = SG.byId(P.game.accounts, id); return (a && a.num) || '?'; }).join(' ')));
      return;
    }
    var b = el('button', 'btn inter-go', txt('interBtn'));
    b.addEventListener('click', function () {
      if (!online()) { P.sound('err'); return; }
      P.sound('ok');
      Net.set('interready:' + me(), { n: i.n, at: Net.now() });
    });
    box.appendChild(b);
  };

  /* ---------- экран на весь телефон: глава, интерлюдия; чёрный — после интерлюдии ---------- */
  var scrT = 0, scrDone = null;
  function lay() {
    var l = $('chscr');
    if (!l) {
      l = el('div'); l.id = 'chscr';
      l.innerHTML = '<div class="cs-t"></div><div class="cs-s"></div>';
      l.addEventListener('click', function () { if (l.dataset.ready) screenEnd(); });
      document.body.appendChild(l);
    }
    return l;
  }
  function screen(o) {
    var c = SG.screenColor(o.color), l = lay();
    screenEnd();
    l.style.background = c.bg; l.style.color = c.text;
    l.querySelector('.cs-t').textContent = P.fillVars ? P.fillVars(o.title || '') : o.title || '';
    l.querySelector('.cs-s').textContent = P.fillVars ? P.fillVars(o.sub || '') : o.sub || '';
    l.classList.add('on');
    delete l.dataset.ready;
    scrDone = o.done || null;
    if (!P.autoMe() && navigator.vibrate) navigator.vibrate(120);
    setTimeout(function () { l.dataset.ready = '1'; }, 1500);
    scrT = setTimeout(screenEnd, window.SG_SCREEN_MS || 7000);
  }
  function screenEnd() {
    clearTimeout(scrT);
    var l = $('chscr'), d = scrDone;
    scrDone = null;
    if (l) l.classList.remove('on');
    if (d) d();
  }
  var blk = null, taps = [], blkOff = '';
  function black(on) {
    var key = me() + '|' + ch();
    if (!on) { blkOff = blkOff === key ? blkOff : ''; if (blk) { blk.remove(); blk = null; } return; }
    if (blk || blkOff === key || P.state.masterDev) return;
    blk = el('div'); blk.id = 'dayblack';
    // экран чёрный до новой главы; пять нажатий подряд — убрать (главу так и не сменили)
    blk.addEventListener('click', function () {
      var t = Date.now();
      taps = taps.filter(function (x) { return t - x < 2500; }).concat([t]);
      if (taps.length >= 5) { blkOff = key; taps = []; black(false); blkOff = key; }
    });
    document.body.appendChild(blk);
  }

  /* ---------- новая глава ---------- */
  /* экран главы вместо окна «ПЕРЕХОД»: true — показан (player.js, setChapter) */
  P.chapterScreen = function (c, n) {
    var f = SG.chapterFlow(P.game, n);
    if (!SG.screenColor(f.screen)) { if (f.reboot) P.later(reboot); return false; }
    screen({ title: c.name, sub: f.sub, color: f.screen, done: function () { if (f.reboot) show(reboot); } });
    return true;
  };
  /* «выберите цвет»: 60 с, не выбрал — цвет главы */
  function reboot() {
    if (!P.acc() || P.autoMe() || !P.pickColor) return;
    var g = P.game, c = g.chapters[ch() - 1] || {};
    if (c.force || SG.allowedColors(g, ch()).length < 2) return;
    var m = P.mine();
    m.color = ''; m.colorBy = '';
    P.save(); P.applyTheme(); P.renderBar();
    P.pickColor(txt('rebootTitle'), ' ', function (id) { P.setColor(id); }, 'ПО УМОЛЧАНИЮ');
    var d = $('dlg'), at = Date.now(), sec = window.SG_REBOOT_SEC || 60, p = d.querySelector('.swatches').previousSibling, sw = d.querySelector('.swatches');
    var t = setInterval(function () {
      var left = Math.ceil(sec - (Date.now() - at) / 1000);
      if (!sw.isConnected || !d.classList.contains('on')) { clearInterval(t); return; }
      if (p) p.textContent = 'ОСТАЛОСЬ: ' + Math.max(0, left) + ' С';
      if (left <= 0) { clearInterval(t); if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); }
    }, 500);
  }
  P.colorReboot = reboot;   // проверки
  /* 199: переписка и системные события — стираются; файлы, заметки, снимки — остаются */
  function wipe() {
    if (!P.acc()) return;
    var m = P.mine(), n = ch();
    if (m.wipeCh == null) m.wipeCh = 0;
    if (m.wipeCh >= n) return;
    m.wipeCh = n;
    if (!SG.chapterFlow(P.game, n).wipe) return;
    m.chat = []; m.chatSeen = {};
    m.events = (m.events || []).filter(function (e) { return !!e.folder; });   // в папке автора (реклама, агитация, своя) — остаются
    P.save();
  }
  function names() { if (P.game && P.state) SG.applyNames(P.game, ch()); }
  P.on('pack', names);
  P.on('login', function () {
    names();
    // вошёл впервые, когда идёт уже не первая глава: стирать нечего
    if (P.acc() && P.mine().wipeCh == null) { P.mine().wipeCh = ch(); P.saveSoon(); }
    interKey = ''; sync();
  });
  P.on('chapter', function () { names(); wipe(); blkOff = ''; black(false); setTimeout(sync, 0); });
  P.on('route', function () { names(); sync(); });
  Net.on('state', function (k) { if (/^(daydone:|inter$|interdone:|interready:|auto:)/.test(k)) setTimeout(sync, 0); });
  Net.on('welcome', function () { setTimeout(sync, 50); });
  /* сообщение прошлой главы (центр повторяет журнал): переписка стёрта — не возвращать */
  P.oldChapter = function (o) {
    var c = S().chapter;
    return !!(o && o.at && !o.local && c && c.n === ch() && c.at && o.at < c.at && SG.chapterFlow(P.game, ch()).wipe);
  };

  /* ---------- вернулся в сеть (Т72-45 а; 199) ---------- */
  var late = [], lateT = 0;
  P.lateMsg = function (o) {
    if (o.local || !o.at || !P.acc() || Net.now() - o.at < (window.SG_LATE_MS || LATE_MS)) return false;
    if (/^(glitch|beep|torch|game|unticker)$/.test(o.kind)) {
      var g = o.kind === 'glitch' ? SG.byId(P.game.glitches || [], (o.body || {}).id) : null;
      return !(g && g.state);   // «состояние» держится — включить; остальное уже прошло
    }
    if (o.kind !== 'notify') return false;
    if (P.oldChapter(o)) return true;
    var b = o.body || {};
    late.push([b.title, b.text].filter(Boolean).join(': '));
    if (P.lateKeep) P.lateKeep(b);
    clearTimeout(lateT);
    lateT = setTimeout(function () {
      var l = late.slice(-12), more = late.length - l.length;
      late = [];
      if (P.autoMe()) return;
      show(function () { P.notice(txt('lateTitle'), l.map(function (x) { return '— ' + x; }).join('\n') + (more ? '\n… ещё ' + more : '')); });
    }, 700);
    return true;
  };

  /* ---------- авторежим: новый сюжетный файл — вибрация (351) ---------- */
  var filesN = -1;
  setInterval(function () {
    if (!P.game || !P.acc() || !P.autoMe()) { filesN = -1; return; }
    var n = SG.visibleBlocks(P.game, P.flatState()).filter(function (b) { return b.story; }).length;
    if (filesN >= 0 && n > filesN && navigator.vibrate) navigator.vibrate([300, 150, 300]);
    filesN = n;
  }, 2000);

  /* ---------- «Связь экстра» (206, 887): чат с мастером вне игры ---------- */
  function hist() { var m = P.mine(); if (!Array.isArray(m.extra)) m.extra = []; return m.extra; }
  function push(own, text) { var h = hist(); h.push({ own: own, text: text, at: Date.now() }); if (h.length > 60) h.shift(); P.saveSoon(); }
  function send(text, help) {
    if (!Net.url) { P.dialog({ title: txt('noLink'), warn: true, text: 'Сообщение не отправлено.' }); return false; }
    var a = P.acc();
    Net.msg(['role:master'], 'extra', { text: text, help: !!help, acc: me(), num: (a && a.num) || '', name: (a && a.name) || '' });
    push(true, text);
    return true;
  }
  P.extraOpen = function () {
    if (!P.acc()) return;
    var box = el('div', 'extra'), log = el('div', 'extra-log'), ta = el('textarea', 'cin extra-text');
    ta.rows = 2; ta.placeholder = 'Сообщение мастеру — вне игры';
    hist().slice(-20).forEach(function (x) { log.appendChild(el('p', x.own ? 'own' : 'ms', (x.own ? 'ВЫ: ' : 'МАСТЕР: ') + x.text)); });
    box.appendChild(log); box.appendChild(ta);
    P.dialog({ title: txt('extraTitle'), cls: 'extra-win', html: box, buttons: [
      { label: 'ОТПРАВИТЬ', keep: true, fn: function () { var t = ta.value.trim(); if (!t) { P.sound('err'); return; } if (send(t)) { P.closeTop(); P.sound('ok'); } } },
      { label: txt('extraHelp'), keep: true, cls: 'extra-help', fn: function () { if (send(txt('extraHelp'), true)) { P.closeTop(); P.sound('ok'); setTimeout(function () { P.dialog({ title: txt('extraTitle'), text: 'Мастер получит вызов сразу, как будет связь.' }); }, 60); } } },
      { label: 'ЗАКРЫТЬ', cls: 'dim' }] });
    log.scrollTop = log.scrollHeight;
  };
  P.on('kind:extra', function (b) {   // ответ мастера — всегда окном, и в авторежиме
    if (!P.acc() || !b || !b.text) return;
    push(false, b.text);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    P.later(function () { P.dialog({ title: txt('extraTitle'), cls: 'extra-win', text: b.text, buttons: [{ label: 'ОТВЕТИТЬ', fn: function () { P.extraOpen(); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); });
  });
})();
