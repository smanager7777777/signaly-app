/* СИГНАЛЫ — П32, блок К2 плана: сюжетные файлы (06, 171, 172, 178, 185, 198, 364, 534, 552).
   Сюжетный файл — блок с story: текст + кнопка записи того же текста (audio); при первом открытии — вспышка (flash, видео 10–30 с),
   потом текст; в конце — «Прочтено», закрытая таймером (readSec): таймер идёт, только пока этот текст на экране (окно сверху,
   страница не скрыта, экран не заблокирован); время копится между открытиями. «Прочтено» — личная переменная storyRead +1 и через
   readDelay с — действия readActions (события, прямо продолжающие файл). Первое открытие — storyOpened +1.
   Пока файл не прочитан и открыт — «тихо»: уведомления ждут закрытия файла (вибрация; значка «✉ N» нет — Т47-21, П37), зависимости (dep) молчат,
   звуки — вибрацией; пока открыт любой сюжетный файл — реклама и бегущая строка скрыты.
   П33 (06, 592): тишина — не дольше game.story.quietMin мин (по умолчанию 10) на файл (копится между открытиями); экран
   заблокирован или приложение свёрнуто — не тихо (отложенное — сразу). П33 (06, 631): пока играет запись файла, таймер «Прочтено»
   идёт и под другим окном; запись играет только при разблокированном экране — заблокирован: пауза.
   Напоминания: файл не открыт remind1 мин после прихода — окно; remind2 мин — голосовое (remind2Mp3).
   П34 (06, 644–646): readDelay по умолчанию 15 с; после второго напоминания окно повторяется каждые remindEvery мин (по умолчанию 15,
   0 — нет), пока файл не открыт: одно окно на все непрочитанные и не чаще, чем раз в remindEvery мин после любого окна-напоминания
   (открыто другое окно — повтор ждёт его закрытия, в очередь не копится);
   голос — один раз на файл; записей голоса несколько (remind2Mp3 + remind2More): remind2Pick 'seq' — по очереди, одна очередь на
   телефон (storyVoiceN), 'random' — случайно, не та же два раза подряд.
   П35 (Т50-2 в, Т50-3 в, Т50-5 б): у повторного окна свой текст (remindEveryText; пусто — remind1Text); в каждом окне-напоминании —
   кнопка к списку непрочитанных файлов (П37: ЗДН, «Новые файлы» — P.showUnread); записи голоса — свои у главы
   (SG.storyVoicesAt); очередь «по очереди» — одна на телефон через всю игру (Т50-4 а).
   П38 (Т51-5, Т49-6 б — П-114): у главы нет своих записей — второе напоминание без голоса (общие записи игры не играют);
   свои звуки событий: окно-напоминание — «remind» (второе с голосом — без звука события: голос и есть звук), «Прочтено» — «read».
   Просмотренные вспышки — в «Данных», папка game.story.videoFolder. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var $ = function (id) { return document.getElementById(id); };
  var cur = null;       // открытый в окне блок: {b, box, btn, flash}
  var held = [];        // уведомления, отложенные до конца первого чтения
  var last = 0;
  var dropped = 0;     // промолчавшие уведомления зависимостей (для проверок)

  function S() { return (P.game && P.game.story) || SG.DEFAULT_STORY; }
  function m() { return P.mine(); }
  function st(k) { var x = m(); if (!x[k] || typeof x[k] !== 'object' || Array.isArray(x[k])) x[k] = {}; return x[k]; }
  function pend() { var x = m(); if (!Array.isArray(x.storyPend)) x.storyPend = []; return x.storyPend; }
  function isRead(b) { return b.chapter === 0 || !!st('storyRead')[b.id]; }   // П51 (Т72-24 а): выданное до игры — прочитано
  function viewOn() { return $('view').classList.contains('on'); }
  function onTop() { var s = P.stack; return !!(s && s.length && s[s.length - 1].id === 'view'); }

  P.storyIsNew = function (b) { return b.story ? !isRead(b) : m().seen.indexOf(b.id) < 0; };
  /* П50 (595; Т82-10): непрочитанные сюжетные файлы — сколько (n), минут чтения осталось (min) */
  P.storyLeft = function () {
    var o = { n: 0, min: 0 };
    if (!P.game || !P.acc() || !P.dataList) return o;
    P.dataList().forEach(function (b) {
      if (!b.story || isRead(b)) return;
      o.n++;
      o.min += left(b) / 60;
    });
    return o;
  };
  /* П51 (06, 930; Т83-У7, У8): файлы, которые держат «конец дня», — все непрочитанные сюжетные (и ещё не пришедшие файлы главы);
     действия после «прочтено», которые ещё не сработали (могут открыть новое), — тоже ждём */
  P.dayFiles = function () { return P.game && P.acc() ? SG.dayFiles(P.game, P.flatState(), st('storyRead')) : []; };
  P.storyPending = function () { return P.game && P.acc() ? pend().length : 0; };
  P.storyOpenNow = function () { return cur && cur.b.story && viewOn() ? cur.b : null; };
  function quietLeft(b) { return sec(S().quietMin, 10) * 60 - (st('storyQ')[b.id] || 0); }   // П33 (06, 592)
  P.storyQuiet = function () { var b = P.storyOpenNow(); return !!(b && P.acc() && !isRead(b) && !document.hidden && quietLeft(b) > 0); };
  function playing() { return !!(cur && cur.au && !cur.au.paused && !cur.au.ended); }

  /* Уведомление во время первого чтения: зависимость — молчит, остальное — вибрация и показ после файла. true — отложено.
     Значок «✉ N» в шапке файла убран (Т47-21 — П-115; П37); число отложенных — P.storyHeld() (для проверок). */
  P.storyHold = function (dep, fn) {
    if (!P.storyQuiet()) return false;
    if (navigator.vibrate) navigator.vibrate(80);
    if (!dep) held.push(fn); else dropped++;
    return true;
  };
  P.storyHeld = function () { return held.length; };
  function flush() {
    var list = held.splice(0);
    list.forEach(function (fn) { P.later(fn); });
  }

  /* ---------- окно файла (из openBlock) ---------- */
  P.storyView = function (b, body, rich, first) {
    cur = null;
    if (!b.story || !P.acc()) { body.appendChild(rich); tickerSync(); return; }
    var url = P.mediaUrl;
    var box = document.createElement('div');
    box.className = 'story-main';
    var au = null;
    if (b.audio && url(b.audio)) {
      au = recButton(b, url(b.audio), body);
      box.appendChild(au);
    }
    box.appendChild(rich);
    cur = { b: b, box: box, btn: null, flash: false, au: au && au.audio };
    if (!isRead(b)) {
      var w = document.createElement('div');
      w.className = 'story-read';
      var btn = document.createElement('button');
      btn.className = 'btn story-read-btn';
      btn.addEventListener('click', function () { read(b); });
      w.appendChild(btn);
      box.appendChild(w);
      cur.btn = btn;
      paintBtn();
    }
    body.appendChild(box);
    if (first) {
      P.doActions([{ type: 'term', name: SG.STORY_VARS.opened, op: 'add', value: '1' }]);
      delete st('storyRem')[b.id];
    }
    if (b.flash && url(b.flash) && !st('flashSeen')[b.id]) flash(b, body, box);
    last = Date.now();
    tickerSync();
  };
  /* П40 (Т47-36, свой ответ — П-115): кнопка записи — на всю ширину; нажал — становится шкалой (тянуть — перемотка, нажать —
     пауза и прежний вид); есть видео файла — справа маленькая ▶ (повтор видео; запись при этом на паузе). */
  function recButton(b, src, body) {
    var w = document.createElement('div');
    w.className = 'story-audio srec';
    w.innerHTML = '<button class="btn srec-btn">▶ ПРОСЛУШАТЬ ЗАПИСЬ</button><div class="srec-bar" hidden><div class="srec-fill"></div>' +
      '<span class="srec-time">0:00 / --:--</span></div><button class="srec-vid" hidden title="видео">▶</button>';
    var a = new Audio(src);
    a.preload = 'metadata';
    if (window.SG_STAND && window.SG_STAND.mute) a.muted = true;
    var btn = w.querySelector('.srec-btn'), bar = w.querySelector('.srec-bar'), fill = w.querySelector('.srec-fill'), time = w.querySelector('.srec-time');
    var vid = w.querySelector('.srec-vid');
    function upd() {
      fill.style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%';
      time.textContent = P.fmtTime(a.currentTime) + ' / ' + P.fmtTime(a.duration);
    }
    function look(playingNow) { btn.hidden = playingNow; bar.hidden = !playingNow; }
    ['timeupdate', 'loadedmetadata'].forEach(function (e) { a.addEventListener(e, upd); });
    a.addEventListener('pause', function () { look(false); });
    a.addEventListener('ended', function () { a.currentTime = 0; look(false); upd(); });
    a.addEventListener('play', function () { look(true); upd(); });
    btn.addEventListener('click', function () {
      P.audioSolo(a);
      if (P.audioOut) P.audioOut(a, b.audioQuiet === true ? 'q' : 't');   // П41 (06, 828): запись файла — ползунок «Текст» (шёпот — «Тихий»)
      look(true);
      a.play().catch(function () { look(false); });
    });
    var drag = null;
    function seek(x) { var r = bar.getBoundingClientRect(); if (a.duration && r.width) { a.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * a.duration; upd(); } }
    bar.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, moved: false }; try { bar.setPointerCapture(e.pointerId); } catch (er) { /* нет */ } });
    bar.addEventListener('pointermove', function (e) { if (!drag) return; if (Math.abs(e.clientX - drag.x) > 8) drag.moved = true; if (drag.moved) seek(e.clientX); });
    bar.addEventListener('pointerup', function () { var d = drag; drag = null; if (d && !d.moved) { a.pause(); look(false); } });
    bar.addEventListener('pointercancel', function () { drag = null; });
    if (b.flash && P.mediaUrl(b.flash)) {
      vid.hidden = false;
      vid.addEventListener('click', function () { a.pause(); look(false); replay(b, body); });
    }
    P.audioTrack(a);
    w.audio = a;   // П33 (06, 631): сюжетный файл следит, играет ли запись
    return w;
  }
  /* Повтор видео файла (вспышка уже просмотрена): квадрат над текстом, по концу — убирается. */
  function replay(b, body) {
    var old = body.querySelector('.srec-video');
    if (old) old.remove();
    var v = document.createElement('video');
    v.className = 'srec-video';
    v.src = P.mediaUrl(b.flash);
    v.setAttribute('playsinline', '');
    if (P.squareVideo) P.squareVideo(v);
    if (window.SG_STAND && window.SG_STAND.mute) v.muted = true;
    v.addEventListener('ended', function () { v.remove(); });
    v.addEventListener('click', function () { v.pause(); v.remove(); });
    body.insertBefore(v, body.firstChild);
    P.audioTrack(v);
    if (P.audioOut) P.audioOut(v, 't');   // П43 (Т63-5 б): звук видео — ползунок «Текст» и наушник
    v.play().catch(function () { v.muted = true; v.play().catch(function () {}); });
  }
  function tickerSync() { setTimeout(function () { if (P.tickerRefresh) P.tickerRefresh(); }, 0); }   // после pushLayer('view')

  /* Вспышка (06, 198): при первом открытии — видео, потом текст; ролик — в каталог видео персонажа, больше сам не запускается. */
  function flash(b, body, box) {
    box.hidden = true;
    cur.flash = true;
    var w = document.createElement('div');
    w.className = 'story-flash';
    var v = document.createElement('video');
    v.src = P.mediaUrl(b.flash);
    v.setAttribute('playsinline', '');
    v.autoplay = true;
    if (P.squareVideo) P.squareVideo(v);   // П33 (06, 593): квадрат на всю ширину
    if (window.SG_STAND && window.SG_STAND.mute) v.muted = true;
    var go = document.createElement('button');
    go.className = 'btn dim story-flash-go';
    go.textContent = 'К ТЕКСТУ ›';
    go.hidden = true;
    var done = false;
    function end() {
      if (done) return;
      done = true;
      st('flashSeen')[b.id] = Date.now();
      var seen = m().seen;
      if (seen.indexOf('fv-' + b.id) < 0) seen.push('fv-' + b.id);   // в каталоге — без «НОВОЕ»: уже просмотрен
      P.save();
      v.pause();
      w.remove();
      box.hidden = false;
      if (cur && cur.b === b) cur.flash = false;
      last = Date.now();
    }
    v.addEventListener('ended', end);
    // не запустилось или зависло — переход к тексту по кнопке (через длину ролика + 2 с, не больше 35 с)
    v.addEventListener('error', function () { go.hidden = false; });
    v.addEventListener('loadedmetadata', function () { setTimeout(function () { go.hidden = false; }, Math.min(35, (v.duration || 30) + 2) * 1000); });
    setTimeout(function () { go.hidden = false; }, 35000);
    if (P.audioOut) P.audioOut(v, 't');   // П43 (Т63-5 б): звук вспышки — ползунок «Текст»
    v.play().catch(function () { v.muted = true; v.play().catch(function () { go.hidden = false; }); });
    go.addEventListener('click', end);
    w.appendChild(v);
    w.appendChild(go);
    body.appendChild(w);
  }

  function sec(v, def) { var n = v === '' || v == null ? NaN : +v; return isFinite(n) ? Math.max(0, n) : def; }   // и у блока без normalize (Twine, проверки)
  function left(b) { return Math.max(0, Math.ceil(sec(b.readSec, 120) - (st('storyT')[b.id] || 0))); }
  function paintBtn() {
    if (!cur || !cur.btn) return;
    var n = left(cur.b), lb = S().readLabel || 'ПРОЧТЕНО';
    cur.btn.disabled = n > 0;
    cur.btn.textContent = n > 0 ? lb + ' · ' + Math.floor(n / 60) + ':' + ('0' + n % 60).slice(-2) : lb;
  }

  function read(b) {
    if (isRead(b) || left(b) > 0) return;
    var now = Date.now();
    st('storyRead')[b.id] = now;
    P.doActions([{ type: 'term', name: SG.STORY_VARS.read, op: 'add', value: '1' }]);
    if ((b.readActions || []).length) pend().push({ id: b.id, at: now + sec(b.readDelay, 15) * 1000 });
    P.save();
    P.sound('read');   // П38 (Т49-6 б): свой звук «Прочтено» (не задан — как «код принят»)
    if (cur && cur.b === b && cur.btn) {
      var w = cur.btn.parentNode;
      w.innerHTML = '<span class="story-done">✓ ' + SG.esc(S().readLabel || 'ПРОЧТЕНО') + '</span>';
      cur.btn = null;
    }
    setTimeout(flush, 400);
  }

  P.on('closed', function (id) {
    if (id !== 'view' || viewOn()) return;
    if (playing()) cur.au.pause();
    cur = null;
    tickerSync();
    flush();
  });

  /* ---------- раз в секунду: таймер чтения, отложенные действия, напоминания ---------- */
  function tick() {
    var now = Date.now(), dt = Math.min(2, Math.max(0, (now - last) / 1000));
    last = now;
    if (!P.game || !P.state || !P.acc()) return;
    var dirty = false;
    // П33 (06, 631): запись файла идёт в таймер «Прочтено» (и под другим окном); экран заблокирован — не идёт
    if (cur && cur.btn && !cur.flash && (onTop() || playing()) && !document.hidden) {
      var T = st('storyT');
      T[cur.b.id] = (T[cur.b.id] || 0) + dt;
      paintBtn();
      dirty = true;
    }
    // П33 (06, 592): время тишины первого чтения — копится; вышло — отложенные уведомления приходят
    if (P.storyQuiet()) {
      var Q = st('storyQ');
      Q[cur.b.id] = (Q[cur.b.id] || 0) + dt;
      dirty = true;
      if (quietLeft(cur.b) <= 0) flush();
    }
    var pl = pend();
    if (pl.length) {
      var due = pl.filter(function (p) { return p.at <= now; });
      if (due.length) {
        m().storyPend = pl.filter(function (p) { return p.at > now; });
        due.forEach(function (p) { var b = SG.byId(P.game.blocks, p.id); if (b) P.doActions(b.readActions || []); });
        dirty = true;
      }
    }
    if (!P.storyOpenNow() && remind(now)) dirty = true;
    if (autoPub(now)) dirty = true;
    if (revealHint(now)) dirty = true;
    if (dirty) P.saveSoon();
  }
  function remind(now) {
    var s = S(), x = m(), at = st('storyAt'), rem = st('storyRem'), seen = x.seen, d1 = 0, d2 = 0, late = 0, ch = false;
    SG.visibleBlocks(P.game, P.flatState()).forEach(function (b) {
      if (!b.story || b.chapter === 0 || seen.indexOf(b.id) >= 0) return;
      if (!at[b.id]) { at[b.id] = now; ch = true; return; }
      var age = (now - at[b.id]) / 60000, r = rem[b.id] || 0;
      if (r >= 2) late++;   // П34: второе уже было — ждёт повтора окна
      else if (s.remind2 > 0 && age >= s.remind2) { rem[b.id] = 2; d2++; ch = true; }
      else if (s.remind1 > 0 && age >= s.remind1 && r < 1) { rem[b.id] = 1; d1++; ch = true; }
    });
    // П34 (06, 645; Т49-8 а): повтор — одно окно на все непрочитанные, не раньше remindEvery мин после последнего окна-напоминания
    var every = sec(s.remindEvery, 15) * 60000, again = false;
    if (typeof x.storyRemWin !== 'number') { x.storyRemWin = now; ch = true; }   // состояние до П34: отсчёт повтора — с этой минуты
    // окно ещё открыто (прежнее напоминание или другое) — повтор ждёт, в очередь не копится
    if (!d1 && !d2 && late && every > 0 && now - x.storyRemWin >= every && !$('dlg').classList.contains('on')) again = true;
    if (d2) {
      var said = voice();
      P.lastRemind = 2;
      P.later(function () { P.notice(s.remindTitle, s.remind2Text, notOpts(said ? '' : 'remind')); });
    } else if (d1 || again) {
      P.lastRemind = again ? 3 : 1;
      if (again) x.storyRemN = (+x.storyRemN || 0) + 1;
      var tx = again ? SG.storyEveryText(s) : s.remind1Text;   // П35 (Т50-2 в)
      P.later(function () { P.notice(s.remindTitle, tx, notOpts('remind')); });
    }
    if (d1 || d2 || again) { x.storyRemWin = now; ch = true; }
    return ch;
  }
  /* П35 (Т50-3 в): в окне-напоминании — кнопка к списку непрочитанных файлов; последняя кнопка — закрыть.
     П38 (Т49-6 б): sound — звук окна ('remind'; '' — без звука, только вибрация). */
  function notOpts(sound) {
    return { sound: sound, buttons: [{ label: 'К НЕПРОЧИТАННЫМ', fn: function () { if (P.showUnread) P.showUnread(); } }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] };
  }
  /* П34 (06, 645; Т49-9 а): голосовое напоминание — одна запись из нескольких: по очереди (одна очередь на телефон) или случайно.
     П35 (Т50-5 б): записи — свои у главы (SG.storyVoicesAt); П38 (Т51-5): своих нет — без голоса. true — запись запущена. */
  function voice() {
    var vs = SG.storyVoicesAt(P.game, P.state && P.state.chapter), list = vs.list, x = m(), f, i;
    if (!list.length) return false;
    if (vs.pick === 'random' && list.length > 1) {
      do { i = Math.floor(Math.random() * list.length); } while (list[i] === x.storyVoiceLast);
      f = list[i];
    } else {
      i = +x.storyVoiceN || 0;
      f = list[i % list.length];
      x.storyVoiceN = i + 1;
    }
    x.storyVoiceLast = f;
    x.storyVoices = (+x.storyVoices || 0) + 1;
    var u = P.mediaUrl(f);
    if (u) { try { var a = new Audio(u); if (window.SG_STAND && window.SG_STAND.mute) a.muted = true; if (P.audioOut) P.audioOut(a, 't'); a.play().catch(function () {}); } catch (e) { /* без звука */ } }
    return true;
  }
  setInterval(tick, 1000);
  // П33 (06, 592, 631): экран заблокирован (страница скрыта) — запись на паузу, отложенные уведомления — сразу
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (playing()) cur.au.pause();
    if (held.length) flush();
  });

  /* ---------- П45 (К3-г (5); 06, 675, 795, 831; Т67-9 а, Т67-10 б): «РАСКРЫТИЕ» ----------
     Кнопка в настройках («Программы») у всех персонажей. Список — свои сюжетные файлы (и «М» — 795, 831), со времени «Прочтено»
     которых прошло revealMin мин (15), последние прочитанные — сверху, с отметкой «ПУБЛИЧНЫЙ» (уже раскрыт — этим игроком или
     другим) / «НЕТ». Файл → два подтверждения → общий ключ центра reveal:<аккаунт>:<id блока> = {id, title, acc, name, num, at}:
     терминал показывает его в разделе персонажа (К11, сессия движка). Без сети — в очереди (m.revealed[id].ok = false), уходит
     при подключении (Т67-10 б). Отменить нельзя. Подсказка — одно уведомление, когда впервые стало можно (795; story.revealHint).
     П46 (06, 833, 836; контракт twine2/05, 26): у файла отметка b.pub — '' «ОпубМож», 'now' «ОпубСраз» — после «Прочтено»
     владельца телефон сам пишет тот же ключ с auto: true (без сети — очередь), 'no' — в списке нет. Раскрытый и «ОпубСраз» —
     «ОПУБЛИКОВАН» (вместо «ПУБЛИЧНЫЙ»), повторно не публикуется. Искажённый файл планшета (836) — не в списке, пока не
     расшифрован: SG.visibleBlocks его не отдаёт. */
  function revKey(id) { return 'reveal:' + P.state.account + ':' + id; }
  function revMin() { return sec(S().revealMin, 15) * 60000; }
  function revOn(id) {
    if (st('revealed')[id]) return true;
    var tail = ':' + id;
    return Object.keys(Net.state || {}).some(function (k) { return k.indexOf('reveal:') === 0 && k.slice(-tail.length) === tail; });
  }
  P.revealList = function (now) {
    if (!P.game || !P.acc()) return [];
    var rd = st('storyRead'), lim = (now || Date.now()) - revMin();
    return SG.visibleBlocks(P.game, P.flatState()).filter(function (b) {
      var pub = b.pub || '';
      return b.story && pub !== 'no' && (b.chapter === 0 || (rd[b.id] && (rd[b.id] <= lim || pub === 'now')));   // П51: выданным до игры — можно поделиться сразу
    })
      .sort(function (a, b) { return (rd[b.id] || 0) - (rd[a.id] || 0); });
  };
  function revealHint(now) {
    var x = m();
    if (x.revealHinted || !P.revealList(now).some(function (b) { return b.chapter !== 0 && !revOn(b.id); })) return false;   // П46: «ОпубСраз» уже на терминале
    x.revealHinted = now;
    var s = S();
    if (String(s.revealHint || '').trim()) P.later(function () { P.notice(s.revealTitle || '', s.revealHint, { buttons: [{ label: 'РАСКРЫТИЕ', fn: P.revealOpen }, { label: 'ЗАКРЫТЬ', cls: 'dim' }] }); });
    return true;
  }
  function revSend(id) {
    var r = st('revealed')[id], a = P.acc(), b = SG.byId(P.game.blocks, id);
    if (!r || r.ok || !Net.url || !a) return;
    var v = { id: id, title: b ? b.title : '', acc: P.state.account, name: a.name || '', num: a.num || '', at: r.at };
    if (r.auto) v.auto = true;
    Net.set(revKey(id), v);
  }
  /* П46 (06, 833 (4)): «ОпубСраз» — сразу после «Прочтено» владельца, без подтверждений. */
  function autoPub(now) {
    if (!P.game || !P.acc()) return false;
    var rd = st('storyRead'), R = st('revealed'), ch = false;
    SG.visibleBlocks(P.game, P.flatState()).forEach(function (b) {
      if (!b.story || (b.pub || '') !== 'now' || !rd[b.id] || R[b.id]) return;
      R[b.id] = { at: now, ok: false, auto: true };
      ch = true;
      revSend(b.id);
    });
    return ch;
  }
  function revSync() {
    if (!P.game || !P.acc()) return;
    var R = st('revealed'), ch = false;
    Object.keys(R).forEach(function (id) {
      if (!R[id].ok && Net.state && Net.state[revKey(id)]) { R[id].ok = true; ch = true; }
    });
    if (ch) P.saveSoon();
  }
  Net.on('welcome', function () {
    revSync();
    if (!P.game || !P.acc()) return;
    var R = st('revealed');
    Object.keys(R).forEach(function (id) { if (!R[id].ok) revSend(id); });
  });
  Net.on('state', function (key) {
    if (!/^reveal:/.test(key)) return;
    revSync();
    if (P.game && P.acc() && SG.docSecs(P.game)) { clearTimeout(docT); docT = setTimeout(function () { if (P.acc()) P.renderData(); }, 200); }   // П70: файл другого — в разделах ДОК
  });
  var docT = 0;
  /* П70 (545, 620, 901): плакат или лозунг с бумаги — на терминал и всем в «Плакаты» («Рекламу») тем же ключом reveal: */
  P.posterGot = function (blocks) {
    var R = st('revealed'), ch = false;
    (blocks || []).forEach(function (b) {
      if (R[b.id] || !SG.posterPub(P.game, b, Net.state)) return;
      R[b.id] = { at: Date.now(), ok: false, auto: true };
      ch = true;
      revSend(b.id);
    });
    if (ch) P.saveSoon();
  };
  function publish(b) {
    st('revealed')[b.id] = { at: Date.now(), ok: false };
    P.save();
    revSend(b.id);
    P.sound('ok');
    var off = !Net.url || !Net.up;
    P.dialog({ title: 'ФАЙЛ ОПУБЛИКОВАН', cls: 'reveal-done', text: off ? 'Нет связи с центром: файл уйдёт на терминал, как только связь появится.' : 'Файл доступен для прочтения на терминале.',
      buttons: [{ label: 'OK', fn: P.revealOpen }] });
  }
  function ask(b) {
    P.dialog({ title: 'РАСКРЫТИЕ', cls: 'reveal-ask', text: 'Вы точно хотите опубликовать данный файл?\n\n«' + (b.title || '—') + '»',
      buttons: [{ label: 'ДА', fn: function () {
        P.dialog({ title: 'РАСКРЫТИЕ', cls: 'reveal-ask2', warn: true, text: 'Данный файл станет доступен для прочтения на терминале' + (SG.docSecs(P.game) ? ' и в телефонах' : '') + ' для всех, данное действие необратимо. Опубликовать?',
          buttons: [{ label: 'ОПУБЛИКОВАТЬ', cls: 'warn', fn: function () { publish(b); } }, { label: 'ОТМЕНА', cls: 'dim', fn: P.revealOpen }] });
      } }, { label: 'НЕТ', cls: 'dim', fn: P.revealOpen }] });
  }
  P.revealOpen = function () {
    if (!P.game || !P.acc()) return;
    var box = document.createElement('div');
    box.className = 'reveal';
    var w = document.createElement('p');
    w.className = 'reveal-warn';
    w.textContent = 'Все раскрытые файлы будут доступны на терминале для общего прочтения.';
    box.appendChild(w);
    var list = P.revealList();
    if (!list.length) {
      var e = document.createElement('p');
      e.className = 'empty';
      e.textContent = 'Пока нечего раскрыть: файл можно опубликовать через ' + Math.round(revMin() / 60000) + ' мин после «Прочтено».';
      box.appendChild(e);
    }
    list.forEach(function (b) {
      var on = revOn(b.id), r = st('revealed')[b.id];
      var el = document.createElement('button');
      el.className = 'item reveal-item' + (on ? ' on' : '') + (SG.mPair(P.game, b) ? ' mfile' : '');
      el.setAttribute('data-id', b.id);
      el.innerHTML = '<span class="t"></span><span class="pub"></span>';
      el.querySelector('.t').textContent = b.title || '—';
      el.querySelector('.pub').textContent = on ? (r && !r.ok ? 'В ОЧЕРЕДИ' : 'ОПУБЛИКОВАН') : 'НЕТ';   // П46 (833 (5))
      el.addEventListener('click', function () {
        P.sound(on ? 'err' : 'key');
        if (on) return;
        P.closeTop();
        setTimeout(function () { ask(b); }, 30);
      });
      box.appendChild(el);
    });
    P.dialog({ title: 'РАСКРЫТИЕ', cls: 'reveal-win', html: box, buttons: [{ label: 'ЗАКРЫТЬ', cls: 'dim' }] });
  };
  /* Для проверок: что можно раскрыть, что раскрыто (ok — дошло до центра), была ли подсказка. */
  P.revealStat = function () {
    if (!P.game || !P.acc()) return null;
    var R = st('revealed'), o = {};
    Object.keys(R).forEach(function (id) { o[id] = { ok: !!R[id].ok, pub: revOn(id), auto: !!R[id].auto }; });
    return { list: P.revealList().map(function (b) { return b.id; }), revealed: o, hinted: !!m().revealHinted,
      keys: Object.keys(Net.state || {}).filter(function (k) { return k.indexOf('reveal:') === 0; }) };
  };

  /* Каталог видео персонажа: просмотренные вспышки (папка game.story.videoFolder). */
  P.storyVideos = function () {
    if (!P.game || !P.acc()) return [];
    var fs = st('flashSeen');
    return P.game.blocks.filter(function (b) { return b.story && b.flash && fs[b.id]; }).map(function (b) {
      return { id: 'fv-' + b.id, title: b.title, section: S().videoFolder || 'Видео', items: [{ type: 'video', file: b.flash }], who: [], chapter: 1, event: true };
    });
  };

  /* Для проверок: состояние сюжетных файлов этого персонажа. */
  P.storyStat = function () {
    return { open: cur ? cur.b.id : '', flash: !!(cur && cur.flash), quiet: P.storyQuiet(), held: held.length, dropped: dropped, t: st('storyT'), read: st('storyRead'), q: st('storyQ'), playing: playing(),
      at: st('storyAt'), rem: st('storyRem'), pend: pend().slice(), remWin: m().storyRemWin || 0, remN: +m().storyRemN || 0,
      voiceN: +m().storyVoiceN || 0, voiceLast: m().storyVoiceLast || '', voices: +m().storyVoices || 0, flashSeen: st('flashSeen'), btn: cur && cur.btn ? { disabled: cur.btn.disabled, text: cur.btn.textContent } : null };
  };
})();
