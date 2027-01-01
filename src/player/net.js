/* СИГНАЛЫ — связь телефона с центром сети (протокол — docs/06_NETWORK.md).
   В APK соединение держит служба Android (плагин SgNet): работает с погашенным экраном,
   копит неотправленное. В браузере (предпросмотр, проверки) — обычный WebSocket. */
(function () {
  'use strict';
  var plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SgNet;

  var N = window.SGNet = {
    native: !!plugin,
    url: null,
    up: false,
    epoch: null,
    seq: 0,            // последний обработанный номер сообщения
    offset: 0,         // время центра − время телефона
    state: {},
    peers: [],
    rulesVer: null,
    hello: null,
    info: '',          // почему нет связи (текст для экрана)
    tries: 0,          // попыток без успеха
    gen: 0,            // П17: поколение центра (растёт, когда центр подняли из копии на другом телефоне)
    on: function (type, fn) { (handlers[type] = handlers[type] || []).push(fn); },
    now: function () { return Date.now() + N.offset; },
    start: start,
    stop: stop,
    send: send,
    setHello: setHello,
    claim: claim,
    /* opt.at — время центра, когда доставить (отложенная отправка, П-43). */
    msg: function (to, kind, body, opt) {
      var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var o = { t: 'msg', id: id, to: to, kind: kind, body: body };
      if (opt && opt.at) o.at = opt.at;
      send(o);
      return id;
    },
    later: [],         // отложенные сообщения на центре (видит мастер)
    busy: null,        // центр не пустил аккаунт: он уже в сети на другом телефоне
    set: function (key, value) { send({ t: 'set', key: key, value: value }); },
    /* Проверка сети для экрана «СЕТЬ»: {tries, err, errText, vpn, wifi, same, ips, bind}. */
    diag: function () {
      if (plugin) return plugin.status().catch(function () { return { tries: N.tries, errText: N.info }; });
      return Promise.resolve({ tries: N.tries, err: N.tries ? 'timeout' : '', errText: N.info, browser: true });
    },
    plugin: plugin || null,
    /* ЦУ-1: два пульта сразу. act — нажатие, которое сейчас выполняется ({id, n, at}): всё, что уйдёт от него центру, помечено,
       и центр не выполнит одно и то же с двух пультов (docs/06, раздел 2б). acts — кто что сделал (последние у центра). */
    act: null,
    acts: [],
    scr: false,        // ЦУ-2: центр умеет передавать копии экранов (screen.js)
    strict: false      // ноутбук: нажатие без связи не копится, а отменяется (событие «lost»)
  };
  var ACT_T = /^(msg|set|timer|admin|rules)$/, ACT_TTL = 20000;
  /* Что именно делается — без времени и случайных номеров: у двух пультов совпадёт. */
  function actKey(o) {
    return JSON.stringify(o, function (k, v) {
      if (k === 'at' || k === 'until' || (this === o && k === 'ver')) return undefined;
      if (k === 'id' && /^(msg|set|timer)$/.test(this.t)) return undefined;             // номер сообщения или таймера
      if (k === 'id' && typeof v === 'string') return v.replace(/-\d{13}$/, '');        // голосование: <id>-<время>
      if (k === 'ev' && /^p[a-z0-9]{8}$/.test(v)) return undefined;                     // своя бегущая строка: p<время>
      return v;
    });
  }
  function actMark(o) {
    if (!N.act || o.act || !ACT_T.test(o.t) || (o.t === 'admin' && o.op === 'dump')) return o;
    var a = { id: N.act.id, n: N.act.n, at: N.act.at, k: o.t === 'admin' && o.op === 'restore' ? 'restore' : actKey(o) };
    if (N.strict) a.ttl = ACT_TTL;
    return Object.assign({}, o, { act: a });
  }
  var handlers = {};
  function emit(type, a, b, c) { (handlers[type] || []).forEach(function (fn) { try { fn(a, b, c); } catch (e) { console.error(e); } }); }

  /* ---------- приём ---------- */
  var nativeIdx = 0;
  function onText(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return; }
    if (o.t === 'welcome') {
      if (o.epoch !== N.epoch) { N.epoch = o.epoch; N.seq = 0; }
      if ((o.gen || 0) > N.gen) { N.gen = o.gen; try { localStorage.setItem('sg-net-gen' + (window.SG_SLOT ? '-' + window.SG_SLOT : ''), String(N.gen)); } catch (e) { /* нет */ } }
      // центр перезапущен и не успел записать последние сообщения: его счёт отстал от нашего
      if (o.seq < N.seq) N.seq = o.seq;
      N.offset = o.now - Date.now();
      N.state = o.state || {};
      N.rulesVer = o.rulesVer;
      N.scr = !!o.scr;
      if (o.peers) N.peers = o.peers;
      if (o.later) N.later = o.later;
      if (o.acts) N.acts = o.acts;
      N.up = true;
      N.info = '';
      N.tries = 0;
      onWelcome(o);
      emit('status', true);
      emit('welcome', o);
    } else if (o.t === 'reset') {
      N.epoch = o.epoch; N.seq = 0; N.state = {};
      emit('reset', o);
    } else if (o.t === 'msg') {
      if (o.seq <= N.seq) return;          // уже обработано (повтор после переподключения)
      N.seq = o.seq;
      emit('msg', o);
      emit('seq', N.seq);
    } else if (o.t === 'state') {
      if (o.value == null) delete N.state[o.key]; else N.state[o.key] = o.value;
      emit('state', o.key, o.value, o.by);   // П33: by — устройство, приславшее значение (центр — «center»)
    } else if (o.t === 'got') {
      if (o.cs === CS) sent = sent.filter(function (x) { return x.cn > o.cn; });
    } else if (o.t === 'claimed') {
      var p = pending[o.id];
      if (p) { delete pending[o.id]; clearTimeout(p.t); p.ok(o); }
    } else if (o.t === 'peers') {
      N.peers = o.peers || [];
      emit('peers', N.peers);
    } else if (o.t === 'ui') {   // ЦУ-1: что на экране телефона — отдельно от всего списка
      N.peers.forEach(function (x) { if (x.dev === o.dev) x.ui = o.ui; });
      emit('ui', o.dev, o.ui);
    } else if (o.t === 'acted') {
      if (!o.dup && !o.late) { N.acts.push(o); if (N.acts.length > 300) N.acts.shift(); }
      emit('acted', o);
    } else if (o.t === 'ack') emit('ack', o);
    else if (o.t === 'keep') emit('keep', o);   // В4: копия данных персонажа с прежнего телефона
    else if (o.t === 'busy') { N.busy = o; emit('busy', o); }
    else if (o.t === 'later') { N.later = o.list || []; emit('later', N.later); }
    else if (o.t === 'dropped') emit('dropped', o);
    else if (o.t === 'pong') N.offset = o.now - Date.now();
    else if (o.t === 'voice' || o.t === 'voice-status') emit('voice', o);
    else if (o.t === 'heard') emit('heard', o);
    else if (o.t === 'flow') emit('flow', o);   // ЦУ-3: какие правила сработали (мастеру)
    else if (o.t === 'light') emit('light', o);   // С3-2: свет (мастеру)
    else if (o.t === 'asst') emit('asst', o);   // С3-5: мои вопросы ассистенту
    else if (o.t === 'asks') emit('asks', o);   // …и все — мастеру
    else if (o.t === 'scr') emit('scr', o);     // ЦУ-2: копия экрана — просьба телефону или ответ пульту
    else if (o.t === 'live') emit('live', o);   // П25: живой поток (шпионаж) — не из журнала
    else if (o.t === 'dump') emit('dump', o);
    else if (o.t === 'phone') emit('phone', o);   // П17: служба — сработало правило «на самом телефоне»     // П17: выгрузка состояния центра (мастеру)
    else if (o.t === 'stale') {
      // П17: этот центр уступил новому (поднят из копии) — искать другой
      if ((o.gen || 0) > N.gen) N.gen = o.gen;
      if (!plugin) { staleUrls[N.url] = Date.now(); findNow = true; if (ws) try { ws.close(); } catch (e) { /* уже */ } }
      emit('stale', o);
    }   // П16: проба голоса — что услышал телефон (только мастеру)   // служба: услышана фраза / состояние микрофона (П-58)
  }
  function status(up) {
    if (!up && N.up) { N.up = false; emit('status', false); }
  }

  /* ---------- WebSocket (браузер) ---------- */
  var ws = null, outbox = [], wait = 1000, timer = 0, stopped = true;
  /* В4: как SgLink в APK — отправленное хранится, пока центр не подтвердит ({t:'got'}), после разрыва уходит снова. */
  var CS = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), CN = 0, sent = [], ready = null, rel = false;
  function onWelcome(o) {
    rel = !!o.rel;
    // своё записанное, которое до центра ещё не дошло, новее его состояния (прибавки — нет: они могли уже дойти)
    if (!plugin) sent.forEach(function (x) { var m = JSON.parse(x.text); if (m.t === 'set' && m.add === undefined) { if (m.value == null) delete N.state[m.key]; else N.state[m.key] = m.value; } });
    if (plugin || ready === ws || !ws) return;
    ready = ws;
    sent.forEach(function (x) { ws.send(x.text); });
    if (!rel) sent = [];
    outbox.forEach(function (t) { ws.send(t); });
    outbox = [];
  }
  var fails = 0, findNow = false, staleUrls = {};
  try { N.gen = +localStorage.getItem('sg-net-gen' + (window.SG_SLOT ? '-' + window.SG_SLOT : '')) || 0; } catch (e) { /* нет */ }
  N.findAfter = 5;   // П17: столько неудач подряд по адресу — искать центр в сети (его подняли на другом телефоне)
  function helloText() {
    var h = Object.assign({ t: 'hello' }, N.hello || {});
    h.since = N.seq;
    if (N.epoch) h.epoch = N.epoch;
    if (N.gen) h.gen = N.gen;
    return JSON.stringify(h);
  }
  /* П-62: адреса нет («auto») — найти центр самому. В браузере своего адреса не узнать, поэтому —
     адреса точек доступа по умолчанию (как «НАЙТИ» терминала) или список проверки SG_NET_FIND. */
  function candidates() {
    if (window.SG_NET_FIND) return window.SG_NET_FIND.filter(function (u) { return !(staleUrls[u] && Date.now() - staleUrls[u] < 120000); });
    var l = ['ws://192.168.43.1:8790', 'ws://172.20.10.1:8790', 'ws://192.168.49.1:8790'];
    for (var i = 0; i < 256; i++) l.push('ws://192.168.' + i + '.1:8790');
    return l;
  }
  function find(done) {
    var list = candidates(), res = list.map(function () { return null; }), live = 0, next = 0, over = false;
    function check() {
      if (over) return;
      for (var i = 0; i < list.length; i++) { if (res[i] === true) { over = true; done(list[i]); return; } if (res[i] === null) break; }
      if (next >= list.length && !live) { over = true; done(null); }
    }
    function one(i) {
      live++;
      var w, t, fin = false;
      function end(ok) { if (fin) return; fin = true; clearTimeout(t); try { w.close(); } catch (e) { /* уже */ } live--; res[i] = ok; check(); pump(); }
      try { w = new WebSocket(list[i]); } catch (e) { live--; res[i] = false; check(); pump(); return; }
      t = setTimeout(function () { end(false); }, 1500);
      w.onopen = function () { end(true); };
      w.onerror = function () { end(false); };
    }
    function pump() { while (!over && live < 32 && next < list.length) one(next++); }
    pump();
  }
  /* ЦУ-1: программа на ноутбуке ищет центр сама — по всем своим сетям (window.sgDesk.find; прежний адрес, который уступил, — не он). */
  function canFind() { return !!(window.SG_NET_FIND || (window.sgDesk && window.sgDesk.find)); }
  if (window.sgDesk && window.sgDesk.find) find = function (done) {
    window.sgDesk.find(Object.keys(staleUrls).filter(function (u) { return Date.now() - staleUrls[u] < 120000; })).then(done, function () { done(null); });
  };
  N.AUTO = 'auto';
  N.find = find;
  function wsOpen() {
    clearTimeout(timer);
    if (stopped || !N.url) return;
    if (N.url === N.AUTO) {
      if (!canFind()) { N.info = 'поиск центра — только в приложении; отсканируйте QR «СЕТЬ»'; emit('link'); return; }
      N.info = 'ищу центр в сети Wi-Fi…';
      emit('link');
      find(function (u) {
        if (stopped || N.url !== N.AUTO) return;
        if (u) { N.url = u; emit('moved', u); wsOpen(); return; }
        N.tries++; N.info = 'центр не найден в этой сети Wi-Fi';
        emit('link');
        timer = setTimeout(wsOpen, 3000);
      });
      return;
    }
    if (findNow || (fails >= N.findAfter && fails % N.findAfter === 0 && canFind())) {
      // П17: центр пропал (или уступил) — найти новый в сети
      findNow = false;
      N.info = 'ищу центр в сети Wi-Fi…';
      emit('link');
      var was = N.url;
      find(function (u) {
        if (stopped || N.url !== was) return;
        if (u && u !== was) { N.url = u; emit('moved', u); }
        if (!u) fails++;
        openWs();
      });
      return;
    }
    openWs();
  }
  function openWs() {
    var opened = false;
    try { ws = new WebSocket(N.url); } catch (e) { N.tries++; N.info = 'неверный адрес центра'; emit('link'); retry(); return; }
    ws.onopen = function () {
      opened = true;
      wait = 1000;
      fails = 0;
      ws.send(helloText());
    };
    ws.onmessage = function (e) { onText(e.data); };
    ws.onclose = function () {
      ws = null; ready = null;
      if (!opened) { N.tries++; fails++; N.info = 'центр не отвечает'; } else N.info = 'связь прервалась — переподключение';
      status(false);
      emit('link');
      retry();
    };
    ws.onerror = function () { /* дальше будет onclose */ };
  }
  function retry() {
    if (stopped) return;
    timer = setTimeout(wsOpen, wait);
    wait = Math.min(wait * 2, 4000);
  }

  /* ---------- общее ---------- */
  function start(url, hello, from) {
    if (url !== N.url) { N.tries = 0; N.info = ''; }
    N.url = url;
    N.hello = hello;
    if (from) { N.epoch = from.epoch || null; N.seq = from.seq || 0; }
    stopped = false;
    if (plugin) {
      var h = JSON.parse(helloText());
      plugin.connect({ url: url, hello: JSON.stringify(h) }).catch(function (e) { emit('error', e.message || String(e)); });
      drain();
      return;
    }
    if (ws) { try { ws.close(); } catch (e) { /* уже */ } }
    else wsOpen();
  }
  function stop() {
    stopped = true;
    N.url = null;
    clearTimeout(timer);
    if (plugin) plugin.disconnect();
    else if (ws) { var w = ws; ws = null; w.onclose = null; w.close(); }
    outbox = []; sent = []; ready = null;
    status(false);
  }
  function setHello(hello) {
    N.hello = hello;
    if (stopped) return;
    if (plugin) plugin.setHello({ hello: helloText() });
    else if (ws && ws.readyState === 1) ws.send(helloText());
  }
  function send(o) {
    if (N.act && N.strict && ACT_T.test(o.t) && !(ws && ready === ws && ws.readyState === 1)) { emit('lost', N.act); return; }   // ЦУ-1
    o = actMark(o);
    if (plugin) { plugin.send({ text: JSON.stringify(o) }); return; }
    var up = ws && ready === ws && ws.readyState === 1;
    if (o.t === 'scr') { if (up && ws.bufferedAmount < 65536) ws.send(JSON.stringify(o)); return; }   // ЦУ-2: копия экрана — только сейчас; связь не успевает — пропустить
    if (/^(msg|set|timer|unclaim)$/.test(o.t)) {
      var t = JSON.stringify(Object.assign({}, o, { cs: CS, cn: ++CN }));
      if (up) ws.send(t);
      if (!up || rel) { sent.push({ cn: CN, text: t }); if (sent.length > 2000) sent.shift(); }
      return;
    }
    if (up) ws.send(JSON.stringify(o));
    else if (!/^(live|ping|claim)$/.test(o.t)) { outbox.push(JSON.stringify(o)); if (outbox.length > 2000) outbox.shift(); }   // живое — только сейчас
  }

  var pending = {}, claimN = 0;
  /* Спросить центр «можно ли взять». Нет связи — {ok:false, reason:'offline'} (решение автора: ждать связи). */
  function claim(o) {
    return new Promise(function (ok) {
      if (!N.up) { ok({ ok: false, reason: 'offline' }); return; }
      var id = 'c' + Date.now().toString(36) + (++claimN);
      var msg = Object.assign({ t: 'claim', id: id }, o);
      pending[id] = { ok: ok, t: setTimeout(function () {
        delete pending[id];
        // В4: ответ не дошёл, а центр мог уже посчитать код взятым — вернуть (иначе «уже использован» после «нет связи»)
        if (!o.voice && !(o.sign > 1)) send({ t: 'unclaim', id: id });
        ok({ ok: false, reason: 'offline' });
      }, 5000) };
      send(msg);
    });
  }

  if (plugin) {
    plugin.addListener('text', function (e) {
      if (e.idx < nativeIdx) return;
      // П19: пропуск номера (сообщение не дошло до страницы) — забрать пропущенное из буфера службы по порядку
      if (nativeIdx > 0 && e.idx > nativeIdx) { drain(); return; }
      nativeIdx = e.idx + 1;
      onText(e.text);
    });
    plugin.addListener('scr', function (e) { onText(e.text); });   // ЦУ-2: копии экранов — мимо буфера службы
    plugin.addListener('status', function (e) {
      if (!e.up) { N.info = e.info || ''; N.tries++; status(false); }
      else if (/^ws:\/\//.test(e.info || '') && e.info !== N.url) { N.url = e.info; emit('moved', e.info); }
      emit('link');
    });
    // пока страница спала, служба копила сообщения — забираем
    var draining = false, drainAgain = false;
    var drain = function () {
      if (draining) { drainAgain = true; return; }
      draining = true;
      var from = nativeIdx;
      plugin.drain({ from: from }).then(function (r) {
        draining = false;
        var items = r.items || [], next = r.next || 0, first = next - items.length;
        // пока шёл запрос, часть уже пришла событиями — их не повторять
        items.forEach(function (t, i) { if (first + i >= nativeIdx) { nativeIdx = first + i + 1; onText(t); } });
        nativeIdx = Math.max(nativeIdx, next);
        if (drainAgain) { drainAgain = false; drain(); }
      }).catch(function () { draining = false; /* служба ещё не готова */ });
    };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) drain(); });
  } else {
    var drain = function () {};
  }
  setInterval(function () {
    if (!N.up) return;
    if (plugin) plugin.status().then(function (s) { if (!s.up) status(false); }).catch(function () {});
    send({ t: 'ping' });
  }, 20000);
})();
