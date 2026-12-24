/* СИГНАЛЫ — «РАДИО» первой строкой ИНВ (П44; 06, 830; было — первой строкой СВЗ, П43, К3-г (1); 06, 829; П-128): урезанное радио телефона.
   Ловит то же, что может поймать шкала радио терминала, — без захвата, реверса и SSTV. Пакет — game.radio (собирает Twine:
   виды с эфиром {name, level, noise, noiseVolume, noiseRanges, jamsMin, jamsMax, incoming}, передачи tx {id, name, file, gain,
   width, text, only}, помехи jams {id, view, …}; файлы — только mp3). Сеть — ключ состояния центра «radio» (пишет терминал):
   {level, view, tx: [id…], jams: [id…]}: level 0 или нет ключа — «НЕТ СИГНАЛА», строка серая и не открывается (Т64-4 а);
   tx — весь пул доступных передач (не экран терминала, Т64-2); jams — помехи, которые могут выпасть на шкале вида.
   Частот нет — телефон расставляет точки сам при каждом входе (06, 680): закрыл — замолкает, вошёл — новый набор (Т64-У1).
   Слышимость и белый шум — как у шкалы терминала (движок 37: airNear, airNoiseAt, airTick). Вид (Т64-3): шкала вверху на
   всю ширину, посередине ручка-крутилка (оборот — 1/10 шкалы, 2 МГц), внизу «−», «ВКЛ/ВЫКЛ», «+» (шаг 0,1 МГц).
   Звук — ползунок «Текст» и выбранный наушник (Т64-У3). В2 (06, 880): только в наушнике — без него (отвечает служба Android,
   plugin.headset, раз в 2 с) радио молчит и просит подключить; браузер и старая сборка не знают — играют. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, $ = P.$;
  var LO = 880, HI = 1080, TURN = 20;   // десятые доли МГц: 88,0…108,0; полный оборот ручки — 2 МГц

  function R() { var r = P.game && P.game.radio; return r && Array.isArray(r.views) && r.views.length ? r : null; }
  /* Что пришло от терминала: уровень ремонта, вид, пул передач и помех (только те, что есть в пакете). */
  /* П45 (слово автора в задании П45: «тестировать трудно, когда терминала нет и при себе только телефон»): у тестировщика (аккаунт
     с отметкой tester — Психолог тестового пакета) радио открыто и без терминала — пока терминал не прислал уровень ремонта:
     старший вид пакета, весь пул передач и помехи этого вида (условий пула телефон не знает — их считает терминал).
     Прислал — как у всех. */
  function testerNet(r) {
    var view = r.views.reduce(function (a, b) { return (+b.level || 0) >= (+a.level || 0) ? b : a; });
    var pre = SG.preFiles(P.game);
    function has(t) { return t.file && !pre[t.file] && P.mediaUrl(t.file); }
    return { level: Math.max(1, Math.floor(+view.level || r.views.length)), view: view, tx: (r.tx || []).filter(has),
      jams: (r.jams || []).filter(function (j) { return (!j.view || j.view === view.name) && has(j); }), tester: true };
  }
  function net() {
    var r = R(), v = Net.state && Net.state.radio;
    if (r && (!v || typeof v !== 'object' || !(+v.level >= 1)) && P.acc() && P.acc().tester) return testerNet(r);
    if (!r || !v || typeof v !== 'object' || !(+v.level >= 1)) return { level: 0, view: null, tx: [], jams: [] };
    var view = r.views.filter(function (x) { return x.name === v.view; })[0] || r.views[Math.min(r.views.length, Math.floor(+v.level)) - 1] || null;
    var pre = SG.preFiles(P.game);   // П51 (06, 931): записи файлов, выданных до игры, в эфире не бывают — узнать их можно, только если владелец поделился
    function pick(list, ids) { ids = Array.isArray(ids) ? ids : []; return (list || []).filter(function (t) { return ids.indexOf(t.id) >= 0 && t.file && !pre[t.file] && P.mediaUrl(t.file); }); }
    return { level: Math.floor(+v.level), air: airList(), view: view, tx: pick(r.tx, v.tx), jams: pick(r.jams, v.jams) };
  }
  /* ---------- П63 (06, 432, 680, 829 (4), 880): чужие записи — только на телефоне ----------
     Дошёл до конца, прослушав больше air.sec секунд, — больше не попадётся; выпадавшие — снова, только когда выпали все. */
  function airMine() { var m = P.mine(); return (m.received || []).concat(m.unlocked || []); }
  function heardMap() { var m = P.mine(); if (!m.airHeard || typeof m.airHeard !== 'object') m.airHeard = {}; return m.airHeard; }
  function airList() {
    if (!P.game.air || !P.game.air.on || !P.acc()) return [];
    var h = heardMap(), own = (P.dataList ? P.dataList() : []).map(function (b) { return b.id; }).concat(airMine());
    return SG.airPool(P.game, Net.state || {}, P.state.account, P.state.chapter || 1, own).filter(function (x) { return !h[x.id] && P.mediaUrl(x.file); });
  }
  /* В2 (06, 680): без повторов — пока не выпадут все доступные; кончились — пул начинается заново. was — что уже выпадало
     (дополняется), l — доступные {id}, n — сколько нужно */
  function rounds(l, was, n) {
    var fresh = l.filter(function (x) { return was.indexOf(x.id) < 0; }), old = l.filter(function (x) { return was.indexOf(x.id) >= 0; }), out = [];
    function take(a) { return a.splice(Math.floor(Math.random() * a.length), 1)[0]; }
    while (out.length < n && fresh.length) out.push(take(fresh));
    var again = out.length < n && old.length > 0;
    while (out.length < n && old.length) out.push(take(old));
    if (again) was.length = 0;
    out.forEach(function (x) { if (was.indexOf(x.id) < 0) was.push(x.id); });
    return out;
  }
  P.radioRounds = rounds;   // проверки
  function airPick(l) {
    var m = P.mine(), was = Array.isArray(m.airLast) ? m.airLast : [], out = rounds(l, was, P.game.air.n);
    m.airLast = was;
    m.airSeen = l.map(function (x) { return x.id; });
    return out.map(function (x) { return { id: 'air:' + x.id, bid: x.id, file: x.file, gain: 100, width: 1 }; });
  }
  P.airNew = function () { if (!P.game || !P.acc() || !net().level) return false; var s = P.mine().airSeen || []; return airList().some(function (x) { return s.indexOf(x.id) < 0; }); };
  /* центру — какие мои прочитанные файлы могут попасть в чужой эфир */
  setInterval(function () {
    if (!P.game || !P.game.air || !P.game.air.on || !P.acc() || P.preview || !Net.url || !Net.up) return;
    var r = P.mine().storyRead || {}, l = P.game.blocks.filter(function (b) { return b.air && b.audio && r[b.id]; }).map(function (b) { return b.id; }), k = 'air:' + P.state.account, v = (Net.state || {})[k];
    if (l.length && JSON.stringify(v) !== JSON.stringify(l)) Net.set(k, l);
  }, 3000);
  P.radioLevel = function () { return net().level; };

  /* ---------- строка «РАДИО» — первой в ИНВ (П44, 06, 830: из СВЗ перенесена в инвентарь; меняет Т44-2 в и 829 (1)) ----------
     player.js зовёт при каждой перерисовке экрана разделов ИНВ; classic — вид разделов «классика» (строки-папки). */
  P.radioHas = function () { return !!R(); };
  var ICON = ['000000010', '000000100', '000001000', '111111111', '100000001', '101110101', '101110001', '100000101', '111111111'];
  P.radioSec = function (classic, iconSvg) {
    if (!R()) return null;
    var n = net(), lv = n.level;
    var el = document.createElement('button');
    el.setAttribute('data-sec', 'radio');
    el.className = 'sec sec-radio' + (classic ? ' item folder' : '') + (lv ? '' : ' off');
    var sub = lv ? '<span class="lm"></span>' : classic ? '<span class="lm">НЕТ СИГНАЛА</span>'
      : '<span class="lm rdo-static" aria-label="НЕТ СИГНАЛА"></span>';   // Т64-4 а: в виде «иконки» — серая плашка с помехами
    el.innerHTML = classic ? '<span class="ic">⌁</span><span class="t"><span class="cn">РАДИО</span>' + sub + '</span>'
      : '<span class="mi">' + iconSvg(ICON) + '</span><span class="ml">РАДИО</span>' + sub;
    var nw = lv && P.airNew();
    if (nw) el.classList.add('has-new');
    if (lv) el.querySelector('.lm').textContent = nw ? (P.game.texts.airNew || 'НОВОЕ В ЭФИРЕ') : pendingText(n) || 'ЭФИР';
    el.addEventListener('click', function () { if (!(P.invCfg && P.invCfg())) P.radioTap(); });   // П46: в «Настройке» — галочка
    return el;
  };
  // П46 (06, 832 (3)): радио — предмет ИНВ; закреплённое вкладкой — то же нажатие; до ремонта — не открывается
  P.radioTap = function () {
    if (!net().level) { P.sound('err'); return; }
    openRadio();
  };
  P.radioIcon = ICON;
  function pendingText(n) {
    var own = n.tx.filter(function (t) { return !t.only && t.text; })[0];
    if (!n.tx.some(function (t) { return !t.only; })) return '';
    return '◉ ' + (own ? own.text : (n.view && n.view.incoming) || 'ВХОДЯЩАЯ ПЕРЕДАЧА');
  }

  /* ---------- экран радио ---------- */
  var ear = true, earAt = 0;   // ear: false — наушника точно нет
  function earAsk() {
    if (window.SG_EAR != null) { ear = !!window.SG_EAR; return; }   // проверки
    var pl = Net.plugin;
    if (!pl || !pl.headset || Date.now() - earAt < 2000) return;
    earAt = Date.now();
    pl.headset().then(function (r) { ear = !(r && r.on === false); }).catch(function () { ear = true; });
  }
  var rd = null;   // {f, on, pts: [{id, kind, t, c, w, base, a, g}], noise: {a, g}, timer, lastJams}
  var lastJams = [];
  function st() { return P.mine(); }
  function ranges(s) {
    var out = [], re = /(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)/g, m;
    while ((m = re.exec(String(s == null ? '88-108' : s)))) { var a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.'); if (b > a) out.push([a * 10, b * 10]); }
    return out;
  }
  function spot(taken) {
    var best = 0;
    for (var n = 0; n < 200; n++) {
      var c = 885 + Math.floor(Math.random() * 191);
      best = c;
      if (taken.every(function (x) { return Math.abs(x - c) >= 6; })) break;
    }
    taken.push(best);
    return best;
  }
  function point(kind, t) { return { id: t.id, kind: kind, t: t, c: spot(rd.taken), w: Math.max(1, (+t.width || 1) * 10), base: Math.max(0, Math.min(100, +t.gain || 100)) / 100 }; }
  /* Вход: все передачи пула и от jamsMin до jamsMax помех — сначала те, что ещё не выпадали (06, 680). */
  function layout(n) {
    rd.taken = [];
    rd.pts = n.tx.map(function (t) { return point('tx', t); });
    airPick(n.air || []).forEach(function (t) { rd.pts.push(point('air', t)); });   // П63
    var v = n.view || {}, lo = Math.max(0, Math.min(+v.jamsMin || 0, +v.jamsMax || 0)), hi = Math.max(+v.jamsMin || 0, +v.jamsMax || 0);
    var want = lo + Math.floor(Math.random() * (hi - lo + 1));
    rounds(n.jams, lastJams, want).forEach(function (j) { rd.pts.push(point('jam', j)); });
  }
  /* Пул поменялся (терминал поймал передачу или открылась новая): ушедшие замолкают, новые встают на свободное место. */
  function sync() {
    var n = net();
    if (!n.level) { P.closeTop(); return; }
    rd.view = n.view;
    rd.pts = rd.pts.filter(function (p) {
      if (p.kind !== 'tx' || n.tx.some(function (t) { return t.id === p.id; })) return true;
      mute(p); rd.taken = rd.taken.filter(function (c) { return c !== p.c; });
      return false;
    });
    n.tx.forEach(function (t) { if (!rd.pts.some(function (p) { return p.kind === 'tx' && p.id === t.id; })) rd.pts.push(point('tx', t)); });
    rd.text = pendingText(n);
  }
  var ctx = null;
  function ac() {
    if (window.SG_STAND && window.SG_STAND.mute) return null;
    if (!ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function voice(o, file) {
    if (o.a) return o;
    var u = P.mediaUrl(file), c = ac();
    if (!u || !c) return o;
    try {
      var a = new Audio(u);
      a.loop = true; a.preload = 'auto';
      var g = c.createGain();
      g.gain.value = 0;
      c.createMediaElementSource(a).connect(g);
      g.connect(P.audioDest ? P.audioDest(c, 't') : c.destination);   // Т64-У3: ползунок «Текст» и наушник
      a.play().catch(function () {});
      o.a = a; o.g = g;
    } catch (e) { /* без звука */ }
    return o;
  }
  function mute(o) { if (o && o.a) { try { o.a.pause(); o.g.disconnect(); } catch (e) { /* уже */ } o.a = null; o.g = null; } }
  function near(p, f) { return Math.max(0, 1 - Math.abs(f - p.c) / p.w); }
  function noiseAt(view, f) {
    var k = 0;
    ranges(view && view.noiseRanges).forEach(function (r) { var out = f < r[0] ? r[0] - f : f > r[1] ? f - r[1] : 0; k = Math.max(k, 1 - out / 3); });
    return k;
  }
  /* Громкости — каждые 0,1 с, как airTick терминала: точно на точке (±0,1 МГц) — только она; иначе ближайшая — по
     слышимости, остальные — с остатком; белый шум — в своих диапазонах, тише рядом с точкой, на точке — нет. */
  function mix() {
    if (!rd) return;
    var f = rd.f, top = null, best = 0, exact = null, play = rd.on && ear;
    rd.vols = {};
    rd.pts.forEach(function (p) {
      var k = near(p, f);
      if (k > best) { best = k; top = p; }
      if (Math.abs(f - p.c) <= 1 && (!exact || Math.abs(f - p.c) < Math.abs(f - exact.c))) exact = p;
    });
    rd.pts.forEach(function (p) {
      var k = near(p, f), v = !play ? 0 : exact ? (p === exact ? 1 : 0) : p === top ? k : k * (1 - best);
      v = Math.max(0, Math.min(1, p.base * v));
      rd.vols[p.id] = Math.round(v * 1000) / 1000;
      if (v > 0 && !p.gone) voice(p, p.t.file);
      if (p.g) p.g.gain.value = v;
      if (p.kind === 'air' && !p.done && p.a) {   // П63 (680): задержался — в конце больше не повторится
        p.t0 = v > 0.2 ? (p.t0 || 0) + 0.1 : p.t0 || 0;
        if (p.t0 > (window.SG_AIR_SEC || P.game.air.sec)) { p.done = true; p.a.loop = false; }
      }
      if (p.done && p.a && p.a.ended) { heardMap()[p.t.bid] = 1; P.saveSoon(); mute(p); p.gone = true; }
    });
    var view = rd.view || {}, nv = !play || exact || !view.noise ? 0 : Math.max(0, Math.min(1, (+view.noiseVolume || 0) / 100 * noiseAt(view, f) * (1 - best)));
    rd.noiseVol = Math.round(nv * 1000) / 1000;
    if (nv > 0 && view.noise) voice(rd.noise, view.noise);
    if (rd.noise.g) rd.noise.g.gain.value = nv;
    rd.exact = exact ? exact.id : '';
  }
  function tick() {
    if (!rd) return;
    if (!$('radioview').classList.contains('on')) { stop(); return; }
    sync();
    if (!rd) return;
    earAsk();
    mix();
    draw();
  }
  function stop() {
    if (!rd) return;
    clearInterval(rd.timer);
    rd.pts.forEach(mute);
    mute(rd.noise);
    rd = null;
  }

  /* ---------- вид ---------- */
  function tune(f10) {
    rd.f = Math.max(LO, Math.min(HI, Math.round(f10)));
    st().radioF = rd.f;
    P.saveSoon();
    mix();
    draw();
  }
  function x(f) { return (f - LO) / (HI - LO) * 100; }
  function dial() {
    var s = '<svg class="rdo-dial" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true">';
    for (var f = LO; f <= HI; f += 5) {
      var big = f % 20 === 0, px = x(f) * 4;
      s += '<line x1="' + px + '" x2="' + px + '" y1="' + (big ? 30 : 40) + '" y2="54"/>';
      if (big) s += '<text x="' + px + '" y="22"' + (f === LO ? ' text-anchor="start"' : f === HI ? ' text-anchor="end"' : '') + '>' + f / 10 + '</text>';
    }
    return s + '</svg><div class="rdo-needle"></div>';
  }
  function draw() {
    if (!rd) return;
    var box = $('radioview');
    box.querySelector('.rdo-needle').style.left = (3 + x(rd.f) * 0.94) + '%';   // шкала — 94 % ширины с отступом 3 %
    box.querySelector('.rdo-freq').textContent = (rd.f / 10).toFixed(1) + ' МГц';
    box.querySelector('.rdo-scale').classList.toggle('lit', rd.on);
    var pw = $('rdo-power');
    pw.textContent = rd.on ? 'ВЫКЛ' : 'ВКЛ';
    pw.classList.toggle('on', rd.on);
    var text = !rd.on ? 'ВЫКЛЮЧЕНО' : !ear ? P.game.texts.radioEar || SG.DEFAULT_TEXTS.radioEar : rd.text || '◉ ПОИСК';
    var mq = box.querySelector('.rdo-line');
    if (mq.textContent !== text) mq.textContent = text;
    var k = box.querySelector('.rdo-knob i');
    k.style.transform = 'rotate(' + ((rd.f - LO) / TURN * 360 + 180) % 360 + 'deg)';   // П44 (Т66-5 б): на краях (88,0 и 108,0) метка смотрит вниз
  }
  function openRadio() {
    stop();
    var n = net(), m = st();
    rd = { f: m.radioF >= LO && m.radioF <= HI ? m.radioF : 980, on: false, pts: [], taken: [], noise: {}, vols: {}, view: n.view, text: pendingText(n) };
    layout(n);
    ac();   // нажатие — разрешение звука
    earAt = 0; earAsk();
    P.pushLayer('radioview', stop);
    mix();
    draw();
    rd.timer = setInterval(tick, 100);
    P.sound('key');
  }
  P.openRadio = openRadio;

  /* Ручка: угол пальца вокруг центра; полный оборот — 2 МГц (Т64-3). */
  (function () {
    var knob = document.querySelector('#radioview .rdo-knob'), last = null, acc = 0;
    function ang(e) { var r = knob.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; }
    knob.addEventListener('pointerdown', function (e) {
      if (!rd) return;
      last = ang(e); acc = 0;
      try { knob.setPointerCapture(e.pointerId); } catch (x) { /* как есть */ }
      e.preventDefault();
    });
    knob.addEventListener('pointermove', function (e) {
      if (last == null || !rd) return;
      var a = ang(e), d = a - last;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      last = a; acc += d;
      var steps = Math.trunc(acc / (360 / TURN));
      if (steps) { acc -= steps * 360 / TURN; tune(rd.f + steps); }
    });
    ['pointerup', 'pointercancel'].forEach(function (k) { knob.addEventListener(k, function () { last = null; }); });
  })();
  /* «−»/«+»: нажатие — 0,1 МГц; удержание — частота бежит, 10 шагов в секунду (П44, Т66-5 б); за край шкалы не уходит. */
  [['rdo-minus', -1], ['rdo-plus', 1]].forEach(function (x) {
    var b = $(x[0]), hold = null, ran = false;
    function end() { if (hold) { clearTimeout(hold.t); clearInterval(hold.i); hold = null; } }
    b.addEventListener('pointerdown', function () {
      if (!rd) return;
      end(); ran = false;
      hold = { t: setTimeout(function () { hold.i = setInterval(function () { if (!rd) { end(); return; } ran = true; tune(rd.f + x[1]); }, 100); }, 400) };
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { b.addEventListener(k, end); });
    b.addEventListener('click', function () { end(); if (ran) { ran = false; return; } if (rd) { tune(rd.f + x[1]); P.sound('key'); } });
  });
  $('rdo-power').addEventListener('click', function () { if (!rd) return; rd.on = !rd.on; ac(); mix(); draw(); P.sound('key'); });
  $('radioview-back').addEventListener('click', function () { P.closeTop(); });
  document.querySelector('#radioview .rdo-scale').insertAdjacentHTML('afterbegin', dial());

  /* Состояние — для проверок. */
  P.radioStat = function () {
    var n = net();
    return { level: n.level, view: n.view ? n.view.name : '', tester: !!n.tester, txN: n.tx.length, jamN: n.jams.length, open: !!rd, on: !!(rd && rd.on), f: rd ? rd.f : 0, exact: rd ? rd.exact : '',
      pts: rd ? rd.pts.map(function (p) { return { id: p.id, kind: p.kind, c: p.c, w: p.w }; }) : [], vols: rd ? rd.vols : {}, noise: rd ? rd.noiseVol : 0,
      text: rd ? $('radioview').querySelector('.rdo-line').textContent : '' };
  };
  P.radioTune = function (f10) { if (rd) tune(f10); };
  Net.on('state', function (k) { if ((k === 'radio' || k === '*') && P.acc() && P.menuSync) P.menuSync(); });
})();
