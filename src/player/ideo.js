/* СИГНАЛЫ — П60, блок К8 плана: особые задания, которые ведёт приложение, — tasks[].perf (06, 353, 407, 536, 603, 876, 877, 936, 943).
   speech — прочесть вслух (perfText); anthem — спеть: хватит последних perfTail слов, услышал один телефон — засчитано всем (603);
   debate — двое (напарник — taskmate:<id>): у каждого свои фразы (perfText, perfText2), ход perfMin минут, пока не закроются все;
   route — сканировать системы (perfSys: «название | QR», порядок задан), после каждой — лозунг (perfText, по строке), потом бейджи всех
   остальных; кого нет (авторежим, день завершён) — пропуск; slogan — показать на минуту, через 40–60 мин спросить (1 мин), провал —
   экран закрыт на 3 мин; dark — произнести незаметно: распознал соседний телефон — снова через 10 мин; удалось — фильтр
   на этом телефоне снят. Центр: deb:<задание> = {a, b, turn, at, da, db}, route:<задание> = {sys, acc}, dark:<персонаж> = {at, task}.
   В1–В2: задание закрыли не здесь (спел и засчитал другой телефон, пульт, конец главы) — окно убирается само; спор кончается, если
   задание у первого уже не открыто или кто-то из двоих в авторежиме или завершил день, первый может его прервать; запрос лозунга ждёт
   любую мини-игру, психотест, отдых и сцену, а на заблокированном телефоне — «вызов»: call:<персонаж>:slogan:<задание> = {on, at, from,
   until: 0, title, text} — звонит с времени from (служба Android, SgCalls); показ лозунга — терминалу событием slogan (06, 619). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function me() { return P.state && P.state.account; }
  function S() { return Net.state || {}; }
  function ms(k, v) { return window[k] != null ? window[k] : v; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function nameOf(id) { var a = SG.byId(P.game.accounts, id); return a ? a.name : '?'; }
  function online() { if (Net.url && Net.up) return true; P.sound('err'); P.dialog({ title: T('noLink'), warn: true, cls: 'instr', text: '' }); return false; }
  function open(kind) { return P.game && P.acc() ? P.tasksOpen().filter(function (t) { return t.perf && (!kind || t.perf === kind); }) : []; }
  function strict(t) { return t.perfStrict || P.game.voice.strict; }
  var running = null;   // задание, которое идёт на экране (фильтр молчит)
  P.perfOn = function () { return !!running || !!debMine(); };
  /* задание, которое идёт на экране, закрыли не здесь — убрать его окно */
  function stale() {
    if (!running || open().some(function (t) { return t.id === running.id; })) return;
    var r = running;
    end();
    if (P.sayOn() && P.sayCur().cls.indexOf('perf') === 0) P.sayStop();
    if (r.perf === 'route' && P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop();
    if (r.perf === 'dark') Net.set('dark:' + me(), null);
  }
  /* лозунг больше не спросят (задание закрыто) — вызова не будет */
  function staleCalls() {
    var s = S(), pre = 'call:' + me() + ':slogan:';
    if (Net.up) Object.keys(s).forEach(function (k) { if (k.indexOf(pre) !== 0 || !s[k]) return; var id = k.slice(pre.length), x = slog()[id]; if (!open('slogan').some(function (t) { return t.id === id; }) || (x && x.end)) Net.set(k, null); });
  }

  /* кнопка в окне задания (tasks.js) */
  P.perfBtn = function (t) { return t.perf && t.perf !== 'slogan' && t.perf !== 'visit' && open().some(function (x) { return x.id === t.id; }) ? { label: T('perfGo'), fn: function () { P.perfStart(t.id); } } : null; };
  P.perfStart = function (id) {
    var t = open().filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    if (t.perf === 'speech') sayTask(t, { text: t.perfText, kbd: true });
    else if (t.perf === 'anthem') sayTask(t, { text: t.perfText, tail: t.perfTail, kbd: true });   // 877: после трёх неудач — ввод текстом
    else if (t.perf === 'debate') debStart(t);
    else if (t.perf === 'route') route(t);
    else if (t.perf === 'dark') dark(t);
    else if (t.perf === 'letter') P.letterOpen(t);   // П72 — letter.js; фильтр в это время слушает, как в чате (875)
  };
  function sayTask(t, o) {
    running = t;
    P.say(Object.assign({ cls: 'perf', title: t.title, strict: strict(t), cancel: true, onCancel: end, onOk: function () { end(); P.taskDone(t.id); } }, o));
  }
  function end() { running = null; if (P.voiceSync) P.voiceSync(); }

  /* ---------- «Дебаты» ---------- */
  var debBox = el('div'), debSeen = '', miss = 0, debGone = 0;
  debBox.id = 'debw'; debBox.hidden = true;
  document.body.appendChild(debBox);
  function debMine() {
    if (!P.game || !P.acc()) return null;
    var s = S(), r = null;
    (P.game.tasks || []).forEach(function (t) { var d = t.perf === 'debate' && s['deb:' + t.id]; if (d && !d.end && (d.a === me() || (d.b === me() && !debFull(t, d))) && debLive(t, d)) r = { t: t, d: d, side: d.a === me() ? 'a' : 'b' }; });
    return r;
  }
  function debFull(t, d) { return d.da.length >= lines(t, 'a').length && d.db.length >= lines(t, 'b').length; }   // второму ждать больше нечего
  function away(id) { return !!S()['auto:' + id] || SG.dayEnded(S(), id, P.state.chapter || 1); }
  function debLive(t, d) { return SG.taskStatus(P.game, SG.taskNorm(t), d.a, P.taskState(), P.state.chapter || 1) === 'now' && !away(d.a) && !away(d.b); }
  /* спор, которому не кончиться (задание закрыто, напарник выпал), — убрать из центра */
  function debClean() {
    var s = S();
    if (P.game && P.acc() && Net.up) (P.game.tasks || []).forEach(function (t) {
      var d = t.perf === 'debate' && s['deb:' + t.id];
      if (!d || d.end || !(d.a === me() || (d.b === me() && away(d.a))) || debLive(t, d) || debGone === d.at) return;
      debGone = d.at;
      Net.set('deb:' + t.id, null);
      if (d.a === me() && away(d.b)) P.dialog({ title: t.title, warn: true, cls: 'instr', text: T('perfNoMate') });
    });
  }
  function lines(t, side) { return SG.rowsOf(side === 'a' ? t.perfText : t.perfText2); }
  function debStart(t) {
    var m = S()['taskmate:' + t.id];
    if (!m || !m.acc || away(m.acc)) { P.sound('err'); P.dialog({ title: t.title, warn: true, cls: 'instr', text: T('perfNoMate') }); return; }
    if (!online()) return;
    Net.set('deb:' + t.id, { a: me(), b: m.acc, turn: 'a', at: Net.now(), da: [], db: [] });
  }
  function debPut(x, ch) { Net.set('deb:' + x.t.id, Object.assign({}, x.d, ch)); }
  function debTick() {
    var x = debMine();
    debClean();
    if (!x) { if (!debBox.hidden) { debBox.hidden = true; debSeen = ''; if (P.voiceSync) P.voiceSync(); } return; }
    var la = lines(x.t, 'a').length, lb = lines(x.t, 'b').length, d = x.d, my = d.turn === x.side, left = Math.ceil((d.at + ms('SG_DEB_MS', x.t.perfMin * 60000) - Net.now()) / 1000);
    if (d.da.length >= la && d.db.length >= lb) {
      if (x.side === 'a') { debPut(x, { end: true }); P.taskDone(x.t.id); setTimeout(function () { Net.set('deb:' + x.t.id, null); }, 1500); }
      debBox.hidden = true;
      return;
    }
    // ход кончился: переключает говорящий; он пропал — через 10 с напарник
    var other = d.turn === 'a' ? 'b' : 'a', full = d.turn === 'a' ? d.da.length >= la : d.db.length >= lb, of = other === 'a' ? d.da.length >= la : d.db.length >= lb;
    if ((left <= 0 || full) && (my || left < -10)) { debPut(x, { turn: of ? d.turn : other, at: Net.now() }); return; }
    var key = JSON.stringify([d, my]);
    if (key !== debSeen) { if (debBox.hidden || debBox.getAttribute('data-turn') !== d.turn) { miss = 0; P.sound('note'); } debSeen = key; debDraw(x, my); if (P.voiceSync) P.voiceSync(); }
    var e = debBox.querySelector('.say-time');
    if (e) e.textContent = Math.max(0, left) + ' С';
  }
  function debDraw(x, my) {
    debBox.hidden = false;
    debBox.className = my ? 'my' : '';
    debBox.setAttribute('data-turn', x.d.turn);
    debBox.innerHTML = '';
    debBox.appendChild(el('div', 'say-title', x.t.title));
    debBox.appendChild(el('div', 'deb-turn', my ? T('perfTurn') : T('perfWait')));
    debBox.appendChild(el('div', 'say-time'));
    var ok = x.side === 'a' ? x.d.da : x.d.db;
    lines(x.t, x.side).forEach(function (l, i) { debBox.appendChild(el('p', 'deb-line' + (ok.indexOf(i) >= 0 ? ' got' : ''), l)); });
    if (x.side === 'a') { var c = el('button', 'btn dim deb-stop', 'ПРЕРВАТЬ'); c.addEventListener('click', function () { P.sound('key'); Net.set('deb:' + x.t.id, null); }); debBox.appendChild(c); }
    if (my && miss >= 3) {
      var i = el('input'); i.type = 'text'; i.placeholder = T('sayKbd'); i.className = 'deb-in';
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var v = i.value; i.value = ''; debHeard(debMine(), v); } });
      debBox.appendChild(i);
      if (P.attachKbd) P.attachKbd(i, i, { start: 'ru' });
    }
  }
  function debHeard(x, text) {
    var c = P.game.censor, w = SG.voiceNorm(c.alertWord), k = 'd' + x.side;
    if (x.d.turn !== x.side) return;
    if (w && c.alertText && SG.voiceNorm(text).split(' ').some(function (y) { return y.indexOf(w) === 0; })) P.redFlash(c.alertText);   // 353: «сопротивление»
    var hit = lines(x.t, x.side).map(function (l, i) { return x.d[k].indexOf(i) < 0 && SG.sayOk(l, text, strict(x.t)) ? i : -1; }).filter(function (i) { return i >= 0; });
    if (hit.length) { P.sound('ok'); var ch = {}; ch[k] = x.d[k].concat(hit); debPut(x, ch); setTimeout(debTick, 60); return; }
    if (SG.voiceNorm(text).split(' ').length > 1 && ++miss === 3) debDraw(x, true);
  }

  /* ---------- «особо важное»: системы и персонажи ---------- */
  function sysOf(t) { return SG.rowsOf(t.perfSys).map(function (l) { var i = l.lastIndexOf('|'); return { name: (i < 0 ? l : l.slice(0, i)).trim(), code: i < 0 ? '' : l.slice(i + 1).trim() }; }).filter(function (x) { return x.code; }); }
  function routeSt(t) {
    var v = S()['route:' + t.id] || P.mine()['route:' + t.id] || { sys: 0, acc: [] }, sys = sysOf(t), ch = P.state.chapter || 1;
    var need = P.game.accounts.filter(function (a) { return a.id !== me() && !a.tester; });
    var here = need.filter(function (a) { return v.acc.indexOf(a.id) < 0 && !S()['auto:' + a.id] && !SG.dayEnded(S(), a.id, ch); });
    return { v: v, sys: sys, all: need.length, left: here, done: v.sys >= sys.length && !here.length, next: sys[v.sys] || null };
  }
  P.perfInfo = function (t) {
    if (t.perf !== 'route') return '';
    var r = routeSt(t);
    return T('perfSys') + ' ' + Math.min(r.v.sys, r.sys.length) + ' из ' + r.sys.length + ', ' + T('perfAcc').toLowerCase() + ' ' + r.v.acc.length + ' из ' + r.all;
  };
  function route(t) {
    var r = routeSt(t);
    if (r.done) { end(); P.taskDone(t.id); return; }
    running = t;
    P.scanOverlay(t.title.toUpperCase(), T('perfScan') + ': ' + (r.next ? r.next.name : r.left.map(function (a) { return a.name; }).join(', ')) + ' · ' + P.perfInfo(t), function (code) { P.routeScan(t.id, code); }, 'instr', { cam: true });
  }
  P.on('closed', function (id) { if (id === 'scanlay' && running && running.perf === 'route' && !P.sayOn()) end(); });
  P.routeScan = function (id, code) {
    var t = open('route').filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var r = routeSt(t), a = r.next ? null : SG.badgeAcc(P.game, code), put = null;
    function hint(s) { P.sound('err'); $('scanlay-hint').textContent = s; }
    if (r.next) { if (SG.norm(code) !== SG.norm(r.next.code)) { hint(T('perfScan') + ': ' + r.next.name); return; } put = { sys: r.v.sys + 1, acc: r.v.acc }; }
    else if (a && r.v.acc.indexOf(a.id) >= 0) { hint(T('perfDup')); return; }
    else if (!a || a.id === me() || a.tester) { hint(T('perfScan') + ': ' + r.left.map(function (x) { return x.name; }).join(', ')); return; }
    else put = { sys: r.v.sys, acc: r.v.acc.concat([a.id]) };
    var l = SG.rowsOf(t.perfText), n = r.v.sys + r.v.acc.length;
    if (P.stack.length && P.stack[P.stack.length - 1].id === 'scanlay') P.closeTop();
    running = t;
    P.say({ cls: 'perf', title: r.next ? r.next.name : a.name, text: l[n % l.length] || t.title, strict: strict(t), kbd: true, cancel: true, onCancel: end, onOk: function () {
      P.mine()['route:' + t.id] = put;
      P.save();
      Net.set('route:' + t.id, put);
      if (Net.state) Net.state['route:' + t.id] = put;
      P.sound('ok');
      setTimeout(function () { route(t); }, 60);
    } });
  };

  /* ---------- «Лозунг дня» ---------- */
  function slog() { var m = P.mine(); if (!m.slog || typeof m.slog !== 'object') m.slog = {}; return m.slog; }
  function busy() {
    return !!(P.sayOn() || running || debMine() || ['storyOpenNow', 'mgRunning', 'lineOn', 'psyOn', 'tabletTalk', 'restOn', 'hushOn', 'glitchHush', 'alarmFull', 'greyOn', 'autoMe'].some(function (k) { return P[k] && P[k](); }));
  }
  /* 876, 923 (Т81-14 а): экран заблокирован — звук и вибрация, пока не откроют: вызов ставится заранее, служба зазвонит в срок и сама */
  function slogCall(t, ask) { if (Net.url && Net.up) Net.set('call:' + me() + ':slogan:' + t.id, ask ? { on: true, at: Net.now(), from: ask, until: 0, title: T('sloganAsk'), text: t.title } : null); }
  var bellAt = 0;
  function sloganTick() {
    open('slogan').forEach(function (t) {
      var x = slog()[t.id];
      if (!x) {
        if (busy() || document.hidden) return;
        slog()[t.id] = { ask: Net.now() + ms('SG_SLOG_MS', (40 + Math.random() * 20) * 60000) };
        P.save();
        P.sound('note');
        cover('slogan', t.title, t.perfText, ms('SG_SHOW_MS', 60000));
        slogCall(t, slog()[t.id].ask);
        if (Net.url) Net.msg(['role:terminal'], 'event', { name: 'slogan', acc: me() });   // 619: лозунг — и на терминале (окно — событием в Twine)
        return;
      }
      if (x.end || Net.now() < x.ask || busy() || (cov && cov.kind === 'slogan')) return;
      if (document.hidden) {   // экран заблокирован — звук и вибрация, пока не разблокируют
        if (Date.now() - bellAt > 4000) { bellAt = Date.now(); P.sound('note', { loud: true }); if (navigator.vibrate) navigator.vibrate([300, 100, 300]); }
        return;
      }
      running = t;
      slogCall(t, 0);
      P.sound('note');
      P.say({ cls: 'perf slogan', title: T('sloganAsk'), text: t.perfText, hide: true, strict: strict(t), kbd: true, secs: ms('SG_ASKS_MS', 60000) / 1000,
        onOk: function () { x.end = true; end(); P.taskDone(t.id); },
        onFail: function () {
          x.end = true; end();
          P.mine().blockTo = Date.now() + ms('SG_BLOCK_MS', 180000);
          P.save();
          P.sound('err');
          P.doActions([{ type: 'task', task: t.id, op: 'drop', accs: [me()] }]);
          blockTick();
        } });
    });
  }
  /* экран поверх всего: показ лозунга, «задание провалено» */
  var cov = null, covBox = el('div');
  covBox.id = 'coverw'; covBox.hidden = true;
  document.body.appendChild(covBox);
  function cover(kind, title, text, dur) {
    cov = { kind: kind, till: Date.now() + dur };
    covBox.className = kind;
    covBox.innerHTML = '';
    if (title) covBox.appendChild(el('div', 'say-title', title));
    covBox.appendChild(el('div', 'say-text', text));
    covBox.appendChild(el('div', 'say-time'));
    covBox.hidden = false;
  }
  function blockTick() {
    var to = P.game && P.acc() ? P.mine().blockTo || 0 : 0;
    if (to > Date.now() && (!cov || cov.kind !== 'block')) cover('block', '', T('sloganFail'), to - Date.now());
    if (!cov) return;
    var l = Math.ceil((cov.till - Date.now()) / 1000), e = covBox.querySelector('.say-time');
    if (l <= 0 || !P.acc()) { cov = null; covBox.hidden = true; return; }
    e.textContent = l + ' С';
  }

  /* ---------- «тёмное» (407) ---------- */
  function darkTexts() { return (P.game.tasks || []).filter(function (t) { return t.perf === 'dark' && t.perfText; }); }
  function darkNear() {   // рядом кто-то начал: слушаем и мы
    var s = S(), n = Net.now();
    return darkTexts().filter(function (t) { return P.game.accounts.some(function (a) { var v = a.id !== me() && s['dark:' + a.id]; return v && v.task === t.id && n - v.at < 120000; }); });
  }
  function dark(t) {
    var w = P.mine().darkAt || 0;
    if (w > Date.now()) { P.sound('err'); P.dialog({ title: t.title, warn: true, cls: 'instr', text: T('perfHeard') + '. ' + Math.ceil((w - Date.now()) / 60000) + ' мин.' }); return; }
    if (!online()) return;
    var at = Net.now();
    Net.set('dark:' + me(), { at: at, task: t.id });
    P.mine().darkHit = 0;
    running = t;
    darkSet = Date.now();
    P.say({ cls: 'perf dark', title: t.title, text: t.perfText, strict: strict(t), cancel: true, onCancel: function () { end(); Net.set('dark:' + me(), null); }, onOk: function () {
      P.dialog({ title: T('perfCheck'), cls: 'instr', text: '', buttons: [] });
      setTimeout(function () {
        if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop();
        end();
        Net.set('dark:' + me(), null);
        if (P.mine().darkHit) { darkFail(); return; }
        Net.set('censor:' + me(), { off: true, at: Net.now() });
        P.taskDone(t.id);
      }, ms('SG_DARK_MS', 6000));
    } });
  }
  var darkSet = 0;
  function darkFail() { P.mine().darkAt = Date.now() + 600000; P.save(); setTimeout(function () { P.redFlash(T('perfHeard'), 4000); }, 60); }
  /* 407: распознал другой — провал сразу, даже если свой телефон фразы не разобрал */
  P.on('kind:darkheard', function (b) {
    if (!b || b.acc !== me()) return;
    P.mine().darkHit = Net.now();
    if (running && running.perf === 'dark' && P.sayOn()) { P.sayStop(); end(); Net.set('dark:' + me(), null); darkFail(); }
  });
  /* окно открыто дольше минуты — телефоны рядом слушают две минуты от последней отметки: обновить, иначе можно дождаться тишины */
  function darkKeep() { if (running && running.perf === 'dark' && Date.now() - darkSet > ms('SG_KEEP_MS', 60000) && Net.up) { darkSet = Date.now(); Net.set('dark:' + me(), { at: Net.now(), task: running.id }); } }
  P.perfHear = function () { return !!debMine() || darkNear().length > 0; };
  P.perfWords = function () { var x = debMine(); return (x ? lines(x.t, x.side).concat([P.game.censor.alertWord]) : []).concat(darkNear().map(function (t) { return t.perfText; })); };
  /* услышано (censor.js): true — дальше не разбирать */
  P.perfHeard = function (text) {
    if (!P.sayOn() || !running || running.perf !== 'dark') darkNear().forEach(function (t) {
      if (!SG.sayOk(t.perfText, text, strict(t))) return;
      var s = S();
      P.redFlash('', 3000);
      P.game.accounts.forEach(function (a) { var v = s['dark:' + a.id]; if (a.id !== me() && v && v.task === t.id) Net.msg(['acc:' + a.id], 'darkheard', { acc: a.id }); });
    });
    var x = debMine();
    if (x) { debHeard(x, text); return true; }
    return false;
  };

  setInterval(function () { if (!P.game || !P.state || P.preview) return; if (P.acc()) { stale(); staleCalls(); darkKeep(); } debTick(); if (P.acc()) sloganTick(); blockTick(); }, 1000);
  P.on('state', function (k) { if (/^deb:/.test(k)) setTimeout(debTick, 50); });
  P.on('login', function () { running = null; });
  P.perfTick = function () { debTick(); sloganTick(); blockTick(); };   // проверки
})();
