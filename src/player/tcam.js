/* СИГНАЛЫ — П74 (К14; 06, 526): камера телефона — каналом на экране терминала. Терминал просит живым потоком
   {k:'tcam', on:true} раз в 2 с, пока канал на экране (SgTermNet.cam), — телефон шлёт ему с фронтальной камеры маленький
   снимок раз в секунду {k:'tcam', img}. Просить перестал — камера закрыта сама через KEEP мс (или сразу: on:false).
   Камеру не занимает: сканер, перехват, снимок и любой другой, кому она нужна, получают её сразу (обёртка getUserMedia),
   терминалу — {k:'tcam', off:'busy'}; освободилась — кадры идут снова. off: busy — занята, hide — приложение свёрнуто,
   none — камеры или разрешения нет, away — не показывать (настройка, авторежим, отдых, финал, блокировка).
   Опрос «кто может» — {k:'tcam', ask:id}; отвечают только те, кто может: {k:'tcam', can:id}. Поля — SG.normTcam (game.tcam). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, md = navigator.mediaDevices, SIDE = 320, KEEP = 6000, EVERY = 1000;
  var gum = md && md.getUserMedia ? md.getUserMedia.bind(md) : null;
  var want = {}, others = [], pend = 0, freeAt = 0;   // want — {телефон терминала: до какого времени}; others — чужие дорожки камеры
  var cam = null, failAt = 0, said = '', saidAt = 0, sent = 0, mark = null;

  function busy() {
    var n = others.length;
    others = others.filter(function (t) { return t.readyState === 'live'; });
    if (n && !others.length) freeAt = Date.now();
    return pend > 0 || others.length > 0 || !!(P.spyVidOn && P.spyVidOn());
  }
  function close(c) { if (c && c.st) c.st.getTracks().forEach(function (t) { t.stop(); }); if (c && c.v) c.v.srcObject = null; }
  function stop() { var c = cam; cam = null; if (c) { clearInterval(c.t); close(c); } }
  /* Камера понадобилась другому: своя закрывается до его запроса (наша ещё открывается — он ждёт, пока откроется и закроется). */
  if (gum) md.getUserMedia = function (o) {
    if (!o || !o.video) return gum(o);
    var c = cam, go = function () { return gum(o); };
    pend++;
    stop();
    return (c && !c.st && c.p ? c.p.then(go, go) : go()).then(function (st) {
      pend--; others = others.concat(st.getVideoTracks());
      return st;
    }, function (e) { pend--; freeAt = Date.now(); throw e; });
  };

  function S() { return Net.state || {}; }
  function can() {
    var a = P.game && P.state && !P.preview ? P.acc() : null, c = a && SG.normTcam(P.game.tcam);
    if (!a || P.state.masterDev || !c.on || (c.who.length && c.who.indexOf(a.id) < 0)) return 'away';
    if (S()['auto:' + a.id] || (P.resting && P.resting(a.id)) || (P.finalOn && P.finalOn()) || (P.lockedOn && P.lockedOn())) return 'away';
    if (!gum || window.SG_NO_CAM) return 'none';
    if (document.hidden) return 'hide';
    if (busy()) return 'busy';
    return failAt && Date.now() - failAt < 10000 ? 'none' : '';
  }
  function to() { return Object.keys(want).map(function (d) { return 'dev:' + d; }); }
  function tell(why) {   // почему кадров нет — сразу и потом раз в 3 с
    if (why === said && Date.now() - saidAt < 3000) return;
    said = why; saidAt = Date.now();
    if (Net.up) Net.send({ t: 'live', to: to(), body: { k: 'tcam', off: why } });
  }
  function start() {
    var c = cam = { t: 0, st: null, v: null, at: 0, lit: 0, p: null };
    c.p = gum({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }).then(function (st) {
      if (cam !== c) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      var v = c.v = document.createElement('video'), cv = document.createElement('canvas');
      c.st = st; failAt = 0;
      v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = st;
      var p = v.play(); if (p && p.catch) p.catch(function () { /* закрыли раньше */ });
      c.t = setInterval(function () {
        var w = v.videoWidth, h = v.videoHeight, n = Date.now();
        if (!w || !h || !Net.up || document.hidden) return;
        if (!c.lit) { c.lit = n; return; }
        if (n - c.lit < 400 || n - c.at < EVERY - 60) return;   // камере — время на свет
        c.at = n; said = '';
        var k = Math.min(1, SIDE / Math.max(w, h));
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
        Net.send({ t: 'live', to: to(), body: { k: 'tcam', img: cv.toDataURL('image/jpeg', 0.5).split(',')[1] } });
        sent++;
      }, 100);
    }).catch(function () { if (cam === c) { cam = null; failAt = Date.now(); } });
  }
  function badge(on) {
    on = on && SG.normTcam(P.game.tcam).mark;
    if (!mark) { if (!on) return; mark = document.createElement('div'); mark.id = 'tcam-mark'; document.body.appendChild(mark); }
    if (on) mark.textContent = P.game.texts.tcamMark || SG.DEFAULT_TEXTS.tcamMark;
    mark.hidden = !on;
  }
  function tick() {
    var n = Date.now(), any = false;
    Object.keys(want).forEach(function (d) { if (want[d] > n && Net.up) any = true; else delete want[d]; });
    var why = any ? can() : '';
    if (cam && cam.st && cam.st.getVideoTracks()[0].readyState !== 'live') { stop(); freeAt = n; }   // камеру забрала другая программа
    if (!any || why) { stop(); if (any) tell(why); else said = ''; }
    else if (!cam && n - freeAt > 1500) start();   // только что освободилась — подождать: сканер мог закрыться на миг
    badge(!!(cam && cam.st));
  }
  Net.on('live', function (o) {
    var b = o && o.body, f = o && o.from;
    if (!b || b.k !== 'tcam' || !f || !f.dev || f.acc) return;   // просит только терминал: у него нет персонажа
    if (b.ask) { if (!can()) Net.send({ t: 'live', to: ['dev:' + f.dev], body: { k: 'tcam', can: b.ask } }); return; }
    if (b.on) want[f.dev] = Date.now() + KEEP; else delete want[f.dev];
    tick();
  });
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 500);
  P.tcamStat = function () { return { on: !!(cam && cam.st), want: Object.keys(want).length, sent: sent, why: said, can: can(), mark: !!(mark && !mark.hidden) }; };   // проверки
})();
