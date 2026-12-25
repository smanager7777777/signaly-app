/* СИГНАЛЫ — П49: «Новые голоса» — свои голосовые команды со звуком (просьба автора для показа движка; правил игры не касается).
   Пульт мастера («ГОЛОСА» → «НОВЫЕ ГОЛОСА»): «+ ДОБАВИТЬ КОМАНДУ» — аудиофайл с телефона, фраза активации и фраза отмены;
   нажатие на команду — изменить или «УДАЛИТЬ КОМАНДУ». Команда действует на всех телефонах игровой сети: список фраз —
   общее состояние центра (vox = [{id, name, on, off, loop, show, v, size, type, sum}]). Звуки и список хранятся на каждом телефоне (IndexedDB «sg-vox»).
   Телефон, который услышал фразу активации, сразу играет звук и показывает сбой (на экране — обе фразы); фраза отмены
   останавливает звук и сбой; П52 (Т84-24 б): есть фраза отмены — звук по кругу, пока её не скажут (или «Стоп на всех»;
   прервали — включается снова, замок у центра продлевается). П51: фразы отмены нет — сбой всегда снимается сам после одного
   воспроизведения (и когда звука нет, он не запустился или его прервали). Фразы слушает тот же голос (Vosk в службе, P.voiceCode);
   у персонажа без функции «Голос» на время команд микрофон слушает и в фоне (П50, Т82-8 в). П50 (Т82-7, Т82-13 а): звук —
   только у первого услышавшего (замок voxplay:<id>), пульт — «звук у N из M телефонов» (voxhave:<телефон>). Пульт: «СТОП НА ВСЕХ».
   П53 (06, 948; Т87-11 а, Т87-14 а): у команды loop — по кругу до фразы отмены или один раз (даже если фраза отмены есть), show —
   показывать ли фразы на экране сбоя; звук — до 20 МБ. Звук идёт частями по CH байт живым потоком центра (в журнал и файл центра
   не попадает): телефон, у которого звука нет, просит у мастера {k: 'vox-need', ids: [{id, v, miss}]}; мастер шлёт часть
   {k: 'vox-part', id, v, n, i, b64} сразу всем, кому она нужна, и следующую — когда они ответили {k: 'vox-ack'} (не ответил три раза —
   пропускается, попросит сам). Собрал все — сверка суммы (sum, CRC-32); части не идут 8 с — просит недостающие. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  var MAX = 20 * 1024 * 1024, CH = 128 * 1024;   // предел звука и размер части
  var list = [], have = {}, urls = {}, ready = false;

  /* ---------- хранилище (на каждом телефоне) ---------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, fail) {
      if (!window.indexedDB) { fail(new Error('нет IndexedDB')); return; }
      var r = indexedDB.open('sg-vox' + (window.SG_SLOT ? '-' + window.SG_SLOT : ''), 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { fail(r.error); };
    });
    return dbp;
  }
  function op(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, fail) {
        var t = d.transaction('kv', mode), st = t.objectStore('kv'), out = fn(st);
        t.oncomplete = function () { ok(out && 'result' in out ? out.result : undefined); };
        t.onerror = function () { fail(t.error); };
      });
    });
  }
  function dget(k) { return op('readonly', function (s) { return s.get(k); }); }
  function dput(k, v) { return op('readwrite', function (s) { s.put(v, k); }); }
  function ddel(k) { return op('readwrite', function (s) { s.delete(k); }); }

  function blobToB64(blob) {
    return new Promise(function (ok, fail) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).replace(/^data:[^,]*,/, '')); };
      r.onerror = function () { fail(r.error); };
      r.readAsDataURL(blob);
    });
  }
  function keep(id, v, blob) {
    if (urls[id]) URL.revokeObjectURL(urls[id]);
    urls[id] = URL.createObjectURL(blob);
    have[id] = v;
    setTimeout(report, 50);
    return dput('a:' + id, { v: v, blob: blob });
  }
  /* П50 (Т82-13 а): какие звуки есть на этом телефоне — центру (voxhave:<телефон> = {id: версия}); пульт: «звук у N из M» */
  function report() {
    if (!Net.url || !Net.up || !P.state || !P.state.dev) return;
    var o = {}, k = (P.state.masterDev ? 'voxm:' : 'voxhave:') + P.state.dev;   // ЦУ-1: voxm — у какого пульта есть звук (раздаёт один)
    Object.keys(have).forEach(function (id) { o[id] = have[id]; });
    if (JSON.stringify((Net.state || {})[k] || {}) !== JSON.stringify(o)) Net.set(k, o);
  }
  function drop(id) {
    if (urls[id]) URL.revokeObjectURL(urls[id]);
    delete urls[id]; delete have[id];
    setTimeout(report, 50);
    return ddel('a:' + id).catch(function () {});
  }

  function norm(x) {
    return { id: String(x.id || ''), name: String(x.name || ''), on: String(x.on || '').trim(), off: String(x.off || '').trim(), v: +x.v || 0, size: +x.size || 0, type: String(x.type || ''), sum: +x.sum || 0,
      loop: String(x.off || '').trim() ? x.loop == null || !!x.loop : false, show: x.show == null || !!x.show };
  }
  /* список из центра (или свой, пока сети нет) → звуки, которых нет, попросить у мастера */
  function setList(l, save) {
    list = (Array.isArray(l) ? l : []).map(norm).filter(function (x) { return x.id && x.on; });
    Object.keys(have).forEach(function (id) { if (!list.some(function (x) { return x.id === id; })) drop(id); });
    if (save !== false) dput('list', list).catch(function () {});
    if (P.voiceSync) P.voiceSync();
    ask();
  }
  /* ---------- П53: звук частями ---------- */
  function b64ToU8(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  var crcT = null;
  function crc(u, c) {   // CRC-32; c — сумма предыдущих частей
    var i, k, x;
    if (!crcT) { crcT = new Uint32Array(256); for (i = 0; i < 256; i++) { x = i; for (k = 0; k < 8; k++) x = x & 1 ? (x >>> 1) ^ 0xEDB88320 : x >>> 1; crcT[i] = x >>> 0; } }
    c = ~(c || 0);
    for (i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  function live(to, body) { Net.send({ t: 'live', to: to, body: body }); }
  /* приём: каких звуков (частей) нет — попросить у мастера; повтор — если части не идут 8 с */
  var rx = {}, askAt = 0;
  function ask(late) {
    if (!P.state || !Net.url || !Net.up) return;   // ЦУ-1: и пульты — друг у друга: команду, добавленную на ноутбуке, раздаст и телефон
    Object.keys(rx).forEach(function (id) { if (!list.some(function (x) { return x.id === id && x.v === rx[id].v; })) delete rx[id]; });
    var t = Date.now(), miss = list.filter(function (x) { return have[x.id] !== x.v && !(late && rx[x.id] && t - rx[x.id].at < 8000); }).map(function (x) {
      var r = rx[x.id], o = { id: x.id, v: x.v };
      if (r) { o.miss = []; for (var i = 0; i < r.n; i++) if (!r.p[i]) o.miss.push(i); }
      return o;
    });
    if (!miss.length || (late && t - askAt < 8000)) return;
    askAt = t;
    live(['role:master'], { k: 'vox-need', ids: miss });
  }
  setInterval(function () { if (ready) ask(true); }, 3000);
  function part(b, dev) {
    var x = list.filter(function (c) { return c.id === b.id; })[0], n = +b.n || 0, i = +b.i;
    if (!x || x.v !== +b.v || !(i >= 0 && i < n)) return;
    if (dev) live(['dev:' + dev], { k: 'vox-ack', id: b.id, v: x.v, i: i });
    if (have[x.id] === x.v) return;
    var r = rx[x.id];
    if (!r || r.v !== x.v || r.n !== n) r = rx[x.id] = { v: x.v, n: n, p: [], c: 0, at: 0 };
    r.at = Date.now();
    if (!r.p[i]) { r.p[i] = b64ToU8(b.b64 || ''); r.c++; }
    if (r.c < n) return;
    delete rx[x.id];
    var sum = 0;
    r.p.forEach(function (u) { sum = crc(u, sum); });
    if (x.sum && sum !== x.sum) { askAt = 0; return; }   // испорчен — попросить заново
    keep(x.id, x.v, new Blob(r.p, { type: x.type || 'audio/mpeg' })).catch(function () {});
  }
  /* отдача (мастер): want[<звук>] = {v, n, blob, need: {<телефон>: {<номер части>: 1}}, miss: {<телефон>: сколько раз не ответил}} */
  var want = {}, sending = null, startT = 0;
  /* ЦУ-1: звук есть у двух пультов — раздаёт телефон мастера, ноутбук — только если телефона с этим звуком нет в сети */
  function otherGives(id, v) {
    return !!window.SG_DESK && (Net.peers || []).some(function (p) { return p.role === 'master' && p.online && p.dev !== myDev() && +(((Net.state || {})['voxm:' + p.dev] || {})[id]) === v; });
  }
  function need(b, dev) {
    if (!dev) return;
    (b.ids || []).forEach(function (q) {
      var x = list.filter(function (c) { return c.id === q.id; })[0];
      if (!x || x.v !== +q.v || have[x.id] !== x.v || otherGives(x.id, x.v)) return;
      dget('a:' + x.id).then(function (a) {
        if (!a || !a.blob || a.v !== x.v) return;
        var w = want[x.id], n = Math.max(1, Math.ceil(a.blob.size / CH)), o = {};
        if (!w || w.v !== x.v) w = want[x.id] = { id: x.id, v: x.v, n: n, blob: a.blob, need: {}, miss: {} };
        if (Array.isArray(q.miss) && q.miss.length) q.miss.forEach(function (i) { if (i >= 0 && i < n) o[i] = 1; });
        else for (var i = 0; i < n; i++) o[i] = 1;
        w.need[dev] = o; w.miss[dev] = 0;
        clearTimeout(startT);
        startT = setTimeout(pump, 300);   // телефоны просят почти вместе — часть уйдёт сразу всем
        progress();
      }).catch(function () {});
    });
  }
  function pump() {
    if (sending) return;
    var id = Object.keys(want)[0], w = want[id];
    if (!w) return;
    var i = -1, devs = [];
    Object.keys(w.need).forEach(function (d) {
      var l = Object.keys(w.need[d]);
      if (!l.length) { delete w.need[d]; return; }
      var f = Math.min.apply(null, l.map(Number));
      if (i < 0 || f < i) i = f;
    });
    if (i < 0 || !Net.url || !Net.up || !list.some(function (x) { return x.id === id && x.v === w.v; })) { delete want[id]; progress(); if (i < 0) pump(); return; }
    devs = Object.keys(w.need).filter(function (d) { return w.need[d][i]; });
    var me = sending = { id: id, v: w.v, i: i, wait: {}, timer: 0 };
    devs.forEach(function (d) { me.wait[d] = 1; });
    blobToB64(w.blob.slice(i * CH, (i + 1) * CH)).then(function (s) {
      if (sending !== me) return;
      live(devs.map(function (d) { return 'dev:' + d; }), { k: 'vox-part', id: id, v: w.v, n: w.n, i: i, b64: s });
      me.timer = setTimeout(function () {   // кто-то не ответил: дальше без ожидания; три раза подряд — пропустить телефон
        Object.keys(me.wait).forEach(function (d) { w.miss[d] = (w.miss[d] || 0) + 1; if (w.miss[d] >= 3) delete w.need[d]; });
        next(me);
      }, 4000);
    }).catch(function () { delete want[id]; next(me); });
  }
  function next(me) {
    if (sending !== me) return;
    clearTimeout(me.timer);
    sending = null;
    progress();
    setTimeout(pump, 0);
  }
  function ack(b, dev) {
    var w = want[b.id];
    if (!w || w.v !== +b.v || !dev) return;
    if (w.need[dev]) delete w.need[dev][b.i];
    w.miss[dev] = 0;
    if (!sending || sending.id !== b.id || sending.i !== +b.i) return;
    delete sending.wait[dev];
    if (!Object.keys(sending.wait).length) next(sending);
  }
  Net.on('live', function (o) {
    var b = o.body || {}, dev = o.from && o.from.dev, ms = P.state && P.state.masterDev;
    if (b.k === 'vox-part') part(b, dev);
    else if (b.k === 'vox-need' && ms) need(b, dev);
    else if (b.k === 'vox-ack' && ms) ack(b, dev);
  });
  function load() {
    return dget('list').then(function (l) {
      list = (Array.isArray(l) ? l : []).map(norm);
      return Promise.all(list.map(function (x) {
        return dget('a:' + x.id).then(function (a) { if (a && a.blob) { urls[x.id] = URL.createObjectURL(a.blob); have[x.id] = a.v; } });
      }));
    }).catch(function () {}).then(function () {
      ready = true;
      var N = Net.state || {};
      if (Array.isArray(N.vox)) setList(N.vox); else if (P.voiceSync) P.voiceSync();
    });
  }
  P.voxList = function () { return list.slice(); };
  P.voxHave = function (id) { return have[id] || 0; };

  /* ---------- сеть ---------- */
  Net.on('state', function (k, v) { if (k === 'vox' && ready) setList(v); });
  Net.on('welcome', function () {
    if (!ready) return;
    var N = Net.state || {};
    // мастер — источник команд: у центра их нет или другие (центр перезапущен) — отдать свои
    if (P.state && P.state.masterDev) {
      setTimeout(report, 300);
      if (window.SG_DESK) { setList(N.vox || list); return; }   // ЦУ-1: источник команд — телефон мастера
    }
    if (P.state && P.state.masterDev) { if (list.length && JSON.stringify(N.vox || []) !== JSON.stringify(list)) Net.set('vox', list); return; }
    setList(N.vox || list);
    setTimeout(report, 300);
  });
  /* П50 (Т82-7; 06 — свой ответ, `app/05`, П-143): фраза играет только у первого услышавшего — замок voxplay:<id> = {on, dev, at};
     пока он стоит (сбой не снят), другие телефоны фразу активации не включают; фраза отмены, услышанная любым, снимает замок;
     два телефона услышали почти вместе — играет тот, чья запись у центра последняя. Замок старше LOCK_MS не держит. */
  var LOCK_MS = 5 * 60000;
  function lockOf(id) { var v = (Net.state || {})['voxplay:' + id]; return v && v.on && Net.now() - (+v.at || 0) < LOCK_MS ? v : null; }
  function myDev() { return (P.state && P.state.dev) || ''; }
  Net.on('state', function (k, v) {
    var m = /^voxplay:(.+)$/.exec(k);
    if (!m || !cur || cur.id !== m[1]) return;
    if (!v || !v.on || v.dev !== myDev()) stop(cur.id, true);
  });
  Net.on('msg', function (o) {
    if (o.kind === 'voxstop') stop('');
  });

  /* ---------- голос: фразы и срабатывание ---------- */
  /* фразы для распознавания (voice.js: в грамматику вместе с фразами кодов) */
  P.voxPhrases = function () {
    if (!P.acc() || !list.length) return [];
    var out = [];
    list.forEach(function (x) {
      var on = SG.voiceNorm(x.on), off = SG.voiceNorm(x.off);
      // max и every — 0: срабатывает у каждого услышавшего, без центра (повтор той же фразы — пауза здесь, P.voxHeard)
      if (on) out.push({ id: 'vox:' + x.id + ':on', text: on, max: 0, every: 0, net: [], mine: true });
      if (off && off !== on) out.push({ id: 'vox:' + x.id + ':off', text: off, max: 0, every: 0, net: [], mine: true });
    });
    return out;
  };
  /* услышано (P.voiceCode): 'vox:<id>:on' / ':off' */
  P.voxHeard = function (code) {
    var m = /^vox:(.+):(on|off)$/.exec(String(code));
    if (!m) return false;
    var x = list.filter(function (c) { return c.id === m[1]; })[0];
    if (!x) return false;
    var t = Date.now();
    if (m[2] === 'on' && cur && cur.id === x.id && t - cur.at < 3000) return true;   // та же фраза распознана дважды подряд
    var net = Net.url && Net.up, lk = lockOf(x.id);
    if (m[2] === 'on') {
      if (net && lk && lk.dev !== myDev()) return true;   // играет у другого — здесь не включать
      fire(x);
      if (net) Net.set('voxplay:' + x.id, { on: true, dev: myDev(), at: Net.now() });
    } else {
      stop(x.id);
      if (net && lk) Net.set('voxplay:' + x.id, { on: false, dev: lk.dev, at: Net.now() });   // отмена услышана — снять у всех
    }
    return true;
  };

  var cur = null;   // {id, audio}
  function fire(x) {
    stop('');
    var lay = document.getElementById('vox-lay');
    if (!lay) {
      lay = document.createElement('div');
      lay.id = 'vox-lay';
      lay.innerHTML = '<div class="vox-noise"></div><div class="vox-box"><p class="vox-t"></p><p class="vox-n"></p><p class="vox-on"></p><p class="vox-off"></p><p class="vox-miss hint" hidden>Звук ещё не получен.</p></div>';
      document.body.appendChild(lay);
    }
    lay.querySelector('.vox-t').textContent = 'СБОЙ';
    lay.querySelector('.vox-n').textContent = x.name || '';
    lay.querySelector('.vox-on').textContent = 'Активация: «' + x.on + '»';
    lay.querySelector('.vox-off').textContent = x.off ? 'Отмена: «' + x.off + '»' : 'Прекратится само';
    lay.querySelector('.vox-on').hidden = lay.querySelector('.vox-off').hidden = !x.show;   // П53 (06, 948 (2))
    lay.querySelector('.vox-miss').hidden = !!urls[x.id];
    lay.classList.add('on');
    document.body.classList.add('vox-on');
    if (P.glitch) P.glitch();
    if (navigator.vibrate) navigator.vibrate([60, 40, 60, 40, 300]);
    cur = { id: x.id, audio: null, at: Date.now(), timer: 0 };
    var me = cur;
    /* П51: не по кругу (П53) — один раз сыграло и сбой снят; звука нет или он не играет — через sec секунд */
    function selfStop(sec) {
      if (x.loop) return;
      clearTimeout(me.timer);
      me.timer = setTimeout(function () { if (cur === me) stop(''); }, sec * 1000);
    }
    selfStop(4);
    if (urls[x.id]) {
      var a = new Audio(urls[x.id]);
      a.volume = 1;
      a.loop = x.loop;   // П52, П53: по кругу до фразы отмены или один раз
      a.addEventListener('ended', function () { if (cur && cur.audio === a) stop(''); });
      cur.audio = a;
      a.addEventListener('playing', function () { selfStop((isFinite(a.duration) && a.duration > 0 ? a.duration - a.currentTime : 300) + 1); });
      a.addEventListener('durationchange', function () { if (!a.paused && isFinite(a.duration)) selfStop(a.duration - a.currentTime + 1); });
      a.addEventListener('pause', function () {
        if (cur !== me || a.ended) return;
        if (!x.loop) { selfStop(2); return; }   // прервали (другой звук, экран) — не висит
        setTimeout(function () { if (cur === me && a.paused) { var r = a.play(); if (r && r.catch) r.catch(function () {}); } }, 1500);
      });
      a.addEventListener('error', function () { selfStop(2); });
      if (P.audioTrack) P.audioTrack(a);
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () { /* нет разрешения на звук без нажатия — сбой остаётся */ });
    }
    // П52: замок старше LOCK_MS не держит — пока звук идёт (по кругу или длинный), продлевать свой
    me.lock = setInterval(function () { var v = lockOf(x.id); if (cur === me && Net.url && Net.up && v && v.dev === myDev()) Net.set('voxplay:' + x.id, { on: true, dev: myDev(), at: Net.now() }); }, 60000);
    if (P.hook) P.hook('vox', x.id, 'on');
  }
  function stop(id, quiet) {
    if (!cur || (id && cur.id !== id)) return;
    var was = cur;
    cur = null;
    clearTimeout(was.timer);
    clearInterval(was.lock);
    var lk = !quiet && Net.url && Net.up ? lockOf(was.id) : null;   // свой замок — снять (кончился звук, отмена, «Стоп на всех»)
    if (lk && lk.dev === myDev()) Net.set('voxplay:' + was.id, { on: false, dev: lk.dev, at: Net.now() });
    if (was.audio) { try { was.audio.pause(); was.audio.currentTime = 0; } catch (e) { /* уже */ } }
    var lay = document.getElementById('vox-lay');
    if (lay) lay.classList.remove('on');
    document.body.classList.remove('vox-on');
    if (P.hook) P.hook('vox', was.id, 'off');
  }
  P.voxDrop = drop;   // для проверок: звука «нет» — телефон попросит его у мастера (P.voxResync)
  P.voxResync = function () { setList((Net.state || {}).vox || list); };
  P.voxStat = function () { return { list: list.length, have: Object.keys(have).length, on: cur ? cur.id : '', playing: !!(cur && cur.audio && !cur.audio.paused) }; };
  P.voxStop = stop;

  /* ---------- пульт мастера ---------- */
  function save(next) {
    list = next.map(norm);
    return dput('list', list).then(function () { if (Net.url) Net.set('vox', list); if (P.voiceSync) P.voiceSync(); });
  }
  function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ'; }
  function edit(x, U) {
    var isNew = !x, file = null;
    x = x ? norm(x) : { id: SG.uid('vx'), name: '', on: '', off: '', v: 0, size: 0, type: '' };
    var box = U.h('div', { class: 'vox-form' });
    function field(label, key, ph) {
      var inp = U.h('input', { type: 'text', class: 'cin vox-' + key, value: x[key], placeholder: ph || '', autocomplete: 'off' });
      inp.addEventListener('input', function () { x[key] = inp.value; });
      box.appendChild(U.h('label', { class: 'field' }, label, inp));
    }
    field('Название (для мастера)', 'name', 'например: сирена');
    var fi = U.h('input', { type: 'file', accept: 'audio/*,.mp3,.ogg,.wav,.m4a', class: 'vox-file' });
    var fn = U.h('p', { class: 'hint vox-fname', text: x.size ? 'Сейчас: звук ' + sizeText(x.size) + ' (выберите другой, чтобы заменить)' : 'Файл не выбран' });
    fi.addEventListener('change', function () {
      file = fi.files && fi.files[0] || null;
      fn.textContent = file ? file.name + ' · ' + sizeText(file.size) + (file.size > MAX ? ' — СЛИШКОМ БОЛЬШОЙ (до 20 МБ)' : '') : 'Файл не выбран';
    });
    box.appendChild(U.h('label', { class: 'field' }, 'Аудиофайл на телефоне', fi));
    box.appendChild(fn);
    field('Фраза активации', 'on', 'что сказать, чтобы включить');
    field('Фраза отмены (необязательно)', 'off', 'что сказать, чтобы остановить');
    /* П53 (06, 948; Т87-14 а): один раз или по кругу; показывать ли фразы. Не трогали галочку — по кругу, если есть фраза отмены */
    var lc = U.h('input', { type: 'checkbox', class: 'vox-loop' }), sc = U.h('input', { type: 'checkbox', class: 'vox-show' }), own = !!x.off;
    function loopSync() { var off = !!String(x.off || '').trim(); lc.disabled = !off; lc.checked = off && (own ? !!x.loop : true); }
    if (isNew) x.show = true;
    sc.checked = x.show;
    lc.addEventListener('change', function () { own = true; x.loop = lc.checked; });
    sc.addEventListener('change', function () { x.show = sc.checked; });
    box.querySelector('input.vox-off').addEventListener('input', loopSync);
    loopSync();
    box.appendChild(U.h('label', { class: 'field chk' }, lc, 'Повторять по кругу, пока не скажут фразу отмены (иначе — один раз)'));
    box.appendChild(U.h('label', { class: 'field chk' }, sc, 'Показывать фразы на экране во время сбоя'));
    box.appendChild(U.h('p', { class: 'hint', text: 'Фразы — обычными словами, по-русски. Команда уйдёт на все телефоны сети (и на те, что подключатся позже).' }));
    var btns = [{ label: 'СОХРАНИТЬ', keep: true, fn: function () {
      x.on = String(x.on || '').trim(); x.off = String(x.off || '').trim();
      var err = !SG.voiceNorm(x.on) ? 'Нужна фраза активации.' : x.off && SG.voiceNorm(x.off) === SG.voiceNorm(x.on) ? 'Фраза отмены должна отличаться от фразы активации.' :
        isNew && !file ? 'Выберите аудиофайл.' : file && file.size > MAX ? 'Файл больше 20 МБ — выберите покороче или сожмите.' : '';
      if (err) { P.sound('err'); fn.textContent = err; return; }
      x.loop = !!x.off && lc.checked;
      P.closeTop();
      var go = Promise.resolve();
      if (file) {
        x.v = Date.now(); x.size = file.size; x.type = file.type || 'audio/mpeg';
        // звук телефоны попросят сами, как увидят команду в списке (П53: частями)
        go = new Response(file).arrayBuffer().then(function (ab) { x.sum = crc(new Uint8Array(ab), 0); return keep(x.id, x.v, file); });
      }
      go.then(function () {
        var next = list.filter(function (c) { return c.id !== x.id; }).concat([x]);
        if (!isNew) next = list.map(function (c) { return c.id === x.id ? x : c; });
        return save(next);
      }).then(function () { P.sound('ok'); U.render(); }).catch(function (e) { P.dialog({ title: 'НЕ СОХРАНЕНО', warn: true, text: String(e && e.message || e) }); });
    } }];
    if (!isNew) btns.push({ label: 'УДАЛИТЬ КОМАНДУ', cls: 'dim', keep: true, fn: function () {
      P.closeTop();
      P.dialog({ title: 'УДАЛИТЬ КОМАНДУ?', text: '«' + (x.name || x.on) + '» пропадёт со всех телефонов.', buttons: [
        { label: 'Удалить', fn: function () { drop(x.id).then(function () { return save(list.filter(function (c) { return c.id !== x.id; })); }).then(function () { U.render(); }); } },
        { label: 'Отмена', cls: 'dim' }] });
    } });
    btns.push({ label: 'ОТМЕНА', cls: 'dim' });
    P.dialog({ title: isNew ? 'НОВАЯ КОМАНДА' : 'КОМАНДА', cls: 'vox-dlg', html: box, buttons: btns });
  }
  P.voxEdit = function (id, U) { edit(id ? list.filter(function (c) { return c.id === id; })[0] : null, U); };
  /* П50 (Т82-13 а): у скольких телефонов в сети (кроме мастера) уже есть звук этой версии */
  function spread(x) {
    var N = Net.state || {}, ph = (Net.peers || []).filter(function (p) { return p.online && p.dev && p.dev !== myDev() && p.role !== 'terminal' && p.role !== 'master'; });
    if (!ph.length) return '';
    var n = ph.filter(function (p) { var hv = N['voxhave:' + p.dev]; return hv && +hv[x.id] === +x.v; }).length;
    return ' · звук у ' + n + ' из ' + ph.length + ' телефонов';
  }
  P.voxSpread = spread;
  /* П53 (Т87-11 а): полоса рассылки у команды — доля полученных частей у тех, кто ещё получает; без перерисовки вкладки */
  function sentShare(id) {
    var w = want[id], ds = w ? Object.keys(w.need) : [];
    if (!ds.length) return -1;
    return ds.reduce(function (s, d) { return s + 1 - Object.keys(w.need[d]).length / w.n; }, 0) / ds.length;
  }
  function subText(x) {
    return '«' + x.on + '»' + (x.off ? ' / «' + x.off + '»' : '') + ' · ' + (x.loop ? 'по кругу' : 'один раз') + (x.show ? '' : ', фразы скрыты') + ' · ' + (have[x.id] === x.v ? sizeText(x.size) : 'звука нет') + spread(x);
  }
  var progT = 0;
  function progress() {
    if (progT) return;
    progT = setTimeout(function () {
      progT = 0;
      Array.prototype.forEach.call(document.querySelectorAll('.vox-row[data-vox]'), function (r) {
        var x = list.filter(function (c) { return c.id === r.getAttribute('data-vox'); })[0], p = x ? sentShare(x.id) : -1, b = r.querySelector('.vox-bar');
        if (!x || !b) return;
        r.querySelector('.vox-sub').textContent = subText(x);
        b.hidden = p < 0;
        b.firstChild.style.width = Math.round(Math.max(0, p) * 100) + '%';
      });
    }, 200);
  }
  Net.on('state', function (k) { if (/^voxhave:/.test(k)) progress(); });
  P.voxCard = function (U) {
    var rows = list.map(function (x) {
      return U.h('button', { class: 'vox-row', 'data-vox': x.id, on: { click: function () { edit(x, U); } } },
        U.h('b', { text: x.name || x.on }), U.h('span', { class: 'vox-sub', text: subText(x) }), U.h('i', { class: 'vox-bar', hidden: true }, U.h('b', {})));
    });
    setTimeout(progress, 0);
    return U.card('НОВЫЕ ГОЛОСА',
      U.h('p', { class: 'hint', text: 'Свои голосовые команды: телефон, который услышал фразу активации, играет звук и показывает сбой; фраза отмены — стоп. Звук — один раз или по кругу, как отмечено у команды. Команды и звуки (до 20 МБ) уходят на все телефоны сети сами.' }),
      rows.length ? U.h('div', { class: 'vox-list' }, rows) : U.h('p', { class: 'hint', text: 'Команд пока нет.' }),
      U.h('div', { class: 'row2' },
        U.btn('+ Добавить команду', function () { edit(null, U); }),
        U.btn('Стоп на всех', function () { if (!U.need()) return; Net.msg(['all'], 'voxstop', {}); stop(''); }, 'dim')));
  };

  load();
})();
