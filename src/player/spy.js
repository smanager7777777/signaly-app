/* СИГНАЛЫ — П25 (06, 140, 146): шпионаж текстом, программа «ПЕРЕХВАТ».
   Шпион выбирает жертву (по «коду прослушки», из списка, случайно, подменный) → состояние центра
   «spy:<кого слышно>:<шпион>» = {sid, at, until, shown}. Телефон жертвы видит его и, пока сеанс не кончился, слушает
   свободным распознаванием (в APK — служба Android, даже с выключенным голосом и в фоне; в браузере — проба голоса)
   и шлёт услышанное шпиону живым потоком центра {t:'live', body:{k:'spy', sid, text, part}} — в журнал не пишется.
   У шпиона: фразы целиком, недоговорённое серым, фразы пакета подсвечены; при выходе всё стирается; через N минут —
   «ПЕРЕГРЕВ» на M минут (и действия). У жертвы: буквы интерфейса понемногу становятся 0 и 1; «Проверка линии»
   (код или строка в настройках 0000) показывает подключение, прервать — кодом или встряхнуть N раз. */
(function () {
  'use strict';
  var P = window.SGP, Net = window.SGNet, SG = window.SG;
  var plugin = Net.plugin && Net.plugin.voiceConfig ? Net.plugin : null;
  var $ = function (id) { return document.getElementById(id); };
  var sess = null;        // сеанс шпиона: {sid, key, target, src, shown, at, until, lines, part, ack, mic}
  var note = '';          // строка состояния после сеанса («перегрев», «линия прервана»)
  var tick = null, spyTuner = null, wasCool = false, spySl = null;
  /* П25 (06, 151): ползунок упал до нуля. */
  function sliderZero() {
    var G = g(), s = sess;
    if (!s) return;
    var how = G.spy.sliderZero;
    if (how === 'glitch') { P.sound('err'); if (P.glitch) P.glitch(); var gl = (G.glitches[0] || {}).id; if (gl && P.startGlitch) P.startGlitch(gl); return; }
    if (how === 'expose') Net.send({ t: 'live', to: ['acc:' + s.src], body: { k: 'spy-exposed', sid: s.sid } });
    if (Net.state && Net.state[s.key] && Net.state[s.key].sid === s.sid) Net.set(s.key, null);
    stop('cut');
  }
  /* Вне коридора ползунка или во время сбоя долгого сеанса (П27) — услышанное в помехах. */
  function bad() { return !!((spySl && !spySl.inBand()) || (sess && sess.fz)); }
  function isBad() { return bad(); }
  function noisy(t) { return bad() ? SG.voiceNorm(t).replace(/[а-яёa-z]/gi, function (c) { return Math.random() < 0.6 ? '▒' : c; }) : null; }

  function g() { return P.game; }
  function me() { return P.state && P.state.account; }
  function spyOn() { var a = P.acc(); return !!(a && g() && (a.modules.indexOf('spy') >= 0 || P.modState('spy') === 'on' || (P.tempUse && P.tempUse()))); }   // В2: и выданный по ходу игры действием «Функция»
  function accName(id) { var a = g() && SG.byId(g().accounts, id); return a ? a.name || a.id : '?'; }
  function mm(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function dur(min) { return min >= 1 ? Math.round(min * 10) / 10 + ' мин' : Math.round(min * 60) + ' с'; }
  function esc(t) { return SG.esc(String(t == null ? '' : t)); }
  function coolLeft() { var m = P.acc() ? P.mine() : null; return m && m.spyCool ? m.spyCool - Net.now() : 0; }
  function coolFor(min, why) {
    if (!min) return;
    var m = P.mine();
    m.spyCool = Net.now() + min * 60000;
    m.spyCoolWhy = why;
    P.save();
  }

  /* ---------- шпион ---------- */
  /* П28 (06, 166): виды перехвата этого шпиона — открытые (с главы / действием «Вид перехвата») и отмеченные галочками (Т40-4 В). */
  function kindsNow() { var a = P.acc(), t = P.tempKinds && P.tempKinds(); return t ? t : a && g() ? SG.spyKindsOf(g(), a, P.state.chapter, Net.state) : {}; }
  function useNow() {
    if (P.tempKinds && P.tempKinds()) return P.tempKinds();   // П61
    var k = kindsNow(), u = (P.acc() && P.mine().spyUse) || {}, o = {};
    SG.SPY_KINDS.forEach(function (x) { o[x[0]] = !!k[x[0]] && u[x[0]] !== false; });
    return o;
  }
  function anyKind(k) { return !!(k && (k.text || k.sound || k.video)); }
  var codeWin = false, known = null;
  /* П28 (Т40-8 А): открылся новый вид — окно «ОТКРЫТ НОВЫЙ КАНАЛ: …» (текст — свой у действия); закрылся — молча */
  function kindsWatch(text) {
    if (P.tempUse && P.tempUse()) return;
    if (!spyOn() && !(P.acc() && (P.acc().secret || []).indexOf('spy') >= 0)) return;
    var k = kindsNow(), cur = SG.SPY_KINDS.filter(function (x) { return k[x[0]]; }).map(function (x) { return x[0]; });
    var m = P.mine(), was = known || m.spyKnown;
    known = cur;
    if (!was) { m.spyKnown = cur; P.save(); return; }
    var gain = cur.some(function (x) { return was.indexOf(x) < 0; });
    m.spyKnown = cur; P.save();
    if (gain) {
      P.sound('ok');
      P.dialog({ title: (g().spy.name || 'ПЕРЕХВАТ'), text: text || ('ОТКРЫТ НОВЫЙ КАНАЛ: ' + SG.spyKindsText(k) + '. Действует со следующего подключения.') });
    }
    if (P.tab === 'spy' && !sess) paint();
  }
  P.spyKindsNow = function () { return { open: kindsNow(), use: useNow() }; };

  /* ---------- П28 (Т40-5 А): ловля сигнала — пока шкала на канале, идут обрывки: слова через одно, звук с провалами ---------- */
  var pre = null, tune = { id: null, since: 0, off: 0 };
  function onTune(c, sig) {
    var now = Date.now(), id = c && c.kind === 'real' && sig > 0.5 ? c.id : null;
    if (id && id === tune.id) { tune.off = 0; if (!pre && now - tune.since > 600) preStart(id); }
    else if (id) { tune.id = id; tune.since = now; tune.off = 0; if (pre && pre.target !== id) preStop(); }
    else if (tune.id || pre) { if (!tune.off) tune.off = now; if (now - tune.off > 1200) { tune.id = null; tune.off = 0; preStop(); } }
  }
  function preStart(id) {
    var G = g();
    if (pre || sess || !G || !spyOn() || P.modState('spy') !== 'on' || coolLeft() > 0 || !Net.up || (P.spyDenied && P.spyDenied(id))) return;   // В2 (06, 429): закрытая пара — и обрывков нет
    var k = useNow(), src = SG.spySource(G, id, me()), now = Net.now();
    pre = { target: id, lines: [], text: !!k.text, snd: k.sound, vid: !!k.video, at: Date.now() };
    if (k.text || k.sound) {
      pre.sid = SG.uid('p'); pre.key = 'spy:' + src + ':' + me() + ':p';
      var v = { sid: pre.sid, at: now, until: now + 120000, shown: id, spy: me(), pre: true, txt: !!k.text };
      if (k.sound) { v.snd = k.text ? 'both' : 'sound'; au.start(); }
      Net.set(pre.key, v);
    }
    prePaint();
  }
  function preStop() {
    if (!pre) return;
    var p = pre;
    pre = null;
    if (p.snd) au.stop();
    if (p.key && Net.state && Net.state[p.key] && Net.state[p.key].sid === p.sid) Net.set(p.key, null);
    prePaint();
  }
  /* обрывок: часть слов пропала, остальное — через одно */
  function scrap(t) {
    var w = SG.voiceNorm(t).split(' ').filter(Boolean), out = [], gap = false;
    w.forEach(function (x, i) {
      var keep = (i % 2 === 0) ? Math.random() < 0.7 : Math.random() < 0.15;
      if (keep) { out.push(x); gap = false; } else if (!gap) { out.push('…'); gap = true; }
    });
    return out.join(' ');
  }
  function preFeed(b) {
    if (b.k === 'spa') { if (pre.snd && Math.random() < 0.45) au.push(b.d); return; }
    if (b.k !== 'spy' || !pre.text || b.part || !b.text || Math.random() < 0.3) return;
    pre.lines.push(scrap(b.text));
    if (pre.lines.length > 4) pre.lines.shift();
    prePaint();
  }
  P.spyPreStat = function () { return pre ? { target: pre.target, key: pre.key || '', lines: pre.lines.slice() } : null; };
  function prePaint() {
    var e = $('spy-pre');
    if (!e) return;
    if (!pre) { e.innerHTML = ''; return; }
    e.innerHTML = '<div class="spy-pre-h">ЭФИР · ОБРЫВКИ СИГНАЛА' + (pre.snd ? ' · 🔊' : '') + '</div>' +
      (pre.vid ? '<div class="spy-pre-vid"></div>' : '') +
      (pre.lines.length ? pre.lines.map(function (l) { return '<div class="spy-pre-l">' + esc(l) + '</div>'; }).join('') :
        '<div class="spy-pre-l dim">' + (pre.text || pre.snd ? '… ▒▒ …' : '▒ ВИДЕОСИГНАЛ ▒') + '</div>') +
      '<div class="spy-pre-f">Удержите сигнал — откроется передача целиком.</div>';
  }
  /* use — сочетание кода цели со своими видами (Т40-5 А); иначе — открытое у шпиона и отмеченное */
  function start(target, how, label, use) {
    var G = g();
    if (!G || !spyOn() || !target || target === me()) return;
    if (P.modState('spy') !== 'on') { P.setTab('spy'); return; }
    if (coolLeft() > 0) { openTab(); return; }
    if (!Net.up) { P.sound('err'); P.dialog({ title: 'НЕТ СВЯЗИ', warn: true, text: 'Перехват работает только через центр сети.' }); return; }
    var k = use || useNow();
    if (!anyKind(k)) { P.sound('err'); note = 'НЕТ ОТКРЫТЫХ КАНАЛОВ ПРИЁМА'; codeWin = false; openTab(); return; }
    stop('');
    preStop();
    codeWin = false;
    if (P.spyDenied && P.spyDenied(target)) { P.sound('err'); note = G.texts.spyDeny; openTab(); return; }   // П62 (429)
    var src = SG.spySource(G, target, me(), null, P.state.chapter);
    if (P.spyDenied && P.spyDenied(src)) src = target;
    if (P.tempUse && P.tempUse() && P.tempTune().targets.indexOf(src) < 0) src = target;   // В2 (06, 513): подмена — не на того, кто этому персонажу не выпадает
    var now = Net.now(), sid = SG.uid('s');
    var until = G.spy.maxMin ? now + G.spy.maxMin * 60000 : 0;
    var snd = k.sound ? (k.text ? 'both' : 'sound') : '';   // П26 (06, 153): звук через центр; П28: по видам шпиона
    sess = { at0: Date.now(), sid: sid, key: 'spy:' + src + ':' + me(), target: target, src: src, shown: how === 'random' ? '' : how === 'wave' ? label || '' : accName(target), at: now, until: until, lines: [], part: '', ack: false, mic: true, snd: snd, text: !!k.text };
    note = '';
    var sv = { sid: sid, at: now, until: until, shown: target, spy: me(), txt: !!k.text };
    if (snd) { sv.snd = snd; au.start(); }
    // П26 (06, 156): камера жертвы; П28 (Т40-6 А, Т40-7 А): видео — у кого открыто; камера — у персонажа: обе (⇄) / передняя / задняя
    if (k.video) {
      var ac = P.acc(), cam = ac.spyCam === 'both' ? G.spy.videoCam : ac.spyCam;
      sv.vid = true; sv.cam = cam; sess.vid = true; sess.cam = ''; sess.camAt = 0; sess.side = cam; sess.fps = []; sess.camSw = ac.spyCam === 'both';
    }
    sess.sv = sv;
    Net.set(sess.key, sv);
    P.sound('ok');
    openTab();
    paint();
  }
  /* why: '' — сам вышел; 'heat' — перегрев; 'cut' — жертва (или мастер) прервала; 'lost' — сбой долгого сеанса (П27) */
  function stop(why) {
    if (!sess) return;
    var s = sess;
    sess = null;   // П25: при выходе запись стирается (не копить память)
    if (P.spyLog) P.spyLog({ target: s.target, src: s.src, kind: [s.text ? 'текст' : '', s.snd ? 'звук' : '', s.vid ? 'видео' : ''].filter(Boolean).join(' + '), ms: Net.now() - s.at, why: why });   // П61 (878)
    au.stop();
    if (why !== 'cut' && Net.state && Net.state[s.key] && Net.state[s.key].sid === s.sid) Net.set(s.key, null);
    var G = g();
    if (why === 'heat') {
      note = 'ПЕРЕГРЕВ';
      coolFor(G.spy.coolMin, 'heat');
      P.sound('err');
      if (G.spy.heatActions.length) P.doActions(G.spy.heatActions);
    } else if (why === 'lost') {   // П27 (06, 157): сбой долгого сеанса — обрыв; П28 (06, 161 — Т39-2 Б): и блок failCoolMin минут
      note = 'СИГНАЛ ПОТЕРЯН — ПОМЕХИ';
      coolFor(G.spy.failCoolMin, 'lost');
      P.sound('err');
      if (navigator.vibrate) navigator.vibrate(300);
    } else if (why === 'cut') {
      note = 'СОЕДИНЕНИЕ ПРЕРВАНО';
      coolFor(G.spy.cutCoolMin, 'cut');
      P.sound('err');
      if (navigator.vibrate) navigator.vibrate([200, 80, 200]);
    }
    paint();
  }
  /* П27 (06, 150, 157): сбои при долгом шпионаже — текст, звук и камера. Дольше failA с — каждые failEvery с шанс failPA %,
     дольше failB с — failPB %; сбой: failNoise с помех (лента, звук, картинка), потом обрыв («СИГНАЛ ПОТЕРЯН»). */
  function failTick() {
    var G = g();
    if (!sess || !G || !G.spy.fail) return;
    var f = G.spy, now = Net.now(), age = (now - sess.at) / 1000;
    if (sess.fz) { if (now >= sess.fz) { if (Net.state && Net.state[sess.key] && Net.state[sess.key].sid === sess.sid) Net.set(sess.key, null); stop('lost'); } return; }
    if (age < f.failA) return;
    if (!sess.failAt) sess.failAt = sess.at + f.failA * 1000;
    if (now - sess.failAt < f.failEvery * 1000) return;
    sess.failAt = now;
    if (Math.random() * 100 < (age >= f.failB ? f.failPB : f.failPA)) {
      sess.fz = now + f.failNoise * 1000;
      P.sound('err');
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      paintLog();
      camPaint();
      if (!f.failNoise) failTick();
    }
  }
  P.spyFailStat = function () { return sess ? { age: (Net.now() - sess.at) / 1000, noise: !!sess.fz } : null; };
  function openTab() {
    var a = P.acc();
    if (a && a.secret && a.secret.indexOf('spy') >= 0 && P.tab !== 'spy') { P.openSecret('spy'); setTimeout(paint, 400); return; }
    if (P.tab !== 'spy') P.setTab('spy');
    paint();
  }

  /* Фразы пакета (голос у кодов) — подсвечиваются в услышанном. */
  function phrases() {
    var G = g();
    return G ? G.codes.map(function (c) { return SG.voiceNorm(c.voice); }).filter(Boolean).sort(function (a, b) { return b.length - a.length; }) : [];
  }
  function marked(text) {
    var t = SG.voiceNorm(text), out = esc(t);
    phrases().forEach(function (p) {
      var re = new RegExp('(^|\\s)(' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=\\s|$)', 'g');
      out = out.replace(re, '$1<mark class="spy-hit">$2</mark>');
    });
    return out;
  }

  function logHtml() {
    return sess.lines.length || sess.part ? sess.lines.map(function (l) {
      return '<div class="spy-line"><span class="spy-t">' + new Date(l.at).toTimeString().slice(0, 8) + '</span> ' + (l.nz ? esc(l.text) : marked(l.text)) + '</div>';
    }).join('') + (sess.part ? '<div class="spy-line spy-part">' + esc(/▒/.test(sess.part) ? sess.part : SG.voiceNorm(sess.part)) + '…</div>' : '') :
      '<p class="hint">Тишина. Речь источника появится здесь.</p>';
  }
  /* Только лента и состояние (ползунок и поле не пересоздаются). */
  function paintLog() {
    var l = $('spy-log'), st = document.querySelector('#tab-spy .spy-stat');
    if (sess && !l && !sess.text && st) { st.textContent = sess.ack ? (sess.mic ? '● СИГНАЛ ЕСТЬ' : '○ МИКРОФОН ИСТОЧНИКА НЕДОСТУПЕН') : '… ПОДКЛЮЧЕНИЕ'; return; }   // П26: только звук — ленты нет
    if (!sess || !l) { paint(); return; }
    l.innerHTML = logHtml();
    l.scrollTop = l.scrollHeight;
    if (st) st.textContent = sess.fz ? '⚠ ПОМЕХИ — СИГНАЛ ТЕРЯЕТСЯ' : sess.ack ? (sess.mic ? '● СИГНАЛ ЕСТЬ' : '○ МИКРОФОН ИСТОЧНИКА НЕДОСТУПЕН') : '… ПОДКЛЮЧЕНИЕ';
  }
  function paint() {
    var box = $('tab-spy');
    if (!box || !g()) return;
    var G = g(), name = G.spy.name || 'ПЕРЕХВАТ';
    var html = '<p class="tab-title">' + esc(name) + '</p>';
    var cl = coolLeft();
    if (sess) {
      var left = sess.until ? sess.until - Net.now() : 0;
      html += '<div class="spy-head"><b>КАНАЛ: ' + P.rvSpan(sess.shown || 'НЕИЗВЕСТНЫЙ ИСТОЧНИК', sess.at0) + '</b>' +
        (sess.until ? '<span class="spy-left' + (left < 30000 ? ' warn' : '') + '">' + mm(left) + '</span>' : '') + '</div>' +
        '<p class="spy-stat">' + (sess.fz ? '⚠ ПОМЕХИ — СИГНАЛ ТЕРЯЕТСЯ' : sess.ack ? (sess.mic ? '● СИГНАЛ ЕСТЬ' : '○ МИКРОФОН ИСТОЧНИКА НЕДОСТУПЕН') :
          Net.now() - sess.at > 6000 ? '○ СИГНАЛА НЕТ — источник вне сети' : '… ПОДКЛЮЧЕНИЕ') + '</p>' +
        (function () {
          var main = (sess.snd ? '<div class="spy-snd" id="spy-snd"><span>🔊 ЗВУК · задержка ' + G.spy.soundDelay + ' с</span><div class="spy-vu"><div id="spy-vu"></div></div></div>' : '') +
            (sess.vid ? '<div class="spy-cam" id="spy-cam"><img id="spy-img" alt=""><p class="spy-cam-st" id="spy-cam-st">' + camText() + '</p>' +
              (sess.camSw ? '<button class="spy-cam-sw" id="spy-cam-sw">' + camSwText() + '</button>' : '') + '</div>' : '') +
            (!sess.text ? (sess.snd ? '<p class="hint">Звук источника — в динамике или наушниках.</p>' : '') : '<div class="spy-log" id="spy-log">' + logHtml() + '</div>');
          if (!G.spy.slider) return main;
          // П27 (замечание автора): ползунок — узкая полоса на всю высоту сбоку, рядом — пойманный текст
          return '<div class="spy-cols' + (G.spy.sliderSide === 'left' ? ' left' : '') + '"><div class="spy-main">' + main + '</div><div id="spy-slider" class="spy-slider"></div></div>';
        })() +
        '<button class="btn dim" id="spy-stop">ОТКЛЮЧИТЬСЯ</button>';
    } else if (cl > 0) {
      var why = P.mine().spyCoolWhy, cut = why === 'cut', lost = why === 'lost';
      html += '<div class="spy-heat"><div class="big">' + (cut ? 'СОЕДИНЕНИЕ ПРЕРВАНО' : lost ? 'СИГНАЛ ПОТЕРЯН' : 'ПЕРЕГРЕВ') + '</div><p>' +
        (cut ? 'Источник обнаружил подключение. Программа заблокирована.' : lost ? 'Помехи оборвали связь. Программа восстанавливается.' : 'Программа перегрелась и недоступна.') +
        '</p><p class="spy-left">' + mm(cl) + '</p></div>';
    } else {
      if (note) html += '<p class="warn spy-note">' + esc(note) + '</p>';
      var tmp = P.tempUse && P.tempUse(), mode = tmp ? 'wave' : G.spy.mode;
      // П28 (Т40-4 В, Т40-8 А): что доступно и что применять — галочки шпиона
      var kn = kindsNow(), use = useNow();
      html += '<div class="spy-kinds"><span class="spy-av">ДОСТУПНО: ' + esc(SG.spyKindsText(kn)) + '</span>' +
        SG.SPY_KINDS.filter(function (x) { return kn[x[0]]; }).map(function (x) {
          return '<button class="spy-kind' + (use[x[0]] ? ' on' : '') + '" data-k="' + x[0] + '">' + (use[x[0]] ? '☑ ' : '☐ ') + x[1].toUpperCase() + '</button>';
        }).join('') + '</div>';
      var codeHtml = '<label class="field">КОД ПРОСЛУШКИ<input id="spy-code" type="text" autocomplete="off" autocapitalize="characters"></label>' +
        '<div class="cam-btns"><button class="btn dim" id="spy-scan">СКАН QR</button><button class="btn" id="spy-go">ПОДКЛЮЧИТЬ</button></div>';
      if (mode === 'code') {
        html += codeHtml + '<p class="hint">Код можно ввести и во вкладке «КОД», отсканировать или сказать.</p>';
      } else if (codeWin) {   // П28 (Т40-5 А): отдельное окно кода цели в любом режиме
        html += '<div class="spy-codewin"><div class="spy-cw-h"><b>КОД ЦЕЛИ</b><button class="hk-x" id="spy-codex" aria-label="Закрыть">✕</button></div>' + codeHtml + '</div>';
      } else if (mode === 'wave') {
        html += '<div id="spy-wave"></div><div class="spy-pre" id="spy-pre"></div>';
      } else if (mode === 'random') {
        html += '<button class="btn" id="spy-rand">ПОЙМАТЬ СЛУЧАЙНЫЙ СИГНАЛ</button>';
      } else {
        html += '<div class="spy-list">' + SG.spyTargets(G, me()).map(function (a) {
          return '<button class="btn dim spy-who" data-acc="' + esc(a.id) + '">' + esc(a.name || a.id) + '</button>';
        }).join('') + '</div>';
      }
      if (mode !== 'code' && !codeWin && !tmp) html += '<button class="btn dim spy-codebtn" id="spy-codebtn">⌨ ВВЕСТИ КОД ЦЕЛИ</button>';
      if (G.spy.maxMin) html += '<p class="hint">Сеанс — не дольше ' + dur(G.spy.maxMin) + (G.spy.coolMin ? ', потом перегрев на ' + dur(G.spy.coolMin) : '') + '.</p>';
    }
    box.innerHTML = html;
    if (spySl) { spySl.stop(); spySl = null; }
    if ($('spy-slider') && P.mgSlider) spySl = P.mgSlider($('spy-slider'), { speed: G.spy.sliderSpeed, band: G.spy.sliderBand, silent: G.spy.sliderSilent, onZero: sliderZero,
      holdMin: G.spy.sliderHoldMin, holdMax: G.spy.sliderHoldMax });   // П28 (06, 162): установленный ползунок стоит 5–15 с
    if (spyTuner) { spyTuner.stop(); spyTuner = null; }
    if (!$('spy-wave')) preStop();
    if ($('spy-wave') && P.waveTuner) spyTuner = P.waveTuner($('spy-wave'), Object.assign({ key: 'spy', targets: SG.spyTargets(G, me()).map(function (a) { return a.id; }) }, P.tempUse && P.tempUse() ? P.tempTune() : {}, { onTune: onTune,
      onCatch: function (id, label) { start(id, 'wave', label); }, onTrap: function () { if (P.hackTrap) P.hackTrap(); note = 'ЛОЖНАЯ ВОЛНА — СБОЙ'; paint(); } }));
    var log = $('spy-log');
    if (log) log.scrollTop = log.scrollHeight;
    if ($('spy-stop')) $('spy-stop').addEventListener('click', function () { P.sound('key'); stop(''); });
    if ($('spy-cam-sw')) $('spy-cam-sw').addEventListener('click', camSwitch);
    if ($('spy-rand')) $('spy-rand').addEventListener('click', function () {
      var t = SG.spyTargets(G, me());
      if (t.length) start(t[Math.floor(Math.random() * t.length)].id, 'random');
    });
    box.querySelectorAll('.spy-who').forEach(function (b) { b.addEventListener('click', function () { start(b.dataset.acc, 'list'); }); });
    box.querySelectorAll('.spy-kind').forEach(function (b) { b.addEventListener('click', function () {
      var m = P.mine(); m.spyUse = m.spyUse || {}; var k = b.dataset.k, cur = useNow()[k];
      m.spyUse[k] = !cur; P.save(); P.sound('key'); preStop(); paint();
    }); });
    if ($('spy-codebtn')) $('spy-codebtn').addEventListener('click', function () { P.sound('key'); codeWin = true; paint(); var i = $('spy-code'); if (i) i.focus(); });
    if ($('spy-codex')) $('spy-codex').addEventListener('click', function () { P.sound('key'); codeWin = false; paint(); });
    var inp = $('spy-code');
    if (inp) {
      var go = function () {
        var r = SG.resolveCode(G, P.flatState(), inp.value, '');
        if (r.kind === 'spy') { start(r.target.id, 'code', null, r.use); return; }
        P.sound('err');
        note = 'НЕТ ТАКОГО КАНАЛА';
        paint();
      };
      $('spy-go').addEventListener('click', go);
      if (P.attachKbd) P.attachKbd(inp, $('spy-go').parentNode, { start: 'ru', enter: go });
      $('spy-scan').addEventListener('click', function () {
        P.scanOverlay('КОД ПРОСЛУШКИ', 'Наведите камеру на QR-код', function (code) { P.closeTop(); setTimeout(function () { inp.value = code; go(); }, 60); });
      });
    }
  }

  /* Код прослушки, проверка линии, прервать — из вкладки «КОД», сканера, голоса (player.js → P.spyCode). */
  P.spyCode = function (r) {
    if (r.kind === 'spycheck') { check(); return; }
    if (r.kind === 'spybreak') { cutAll(true); return; }
    if (r.kind === 'spy') start(r.target.id, 'code', null, r.use);
  };

  Net.on('live', function (o) {
    var b = o.body || {};
    if (b.k === 'spy-exposed' && mySessions().some(function (s) { return s.sid === b.sid; })) {   // жертва: шпион сорвался
      P.sound('err');
      P.dialog({ title: 'ПОПЫТКА ПРОСЛУШКИ', warn: true, cls: 'nobits', text: 'Обнаружено постороннее подключение к микрофону. Соединение разорвано.' });
      return;
    }
    if (b.k === 'spa' && sess && sess.snd && b.sid === sess.sid) { sess.ack = true; au.push(b.d); return; }
    if (pre && b.sid === pre.sid) { preFeed(b); return; }   // П28: ловля — обрывки
    if (b.k === 'spv' && sess && sess.vid && b.sid === sess.sid) { camFrame(b, o); return; }
    if (b.k === 'spv-ack') { var q = vc.out[b.sid]; if (q && b.n > q.ack) q.ack = b.n; return; }   // П27: жертва — кадр дошёл
    if (b.k !== 'spy' || !sess || b.sid !== sess.sid) return;
    if (b.ready) { sess.ack = true; sess.mic = b.mic !== false; }
    else if (!sess.text) return;
    else if (b.part) sess.part = noisy(b.text || '') || b.text || '';
    else if (b.text) { sess.ack = true; sess.part = ''; var nz = noisy(b.text); sess.lines.push({ text: nz || b.text, nz: !!nz, at: o.at || Net.now() }); if (sess.lines.length > 200) sess.lines.shift(); }
    if (P.tab === 'spy') paintLog();
  });
  Net.on('state', function (key, value, by) {
    // жертва или мастер прервали. П33: своё эхо (by — этот телефон: «снято» от прошлого сеанса или его старый sid,
    // пришедшие от центра после нового кода) — не обрыв; раньше ОТКЛЮЧИТЬСЯ и сразу новый код давали «ПРЕРВАНО».
    if (sess && key === sess.key && (!value || value.sid !== sess.sid) && !(by && Net.hello && by === Net.hello.dev)) stop('cut');
    if (String(key).indexOf('spy:') === 0) victim();
    if (String(key).indexOf('spyk:' + me() + ':') === 0) kindsWatch(value && value.text);
  });
  Net.on('welcome', function () {
    // П25: после перезапуска своих старых сеансов нет — убрать их из центра
    var st = Net.state || {};
    Object.keys(st).forEach(function (k) {
      var x = k.split(':');
      if (x[0] === 'spy' && x[2] === me() && (!sess || k !== sess.key)) Net.set(k, null);
    });
    if (sess && !(st[sess.key] && st[sess.key].sid === sess.sid)) stop('cut');
    victim();
  });
  P.on('tab', function (t) {
    if (t !== 'spy') { preStop(); codeWin = false; }
    if (t === 'spy') paint();
    else if (sess) stop('');   // ушёл из программы — сеанс закрыт, запись стёрта
  });
  P.on('hidden', function () { /* в фоне сеанс идёт до конца времени */ });
  P.on('login', function () { stop(''); preStop(); note = ''; codeWin = false; known = null; setTimeout(kindsWatch, 500); });
  P.on('chapter', function () { setTimeout(kindsWatch, 300); });
  P.on('modules', function () { if (!known && g() && P.acc() && P.acc().modules.indexOf('spy') < 0 && P.mine().mods.spy === 'on') kindsWatch(); });   // В2: функцию выдали по ходу игры — запомнить открытые виды
  setInterval(function () {
    if (sess && sess.until && Net.now() >= sess.until) stop('heat');
    failTick();
    var cl = coolLeft();
    if (P.tab === 'spy') {
      if (sess) {
        var e = document.querySelector('#tab-spy .spy-left'); if (e) e.textContent = mm(sess.until - Net.now());
        if (!sess.ack && Net.now() - sess.at > 6000 && !/СИГНАЛА НЕТ/.test(($('tab-spy') || {}).textContent || '')) paint();
      } else if (cl > 0 || wasCool) paint();   // отсчёт блока; блок кончился — снова выбор
    }
    wasCool = cl > 0;
    capSync();
    vidSync();
    camWatch();
    victimTick();
  }, 1000);

  /* ---------- жертва ---------- */
  /* Сеансы, где слушают этот телефон: [{key, spy, sid, at, until}] */
  function mySessions() {
    var st = Net.state || {}, out = [], now = Net.now(), id = me();
    if (!id) return out;
    Object.keys(st).forEach(function (k) {
      var x = k.split(':'), v = st[k];
      if (x[0] !== 'spy' || x[1] !== id || !v || !v.sid) return;
      if (v.until && now > v.until + 5000) return;
      out.push({ key: k, spy: x[2], sid: v.sid, at: v.at || now, until: v.until || 0, snd: v.snd || '', vid: !!v.vid, cam: v.cam || '', pre: !!v.pre, txt: v.txt !== false });
    });
    return out;
  }
  var acked = {};
  function victim() {
    var list = mySessions();
    capSync();
    vidSync();
    // в APK слушает и отвечает служба; в браузере — страница (проба голоса набирает текст)
    if (!plugin) list.forEach(function (s) {
      if (acked[s.sid]) return;
      acked[s.sid] = 1;
      Net.send({ t: 'live', to: ['acc:' + s.spy], body: { k: 'spy', sid: s.sid, ready: true, mic: true } });
    });
    victimTick();
  }
  /* Браузер (проверки, предпросмотр): услышанное — шпионам (voice.js → P.spyRelay). */
  P.spyRelay = function (text, part) {
    if (plugin || !Net.up || !text) return;
    mySessions().forEach(function (s) { if (s.snd !== 'sound' && s.txt) Net.send({ t: 'live', to: ['acc:' + s.spy], body: { k: 'spy', sid: s.sid, text: SG.voiceNorm(text), part: !!part } }); });
  };

  /* ---------- П26 (06, 150, 153): шпионаж звуком ----------
     Жертва: в APK звук шлёт служба (SgVoiceCore.spyAudio); в браузере — микрофон страницы (getUserMedia), 8 кГц μ-закон
     кусками по 0,5 с живым потоком {k:'spa', sid, seq, d}. Шпион: куски ждут soundDelay с и играют подряд; вне коридора
     ползунка — в помехах. P.spyAudioFeed(отсчёты 8 кГц) — проверки. */
  var cap = { on: false, buf: new Float32Array(4000), n: 0, seq: 0, ctx: null, stream: null, node: null };
  function capPush(f) {
    for (var i = 0; i < f.length; i++) {
      cap.buf[cap.n++] = f[i];
      if (cap.n === cap.buf.length) {
        var d = SG.b64enc(SG.ulawEnc(cap.buf));
        cap.n = 0; cap.seq++;
        if (Net.up) mySessions().forEach(function (s) { if (s.snd) Net.send({ t: 'live', to: ['acc:' + s.spy], body: { k: 'spa', sid: s.sid, seq: cap.seq, rate: 8000, d: d } }); });
        P.spaSent = (P.spaSent || 0) + 1;
      }
    }
  }
  P.spyAudioFeed = capPush;
  function capSync() {
    var need = !plugin && mySessions().some(function (s) { return s.snd; });
    if (need === cap.on) return;
    if (need && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || window.SG_NO_MIC)) return;   // нет микрофона страницы (или проверки) — попробуем позже
    cap.on = need;
    if (!need) {
      if (cap.node) cap.node.disconnect();
      if (cap.stream) cap.stream.getTracks().forEach(function (t) { t.stop(); });
      if (cap.ctx) cap.ctx.close().catch(function () {});
      cap.ctx = cap.stream = cap.node = null; cap.n = 0;
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } }).then(function (st) {
      if (!cap.on) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      var C = window.AudioContext || window.webkitAudioContext;
      cap.stream = st; cap.ctx = new C();
      var src = cap.ctx.createMediaStreamSource(st), node = cap.ctx.createScriptProcessor(4096, 1, 1), r = cap.ctx.sampleRate / 8000, acc = 0, k = 0, out = [];
      node.onaudioprocess = function (e) {
        var x = e.inputBuffer.getChannelData(0);
        out.length = 0;
        for (var i = 0; i < x.length; i++) { acc += x[i]; if (++k >= r) { out.push(acc / k); acc = 0; k = 0; } }   // среднее — фильтр перед прореживанием
        capPush(out);
      };
      src.connect(node); node.connect(cap.ctx.destination);
      cap.node = node;
    }).catch(function () { /* нет микрофона — шпион услышит тишину */ });
  }
  var au = {
    ctx: null, q: [], next: 0, got: 0, played: 0, level: 0, on: false,
    start: function () {
      this.on = true; this.q = []; this.next = 0;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!this.ctx) this.ctx = new C();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
    },
    stop: function () { this.on = false; this.q = []; this.level = 0; },
    push: function (d) { if (!this.on) return; this.got++; this.q.push({ at: Date.now(), d: d }); },
    pump: function () {
      if (!this.on || !sess) return;
      var delay = g().spy.soundDelay * 1000, now = Date.now(), lvl = this.level * 0.7;
      while (this.q.length && now - this.q[0].at >= delay) {
        var f = SG.ulawDec(SG.b64dec(this.q.shift().d)), bad = isBad(), rms = 0;
        for (var i = 0; i < f.length; i++) {
          rms += f[i] * f[i];
          f[i] = bad ? f[i] * 0.3 + (Math.random() * 2 - 1) * 0.45 : f[i] + (Math.random() * 2 - 1) * 0.015;   // вне коридора — помехи; всегда — лёгкий эфир
        }
        lvl = Math.max(lvl, Math.min(1, Math.sqrt(rms / f.length) * 4));
        this.played++;
        if (!this.ctx) continue;
        try {
          var b = this.ctx.createBuffer(1, f.length, 8000);
          b.getChannelData(0).set(f);
          var s = this.ctx.createBufferSource(); s.buffer = b; s.connect(P.audioDest ? P.audioDest(this.ctx, 't') : this.ctx.destination);   // П40: наушник и громкость
          var t = Math.max(this.next, this.ctx.currentTime + 0.05);
          s.start(t); this.next = t + b.duration;
        } catch (e) { /* нет звука на этом устройстве */ }
      }
      this.level = lvl;
      var vu = $('spy-vu'); if (vu) vu.style.width = Math.round(lvl * 100) + '%';
    }
  };
  setInterval(function () { au.pump(); }, 100);
  /* ---------- П26 (06, 156): видео-шпионаж; П27 (06, 159): лучше качество, камеру выбирает шпион ----------
     Жертва: приложение на экране — видео со страницы (getUserMedia, JPEG 480×360, до 24 кадров/с — «по возможности»:
     в пути не больше 2 кадров без подтверждения шпиона {k:'spv-ack', sid, n}, иначе кадр пропускается; 1,5 с без
     подтверждения — шлём снова); не пошло — в APK снимки делает служба (plugin.camShots), в браузере — «none».
     Свёрнуто или экран погашен — в APK служба (SgCam, фото раз в 1 с), в браузере — «none». Кадры — живым потоком
     {k:'spv', sid, src: video / photo / none, d, n}. Какая камера — поле cam сеанса (front / back), его меняет шпион.
     Шпион: картинка и строка — «● ВИДЕО · N К/С», «◐ ФОТО РАЗ В 1 С», «○ КАМЕРА ЦЕЛИ НЕДОСТУПНА»; кнопка «⇄». */
  var VW = 480, VH = 360, FPS = 24;
  var vc = { on: false, stream: null, video: null, cv: null, timer: 0, asked: false, noneAt: 0, failAt: 0, starting: false, side: '', out: {} };
  function vidSessions() { return mySessions().filter(function (s) { return s.vid; }); }
  P.spyVidOn = function () { return vidSessions().length > 0; };   // П74: камера занята перехватом
  function vidSide() { var l = vidSessions(), G = g(); return (l[0] && l[0].cam) || (G && G.spy.videoCam) || 'front'; }
  function vidSend(src, d, list) {
    if (!Net.up) return;
    (list || vidSessions()).forEach(function (s) {
      var b = { k: 'spv', sid: s.sid, src: src };
      if (d) b.d = d;
      if (src === 'video') { var q = vc.out[s.sid] || (vc.out[s.sid] = { n: 0, ack: 0, at: 0 }); q.n++; q.at = Date.now(); b.n = q.n; }
      Net.send({ t: 'live', to: ['acc:' + s.spy], body: b });
    });
    P.spvSent = (P.spvSent || 0) + 1;
  }
  /* Кому можно слать следующий кадр: в пути меньше 2 или подтверждения нет 1,5 с. */
  function vidReady() {
    var t = Date.now();
    return vidSessions().filter(function (s) { var q = vc.out[s.sid]; return !q || q.n - q.ack < 2 || t - q.at > 1500; });
  }
  function vidStop() {
    clearInterval(vc.timer); vc.timer = 0;
    if (vc.stream) vc.stream.getTracks().forEach(function (t) { t.stop(); });
    vc.stream = null; vc.on = false;
    if (vc.video) { vc.video.srcObject = null; }
  }
  function camShots(on) { if (vc.asked === on || !plugin || !plugin.camShots) return; vc.asked = on; plugin.camShots({ on: on }).catch(function () {}); }
  function vidSync() {
    var list = vidSessions(), vis = !document.hidden;
    if (!list.length) { if (vc.on) vidStop(); camShots(false); vc.out = {}; return; }
    if (!vis) {   // свёрнуто: в APK снимает служба; в браузере камеры нет
      if (vc.on) vidStop();
      camShots(false);
      if (!plugin && Date.now() - vc.noneAt >= 3000) { vc.noneAt = Date.now(); vidSend('none'); }
      return;
    }
    if (vc.on && vc.side !== vidSide()) vidStop();   // П27: шпион переключил камеру
    if (vc.on || vc.starting) return;
    if (Date.now() - vc.failAt < 10000) { if (!plugin && Date.now() - vc.noneAt >= 3000) { vc.noneAt = Date.now(); vidSend('none'); } return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || window.SG_NO_CAM) { vidFail(); return; }
    vc.starting = true;
    var side = vidSide();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: side === 'back' ? 'environment' : 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: FPS } }, audio: false }).then(function (st) {
      vc.starting = false;
      if (!vidSessions().length || document.hidden) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      camShots(false);
      vc.stream = st; vc.on = true; vc.side = side;
      if (!vc.video) { vc.video = document.createElement('video'); vc.video.muted = true; vc.video.setAttribute('playsinline', ''); vc.cv = document.createElement('canvas'); vc.cv.width = VW; vc.cv.height = VH; }
      vc.video.srcObject = st;
      var pr = vc.video.play(); if (pr && pr.catch) pr.catch(function () {});
      vc.timer = setInterval(function () {
        if (!vc.video.videoWidth || !Net.up) return;
        var to = vidReady();
        if (!to.length) return;   // шпион ещё не получил прежние кадры — этот пропускаем
        var c = vc.cv.getContext('2d'), w = vc.video.videoWidth, h = vc.video.videoHeight, k = Math.min(VW / w, VH / h);
        c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH);
        c.drawImage(vc.video, (VW - w * k) / 2, (VH - h * k) / 2, w * k, h * k);
        vidSend('video', vc.cv.toDataURL('image/jpeg', 0.55).split(',')[1], to);
      }, Math.round(1000 / FPS));
    }).catch(function () { vc.starting = false; vidFail(); });
  }
  function vidFail() {   // видео не пошло: в APK — снимки службой, в браузере — «камера недоступна»
    vc.failAt = Date.now();
    if (plugin && plugin.camShots) camShots(true);
    else { vc.noneAt = Date.now(); vidSend('none'); }
  }
  document.addEventListener('visibilitychange', function () {
    vidSync();
    if (document.hidden && plugin && vidSessions().length) vidSend('none');   // В2 (06, 894 (3)): экран заблокирован — у шпиона сразу помехи, остаётся звук
  });
  /* шпион */
  function camText() {
    var s = sess;
    if (!s || !s.vid) return '';
    return s.cam === 'video' ? '● ВИДЕО · ' + fps() + ' К/С' : s.cam === 'photo' ? '◐ ФОТО РАЗ В 1 С' : s.cam === 'none' ? '○ КАМЕРА ЦЕЛИ НЕДОСТУПНА' : s.cam === 'lost' ? '○ НЕТ КАДРОВ' : '… КАМЕРА';
  }
  function fps() { var t = Date.now(); sess.fps = (sess.fps || []).filter(function (x) { return t - x < 2000; }); return Math.round(sess.fps.length / 2); }
  function camFrame(b, o) {
    var s = sess;
    if (b.n && o && o.from && o.from.acc) { Net.send({ t: 'live', to: ['acc:' + o.from.acc], body: { k: 'spv-ack', sid: b.sid, n: b.n } }); (s.fps = s.fps || []).push(Date.now()); }
    s.cam = b.src === 'video' || b.src === 'photo' ? b.src : 'none';
    if (b.d) { s.camAt = Date.now(); s.frames = (s.frames || 0) + 1; var im = $('spy-img'); if (im) im.src = 'data:image/jpeg;base64,' + b.d; }
    camPaint();
  }
  function camPaint() {
    var st = $('spy-cam-st'), box = $('spy-cam');
    if (st) st.textContent = camText();
    if (box) { box.classList.toggle('none', sess.cam === 'none' || sess.cam === 'lost'); box.classList.toggle('nz', bad()); }
  }
  function camWatch() {   // кадры перестали приходить
    if (!sess || !sess.vid) return;
    if ((sess.cam === 'video' || sess.cam === 'photo') && Date.now() - sess.camAt > 4000) sess.cam = 'lost';
    camPaint();
  }
  P.spyCamStat = function () { return sess && sess.vid ? { cam: sess.cam, frames: sess.frames || 0, text: camText(), fps: fps(), side: sess.side } : null; };
  P.spyVidStat = function () { return { on: vc.on, side: vc.side, out: vc.out }; };
  /* П27 (06, 159): шпион переключает камеру жертвы — поле cam сеанса в центре. */
  function camSwitch() {
    if (!sess || !sess.vid) return;
    sess.side = sess.side === 'back' ? 'front' : 'back';
    sess.sv = Object.assign({}, sess.sv, { cam: sess.side });
    Net.set(sess.key, sess.sv);
    sess.cam = ''; sess.fps = [];
    P.sound('key');
    var bt = $('spy-cam-sw'); if (bt) bt.textContent = camSwText();
    camPaint();
  }
  function camSwText() { return sess.side === 'back' ? '⇄ ФРОНТАЛЬНАЯ' : '⇄ ОСНОВНАЯ'; }
  P.spyCamSwitch = camSwitch;
  P.spySndStat = function () { return { got: au.got, played: au.played, level: au.level, queued: au.q.length, sent: P.spaSent || 0 }; };
  P.spySessions = mySessions;
  P.spyBusy = function () { return !!sess; };   // П40 (Т59-7 б): идёт свой сеанс — вкладка ПЕРЕХВАТ остаётся

  /* Буквы → 0 и 1 (06, 141, 146): общий исполнитель для шпионажа, взлома и сбоя «0/1».
     P.bitsSet(источник, доля везде, доля только в чатах[, мигание]) — берётся наибольшая; раз в секунду (и сразу) — по тексту экрана.
     Без мигания буква меняется насовсем (пока есть источник). П27 (замечание автора к взлому): мигание {min, max} — буква
     побыла 0/1 случайные min–max с и вернулась, меняется другая; доля одновременно изменённых — та же, растёт вместе с ней. */
  var orig = new Map(), shown = new Map(), srcs = {}, bst = { now: 0, back: 0 };
  function hash(a, b) { var h = 2166136261; var s = a + ':' + b; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  var nodeId = new WeakMap(), nextId = 1;
  function levels() {
    var all = 0, chat = 0, fa = 0, fc = 0, fl = null;
    Object.keys(srcs).forEach(function (k) {
      var x = srcs[k];
      if (x[2]) { fa = Math.max(fa, x[0] || 0); fc = Math.max(fc, x[1] || 0); fl = x[2]; }
      else { all = Math.max(all, x[0] || 0); chat = Math.max(chat, x[1] || 0); }
    });
    return [all, Math.max(all, chat), fa, Math.max(fa, fc), fl];
  }
  function bits() {
    var lv = levels(), root = document.body, t = Date.now() / 1000;
    if (!root || (!lv[1] && !lv[3] && !shown.size)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, now = 0;
    while ((n = w.nextNode())) {
      var pe = n.parentElement;
      if (!pe || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(pe.tagName) || pe.closest('.nobits, #console, .kbd')) continue;
      var cur = n.nodeValue;
      if (!cur || (!shown.has(n) && !/[A-Za-zА-Яа-яЁё]/.test(cur))) continue;
      var prev = shown.get(n);
      if (prev !== cur) { orig.set(n, cur); prev = null; }   // приложение перерисовало — новый текст
      var src = orig.get(n);
      if (!nodeId.has(n)) nodeId.set(n, nextId++);
      var id = nodeId.get(n);
      var inChat = pe.closest('#tab-chat, #chatview'), l = inChat ? lv[1] : lv[0], f = inChat ? lv[3] : lv[2], fl = lv[4];
      var out = l <= 0 && f <= 0 ? src : src.replace(/[A-Za-zА-Яа-яЁё]/g, function (ch, i) {
        if (hash(id, i) < l) return hash(i, id) < 0.5 ? '0' : '1';
        if (f > 0 && fl) {
          var d = fl.min + hash(i * 7 + 3, id) * (fl.max - fl.min), slot = Math.floor((t + hash(id, i + 999) * d) / d);
          if (hash(id * 31 + i, slot) < f) return hash(slot, i + id) < 0.5 ? '0' : '1';
        }
        return ch;
      });
      if (prev) for (var j = 0; j < out.length; j++) if (prev[j] !== src[j] && out[j] === src[j]) bst.back++;   // буква вернулась
      for (var q = 0; q < out.length; q++) if (out[q] !== src[q]) now++;
      if (out !== cur) n.nodeValue = out;
      if (l <= 0 && f <= 0) { orig.delete(n); shown.delete(n); } else shown.set(n, out);
    }
    bst.now = now;
  }
  P.bitsStat = function () { return { now: bst.now, back: bst.back }; };
  P.bitsSet = function (src, all, chat, flick) {
    var was = JSON.stringify(srcs[src] || [0, 0]);
    if (!all && !chat) delete srcs[src]; else srcs[src] = [all || 0, chat || 0, flick || null];
    if (JSON.stringify(srcs[src] || [0, 0]) !== was) bits();
  };
  setInterval(bits, 1000);
  // П28 (06, 161 — Т39-3 А): у «ПЕРЕХВАТА» 0/1 мигают, как при взломе (сбой «0/1» — насовсем, feat.js)
  function bitsSpy(lv) { var G = g(); P.bitsSet('spy', lv, 0, G && lv ? { min: G.spy.bitsOnMin, max: G.spy.bitsOnMax } : null); }
  /* П26 (06, 155): вид глитча у жертвы — список эффектов (game.spy.fx), у каждого сила и рост; общий потолок — glitchMax. */
  var wasOn = false, fxNow = {}, spyTypo = 0, typoWrapped = false, vibeAt = 0, fxGl = {}, glTry = 0;
  var ripple = document.createElement('div');
  ripple.id = 'spy-ripple';
  document.body.appendChild(ripple);
  function fxOff() {
    wasOn = false; fxNow = {}; spyTypo = 0;
    bitsSpy(0);
    ripple.className = ''; document.getElementById('app').classList.remove('spy-rip');
    Object.keys(fxGl).forEach(function (id) { if (P.fixGlitch) P.fixGlitch(id); });   // сбои, начатые прослушкой, кончаются вместе с ней
    fxGl = {};
  }
  P.spyFxNow = function () { return fxNow; };
  function victimTick() {
    var G = g();
    if (!typoWrapped && P.typoLevel) { typoWrapped = true; var t0 = P.typoLevel; P.typoLevel = function () { return Math.max(t0() || 0, spyTypo); }; }
    if (!G || !me()) return;
    var list = mySessions().filter(function (s) { return !s.pre; }), fx = G.spy.fx || [];   // П28: ловля сигнала жертве не заметна
    if (!fx.length || !list.length) { if (wasOn) fxOff(); return; }
    var since = Math.min.apply(null, list.map(function (s) { return s.at; }));
    var sec = (Net.now() - since) / 1000 - G.spy.glitchFrom;
    if (sec < 0) { if (wasOn) fxOff(); return; }
    wasOn = true;
    var cap = G.spy.glitchMax / 100, now = Date.now(), lv = {}, doGl = now - glTry >= 10000;
    if (doGl) glTry = now;
    fx.forEach(function (f) {
      var l = Math.min(1, (f.power + sec / 60 * f.grow) / 100);
      if (f.kind === 'glitch') {
        if (!f.glitch || !SG.byId(P.game.glitches, f.glitch)) return;
        lv['glitch:' + f.glitch] = l;
        var on = P.activeGlitches && P.activeGlitches().some(function (a) { return a.g.id === f.glitch; });
        if (!on && doGl && Math.random() < l) { fxGl[f.glitch] = 1; P.startGlitch(f.glitch); }
        return;
      }
      lv[f.kind] = Math.max(lv[f.kind] || 0, f.kind === 'bits' || f.kind === 'typo' ? Math.min(cap, l) : l);
    });
    fxNow = lv;
    bitsSpy(lv.bits || 0);
    spyTypo = lv.typo ? Math.min(0.5, lv.typo) : 0;
    // рябь: сила — размах и насыщенность полос
    var app = document.getElementById('app');
    app.classList.toggle('spy-rip', !!lv.ripple);
    ripple.className = lv.ripple ? 'on' : '';
    if (lv.ripple) { app.style.setProperty('--rp', lv.ripple.toFixed(2)); ripple.style.setProperty('--rp', lv.ripple.toFixed(2)); }
    // вибрация: чем сильнее, тем чаще и дольше (раз в 20 с → раз в 2 с)
    if (lv.vibe && now - vibeAt >= (20 - 18 * lv.vibe) * 1000) {
      vibeAt = now;
      if (navigator.vibrate) navigator.vibrate(Math.round(60 + 340 * lv.vibe));
      P.spyVibes = (P.spyVibes || 0) + 1;
    }
  }

  /* «Проверка линии» (06, 146 — Т36-6 Б): показывает, что идёт прослушка; прервать — кодом или встряхнуть N раз. */
  var shakes = [], checking = false;
  function check() {
    var G = g();
    if (!G) return;
    var list = mySessions(), sp = G.spy;
    checking = list.length > 0;
    if (!checking) P.hook('linecheck');   // П59 (358): ложные признаки взлома — проходят
    shakes = [];
    if (!list.length) { P.sound('ok'); P.dialog({ title: 'ПРОВЕРКА ЛИНИИ', cls: 'nobits', text: 'Линия чиста. Подключений к микрофону не обнаружено.', buttons: [{ label: 'OK', fn: function () { checking = false; } }] }); return; }
    P.sound('err');
    var form = document.createElement('div');
    form.className = 'nobits';
    form.innerHTML = '<p class="warn"><b>ОБНАРУЖЕНО ПОДКЛЮЧЕНИЕ К МИКРОФОНУ</b>' + (list.length > 1 ? ' (' + list.length + ')' : '') + '.</p>' +
      '<p>Идёт передача звука с этого телефона.</p>' +
      (sp.breakShakes ? '<p>Прервать: встряхните телефон ' + sp.breakShakes + ' раза подряд (промежуток — не больше ' + sp.breakGap + ' с). <span id="spy-shk"></span></p>' : '') +
      (sp.breakCode ? '<label class="field">Код прерывания<input id="spy-brk" type="text" autocomplete="off"></label>' : '');
    var btns = [];
    if (sp.breakCode) btns.push({ label: 'Прервать', keep: true, fn: function () {
      var v = form.querySelector('#spy-brk').value;
      if (SG.norm(v) === SG.norm(sp.breakCode)) cutAll(false);
      else { P.sound('err'); form.querySelector('#spy-brk').value = ''; }
    } });
    btns.push({ label: 'Закрыть', cls: 'dim', fn: function () { checking = false; } });
    P.dialog({ title: 'ПРОВЕРКА ЛИНИИ', warn: true, cls: 'nobits', html: form, buttons: btns });
    var inp = form.querySelector('#spy-brk');
    if (inp && P.attachKbd) P.attachKbd(inp, inp, { start: 'ru' });
  }
  P.spyCheck = check;
  P.on('shake', function () {
    var G = g();
    if (!checking || !G || !G.spy.breakShakes) return;
    var t = Date.now();
    if (shakes.length && t - shakes[shakes.length - 1] > G.spy.breakGap * 1000) shakes = [];
    shakes.push(t);
    var e = $('spy-shk');
    if (e) e.textContent = '● '.repeat(shakes.length);
    if (navigator.vibrate) navigator.vibrate(80);
    if (shakes.length >= G.spy.breakShakes) cutAll(false);
  });
  function cutAll(fromCode) {
    var list = mySessions();
    checking = false;
    shakes = [];
    if (!list.length) { if (fromCode) P.dialog({ title: 'ПРОВЕРКА ЛИНИИ', text: 'Линия чиста. Прерывать нечего.' }); return; }
    list.forEach(function (s) { Net.set(s.key, null); });
    if (Net.state) list.forEach(function (s) { delete Net.state[s.key]; });
    fxOff();   // П26: все эффекты глитча (0/1, клавиатура, вибрация, рябь, сбои от прослушки)
    P.sound('ok');
    if (P.stack && P.stack.length) P.closeTop();
    setTimeout(function () { P.dialog({ title: 'ПРОСЛУШКА ПРЕРВАНА', cls: 'nobits', text: 'Подключение к микрофону разорвано.' }); }, 60);
  }
  P.settingsMore = function () {
    var G = g();
    if (!G || !G.spy.checkSettings || !(SG.spyInGame(G) || (G.glitches || []).some(function (x) { return x.fix === 'line'; }))) return [];
    return [{ label: 'Проверка линии', fn: check }];
  };

  /* ---------- пульт мастера: кто кого слушает ---------- */
  P.spyCard = function (card, h, btn, need) {
    var G = g();
    if (!G || (!SG.spyInGame(G) && !SG.hackInGame(G))) return null;
    var st = Net.state || {}, now = Net.now();
    var rows = Object.keys(st).filter(function (k) { return (k.indexOf('spy:') === 0 || k.indexOf('hack:') === 0) && st[k]; }).map(function (k) {
      var x = k.split(':'), v = st[k];
      var fake = v.shown && v.shown !== x[1] ? ' (думает, что слушает ' + accName(v.shown) + ')' : '';
      return h('div', { class: 'row2 spy-row' }, h('span', { text: (x[0] === 'hack' ? 'ВЗЛОМ: ' : v.pre ? 'ЛОВИТ: ' : '') + accName(x[2]) + ' → ' + accName(x[1]) + fake + ' · ' + mm(now - (v.at || now)) + (v.until ? ' из ' + mm(v.until - v.at) : '') }),
        btn('Прервать', function () { if (need()) Net.set(k, null); }, 'dim'));
    });
    // П28 (Т40-10 А): виды перехвата у каждого шпиона — видеть, открыть, закрыть
    var own = SG.moduleOwners(G, 'spy').who;
    var kr = G.accounts.filter(function (a) { return own[a.id] || (a.secret || []).indexOf('spy') >= 0; }).map(function (a) {
      var kn = SG.spyKindsOf(G, a, P.state.chapter, st);
      return h('div', { class: 'row2 spy-kr' }, h('span', { text: (a.name || a.id) + ': ' + SG.spyKindsText(kn).toLowerCase() }),
        SG.SPY_KINDS.map(function (x) {
          return btn((kn[x[0]] ? '− ' : '+ ') + x[1], function () { if (need()) Net.set('spyk:' + a.id + ':' + x[0], { on: !kn[x[0]], text: '', at: Net.now() }); }, 'dim');
        }));
    });
    return card('ПРОСЛУШКА И ВЗЛОМ', (rows.length ? rows : [h('p', { class: 'hint', text: 'Сейчас никто никого не слушает.' })]).concat(kr.length ? [h('p', { class: 'hint', text: 'Виды перехвата (действуют со следующего подключения):' })].concat(kr) : []));
  };
})();
