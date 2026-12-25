/* СИГНАЛЫ — приложение игрока. Нужны JSZip, jsQR, logic.js (window.SG). */
(function () {
  'use strict';
  var SG = window.SG;
  var $ = function (id) { return document.getElementById(id); };
  var preview = /[#&]preview\b/.test(location.hash) || window.name === 'sg-preview';

  var game = null;      // game.json
  var urls = {};        // имя файла → object URL
  var state = null;     // {account, chapter, chapterAt, dev, masterDev, net: {url, epoch, seq}, byAccount: {id: {...}}}
  var Net = window.SGNet;
  /* Общее для остальных файлов приложения (feat.js, chat.js, apps.js, master.js). */
  var P = window.SGP = { hooks: {} };
  function hook(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    (P.hooks[name] || []).forEach(function (fn) { try { fn.apply(null, args); } catch (e) { console.error(e); } });
  }
  P.on = function (name, fn) { (P.hooks[name] = P.hooks[name] || []).push(fn); };
  P.hook = function () { hook.apply(null, arguments); };   // П16: другие файлы сообщают о событиях (встряхнули, снимок)

  /* ---------- хранилище (IndexedDB; в предпросмотре — память) ---------- */
  // П24: стенд «телефонов» в Chrome (stand.html) — у каждого «телефона» своё хранилище (SG_SLOT)
  var SLOT = window.SG_SLOT ? '-' + window.SG_SLOT : '';
  var DB = 'signaly-player' + SLOT;
  var mem = {};
  function db() {
    return new Promise(function (ok, fail) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { fail(r.error); };
    });
  }
  function get(key) {
    if (preview) return Promise.resolve(mem[key]);
    return db().then(function (d) {
      return new Promise(function (ok, fail) {
        var q = d.transaction('kv').objectStore('kv').get(key);
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { fail(q.error); };
      });
    });
  }
  function put(key, value) {
    if (preview) { mem[key] = value; return Promise.resolve(); }
    return db().then(function (d) {
      return new Promise(function (ok, fail) {
        var t = d.transaction('kv', 'readwrite');
        t.objectStore('kv').put(value, key);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { fail(t.error); };
      });
    });
  }
  function save() { return put('state', state); }

  function acc() { return state && game && state.account ? SG.byId(game.accounts, state.account) : null; }   // П25: и до загрузки пакета (таймеры механик)
  function mine() {
    var id = state.account;
    if (!state.byAccount[id]) state.byAccount[id] = { unlocked: [], seen: [] };
    var m = state.byAccount[id];
    ['counts', 'mods', 'appUses', 'chatSeen', 'pendingSign', 'storyRead', 'storyAt', 'storyRem', 'storyT', 'flashSeen', 'docAt', 'revealed', 'invAt', 'invGone', 'invGot', 'tabOpen', 'tabAt', 'tabTold'].forEach(function (k) { if (!m[k] || typeof m[k] !== 'object') m[k] = {}; });
    ['apps', 'chat', 'notes', 'photos', 'received', 'pins'].forEach(function (k) { if (!Array.isArray(m[k])) m[k] = []; });
    packNotes(m);
    return m;
  }
  /* П17: заметки из пакета (у персонажа — «notes»): появляются в «Заметках» сами; новая версия пакета обновляет
     текст, если игрок свою копию не правил. */
  function packNotes(m) {
    var a = acc();
    if (!a || !a.notes || !a.notes.length) return;
    a.notes.slice().reverse().forEach(function (pn) {
      if (m.packGone && m.packGone[pn.id]) return;   // игрок удалил
      var n = m.notes.filter(function (x) { return x.pack === pn.id; })[0];
      if (!n) m.notes.unshift({ id: SG.uid('n'), at: Date.now(), text: pn.text, pack: pn.id, packText: pn.text });
      else if (n.packText !== pn.text && n.text === n.packText) { n.text = pn.text; n.packText = pn.text; n.at = Date.now(); }
    });
  }
  function flatState() {
    var m = state.account ? mine() : { unlocked: [], received: [] };
    return { account: state.account, chapter: state.chapter, unlocked: m.unlocked, received: m.received, tabOpen: m.tabOpen || {}, mods: m.mods || {}, vars: state.vars || {}, rooms: (game && (game.rooms || []).length) ? SG.roomMap(game, Object.assign({}, state.roomSt, { chapter: { n: state.chapter, at: state.chapterAt || 0 } }), state.chapter) : {} };
  }
  function fresh() { return { account: null, chapter: 1, byAccount: {}, dev: SG.uid('d'), masterDev: false, net: null }; }
  /* «Сбросить прогресс этого телефона»: стираются аккаунт, глава и данные. Остаются номер телефона,
     адрес центра и отметка «до какого сообщения уже видели» (epoch + seq): иначе центр при входе
     в сеть присылает всю старую переписку и уведомления заново (замечание автора, build-26/36). */
  function resetPhone() {
    var old = state || {}, n = old.net || null;
    var seq = Math.max(n && n.seq || 0, Net.epoch && n && Net.epoch === n.epoch ? Net.seq : 0);
    Net.stop();
    state = fresh();
    if (old.dev) state.dev = old.dev;
    if (old.voiceAt) state.voiceAt = old.voiceAt;
    if (n && n.url) state.net = { url: n.url, epoch: n.epoch || Net.epoch || null, seq: seq };
    folder = []; zdnSub = '';
    save();
    route();
    startNet();
  }
  P.resetPhone = resetPhone;

  /* ---------- пакет ---------- */
  function usePack(data) {
    return SG.readPack(data).then(function (p) {
      Object.keys(urls).forEach(function (k) { URL.revokeObjectURL(urls[k]); });
      urls = {};
      Object.keys(p.files).forEach(function (k) { urls[k] = URL.createObjectURL(p.files[k]); });
      game = p.game;
      if (!state) state = fresh();
      if (!state.dev) state.dev = SG.uid('d');
      // П71 (345): ознакомительный пакет — сразу его персонаж; полный пакет поверх — всё сначала, вход паролем
      if (game.intro) { if (state.intro !== game.intro.acc) { state.byAccount = {}; state.chapter = 1; state.net = null; } state.intro = state.account = game.intro.acc; }
      else if (state.intro) { delete state.intro; state.account = null; state.byAccount = {}; state.chapter = 1; }
      if (state.account && !acc()) state.account = null;
      if (state.chapter > game.chapters.length) state.chapter = game.chapters.length;
      // блоки, которых больше нет в пакете, убираем из открытых
      Object.keys(state.byAccount).forEach(function (id) {
        var m = state.byAccount[id];
        m.unlocked = m.unlocked.filter(function (b) { return SG.byId(game.blocks, b); });
      });
      document.title = game.title || 'СИГНАЛЫ';
    });
  }

  function loadFile(file) {
    return usePack(file).then(function () {
      return preview ? null : put('pack', file);
    }).then(function () { return save(); }).then(route)
      .catch(function (e) { alert('Не удалось открыть пакет: ' + e.message); });
  }

  /* ---------- оформление ---------- */
  function applyTheme() {
    // тема главы + цвет персонажа (П-50): look.js; ЦУ-1: у программы на ноутбуке — своя, одна на все главы
    var t = window.SG_DESK ? window.SG_DESK.theme : P.themeNow ? P.themeNow() : (game.chapters[(state.chapter || 1) - 1] || game.chapters[0]).theme;
    $('sg-theme').textContent = SG.themeCss(t);
    document.body.classList.toggle('fx-scan', !!t.scanlines);
    document.body.classList.toggle('fx-glow', !!t.glow);
    document.body.classList.toggle('fx-flicker', !!t.flicker);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = t.bg;
  }
  function glitch() {
    if (autoMe()) return;
    var g = $('glitch');
    g.classList.remove('on'); void g.offsetWidth; g.classList.add('on');
    clearTimeout(glitch.t);
    glitch.t = setTimeout(function () { g.classList.remove('on'); }, 1500);
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  }
  /* П54 (06, 351): за персонажа играет авторежим — ни сбоев, ни звуков */
  function autoMe() { return !!(P.autoMe && P.autoMe()); }

  /* ---------- экраны ---------- */
  function show(id) {
    ['scr-boot', 'scr-login', 'scr-main'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
  }
  function route() {
    stopScan();
    stopRadio();
    if (!game) { show('scr-boot'); return; }
    applyTheme();
    $('login-logo').textContent = game.title || 'СИГНАЛЫ';
    $('login-title').textContent = game.texts.loginTitle;
    $('login-net').textContent = Net.url ? (Net.up ? '● СЕТЬ: ' : '○ НЕТ СВЯЗИ: ') + (Net.url === Net.AUTO ? 'поиск центра' : Net.url.replace(/^ws:\/\//, '')) : '';
    hook('route');
    if (!acc()) { show('scr-login'); if (state.masterDev) hook('masterHome'); return; }
    show('scr-main');
    renderBar();
    renderData();
    renderModules();
  }
  /* Шапка (П14, Т4-6 Б): строки, глава, показатели общих переменных; нажатие — окно «сводка». */
  function renderBar() {
    var hd = SG.headerFor(game, flatState());
    $('bar-name').textContent = hd.title;
    $('bar-prof').textContent = hd.sub;
    $('bar-chap').textContent = hd.chapter;
    $('bar-chap').hidden = !hd.chapter;
    var box = $('bar-vars');
    box.innerHTML = '';
    hd.items.forEach(function (it) {
      var el = document.createElement('span');
      // П15: черточки (look bar), по ширине экрана (fit), перегрузка — первая горит со сбоем (over), ниже порога — тревога (low)
      el.className = 'hv' + (it.cells ? ' hv-cells' + (it.look === 'bar' ? ' hv-bar' : '') + (it.fit ? ' hv-fit' : '') + (it.over ? ' hv-over' : '') + (it.layerOf ? ' hv-layers' : '') : '') + (it.low ? ' hv-low' : '');
      el.setAttribute('data-var', it.var);
      el.setAttribute('data-id', it.id || '');
      if (it.layerOf) el.setAttribute('data-layer', it.layer + 1);
      if (it.low && it.lowColor) el.style.setProperty('--low', it.lowColor);
      if (it.label) { var lb = document.createElement('b'); lb.textContent = it.label; el.appendChild(lb); }
      if (it.cells) {
        var cs = document.createElement('span');
        cs.className = 'cells';
        if (it.cells.length > 40) cs.className += ' dense';
        it.cells.forEach(function (on, i) { var c = document.createElement('i'); if (on) paintCell(c, it, i); cs.appendChild(c); });
        el.appendChild(cs);
      } else {
        var v = document.createElement('span');
        v.className = 'v';
        v.textContent = it.text;
        el.appendChild(v);
      }
      box.appendChild(el);
    });
    if (hd.more > 0) {
      // П19: показатели сверх «не больше N» — в окне по нажатию; здесь — «+N»
      var mo = document.createElement('span');
      mo.className = 'hv hv-more';
      mo.setAttribute('data-more', hd.more);
      mo.textContent = '+' + hd.more;
      box.appendChild(mo);
    }
    box.hidden = !hd.items.length && !hd.more;
    $('bar').classList.toggle('bar-compact', hd.size === 'compact');
    $('bar').classList.toggle('bar-large', hd.size === 'large');
    var anyInfo = !!(hd.allItems.length || hd.info.length);
    $('bar').classList.toggle('tap', anyInfo || tapActive(hd, 'who'));
    $('bar-chap').classList.toggle('tap', tapActive(hd, 'chapter'));
    renderNetDot();
  }
  /* П16: деление шкалы — обычное, перегрузка (первые overN сбоят) или по своему слою (цвет, сбой, свечение, мигание). */
  function paintCell(c, it, i) {
    var cls = 'on';
    if (!it.layerOf) { if (i < it.overN) cls += ' ov'; c.className = cls; return; }
    var k = it.layerOf[i], L = it.layers, fx = L[k] ? L[k].fx : 'fill', col = '';
    for (var j = k; j >= 0; j--) if (L[j].fx === 'color' && L[j].color) { col = L[j].color; break; }
    if (col) { c.style.background = col; c.style.borderColor = col; c.style.boxShadow = '0 0 4px ' + col; }
    if (fx === 'glitch') cls += ' ov';
    if (fx === 'blink') cls += ' bl';
    if (fx === 'glow') { var gw = Math.round(2 + 7 * (k === it.layer ? it.glow : 1)); c.style.boxShadow = '0 0 ' + gw + 'px ' + (col || 'var(--text)') + ', 0 0 ' + Math.round(gw / 2) + 'px #fff'; cls += ' gw'; }
    c.setAttribute('data-l', k + 1);
    c.className = cls;
  }
  P.headerInfo = function () {
    if (!acc()) return false;
    var hd = SG.headerFor(game, flatState());
    if (!hd.allItems.length && !hd.info.length) return false;
    var L = [];
    hd.allItems.forEach(function (it) {
      var cells = it.cells && it.cells.length <= 40 ? ' ' + it.cells.map(function (on) { return on ? '■' : '□'; }).join('') : '';
      L.push((it.label || it.name) + (it.win && !it.label ? ' за ' + it.win + ' мин' : '') + ': **' + it.text + '**' + cells + (it.over ? ' — ПЕРЕГРУЗКА' : '') + (it.layerOf && it.layer > 0 ? ' — СЛОЙ ' + (it.layer + 1) : '') + (it.low ? ' — НИЖЕ НОРМЫ' : ''));
    });
    hd.info.forEach(function (s) {
      if (L.length) L.push('');
      if (s.title) L.push('**' + s.title + '**');
      if (s.text) L.push(s.text);
    });
    P.sound('key');
    dialog({ title: hd.infoTitle, cls: 'hinfo', text: L.join('\n') });
    return true;
  };
  /* П16 (Т6-8 Б): в шапке несколько мест нажатия — имя (досье), глава (окно главы), показатель (сведения о нём). */
  function tapActive(hd, zone) {
    var t = hd.taps[zone];
    if (t.kind === 'none') return false;
    if (t.kind !== 'auto') return true;
    if (zone === 'who') return true;   // П19: досье (или «досье пусто») есть всегда
    return !!hd.about || !!(hd.allItems.length || hd.info.length);
  }
  function runTap(t, auto) {
    if (!t || t.kind === 'none') return false;
    if (t.kind === 'info') return P.headerInfo();
    if (t.kind === 'text') { P.sound('key'); dialog({ title: t.title || 'СВЕДЕНИЯ', cls: 'hinfo', text: t.text }); return true; }
    if (t.kind === 'block') { var b = SG.byId(game.blocks, t.block); if (!b) return P.headerInfo(); P.sound('key'); openBlock(b); return true; }
    return auto();
  }
  P.headerTap = function (zone, varId) {
    if (!acc()) return false;
    var hd = SG.headerFor(game, flatState()), a = acc();
    if (zone === 'item') {
      var it = hd.allItems.filter(function (x) { return x.id === varId; })[0];
      if (!it) return P.headerInfo();
      return runTap(it.tap, function () {
        var L = ['Сейчас: **' + it.text + '**' + (it.cells && it.max ? ' из ' + it.max + (it.layers ? ' · слой ' + (it.layer + 1) + ' из ' + it.layers.length : '') : '')];
        var lm = it.limit;
        if (lm && (lm.min !== '' || lm.max !== '')) L.push('Пределы: ' + (lm.min !== '' ? 'от ' + lm.min + ' ' : '') + (lm.max !== '' ? 'до ' + lm.max : ''));
        if (it.over) L.push('**ПЕРЕГРУЗКА:** больше нормы на ' + it.overN);
        if (it.low) L.push('**НИЖЕ НОРМЫ** (порог ' + it.low0 + ')');
        P.sound('key');
        dialog({ title: it.label || it.name, cls: 'hinfo', text: L.join('\n') });
        return true;
      });
    }
    if (zone === 'chapter') return runTap(hd.taps.chapter, function () {
      if (!hd.about) return P.headerInfo();
      P.sound('key');
      dialog({ title: hd.chapterName || 'ГЛАВА', cls: 'hinfo', text: hd.about });
      return true;
    });
    return runTap(hd.taps.who, function () {
      // П19 (замечание 4): нажатие на имя — всегда досье; профиля нет — «досье пусто», а не общая сводка
      // П49 (Т81-12 а — дополнение автора; 06, 925): сверху — личный QR бейджа, имя и должность (бейдж потеряли — показать с экрана)
      P.sound('key');
      var box = document.createElement('div');
      box.className = 'profile';
      var bq = document.createElement('div');
      bq.className = 'badge-qr';
      if (window.qrcode) bq.appendChild(P.qr(a.badge || SG.badgeOf(a.id), 240));
      var bn = document.createElement('p');
      bn.className = 'badge-name';
      bn.textContent = (a.num ? a.num + ' · ' : '') + (a.name || '');
      bq.appendChild(bn);
      if (a.profession) { var bp = document.createElement('p'); bp.className = 'hint badge-prof'; bp.textContent = a.profession; bq.appendChild(bp); }
      box.appendChild(bq);
      if (hd.profile) box.appendChild(renderItems(a.items));
      else { var em = document.createElement('p'); em.className = 'hint profile-empty'; em.textContent = 'Досье пусто.'; box.appendChild(em); }
      dialog({ title: 'ДОСЬЕ: ' + (a.name || ''), cls: 'hinfo', html: box });
      return true;
    });
  };
  $('bar').addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#bar-net, #bar-voice, #bar-color, button')) return;
    var hv = e.target.closest && e.target.closest('#bar-vars .hv:not(.hv-more)');
    if (hv) { P.headerTap('item', hv.getAttribute('data-id')); return; }
    if (e.target.closest && e.target.closest('#bar-chap')) { P.headerTap('chapter'); return; }
    if (e.target.closest && e.target.closest('.who')) { P.headerTap('who'); return; }
    if (e.target.closest && e.target.closest('#bar-vars')) { P.headerInfo(); return; }   // «+N» и промежутки между показателями — сводка
    // П19: место имени — весь левый верхний угол шапки (первая строка до главы, с отступами шапки)
    var vb = $('bar-vars'), top = vb.hidden ? Infinity : vb.getBoundingClientRect().top;
    var br = $('bar').querySelector('.bar-r').getBoundingClientRect();
    if (e.clientY < top && e.clientX < br.left) { P.headerTap('who'); return; }
    P.headerInfo();
  });
  function renderNetDot() {
    var d = $('bar-net');
    d.hidden = !Net.url;
    d.classList.toggle('up', Net.up);
    d.textContent = Net.up ? '●' : '○';
    d.title = Net.up ? 'связь с центром есть' : 'нет связи с центром';
  }

  var icons = { text: '≡', image: '▣', audio: '♪' };
  function blockIcon(b) {
    var kinds = b.items.map(function (i) { return i.type; });
    if (kinds.indexOf('audio') >= 0) return icons.audio;
    if (kinds.indexOf('image') >= 0 && kinds.indexOf('text') < 0) return icons.image;
    return icons.text;
  }

  function itemButton(b, isNew) {
    var el = document.createElement('button');
    el.className = 'item' + (b.story ? ' story' : '') + (SG.mPair(game, b) ? ' mfile' : '');   // П37: «М» — другим оттенком (Т54-22 а)
    el.dataset.id = b.id;
    // П32 (06, 172; П31): сюжетный файл до «Прочтено» — точка «новое» цвета персонажа; П70 (860): свой сюжетный — мигает, остальное — просто точка
    el.innerHTML = '<span class="ic">' + blockIcon(b) + '</span><span class="t">' + SG.esc(b.title || '—') + '</span>' +
      (isNew ? (b.story ? '<span class="dot"></span>' : newMark('')) : '');
    if (isNew && b.story && P.curHex) el.style.setProperty('--dot', P.curHex());
    el.addEventListener('click', function () { openBlock(b); });
    return el;
  }

  function newMark(n) { return SG.docSecs(game) ? '<span class="dot still"></span>' : '<span class="new">НОВОЕ' + n + '</span>'; }

  /* Список «Файлы» (что видно персонажу): блоки, открытые события (П20), просмотренные вспышки (П32). */
  function dataList() {
    var list = SG.visibleBlocks(game, flatState()).filter(function (b) { return !b.hidden; });   // П17: скрытые — только кодом
    if (P.evBlocks) list = list.concat(P.evBlocks());
    if (P.storyVideos) list = list.concat(P.storyVideos());
    if (acc() && SG.docSecs(game)) list = list.concat(SG.sharedBlocks(game, flatState(), Net.state, list).map(function (b) { b.items = b.items || []; return b; }));   // П70 (860): раскрытые другими
    return list;
  }
  P.dataList = function () { return game && acc() ? dataList() : []; };   // П50: непрочитанное для занятости и «конца дня»
  function isNewB(b) { if (b.shared && b.event) return false; return P.storyIsNew ? P.storyIsNew(b) : mine().seen.indexOf(b.id) < 0; }
  /* П44 (К3-г (4); Т44-2 в): разделы ДОК НОВОСТИ, АГИТАЦИЯ, ВИДЕО — папки верхнего уровня (SG.docSecOf); раздел виден,
     когда в нём что-то есть; в ФАЙЛАХ этих папок нет. Внутри — подпапки (своя строка пути в разделе). */
  var DOCSECS = SG.DOC_ORDER.map(function (n) { return SG.DOC_TABS[n - 1]; });   // П70: все десять разделов терминала, в его порядке
  var secFolder = {};
  DOCSECS.forEach(function (t) { secFolder[t] = []; });
  /* П45 (Т67-4 б): видна только последняя редакция — блок или событие, на которое ссылается чужое revOf («редакция того же»), скрыто;
     Т67-3 а: «объявление цикла» (cycle) — в НОВОСТЯХ только последнее пришедшее (время события или первого появления блока — docAt). */
  function arrived(b) { return +b.at || +((acc() ? mine().docAt : null) || {})[b.id] || 0; }
  function secList(t, list) {
    list = list || dataList();
    var gone = {};
    list.forEach(function (b) { if (b.revOf) gone[b.revOf] = 1; });
    var all = list.filter(function (b) { return SG.docSecOf(game, b) === t && !gone[b.id] && !(b.ev && gone[b.ev]); });
    var cyc = all.filter(function (b) { return b.cycle; });
    if (cyc.length > 1) {
      var last = cyc.reduce(function (a, b) { return arrived(b) >= arrived(a) ? b : a; });
      all = all.filter(function (b) { return !b.cycle || b === last; });
    }
    return SG.docSecs(game) ? SG.docSort(all, arrived) : all;   // П70: по дате в мире игры
  }
  function docSecSync(list) {
    var changed = false;
    if (acc()) {   // П45: когда блок впервые появился в разделе ДОК (порядок прихода — для «объявления цикла»)
      var at = mine().docAt, now = Date.now(), stamp = false;
      list.forEach(function (b) { if (!b.at && !at[b.id] && SG.docSecOf(game, b)) { at[b.id] = now; stamp = true; } });
      if (stamp) saveSoon();
    }
    DOCSECS.forEach(function (t) {
      var b = document.querySelector('#tabs button[data-tab=' + t + ']'), h = !secList(t, list).length;
      if (b && b.hidden !== h) { b.hidden = h; changed = true; }
    });
    if (changed) menuSync();
    if (DOCSECS.indexOf(P.tabName) >= 0) renderDocSec(P.tabName, list);
  }
  function renderDocSec(t, list) {
    var box = $('tab-' + t), all = secList(t, list);
    if (!box) return;
    box.innerHTML = '';
    if (!all.length) { emptyP(box, 'ПУСТО'); return; }
    var f = secFolder[t];
    var cy = all.filter(function (b) { return b.cycle; })[0];   // П45 (Т67-3 а): объявление цикла — первым, вне папок
    if (cy) all = all.filter(function (b) { return b !== cy; });
    // папка верхнего уровня — без учёта регистра («Агитация» и «агитация» — один раздел): уровень строим по пути без неё
    function level(path) {
      var out = [], by = {};
      all.forEach(function (bl) {
        var p = SG.folderPath(bl.section).slice(1);
        for (var i = 0; i < path.length; i++) if (p[i] !== path[i]) return;
        if (p.length === path.length) { out.push({ block: bl }); return; }
        var nm = p[path.length];
        if (!by[nm]) { by[nm] = { folder: nm, path: path.concat([nm]), blocks: [] }; out.push(by[nm]); }
        by[nm].blocks.push(bl);
      });
      return out;
    }
    if (SG.docSecs(game)) { f.length = 0; level = function () { return all.map(function (b) { return { block: b }; }); }; }   // П70: как на терминале — без подпапок
    while (f.length && !level(f).length) f.pop();
    if (t === 'agit' && SG.docSecs(game) && posters(all).length > 1) box.appendChild(postersBtn(all));
    if (cy && !f.length) { var ce = itemButton(cy, isNewB(cy)); ce.classList.add('cycle'); box.appendChild(ce); }
    if (f.length) {
      var crumbs = document.createElement('div');
      crumbs.className = 'crumbs';
      var up = document.createElement('button');
      up.className = 'up';
      up.textContent = '‹';
      up.setAttribute('aria-label', 'Назад');
      up.addEventListener('click', function () { P.sound('key'); f.pop(); renderDocSec(t); });
      crumbs.appendChild(up);
      var path = document.createElement('div');
      path.className = 'path';
      path.textContent = f.join(' / ');
      crumbs.appendChild(path);
      box.appendChild(crumbs);
    }
    level(f).forEach(function (x) {
      if (x.block) { box.appendChild(itemButton(x.block, isNewB(x.block))); return; }
      var fresh = x.blocks.filter(isNewB).length;
      var el = document.createElement('button');
      el.className = 'item folder';
      el.innerHTML = '<span class="ic">▸</span><span class="t">' + SG.esc(x.folder) + '</span>' +
        '<span class="cnt">' + x.blocks.length + '</span>' + (fresh ? (x.blocks.some(function (q) { return q.story && isNewB(q); }) && SG.docSecs(game) ? '<span class="dot"></span>' : newMark(' ' + fresh)) : '');
      el.addEventListener('click', function () { P.sound('key'); secFolder[t] = x.path; renderDocSec(t); box.scrollTop = 0; });
      box.appendChild(el);
    });
  }
  /* П70 (860): «Все плакаты» — первой в «Плакатах»: только картинки, один плакат на экране, листать вбок */
  function posters(list) {
    var out = [];
    list.forEach(function (b) { (b.items || []).forEach(function (it) { if (it.type === 'image' && urls[it.file]) out.push(it.file); }); });
    return out;
  }
  function postersBtn(list) {
    var el = document.createElement('button');
    el.className = 'item posters-all';
    el.innerHTML = '<span class="ic">▤</span><span class="t"></span>';
    el.querySelector('.t').textContent = game.texts.postersAll || SG.DEFAULT_TEXTS.postersAll;
    el.addEventListener('click', function () {
      P.sound('key');
      var box = $('posters-run');
      box.innerHTML = '';
      posters(list).forEach(function (f) { var d = document.createElement('div'), i = document.createElement('img'); i.src = urls[f]; i.alt = ''; d.appendChild(i); box.appendChild(d); });
      pushLayer('posters');
      box.scrollLeft = 0;
    });
    return el;
  }
  $('posters-back').addEventListener('click', function () { closeTop(); });
  P.docSecStat = function () {
    var l = dataList(), o = {};
    DOCSECS.forEach(function (t) { var b = document.querySelector('#tabs button[data-tab=' + t + ']'); o[t] = { shown: !!b && !b.hidden, ids: secList(t, l).map(function (x) { return x.id; }) }; });
    // П45: что на экране открытого раздела — по порядку (data-id кнопок; объявление цикла — первым)
    var cur = DOCSECS.indexOf(P.tabName) >= 0 ? $('tab-' + P.tabName) : null;
    o.screen = cur ? [].map.call(cur.querySelectorAll('button.item'), function (x) { return x.dataset.id || ('folder:' + x.querySelector('.t').textContent); }) : [];
    return o;
  };
  function renderData() {
    renderFiles();
    if ($('tab-tasks').classList.contains('on')) renderTasks();
    alertSync();
  }
  /* П44: блоки разделов ДОК — не в ФАЙЛАХ; П70 (860): ЛИЧНОЕ — копия своих сюжетных файлов и всё, что не попало в разделы */
  function mineList(list) {
    var on = SG.docSecs(game);
    list = list.filter(function (b) { return on && b.story ? !b.shared : !SG.docSecOf(game, b); });
    return on ? SG.docSort(list.filter(function (b) { return b.story; }), arrived).concat(list.filter(function (b) { return !b.story; })) : list;
  }
  function renderFiles() {
    var box = $('tab-data');
    box.innerHTML = '';
    // Плашки профиля над списком нет (автор, 25.12.2026): QR, имя, должность и досье — в окне по нажатию на имя (P.headerTap)
    // П17 (Т8-5 А): скрытые блоки в списке не видны — их показывает только код
    var list = dataList();   // П20: события — папка «События» (или своя); П32: просмотренные вспышки — каталог видео
    docSecSync(list);
    list = mineList(list);
    var isNew = isNewB;
    // папка, в которой стоит игрок; если её больше нет (блоки закрыли) — поднимаемся выше
    while (folder.length && !SG.folderLevel(list, folder).length) folder.pop();
    if (P.tabName === 'data') secbarSync();   // П39: путь папок — в строке #secbar у вкладки с экраном-меню
    if (folder.length && !secbarOn()) {
      var crumbs = document.createElement('div');
      crumbs.className = 'crumbs';
      var up = document.createElement('button');
      up.className = 'up';
      up.textContent = '‹';
      up.setAttribute('aria-label', 'Назад');
      up.addEventListener('click', folderUp);
      crumbs.appendChild(up);
      var path = document.createElement('div');
      path.className = 'path';
      ['ФАЙЛЫ'].concat(folder).forEach(function (name, i) {
        var s = document.createElement('button');
        s.textContent = name;
        if (i === folder.length) s.className = 'cur';
        else s.addEventListener('click', function () { folder = folder.slice(0, i); renderData(); });
        path.appendChild(s);
        if (i < folder.length) path.appendChild(document.createTextNode(' / '));
      });
      crumbs.appendChild(path);
      box.appendChild(crumbs);
    }
    if (!list.length) {
      var e = document.createElement('p');
      e.className = 'empty';
      e.textContent = 'НЕТ ДОСТУПНЫХ ДАННЫХ';
      box.appendChild(e);
      return;
    }
    SG.folderLevel(list, folder).forEach(function (x) {
      if (x.block) { box.appendChild(itemButton(x.block, isNew(x.block))); return; }
      var fresh = x.blocks.filter(isNew).length;
      var el = document.createElement('button');
      el.className = 'item folder';
      el.innerHTML = '<span class="ic">▸</span><span class="t">' + SG.esc(x.folder) + '</span>' +
        '<span class="cnt">' + x.blocks.length + '</span>' + (fresh ? (x.blocks.some(function (q) { return q.story && isNewB(q); }) && SG.docSecs(game) ? '<span class="dot"></span>' : newMark(' ' + fresh)) : '');
      el.addEventListener('click', function () { folder = x.path; renderData(); $('tab-data').scrollTop = 0; });
      box.appendChild(el);
    });
  }
  var folder = [];   // открытая папка на вкладке «Данные»
  /* П35 (Т50-3 в): список непрочитанных сюжетных файлов — из кнопки окна-напоминания; «‹» или другая вкладка — обычные «Данные». */
  /* ---------- ЗДН (П37; Т44-2 в, Т47-10 б — П-115): вверху «Новые файлы» (непрочитанные сюжетные — быстрый доступ) и
     «Выполненное» (по нажатию — «Данное задание уже выполнено», без описания), ниже — невыполненные задания (К6: заданий
     в пакете пока нет — P.tasksOpen / P.tasksDone их дадут). Окна-напоминания ведут сюда (P.showUnread, Т50-3 в).
     П47 (К6-а; Т72-30 б): ниже — группы «ТЕКУЩИЕ» (P.tasksOpen) и «ЖДУТ НАЗНАЧЕНИЯ» (P.tasksWait, если есть) — tasks.js. ---------- */
  var zdnSub = '';   // '' — начало ЗДН, 'new' — «Новые файлы», 'done' — «Выполненное»
  function unreadList() { return dataList().filter(function (b) { return b.story && isNewB(b); }); }
  P.unreadList = unreadList;   // ЦУ-1: число непрочитанных — на пульт (over.js)
  function tasksOpen() { return P.tasksOpen ? P.tasksOpen() : []; }
  function tasksDone() { return P.tasksDone ? P.tasksDone() : []; }
  function tasksWait() { return P.tasksWait ? P.tasksWait() : []; }
  function crumbsTo(box, title) {
    var crumbs = document.createElement('div');
    crumbs.className = 'crumbs';
    var up = document.createElement('button');
    up.className = 'up';
    up.textContent = '‹';
    up.setAttribute('aria-label', 'Назад');
    up.addEventListener('click', tasksUp);
    crumbs.appendChild(up);
    var path = document.createElement('div');
    path.className = 'path';
    var s = document.createElement('button');
    s.className = 'cur';
    s.textContent = title;
    path.appendChild(s);
    crumbs.appendChild(path);
    box.appendChild(crumbs);
  }
  function emptyP(box, t) {
    var e = document.createElement('p');
    e.className = 'empty';
    e.textContent = t;
    box.appendChild(e);
  }
  function taskBtn(t, done, wait) {
    var el = document.createElement('button');
    el.className = 'item task' + (done ? ' done' : '') + (wait ? ' wait' : '');
    el.setAttribute('data-task', t.id);
    el.innerHTML = '<span class="ic">' + (done ? '✓' : wait ? '…' : '□') + '</span><span class="t">' + SG.esc(t.title || '—') + '</span>';
    el.addEventListener('click', function () {
      if (done) dialog({ title: t.title || 'ЗАДАНИЕ', text: 'Данное задание уже выполнено' });
      else if (P.taskOpen) P.taskOpen(t);
    });
    return el;
  }
  function renderTasks() {
    var box = $('tab-tasks');
    if (!acc()) return;
    box.innerHTML = '';
    if (zdnSub === 'new') {
      crumbsTo(box, 'НОВЫЕ ФАЙЛЫ');
      var list = unreadList();
      if (!list.length) emptyP(box, 'НЕПРОЧИТАННЫХ ФАЙЛОВ НЕТ');
      list.forEach(function (b) { box.appendChild(itemButton(b, true)); });
      return;
    }
    if (zdnSub === 'done') {
      crumbsTo(box, 'ВЫПОЛНЕННОЕ');
      var dn = tasksDone();
      if (!dn.length) emptyP(box, 'ВЫПОЛНЕННЫХ ЗАДАНИЙ НЕТ');
      dn.forEach(function (t) { box.appendChild(taskBtn(t, true)); });
      return;
    }
    var top = document.createElement('div');
    top.className = 'zdn-top';
    [['new', 'НОВЫЕ ФАЙЛЫ', unreadList().length], ['done', 'ВЫПОЛНЕННОЕ', tasksDone().length]].forEach(function (x) {
      var b = document.createElement('button');
      b.className = 'zdn-' + x[0];
      b.innerHTML = SG.esc(x[1]) + '<span class="n">' + x[2] + '</span>';
      b.addEventListener('click', function () { P.sound('key'); zdnSub = x[0]; renderTasks(); box.scrollTop = 0; });
      top.appendChild(b);
    });
    box.appendChild(top);
    if (P.dayTop) P.dayTop(box);   // П54 (К7): интерлюдия — темы и кнопка
    // П50 (К6-в; 530, 748, 861; Т72-38…40 а): «все дела сделаны» — строка; «конец дня» — строка-кнопка (нажал — кого ждём)
    if (P.taskIdleOn && P.taskIdleOn()) {
      var il = document.createElement('p');
      il.className = 'zdn-idle';
      il.textContent = game.texts.idleText || '';
      box.appendChild(il);
    }
    // П52 (06, 938): свободен сейчас, но на главу ещё есть непришедшее
    if (P.dayRest && P.dayRest()) {
      var rs = document.createElement('p');
      rs.className = 'zdn-idle zdn-rest';
      rs.textContent = game.texts.dayRest || '';
      box.appendChild(rs);
    }
    var dr = P.dayRow ? P.dayRow() : null;
    if (dr) {
      var db = document.createElement('button');
      db.className = 'item zdn-day' + (dr.pressed ? ' pressed' : '') + (dr.done ? ' done' : '');
      db.innerHTML = '<span class="ic">⏻</span><span class="t">' + SG.esc(dr.text) + '</span>';
      db.addEventListener('click', function () { P.sound('key'); P.dayOpen(); });
      box.appendChild(db);
    }
    // П50 (Т72-37 а): задания с выбором, окно которых закрыли без ответа
    var offs = P.tasksOffer ? P.tasksOffer() : [];
    if (offs.length) {
      var so = document.createElement('div');
      so.className = 'section zdn-offer';
      so.textContent = game.texts.offerSec || '';
      box.appendChild(so);
      offs.forEach(function (t) {
        var el = taskBtn(t, false, true);
        el.className += ' offer';
        el.addEventListener('click', function (e) { e.stopImmediatePropagation(); P.taskOfferOpen(t); }, true);
        box.appendChild(el);
      });
    }
    // П48 (Т72-31 а): назначающему — свёрнутые запросы (плашка открывает окно запроса)
    var asks = P.taskAsks ? P.taskAsks() : [];
    if (asks.length) {
      var sa = document.createElement('div');
      sa.className = 'section zdn-ask';
      sa.textContent = game.texts.taskAskSec || '';
      box.appendChild(sa);
      asks.forEach(function (t) {
        var el = taskBtn(t, false, true);
        el.className += ' ask';
        el.addEventListener('click', function (e) { e.stopImmediatePropagation(); P.taskAskOpen(t); }, true);
        box.appendChild(el);
      });
    }
    var sec = document.createElement('div');
    sec.className = 'section';
    sec.className += ' zdn-now';
    sec.textContent = game.texts.taskNow || 'ЗАДАНИЯ';
    box.appendChild(sec);
    var open = tasksOpen();
    if (!open.length) emptyP(box, 'НЕВЫПОЛНЕННЫХ ЗАДАНИЙ НЕТ');
    open.forEach(function (t) { box.appendChild(taskBtn(t, false)); });
    var wl = tasksWait();
    if (!wl.length) return;
    var sw = document.createElement('div');
    sw.className = 'section zdn-wait';
    sw.textContent = game.texts.taskWait || '';
    box.appendChild(sw);
    wl.forEach(function (t) { box.appendChild(taskBtn(t, false, true)); });
  }
  P.renderTasks = renderTasks;
  function tasksUp() {
    if (!zdnSub) return false;
    zdnSub = '';
    renderTasks();
    return true;
  }
  P.showUnread = function () {
    // окна просмотра поверх (файл, картинка, чат) — закрыть; игра, взлом, камера, пульт — не трогать
    while (stack.length && ['view', 'zoom', 'chatview'].indexOf(stack[stack.length - 1].id) >= 0) closeTop();
    setTab('tasks');
    zdnSub = 'new';
    renderTasks();
    $('tab-tasks').scrollTop = 0;
  };
  P.unreadOn = function () { return zdnSub === 'new'; };
  function folderUp() {
    if (!folder.length) return false;
    folder = folder.slice(0, -1);
    renderData();
    return true;
  }

  /* ---------- треугольник «!» в шапке (П37; Т51-2 б — П-115, Т54-21 а): самый важный вид нового, нажатие — туда же.
     Красный (мигает) — непрочитанные сюжетные → «Новые файлы»; жёлтый — невыполненные задания → ЗДН; зелёный — прочее
     новое (несюжетные блоки) → «Файлы»; серый — нового нет. ---------- */
  function alertKind() {
    if (!acc()) return '';
    if (unreadList().length) return 'red';
    if (tasksOpen().length || (P.taskAsks && P.taskAsks().length) || (P.tasksOffer && P.tasksOffer().length)) return 'yellow';   // П48: и запрос назначающему; П50: и выбор
    if (dataList().some(function (b) { return !b.story && isNewB(b); })) return 'green';
    return 'grey';
  }
  /* П39 (Т56-1 б): зелёный «!» — в папку, где лежит последний новый несюжетный блок: последний открытый кодом
     (порядок mine().unlocked), иначе последний в списке ФАЙЛОВ. */
  function lastNewPlain() {
    var u = mine().unlocked || [], best = null, bk = -1;
    dataList().forEach(function (b, i) {
      if (b.story || !isNewB(b)) return;
      var k = u.indexOf(b.id) >= 0 ? 100000 + u.indexOf(b.id) : i;
      if (k >= bk) { bk = k; best = b; }
    });
    return best;
  }
  P.lastNewPlain = lastNewPlain;
  function alertSync() {
    var el = $('bar-alert'), k = alertKind();
    el.hidden = !k;
    el.className = 'tri' + (k ? ' tri-' + k : '');
    el.setAttribute('data-kind', k);
  }
  P.alertSync = alertSync;
  P.alertKind = alertKind;
  $('bar-alert').addEventListener('click', function () {
    var k = alertKind();
    P.sound('key');
    if (k === 'red') P.showUnread();
    else if (k === 'yellow') { zdnSub = ''; setTab('tasks'); }
    else if (k === 'green' && SG.docSecOf(game, lastNewPlain())) { setTab(SG.docSecOf(game, lastNewPlain())); }   // П70
    else if (k === 'green') { var nb = lastNewPlain(); folder = nb ? SG.folderPath(nb.section) : []; setTab('data'); renderData(); $('tab-data').scrollTop = 0; }
  });


  function fmtTime(s) {
    if (!isFinite(s)) return '--:--';
    s = Math.floor(s);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  var audios = [];
  function stopAudio() { audios.forEach(function (a) { a.pause(); }); audios = []; }

  function renderItems(items, block) {
    var frag = document.createElement('div');
    frag.className = 'rich';
    var garbled = block && block.garble && (state.chapter || 1) < block.garble;
    items.forEach(function (it, n) {
      if (it.type === 'text') {
        var d = document.createElement('div');
        d.innerHTML = SG.markup(garbled ? SG.garble(it.text, block.id + n) : fillVars(it.text));
        if (garbled) d.className = 'garbled';
        frag.appendChild(d);
      } else if (it.type === 'image' && urls[it.file]) {
        var f = document.createElement('figure');
        f.className = 'media-img';
        f.style.margin = '6px 0 16px';
        var img = document.createElement('img');
        img.src = urls[it.file];
        img.alt = it.caption || '';
        img.addEventListener('click', function () { zoom(img.src); });
        f.appendChild(img);
        if (it.caption) {
          var c = document.createElement('figcaption');
          c.textContent = it.caption;
          f.appendChild(c);
        }
        frag.appendChild(f);
      } else if (it.type === 'video' && urls[it.file]) {
        // П25 (06, 152): видео события — в окне; нажатие — на весь экран; звук — по нажатию (или «играть сразу»)
        // П33 (06, 593): видео квадратное, в обычной ориентации, на всю ширину; кнопки и шкала — под квадратом, не поверх
        var v = document.createElement('video');
        v.className = 'media-video';
        v.src = urls[it.file];
        v.setAttribute('playsinline', '');
        v.preload = 'metadata';
        if (it.autoplay) { v.autoplay = true; v.addEventListener('canplay', function () { if (P.audioOut) P.audioOut(v, 't'); v.play().catch(function () { v.muted = true; v.play().catch(function () {}); }); }, { once: true }); }
        v.addEventListener('dblclick', function () { if (v.requestFullscreen) v.requestFullscreen().catch(function () {}); });
        var fs = document.createElement('button');
        fs.className = 'btn dim small';
        fs.textContent = '⛶ НА ВЕСЬ ЭКРАН';
        fs.addEventListener('click', function () { (v.requestFullscreen ? v.requestFullscreen() : Promise.reject()).catch(function () { v.classList.toggle('full'); }); v.play().catch(function () {}); });
        audios.push(v);
        frag.appendChild(v);
        frag.appendChild(mediaCtl(v));
        frag.appendChild(fs);
      } else if (it.type === 'audio' && urls[it.file]) {
        frag.appendChild(audioPlayer(urls[it.file], it.title || it.file, it.quiet === true ? 'q' : 't'));   // П41 (06, 828): «Текст», шёпот — «Тихий»
        if (hasModule('sstv') && P.decodeFile) {
          var rb = document.createElement('button');
          rb.className = 'btn dim small';
          rb.textContent = '◉ В ПРИЁМНИК СИГНАЛОВ';
          rb.addEventListener('click', function () { P.decodeFile(urls[it.file]); });
          frag.appendChild(rb);
        }
      }
    });
    return frag;
  }

  /* П33 (06, 593): кнопка и шкала видео — строкой под квадратом (как у записи); нажатие на видео — пуск / пауза. */
  function mediaCtl(v) {
    var w = document.createElement('div');
    w.className = 'aud media-ctl';
    w.innerHTML = '<div class="a-row"><button class="a-play">▶</button><div class="a-bar"><div class="a-fill"></div></div><span class="a-time">0:00 / --:--</span></div>';
    var btn = w.querySelector('.a-play'), fill = w.querySelector('.a-fill'), time = w.querySelector('.a-time');
    function upd() {
      fill.style.width = (v.duration ? v.currentTime / v.duration * 100 : 0) + '%';
      time.textContent = fmtTime(v.currentTime) + ' / ' + fmtTime(v.duration);
      btn.textContent = v.paused ? '▶' : '❚❚';
    }
    function toggle() {
      if (v.paused) { audios.forEach(function (o) { if (o !== v) o.pause(); }); if (P.audioOut) P.audioOut(v, 't'); v.play().catch(function () { v.muted = true; v.play().catch(function () {}); }); } else v.pause();
    }
    ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (e) { v.addEventListener(e, upd); });
    btn.addEventListener('click', toggle);
    v.addEventListener('click', toggle);
    w.querySelector('.a-bar').addEventListener('click', function (ev) {
      if (!v.duration) return;
      var r = ev.currentTarget.getBoundingClientRect();
      v.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * v.duration;
    });
    squareVideo(v);
    return w;
  }
  /* Квадрат: aspect-ratio — у нового WebView; у старого (Android 7) — высота = ширине скриптом. */
  function squareVideo(v) {
    if (window.CSS && CSS.supports && CSS.supports('aspect-ratio', '1 / 1')) return;
    function fit() { if (!v.classList.contains('full') && v.clientWidth) v.style.height = v.clientWidth + 'px'; }
    v.addEventListener('loadedmetadata', fit);
    window.addEventListener('resize', fit);
    setTimeout(fit, 0);
  }
  P.squareVideo = squareVideo;

  function audioPlayer(src, title, ch) {
    var w = document.createElement('div');
    w.className = 'aud';
    w.innerHTML = '<div class="a-title"></div><div class="a-row"><button class="a-play">▶</button>' +
      '<div class="a-bar"><div class="a-fill"></div></div><span class="a-time">0:00 / --:--</span></div>';
    w.querySelector('.a-title').textContent = title;
    var a = new Audio(src);
    a.preload = 'metadata';
    if (window.SG_STAND && window.SG_STAND.mute) a.muted = true;   // П24: на стенде звук — у одного «телефона»
    var btn = w.querySelector('.a-play');
    var fill = w.querySelector('.a-fill');
    var time = w.querySelector('.a-time');
    function upd() {
      fill.style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%';
      time.textContent = fmtTime(a.currentTime) + ' / ' + fmtTime(a.duration);
      btn.textContent = a.paused ? '▶' : '❚❚';
    }
    ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (e) { a.addEventListener(e, upd); });
    btn.addEventListener('click', function () {
      if (a.paused) {
        audios.forEach(function (o) { if (o !== a) o.pause(); });
        if (P.audioOut) P.audioOut(a, ch || 't');   // П40: наушник и громкость
        a.play();
      } else a.pause();
    });
    w.querySelector('.a-bar').addEventListener('click', function (ev) {
      if (!a.duration) return;
      var r = ev.currentTarget.getBoundingClientRect();
      a.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * a.duration;
    });
    audios.push(a);
    w.audio = a;   // П33 (06, 631): сюжетный файл следит, играет ли запись
    return w;
  }

  /* ---------- окна поверх (кнопка «назад» Android закрывает верхнее) ---------- */
  var stack = [];
  /* Пока открыто хоть одно окно, в истории браузера есть одна запись: «назад» браузера закрывает верхнее окно.
     Само закрытие окна историю не трогает (иначе асинхронный history.back() закрывал соседние окна). */
  var armed = false;
  function pushLayer(id, onClose) {
    stack.push({ id: id, onClose: onClose });
    $(id).classList.add('on');
    if (!armed) { history.pushState({ sg: 1 }, ''); armed = true; }
  }
  function closeTop() {
    var top = stack.pop();
    if (!top) return;
    $(top.id).classList.remove('on');
    if (top.onClose) top.onClose();
    hook('closed', top.id);   // П20 (Т18-2 А): очередь показа — следующее событие после закрытия окна
  }
  window.addEventListener('popstate', function () {
    armed = false;
    if (!stack.length) return;
    closeTop();
    if (stack.length) { history.pushState({ sg: 1 }, ''); armed = true; }
  });
  var native = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (native) {
    // в приложении Android: «назад» закрывает окно поверх; на главном экране ничего не делает,
    // чтобы игрок случайно не вышел из игры
    native.addListener('backButton', function () {
      if (stack.length) closeTop();
      else if ($('tab-tasks').classList.contains('on')) tasksUp();
      else secUp();   // П39: папка ФАЙЛОВ — выше, раздел вкладки с меню — к экрану-меню
    });
  }

  var openNow = null;
  function openBlock(b) {
    if (acc() && SG.tabletOf(flatState(), SG.mPair(game, b) || b)) { openTablet(SG.mPair(game, b) || b); return; }   // П68 (836): ещё в планшете
    stopAudio();
    openNow = b;
    var m = mine();
    var first = m.seen.indexOf(b.id) < 0;
    if (first) { m.seen.push(b.id); save(); }
    $('view-sec').textContent = SG.folderPath(b.section).join(' / ');
    var body = $('view-body');
    body.innerHTML = '<h2>' + SG.esc(b.title || '') + '</h2>';
    body.classList.toggle('mfile', !!SG.mPair(game, b));   // П37: текст «М» — другим оттенком (Т54-22 а)
    var rich = renderItems(b.items, b);
    if (P.storyView) P.storyView(b, body, rich, first);   // П32: сюжетный файл — запись, вспышка, «Прочтено»
    else body.appendChild(rich);
    if (SG.canShare(game, b) && P.shareBlock) {
      var sh = document.createElement('button');
      sh.className = 'btn';
      sh.textContent = 'ПЕРЕДАТЬ ДРУГОМУ (QR)';
      sh.addEventListener('click', function () { P.shareBlock(b); });
      body.appendChild(sh);
    }
    body.scrollTop = 0;
    if ($('view').classList.contains('on')) return; // уже открыт (переход из окна)
    pushLayer('view', function () { stopAudio(); renderData(); });
  }
  $('view-back').addEventListener('click', function () { closeTop(); });

  function zoom(src) {
    $('zoom-img').src = src;
    $('zoom').classList.remove('big');
    pushLayer('zoom');
  }
  var lastTap = 0;
  $('zoom').addEventListener('click', function () {
    var now = Date.now();
    if (now - lastTap < 350) { $('zoom').classList.toggle('big'); lastTap = 0; }
    else lastTap = now;
  });

  /* окно-сообщение: {title, text, warn, blocks, buttons: [{label, cls, fn}]} */
  function dialog(o) {
    $('dlg').className = 'modal' + ($('dlg').classList.contains('on') ? ' on' : '') + (o.cls ? ' ' + o.cls : '');
    $('dlg-title').textContent = o.title || '';
    $('dlg-title').classList.toggle('warn', !!o.warn);
    var t = $('dlg-text');
    t.innerHTML = '';
    t.className = 'dlg-text';
    if (o.html) t.appendChild(o.html);
    else if (o.text) { t.className = 'dlg-text rich'; t.innerHTML = SG.markup(fillVars(o.text)); }
    var list = $('dlg-list');
    list.innerHTML = '';
    (o.blocks || []).forEach(function (b) {
      var el = itemButton(b, false);
      el.addEventListener('click', function () { closeTop(); setTimeout(function () { openBlock(b); }, 30); }, true);
      list.appendChild(el);
    });
    var btns = $('dlg-btns');
    btns.innerHTML = '';
    (o.buttons || [{ label: 'OK' }]).filter(Boolean).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.addEventListener('click', function () {
        if (b.keep) { b.fn(); return; }
        closeTop();
        if (b.fn) setTimeout(b.fn, 30);
      });
      btns.appendChild(el);
    });
    if (!$('dlg').classList.contains('on')) pushLayer('dlg');
  }

  /* ---------- коды ---------- */
  /* app — прибор ('' — вкладки «Код» и «Сканер»). Возвращает true, если код что-то сделал. */
  function enter(raw, source, app) {
    if (!game) return;
    app = app || '';
    if (!app && acc() && P.lineCode && P.lineCode(raw)) return true;   // П63: номер горячей линии
    if (source === 'scan' && acc() && P.restScan && P.restScan(raw)) return true;   // П66: Рекреация; чужой QR — конец отдыха
    if (source === 'scan' && acc() && P.tripScan && P.tripScan(raw)) return true;   // П65: экспедиция — QR значат другое
    if (acc() && P.tabletScan && P.tabletScan(raw, app)) return true;   // П68: код планшета с чужого экрана
    if (acc() && P.flowerScan && P.flowerScan(raw, app)) return true;   // П70 (177): предмет на бейдж другого
    if (acc() && P.cascadeScan && P.cascadeScan(raw, app)) return true;   // П69: QR системы, пока идёт каскад
    if (acc() && P.theftScan && P.theftScan(raw, app)) return true;   // П65: своя каюта после взлома, экран заблокированного, багаж
    var r = SG.resolveCode(game, flatState(), raw, app);
    var T = game.texts;
    var ap = SG.toolOf(game, app);
    // П46 (06, 177): основной предмет нашёл общий код (без прибора) — ответ как прежде у «СКАНЕРА»
    if (ap && SG.baseTool(app) && r.code && !r.code.app) ap = null;
    if (ap && P.taskExam && r.kind !== 'wrong') P.taskExam(ap, raw);   // П59 (928): осмотр
    if (r.kind === 'master') { master(); return true; }
    if (r.kind === 'settings') { P.settings(); return true; }
    // П25 (06, 146): шпионаж текстом — «код прослушки», проверка линии, прервать
    if (r.kind === 'spy' || r.kind === 'spycheck' || r.kind === 'spybreak') { if (P.spyCode) P.spyCode(r); return true; }
    if (r.kind === 'hackdef') { if (P.hackDefend) P.hackDefend(true); return true; }   // П25 (06, 148): защита от взлома кодом
    if (r.kind === 'net') { P.joinNet(r.url); return true; }
    if (r.kind === 'gift') { gift(r.block); return true; }
    if (state.account && P.storeScan && P.storeScan(raw, app)) return true;   // П58: медшкафчик, ящики — dose.js
    // П57 (К5): отсек по статусу, чужая каюта, ловушка — rooms.js
    if (r.kind === 'room' || r.kind === 'cabin') return P.roomScan(r, ap);
    if (state.account && P.trapScan && P.trapScan(r, app, ap, raw)) return true;
    if (r.kind === 'badge') {   // П49 (Т81-12 а): чужой (или свой) бейдж без своего кода у прибора — карточка сотрудника
      var ba = r.account;
      P.sound('key');
      dialog({ title: ap ? (ap.title || ap.name) : 'БЕЙДЖ', cls: ap ? 'instr badge-card' : 'badge-card', text: '**' + ((ba.num ? ba.num + ' · ' : '') + (ba.name || '?')) + '**' + (ba.profession ? '\n' + ba.profession : '') });
      hook('badge', ba.id);
      return true;
    }
    if (r.kind === 'login') {
      state.account = r.account.id;
      folder = []; zdnSub = '';
      mine();
      save();
      glitch();
      P.sound('ok');
      if (Net.url) helloNet(); else startNet();
      route();
      setTab(firstTab());
      hook('login');
      return true;
    }
    if (r.kind === 'wrong') {
      if (navigator.vibrate) navigator.vibrate(200);
      P.sound('err');
      if (ap) dialog({ title: ap.title || ap.name, warn: true, cls: 'instr', text: ap.unknown || (SG.baseTool(app) ? T.lookNone : SG.fitFor(game, app, flatState()).length ? T.notFit + ' ' + SG.fitFor(game, app, flatState()).join(', ') : T.unknown) });   // П55 (06, 177)
      else dialog({ title: T.wrongCode, warn: true, text: source === 'scan' ? 'Код: ' + raw : '' });
      return false;
    }
    if (r.kind === 'chapter') {
      if (r.index <= state.chapter) {
        dialog({ title: T.chapter + ': ' + r.chapter.name, text: 'Терминал уже работает в этом режиме.' });
        return true;
      }
      setChapter(r.index, Net.now());
      return true;
    }
    if (r.kind === 'early') {
      P.sound('err');
      // П56 (06, 175): ответ QR, пока он не открыт — свой или «ничего особенного» у основных предметов
      if (ap && (r.code.earlyText || SG.baseTool(app))) dialog({ title: ap.title || ap.name, cls: 'instr', text: r.code.earlyText || T.lookNone });
      else dialog({ title: T.tooEarly, warn: true, text: r.code.earlyText || '' });
      return false;
    }
    runCode(r, ap);
    return true;
  }

  function setChapter(n, at) {
    var ch = game.chapters[n - 1];
    if (!ch) return;
    var was = state.chapter;
    state.chapter = n;
    state.chapterAt = at || Net.now();
    save();
    if (was !== n) hook('chapter', n);
    glitch();
    P.sound('glitch');
    setTimeout(function () {
      route();
      if (!acc()) return;
      if (P.chapterScreen && P.chapterScreen(ch, n)) return;   // П54 (887, 687): только экран главы
      var fr = SG.visibleBlocks(game, flatState()).filter(function (b) { return !b.hidden && mine().seen.indexOf(b.id) < 0; });
      dialog({ title: game.texts.chapter + ': ' + ch.name, text: ch.message || '', blocks: fr });
    }, 500);
  }

  /* Код игры: при необходимости спрашиваем центр (ограничения, общий счёт, подписи). */
  function runCode(r, ap) {
    var need = SG.codeNeeds(r);
    var m = mine();
    var id = r.code.id;
    if (!need) {
      m.counts[id] = (m.counts[id] || 0) + 1;
      finish(r, m.counts[id], null, ap);
      return;
    }
    Net.claim(Object.assign({ acc: state.account }, need)).then(function (cl) {
      if (need.sign) {
        if (!cl.ok && cl.reason === 'wait') { m.pendingSign[need.key] = { code: id, at: Date.now() }; save(); }
      } else if (cl.ok) m.counts[id] = cl.mine;
      var n = r.code.count === 'all' ? cl.n : (cl.mine || m.counts[id] || 1);
      finish(r, n, cl, ap);
    });
  }

  /* Фраза голосом (П-58). netDone — сообщения центру уже отправила служба Android (экран мог быть погашен). */
  function voiceCode(id, netDone) {
    if (/^mg:/.test(String(id))) return P.mgVoice ? P.mgVoice(id) : false;
    if (/^tool:/.test(String(id))) return P.toolVoice ? P.toolVoice(String(id).slice(5)) : false;   // П55: предмет голосом
    if (/^vox:/.test(String(id))) return P.voxHeard ? P.voxHeard(id) : false;   // П49: «Новые голоса»
    if (id === 'hackdef') { if (P.hackDefend) P.hackDefend(false); return true; }   // П25: защита от взлома фразой   // П25: мини-игра «два выбора голосом»
    if (/^spy:/.test(String(id)) && P.spyCode && game) { var sa = SG.byId(game.accounts, String(id).slice(4)); if (sa) P.spyCode({ kind: 'spy', target: sa, voice: true }); return !!sa; }
    var code = game && SG.byId(game.codes, id);
    if (!code || !acc()) return false;
    if (code.term) {
      // фраза для терминала (П-60): телефон молча передаёт её терминалу; свои действия — только если код открывается персонажу
      if (!netDone && Net.url) { var tm = SG.termCodeMsg(game, code, state.account, true); Net.msg(tm.to, tm.kind, tm.body); }
      if (!SG.pickVariant(code, flatState()) && code.who.length && code.who.indexOf(state.account) < 0) { hook('voiceCode', code); return true; }
    }
    var r = { kind: 'code', code: code, ok: true, variant: SG.pickVariant(code, flatState()), voice: true, noNet: !!netDone };
    if (!SG.whenOk(game, code, state.vars, state.account)) {
      if (code.whenMode === 'wrong') { hook('voiceCode', code); return true; }   // П15: «как неверный код» — голосом молча
      r.ok = false; r.cond = false;
    }
    if (netDone) {
      var m = mine();
      m.counts[id] = (m.counts[id] || 0) + 1;
      finish(r, m.counts[id], null, null);
    } else runCode(r, null);
    hook('voiceCode', code);
    return true;
  }

  var finishing = null;   // П19: код выполняется — скрытый прибор ждёт решения про окно ответа
  function finish(r, n, claim, ap) {
    var o = SG.codeOutcome(game, flatState(), r, n, claim);
    var m = mine();
    o.fresh.forEach(function (b) { if (m.unlocked.indexOf(b.id) < 0) m.unlocked.push(b.id); });
    o.blocks = withM(o.blocks.filter(function (b) { return !SG.tabletOf(flatState(), b); }));   // П68: файл в планшете — не «открыт», а найден планшет
    save();
    renderData();
    var bad = ['denied', 'empty', 'mine', 'offline', 'wait'].indexOf(o.kind) >= 0;
    // П30 (Т42-2): код не открыт этому персонажу, но его мини-игра сейчас идёт у другого с наблюдением — показать её ход
    if (o.kind === 'denied' && r.code && P.mgWatch && P.mgWatch(r.code)) return;
    var hadDlg = $('dlg').classList.contains('on');
    var was = finishing;
    var mgWas = !!(P.mgRunning && P.mgRunning());
    finishing = { app: null };
    if (r.code && r.code.sheet && P.sheetScan && (o.kind === 'open' || o.kind === 'already')) P.sheetScan(r.code, o);   // П57: красный лист
    if (P.posterGot && (o.kind === 'open' || o.kind === 'already')) P.posterGot(o.blocks);   // П70 (545)
    if (ap && r.code && P.taskMate && (o.kind === 'open' || o.kind === 'already')) P.taskMate(ap, r.code.code);   // П53: напарник задания
    try { if (o.kind === 'open' || o.kind === 'already') doActions(o.actions, r.noNet); }
    finally { var hid = finishing.app; finishing = was; }
    // терминалу Twine: «на телефоне ввели код» (условие «пришло с телефона», сессия П9)
    if (o.kind === 'open' && Net.url && r.code && !(r.voice && r.code.term)) {
      var tm = SG.termCodeMsg(game, r.code, state.account, !!r.voice);
      Net.msg(tm.to, tm.kind, tm.body);
    }
    // П31 (06, 170): кнопки у кода — варианты действий на выбор (окно с кнопками; одна без точки — сразу)
    if (r.code && r.code.buttons && r.code.buttons.length && P.btnsShow && (o.kind === 'open' || o.kind === 'already')) {
      if (P.btnsShow(r.code, { title: ap ? (ap.title || ap.name) : o.title, text: o.text || '', blocks: o.blocks })) return;
      // этому персонажу не открыта ни одна кнопка, а своего у кода нет — прежний отказ (или ход чужой игры)
      if (!o.text && !o.blocks.length && !(o.actions || []).length) {
        if (P.mgWatch && P.mgWatch(r.code)) return;
        P.sound('err');
        if (navigator.vibrate) navigator.vibrate(200);
        dialog({ title: ap ? (ap.title || ap.name) + ': ' + game.texts.denied : game.texts.denied, warn: true, cls: ap ? 'instr' : '', text: r.code.denied || '' });
        return;
      }
    }
    var text = o.text || '';
    // П25: код запустил мини-игру этому телефону — без своего ответа окна «ДОСТУП ОТКРЫТ» нет (игра уже на экране)
    if (!mgWas && P.mgRunning && P.mgRunning() && !bad && !text && !o.blocks.length) { P.sound('ok'); return; }
    // П20 (Т15): «После ввода» у кода — 'now' — сразу открыть то, что открыл код (первое по порядку: прибор, блок), без окна;
    // отказ — всегда окном (Т15-2 А); голос — по тому же полю (Т15-3 А). 'window' — всегда окно ответа (и прибор после OK).
    var after = r.code && r.code.after || '';
    if (after === 'now' && !bad) {
      P.sound('ok');
      if (hid) { if (P.openApp) P.openApp(hid); return; }
      if (o.blocks.length) { if (o.fresh.length) glitch(); openBlock(o.blocks[0]); return; }
      return;
    }
    if (after === 'window' && hid && !bad) {
      P.sound('ok');
      dialog({ title: o.title, text: text, blocks: o.blocks, buttons: [{ label: 'OK', fn: function () { if (P.openApp) P.openApp(hid); } }] });
      return;
    }
    // П19 (замечание 2): код открыл скрытый прибор — без своего ответа прибор сразу на экране, окна «ДОСТУП ОТКРЫТ» нет;
    // со своим ответом — сначала окно, прибор — после его закрытия (одно нажатие не путает порядок окон)
    if (hid && !bad) {
      if (!text && !o.blocks.length) { P.sound('ok'); if (P.openApp) P.openApp(hid); return; }
      P.sound('ok');
      dialog({ title: o.title, text: text, blocks: o.blocks, buttons: [{ label: 'OK', fn: function () { if (P.openApp) P.openApp(hid); } }] });
      return;
    }
    // голосом, без ответа и блоков: окно показывает только само действие (сбой, уведомление); иначе — тихо
    if (r.voice && !bad && !text && !o.blocks.length && after !== 'window') { if (!hadDlg && !$('dlg').classList.contains('on')) P.sound('ok'); return; }
    // код без своего ответа, но с действием, которое само показало окно (прибор, данные) — окно действия главнее
    if (!bad && !text && !o.blocks.length && !hadDlg && $('dlg').classList.contains('on')) { P.sound('ok'); return; }
    if (o.left != null) text += (text ? '\n\n' : '') + '**ОСТАЛОСЬ: ' + o.left + '**';
    if (bad) { P.sound('err'); if (navigator.vibrate) navigator.vibrate(200); }
    else { P.sound('ok'); if (o.fresh.length) glitch(); }
    dialog({ title: ap ? (ap.title || ap.name) + (bad ? ': ' + o.title : '') : o.title, warn: bad, cls: ap ? 'instr' : '', text: text, blocks: o.blocks });
  }

  /* П32 (06, 74): к открытым файлам — их пары «М» (видны владельцу вместе с файлом). */
  function withM(list) {
    var ids = list.map(function (b) { return b.id; });
    SG.visibleBlocks(game, flatState()).forEach(function (x) {
      var p = SG.mPair(game, x);
      if (p && ids.indexOf(p.id) >= 0 && ids.indexOf(x.id) < 0) { list = list.concat([x]); ids.push(x.id); }
    });
    return list;
  }

  /* Блок, переданный другим игроком по QR (В4). */
  function gift(b) {
    if (!acc()) return;
    var m = mine();
    var had = SG.visibleBlocks(game, flatState()).some(function (x) { return x.id === b.id; });
    if (m.received.indexOf(b.id) < 0) m.received.push(b.id);
    save();
    renderData();
    P.sound('ok');
    dialog({ title: had ? game.texts.already : 'ПОЛУЧЕНЫ ДАННЫЕ', blocks: [b] });
  }

  /* ---------- действия: местные и через центр ---------- */
  function doActions(actions, noNet, skip) {
    if (!actions || !actions.length) return;
    var x = SG.expandActions(game, actions, { self: state.account, now: Net.now(), vars: state.vars || {}, chapter: state.chapter, rooms: flatState().rooms });
    x.local.forEach(function (l) { if (skip && skip.indexOf(l.kind) >= 0) return; onMsg({ kind: l.kind, body: l.body, to: ['acc:' + state.account], from: { acc: state.account }, local: true }); });
    x.net.forEach(function (m) {
      var o = Object.assign({}, m);
      var delay = o.delay;
      delete o.delay; delete o.local;
      if (m.t === 'set' && (m.local || !Net.up)) onState(m.key, m.value);
      if (m.t === 'msg' && !Net.url && toMe(m.to)) onMsg({ kind: m.kind, body: m.body, to: m.to, from: { acc: state.account }, local: true });
      if (!Net.url || noNet) return;   // noNet — уже отправила служба (голос, П-58)
      if (delay) Net.send({ t: 'timer', id: 'p' + SG.uid('t'), delay: delay, emit: [o] });
      else if (o.t === 'msg') { if (o.id) Net.send(o); else Net.msg(o.to, o.kind, o.body); }   // свой id — центр не повторит (П57)
      else Net.send(o);
    });
  }

  /* П23 (П-81): и «num:<свой номер>» — терминал шлёт «кому: №7», центр доставляет, телефон узнаёт сам. */
  function toMe(to) {
    var a = state.account && game ? acc() : null, num = a && a.num != null && a.num !== '' ? 'num:' + a.num : null;
    return (to || []).some(function (t) { return t === 'all' || (state.account && t === 'acc:' + state.account) || t === 'dev:' + state.dev || (num && String(t) === num); });
  }

  /* ---------- сеть: входящее ---------- */
  /* Терминал (сессия П9) может назвать блок, сбой или функцию не id, а названием — как в редакторе. */
  function byName(kind, b) {
    function find(list, x, key) {
      if (SG.byId(list, x)) return x;
      var t = String(x || '').trim().toLowerCase();
      var hit = list.filter(function (y) { return String(y[key] || '').trim().toLowerCase() === t; })[0];
      return hit ? hit.id : x;
    }
    if (kind === 'open' && Array.isArray(b.blocks)) return Object.assign({}, b, { blocks: b.blocks.map(function (x) { return find(game.blocks, x, 'title'); }) });
    if ((kind === 'glitch' || kind === 'fix') && b.id) return Object.assign({}, b, { id: find(game.glitches, b.id, 'name') });
    if (kind === 'module' && b.id) return Object.assign({}, b, { id: find(SG.MODULES, b.id, 'name') });
    return b;
  }
  function onMsg(o) {
    if (!game) return;
    hook('msg', o);
    if (window.SG_DESK) return;                   // ЦУ-1: ноутбук только смотрит — ни окон игроков, ни звуков (сообщения мастеру — master.js)
    if (!o.local && !toMe(o.to)) return;          // мастерский телефон видит всё, но выполняет только своё
    if (P.lateMsg && P.lateMsg(o)) return;        // П54 (199): давно прошедшее — не догонять
    var b = byName(o.kind, o.body || {});
    if (b.hands && !o.local && P.inHands && !P.inHands()) return;   // П25 (06, 149): «тем, у кого в руках»
    var m = state.account ? mine() : null;
    if (o.kind === 'notify') {
      var ntf = function () { if (P.event) P.event(b, o); else P.notice(b.title, b.text, o); };
      if (P.storyHold && P.storyHold(!!b.dep, ntf)) return;   // П32 (06, 185): идёт первое чтение сюжетного файла — тихо
      ntf();
      return;
    }
    if (o.kind === 'unticker') { if (P.untick) P.untick(b.ev || ''); return; }
    if (o.kind === 'torch' || o.kind === 'beep') { if (P.phoneFx) P.phoneFx(o.kind, b); return; }   // П16: вспышка, короткий сигнал
    if (o.kind === 'game') { if (P.startGame) P.startGame(b.id, b.level); return; }   // П25 (06, 147, 151): мини-игра (уровень)
    if (!m) return;
    if (o.kind === 'open') {
      var ids = (b.blocks || []).filter(function (id) { return SG.byId(game.blocks, id) && m.unlocked.indexOf(id) < 0; });
      ids.forEach(function (id) { m.unlocked.push(id); });
      save();
      renderData();
      var bl = withM(SG.visibleBlocks(game, flatState()).filter(function (x) { return ids.indexOf(x.id) >= 0; }));
      var shw = function () { glitch(); P.sound('note'); dialog({ title: b.title || 'НОВЫЕ ДАННЫЕ', blocks: bl }); };
      if (bl.length && !(P.storyHold && P.storyHold(false, shw))) shw();
    } else if (o.kind === 'module') {
      if (b.on === 'open') { openSecret(b.id); return; }   // П17: скрытая программа — до выхода
      m.mods[b.id] = b.on || 'on';
      save();
      renderModules();
    } else if (o.kind === 'app') {
      if (m.apps.indexOf(b.id) < 0) m.apps.push(b.id);
      save();
      renderModules();
      var ap = SG.byId(game.apps, b.id);
      if (ap && ap.hidden && SG.allowed(ap.who, state.account)) {
        // П17: скрытый прибор — сразу на экране. П19: открыт кодом — без окна ответа (или после него), см. finish()
        // П46 (Т69-5 а): скрытый инвентарь — открытый кодом предмет виден в ИНВ, пока игрок не уйдёт из ИНВ
        if (shownApps.indexOf(ap.id) < 0) shownApps.push(ap.id);
        if (finishing) { finishing.app = ap; return; }
        setTimeout(function () { if (P.openApp) P.openApp(ap); }, 350);
        return;
      }
      if (ap && SG.allowed(ap.who, state.account)) { P.sound('note'); dialog({ title: 'ДОСТУПЕН ПРИБОР', text: '**' + ap.name + '**\n\nВкладка «ИНВ».' }); }
    } else if (o.kind === 'signed') {
      var p = m.pendingSign[b.key];
      if (!p) return;
      delete m.pendingSign[b.key];
      var code = SG.byId(game.codes, p.code);
      if (!code) return;
      var r = { kind: 'code', code: code, ok: true, variant: SG.pickVariant(code, flatState()) };
      finish(r, 1, { ok: true, signers: b.signers }, SG.toolOf(game, code.app));
    } else hook('kind:' + o.kind, b, o);
  }

  /* П13 (Т4-3): общие переменные — состояние центра «var:имя»; на телефоне — копия state.vars, «{{имя}}» в текстах. */
  function fillVars(text) { return game ? SG.fillVars(text, game, state && state.vars, state && state.account) : text; }
  P.fillVars = fillVars;
  P.openBlock = openBlock;   // П64
  var varsPaint = 0;
  function onState(key, value) {
    if (!game) return;
    // П20: личные (var:имя@id) — так же, «за N мин» (win:имя[@id]:N) — в state.vars под ключом «win:…»
    if (/^var:|^win:/.test(key)) {
      var vn = /^var:/.test(key) ? key.slice(4) : key;
      state.vars = state.vars || {};
      if (value === null || value === undefined) delete state.vars[vn]; else state.vars[vn] = value;
      saveSoon();
      clearTimeout(varsPaint);
      varsPaint = setTimeout(function () {
        if (state.account && mine()) {
          renderData();
          var open = $('view').classList.contains('on') && openNow;
          if (open && !open.story) openBlock(open);   // П32: сюжетный файл не перерисовывать — запись, вспышка и таймер идут дальше
        }
        if (state.account && acc()) renderBar();
        hook('vars', vn);
      }, 50);
      return;
    }
    if (/^room:/.test(key)) {   // П57: статусы отсеков — и без сети
      state.roomSt = state.roomSt || {};
      if (value == null) delete state.roomSt[key]; else state.roomSt[key] = value;
      saveSoon();
    }
    if (key === 'chapter' && value && value.n) {
      // побеждает более позднее решение: центр или местный код главы
      if ((value.at || 0) <= (state.chapterAt || 0)) return;
      if (value.n === state.chapter) { state.chapterAt = value.at; save(); return; }
      if (value.n < state.chapter && !value.force) return;
      setChapter(value.n, value.at);
      return;
    }
    hook('state', key, value);
  }

  /* hello центру; П16: пакет (название и версия) и режим голоса — для пульта «ТЕЛЕФОНЫ». */
  function helloObj() {
    var a = acc();
    return { role: state.masterDev ? 'master' : 'phone', dev: state.dev, acc: state.account || null,
      num: a && a.num ? a.num : null, name: a ? a.name : (state.masterDev ? (window.SG_DESK ? 'Ноутбук мастера' : 'Мастер') : ''), ver: window.SG_APP_VERSION || '',
      pack: game ? { t: game.title || '', v: game.version || 0 } : null,
      vmode: a ? ((a.modules || []).indexOf('voice') >= 0 ? (a.voiceMode || 'always') : 'off') : null };
  }
  P.helloObj = helloObj;
  function helloNet() {
    if (!Net.url) return;
    Net.setHello(helloObj());
  }
  /* П-62: адреса центра нет (QR «СЕТЬ» не сканировали) — после входа телефон ищет центр сам. */
  function autoNet() {
    return !!(game && state.account && !state.masterDev && (game.chat || {}).auto !== false);
  }
  function startNet() {
    if (game && game.intro) return;   // П71: ознакомительная — без сети
    if (window.SG_DESK && !P.deskIn) return;   // ЦУ-1: ноутбук — после мастерского кода
    if ((!state.net || !state.net.url) && autoNet()) state.net = { url: Net.AUTO, epoch: state.net && state.net.epoch || null, seq: state.net && state.net.seq || 0 };
    if (!state.net || !state.net.url) return;
    Net.start(state.net.url, helloObj(), state.net);
  }
  Net.on('msg', onMsg);
  Net.on('state', onState);
  Net.on('welcome', function (w) {
    state.net = state.net || {};
    state.net.epoch = w.epoch;
    state.vars = {}; state.roomSt = {};
    Object.keys(w.state || {}).forEach(function (k) { onState(k, w.state[k]); });
    if (state.masterDev && game) {
      var ver = rulesVer();
      if (w.rulesVer !== ver && !(window.SG_DESK && w.rulesVer)) Net.send({ t: 'rules', ver: ver, list: SG.centerRules(game) });
    }
    save();
    renderNetDot();
    hook('net', true);
  });
  Net.on('seq', function (n) { if (state.net) { state.net.seq = n; state.net.epoch = Net.epoch; saveSoon(); } });
  Net.on('status', function (up) { renderNetDot(); hook('net', up); });
  Net.on('reset', function () { state.vars = {}; if (state.net) { state.net.seq = 0; state.net.epoch = Net.epoch; save(); } });
  // центр нашёл себя по запасному адресу (шлюз точки доступа) — запомнить
  Net.on('moved', function (u) { if (state.net && u) { state.net.url = u; save(); } });
  // П-39: этот персонаж уже в сети на другом телефоне — вход блокируется
  Net.on('busy', function (o) {
    if (!o || o.acc !== state.account) return;
    var a = acc();
    state.account = null;
    folder = []; zdnSub = '';
    save();
    route();
    dialog({ title: game ? game.texts.busy : 'ЭТОТ ПЕРСОНАЖ УЖЕ В СЕТИ', warn: true,
      text: (a ? '«' + a.name + '» ' : 'Этот персонаж ') + 'уже в сети на другом телефоне. Вход заблокирован. Если тот телефон выключен или потерял связь — подождите полминуты и войдите снова.' });
    P.sound('err');
  });
  function rulesVer() { return (game.title || '') + ':' + game.version + ':' + JSON.stringify(SG.centerRules(game)).length; }
  var saveT = 0;
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 800); }

  function makePad(box, onEnter) {
    box.innerHTML = '<div class="code-field"><input type="text" inputmode="none" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32"><button class="kb">ABC</button></div>' +
      '<div class="pad"></div>';
    var input = box.querySelector('input');
    var pad = box.querySelector('.pad');
    var kb = box.querySelector('.kb');
    '1 2 3 4 5 6 7 8 9 ⌫ 0 ВВОД'.split(' ').forEach(function (k) {
      var b = document.createElement('button');
      b.textContent = k;
      if (k === 'ВВОД') b.className = 'ok';
      if (k === '⌫') b.className = 'del';
      b.addEventListener('click', function () {
        P.sound('key');
        if (k === '⌫') input.value = input.value.slice(0, -1);
        else if (k === 'ВВОД') submit();
        else if (input.value.length < 32) input.value += k;
      });
      pad.appendChild(b);
    });
    function submit() {
      var v = input.value;
      if (!SG.norm(v)) return;
      input.value = '';
      input.blur();
      onEnter(v);
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    // «ABC»: буквы — своей клавиатурой вместо цифр (П-54); системная — только если так выбрано в редакторе
    var letters = null;
    function sysKbd() {
      input.setAttribute('inputmode', 'text');
      input.blur();
      setTimeout(function () { input.focus(); }, 50);
    }
    function mode(m) {
      box.dataset.mode = m;
      pad.hidden = m !== 'pad';
      if (letters) letters.hidden = m !== 'abc';
      if (m !== 'sys') input.setAttribute('inputmode', 'none');
      kb.textContent = m === 'pad' ? 'ABC' : '123';
    }
    kb.addEventListener('click', function () {
      P.sound('key');
      if (box.dataset.mode && box.dataset.mode !== 'pad') { mode('pad'); input.blur(); return; }
      if (P.kbdMode && P.kbdMode() === 'sys') { mode('sys'); kb.textContent = '123'; sysKbd(); return; }
      if (!letters) {
        letters = P.kbd(input, { upper: true, enter: submit, start: 'en', sys: P.kbdMode() === 'both' ? function () { mode('sys'); sysKbd(); } : null });
        letters.layout('en');
        box.appendChild(letters);
      }
      mode('abc');
    });
    box.resetPad = function () { mode('pad'); };
    return input;
  }

  /* ---------- мастер ---------- */
  /* Версия WebView и экран — для разбора «съехавшего» интерфейса на старых телефонах (Redmi Note 6 Pro). */
  P.webview = function () {
    var m = /Chrome\/(\d+)/.exec(navigator.userAgent || '');
    return 'WebView: ' + (m ? 'Chrome ' + m[1] : '?') + (m && +m[1] < 90 ? ' (СТАРЫЙ — обновите в Play Маркете: на Android 7–9 — «Google Chrome», на Android 10+ — «Android System WebView»; версии «Dev» и «Beta» не нужны)' : '') +
      ' · экран ' + window.innerWidth + '×' + window.innerHeight + ' · масштаб ' + (window.devicePixelRatio || 1);
  };
  function master() {
    var form = document.createElement('div');
    var a = acc();
    form.innerHTML = '<p>' + (a ? 'Аккаунт: <b>' + SG.esc(a.name) + '</b>' : 'Аккаунт не выбран') + '<br>Пакет: ' +
      SG.esc(game.title) + ', версия ' + SG.esc(String(game.version)) + '<br>Приложение: ' + SG.esc(window.SG_APP_VERSION || '—') + '<br>' + SG.esc(P.webview()) + '</p>' +
      '<label class="field">Глава<select id="m-chap"></select></label>';
    var sel = form.querySelector('select');
    game.chapters.forEach(function (c, i) {
      var o = document.createElement('option');
      o.value = i + 1;
      o.textContent = c.name;
      if (i + 1 === state.chapter) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      state.chapter = +sel.value;
      state.chapterAt = Net.now();
      save();
      applyTheme();
      if (acc()) { renderBar(); renderData(); }
    });
    dialog({
      title: 'РЕЖИМ МАСТЕРА',
      html: form,
      buttons: [
        { label: 'Пульт мастера (сеть)', fn: function () { P.console(); } },
        { label: 'Сменить аккаунт', fn: function () { state.account = null; save(); helloNet(); route(); } },
        a ? { label: 'Повторить первый вход (ожидание, разрешения, звук, цвет)', cls: 'dim', fn: function () { P.firstRun(true); } } : null,
        { label: 'Голос: проверка и замер', cls: 'dim', fn: function () { P.voiceDiag(); } },
        { label: 'Сбросить прогресс этого телефона', cls: 'warn', fn: function () {
          dialog({ title: 'СБРОСИТЬ ВСЁ?', warn: true, text: 'Аккаунт, глава и все открытые данные на этом телефоне будут стёрты.',
            buttons: [
              { label: 'Да, сбросить', cls: 'warn', fn: function () { resetPhone(); } },
              { label: 'Отмена', cls: 'dim' }
            ] });
        } },
        { label: 'Загрузить другой пакет', cls: 'dim', fn: function () { $('file').click(); } },
        { label: 'Закрыть', cls: 'dim' }
      ]
    });
  }

  /* ---------- сканер QR (вкладка, экран входа, приборы) ---------- */
  /* Один сканер на всё: start(видео, сообщение, обработчик кода). */
  var scan = { stream: null, timer: 0, canvas: document.createElement('canvas'), busy: false, video: null, msg: null, cb: null, owner: '' };
  function setScanMsg(t) { if (scan.msg) scan.msg.textContent = t; }
  function startCam(video, msg, cb, owner, facing) {
    facing = facing || 'environment';
    if (scan.stream && scan.owner === owner && scan.facing === facing) return;
    stopCam();
    scan.facing = facing;
    scan.video = video; scan.msg = msg; scan.cb = cb; scan.owner = owner;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setScanMsg('КАМЕРА НЕДОСТУПНА'); return; }
    setScanMsg('ПОДКЛЮЧЕНИЕ…');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false })
      .then(function (s) {
        if (scan.owner !== owner || scan.stream) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        scan.stream = s;
        video.srcObject = s;
        var pp = video.play(); if (pp && pp.catch) pp.catch(function () { /* окно закрыли раньше, чем видео пошло */ });
        video.parentNode.classList.add('scanning');
        hook('camOn', owner);
        if (!cb) { setScanMsg(''); return; }   // камера-улика: без поиска QR
        torchBtn(s);
        setScanMsg(P.scanBlocked && P.scanBlocked() ? game.texts.scanFail : 'НАВЕДИТЕ НА QR-КОД');
        scan.timer = setInterval(tick, 150);
      })
      .catch(function (e) {
        setScanMsg(e && e.name === 'NotAllowedError' ? 'НЕТ РАЗРЕШЕНИЯ НА КАМЕРУ' : 'КАМЕРА НЕДОСТУПНА');
      });
  }
  /* П56 (06, 178): фонарик одним нажатием — кнопка на видео, если камера телефона его умеет */
  function torchBtn(s) {
    var box = scan.video.parentNode, tr = s.getVideoTracks()[0], b = box.querySelector('.scan-torch'), cap = tr && tr.getCapabilities ? tr.getCapabilities() : {}, on = false;
    if (b) b.remove();
    if (!cap || !cap.torch) return;
    b = document.createElement('button');
    b.className = 'scan-torch';
    b.type = 'button';
    b.textContent = '☀';
    b.setAttribute('aria-label', 'Фонарик');
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      on = !on;
      tr.applyConstraints({ advanced: [{ torch: on }] }).then(function () { b.classList.toggle('on', on); }).catch(function () { on = false; b.remove(); });
    });
    box.appendChild(b);
  }
  function stopCam(owner) {
    if (owner && scan.owner !== owner) return;
    if (scan.video) { var tb = scan.video.parentNode.querySelector('.scan-torch'); if (tb) tb.remove(); }
    clearInterval(scan.timer);
    if (scan.stream) scan.stream.getTracks().forEach(function (t) { t.stop(); });
    scan.stream = null;
    if (scan.video) { scan.video.srcObject = null; scan.video.parentNode.classList.remove('scanning'); }
    hook('camOff', scan.owner);
    scan.owner = '';
  }
  // П46 (Т69-2 а): раздела «СКАНЕР» нет — общий скан QR кнопкой во вкладке КОД (поверх, как на экране входа)
  function stopScan() { stopCam('tab'); }
  function tick() {
    var v = scan.video;
    if (!scan.cb || scan.busy || !v || !v.videoWidth || $('dlg').classList.contains('on')) return;
    if (P.scanBlocked && P.scanBlocked()) { setScanMsg(game.texts.scanFail); return; }
    var w = v.videoWidth, hh = v.videoHeight;
    var k = Math.min(1, 640 / Math.max(w, hh));
    var c = scan.canvas;
    c.width = Math.round(w * k);
    c.height = Math.round(hh * k);
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(v, 0, 0, c.width, c.height);
    var img = ctx.getImageData(0, 0, c.width, c.height);
    var res = window.jsQR(img.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
    if (res && res.data) {
      var text = res.data.trim();
      var now = Date.now();
      if (text === lastCode.v && now - lastCode.t < 3000) return;
      lastCode = { v: text, t: now };
      if (navigator.vibrate) navigator.vibrate(80);
      P.sound('scan');   // П25 (06, 152): свой звук «QR отсканирован» (иначе — как «принят»)
      if (scan.cb) scan.cb(text.replace(/^SG:/i, ''));
    }
  }
  var lastCode = { v: '', t: 0 };
  $('code-scan').addEventListener('click', function () {
    P.sound('key');
    scanOverlay('СКАНЕР', 'QR «СЕТЬ», мастерский код или код с места', function (code) {
      closeTop();
      setTimeout(function () { found(code); }, 60);
    });
  });
  function found(text) {
    var code = String(text).replace(/^SG:/i, '');
    hook('scan', code);   // П16: событие телефона «отсканирован QR»
    enter(code, 'scan');
  }

  /* Сканер поверх (экран входа: QR «СЕТЬ», код входа, мастер; приборы — только камера). */
  /* item — окно предмета (П55; 06, 177): {desc, voice, cam, give()} — камера сама не включается (кнопка «ВКЛ»; cam — вызван
     голосом, сразу с камерой), «?» — описание и голосовая команда, give — кнопка «ОТДАТЬ» */
  function scanOverlay(title, hint, cb, cls, item) {
    var bar = $('scanlay-btns'), on = false;
    bar.innerHTML = '';
    bar.hidden = !item;
    function add(cl, text, fn) { var b = document.createElement('button'); b.className = 'btn ' + cl; b.textContent = text; b.addEventListener('click', fn); bar.appendChild(b); return b; }
    function cam(v) {
      on = v;
      pw.textContent = v ? 'ВЫКЛ' : 'ВКЛ';
      pw.classList.toggle('on', v);
      $('scanlay').classList.toggle('cam-off', !v);
      if (v) startCam($('scanlay-video'), $('scanlay-msg'), cb, 'lay'); else { stopCam('lay'); $('scanlay-msg').textContent = 'КАМЕРА ВЫКЛЮЧЕНА'; }
    }
    var pw = item ? add('sl-pw', 'ВКЛ', function () { P.sound('key'); cam(!on); }) : null;
    if (item && (item.desc || item.voice)) add('sl-help dim', '?', function () {
      P.sound('key');
      dialog({ title: title, cls: 'instr-help', text: [item.desc, item.voice ? '🎙 «' + item.voice + '»' : ''].filter(Boolean).join('\n\n') });
    });
    if (item && item.give) add('sl-give dim', 'ОТДАТЬ', function () { P.sound('key'); item.give(); if (!on) cam(true); });
    $('scanlay-title').textContent = title;
    $('scanlay-hint').textContent = hint || '';
    $('scanlay').className = 'overlay' + (cls ? ' ' + cls : '');
    pushLayer('scanlay', function () { stopCam('lay'); });
    if (P.depCam && P.depCam()) {   // П59 (357): камера рябит, наводится через 10 с
      var cb0 = cb, ok = Date.now() + (window.SG_CAM_MS || 10000);
      $('scanlay').classList.add('dep-cam');
      setTimeout(function () { $('scanlay').classList.remove('dep-cam'); }, ok - Date.now());
      cb = function (code) { if (Date.now() >= ok) cb0(code); };
    }
    if (item) cam(!!item.cam); else startCam($('scanlay-video'), $('scanlay-msg'), cb, 'lay');
  }
  $('scanlay-back').addEventListener('click', function () { closeTop(); });
  $('login-scan').addEventListener('click', function () {
    scanOverlay('СКАНЕР', 'QR «СЕТЬ», код входа или мастерский код', function (code) {
      closeTop();
      setTimeout(function () { enter(code, 'scan'); }, 60);
    });
  });

  /* ---------- приём SSTV (функция «sstv» у аккаунта) ---------- */
  var radio = { stream: null, ctx: null, node: null, dec: null, img: null, t: 0 };
  function sstvStatus(t) { $('sstv-status').textContent = t; }
  function sstvDraw(img) {
    var c = $('sstv-canvas');
    if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; }
    var x = c.getContext('2d');
    x.putImageData(new ImageData(img.rgba, img.width, img.height), 0, 0);
    $('sstv-idle').style.display = 'none';
  }
  function startRadio() {
    if (radio.stream || !window.SGSSTV) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { sstvStatus('МИКРОФОН НЕДОСТУПЕН'); return; }
    sstvStatus('ВКЛЮЧЕНИЕ…');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      .then(function (s) {
        if (!$('tab-sstv').classList.contains('on')) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        radio.stream = s;
        var AC = window.AudioContext || window.webkitAudioContext;
        radio.ctx = new AC();
        var src = radio.ctx.createMediaStreamSource(s);
        radio.node = radio.ctx.createScriptProcessor(4096, 1, 1);
        radio.dec = new window.SGSSTV.Decoder(radio.ctx.sampleRate, {
          onStart: function (e) {
            $('sstv-mode').textContent = e.mode.toUpperCase();
            sstvStatus('ПРИЁМ…');
            var c = $('sstv-canvas'); c.width = e.width; c.height = e.height;
            c.getContext('2d').fillRect(0, 0, e.width, e.height);
            $('sstv-idle').style.display = 'none';
            if (navigator.vibrate) navigator.vibrate(80);
          },
          onLine: function (img) {
            radio.img = img;
            var now = Date.now();
            if (now - radio.t > 120 || img.rows === img.height) { radio.t = now; sstvDraw(img); }
            $('sstv-prog').style.width = (img.rows / img.height * 100) + '%';
            sstvStatus('ПРИЁМ: СТРОКА ' + img.rows + ' / ' + img.height);
          },
          onDone: function (img) {
            sstvDraw(img);
            sstvStatus('ПРИНЯТО' + (img.rows < img.height ? ' ЧАСТИЧНО' : ''));
            $('sstv-prog').style.width = '0';
            keepSstv(img);
            if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
            sstvDone(img);
          }
        });
        radio.modem = window.SGModem ? new window.SGModem.Decoder(radio.ctx.sampleRate, heard) : null;
        radio.node.onaudioprocess = function (ev) {
          var data = ev.inputBuffer.getChannelData(0);
          radio.dec.push(data);
          if (radio.modem) radio.modem.push(data);
          $('sstv-level').style.width = Math.min(100, radio.dec.level * 300) + '%';
        };
        src.connect(radio.node);
        radio.node.connect(radio.ctx.destination);   // иначе ScriptProcessor молчит
        if (radio.ctx.state === 'suspended') radio.ctx.resume();
        $('sstv-toggle').textContent = 'ВЫКЛЮЧИТЬ ПРИЁМ';
        sstvStatus('ОЖИДАНИЕ СИГНАЛА…');
      }).catch(function (e) {
        sstvStatus(e && e.name === 'NotAllowedError' ? 'НЕТ РАЗРЕШЕНИЯ НА МИКРОФОН' : 'МИКРОФОН НЕДОСТУПЕН');
      });
  }
  /* Код из звука (М1) или метка перед картинкой (Д2): метку показываем, когда картинка принята. */
  function heard(code) {
    if (navigator.vibrate) navigator.vibrate(80);
    if (radio.dec && radio.dec.img) { radio.label = code; sstvStatus('МЕТКА ПРИНЯТА · ПРИЁМ…'); return; }
    radio.label = code;
    setTimeout(function () {
      // метка перед SSTV: ждём начала картинки 4 с, иначе это просто код
      if (radio.label === code && !(radio.dec && radio.dec.img)) { radio.label = null; enter(code, 'radio'); }
    }, 4000);
  }
  /* Картинка принята: метка → её код; QR внутри картинки → как отсканированный (Д3). */
  function sstvDone(img) {
    var label = radio.label;
    radio.label = null;
    setTimeout(function () {
      if (label) { enter(label, 'radio'); return; }
      try {
        var q = window.jsQR(img.rgba, img.width, img.rows, { inversionAttempts: 'attemptBoth' });
        if (q && q.data) enter(q.data.trim().replace(/^SG:/i, ''), 'scan');
      } catch (e) { /* нет QR */ }
    }, 400);
  }
  /* Звук из блока (mp3) → приёмник, без микрофона (Д4). */
  P.decodeFile = function (url) {
    closeTop();
    setTab('sstv');
    stopRadio();
    sstvStatus('РАСШИФРОВКА ЗАПИСИ…');
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = new AC();
    fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return ctx.decodeAudioData(b); }).then(function (buf) {
      var rate = buf.sampleRate, data = buf.getChannelData(0);
      var got = null, label = null;
      var dec = new window.SGSSTV.Decoder(rate, { onStart: function (e) { $('sstv-mode').textContent = e.mode.toUpperCase(); }, onDone: function (img) { got = img; } });
      var md = window.SGModem ? new window.SGModem.Decoder(rate, function (c) { label = c; }) : null;
      for (var i = 0; i < data.length; i += 8192) { var ch = data.subarray(i, i + 8192); dec.push(ch); if (md) md.push(ch); }
      dec.push(new Float32Array(rate * 2));
      ctx.close();
      if (got) {
        sstvDraw(got);
        keepSstv(got);
        sstvStatus('ЗАПИСЬ РАСШИФРОВАНА');
        radio.label = label;
        sstvDone(got);
      } else if (label) { sstvStatus('КОД ИЗ ЗАПИСИ'); enter(label, 'radio'); }
      else sstvStatus('В ЗАПИСИ НЕТ СИГНАЛА');
    }).catch(function (e) { sstvStatus('ЗАПИСЬ НЕ ЧИТАЕТСЯ'); });
  };
  function stopRadio() {
    if (radio.node) { radio.node.onaudioprocess = null; try { radio.node.disconnect(); } catch (e) { /* уже */ } }
    if (radio.ctx) radio.ctx.close();
    if (radio.stream) radio.stream.getTracks().forEach(function (t) { t.stop(); });
    radio.stream = radio.ctx = radio.node = radio.dec = radio.modem = null;
    $('sstv-toggle').textContent = 'ВКЛЮЧИТЬ ПРИЁМ';
    $('sstv-level').style.width = '0';
    $('sstv-prog').style.width = '0';
    sstvStatus('ПРИЁМНИК ВЫКЛЮЧЕН');
  }
  $('sstv-toggle').addEventListener('click', function () { radio.stream ? stopRadio() : startRadio(); });
  /* принятая картинка остаётся у игрока (последние 12) */
  function keepSstv(img) {
    var c = document.createElement('canvas');
    c.width = img.width; c.height = img.rows;
    c.getContext('2d').putImageData(new ImageData(img.rgba.slice(0, img.width * img.rows * 4), img.width, img.rows), 0, 0);
    var m = mine();
    m.sstv = m.sstv || [];
    m.sstv.unshift({ at: Date.now(), mode: img.mode, src: c.toDataURL('image/jpeg', 0.85) });
    m.sstv.length = Math.min(m.sstv.length, 12);
    save();
    renderSstvGot();
  }
  function renderSstvGot() {
    var box = $('sstv-got');
    box.innerHTML = '';
    var list = (state.account && mine().sstv) || [];
    $('sstv-got-title').style.display = list.length ? '' : 'none';
    list.forEach(function (it) {
      var f = document.createElement('figure');
      var im = document.createElement('img');
      im.src = it.src;
      im.addEventListener('click', function () { zoom(it.src); });
      var cap = document.createElement('figcaption');
      var d = new Date(it.at);
      cap.textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ' · ' + it.mode;
      f.appendChild(im); f.appendChild(cap);
      box.appendChild(f);
    });
  }
  /* Вкладки функций: включены у аккаунта (с главы), включены/сломаны кодами; иначе скрыты или «нет доступа». */
  var MODTABS = ['chat', 'sstv', 'photo', 'notes', 'spy', 'hack'];
  function modState(id) {
    var a = acc(), tm = a && P.tempMod ? P.tempMod(id) : null;   // П61: временный инструмент
    return tm || (a ? SG.moduleState(game, a, state.chapter, mine().mods, id) : 'hidden');
  }
  function hasModule(id) { return modState(id) === 'on'; }
  /* Нижнее меню (П14): порядок, названия, скрытые вкладки — из пакета (game.menu). */
  function menuHidden(id) { return SG.menuOff(game, flatState(), id); }
  function applyMenu() {
    var nav = $('tabs');
    SG.menuTabs(game).forEach(function (m) {
      var b = nav.querySelector('button[data-tab=' + m.tab + ']');
      if (!b) return;
      b.textContent = m.text;
      nav.appendChild(b);
    });
    var sst = nav.querySelector('button[data-tab=sstv]');
    if (sst) nav.appendChild(sst);
    // П44: после ЗАМЕТОК; П70: названия и порядок — как на терминале, ФАЙЛЫ — «ЛИЧНОЕ» (своё название из меню — важнее)
    var ds = SG.docSecs(game), dn = SG.docSecNames(game), dm = SG.menuTabs(game).filter(function (m) { return m.tab === 'data'; })[0];
    DOCSECS.forEach(function (t) {
      var b = nav.querySelector('button[data-tab=' + t + ']'), old = { news: 'НОВОСТИ', agit: 'АГИТАЦИЯ', video: 'ВИДЕО' }[t] || '';
      b.textContent = ds ? dn[SG.DOC_TABS.indexOf(t)].toUpperCase() : old;
      nav.appendChild(b);
    });
    if (ds && dm && !dm.label) nav.querySelector('button[data-tab=data]').textContent = game.intro ? game.texts.docIntro || SG.DEFAULT_TEXTS.docIntro : game.texts.docMine || SG.DEFAULT_TEXTS.docMine;
    nav.appendChild(nav.querySelector('button[data-tab=tasks]'));   // П37: ЗДН — не в game.menu, в конце (первой не открывается)
    ['data', 'code'].forEach(function (id) { nav.querySelector('button[data-tab=' + id + ']').hidden = menuHidden(id); });
    $('code-scan').hidden = menuHidden('scan');   // П46: «Сканер» скрыт в меню пакета — нет и кнопки в КОД
  }
  function firstTab() {
    var b = Array.prototype.filter.call(document.querySelectorAll('#tabs button'), function (x) { return !x.hidden; })[0];
    return b ? b.dataset.tab : 'data';
  }
  function renderModules() {
    if (!acc()) return;
    applyMenu();
    MODTABS.forEach(function (id) {
      var st = modState(id);
      var b = document.querySelector('#tabs button[data-tab=' + id + ']');
      b.hidden = st === 'hidden' || menuHidden(id) || (secretOf(id) && P.secretTab !== id);
      b.classList.toggle('broken', st === 'broken' || st === 'denied');
    });
    document.querySelector('#tabs button[data-tab=tasks]').hidden = false;   // П37: ЗДН есть у всех
    menuSync();
    var cur = document.querySelector('#tabs button.on');
    if (cur && cur.hidden) setTab(firstTab());
    else if (cur) { var t = cur.dataset.tab; if (MODTABS.indexOf(t) >= 0 && modState(t) !== 'on') setTab(t); }
    if (hasModule('sstv')) renderSstvGot();
    hook('modules');
  }

  /* ---------- вкладки ---------- */
  var TABS = ['data', 'tasks', 'code', 'chat', 'sstv', 'photo', 'notes'].concat(DOCSECS, ['spy', 'hack', 'off', 'menu']);
  /* П37 (К3; Т44-2 в — П-115; 06, 532): нижнее меню #menu — 5 вкладок (SG.MENU_GROUPS); прежние вкладки — разделы.
     П39 (К3-б; П-120, П-121): разделы вкладки — отдельный экран-меню #tab-menu вместо полосы: «иконки» — сетка шириной 3
     (иконка 9×9 и короткое название, новое — точка в углу, Т57-3 в) или «классика» — строками, как папки (Т57-4 а);
     вид — своя настройка игрока state.secLook (Т57-2 б), не та, что у нижнего меню (state.menuLook). Вкладка с одним
     доступным разделом открывает его сразу (Т57-1 в). #tabs — только список разделов (скрыт): у кнопки раздела hidden —
     «раздел недоступен», data-n — счётчик. Над разделом — строка пути #secbar «‹ ДОК / ФАЙЛЫ / Схемы» (папки ФАЙЛОВ —
     тем же путём, Т57-4 а): «‹» — на уровень выше, имя вкладки — к экрану-меню.
     П46 (К4-а; 06, 832, 834, 835; Т69 — П-132): у ИНВ не разделы, а предметы (invItems): три основных («осмотреть»,
     «использовать», «особое» — 177) → радио → остальные по порядку появления (камера, приборы, планшеты — 836) →
     «Настройка» (последняя, серая). «Настройка» — долгое нажатие 2 с (заливка слева направо): у всех предметов галочки
     (по умолчанию сняты); отмеченный — сразу вкладкой справа от КОД (mine().pins, с П56 — по порядку отметки); выход — другая
     вкладка или снова долгое нажатие. «Отдельные вкладки» (Т56-5 а, state.outTabs) отменены 834 и не читаются (Т69-У3). */
  var cfgMode = false, shownApps = [], HOLD_MS = 2000;
  var curGroup = 'dok', onMenu = false;
  /* П39 (К3-б2; Т56-6 б): ПЕРЕХВАТ или ВЗЛОМ, открытый из настроек (или кодом, сеансом), — временная вкладка справа;
     переход на другую вкладку её убирает. */
  var tempTab = null;
  function openProg(t) {
    if (SG.MENU_PROGS.indexOf(t) < 0) return;
    var b = document.querySelector('#tabs button[data-tab=' + t + ']');
    if (!b || b.hidden) return;
    setTab(t);
  }
  P.openProg = openProg;
  P.tempTab = function () { return tempTab; };
  /* П40 (Т59-7 б): пока идёт сеанс программы, временная вкладка остаётся; кончился — пропадает (если не открыта). */
  function progBusy(t) { return t === 'spy' ? !!(P.spyBusy && P.spyBusy()) : t === 'hack' ? !!(P.hackBusy && P.hackBusy()) : false; }
  setInterval(function () { if (tempTab && P.tabName !== tempTab && !progBusy(tempTab)) { tempTab = null; menuSync(); } }, 1500);
  function secLabel(t) { var b = document.querySelector('#tabs button[data-tab=' + t + ']'); return b ? b.textContent : t; }
  /* Предметы ИНВ: {key, label, icon, act, tab (у камеры — экран), cls, cnt, color, radio, cfg}. */
  function invItems() {
    if (!game || !acc()) return [];
    var m = mine(), at = m.invAt, now = Date.now(), ch = false, rest = [];
    var base = SG.BASE_TOOLS.map(function (t) { return { key: t.id, label: t.name, icon: t.id, act: function () { useTool(t); } }; });
    var pb = document.querySelector('#tabs button[data-tab=photo]');
    if (pb && !pb.hidden) rest.push({ key: 'photo', label: pb.textContent, icon: 'photo', tab: 'photo', cls: pb.classList.contains('broken') ? ' broken' : '',
      act: function () { setTab('photo'); } });
    (P.appList ? P.appList(shownApps) : []).filter(function (a) { return !menuHidden('apps') || shownApps.indexOf(a.id) >= 0; }).forEach(function (a) {
      rest.push({ key: 'app-' + a.id, label: a.name, icon: 'apps', color: a.color || '', cnt: P.appLeftText ? P.appLeftText(a) : '', act: function () { P.openApp(a); } });
    });
    (P.resItems ? P.resItems() : []).forEach(function (x) { rest.push(x); });   // П58: вещества
    (P.psyItems ? P.psyItems() : []).forEach(function (x) { rest.push(x); });   // П66
    (P.tabletItems ? P.tabletItems() : []).forEach(function (x) { rest.push(x); });   // П68: инструмент ремонта
    (P.tempItems ? P.tempItems() : []).forEach(function (x) { rest.push(x); });   // П61
    SG.tabletBlocks(game, flatState()).forEach(function (b) {
      rest.push({ key: 'tab-' + b.id, label: game.texts.tabName || 'ПЛАНШЕТ', icon: 'tab', cls: P.tabletCls ? P.tabletCls(b) : '', act: function () { openTablet(b); } });
    });
    rest.forEach(function (x, i) { x.i = i; if (!at[x.key]) { at[x.key] = now; ch = true; } });
    if (ch) saveSoon();
    rest.sort(function (a, b) { return at[a.key] - at[b.key] || a.i - b.i; });
    var rdo = P.radioHas && P.radioHas() ? [{ key: 'radio', label: 'РАДИО', radio: true, act: function () { P.radioTap(); } }] : [];
    return base.concat(rdo, rest, [{ key: 'cfg', label: 'НАСТРОЙКА', icon: 'cfg', cfg: true }]);
  }
  // иконка предмета: своя из пакета (game.menuIcons['app-<id>'] — конструктор Twine), иначе по виду предмета
  function itemIcon(x) { return game ? SG.menuIcon(game, x.key) || SG.menuIcon(game, x.icon) : null; }
  P.invItems = function () { return invItems().map(function (x) { return x.key; }); };
  function pins() { return acc() && Array.isArray(mine().pins) ? mine().pins : []; }
  // закреплённые предметы, которые сейчас есть в ИНВ, — по порядку ИНВ
  // П56 (Т71-4 б): вкладки — по порядку отметки, последняя отмеченная — крайняя справа
  function pinned() { var p = pins(); return invItems().filter(function (x) { return !x.cfg && p.indexOf(x.key) >= 0; }).sort(function (a, b) { return p.indexOf(a.key) - p.indexOf(b.key); }); }
  function pinTop(x) { return 'pin-' + x.key; }
  function groups() {
    return SG.MENU_GROUPS.map(function (g) { return [g[0], g[1], g[2].slice()]; })
      .concat(pinned().map(function (x) { return [pinTop(x), x.label, x.tab ? [x.tab] : [], x]; }), tempTab ? [[tempTab, secLabel(tempTab), [tempTab]]] : []);
  }
  function groupItem(g) { var x = groups().filter(function (y) { return y[0] === g; })[0]; return x && x[3] || null; }
  /* Основной предмет (177): сканер QR с названием сверху; ответ — по коду с этим предметом, иначе по общему коду. */
  function useTool(t, voice) {
    P.sound('key');
    var f = SG.baseInfo(game, t.id);
    scanOverlay(t.name, 'Наведите камеру на QR-код', function (code) { hook('scan', code); enter(code, 'scan', t.id); }, 'instr', { desc: f.desc, voice: SG.toolPhrase(game, acc(), f.voice), cam: !!voice });
  }
  P.useTool = function (id, voice) { var t = SG.baseTool(id); if (t) useTool(t, voice); };
  /* Планшет (836): искажённый сюжетный файл — только текст, со сбоями, пока не расшифрован; с ремонтом (block.tablet) — tablet.js. */
  function openTablet(b) {
    P.sound('key');
    if (b.tablet && P.tabletWin) { P.tabletWin(b); return; }
    dialog({ title: 'ПЛАНШЕТ', cls: 'tablet', html: renderItems((b.items || []).filter(function (it) { return it.type === 'text'; }), b) });
  }
  function setCfg(on) {
    if (cfgMode === !!on) return;
    cfgMode = !!on;
    if (onMenu && curGroup === 'inv') renderSecMenu();
    hook('invCfg', cfgMode);
  }
  P.invCfg = function (on) { if (on === undefined) return cfgMode; setCfg(on); };
  function togglePin(x) {
    var p = pins().slice(), i = p.indexOf(x.key);
    if (i >= 0) p.splice(i, 1); else p.push(x.key);
    mine().pins = p;
    save();
    P.sound('key');
    menuSync();
    renderSecMenu();
  }
  P.pins = function () { return pins().slice(); };
  P.invRefresh = function () { if (onMenu && curGroup === 'inv') renderSecMenu(); };
  function groupOf(tab) {
    var g = groups().filter(function (x) { return x[2].indexOf(tab) >= 0; })[0];
    return g ? g[0] : 'dok';
  }
  function groupLabel(g) { var x = groups().filter(function (y) { return y[0] === g; })[0]; return x ? x[1] : ''; }
  P.groupOf = groupOf;
  function menuGroup() { return curGroup; }
  function secBtns(g) {
    return Array.prototype.filter.call(document.querySelectorAll('#tabs button'), function (b) { return groupOf(b.dataset.tab) === g; });
  }
  function visSecs(g) { return secBtns(g).filter(function (b) { return !b.hidden; }); }
  /* У ИНВ — предметы (всегда есть три основных и «Настройка» — экран-меню); у закреплённой вкладки — один предмет. */
  function secCount(g) { return g === 'inv' ? invItems().length : groupItem(g) ? 1 : visSecs(g).length; }
  function hasMenu(g) { return secCount(g) > 1; }
  function iconSvg(rows) {
    var n = rows.length, d = '';
    rows.forEach(function (r, y) { for (var x = 0; x < n; x++) if (r.charAt(x) === '1') d += 'M' + x + ' ' + y + 'h1v1h-1z'; });
    return '<svg viewBox="0 0 ' + n + ' ' + n + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  function buildMenu() {
    var nav = $('menu');
    nav.innerHTML = '';
    groups().forEach(function (g) {
      var b = document.createElement('button');
      b.setAttribute('data-top', g[0]);
      b.setAttribute('aria-label', g[1]);
      var x = g[3];
      var shut = !!(game && game.intro && g[0] !== 'dok');   // П71: ознакомительная — остальное серое
      if (x) b.className = 'pin' + (x.cls || '');
      if (shut) b.className = 'shut';
      var rows = x ? (x.radio ? P.radioIcon : itemIcon(x)) : game ? SG.menuIcon(game, g[0]) : SG.MENU_ICONS[g[0]];
      b.innerHTML = '<span class="mi">' + (rows ? iconSvg(rows) : '') + '</span><span class="ml">' + SG.esc(x ? x.label.slice(0, 3) : g[1]) + '</span>';   // П46: у закреплённого — три буквы, как у основных
      b.addEventListener('click', function () {
        if (shut) { P.introShut(); return; }
        if (x) { if (!x.radio) P.sound('key'); x.act(); return; }   // П46: закреплённый предмет — сразу он
        P.sound('key');
        var list = visSecs(g[0]);
        if (!secCount(g[0])) return;
        if (g[0] === 'zdn') zdnSub = '';   // ЗДН ещё раз — к началу (как прежде «Данные» — к обычному списку)
        if (secCount(g[0]) > 1 || !list.length) { showMenu(g[0]); return; }
        setTab(list[0].dataset.tab);
        if (g[0] === 'zdn') renderTasks();
      });
      nav.appendChild(b);
    });
  }
  var menuKey = '';   // по какому пакету и каким вынесенным вкладкам собрано меню
  function secNew(t) {
    if (t === 'data') return acc() ? mineList(dataList()).some(isNewB) : false;
    if (DOCSECS.indexOf(t) >= 0) return acc() ? secList(t).some(isNewB) : false;
    var b = document.querySelector('#tabs button[data-tab=' + t + ']');
    return !!(b && +b.dataset.n);
  }
  function renderSecMenu() {
    var box = $('tab-menu'), g = curGroup, classic = !!(state && state.secLook === 'classic');
    box.innerHTML = '';
    box.classList.toggle('classic', classic);
    var title = document.createElement('div');
    title.className = 'sec-title';
    title.textContent = groupLabel(g);
    box.appendChild(title);
    var wrap = document.createElement('div');
    wrap.className = classic ? 'sec-list' : 'sec-grid';
    box.classList.toggle('inv-cfg', g === 'inv' && cfgMode);
    if (g === 'inv') { invMenu(wrap, classic); box.appendChild(wrap); invScroll(box, wrap); return; }
    visSecs(g).forEach(function (b) {
      var t = b.dataset.tab, el = document.createElement('button');
      var rows = SG.menuIcon(game, t), dot = secNew(t) ? '<span class="sec-dot' + (SG.docSecs(game) && (t === 'data' ? mineList(dataList()) : DOCSECS.indexOf(t) >= 0 ? secList(t) : []).some(function (x) { return x.story && isNewB(x); }) ? ' blink' : '') + '"></span>' : '';
      el.setAttribute('data-sec', t);
      el.className = 'sec' + (classic ? ' item folder' : '') + (b.classList.contains('broken') ? ' broken' : '');
      el.innerHTML = classic ? '<span class="ic">▸</span><span class="t">' + SG.esc(b.textContent) + '</span>' + dot
        : '<span class="mi">' + (rows ? iconSvg(rows) : '') + dot + '</span><span class="ml">' + SG.esc(b.textContent) + '</span>';
      el.addEventListener('click', function () {
        P.sound('key');
        if (t === 'data') folder = [];
        setTab(t);
        if (t === 'data') { renderData(); $('tab-data').scrollTop = 0; }
      });
      wrap.appendChild(el);
    });
    box.appendChild(wrap);
  }
  /* П55 (06, 177): предметов больше, чем помещается, — кнопками вверх / вниз по одному ряду */
  function invScroll(box, wrap) {
    var a = wrap.firstChild;
    if (!a || box.scrollHeight <= box.clientHeight + 4) return;
    var bar = document.createElement('div');
    bar.className = 'inv-scroll';
    [['▲', -1], ['▼', 1]].forEach(function (x) {
      var b = document.createElement('button');
      b.className = 'btn';
      b.textContent = x[0];
      b.addEventListener('click', function () { P.sound('key'); box.scrollTop += x[1] * (a.offsetHeight + 8); });
      bar.appendChild(b);
    });
    box.appendChild(bar);
  }
  function invMenu(wrap, classic) {
    var p = pins();
    invItems().forEach(function (x) {
      var el = x.radio ? P.radioSec(classic, iconSvg) : document.createElement('button');
      if (!x.radio) {
        var rows = itemIcon(x);
        el.className = 'sec inv-item' + (classic ? ' item folder' : '') + (x.cls || '') + (x.cfg ? ' inv-cfg-item' : '');
        el.innerHTML = classic ? '<span class="ic">' + (x.cfg ? '⚙' : '▸') + '</span><span class="t"></span>' + (x.cnt ? '<span class="cnt"></span>' : '')
          : '<span class="mi">' + (rows ? iconSvg(rows) : '') + '</span><span class="ml"></span>' + (x.cnt ? '<span class="cnt"></span>' : '');
        el.querySelector(classic ? '.t' : '.ml').textContent = x.label;
        if (x.cnt) el.querySelector('.cnt').textContent = x.cnt;
        if (x.color && !x.cfg) el.style.color = x.color;
      } else el.classList.add('inv-item');
      el.setAttribute('data-sec', x.key);
      if (x.cfg) cfgHold(el);
      else {
        if (cfgMode) {
          var on = p.indexOf(x.key) >= 0, ck = document.createElement('span');
          ck.className = 'pin-box' + (on ? ' on' : '');
          ck.textContent = on ? '✓' : '';
          el.appendChild(ck);
          el.classList.toggle('pinned', on);
        }
        // в режиме «Настройки» нажатие — галочка (у радио — тоже: перехватываем до его обработчика)
        el.addEventListener('click', function (e) {
          if (!cfgMode) { if (!x.radio) x.act(); return; }
          e.stopImmediatePropagation();
          togglePin(x);
        }, true);
      }
      wrap.appendChild(el);
    });
  }
  /* «Настройка» (834 (2), (4)): долгое нажатие 2 с — пока держишь, строка (иконка) заливается слева направо. */
  function cfgHold(el) {
    var fill = document.createElement('span'), t = null;
    fill.className = 'hold-fill';
    el.appendChild(fill);
    if (cfgMode) el.classList.add('on');
    function stop() { clearTimeout(t); t = null; el.classList.remove('hold'); }
    el.addEventListener('pointerdown', function () {
      stop();
      void fill.offsetWidth;
      el.classList.add('hold');
      t = setTimeout(function () { t = null; el.classList.remove('hold'); P.sound('ok'); setCfg(!cfgMode); }, HOLD_MS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, stop); });
    el.addEventListener('click', function () { if (!cfgMode && !el.classList.contains('hold')) P.sound('err'); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  // П46: ушли из ИНВ — режим «Настройки» выключен (834 (4)), открытые кодом скрытые предметы снова скрыты (Т69-5 а)
  function leaveInv(g) { if (g === 'inv') return; setCfg(false); if (curGroup === 'inv') shownApps = []; }
  function showMenu(g) {
    leaveInv(g);
    if (P.secretTab) { P.secretTab = null; setTimeout(renderModules, 0); }
    if (tempTab && g !== tempTab && !progBusy(tempTab)) tempTab = null;
    curGroup = g;
    onMenu = true;
    zdnSub = '';
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.remove('on'); });
    TABS.forEach(function (t) { $('tab-' + t).classList.toggle('on', t === 'menu'); });
    stopScan();
    stopRadio();
    renderSecMenu();
    $('tab-menu').scrollTop = 0;
    menuSync();
    hook('tab', 'menu');
    P.tab = 'menu';
  }
  P.showMenu = showMenu;
  /* Строка пути над разделом (только у вкладки с экраном-меню; у ФАЙЛОВ без меню — прежняя строка папок в списке). */
  function secbarOn() { return !onMenu && hasMenu(curGroup); }
  function secbarSync() {
    var bar = $('secbar'), on = secbarOn();
    bar.hidden = !on;
    document.body.classList.toggle('secbar-on', on);   // высота сеанса «ПЕРЕХВАТА» считается от экрана — минус строка
    if (!on) { bar.innerHTML = ''; return; }
    bar.innerHTML = '';
    var up = document.createElement('button');
    up.className = 'up';
    up.textContent = '‹';
    up.setAttribute('aria-label', 'Назад');
    up.addEventListener('click', function () { P.sound('key'); secUp(); });
    bar.appendChild(up);
    var path = document.createElement('div');
    path.className = 'path';
    var tab = P.tabName, parts = [groupLabel(curGroup), secLabel(tab)].concat(tab === 'data' ? folder : []);
    parts.forEach(function (name, i) {
      var s = document.createElement('button');
      s.textContent = name;
      if (i === parts.length - 1) s.className = 'cur';
      else if (i === 0) s.addEventListener('click', function () { P.sound('key'); showMenu(curGroup); });
      else s.addEventListener('click', function () { folder = folder.slice(0, i - 1); renderData(); });
      path.appendChild(s);
      if (i < parts.length - 1) path.appendChild(document.createTextNode(' / '));
    });
    bar.appendChild(path);
  }
  /* «‹» и «назад» телефона: папка ФАЙЛОВ — выше; раздел вкладки с меню — к экрану-меню. */
  function secUp() {
    if (onMenu) return false;
    if (P.tabName === 'data' && folder.length) return folderUp();
    if (DOCSECS.indexOf(P.tabName) >= 0 && secFolder[P.tabName].length) { secFolder[P.tabName].pop(); renderDocSec(P.tabName); return true; }
    if (hasMenu(curGroup)) { showMenu(curGroup); return true; }
    return false;
  }
  function menuSync() {
    var key = (game ? game.title + ':' + (game.menuIcons ? JSON.stringify(game.menuIcons).length : 0) : '') + '|' +
      groups().map(function (x) { return x[0] + (x[3] ? ':' + x[3].label + (x[3].cls || '') : ''); }).join(',');
    if (menuOf !== game || menuKey !== key || !$('menu').children.length) { menuOf = game; menuKey = key; buildMenu(); }
    // закрепили предмет вкладкой или сняли (834) — вкладка раздела другая
    if (!onMenu && P.tabName) curGroup = groupOf(P.tabName);
    else if (onMenu && !groups().some(function (x) { return x[0] === curGroup; })) { onMenu = false; setTab(firstTab()); return; }
    var g = curGroup;
    var nav = $('menu');
    nav.classList.toggle('classic', !!(state && state.menuLook === 'classic'));
    groups().forEach(function (x) {
      var tb = Array.prototype.filter.call(nav.children, function (e) { return e.getAttribute('data-top') === x[0]; })[0];
      if (!tb) return;
      var list = x[0] === 'inv' ? [] : visSecs(x[0]);   // П46: у ИНВ разделов нет — камера сломана, а ИНВ — нет
      tb.hidden = !secCount(x[0]) && !(game && game.intro);   // П71: в ознакомительной вкладки видны серыми
      tb.classList.toggle('on', x[0] === g);
      tb.classList.toggle('broken', list.length > 0 && list.every(function (b) { return b.classList.contains('broken'); }));
      var n = list.reduce(function (s, b) { return s + (+b.dataset.n || 0); }, 0);
      tb.dataset.n = n || '';
    });
    $('tabs').hidden = true;
    secbarSync();
    if (onMenu) {
      var vis = visSecs(g);
      if (g === 'inv' || secCount(g) > 1) renderSecMenu();
      else if (vis.length === 1) setTab(vis[0].dataset.tab);   // разделов осталось один — сразу он
      else setTab(firstTab());
      return;
    }
  }
  var menuOf = null;   // пакет, по которому собраны иконки
  P.menuSync = menuSync;
  P.menuGroup = menuGroup;
  /* П17 (Т8-5 А): скрытая программа — функция персонажа с пометкой «скрытая»: вкладки не видно, код открывает её
     (P.secretTab), уход на другую вкладку снова прячет. Тем же кодом — снова. */
  function secretOf(id) { var a = acc(); return !!(a && a.secret && a.secret.indexOf(id) >= 0); }
  function openSecret(id) {
    if (MODTABS.indexOf(id) < 0 || !secretOf(id) || modState(id) === 'hidden') return;
    P.secretTab = id;
    renderModules();
    setTimeout(function () { closeTop(); setTab(id); }, 300);
  }
  P.openSecret = openSecret;
  function setTab(name) {
    if (name !== 'tasks') zdnSub = '';   // П35 → П37: список непрочитанных («Новые файлы», ЗДН) — до ухода с ЗДН
    if (P.secretTab && name !== P.secretTab) { P.secretTab = null; setTimeout(renderModules, 0); }
    leaveInv(groupOf(name));
    var show = name;
    var st = MODTABS.indexOf(name) >= 0 ? modState(name) : 'on';
    if (st !== 'on') {
      show = 'off';
      var T = game.texts;
      $('tab-off').innerHTML = '<div class="offpanel ' + st + '"><div class="big">' + SG.esc(st === 'broken' ? T.broken : T.denied) + '</div>' +
        '<p>' + (st === 'broken' ? 'Модуль неисправен. Нужен ремонт.' : 'Функция недоступна для этого профиля.') + '</p></div>';
    }
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    TABS.forEach(function (t) { $('tab-' + t).classList.toggle('on', t === show); });
    P.tabName = name;
    tempTab = SG.MENU_PROGS.indexOf(name) >= 0 ? name : tempTab && progBusy(tempTab) ? tempTab : null;   // П39: временная вкладка — пока открыта (П40: или пока идёт сеанс)
    curGroup = groupOf(name);
    onMenu = false;
    menuSync();
    if (show === 'tasks') renderTasks();
    if (DOCSECS.indexOf(show) >= 0) renderDocSec(show);
    stopScan();
    if (show !== 'sstv') stopRadio();
    else startRadio();
    hook('tab', show);
    P.tab = show;
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      P.sound('key');
      if (b.dataset.tab === 'tasks') zdnSub = '';
      setTab(b.dataset.tab);
    });
  });

  /* ---------- запуск ---------- */
  makePad(document.querySelector('[data-pad=login]'), function (v) { enter(v, 'login'); });
  makePad(document.querySelector('[data-pad=main]'), function (v) { enter(v, 'pad'); });
  $('boot-load').addEventListener('click', function () { $('file').click(); });
  $('file').addEventListener('change', function () {
    var f = $('file').files[0];
    $('file').value = '';
    if (f) loadFile(f);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopScan(); stopCam(); stopAudio(); stopRadio(); hook('hidden'); }
  });

  function boot() {
    if (preview) {
      $('badge').textContent = 'ПРЕДПРОСМОТР';
      $('badge').style.display = 'block';
      $('boot-msg').textContent = 'ОЖИДАНИЕ ПАКЕТА ИЗ РЕДАКТОРА';
      $('boot-load').style.display = 'none';
      $('boot-hint').style.display = 'none';
      show('scr-boot');
      window.addEventListener('message', function (ev) {
        var d = ev.data || {};
        if (d.type !== 'sg-pack') return;
        var keep = state && d.keepState;
        if (!keep) { state = fresh(); state.account = d.account || null; state.chapter = d.chapter || 1; }
        if (d.unlockAll && d.account) state.byAccount[d.account] = { unlocked: [], seen: [], all: true };
        usePack(d.data).then(function () {
          if (d.unlockAll && state.account) {
            mine().unlocked = game.blocks.map(function (b) { return b.id; });
          }
          stack.splice(0).forEach(function (l) { $(l.id).classList.remove('on'); });
          route();
          if (d.tab) setTab(d.tab);
        }).catch(function (e) { $('boot-msg').textContent = 'ОШИБКА: ' + e.message; });
      });
      if (window.parent !== window) window.parent.postMessage({ type: 'sg-preview-ready' }, '*');
      return;
    }
    Promise.all([get('pack'), get('state')]).then(function (r) {
      state = r[1] || null;
      if (state && !state.dev) state.dev = SG.uid('d');
      if (!r[0]) { route(); return; }
      return usePack(r[0]).then(function () { save(); route(); startNet(); });
    }).catch(function (e) {
      $('boot-msg').textContent = 'ОШИБКА ЗАГРУЗКИ: ' + e.message;
      show('scr-boot');
    });
  }

  Object.defineProperty(P, 'game', { get: function () { return game; } });
  Object.defineProperty(P, 'state', { get: function () { return state; } });
  Object.assign(P, {
    $: $, urls: function () { return urls; }, preview: preview,
    acc: acc, mine: mine, flatState: flatState, save: save, saveSoon: saveSoon, route: route, renderData: renderData, renderModules: renderModules,
    renderBar: renderBar, applyTheme: applyTheme, dialog: dialog, closeTop: closeTop, pushLayer: pushLayer, stack: stack, glitch: glitch, zoom: zoom, setTab: setTab,
    enter: enter, voiceCode: voiceCode, doActions: doActions, toMe: toMe, onMsg: onMsg, onState: onState, helloNet: helloNet, startNet: startNet, setChapter: setChapter,
    hasModule: hasModule, modState: modState, scanCb: function () { return scan.cb; }, makePad: makePad, scanOverlay: scanOverlay, startCam: startCam, stopCam: stopCam,
    mediaUrl: function (name) { return urls[name] || ''; },   // П20: картинка и mp3 события
    mediaName: function (u) { return Object.keys(urls).filter(function (k) { return urls[k] === u; })[0] || ''; },   // ЦУ-2: какой это файл пакета
    renderItems: renderItems, openBlock: openBlock, itemButton: itemButton, audioPlayer: audioPlayer, fmtTime: fmtTime,
    audioTrack: function (a) { audios.push(a); }, audioSolo: function (a) { audios.forEach(function (o) { if (o !== a) o.pause(); }); }, fresh: fresh, master: master, sstvCode: null
  });
  // для проверок
  // П24: стенд — загрузить пакет без окна выбора файла
  window.sgPlayer = { loadPack: loadFile, folder: function () { return folder.slice(); }, folderUp: folderUp, enter: enter, state: function () { return state; }, game: function () { return game; }, found: found, net: Net, P: P };
  setTimeout(boot, 0);   // сначала загружаются feat.js, chat.js, apps.js, master.js
})();
