/* СИГНАЛЫ — П70 (К4; 06, 177, 305): сочетание предмета с человеком («цветы»). Поля — SG.normFlowers (game.flowers): app — предмет
   ИНВ, min — минут, music — запись, color — цвет экранов. Скан этим предметом чужого бейджа — ключ центра
   flower:<кто> = {a, b, at, until}: у обоих экраны цвета color, музыка (наушники, ползунок «Текст») и видео с фронтальной камеры
   другого (живым потоком {k:'flower', img}; без звука). «СВЕРНУТЬ» — экран убран, цвет остаётся; «ПРЕРВАТЬ» — конец у обоих. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, W = 240, H = 320, EVERY = 350;
  var box = document.createElement('div'), img = null, left = null, cam = null, au = null, cur = '', hidden = false, got = 0, theme0 = P.themeNow;
  box.id = 'flw'; box.hidden = true; document.body.appendChild(box);
  function T(k) { return (P.game.texts && P.game.texts[k]) || SG.DEFAULT_TEXTS[k]; }
  function C() { return (P.game && P.game.flowers) || SG.normFlowers(null); }
  function S() { return Net.state || {}; }
  function me() { return P.state && P.state.account; }
  function of(id) {
    var r = null;
    Object.keys(S()).forEach(function (k) { var v = /^flower:/.test(k) ? S()[k] : null; if (!r && v && v.until > Net.now() && (v.a === id || v.b === id)) r = { k: k, v: v, other: v.a === id ? v.b : v.a }; });
    return r;
  }
  function now() { return P.game && P.state && P.acc() && !P.preview ? of(me()) : null; }
  P.flowerOn = function () { return !!now(); };
  P.themeNow = function () { var th = theme0(); return P.flowerOn() ? SG.colorTheme(th, C().color) : th; };
  function info(title, text) { P.sound('err'); P.dialog({ title: title, warn: true, cls: 'instr', text: text }); return true; }

  /* скан предметом (player.js, enter); true — разобрано */
  P.flowerScan = function (raw, app) {
    var c = C(), a, who;
    if (!P.game || !P.acc() || !c.app || app !== c.app) return false;
    who = SG.badgeAcc(P.game, String(raw || '').replace(/^SG:/i, ''));
    if (!who || who.id === me()) return false;
    a = SG.toolOf(P.game, app);
    if (!Net.up) return info(a.title || a.name, T('noLink'));
    if (of(me()) || of(who.id) || S()['auto:' + who.id] || (P.resting && P.resting(who.id))) return info(a.title || a.name, T('flowerBusy'));
    var t = Net.now(), v = { a: me(), b: who.id, at: t, until: t + c.min * (window.SG_FLW_MIN || 60000) };
    Net.set('flower:' + me(), v);
    S()['flower:' + me()] = v;
    if (a.uses) { var m = P.mine(); m.appUses[a.id] = (m.appUses[a.id] || 0) + 1; P.save(); if (P.invRefresh) P.invRefresh(); }
    if (P.jr) P.jr('подарок', a.name, who.name || '');
    tick();
    return true;
  };

  function stopCam() { if (cam) { clearInterval(cam.t); if (cam.st) cam.st.getTracks().forEach(function (t) { t.stop(); }); cam = null; } }
  function startCam(to) {
    if (cam || window.SG_NO_CAM || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || document.hidden) return;
    var c = cam = { t: 0, st: null };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 320 } }, audio: false }).then(function (st) {
      if (cam !== c) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.st = st;
      var v = document.createElement('video'), cv = document.createElement('canvas');
      v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = st;
      var p = v.play(); if (p && p.catch) p.catch(function () { /* закрыли раньше */ });
      cv.width = W; cv.height = H;
      c.t = setInterval(function () {
        if (!v.videoWidth || !Net.up || document.hidden) return;
        var k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
        cv.getContext('2d').drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
        Net.send({ t: 'live', to: ['acc:' + to], body: { k: 'flower', img: cv.toDataURL('image/jpeg', 0.5).split(',')[1] } });
      }, EVERY);
    }).catch(function () { if (cam === c) { c.fail = true; } });   // камеры нет — у другого экран без видео
  }
  Net.on('live', function (o) {
    var b = o && o.body, n = b && b.k === 'flower' ? now() : null;
    if (!n || typeof b.img !== 'string' || (o.from && o.from.acc && o.from.acc !== n.other)) return;
    got++;
    if (img) { img.src = 'data:image/jpeg;base64,' + b.img; img.hidden = false; }
  });
  function btn(label, fn) { var b = document.createElement('button'); b.className = 'btn dim'; b.textContent = label; b.addEventListener('click', function () { P.sound('key'); fn(); }); box.appendChild(b); }
  function open(n) {
    cur = n.k + n.v.at; hidden = false; got = 0;
    box.innerHTML = '';
    img = document.createElement('img'); img.alt = ''; img.hidden = true; box.appendChild(img);
    left = document.createElement('div'); left.className = 'say-time'; box.appendChild(left);
    btn('СВЕРНУТЬ', function () { hidden = true; box.hidden = true; });
    btn('ПРЕРВАТЬ', function () { var x = now(); if (x) { Net.set(x.k, null); delete S()[x.k]; } tick(); });
    P.applyTheme();
    var u = C().music && P.mediaUrl(C().music);
    if (u) try { au = new Audio(u); au.loop = true; if (window.SG_STAND && window.SG_STAND.mute) au.muted = true; P.audioOut(au, 't'); au.play().catch(function () {}); } catch (e) { au = null; }
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
  }
  function close() {
    cur = ''; box.hidden = true; box.innerHTML = ''; img = left = null;
    if (au) { au.pause(); au = null; }
    stopCam();
    if (P.game && P.state) P.applyTheme();
  }
  function tick() {
    var n = now();
    if (cur && (!n || n.k + n.v.at !== cur)) close();
    if (!n) return;
    if (!cur) open(n);
    box.hidden = hidden;
    if (document.hidden) stopCam(); else startCam(n.other);
    var s = Math.max(0, Math.ceil((n.v.until - Net.now()) / 1000));
    if (left) left.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  setInterval(tick, 500);
  P.on('login', function () { if (cur) close(); });
  P.flowerStat = function () { return { on: !!cur, shown: !box.hidden, music: !!au, frames: got, cam: !!(cam && cam.st) }; };   // проверки
})();
