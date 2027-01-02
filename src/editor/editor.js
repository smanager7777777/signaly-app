/* СИГНАЛЫ — редактор приложения. Нужны JSZip, qrcode-generator, logic.js (window.SG). */
(function () {
  'use strict';
  var SG = window.SG;
  var $ = function (id) { return document.getElementById(id); };

  var P = { game: SG.newGame(), files: {} };   // проект: game.json + файлы медиа (имя → Blob)
  var ui = { tab: 'general', sel: {}, filter: {}, qr: { picked: null }, pv: {} };
  var urls = {};

  /* ---------- построение элементов ---------- */
  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'on') Object.keys(v).forEach(function (e) { el.addEventListener(e, v[e]); });
      else if (k === 'style') el.style.cssText = v;
      else if (k in el && k !== 'list' && k !== 'type') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }

  /* ---------- автосохранение в браузере ---------- */
  var saveTimer = 0;
  function idb() {
    return new Promise(function (ok, fail) {
      var r = indexedDB.open('signaly-editor', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { fail(r.error); };
    });
  }
  function idbGet(k) {
    return idb().then(function (d) {
      return new Promise(function (ok) {
        var q = d.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { ok(null); };
      });
    });
  }
  function idbPut(k, v) {
    return idb().then(function (d) {
      return new Promise(function (ok, fail) {
        var t = d.transaction('kv', 'readwrite');
        t.objectStore('kv').put(v, k);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { fail(t.error); };
      });
    });
  }
  function status(t) { $('status').textContent = t; }
  var dirty = false;
  function changed() {
    dirty = true;
    status('изменено…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      idbPut('project', { game: P.game, files: P.files }).then(function () {
        status('черновик сохранён в браузере ' + new Date().toLocaleTimeString().slice(0, 5));
      }).catch(function (e) { status('НЕ СОХРАНЕНО в браузере: ' + e.message); });
    }, 600);
    renderNav();
  }

  /* ---------- медиа ---------- */
  function fileUrl(name) {
    if (!P.files[name]) return '';
    if (!urls[name]) urls[name] = URL.createObjectURL(P.files[name]);
    return urls[name];
  }
  function dropUrl(name) { if (urls[name]) { URL.revokeObjectURL(urls[name]); delete urls[name]; } }
  function ext(name) { var m = /\.([a-z0-9]+)$/i.exec(name); return m ? m[1].toLowerCase() : ''; }
  var IMG = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
  var AUD = ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'opus'];
  var VID = ['mp4', 'webm', 'm4v'];   // П25 (06, 152): видео события
  function kindOf(name) {
    var e = ext(name);
    return IMG.indexOf(e) >= 0 ? 'image' : AUD.indexOf(e) >= 0 ? 'audio' : VID.indexOf(e) >= 0 ? 'video' : 'other';
  }
  function safeName(name) {
    var n = name.replace(/[\\/:*?"<>|#%]+/g, '_').replace(/\s+/g, ' ').trim() || 'file';
    if (!P.files[n]) return n;
    var base = n.replace(/(\.[^.]*)?$/, ''), e = n.slice(base.length), i = 2;
    while (P.files[base + ' (' + i + ')' + e]) i++;
    return base + ' (' + i + ')' + e;
  }
  var mediaCb = null;
  function pickMedia(accept, cb) {
    var inp = $('media-file');
    inp.accept = accept === 'image' ? 'image/*' : accept === 'audio' ? 'audio/*,.mp3' : accept === 'video' ? 'video/mp4,video/*,.mp4' : 'image/*,audio/*,.mp3,video/mp4';
    inp.multiple = !cb;
    mediaCb = cb;
    inp.click();
  }
  $('media-file').addEventListener('change', function () {
    var list = Array.prototype.slice.call($('media-file').files);
    $('media-file').value = '';
    var names = list.map(function (f) {
      var n = safeName(f.name);
      P.files[n] = f;
      return n;
    });
    var big = list.filter(function (f) { return kindOf(f.name) === 'audio' && f.size > 4 * 1024 * 1024; });
    if (big.length) alert('Большие звуковые файлы (больше 4 МБ): ' + big.map(function (f) { return f.name; }).join(', ') +
      '.\nЛучше сжать их в MP3 64–96 кбит/с, иначе приложение станет тяжёлым.');
    var bigV = list.filter(function (f) { return kindOf(f.name) === 'video' && f.size > 20 * 1024 * 1024; });
    if (bigV.length) alert('Большие видео (больше 20 МБ): ' + bigV.map(function (f) { return f.name; }).join(', ') +
      '.\nЛучше сжать (MP4 H.264, 480p, 1 Мбит/с): пакет загружается на каждый телефон.');
    changed();
    if (mediaCb && names.length) { var cb = mediaCb; mediaCb = null; cb(names[0]); }
    else render();
  });
  function size(n) {
    return n > 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
  }
  function totalSize() {
    return Object.keys(P.files).reduce(function (s, k) { return s + (P.files[k].size || 0); }, 0);
  }

  /* ---------- поля форм ---------- */
  // fld(подпись, объект, ключ, {type, hint, placeholder, area, list, after, number})
  function fld(label, obj, key, o) {
    o = o || {};
    var input;
    if (o.area) {
      input = h('textarea', { value: obj[key] || '', placeholder: o.placeholder || '', rows: o.rows || 6 });
    } else if (o.options) {
      input = h('select', {});
      o.options.forEach(function (op) {
        input.appendChild(h('option', { value: op[0], text: op[1], selected: String(obj[key]) === String(op[0]) }));
      });
    } else {
      input = h('input', { type: o.type || 'text', value: obj[key] == null ? '' : obj[key], placeholder: o.placeholder || '' });
      if (o.list) input.setAttribute('list', o.list);
    }
    var ev = o.options || o.type === 'color' ? 'change' : 'input';
    input.addEventListener(ev, function () {
      var v = input.value;
      if (o.number) v = Math.max(o.min == null ? 1 : o.min, parseInt(v, 10) || (o.min == null ? 1 : o.min));
      obj[key] = v;
      changed();
      if (o.after) o.after(v);
    });
    if (o.type === 'color') input.addEventListener('input', function () { obj[key] = input.value; if (o.after) o.after(); });
    return h('div', { class: 'f' }, h('label', { text: label }), o.button ? h('div', { class: 'inline' }, input, o.button(input)) : input,
      o.hint ? h('div', { class: 'hint', text: o.hint }) : null);
  }
  /* П13 (Т4-3): общие переменные терминала и телефонов (в Twine — галочка «общая» в окне «Переменные»). */
  function sharedCard(g) {
    var box = h('div', { class: 'card shared-card' }, h('h3', { text: 'Общие переменные (терминал и телефоны)' }),
      h('div', { class: 'hint', text: 'Значение хранит центр сети: видят и меняют терминал (переменная $имя), коды телефонов (действие «Переменная терминала»), правила и пульт мастера. В текстах блоков, ответов кодов и уведомлений — {{имя}}. Начальное — пока терминал не прислал своё.' }));
    g.shared.forEach(function (v, i) {
      var val = h('input', { type: 'text', value: v.value === true ? 'true' : v.value === false ? 'false' : String(v.value), placeholder: 'начальное значение' });
      val.addEventListener('input', function () { v.value = SG.termValue(val.value); changed(); });
      var prevName = v.name;
      var del = h('button', { class: 'btn small dim', text: '✕', title: 'Убрать' });
      del.addEventListener('click', function () { g.shared.splice(i, 1); changed(); render(); });
      box.appendChild(h('div', { class: 'grid3 shared-row' }, fld('Имя (латиница)', v, 'name', { placeholder: 'power', after: function () {
          v.name = v.name.replace(/^\$/, '').trim();
          (g.limits || []).forEach(function (l) { if (l.var === prevName) l.var = v.name; });
          prevName = v.name;
        } }),
        fld('Подпись', v, 'label', { placeholder: 'Энергия' }), h('div', { class: 'f' }, h('label', { text: 'Начальное' }), h('div', { class: 'inline' }, val, del))));
      box.appendChild(limitRow(g, v));
    });
    var add = h('button', { class: 'btn', text: '+ Общая переменная' });
    add.addEventListener('click', function () { g.shared.push({ name: 'var' + (g.shared.length + 1), label: '', value: 0 }); changed(); render(); });
    box.appendChild(add);
    return box;
  }
  /* П15: предел общей переменной — game.limits [{var, min, max}]; центр не даёт выйти за предел. */
  function limitRow(g, sv) {
    if (!Array.isArray(g.limits)) g.limits = [];
    var name = sv.name;
    var l = g.limits.filter(function (x) { return x.var === name; })[0];
    var tmp = l || { var: name, min: '', max: '' };
    function upd() {
      tmp.var = sv.name;
      var n = function (x) { x = String(x == null ? '' : x).trim().replace(',', '.'); return x === '' || !isFinite(+x) ? '' : +x; };
      tmp.min = n(tmp.min); tmp.max = n(tmp.max);
      var i = g.limits.indexOf(tmp);
      if (tmp.min === '' && tmp.max === '') { if (i >= 0) g.limits.splice(i, 1); }
      else if (i < 0) g.limits.push(tmp);
      changed();
    }
    return h('div', { class: 'grid3 limit-row', 'data-var': name },
      fld('Не меньше (пусто — без предела)', tmp, 'min', { type: 'number', after: upd }),
      fld('Не больше', tmp, 'max', { type: 'number', after: upd, hint: 'Центр не даёт выйти за предел (терминал, коды, пульт). «Упёрлась в предел» — правило в «Сеть и события».' }),
      h('div'));
  }
  function check(label, obj, key, after) {
    var c = h('input', { type: 'checkbox', checked: !!obj[key] });
    c.addEventListener('change', function () { obj[key] = c.checked; changed(); if (after) after(); });
    return h('label', { class: 'f row', style: 'cursor:pointer' }, c, label);
  }
  function randomCode(len) {
    var used = {};
    allCodes().forEach(function (c) { used[SG.norm(c.code)] = 1; });
    for (var t = 0; t < 1000; t++) {
      var s = '';
      for (var i = 0; i < (len || 4); i++) s += Math.floor(Math.random() * 10);
      if (s[0] !== '0' && !used[s]) return s;
    }
    return String(Date.now()).slice(-6);
  }
  function randBtn(obj, key, len) {
    return function (input) {
      return h('button', { text: 'Случайный', title: 'Придумать неповторяющийся код из цифр', on: { click: function () {
        obj[key] = randomCode(len); input.value = obj[key]; changed();
      } } });
    };
  }
  function chapterOptions() {
    return P.game.chapters.map(function (c, i) { return [i + 1, (i + 1) + '. ' + c.name]; });
  }

  // список «кому» — галочки по аккаунтам
  function whoEditor(list, hint, after, none) {   // none — что значит «никто не отмечен» (у списков исключений — наоборот)
    var g = P.game;
    if (!g.accounts.length) return h('div', { class: 'hint', text: 'Аккаунтов пока нет — блок виден всем.' });
    var info = h('div', { class: 'hint' });
    function upd() { info.textContent = list.length ? (hint || '') : none || 'Ничего не отмечено — всем аккаунтам.'; }
    upd();
    return h('div', {},
      h('div', { class: 'checks' }, g.accounts.map(function (a) {
        var c = h('input', { type: 'checkbox', checked: list.indexOf(a.id) >= 0 });
        c.addEventListener('change', function () {
          var i = list.indexOf(a.id);
          if (c.checked && i < 0) list.push(a.id);
          if (!c.checked && i >= 0) list.splice(i, 1);
          changed(); upd();
          if (after) after();
        });
        return h('label', {}, c, (a.name || '(без имени)') + (a.profession ? ' — ' + a.profession : ''));
      })), info);
  }

  // список блоков — галочки, с поиском
  function blocksPicker(list) {
    var box = h('div', { class: 'checks col' });
    var search = h('input', { type: 'search', placeholder: 'Найти блок…', style: 'width:100%;margin-bottom:4px' });
    function draw() {
      box.innerHTML = '';
      var q = search.value.toLowerCase();
      var last = null;
      sortedBlocks().forEach(function (b) {
        if (q && (b.title + ' ' + b.section).toLowerCase().indexOf(q) < 0) return;
        if (b.section !== last) { last = b.section; box.appendChild(h('div', { class: 'sec', text: folderLabel(b.section) || 'без папки' })); }
        var c = h('input', { type: 'checkbox', checked: list.indexOf(b.id) >= 0 });
        c.addEventListener('change', function () {
          var i = list.indexOf(b.id);
          if (c.checked && i < 0) list.push(b.id);
          if (!c.checked && i >= 0) list.splice(i, 1);
          changed();
        });
        box.appendChild(h('label', {}, c, b.title || '(без названия)', b.who.length ? h('span', { class: 'tag', text: whoShort(b.who) }) : null));
      });
      if (!P.game.blocks.length) box.appendChild(h('div', { class: 'hint', text: 'Блоков пока нет.' }));
    }
    search.addEventListener('input', draw);
    draw();
    return h('div', {}, P.game.blocks.length > 8 ? search : null, box);
  }
  function whoShort(who) {
    return who.map(function (id) { var a = SG.byId(P.game.accounts, id); return a ? a.name || '?' : '?'; }).join(', ');
  }
  function sortedBlocks() {
    // блоки по папкам в порядке дерева; внутри папки — в порядке списка
    var keys = SG.folderList(P.game.blocks);
    function rank(b) { var k = SG.folderKey(b.section); return k ? keys.indexOf(k) + 1 : 0; }
    return P.game.blocks.slice().sort(function (a, b) {
      return rank(a) - rank(b) || P.game.blocks.indexOf(a) - P.game.blocks.indexOf(b);
    });
  }
  function folderLabel(section) {
    var p = SG.folderPath(section);
    return p.length ? p.join(' › ') : '';
  }

  // содержимое блока или профиля: текст, картинки, звук
  function itemsEditor(items) {
    var wrap = h('div', {});
    function redraw() { var n = itemsEditor(items); wrap.replaceWith(n); }
    items.forEach(function (it, i) {
      var head = h('div', { class: 'ih' },
        h('b', { text: it.type === 'text' ? 'Текст' : it.type === 'image' ? 'Картинка' : 'Звук' }), h('span', { class: 'sp' }),
        h('button', { class: 'small', text: '↑', title: 'Выше', disabled: i === 0, on: { click: function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); changed(); redraw(); } } }),
        h('button', { class: 'small', text: '↓', title: 'Ниже', disabled: i === items.length - 1, on: { click: function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); changed(); redraw(); } } }),
        h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { items.splice(i, 1); changed(); redraw(); } } }));
      var body;
      if (it.type === 'text') {
        body = fld('', it, 'text', { area: true, rows: 7, placeholder: 'Текст. # Заголовок, **жирный**, _курсив_, ~~зачёркнутый~~, --- линия' });
      } else {
        body = h('div', {}, mediaSelect(it, redraw),
          it.type === 'image' ? fld('Подпись под картинкой', it, 'caption') : fld('Название записи (видно игроку)', it, 'title'),
          it.file && P.files[it.file] ? (it.type === 'image' ? h('img', { src: fileUrl(it.file) }) : h('audio', { controls: true, src: fileUrl(it.file) })) : null);
      }
      wrap.appendChild(h('div', { class: 'item-ed' }, head, body));
    });
    wrap.appendChild(h('div', { class: 'addrow' },
      h('button', { text: '+ Текст', on: { click: function () { items.push({ type: 'text', text: '' }); changed(); redraw(); } } }),
      h('button', { text: '+ Картинка', on: { click: function () { items.push({ type: 'image', file: '', caption: '' }); changed(); redraw(); } } }),
      h('button', { text: '+ Звук (mp3)', on: { click: function () { items.push({ type: 'audio', file: '', title: '' }); changed(); redraw(); } } })));
    return wrap;
  }
  function mediaSelect(it, redraw) {
    var sel = h('select', {});
    sel.appendChild(h('option', { value: '', text: '— выберите файл —' }));
    Object.keys(P.files).sort().forEach(function (n) {
      if (kindOf(n) !== it.type) return;
      sel.appendChild(h('option', { value: n, text: n + ' (' + size(P.files[n].size) + ')', selected: it.file === n }));
    });
    if (it.file && !P.files[it.file]) sel.appendChild(h('option', { value: it.file, text: it.file + ' — ФАЙЛА НЕТ', selected: true }));
    sel.addEventListener('change', function () { it.file = sel.value; changed(); redraw(); });
    return h('div', { class: 'f' }, h('label', { text: 'Файл' }), h('div', { class: 'inline' }, sel,
      h('button', { text: 'Загрузить новый…', on: { click: function () {
        pickMedia(it.type, function (name) { it.file = name; changed(); redraw(); });
      } } })));
  }

  /* П20 / П25 (06, 152): содержимое события — картинка, видео (mp4), звук; «играть сразу», «в бегущую строку». */
  function evMediaCard(n, drawList) {
    var box = h('div', { class: 'card ev-media' });
    function draw() {
      box.innerHTML = '';
      function proxy(type, key) { return { type: type, get file() { return n[key] || ''; }, set file(v) { n[key] = v; } }; }
      box.appendChild(h('h3', { text: 'Содержимое события' }));
      box.appendChild(h('div', { class: 'hint', text: 'Необязательно. С картинкой, видео или звуком уведомление открывается окном события; видео — в окне, по кнопке — на весь экран, звук видео — по нажатию (или «играть сразу»). Видео — MP4 (H.264), лучше до 20 МБ.' }));
      box.appendChild(h('div', { class: 'grid3' }, h('div', {}, h('b', { text: 'Картинка' }), mediaSelect(proxy('image', 'img'), draw)),
        h('div', {}, h('b', { text: 'Видео' }), mediaSelect(proxy('video', 'video'), draw)), h('div', {}, h('b', { text: 'Звук' }), mediaSelect(proxy('audio', 'mp3'), draw))));
      if (n.video && P.files[n.video]) box.appendChild(h('video', { controls: true, src: fileUrl(n.video), style: 'max-width:320px;max-height:200px;display:block;margin-top:6px' }));
      box.appendChild(h('div', { class: 'grid2' }, check('Играть сразу (звук или видео при приходе)', n, 'playNow'), check('В бегущую строку (вместо окна)', n, 'ticker')));
    }
    draw();
    return box;
  }

  /* П25 (06, 152): свои звуки приложения — mp3 на события, по главам, по желанию свой у персонажа. */
  function soundSetEd(g) {
    if (!Array.isArray(g.soundSet)) g.soundSet = [];
    var box = h('div', { class: 'f sound-set' }, h('label', { text: 'Свои звуки (mp3 из «Медиа»; не задан — встроенный)' }));
    function draw() {
      box.querySelectorAll('.snd-row, .snd-add').forEach(function (e) { e.remove(); });
      g.soundSet.forEach(function (x, i) {
        var ev = h('select', {}, SG.SOUND_EVENTS.map(function (e) { return h('option', { value: e[0], text: e[1], selected: x.ev === e[0] }); }));
        ev.addEventListener('change', function () { x.ev = ev.value; changed(); });
        var ch = h('select', {}, chapterOptions().map(function (o) { return h('option', { value: o[0], text: 'с гл. ' + o[0], selected: x.chapter === o[0] }); }));
        ch.addEventListener('change', function () { x.chapter = +ch.value; changed(); });
        var who = h('select', {}, [h('option', { value: '', text: 'всем' })].concat(g.accounts.map(function (a) { return h('option', { value: a.id, text: a.name, selected: x.who[0] === a.id }); })));
        who.addEventListener('change', function () { x.who = who.value ? [who.value] : []; changed(); });
        var it = { type: 'audio', get file() { return x.file; }, set file(v) { x.file = v; } };
        box.appendChild(h('div', { class: 'snd-row grid3' }, h('div', { class: 'f' }, ev, ch, who), mediaSelect(it, draw),
          h('button', { class: 'small danger', text: 'Убрать', on: { click: function () { g.soundSet.splice(i, 1); changed(); draw(); } } })));
      });
      box.appendChild(h('button', { class: 'snd-add', text: '+ Свой звук', on: { click: function () { g.soundSet.push({ id: SG.uid('snd'), ev: 'note', file: '', chapter: 1, who: [] }); changed(); draw(); } } }));
    }
    draw();
    return box;
  }

  /* ---------- список слева + форма справа ---------- */
  function twoCol(o) {
    // o: {key, items, label(it), small(it), group(it), add(), form(it), tools}
    var sel = ui.sel[o.key];
    var cur = o.items.filter(function (x) { return x.id === sel; })[0] || o.items[0];
    if (cur) ui.sel[o.key] = cur.id;
    var list = h('div', { class: 'list' });
    function drawList() {
      list.innerHTML = '';
      var q = (ui.filter[o.key] || '').toLowerCase();
      var search = h('input', { type: 'search', placeholder: 'Поиск…', value: ui.filter[o.key] || '' });
      search.addEventListener('input', function () { ui.filter[o.key] = search.value; drawList(); search.focus(); search.setSelectionRange(search.value.length, search.value.length); });
      list.appendChild(h('div', { class: 'tools' }, search, h('button', { class: 'main', text: '+ Добавить', on: { click: function () {
        var it = o.add(); ui.sel[o.key] = it.id; changed(); render();
      } } })));
      var last = {};
      o.items.forEach(function (it) {
        var text = o.label(it) + ' ' + (o.small ? o.small(it) : '') + ' ' + (o.group ? o.group(it) : '');
        if (q && text.toLowerCase().indexOf(q) < 0) return;
        if (o.group) {
          var g = o.group(it);
          if (g !== last.g) { last.g = g; list.appendChild(h('div', { class: 'grp', text: (o.groupLabel ? o.groupLabel(g) : g) || (o.noGroup || 'без раздела') })); }
        }
        list.appendChild(h('div', { class: 'row' + (it === cur ? ' on' : ''), on: { click: function () { ui.sel[o.key] = it.id; render(); } } },
          h('span', { class: 'nm', text: o.label(it) || '(пусто)' }), o.small ? h('span', { class: 'sm', text: o.small(it) }) : null));
      });
      if (!o.items.length) list.appendChild(h('div', { class: 'empty', text: 'Пока пусто' }));
    }
    drawList();
    var form = h('div', { class: 'form' }, cur ? o.form(cur, drawList) : h('div', { class: 'empty', text: 'Нажмите «+ Добавить»' }));
    return h('div', { class: 'two' }, list, form);
  }
  function moveDel(arr, it, after) {
    var i = arr.indexOf(it);
    return h('div', { class: 'inline', style: 'justify-content:flex-end;margin-bottom:10px' },
      h('button', { text: '↑ Выше', disabled: i === 0, on: { click: function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); changed(); render(); } } }),
      h('button', { text: '↓ Ниже', disabled: i === arr.length - 1, on: { click: function () { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); changed(); render(); } } }),
      after || null,
      h('button', { class: 'danger', text: 'Удалить', on: { click: function () {
        if (!confirm('Удалить «' + (it.name || it.title || it.code || it.note || '') + '»?')) return;
        arr.splice(i, 1);
        if (it.id) cleanupRefs(it.id);
        changed(); render();
      } } }));
  }
  function cleanupRefs(id) {
    var g = P.game;
    function strip(list) { for (var i = list.length - 1; i >= 0; i--) if (list[i] === id) list.splice(i, 1); }
    g.apps.forEach(function (a) { strip(a.who); });
    g.notices.forEach(function (n) { strip(n.to); });
    g.votes.forEach(function (v) { strip(v.to); });
    g.glitches.forEach(function (x) { strip(x.who); });
    g.codes.forEach(function (c) {
      c.variants.forEach(function (v) { strip(v.who); strip(v.opens); });
      (c.buttons || []).forEach(function (b) { b.steps.forEach(function (st) { strip(st.who); strip(st.opens); if (st.game === id) st.game = ''; st.actions.forEach(function (a) { if (Array.isArray(a.to)) strip(a.to); if (a.blocks) strip(a.blocks); }); }); });
      if (c.app === id) c.app = '';
    });
    g.codes.concat(g.rules).concat(g.tasks || []).forEach(function (c) { (c.actions || []).forEach(function (a) { if (Array.isArray(a.to)) strip(a.to); if (a.blocks) strip(a.blocks); if (a.task === id) a.task = ''; }); });
    (g.tasks || []).forEach(function (t) { strip(t.who || []); strip(t.after || []); });   // П47
    ((g.ideo || {}).first || []).concat({ actions: (g.ideo || {}).rest }).forEach(function (r) {   // П51
      strip(r.who || []);
      (r.actions || []).forEach(function (a) { if (Array.isArray(a.to)) strip(a.to); if (a.blocks) strip(a.blocks); if (a.task === id) a.task = ''; });
    });
    g.blocks.forEach(function (b) { b.who = b.who.filter(function (x) { return x !== id; }); });
    g.codes.forEach(function (c) {
      c.who = c.who.filter(function (x) { return x !== id; });
      c.opens = c.opens.filter(function (x) { return x !== id; });
      c.deniedOpens = c.deniedOpens.filter(function (x) { return x !== id; });
    });
  }

  /* ---------- вкладки ---------- */
  var TABS = [
    ['general', 'Общее'], ['chapters', 'Главы и стили'], ['accounts', 'Аккаунты'], ['header', 'Шапка и меню'], ['blocks', 'Блоки данных'],
    ['codes', 'Коды'], ['voice', 'Голос'], ['apps', 'Приборы'], ['rooms', 'Отсеки'], ['res', 'Вещества'], ['deps', 'Зависимости'], ['censor', 'Фильтр'], ['scenes', 'Сцены'], ['events', 'Сеть и события'], ['tasks', 'Задания'], ['games', 'Мини-игры'], ['table', 'Таблица кодов'], ['media', 'Медиа'], ['check', 'Проверка'], ['qr', 'QR-коды'], ['sstv', 'SSTV (звук для терминала)'], ['preview', 'Предпросмотр']
  ];
  function renderNav() {
    var nav = $('nav');
    nav.innerHTML = '';
    var g = P.game;
    var probs = SG.problems(g, P.files);
    var errs = probs.filter(function (p) { return p.level === 'error'; }).length;
    var counts = { chapters: g.chapters.length, accounts: g.accounts.length, blocks: g.blocks.length, codes: g.codes.length, apps: g.apps.length,
      voice: g.codes.filter(function (c) { return c.voice; }).length,
      events: g.notices.length + g.alarms.length + g.glitches.length + g.rules.length + g.votes.length, games: (g.games || []).length, tasks: (g.tasks || []).length,
      media: Object.keys(P.files).length, check: probs.length };
    TABS.forEach(function (t) {
      var c = counts[t[0]];
      nav.appendChild(h('button', { class: ui.tab === t[0] ? 'on' : '', on: { click: function () { ui.tab = t[0]; render(); } } },
        t[1], c != null ? h('span', { class: 'cnt' + (t[0] === 'check' && errs ? ' err' : ''), text: String(c) }) : null));
    });
  }
  function render() {
    renderNav();
    var p = $('panel');
    var keepScroll = p.scrollTop;
    p.innerHTML = '';
    var f = { general: pGeneral, chapters: pChapters, accounts: pAccounts, header: pHeader, blocks: pBlocks, codes: pCodes, voice: pVoice, apps: pApps, rooms: pRooms, res: pRes, deps: pDeps, censor: pCensor, scenes: pScenes, events: pEvents, tasks: pTasks, games: pGames, table: pTable, media: pMedia,
      check: pCheck, qr: pQr, sstv: pSstv, preview: pPreview }[ui.tab];
    add(p, f());
    if (ui.tab !== 'preview') p.scrollTop = keepScroll;
  }

  /* П71 (345, 867): ознакомительные пакеты и запреты */
  function introEd(g) {
    var p = g.protect || (g.protect = { copy: true, shots: true });
    return h('div', { class: 'card intro-card' }, h('h3', { text: 'До игры и после' }), check('Запретить выделение и копирование текста', p, 'copy'), check('Запретить снимки и запись экрана (кроме телефонов мастера и тестировщика)', p, 'shots'),
      h('div', { class: 'hint', text: 'Ознакомительный пакет — отдельный файл для каждого персонажа: его файлы главы «до игры», общий раздел «' + SG.docSecNames(g)[0] + '» и правила; остальное серое, сети и входа нет. Полный пакет откроют поверх — вход паролем, который вводит мастер. После игры — пульт мастера, «ПОСЛЕ ИГРЫ» (или действие «Блокировка приложений»).' }),
      g.accounts.map(function (a) {
        var n = SG.introPack(g, a.id).blocks.length;
        return h('div', { class: 'inline intro-row' }, h('button', { class: 'small', text: 'Сохранить ознакомительный: ' + (a.name || '?'), on: { click: function () { saveIntro(g, a); } } }), h('span', { class: 'hint', text: n ? 'файлов: ' + n : 'файлов «до игры» нет' }));
      }));
  }
  function saveIntro(g, a) {
    var name = ((g.title || 'signaly') + '-' + (a.name || a.id) + '-до-игры.sgpack').replace(/[\\/:*?"<>|]+/g, '_');
    SG.writePack(SG.introPack(g, a.id), P.files, true).then(function (blob) { return putFile(blob, name); }).then(function () { status('ознакомительный пакет сохранён: ' + name); })
      .catch(function (e) { if (!e || e.name !== 'AbortError') alert('Не удалось сохранить: ' + (e && e.message)); });
  }
  /* П70 (860, 901): разделы ДОК — те же, что на терминале */
  function docSecsEd(g) {
    var s = g.story || (g.story = {}), own;
    if (s.docSecs == null) s.docSecs = true;
    own = s.docSecNames = Array.isArray(s.docSecNames) ? s.docSecNames : [];
    while (own.length < 10) own.push('');
    return h('div', { class: 'card doc-secs' }, h('h3', { text: 'Разделы ДОК' }), check('Как на терминале: десять разделов по порядку и «ЛИЧНОЕ» (снято — прежние папки)', s, 'docSecs', render),
      s.docSecs !== false ? h('div', {}, h('div', { class: 'hint', text: 'Раздел файла — в «Блоках данных»; не сюжетный блок попадает в раздел и по папке с его названием. Пустой раздел не виден. Файл, раскрытый одним, появляется у всех.' }),
        [0, 5].map(function (k) { return h('div', { class: 'grid3' }, SG.DOC_ORDER.slice(k, k + 5).map(function (n) { return fld('Раздел ' + n, own, n - 1, { placeholder: SG.DOC_NAMES[n - 1] }); })); })) : null);
  }
  function pGeneral() {
    var g = P.game;
    var T = g.texts;
    var lab = {
      loginTitle: 'Экран входа', wrongCode: 'Неверный код', denied: 'Нет доступа (по умолчанию)', already: 'Код уже введён',
      tooEarly: 'Код ещё не действует (глава не наступила)', inactive: 'Код с условием «когда»: «пока не активен»', opened: 'Код сработал', chapter: 'Переход главы (начало надписи)', taskNow: 'ЗДН: группа текущих заданий', taskWait: 'ЗДН: группа «ждут назначения»', taskNew: 'Окно нового задания', taskDone: 'Окно «задание выполнено»', taskReward: 'ЗДН: подпись награды',
      idleTitle: 'Окно «все дела сделаны» (заголовок)', idleText: 'Все дела сделаны: текст окна и строки в ЗДН', offerTitle: 'Окно задания с выбором',
      offerSec: 'ЗДН: группа «ждут ответа»', offerYes: 'Кнопка «принять»', offerNo: 'Кнопка «отказаться»', dayBtn: 'ЗДН: строка и кнопка конца дня',
      dayAsk: 'Экран конца дня: вопрос', dayHold: 'Экран конца дня: подсказка у кнопки', dayWait: 'Конец дня: кого ждём (перед номерами)', ideoReward: 'Окно «выполнено»: подпись награды особого задания', thanksTitle: '«Благодарность»: заголовок (если не задан в «Заданиях»)', thanksBtn: '«Благодарность»: кнопка',
      dayRest: 'ЗДН: сейчас свободен, на главу ещё что-то придёт', taskOrder: 'Окно задания после отказа всех (без выбора)', taskAgain: 'Окно назначающего: отказались все',
      taskOrderSys: 'Окно задания после отказа всех, если выбрала система',
      pauseLine: 'Плашка после конца дня (пауза)', noLink: 'Плашка: нет связи с центром', lateTitle: 'Окно: пропущенные уведомления, когда связь вернулась', interTopics: 'Интерлюдия: темы для разговора',
      interBtn: 'Интерлюдия: кнопка', interWait: 'Интерлюдия: кого ждём (перед номерами)', rebootTitle: 'Начало главы: выбор цвета', extraTitle: 'Настройки: чат с мастером вне игры', extraHelp: 'Чат с мастером: кнопка «нужна помощь»', dayForced: 'Окно: день завершён мастером за персонажа',
      lookNone: 'Основной предмет: на QR нет ответа или он ещё не открыт', askYes: 'Запрос: кнопка «да»', askNo: 'Запрос: кнопка «нет»',
      restPick: 'Рекреация: выберите музыку', restStart: 'Рекреация: началась ({n} — минут)', restEarly: 'Рекреация: рано', restEnough: 'Рекреация: больше нельзя', restLine: 'Рекреация: строка вверху', restBusy: 'Рекреация: исполнитель отдыхает', restMate: 'Рекреация: напарник отдыхает', psyName: 'Тесты: предмет', psyWait: 'Тесты: ожидание', psyHints: 'Тесты: подсказки', psyAsked: 'Тесты: спросил', psyStop: 'Тесты: не говори',
      tabName: 'Планшет: предмет', tabBroken: 'Планшет: сломан', tabNeed: 'Планшет: кто починит (дальше — список)', tabNobody: 'Планшет: чинить некому', tabRest: 'Планшет: после ремонта (дальше — процент)', tabCode: 'Планшет: кнопка с кодом', tabCodeHint: 'Планшет: под кодом', tabOwn: 'Планшет: свой', tabTool: 'Инструмент ремонта: предмет', tabToolHint: 'Инструмент ремонта: подсказка под камерой', tabHot: 'Инструмент ремонта: перегрев', tabFixed: 'Планшет: починен (тому, кто чинил)', tabAlready: 'Планшет: уже починен', tabLimit: 'Планшет: больше чинить нельзя', tabOn: 'Планшет: починен (владельцу)', tabOpen: 'Планшет: файл восстановлен', tabSay: '«Допрос»: указание тому, кто чинит', tabHear: '«Допрос»: владельцу', tabHeard: '«Допрос»: кнопка владельца (со второй попытки)', docIntro: 'Ознакомительная: раздел файлов', introTitle: 'Ознакомительная: закрытая вкладка, заголовок', introShut: 'Ознакомительная: закрытая вкладка', lockTitle: 'После игры: заголовок', lockText: 'После игры: текст', docMine: 'ДОК: раздел своих файлов', postersAll: 'ДОК: просмотр всех плакатов', termBusy: 'Строка: терминал занят (дальше — номер)', flowerBusy: 'Предмет на бейдж другого: сейчас нельзя', cascNo: 'Каскад: чинит другой', cascWhole: 'Каскад: система цела', cascLook: 'Каскад: осмотр сломанной системы', cascEnd: 'Каскад: кончился во время ремонта',
      tabSilent: '«Допрос»: не вышло',
      robNone: 'Кража: ничего нет', alarmAsk: 'Кража: вопрос владельцу', blkTitle: 'Блок: заголовок', blkText: 'Блок: к капитану', blkBoth: 'Блок: к капитану или владельцу', blkOwner: 'Блок: к владельцу', blkCall: 'Блок: кнопка', blkOther: 'Блок: владельцу', blkMore: 'Капитан: продлить', blkNothing: 'Капитан: ничего', blkFree: 'Простить', blkNo: 'Не прощать', blkDebt: 'Долг', blkShame: 'Порицание', debtAsk: 'Долг: вопрос', visitWait: 'Вход по заданию: ожидание', visitAsk: 'Вход по заданию: вопрос владельцу', visitRob: 'Вход по заданию: обыскать', bagEmpty: 'Багаж: больше нет', bagOpened: 'Багаж: открывали', bagNoise: 'Багаж: шум', tripGo: 'Экспедиция: начать', tripReady: 'Экспедиция: готовы', tripWrong: 'Экспедиция: чужой QR', tripMore: 'Экспедиция: нужно ещё',
      duelOpp: 'Потасовка: соперник', duelFree: 'Потасовка: без пары', duelOut: 'Потасовка: выбыл', duelNext: 'Потасовка: ждёт следующего', duelDraw: 'Потасовка: ничья', duelWon: 'Потасовка: выиграл', duelLost: 'Потасовка: проиграл', duelGive: 'Потасовка: отдайте победителю', duelTake: 'Потасовка: победителю', duelGot: 'Потасовка: кнопка «получил»', duelPick: 'Выбор целей', duelFire: 'Кнопка выстрела', sceneInfo: 'Сцена: сведения', sceneSynth: 'Сцена: синтезатор', sceneScan: 'Сцена: кнопка сканера', sceneScanHint: 'Сцена: подсказка сканера', sceneCut: 'Сцена: заставка', sceneLeave: 'Сцена: жертве — выйти', sceneBack: 'Сцена: возвращение', notSent: 'Сцена: не доставлено', synthGive: 'Синтезатор: сколько отдать',
      letterSend: 'Письмо: кнопка', letterSure: 'Письмо: второе нажатие', letterHold: 'Письмо: отложить', letterLate: 'Письмо: время вышло', letterYour: 'Письмо: в выполненном задании', letterBack: 'Письмо вернулось: заголовок', letterBackWhy: 'Письмо вернулось: почему', asRow: 'Ассистент: строка в СВЗ', asSend: 'Ассистент: кнопка', asHold: 'Ассистент: вопрос отложен', asWait: 'Ассистент: в очереди', asThink: 'Ассистент: обдумывает', asSay: 'Ассистент: отвечает', asLate: 'Ассистент: без ответа', asBusy: 'Ассистент: прежний вопрос ещё ждёт', asSoon: 'Ассистент: слишком часто', asOff: 'Ассистент: выключен', asOwnOne: 'Ассистент: своё задание (варианты — через |)', asOwnMany: 'Ассистент: своих заданий несколько', asOwnWait: 'Ассистент: своё ждёт назначения', asOwnNone: 'Ассистент: своих заданий нет', asOwnSecret: 'Ассистент: личное поручение', asOwnOpen: 'Ассистент: кнопка «открыть»', finalWait: 'Финал: ожидание', finalVote: 'Финал: голос',
      sayRole: 'Сбой: что произнести (вместо {роль})', inkAsk: 'Цвета: вопрос', inkOk: 'Цвета: верно', inkNo: 'Цвета: неверно', crewYour: 'Камеры вместе: группа', tcamMark: 'Камера на терминале: значок',
      lineAsk: 'Горячая линия: надпись', lineOk: 'Горячая линия: повод был', lineNo: 'Горячая линия: повода не было', lineDeny: 'Горячая линия: недоступна', airNew: 'Радио: появилась чужая запись', radioEar: 'Радио: нет наушника',
      tempNew: 'Временный перехват: напоминание', spyDeny: 'Перехват: доступ запрещён', fwSync: 'Заслонка: синхронизация', fwLost: 'Заслонка: обрыв',
      sayTitle: 'Голос: произнесите', sayHint: 'Голос: не расслышано', sayKbd: 'Голос: ввести текстом', perfGo: 'Задание голосом: начать', perfScan: 'Задание голосом: наведите на', perfNoMate: 'Дебаты: нет напарника', perfTurn: 'Дебаты: ваш ход', perfWait: 'Дебаты: ход напарника', perfSys: 'Счёт: систем', perfAcc: 'Счёт: персонажей', perfDup: 'Бейдж уже засчитан', perfCheck: 'Незаметное задание: проверка', perfHeard: 'Незаметное задание: услышали', sloganAsk: 'Лозунг: запрос', sloganFail: 'Лозунг: провал (экран закрыт)',
      depClose: 'Тяга: закрыть', depOk: 'Последнее уведомление тяги: кнопка', depThanks: 'Тяга: произнёс фразу ({n} — сколько)', depSay: 'Тяга: высказать', depDone: 'Тяга: сказано', depBadge: 'Тяга: наведите на бейдж', examCount: 'Осмотр: счёт',
      doseHint: 'Вещество: подсказка под камерой', doseTake: 'Вещество: свой бейдж — вопрос', dosePut: 'Вещество: в ящик — вопрос', doseFit: 'Вещество: на что наводить (после «только для»)', doseDeny: 'Вещество больше не действует', cabList: 'Шкафчик: лист выдачи', cabNone: 'Шкафчик: ещё никому не выдано', cabLeft: 'Шкафчик: остаток (тому, кто выдаёт)', cabGive: 'Шкафчик: выдать',
      roomUnknown: 'Отсек неизвестен (серое окно)', roomLocked: 'Отсек заблокирован', roomOpen: 'Уведомление: открыт отсек (дальше — название)', cabinShut: 'Чужая каюта: «использовать»', cabinAsk: 'Чужая каюта: «особое» — вопрос', sheetBad: 'Красный лист: пометка до его главы',
      notFit: 'Прибор на чужом QR (перед списком подходящих)', giveAsk: 'Предмет: вопрос перед передачей', itemGot: 'Предмет: получен от другого', itemOffer: 'Предмет: предложен обмен', itemNo: 'Предмет: обмен отклонён',
      dayDone: 'Конец дня: все завершили'
    };
    return [h('h1', { text: 'Общее' }),
      h('p', { class: 'lead', text: 'Название игры, мастерский код и служебные надписи приложения. Пакет игры — это один файл .sgpack: в нём все тексты, коды и медиа. Его загружают в приложение на каждом телефоне.' }),
      h('div', { class: 'card' }, h('h3', { text: 'Пакет' }),
        h('div', { class: 'grid2' },
          fld('Название (видно на экране входа)', g, 'title'),
          fld('Версия пакета', g, 'version', { number: true, type: 'number', hint: 'Растёт сама при каждом «Сохранить пакет». Мастер видит её в режиме мастера на телефоне.' })),
        fld('Мастерский код', g, 'masterCode', { button: randBtn(g, 'masterCode', 8),
          hint: 'Введённый или отсканированный на любом телефоне, открывает режим мастера: пульт сети, сменить аккаунт, выставить главу, сбросить, загрузить другой пакет. Лучше 8–16 цифр; QR — только на карточке мастера.' }),
        fld('Комментарий к мастерскому коду', g, 'masterComment', { placeholder: 'например: QR на карточке мастера', hint: 'Видно только в редакторе (и в таблице кодов).' })),
      h('div', { class: 'card' }, h('h3', { text: 'Звуки и настройки игрока' }),
        check('Звуки интерфейса (щелчки клавиш, сигналы «открыто», «ошибка», «сообщение»)', g, 'sounds'),
        soundSetEd(g),
        fld('Код настроек игрока', g, 'settingsCode', { hint: 'Игрок вводит его на вкладке «Код» и может выключить звуки у себя. Отдельного значка нет, чтобы не отвлекать.' })),
      docSecsEd(g),
      introEd(g),
      h('div', { class: 'card' }, h('h3', { text: 'Связь (чаты)' }),
        h('div', { class: 'grid2' },
          fld('Имя мастера в чатах', g.chat, 'master', { hint: 'Так подписаны сообщения, которые мастер пишет с пульта («ПЕРЕПИСКА»). Там же можно выбрать другое имя: «Система» или любой персонаж.' }),
          fld('Профессия мастера (необязательно)', g.chat, 'masterProf')),
        check('Игроки видят мастера в списке контактов и могут написать ему лично (иначе — только ответить, если он написал первым)', g.chat, 'masterContact'),
        h('div', { class: 'grid2' },
          fld('Подпись анонимных сообщений', g.chat, 'anon', { hint: 'Функция «Анонимная отправка» у персонажа. Мастер видит настоящего отправителя.' }),
          fld('Отложенная отправка: не дольше, минут', g.chat, 'delayMax', { number: true, type: 'number', hint: 'Функция «Отложенная отправка» у персонажа: от 1 минуты до этого числа.' })),
        check('Запретить вставку в чатах (всё набирать вручную); выделять и копировать сообщения тоже нельзя', g.chat, 'noPaste'),
        check('Телефон сам ищет центр после входа (точка доступа мастера, затем вся сеть Wi-Fi); QR «СЕТЬ» — запасной путь', g.chat, 'auto'),
        h('div', { class: 'grid2' },
          fld('Цвет сообщений Руководителя (и «Системы» с пульта) у всех', g.chat, 'bossColor', { options: chatColorOptions() }),
          fld('Цвет анонимных сообщений у всех', g.chat, 'anonColor', { options: chatColorOptions(),
            hint: 'Иначе — цветом читающего. Чёрный — тёмный текст на светлой плашке.' })),
        h('div', { class: 'hint', text: 'В чатах — только текст. Один персонаж может быть в сети только на одном телефоне: второй вход тем же кодом центр не пустит.' })),
      paletteCard(g),
      sharedCard(g),
      h('div', { class: 'card' }, h('h3', { text: 'Клавиатура и первый вход' }),
        fld('Клавиатура у игроков', g, 'keyboard', { options: [['own', 'клавиатура приложения; игрок может выбрать клавиатуру телефона (первый вход, код настроек)'], ['sys', 'только клавиатура телефона (как раньше)']],
          hint: 'Клавиатура приложения — в поле кода (кнопка «ABC»), в чатах и заметках; цвет — как у интерфейса; вставки из буфера у неё нет. На пульте мастера — всегда клавиатура телефона.' }),
        check('Первый вход: после кода входа телефон проверяет разрешения (камера, уведомления, микрофон, работа в фоне, окно при аварии, звук), игрок выбирает клавиатуру, затем цвет (если так отмечено у аккаунта)', g, 'firstRun'),
        h('div', { class: 'hint', text: 'Без камеры, уведомлений и окна поверх экрана (вызов, авария) дальше не пройти, остальное — желательно. Мастер может повторить первый вход: режим мастера → «Повторить первый вход».' })),
      h('div', { class: 'card' }, h('h3', { text: 'Камера-улика (функция «Камера-улика»)' }),
        h('div', { class: 'hint', text: 'Цвет снимка — цвет интерфейса персонажа, если он задан (вкладка «Аккаунты»); иначе — этот.' }),
        h('div', { class: 'grid3' },
          h('div', { class: 'f' }, h('label', { text: 'Цвет' }), (function () {
            var c = h('input', { type: 'color', value: g.photo.tint });
            c.addEventListener('input', function () { g.photo.tint = c.value; changed(); });
            return c;
          })()),
          fld('Пикселизация', g.photo, 'pixel', { options: [[1, 'нет'], [2, 'слабая'], [3, 'средняя'], [5, 'сильная'], [8, 'очень сильная']], after: function () { g.photo.pixel = +g.photo.pixel; } }),
          fld('Надпись на снимке', g.photo, 'stampText')),
        h('div', { class: 'grid3' }, check('Одним цветом', g.photo, 'mono'), check('Зерно', g.photo, 'grain'), check('Полосы монитора', g.photo, 'scan')),
        check('Рамка, дата и время, «● REC»', g.photo, 'stamp')),
      h('div', { class: 'card' }, h('h3', { text: 'Служебные надписи' }),
        h('div', { class: 'grid2' }, Object.keys(SG.DEFAULT_TEXTS).map(function (k) { return fld(lab[k] || k, T, k); })))];
  }

  /* Палитра цветов интерфейса (П-50): из них выбирают игроки и мастер. */
  function paletteCard(g) {
    var box = h('div', {});
    function draw() {
      box.innerHTML = '';
      g.palette.forEach(function (c, i) {
        var col = h('input', { type: 'color', value: c.color });
        col.addEventListener('input', function () { c.color = col.value; changed(); });
        var nm = h('input', { type: 'text', value: c.name });
        nm.addEventListener('input', function () { c.name = nm.value; changed(); });
        box.appendChild(h('div', { class: 'inline', style: 'margin-bottom:6px' }, col, nm,
          h('button', { class: 'small danger', text: 'Удалить', disabled: g.palette.length < 2, on: { click: function () {
            g.palette.splice(i, 1); changed(); draw();
          } } })));
      });
      box.appendChild(h('div', { class: 'inline' },
        h('button', { text: '+ Цвет', on: { click: function () { g.palette.push({ id: SG.uid('k'), name: 'Новый цвет', color: '#ffffff' }); changed(); draw(); } } }),
        h('button', { text: 'Набор по умолчанию', on: { click: function () { g.palette = SG.clone(SG.DEFAULT_PALETTE); changed(); render(); } } })));
    }
    draw();
    return h('div', { class: 'card' }, h('h3', { text: 'Цвета интерфейса (палитра)' }),
      h('div', { class: 'hint', style: 'margin-bottom:8px', text: 'Один цвет — на весь интерфейс: из него выводятся фон, рамки, приглушённый текст, клавиатура и оттенок снимков. Какие цвета можно выбирать в главе — вкладка «Главы и стили»; цвет персонажа по главам — вкладка «Аккаунты». Если цвет персонажу не задан — стиль главы как есть.' }),
      box);
  }
  function chatColorOptions() {
    return [['', 'цветом читающего'], ['#ffffff', 'белый'], ['#000000', 'чёрный']].concat(P.game.palette.map(function (c) { return [c.id, c.name]; }));
  }
  function colorOptions(first) {
    return [['', first]].concat(P.game.palette.map(function (c) { return [c.id, c.name]; }));
  }

  function pChapters() {
    var g = P.game;
    return [h('h1', { text: 'Главы и стили' }),
      h('p', { class: 'lead', text: 'Каждая глава — свой стиль интерфейса. Игрок сканирует или вводит код главы, и приложение переходит в неё: меняется оформление, открываются блоки этой главы. Переход только вперёд; мастер может выставить любую главу.' }),
      twoCol({
        key: 'chapters', items: g.chapters,
        label: function (c) { return (g.chapters.indexOf(c) + 1) + '. ' + c.name; },
        small: function (c) { return c.code || (g.chapters.indexOf(c) ? 'нет кода' : 'начальная'); },
        add: function () {
          var prev = g.chapters[g.chapters.length - 1];
          var c = { id: SG.uid('c'), name: 'Глава ' + (g.chapters.length + 1), code: randomCode(5), message: '', theme: SG.clone(prev ? prev.theme : SG.DEFAULT_THEME), colors: prev ? prev.colors.slice() : [], senderColor: prev ? prev.senderColor : false, colorReset: false, jam: 0, comment: '', where: '' };
          g.chapters.push(c);
          return c;
        },
        form: function (c, drawList) {
          var idx = g.chapters.indexOf(c);
          if (!Array.isArray(c.colors)) c.colors = [];
          var sample = h('div', { class: 'sample' });
          function paint() {
            var t = c.theme;
            sample.style.background = t.bg;
            sample.style.color = t.text;
            sample.style.border = '1px solid ' + t.dim;
            sample.style.fontFamily = SG.FONTS[t.font] || SG.FONTS.mono;
            sample.style.textShadow = t.glow ? '0 0 4px ' + t.text : 'none';
            sample.innerHTML = '<div style="background:' + t.panel + ';padding:6px 8px;border-bottom:1px solid ' + t.dim + ';margin:-14px -14px 10px;display:flex;justify-content:space-between"><span style="color:' + t.accent + '">ИМЯ ФАМИЛИЯ</span><span style="color:' + t.dim + '">' + SG.esc(c.name) + '</span></div>' +
              '<div style="color:' + t.dim + ';font-size:11px;letter-spacing:.2em">РАЗДЕЛ</div><div>≡ Обычный текст блока</div><div style="color:' + t.accent + '">Выделенный текст</div><div style="color:' + t.warn + '">НЕТ ДОСТУПА</div>';
          }
          paint();
          var colors = [['bg', 'Фон'], ['panel', 'Панели'], ['text', 'Текст'], ['dim', 'Приглушённый'], ['accent', 'Выделение'], ['warn', 'Тревога']];
          return [moveDel(g.chapters, c, null),
            h('div', { class: 'card' }, h('h3', { text: 'Глава' }),
              h('div', { class: 'grid2' },
                fld('Название', c, 'name', { after: function () { drawList(); paint(); } }),
                idx === 0 ? h('div', { class: 'f' }, h('label', { text: 'Код перехода' }), h('div', { class: 'hint', text: 'С первой главы игра начинается, код не нужен.' }))
                  : fld('Код перехода (QR)', c, 'code', { button: randBtn(c, 'code', 5), after: drawList })),
              idx > 0 ? fld('Сообщение при переходе', c, 'message', { area: true, rows: 3, placeholder: 'Необязательно. Появится в окне после смены главы.' }) : null,
              fld('Помехи в «Связи» и уведомлениях', c, 'jam', { options: [[0, 'нет'], [1, 'слабые (часть букв искажена)'], [2, 'сильные'], [3, 'почти ничего не разобрать']], after: function () { c.jam = +c.jam; },
                hint: 'Во время аварии с отметкой «глушить связь» помехи не меньше «сильных».' })),
            flowCard(c, idx),
            h('div', { class: 'card' }, h('h3', { text: 'Цвета персонажей в этой главе' }),
              h('div', { class: 'hint', style: 'margin-bottom:6px', text: 'Из каких цветов игроки выбирают («Хотите сменить цвет?», первый вход, кнопка ◐). Ничего не отмечено — из всех. Так гамма сужается к общей от главы к главе.' }),
              h('div', { class: 'checks' }, g.palette.map(function (p) {
                var cb = h('input', { type: 'checkbox', checked: c.colors.indexOf(p.id) >= 0 });
                cb.addEventListener('change', function () {
                  var i = c.colors.indexOf(p.id);
                  if (cb.checked && i < 0) c.colors.push(p.id);
                  if (!cb.checked && i >= 0) c.colors.splice(i, 1);
                  changed();
                });
                return h('label', {}, cb, h('span', { style: 'display:inline-block;width:12px;height:12px;margin:0 6px;vertical-align:-1px;background:' + p.color }), p.name);
              })),
              fld('Цвет главы для всех', c, 'force', { options: colorOptions('нет — у каждого свой'),
                hint: 'Перебивает выбор игроков и цвета по умолчанию; кнопка ◐ в этой главе не работает. Например, в последней главе — один цвет у всех.' }),
              check('Сообщения и снимки в чужих чатах — цветом отправителя (иначе цветом читающего; закреплённый у аккаунта цвет — всегда)', c, 'senderColor'),
              check('При переходе в эту главу выбор игроков сбрасывается — у всех цвет по умолчанию из «Аккаунтов»', c, 'colorReset'),
              fld('«Расшифровка» сообщений в чатах, секунд', c, 'decode', { type: 'number', after: function () { c.decode = Math.max(0, Math.min(120, parseInt(c.decode, 10) || 0)); },
                hint: '0 — нет. Иначе пришедшее в этой главе сообщение сначала из 0 и 1, буквы проступают по одной за это время (у всех, и у отправителя). Пишется как обычно.' })),
            h('div', { class: 'card' }, h('h3', { text: 'Стиль интерфейса в этой главе' }),
              h('div', { class: 'colors' }, colors.map(function (k) {
                var inp = h('input', { type: 'color', value: c.theme[k[0]] });
                inp.addEventListener('input', function () { c.theme[k[0]] = inp.value; paint(); changed(); });
                return h('label', {}, inp, k[1]);
              })),
              h('div', { class: 'grid3', style: 'margin-top:12px' },
                check('Полосы монитора', c.theme, 'scanlines'), check('Свечение текста', c.theme, 'glow', paint), check('Мерцание', c.theme, 'flicker')),
              fld('Шрифт', c.theme, 'font', { options: [['mono', 'Моноширинный (Consolas)'], ['courier', 'Courier New'], ['sans', 'Обычный (без засечек)']], after: paint }),
              h('div', { class: 'inline' },
                h('button', { text: 'Как в первой главе', disabled: idx === 0, on: { click: function () { c.theme = SG.clone(g.chapters[0].theme); changed(); render(); } } }),
                h('button', { text: 'Чёрно-зелёный по умолчанию', on: { click: function () { c.theme = SG.clone(SG.DEFAULT_THEME); changed(); render(); } } }),
                h('button', { text: 'Открыть в предпросмотре', on: { click: function () { ui.pv.chapter = idx + 1; ui.tab = 'preview'; render(); } } })),
              sample)];
        }
      })];
  }

  /* П14 (Т4-6 Б): шапка приложения и нижнее меню. */
  function pHeader() {
    var g = P.game;
    if (!g.header || !g.menu) SG.normHeader(g);
    var hd = g.header;
    function small(t) { return h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: t }); }
    function delBtn(arr, i) { return h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { arr.splice(i, 1); changed(); render(); } } }); }
    function upBtn(arr, i) { return h('button', { class: 'small', text: '↑', disabled: i === 0, on: { click: function () { var x = arr.splice(i, 1)[0]; arr.splice(i - 1, 0, x); changed(); render(); } } }); }
    // П16 (Т6-8 Б): что открывается по нажатию на часть шапки
    function tapEd(t, label, autoText) {
      var box = h('div', { class: 'f hdr-tap' }, h('label', { text: label }),
        fld('', t, 'kind', { options: SG.TAP_KINDS.map(function (k) { return k[0] === 'auto' ? ['auto', 'по месту: ' + autoText] : k; }), after: render }));
      if (t.kind === 'text') box.appendChild(h('div', { class: 'grid2' }, fld('Заголовок окна', t, 'title'), fld('Текст ({{имя}}, {name}, **жирный**)', t, 'text', { area: true, rows: 3 })));
      if (t.kind === 'block') box.appendChild(fld('Блок', t, 'block', { options: [['', '—']].concat(g.blocks.map(function (b) { return [b.id, (b.section ? b.section + ' / ' : '') + (b.title || b.id)]; })) }));
      return box;
    }
    // П16: слои перезаполнения шкалы — у каждого свой эффект; предел переменной — деления × слои
    function layersEd(it) {
      it.layers = it.layers || [];
      var n = it.max || 0, box = h('div', { class: 'f hdr-layers' }, h('label', { text: 'Слои перезаполнения шкалы' }),
        small(n ? 'Слой 1 — значения 1…' + n + ', слой 2 — ' + (n + 1) + '…' + 2 * n + ' и т. д.: шкала заполняется заново со своим эффектом. Переменная не поднимется выше ' + n + ' × число слоёв' +
          (it.layers.length ? ' = ' + n * it.layers.length : '') + '; на последнем слое шкала остаётся полной. Пусто — слоёв нет.' : 'Сначала задайте число делений.'));
      it.layers.forEach(function (l, i) {
        box.appendChild(h('div', { class: 'inline hdr-layer' }, h('b', { text: 'Слой ' + (i + 1) + (n ? ' (' + (i * n + 1) + '…' + (i + 1) * n + ')' : '') }),
          fld('', l, 'fx', { options: SG.LAYER_FX, after: function () { if (l.fx === 'color' && !l.color) l.color = '#ffaa00'; render(); } }),
          (function () { var f = fld('', l, 'color', { type: 'color' }); f.querySelector('input').value = l.color || '#ffaa00'; return f; })(),
          delBtn(it.layers, i)));
      });
      box.appendChild(h('button', { class: 'small', text: '+ Слой', disabled: !n || it.layers.length >= SG.LAYERS_MAX, on: { click: function () {
        if (!it.layers.length) it.layers.push({ fx: 'fill', color: '' });
        it.layers.push({ fx: it.layers.length === 1 ? 'color' : it.layers.length === 2 ? 'glitch' : 'glow', color: it.layers.length === 1 ? '#ffaa00' : '' }); changed(); render();
      } } }));
      return box;
    }
    var items = h('div', { class: 'card hdr-items' }, h('h3', { text: 'Показатели в шапке (общие переменные)' }),
      small('Строка под именем: значение общей переменной числом («7» или «7/10») или квадратиками — горящие и погасшие (■■■□□). Подпись можно оставить пустой.'));
    if (!g.shared.length) items.appendChild(small('Общих переменных нет — добавьте на вкладке «Общее» → «Общие переменные».'));
    hd.items.forEach(function (it, i) {
      items.appendChild(h('div', { class: 'item-ed hdr-item' },
        h('div', { class: 'ih' }, h('b', { text: 'Показатель ' + (i + 1) }), h('span', { class: 'sp' }), upBtn(hd.items, i), delBtn(hd.items, i)),
        h('div', { class: 'grid3' },
          fld('Переменная', it, 'var', { options: [['', '—']].concat(g.shared.map(function (v) { return [v.name, (v.label || v.name) + ' ($' + v.name + ')']; })) }),
          fld('Подпись', it, 'label', { placeholder: 'пусто — без подписи' }),
          fld('Как показывать', it, 'show', { options: [['num', 'числом'], ['cells', 'квадратиками']], after: render })),
        h('div', { class: 'grid3' },
          fld(it.show === 'cells' ? 'Делений шкалы (максимум)' : 'Из скольких (пусто — просто число)', it, 'max', { type: 'number', after: function () { it.max = Math.max(0, Math.min(SG.CELLS_MAX, parseInt(it.max, 10) || 0)); } }),
          it.show === 'num' ? fld('Единица', it, 'unit', { placeholder: 'например: %' }) : fld('Вид делений', it, 'look', { options: [['cell', 'квадратики'], ['bar', 'черточки (узкие)']] }),
          fld('С главы', it, 'chapter', { options: chapterOptions(), number: true })),
        // П15: Т6-4 Б — порог тревоги; шкала по ширине экрана и перегрузка
        h('div', { class: 'grid3' },
          fld('Тревога, если меньше', it, 'low', { type: 'number', placeholder: 'пусто — нет', after: function () { var x = String(it.low).trim().replace(',', '.'); it.low = x === '' || !isFinite(+x) ? '' : +x; },
            hint: 'Ниже порога — тревожным цветом и мигает.' }),
          (function () { var f = fld('Цвет тревоги', it, 'lowColor', { type: 'color' }); f.querySelector('input').value = it.lowColor || '#ff3b3b'; return f; })(),
          it.show === 'cells' ? h('div', {}, check('Шкала по ширине экрана', it, 'fit'),
            (it.layers || []).length ? small('Перегрузка — не нужна: заданы слои.') : check('Перегрузка: больше максимума — сбоит столько делений, на сколько превышено', it, 'over')) : h('div')),
        it.show === 'cells' ? layersEd(it) : h('div'),
        tapEd(it.tap = it.tap || SG.normTap(), 'По нажатию на показатель', 'сведения о нём (значение, пределы, слой, тревога)'),
        h('div', { class: 'f' }, h('label', { text: 'Кому видно' }), whoEditor(it.who, 'Пусто — всем.'))));
    });
    items.appendChild(h('button', { class: 'btn', text: '+ Показатель', disabled: !g.shared.length, on: { click: function () {
      hd.items.push({ id: SG.uid('h'), var: g.shared[0] ? g.shared[0].name : '', label: '', show: 'num', max: 0, chapter: 1, who: [], unit: '' }); changed(); render();
    } } }));
    // П15 (Т6-3 Б): свои строки шапки у главы
    var hch = h('div', { class: 'card hdr-chapters' }, h('h3', { text: 'Строки шапки по главам' }),
      small('С главы N — свои строки и заголовок окна-сводки (пустое поле — как в общей шапке выше). Действует до следующей такой записи.'));
    hd.chapters.forEach(function (c, i) {
      hch.appendChild(h('div', { class: 'item-ed hdr-ch' },
        h('div', { class: 'ih' }, h('b', { text: 'С главы' }), fld('', c, 'chapter', { options: chapterOptions(), number: true }), h('span', { class: 'sp' }), delBtn(hd.chapters, i)),
        h('div', { class: 'grid3' }, fld('Первая строка', c, 'title', { placeholder: 'как в общей' }), fld('Вторая строка', c, 'sub', { placeholder: 'как в общей' }),
          fld('Заголовок сводки', c, 'infoTitle', { placeholder: 'как в общей' })),
        fld('Окно по нажатию на главу (пусто — как в предыдущей)', c, 'about', { area: true, rows: 3, placeholder: 'например: Режим аварийного питания. Связь ограничена.' })));
    });
    hch.appendChild(h('button', { class: 'btn', text: '+ Строки для главы', on: { click: function () {
      hd.chapters.push({ id: SG.uid('hc'), chapter: Math.min(g.chapters.length, 2), title: '', sub: '', infoTitle: '' }); changed(); render();
    } } }));
    hd.taps = hd.taps || {};
    var taps = h('div', { class: 'card hdr-taps' }, h('h3', { text: 'Нажатие на части шапки' }),
      small('В шапке несколько мест нажатия: имя, глава (справа), каждый показатель (настраивается у показателя). По месту: имя — досье персонажа (профиль с вкладки «Аккаунты»; нет профиля — общая сводка), глава — окно главы (текст в «Строках шапки по главам»; нет текста — общая сводка).'),
      tapEd(hd.taps.who = hd.taps.who || SG.normTap(), 'По нажатию на имя', 'досье персонажа'),
      tapEd(hd.taps.chapter = hd.taps.chapter || SG.normTap(), 'По нажатию на главу', 'окно главы'));
    var info = h('div', { class: 'card hdr-info' }, h('h3', { text: 'Окно по нажатию на шапку' }),
      small('Игрок нажимает на шапку — окно со всеми показателями и разделами ниже. В тексте — {{имя}} (общая переменная), **жирный**. Нет ни показателей, ни разделов — шапка не нажимается.'),
      fld('Заголовок окна', hd, 'infoTitle', { placeholder: 'СВОДКА' }));
    hd.info.forEach(function (s, i) {
      info.appendChild(h('div', { class: 'item-ed hdr-sec' },
        h('div', { class: 'ih' }, h('b', { text: 'Раздел ' + (i + 1) }), h('span', { class: 'sp' }), upBtn(hd.info, i), delBtn(hd.info, i)),
        h('div', { class: 'grid2' }, fld('Заголовок раздела', s, 'title'), fld('С главы', s, 'chapter', { options: chapterOptions(), number: true })),
        fld('Текст', s, 'text', { area: true, rows: 4, placeholder: 'например: Реактор: {{power}} из 10. Шлюз открыт: {{open}}.' }),
        h('div', { class: 'f' }, h('label', { text: 'Кому видно' }), whoEditor(s.who, 'Пусто — всем.'))));
    });
    info.appendChild(h('button', { class: 'btn', text: '+ Раздел', on: { click: function () { hd.info.push({ id: SG.uid('i'), title: '', text: '', chapter: 1, who: [] }); changed(); render(); } } }));
    // меню: полный список по порядку, правится копия → game.menu
    var menu = SG.menuTabs(g);
    function saveMenu() {
      g.menu = menu.map(function (m) { return { tab: m.tab, label: m.label || '', hidden: !!m.hidden, chapter: +m.chapter || 1, who: m.who || [] }; });
      if (g.menu.every(function (m, i) { return !m.label && !m.hidden && m.chapter === 1 && !m.who.length && m.tab === SG.MENU_TABS[i][0]; })) g.menu = [];
      changed();
    }
    var mt = h('table', { class: 'codes menu-table' }, h('tr', {}, h('th', { text: 'Вкладка' }), h('th', { text: 'Название на телефоне' }), h('th', { text: 'С главы' }), h('th', { text: 'Кому' }), h('th', { text: 'Скрыть' }), h('th', { text: '' })));
    menu.forEach(function (m, i) {
      var lab = h('input', { type: 'text', value: m.label, placeholder: m.def });
      lab.addEventListener('input', function () { m.label = lab.value; saveMenu(); });
      var hid = h('input', { type: 'checkbox', class: 'menu-hide', checked: m.hidden });
      hid.addEventListener('change', function () { m.hidden = hid.checked; saveMenu(); });
      // П15 (Т6-5 Б): с главы и кому
      var chs = h('select', { class: 'menu-ch' });
      chapterOptions().forEach(function (op) { chs.appendChild(h('option', { value: op[0], text: op[1], selected: String(m.chapter || 1) === String(op[0]) })); });
      chs.addEventListener('change', function () { m.chapter = +chs.value || 1; saveMenu(); });
      if (!m.who) m.who = [];
      var whoBox = h('div', { class: 'checks small-checks' }, g.accounts.map(function (a) {
        var c = h('input', { type: 'checkbox', checked: m.who.indexOf(a.id) >= 0 });
        c.addEventListener('change', function () { var k = m.who.indexOf(a.id); if (c.checked && k < 0) m.who.push(a.id); if (!c.checked && k >= 0) m.who.splice(k, 1); saveMenu(); });
        return h('label', {}, c, a.name);
      }));
      mt.appendChild(h('tr', { 'data-tab': m.tab }, h('td', { text: m.def }), h('td', {}, lab), h('td', {}, chs), h('td', { title: 'Ничего не отмечено — всем' }, whoBox), h('td', {}, hid),
        h('td', {}, h('button', { class: 'small', text: '↑', disabled: i === 0, on: { click: function () { var x = menu.splice(i, 1)[0]; menu.splice(i - 1, 0, x); saveMenu(); render(); } } }))));
    });
    return [h('h1', { text: 'Шапка и меню' }),
      h('div', { class: 'card' }, h('h3', { text: 'Строки шапки' }),
        h('div', { class: 'grid2' },
          fld('Первая строка', hd, 'title', { placeholder: 'пусто — имя персонажа', hint: '{name} — имя, {prof} — профессия, {chapter} — глава, {{имя}} — общая переменная.' }),
          fld('Вторая строка', hd, 'sub', { placeholder: 'пусто — профессия', hint: 'Под именем, мелко (сейчас там профессия из карточки персонажа). Те же {name}, {prof}, {chapter}, {{имя}}; «-» — без второй строки.' })),
        check('Показывать главу справа', hd, 'chapter'),
        // П19 (замечание 5): размер шапки и сколько показателей в ней
        h('div', { class: 'grid2 hdr-size' },
          fld('Размер шапки', hd, 'size', { options: [['compact', 'компактно (мелкие шкалы и подписи)'], ['normal', 'обычно'], ['large', 'крупно']] }),
          fld('В шапке не больше показателей', hd, 'maxItems', { type: 'number', placeholder: '0 — все', hint: '0 — все. Остальные — в окне по нажатию на шапку (в шапке — «+N»).' }))),
      hch, items, taps, info,
      h('div', { class: 'card hdr-menu' }, h('h3', { text: 'Нижнее меню' }),
        small('Порядок (↑), свои названия, с какой главы и кому видна вкладка (ничего не отмечено — всем), скрытые у всех. «Связь», «Камера», «Заметки», «Приборы» видны, только если функция есть у персонажа. Скрытая «Код» — коды вводятся только сканером и голосом.'),
        mt, h('button', { class: 'small', text: 'Как было', on: { click: function () { g.menu = []; changed(); render(); } } })),
      small('Как это выглядит — вкладка «Предпросмотр».')];
  }

  function pAccounts() {
    var g = P.game;
    return [h('h1', { text: 'Аккаунты' }),
      h('p', { class: 'lead', text: 'Один аккаунт — один персонаж. В начале игры мастер вводит на телефоне игрока его код входа, и телефон остаётся в этом аккаунте; сменить его можно только мастерским кодом. Профиль (Мультипаспорт) виден игроку сверху на вкладке «Данные».' }),
      twoCol({
        key: 'accounts', items: g.accounts,
        label: function (a) { return a.name; }, small: function (a) { return a.profession; },
        add: function () {
          var a = { id: SG.uid('a'), name: 'Новый персонаж', profession: '', num: '', login: randomCode(6), items: [], modules: ['chat', 'notes', 'voice'], modState: {}, modChapter: {}, colors: {}, comment: '', where: '', voiceMode: 'always' };   // П26 (06, 154): голос в фоне по умолчанию
          // Сверка-1: бейджей по умолчанию мало (~10 тысяч) — у нового персонажа не должен совпасть с уже занятым кодом
          var used = SG.allCodes(g).map(function (c) { return SG.norm(c.code); });
          for (var i = 0; i < 200 && used.indexOf(SG.norm(SG.badgeOf(a.id))) >= 0; i++) a.id = SG.uid('a');
          g.accounts.push(a);
          return a;
        },
        form: function (a, drawList) {
          var own = g.blocks.filter(function (b) { return b.who.indexOf(a.id) >= 0; });
          if (!Array.isArray(a.modules)) a.modules = [];
          a.modState = a.modState || {}; a.modChapter = a.modChapter || {};
          return [moveDel(g.accounts, a, h('button', { text: 'Посмотреть глазами игрока', on: { click: function () { ui.pv.account = a.id; ui.tab = 'preview'; render(); } } })),
            h('div', { class: 'card' }, h('h3', { text: 'Персонаж' }),
              h('div', { class: 'grid2' }, fld('Имя (в шапке приложения)', a, 'name', { after: drawList }), fld('Профессия', a, 'profession', { after: drawList })),
              namesEd(a),
              (g.rooms || []).some(function (r) { return r.owner; }) ? fld('Как проникает в чужую каюту', a, 'breakText', { area: true, rows: 2, hint: '«Особое» на чужой каюте: этот текст и «да / нет».' }) : null,
              fld('Как зовут в голосовых командах предметов', a, 'call', { placeholder: a.name, hint: 'Команда предмета начинается с этого слова. Пусто — имя персонажа.' }),
              fld('Номер на терминале', a, 'num', { hint: 'Номер сотрудника в таблице кодов терминала Twine («Коды» → «Сотрудники»). По нему терминал шлёт этому персонажу уведомления, сбои и открывает блоки; «тому, кто ввёл код» — тоже по нему. Пусто — терминал персонажа не различает.' }),
              fld('Код входа', a, 'login', { button: randBtn(a, 'login', 6), hint: 'Его вводит мастер в начале игры. Можно напечатать как QR (вкладка «QR-коды»).' }),
              // П49 (06, 180, 310; Т81-12 а, Т81-13 а): личный QR бейджа — не вход; сканер показывает карточку сотрудника, прибор — свой код
              fld('Код бейджа (личный QR)', a, 'badge', { button: randBtn(a, 'badge', 5), after: function () { a.badge = String(a.badge || '').trim() || SG.badgeOf(a.id); },
                hint: 'Печатается на бейдже (вкладка «QR-коды» → «Бейджи персонажей»); тот же QR — на экране игрока по нажатию на имя. Войти по нему нельзя. Прибору можно дать свой ответ на этот код («Приборы» → коды прибора).' })),
            h('div', { class: 'card' }, h('h3', { text: 'Функции приложения' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text: 'Галочка — функция включена с указанной главы. Без галочки или до главы — как выбрано справа. Кодом (действие «Функция приложения») её можно включить, выключить или «сломать» во время игры.' }),
              h('table', { class: 'mods' }, h('tbody', {}, SG.MODULES_ON.map(function (md) {
                var c = h('input', { type: 'checkbox', checked: a.modules.indexOf(md.id) >= 0 });
                c.addEventListener('change', function () {
                  var i = a.modules.indexOf(md.id);
                  if (c.checked && i < 0) a.modules.push(md.id);
                  if (!c.checked && i >= 0) a.modules.splice(i, 1);
                  if (md.id === 'voice') { a.voiceMode = c.checked ? (a.voiceMode && a.voiceMode !== 'off' ? a.voiceMode : 'always') : 'off'; changed(); render(); return; }
                  changed();
                });
                var ch = h('select', {}, chapterOptions().map(function (o) { return h('option', { value: o[0], text: 'с гл. ' + o[0], title: o[1], selected: (a.modChapter[md.id] || 1) === o[0] }); }));
                ch.addEventListener('change', function () { a.modChapter[md.id] = +ch.value; changed(); });
                var off = h('select', {}, SG.MOD_OFF.map(function (o) { return h('option', { value: o[0], text: 'иначе: ' + o[1], selected: (a.modState[md.id] || 'hidden') === o[0] }); }));
                off.addEventListener('change', function () { a.modState[md.id] = off.value; changed(); });
                if (!Array.isArray(a.secret)) a.secret = [];
                var sc = h('input', { type: 'checkbox', checked: a.secret.indexOf(md.id) >= 0 });
                sc.addEventListener('change', function () { var k = a.secret.indexOf(md.id); if (sc.checked && k < 0) a.secret.push(md.id); if (!sc.checked && k >= 0) a.secret.splice(k, 1); changed(); });
                return h('tr', {}, h('td', {}, h('label', { class: 'inline', style: 'cursor:pointer' }, c, h('b', { text: md.name }))),
                  h('td', {}, ch), h('td', {}, off), h('td', {}, h('label', { class: 'inline secret', title: 'Вкладки не видно; код с действием «Функция приложения» → «открыть скрытую программу» открывает её, после выхода она снова скрыта', style: 'cursor:pointer;font-size:12px' }, sc, 'скрытая')),
                  h('td', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: md.hint }));
              })))),
            voiceAccCard(a),
            spyAccCard(a),
            colorsCard(a),
            notesCard(a),
            h('div', { class: 'card' }, h('h3', { text: 'Профиль (Мультипаспорт)' }),
              h('div', { class: 'hint', style: 'margin-bottom:8px', text: 'Необязательно. Игрок видит это по нажатию на своё имя в шапке, под личным QR. Пусто — «Досье пусто».' }), itemsEditor(a.items)),
            h('div', { class: 'card' }, h('h3', { text: 'Только для этого персонажа' }),
              own.length ? own.map(function (b) { return h('div', {}, '• ', b.title || '(без названия)'); }) : h('div', { class: 'hint', text: 'Блоков, отмеченных только для него, нет.' }))];
        }
      })];
  }

  /* П17: заметки персонажа с начала игры (вкладка «ЗАМЕТКИ»): памятка, список проверки. Новая версия пакета обновляет
     текст заметки, если игрок её не правил. */
  function notesCard(a) {
    if (!Array.isArray(a.notes)) a.notes = [];
    return h('div', { class: 'card notes-card' }, h('h3', { text: 'Заметки с начала игры' }),
      h('div', { class: 'hint', style: 'margin-bottom:8px', text: 'Появляются во вкладке «ЗАМЕТКИ» у персонажа (нужна функция «Заметки»). Игрок может их читать, править и удалять. Первая строка — заголовок.' }),
      a.notes.map(function (n, i) {
        var ta = h('textarea', { rows: 6, value: n.text });
        ta.addEventListener('input', function () { n.text = ta.value; changed(); });
        return h('div', { class: 'f' }, ta, h('button', { text: 'Убрать заметку', on: { click: function () { a.notes.splice(i, 1); changed(); render(); } } }));
      }),
      h('button', { text: '+ Заметка', on: { click: function () { a.notes.push({ id: SG.uid('pn'), text: '' }); changed(); render(); } } }));
  }

  /* Голос персонажа (П-58): режим микрофона. «выкл» — функции «Голос» нет; включить по ходу игры — кодом (действие «Функция приложения»). */
  function setVoiceMode(a, v) {
    a.voiceMode = v;
    var i = a.modules.indexOf('voice');
    if (v === 'off' && i >= 0) a.modules.splice(i, 1);
    if (v !== 'off' && i < 0) a.modules.push('voice');
  }
  var VOICE_HINT = {
    off: 'Микрофон не слушает. Функцию «Голос» можно включить кодом во время игры (тогда — «всегда в фоне», если не выбран режим).',
    button: 'Кнопка 🎙 в шапке: держать — слушает, пока нажата; коротко нажать — слушает, пока не нажмёшь снова. Только когда приложение на экране.',
    screen: 'Слушает в фоне, пока экран включён и разблокирован (и в других приложениях). Экран погас или заблокирован — микрофон выключается.',
    always: 'Слушает всегда, и с погашенным экраном: служба с типом «микрофон», значок в шторке. Больше всего расходует батарею.'
  };
  function voiceAccCard(a) {
    var sl = h('select', {}, SG.VOICE_MODES.map(function (o) { return h('option', { value: o[0], text: o[1], selected: (a.voiceMode || 'off') === o[0] }); }));
    sl.addEventListener('change', function () { setVoiceMode(a, sl.value); changed(); render(); });
    var n = P.game.codes.filter(function (c) { return c.voice && !c.app && (c.term || SG.allowed(c.who, a.id)); }).length;
    return h('div', { class: 'card' }, h('h3', { text: '🎙 Голос' }),
      h('div', { class: 'f' }, h('label', { text: 'Микрофон' }), sl, h('div', { class: 'hint', text: VOICE_HINT[a.voiceMode || 'off'] })),
      h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Фраз для этого персонажа: ' + n + '. Во всех режимах, кроме кнопки, работает детектор голоса: распознаватель включается только на речь. С какой главы и что видно без функции — в таблице «Функции приложения» (строка «Голос»).' }));
  }

  /* П25: шпионаж текстом — код прослушки этого персонажа и подмена (кого слышно на самом деле). */
  function spyAccCard(a) {
    var g = P.game;
    var hackOn = SG.hackInGame(g);
    if (!SG.spyInGame(g) && !hackOn) return null;
    if (!g.spy) SG.normSpy(g);
    var opts = [['', 'случайный другой']].concat(g.accounts.filter(function (x) { return x.id !== a.id; }).map(function (x) { return [x.id, x.name || x.id]; }));
    return h('div', { class: 'card' }, h('h3', { text: '🕵 Шпионаж' }),
      h('div', { class: 'grid2' }, fld('Код прослушки (и цели взлома) этого персонажа', a, 'spyCode', { button: randBtn(a, 'spyCode', 5), hint: 'Его добывают в игре: шпион вводит, сканирует (QR — вкладка «QR-коды») или говорит. Пусто — по коду его не послушать.' }),
        g.spy.mode === 'fake' ? fld('Подменный: вместо него слышно', a, 'spyFake', { options: opts }) : h('div')),
      h('div', { class: 'f' }, h('label', { text: 'Кому перехват и взлом этого персонажа закрыты всегда (никто не отмечен — никому)' }), whoEditor(a.spyDeny = a.spyDeny || [], '', null, 'Никто не отмечен — исключений нет.')),
      check('Заслонка: взлом видит один снимок и обрывается', a, 'firewall', render),
      a.firewall ? h('div', { class: 'f' }, h('label', { text: 'Снимок (пусто — названия разделов)' }), mediaSelect({ type: 'image', get file() { return a.firewallImg; }, set file(v) { a.firewallImg = v || ''; } }, render)) : null,
      hackOn || g.spy.mode === 'wave' ? fld('Частота на шкале (подпись канала)', a, 'hackFreq', { placeholder: SG.freqOf(a), hint: 'Её видно у канала при ловле волны; можно узнать в игре. Пусто — ' + SG.freqOf(a) + '.' }) : null,
      spyKindsEd(a), spyCodesEd(a));
  }
  /* П28 (06, 166 — Т40-3, Т40-6): виды перехвата этого шпиона — с какой главы; камера у вида «видео» */
  function spyKindsEd(a) {
    var isSpy = a.modules.indexOf('spy') >= 0 || (a.secret || []).indexOf('spy') >= 0;
    if (!isSpy) return h('div', { class: 'hint', text: 'Виды перехвата — у персонажей с функцией «Перехват (шпионаж)».' });
    if (!a.spyKinds) SG.normSpyKinds(P.game);
    var opts = [[0, 'закрыт (откроет действие «Вид перехвата»)']].concat(chapterOptions().map(function (c) { return [c[0], 'открыт с главы ' + c[0]]; }));
    return h('div', {}, h('b', { text: 'Виды перехвата (что слышит и видит этот шпион)' }),
      h('div', { class: 'grid3' }, SG.SPY_KINDS.map(function (k) {
        return fld(k[1][0].toUpperCase() + k[1].slice(1), a.spyKinds, k[0], { options: opts, after: function () { a.spyKinds[k[0]] = +a.spyKinds[k[0]] || 0; render(); } });
      })),
      a.spyKinds.video || JSON.stringify(P.game.codes.concat(P.game.rules)).indexOf('"spykind"') >= 0 ? fld('Камера у вида «видео»', a, 'spyCam', { options: [['both', 'обе — шпион переключает «⇄»'], ['front', 'только передняя'], ['back', 'только задняя']] }) : null,
      h('div', { class: 'hint', text: 'Шпион в программе отмечает галочками, какие из открытых видов применять. Новый вид действует со следующего подключения.' }));
  }
  /* П28 (Т40-5 А): ещё коды этой цели — со своим сочетанием видов (кто введёт — получит именно его) */
  function spyCodesEd(a) {
    a.spyCodes = a.spyCodes || [];
    var box = h('div', {});
    function draw() {
      box.innerHTML = '';
      box.appendChild(h('b', { text: 'Ещё коды прослушки этой цели (своё сочетание видов)' }));
      a.spyCodes.forEach(function (c, i) {
        box.appendChild(h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Код', c, 'code', { button: randBtn(c, 'code', 5) }),
          h('div', {}, SG.SPY_KINDS.map(function (k) { return check(k[1], c, k[0]); })),
          h('div', {}, h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { a.spyCodes.splice(i, 1); changed(); draw(); } } })))));
      });
      box.appendChild(h('button', { class: 'small', text: '+ Код со своим сочетанием', on: { click: function () { a.spyCodes.push({ code: '', text: true, sound: false, video: false, comment: '' }); changed(); draw(); } } }));
      box.appendChild(h('div', { class: 'hint', text: 'Например: основной код — всё открытое у шпиона, этот — только видео. Если программа у шпиона скрытая, код открывает её скрыто.' }));
    }
    draw();
    return box;
  }

  /* Цвет персонажа по главам (П-50, П-51): по умолчанию, выбирает сам, всегда этим цветом в чужих чатах. */
  function colorsCard(a) {
    var g = P.game;
    a.colors = a.colors || {};
    function cfg(n) { return a.colors[n] || (a.colors[n] = {}); }
    function tidy(n) { var c = a.colors[n]; if (c && !c.def && !c.choose && !c.any && !c.pin) delete a.colors[n]; }
    function selC(n, key, first) {
      var sl = h('select', {}, colorOptions(first).map(function (o) { return h('option', { value: o[0], text: o[1], selected: ((a.colors[n] || {})[key] || '') === o[0] }); }));
      sl.addEventListener('change', function () { cfg(n)[key] = sl.value; tidy(n); changed(); });
      return sl;
    }
    return h('div', { class: 'card' }, h('h3', { text: 'Цвет интерфейса' }),
      h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text: 'По главам. «Выбирает сам» — на первом входе персонаж выбирает цвет (заданный стоит отмеченным). «В любое время» — кнопка ◐ в шапке; мастер может включить и выключить её с пульта до конца главы. «В чужих чатах» — его сообщения и снимки у других всегда этим цветом, какой бы он ни выбрал; только в этой главе. Предложить сменить цвет — правило («каждые N минут») или пульт мастера.' }),
      h('table', { class: 'mods' }, h('tbody', {},
        h('tr', {}, h('td', { text: 'Глава' }), h('td', { text: 'По умолчанию' }), h('td', { text: 'Выбирает сам' }), h('td', { text: 'В любое время' }), h('td', { text: 'В чужих чатах всегда' })),
        g.chapters.map(function (ch, i) {
          var n = String(i + 1);
          function box(key) {
            var cb = h('input', { type: 'checkbox', checked: !!(a.colors[n] || {})[key] });
            cb.addEventListener('change', function () { cfg(n)[key] = cb.checked; tidy(n); changed(); });
            return cb;
          }
          return h('tr', {}, h('td', { text: (i + 1) + '. ' + ch.name }), h('td', {}, selC(n, 'def', 'как у главы')), h('td', { class: 'c-choose' }, box('choose')), h('td', { class: 'c-any' }, box('any')),
            h('td', {}, selC(n, 'pin', 'нет (как настроено в главе)')));
        }))));
  }

  function codesFor(b) {
    return P.game.codes.filter(function (c) { return c.opens.indexOf(b.id) >= 0 || c.deniedOpens.indexOf(b.id) >= 0; });
  }
  function pBlocks() {
    var g = P.game;
    var folders = SG.folderList(g.blocks);
    return [h('h1', { text: 'Блоки данных' }),
      h('p', { class: 'lead', text: 'Блок — одна запись в приложении: текст, картинки, звук. Блок может быть открыт с начала или открываться кодом; можно ограничить его персонажами и главой. Папки задаются полем «Папка»: вложенные — через «/», например «Процедуры/Медицина». У игрока папка видна, только если в ней есть открытые ему блоки.' }),
      h('datalist', { id: 'dl-sections' }, folders.map(function (s) { return h('option', { value: s }); })),
      folders.length ? foldersCard(folders) : null,
      twoCol({
        key: 'blocks', items: sortedBlocks(),
        label: function (b) { return b.title; },
        small: function (b) { return (b.start ? 'сразу' : codesFor(b).length ? 'код' : '—') + (b.chapter > 1 ? ' · гл.' + b.chapter : ''); },
        group: function (b) { return SG.folderKey(b.section); },
        groupLabel: folderLabel, noGroup: 'без папки',
        add: function () {
          var cur = SG.byId(g.blocks, ui.sel.blocks);
          var b = { id: SG.uid('b'), title: 'Новый блок', section: cur ? cur.section : '', who: [], chapter: 1, start: false, items: [{ type: 'text', text: '' }] };
          g.blocks.push(b);
          return b;
        },
        form: function (b, drawList) {
          var codes = codesFor(b);
          return [moveDel(g.blocks, b, h('button', { text: 'Копия', on: { click: function () {
            var c = SG.clone(b); c.id = SG.uid('b'); c.title += ' (копия)'; g.blocks.splice(g.blocks.indexOf(b) + 1, 0, c); ui.sel.blocks = c.id; changed(); render();
          } } })),
            h('div', { class: 'card' }, h('h3', { text: 'Блок' }),
              h('div', { class: 'grid2' }, fld('Название', b, 'title', { after: drawList }),
                fld('Папка', b, 'section', { list: 'dl-sections', placeholder: 'например: Процедуры/Медицина', after: drawList,
                  hint: 'Вложенные папки — через «/». Пусто — блок лежит сверху, вне папок.' })),
              h('div', { class: 'grid2' },
                fld('С какой главы виден', b, 'chapter', { options: [[0, 'до игры (выдан заранее, считается прочитанным)']].concat(chapterOptions()), number: true, min: 0, after: drawList }),
                h('div', { class: 'f' }, h('label', { text: 'Как открывается' }), check('Открыт сразу (без кода)', b, 'start', drawList),
                  check('Можно передать другому игроку (QR с телефона)', b, 'share'),
                  check('Скрытый: открывается только кодом, в списке не виден', b, 'hidden', drawList))),
              fld('Текст искажён до главы (нечитаемые знаки)', b, 'garble', { options: [[0, 'не искажён']].concat(chapterOptions().slice(1).map(function (o) { return [o[0], 'до «' + o[1].replace(/^\d+\. /, '') + '»']; })),
                after: function () { b.garble = +b.garble; }, hint: 'До этой главы игрок видит текст блока искажёнными знаками; с неё — настоящий текст.' }),
              // П70 (860): раздел ДОК и терминала, имя для всех
              h('div', { class: 'grid2 doc-sec' }, fld('Раздел в ДОК и на терминале', b, 'docSec', { options: [[0, b.story ? 'по умолчанию — ' + SG.docSecNames(g)[SG.docSecNum(g, Object.assign({}, b, { docSec: 0 })) - 1] : 'по папке']].concat(SG.DOC_ORDER.map(function (n) { return [n, SG.docSecNames(g)[n - 1]]; })), after: function () { b.docSec = +b.docSec || 0; } }),
                b.story ? fld('Имя для всех', b, 'showName', { placeholder: 'пусто — название блока', hint: 'Под ним файл видят другие. В начале — дата в мире игры: «−2 недели. …», по ней порядок в разделе.' }) : h('div')),
              // П51 (Т83-16 а): сюжетный файл держит «конец дня» своего персонажа, пока не прочитан
              b.story ? h('div', { class: 'grid2 story-day' },
                fld('Не позже, минут от начала главы (0 — нет)', b, 'openMin', { type: 'number', after: function () { b.openMin = Math.max(0, +b.openMin || 0); },
                  hint: 'Сюжетный файл откроется сам в это время, если его ещё не открыли кодом или событием.' }),
                h('div', { class: 'f' }, h('label', { text: '«Конец дня»' }), check('Необязательный: пока не пришёл, не держит «конец дня» (пришёл — держит, как обычный)', b, 'opt'))) : null,
              h('div', { class: 'f' }, h('label', { text: 'Кому виден' }), whoEditor(b.who, 'Остальные этот блок не увидят, даже введя код.')),
              h('div', { class: 'f' }, h('label', { text: 'Открывается кодами' }),
                codes.length ? h('div', {}, codes.map(function (c) {
                  return h('button', { class: 'small', style: 'margin:0 6px 6px 0', text: (c.code || '?') + (c.note ? ' — ' + c.note : ''), on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } });
                })) : h('div', { class: 'hint', text: b.start ? 'Открыт сразу, код не нужен.' : 'Ни один код его не открывает.' }),
                h('div', {}, h('button', { text: '+ Новый код для этого блока', on: { click: function () {
                  var c = newCode(); c.opens.push(b.id); c.note = b.title; c.chapter = b.chapter; ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render();
                } } })))),
            tabletEd(b),
            h('div', { class: 'card' }, h('h3', { text: 'Содержимое' }), itemsEditor(b.items))];
        }
      })];
  }
  /* П68 (К12-г): файл в планшете */
  function tabletEd(b) {
    var g = P.game, t = b.tablet, on = { on: !!t };
    var card = h('div', { class: 'card tablet-card' }, h('h3', { text: 'Планшет' }),
      check('Файл лежит в планшете: сначала ремонт, потом текст проступает постепенно', on, 'on', function () { b.tablet = on.on ? SG.normTablet({}) : null; changed(); render(); }));
    if (!t) return card;
    SG.normTablet(t);
    var fx = SG.normTablets(g.tablets).fixers.map(function (f) { return SG.byId(g.accounts, f.acc); }).filter(Boolean);
    var opts = [['', '— выбрать —']].concat(g.blocks.filter(function (x) { return x !== b && x.story && !x.mOf; }).map(function (x) { return ['f:' + x.id, 'файл: ' + (x.title || '?')]; }), (g.tasks || []).map(function (x) { return ['t:' + x.id, 'задание: ' + (x.title || '?')]; }));
    [h('div', { class: 'hint', text: 'Планшет появляется в ИНВ владельца, когда файл открылся (код, событие, «не позже»). Восстановлен — файл приходит в «Документы» как новый. Кто и как чинит — «Сцены» → «Планшеты».' }),
      fld('Время файла, минут от начала главы (0 — нет)', t, 'at', { type: 'number', after: function () { t.at = Math.max(0, +t.at || 0); }, hint: 'Раньше этой минуты целиком не откроется; к ней сломанный планшет чинится сам.' }),
      h('div', { class: 'f' }, h('label', { text: 'Кто может починить (никто не отмечен — любой из тех, кто чинит)' }), fx.length ? h('div', { class: 'who' }, fx.map(function (a) {
        var o = { v: t.fix.indexOf(a.id) >= 0 };
        return check(a.name || '?', o, 'v', function () { var i = t.fix.indexOf(a.id); if (o.v && i < 0) t.fix.push(a.id); if (!o.v && i >= 0) t.fix.splice(i, 1); changed(); });
      })) : h('div', { class: 'hint', text: 'Пока некому: «Сцены» → «Планшеты».' })),
      h('div', { class: 'f' }, h('label', { text: 'Что раскрывает текст' }), h('div', { class: 'hint', text: t.steps.length ? 'Чем больше сделано, тем больше букв. «Засчитать на минуте» — шаг засчитается по времени; файлы, чтобы открыть целиком, всё равно нужно прочесть.' : 'Пусто — сюжетные файлы владельца той же главы, которые в списке блоков стоят выше этого.' }),
        t.steps.map(function (x, i) {
          var o = { v: x.file ? 'f:' + x.file : x.task ? 't:' + x.task : '' };
          return h('div', { class: 'grid3' }, fld('Шаг ' + (i + 1), o, 'v', { options: opts, after: function () { x.file = o.v.indexOf('f:') === 0 ? o.v.slice(2) : ''; x.task = o.v.indexOf('t:') === 0 ? o.v.slice(2) : ''; changed(); } }),
            fld('Засчитать на минуте главы (0 — нет)', x, 'min', { type: 'number', after: function () { x.min = Math.max(0, +x.min || 0); } }), h('div', {}, h('button', { class: 'small danger', text: 'Убрать', on: { click: function () { t.steps.splice(i, 1); changed(); render(); } } })));
        }), h('button', { class: 'small', text: '+ Шаг', on: { click: function () { t.steps.push({ file: '', task: '', min: 0 }); changed(); render(); } } })),
      h('div', { class: 'f' }, h('label', { text: 'Починили — действия (телефон того, кто чинил)' }), actionsEditor(t.fixActions, true))].forEach(function (x) { card.appendChild(x); });
    return card;
  }

  /* Папки: дерево со счётчиками, переименование и порядок среди соседних папок. */
  function foldersCard(folders) {
    var g = P.game;
    var open = !!ui.foldersOpen;
    function inside(b, key) { var k = SG.folderKey(b.section); return k === key || k.indexOf(key + '/') === 0; }
    function rename(key) {
      var p = key.split('/');
      var name = prompt('Новое имя папки «' + p[p.length - 1] + '» (можно путь через «/», чтобы перенести):', p[p.length - 1]);
      if (name == null) return;
      var np = SG.folderPath(name);
      if (!np.length) { alert('Имя папки не может быть пустым.'); return; }
      var base = np.length > 1 ? np : p.slice(0, -1).concat(np);
      g.blocks.forEach(function (b) {
        if (!inside(b, key)) return;
        b.section = base.concat(SG.folderPath(b.section).slice(p.length)).join('/');
      });
      changed(); render();
    }
    function move(key, dir) {
      // соседние папки того же уровня; блоки папки переносятся целиком перед/после соседа
      var parent = key.lastIndexOf('/') < 0 ? '' : key.slice(0, key.lastIndexOf('/'));
      var sibs = folders.filter(function (k) { return (k.lastIndexOf('/') < 0 ? '' : k.slice(0, k.lastIndexOf('/'))) === parent; });
      var i = sibs.indexOf(key), j = i + dir;
      if (j < 0 || j >= sibs.length) return;
      var mine = g.blocks.filter(function (b) { return inside(b, key); });
      var rest = g.blocks.filter(function (b) { return !inside(b, key); });
      var other = sibs[j];
      var pos = -1;
      rest.forEach(function (b, n) { if (inside(b, other)) { if (dir < 0 && pos < 0) pos = n; if (dir > 0) pos = n + 1; } });
      g.blocks.length = 0;
      Array.prototype.push.apply(g.blocks, rest.slice(0, pos).concat(mine, rest.slice(pos)));
      changed(); render();
    }
    var body = !open ? null : h('div', { class: 'ftree' }, folders.map(function (key) {
      var p = key.split('/');
      var n = g.blocks.filter(function (b) { return inside(b, key); }).length;
      return h('div', { class: 'frow', style: 'padding-left:' + (p.length - 1) * 22 + 'px' },
        h('span', { class: 'fn', text: '▸ ' + p[p.length - 1] }), h('span', { class: 'sm', text: n + ' бл.' }),
        h('button', { class: 'small', text: '↑', title: 'Выше среди соседних папок', on: { click: function () { move(key, -1); } } }),
        h('button', { class: 'small', text: '↓', title: 'Ниже среди соседних папок', on: { click: function () { move(key, 1); } } }),
        h('button', { class: 'small', text: 'Переименовать…', on: { click: function () { rename(key); } } }));
    }));
    return h('div', { class: 'card' },
      h('div', { class: 'inline', style: 'cursor:pointer', on: { click: function () { ui.foldersOpen = !open; render(); } } },
        h('h3', { style: 'margin:0;flex:1', text: (open ? '▾' : '▸') + ' Папки (' + folders.length + ')' }),
        h('span', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: open ? 'Порядок папок у игрока — как здесь' : 'дерево, порядок, переименование' })),
      body);
  }

  function newCode(app) {
    var c = SG.normCode({ id: SG.uid('k'), code: randomCode(4), app: app || '' });
    P.game.codes.push(c);
    return c;
  }
  // П46 (06, 177): «где срабатывает» — ещё три основных предмета ИНВ (код без прибора срабатывает и у них)
  function appOptions() {
    return [['', 'КОД (ввод и «Сканировать QR») и три основных предмета']].concat(SG.BASE_TOOLS.map(function (t) { return [t.id, 'только предмет «' + t.name.toLowerCase() + '»']; }),
      P.game.apps.map(function (a) { return [a.id, 'прибор «' + a.name + '»']; }));
  }

  /* Список строк текста (ответы по счёту) */
  function textList(list, label) {
    var wrap = h('div', {});
    function draw() {
      wrap.innerHTML = '';
      list.forEach(function (t, i) {
        var ta = h('textarea', { rows: 2, value: t, style: 'min-height:48px' });
        ta.addEventListener('input', function () { list[i] = ta.value; changed(); });
        wrap.appendChild(h('div', { class: 'f' }, h('div', { class: 'inline' }, h('label', { style: 'color:var(--dim);font-size:12px;flex:1', text: label(i) }),
          h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { list.splice(i, 1); changed(); draw(); } } })), ta));
      });
      wrap.appendChild(h('button', { class: 'small', text: '+ ещё ответ', on: { click: function () { list.push(''); changed(); draw(); } } }));
    }
    draw();
    return wrap;
  }

  /* Действия кода или правила. self — есть «тот, кто ввёл код». */
  function actionsEditor(list, self, co, hit, rnd) {   // rnd — П52: у награды задания галочка «случайное из отмеченных»   // hit — П49: у правила по персонажу — «тому, у кого сработало»   // co — П30 (Т42-7 В): у действий галочка «у всех участников игры»
    var g = P.game;
    var wrap = h('div', {});
    function opts(arr, cur) { return arr.map(function (o) { return h('option', { value: o[0], text: o[1], selected: String(cur) === String(o[0]) }); }); }
    function selF(label, a, key, arr, after) {
      var sl = h('select', {}, opts(arr, a[key]));
      sl.addEventListener('change', function () { a[key] = sl.value; changed(); if (after) after(); });
      return h('div', { class: 'f' }, h('label', { text: label }), sl);
    }
    function txt(label, a, key, ph) {
      var inp = h('input', { type: 'text', value: a[key] == null ? '' : a[key], placeholder: ph || '' });
      inp.addEventListener('input', function () { a[key] = inp.value; changed(); });
      return h('div', { class: 'f' }, h('label', { text: label }), inp);
    }
    function toEd(a) {
      var mode = a.to === 'hit' && hit ? 'hit' : a.to === 'hands' ? 'hands' : a.to === 'master' && a.type === 'notify' ? 'master' : a.to === 'self' || (a.to == null && self) ? 'self' : Array.isArray(a.to) && a.to.length ? 'some' : 'all';
      if (!self && mode === 'self') mode = 'all';
      var box = h('div', {});
      var sl = h('select', {}, opts((self ? [['self', 'тому, кто ввёл код']] : []).concat(hit ? [['hit', 'тому, у кого сработало']] : []).concat([['all', 'всем'], ['some', 'выбранным персонажам'], ['hands', 'тем, у кого телефон в руках']]).concat(a.type === 'notify' ? [['master', 'мастеру на пульт']] : []), mode));
      sl.addEventListener('input', function () { a.to = sl.value === 'self' ? 'self' : sl.value === 'hit' ? 'hit' : sl.value === 'hands' ? 'hands' : sl.value === 'master' ? 'master' : []; changed(); draw(); });
      box.appendChild(h('div', { class: 'f' }, h('label', { text: 'Кому' }), sl));
      if (mode === 'some' || (mode === 'all' && Array.isArray(a.to))) {
        if (!Array.isArray(a.to)) a.to = [];
        if (mode === 'some') box.appendChild(whoEditor(a.to, ''));
      }
      return box;
    }
    function body(a) {
      switch (a.type) {
        case 'open': a.blocks = a.blocks || []; return [blocksPicker(a.blocks), txt('Заголовок окна', a, 'title', 'НОВЫЕ ДАННЫЕ'), toEd(a)];
        case 'notify': return [selF('Шаблон', a, 'notice', [['', '— свой текст —']].concat(g.notices.map(function (n) { return [n.id, n.name || n.title]; }))),
          txt('Заголовок (если без шаблона)', a, 'title'), txt('Текст (если без шаблона)', a, 'text'), toEd(a)];
        case 'alarm': if (a.on == null) a.on = true;
          return [selF('Режим', a, 'alarm', [['', 'общий']].concat(g.alarms.map(function (x) { return [x.id, x.name]; }))),
            selF('Что сделать', a, 'on', [[true, 'включить у всех'], [false, 'выключить у всех']], function () { a.on = a.on === 'true' || a.on === true; })];
        case 'glitch': return [selF('Сбой / состояние', a, 'glitch', g.glitches.map(function (x) { return [x.id, x.name]; })), toEd(a)];
        case 'fix': return [selF('Какой', a, 'glitch', [['', 'все']].concat(g.glitches.map(function (x) { return [x.id, x.name]; }))), toEd(a),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Обычно код ремонта вводят на телефоне со сбоем («тому, кто ввёл код»). «Выбранным» и «всем» — снять сбой на других телефонах через сеть (например, фраза голосом на ключевом телефоне).' })];
        case 'module': return [selF('Функция', a, 'module', SG.MODULES_ON.map(function (m) { return [m.id, m.name]; })),
          selF('Что сделать', a, 'on', [['on', 'включить / починить'], ['broken', 'сломать («ПОВРЕЖДЕНО»)'], ['denied', '«НЕТ ДОСТУПА»'], ['hidden', 'скрыть'], ['open', 'открыть скрытую программу (до выхода)']]), toEd(a)];
        case 'room': return [selF('Отсек', a, 'room', (g.rooms || []).map(function (x) { return [x.id, x.name]; })), selF('Статус', a, 'st', SG.ROOM_ST), check('Без уведомления', a, 'quiet'),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Открылся — уведомление всем (один раз) и отсек на терминале.' })];
        case 'light': if (!a.op) a.op = 'flash';
          return [selF('Что сделать', a, 'op', [['flash', 'событие: само кончится'], ['on', 'включить поверх главы — пока не уберут'], ['off', 'убрать'], ['scene', 'показать именно этот свет, что бы ни происходило'], ['auto', 'вернуть ходу игры (после «показать»)']], draw),
            a.op === 'auto' ? null : selF('Момент', a, 'key', [['', '— выберите —']].concat(SG.lightKeys(g))),
            a.op === 'flash' ? txt('Сколько секунд (пусто — как настроено в «Свете»)', a, 'seconds', 'как в «Свете»') : null,
            h('div', { class: 'hint', text: 'Чем светить, решает программа «Свет»: у каждого момента в ней свой сценарий. Новые моменты — «Сеть и события» → «Свет».' })];
        case 'duel': return [h('div', { class: 'hint', text: 'Начать потасовку. Кто участвует — ниже (никто не отмечен — все, кроме авторежима; отмечен один — он сразу победитель, без боя).' }), toEd(a)];
        case 'temp': return [selF('Что сделать', a, 'op', [['open', 'открыть'], ['stop', 'больше никому не открывать']], function () { render(); }), a.op === 'stop' ? null : toEd(a)];
        case 'censor': return [selF('Что сделать', a, 'op', [['off', 'выключить'], ['on', 'включить снова'], ['hold', 'не слушать N секунд']], function () { render(); }), a.op === 'hold' ? txt('Секунд', a, 'sec', '60') : null, toEd(a)];
        case 'lock': return [selF('Что сделать', { get on() { return a.on === false ? '0' : '1'; }, set on(v) { a.on = v !== '0'; } }, 'on', [['1', 'заблокировать на всех телефонах'], ['0', 'снять']])];
        case 'final': return [selF('Что на телефонах', a, 'st', [['wait', 'чёрный экран «ожидание решения» (и голосование на нём)'], ['after', 'личное «после»'], ['off', 'убрать']], function () { render(); }),
          a.st === 'after' ? selF('Чей итог', { get end() { return String(a.end || 0); }, set end(v) { a.end = +v; } }, 'end', [['0', 'любой'], ['1', 'итог 1'], ['2', 'итог 2'], ['3', 'итог 3']]) : null, h('div', { class: 'hint', text: 'Тексты — «Сцены» → «Финал».' })];
        case 'letterback': return [h('div', { class: 'hint', text: 'У каждого, кто выполнил задание «письмо», — окно «не доставлено» и его письмо.' })];
        case 'dep': return [selF('Зависимость', a, 'dep', [['', 'все у персонажа']].concat((g.deps || []).map(function (x) { return [x.id, x.name]; }))), selF('Что сделать', a, 'op', [['calm', 'снять (как доза)'], ['start', 'начать сейчас'], ['hold', 'приостановить'], ['go', 'продолжить'], ['off', 'выключить совсем']]), toEd(a)];
        case 'app': return [selF('Прибор', a, 'app', g.apps.map(function (x) { return [x.id, x.name]; })), toEd(a),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Прибор появится, только если персонаж отмечен у прибора в «Кому доступен».' })];
        case 'ask': return [txt('Заголовок', a, 'title', 'ЗАПРОС ДОСТУПА'), txt('Текст', a, 'text'), txt('Кнопка «да»', a, 'yes', g.texts.askYes), txt('Кнопка «нет»', a, 'no', g.texts.askNo),
          txt('Событие, если «да»', a, 'evYes'), txt('Событие, если «нет»', a, 'evNo'), toEd(a),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Персонажу — окно с двумя кнопками; ответ — событие (его получают терминал и правила). Закрыл без ответа — окно придёт снова через 2 минуты.' })];
        case 'chapter': return [selF('Глава', a, 'n', chapterOptions())];
        case 'term': return [txt('Переменная терминала', a, 'name', 'например: door_open'),
          selF('Что сделать', a, 'op', [['set', 'записать значение'], ['add', 'прибавить (число; минус — убавить)']]), txt('Значение', a, 'value', 'например: 1'),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: SG.sharedVar(g, a.name) ? 'Общая переменная: центр запишет её для всех (терминал, телефоны, правила).' : 'Только терминалу (не общая переменная — список в «Общем»).' })];
        case 'event': return [txt('Название события', a, 'name', 'например: reactor_breach'),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Его получает терминал и правила (вкладка «Сеть и события» → «Правила»).' })];
        case 'countdown': if (a.on == null) a.on = true;
          return [selF('Что сделать', a, 'on', [[true, 'запустить'], [false, 'остановить']], function () { a.on = a.on === 'true' || a.on === true; }),
            txt('Секунд', a, 'seconds', '600'), txt('Надпись', a, 'title', 'ДО ОТКАЗА СИСТЕМ'), check('Строкой вверху, а не плашкой', a, 'line')];
        case 'speech': return [selF('Речь', a, 'speech', (g.speeches || []).map(function (x) { return [x.id, x.name]; }))];
        case 'topline': return [txt('Текст (пусто — убрать строку)', a, 'text'), txt('Сколько секунд (0 — пока не уберут)', a, 'seconds', '0')];
        case 'vote': return [selF('Голосование', a, 'vote', g.votes.map(function (x) { return [x.id, x.name]; }))];
        // П16 (основа 2): вспышка и короткий сигнал
        case 'torch': return [txt('Сколько раз мигнуть', a, 'n', '3'), toEd(a),
          h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Фонарик телефона (в браузере и предпросмотре — вспышка экраном). Пока приложение открыто.' })];
        case 'beep': return [selF('Звук', a, 'sound', [['beep', 'сигнал'], ['ok', 'успех'], ['err', 'ошибка']]), toEd(a)];
        // П28 (06, 166 — Т40-3 А, Т40-8 А): открыть / закрыть вид перехвата
        case 'spykind': if (a.on == null) a.on = true;
          return [selF('Что сделать', a, 'on', [[true, 'открыть'], [false, 'закрыть']], function () { a.on = a.on === 'true' || a.on === true; }),
            h('div', { class: 'f' }, h('label', { text: 'Какие виды' }), h('div', {}, SG.SPY_KINDS.map(function (k) { return check(k[1], a, k[0]); }))),
            h('div', { class: 'f' }, h('label', { text: 'Кому (ничего — ' + (self ? 'тому, кто ввёл код' : 'тому, у кого сработало') + ')' }), whoEditor(a.accs = a.accs || [], '')),
            txt('Текст окна у шпиона (пусто — «ОТКРЫТ НОВЫЙ КАНАЛ: …»)', a, 'text'),
            h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Действует со следующего подключения к цели.' })];
        case 'game': return [selF('Мини-игра', a, 'game', (g.games || []).map(function (x) { return [x.id, x.name]; })), txt('Уровень (1 — обычный; выше — труднее)', a, 'level', '1'), toEd(a)];   // П25
        // П47 (К6-а): задание выполнено / открыть
        case 'task': if (!a.op) a.op = 'done';
          return [selF('Задание', a, 'task', (g.tasks || []).map(function (x) { return [x.id, 'гл.' + x.chapter + ' · ' + x.title]; })),
            selF('Что сделать', a, 'op', [['done', 'выполнено'], ['open', 'открыть (если открывается действием)'], ['drop', 'снять у всех, кто не выполнил (без награды)']]),
            h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: self ? '«Выполнено» с телефона засчитывается, только если задание сейчас у этого персонажа в «Текущих»; награду выдаёт его телефон.' : 'Из правила: у задания «каждому своё» — всем кандидатам; награду выдаст телефон исполнителя.' })];
        case 'color': if (!a.mode) a.mode = 'offer';
          return [selF('Что сделать', a, 'mode', [['offer', 'предложить сменить цвет («Да» / «Нет»)'], ['set', 'поставить цвет'], ['any-on', 'разрешить менять в любое время (до конца главы)'], ['any-off', 'запретить менять в любое время (до конца главы)']], draw),
            a.mode === 'set' ? selF('Цвет', a, 'color', colorOptions('по умолчанию (из «Аккаунтов»)')) : null, toEd(a)];
      }
      return [];
    }
    /* П53 (06, 944; Т87-8 а): награда на двоих — сравнить личную переменную (например, число доз) */
    function cmpEd(a) {
      var pv = (g.shared || []).filter(function (v) { return v.personal; }).map(function (v) { return [v.name, v.label || v.name]; });
      var sl = h('select', { class: 'cmp-who' }, opts([['', 'как обычно'], ['min', 'тому, у кого меньше…'], ['max', 'остальным (у кого больше)…']], a.cmp || ''));
      sl.addEventListener('input', function () { if (sl.value) { a.cmp = sl.value; if (!a.cmpVar && pv[0]) a.cmpVar = pv[0][0]; } else { delete a.cmp; delete a.cmpVar; } changed(); draw(); });
      return h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('label', { text: 'Кому из участников' }), sl,
        a.cmp ? h('div', { class: 'hint', text: 'Участники — исполнители и напарник (чей бейдж отсканировали прибором этого задания). Поровну — «меньше» у исполнителя.' }) : null),
        a.cmp ? selF('Личная переменная', a, 'cmpVar', [['', '— не выбрана —']].concat(pv)) : h('div'));
    }
    function draw() {
      wrap.innerHTML = '';
      list.forEach(function (a, i) {
        wrap.appendChild(h('div', { class: 'item-ed' },
          h('div', { class: 'ih' }, h('b', { text: (i + 1) + '. ' + (SG.ACTIONS[a.type] || a.type) }), h('span', { class: 'sp' }),
            h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { list.splice(i, 1); changed(); draw(); } } })),
          h('div', { class: 'grid2' }, body(a)), co ? check(typeof co === 'string' ? co : 'У всех участников игры (иначе — только у выбравшего / запустившего)', a, 'co') : null,
          rnd ? check('Случайное: из отмеченных так действий награды выполняется одно' + (co ? '; с галочкой «Всем участникам» — каждому одно, без повторов' : ''), a, 'rnd') : null,
          rnd ? cmpEd(a) : null));
      });
      var add = h('select', {}, h('option', { value: '', text: '+ Добавить действие…' }),
        Object.keys(SG.ACTIONS).map(function (k) { return h('option', { value: k, text: SG.ACTIONS[k] }); }));
      add.addEventListener('change', function () {
        if (!add.value) return;
        var a = { type: add.value };
        if (['open', 'notify', 'glitch', 'fix', 'module', 'app', 'color', 'torch', 'beep', 'game', 'ask'].indexOf(a.type) >= 0) a.to = self ? 'self' : [];
        if (a.type === 'game' && g.games && g.games[0]) a.game = g.games[0].id;
        if (a.type === 'torch') a.n = 3;
        if (a.type === 'spykind') { a.on = true; a.sound = true; a.accs = []; }
        if (a.type === 'color') a.mode = 'offer';
        if (a.type === 'glitch' && g.glitches[0]) a.glitch = g.glitches[0].id;
        if (a.type === 'module') { a.module = SG.MODULES[0].id; a.on = 'on'; }
        if (a.type === 'app' && g.apps[0]) a.app = g.apps[0].id;
        if (a.type === 'vote' && g.votes[0]) a.vote = g.votes[0].id;
        if (a.type === 'room') { a.st = 'open'; if (g.rooms && g.rooms[0]) a.room = g.rooms[0].id; }
        if (a.type === 'dep') a.op = 'calm';
        if (a.type === 'final') { a.st = 'wait'; a.end = 0; }
        if (a.type === 'duel') a.to = [];
        if (a.type === 'speech' && g.speeches[0]) a.speech = g.speeches[0].id;
        if (a.type === 'temp') { a.op = 'open'; a.to = []; }
        if (a.type === 'censor') { a.op = 'off'; a.to = []; }
        if (a.type === 'chapter') a.n = 2;
        if (a.type === 'countdown') { a.seconds = 600; a.on = true; }
        if (a.type === 'task') { a.op = 'done'; if (g.tasks && g.tasks[0]) a.task = g.tasks[0].id; }
        list.push(a); changed(); draw();
      });
      wrap.appendChild(add);
    }
    draw();
    return wrap;
  }

  function pCodes() {
    var g = P.game;
    return [h('h1', { text: 'Коды' }),
      h('p', { class: 'lead', text: 'Код вводят на вкладке «Код» или сканируют на вкладке «Сканер»; коды приборов — только камерой прибора. Код открывает блоки, показывает ответ и выполняет действия. Ответ может меняться от раза к разу, быть особым для персонажей, а выдачи — ограничены («ампула на 1 раз», «ящик на 8 доз, по одной в руки»).' }),
      twoCol({
        key: 'codes', items: g.codes,
        label: function (c) { return c.code || (c.voice ? '🎙 ' + c.voice : ''); }, small: function (c) { return (c.code && c.voice ? '🎙 ' + c.voice + (c.note ? ' · ' : '') : '') + (c.note || ''); },
        group: function (c) { return c.app; }, groupLabel: function (a) { var x = SG.byId(g.apps, a); return x ? 'Прибор «' + x.name + '»' : ''; }, noGroup: 'Коды',
        add: function () { var cur = SG.byId(g.codes, ui.sel.codes); return newCode(cur ? cur.app : ''); },
        form: function (c, drawList) {
          SG.normCode(c);   // код из проверок или Twine — без normalize: недостающие поля — по умолчанию (14, ошибка 24)
          var needNet = c.limit > 0 || c.perAcc || c.count === 'all' || c.sign > 1;
          return [moveDel(g.codes, c, h('button', { text: 'Копия', on: { click: function () {
            var k = SG.normCode(SG.clone(c)); k.id = SG.uid('k'); k.code = randomCode(4); g.codes.splice(g.codes.indexOf(c) + 1, 0, k); ui.sel.codes = k.id; changed(); render();
          } } })),
            h('div', { class: 'card' }, h('h3', { text: 'Код' }),
              h('div', { class: 'grid2' },
                fld('Код (цифры или буквы)', c, 'code', { button: randBtn(c, 'code', 4), after: drawList, hint: 'Регистр и пробелы не важны.' + sameQr(c) }),
                fld('Заметка для мастера', c, 'note', { after: drawList, placeholder: 'например: бейдж Медика', hint: 'Игрок её не видит; печатается под QR.' })),
              h('div', { class: 'grid2' },
                fld('Где срабатывает', c, 'app', { options: appOptions(), after: function () { drawList(); render(); }, hint: c.app ? 'Только камерой этого прибора, без ручного ввода.' : '' }),
                fld('Действует с главы', c, 'chapter', { options: chapterOptions(), number: true, hint: 'Раньше приложение ответит «код пока не активен».' })),
              c.app ? fld('Название QR (видит игрок)', c, 'qrName', { placeholder: 'например: электрощиток', hint: 'Чужой QR у этого прибора — «только для: …» и список названий. Пусто — в список не попадёт.' }) : null,
              c.app ? fld('Ответ, пока не открыт (раньше главы)', c, 'earlyText', { hint: 'Например: «Сломанный синтезатор пищи, явно требует ремонта». Пусто — у трёх основных «ничего особенного».' }) : null,
              // П57 (К5): отсек, ловушка, красный лист
              (g.rooms || []).length ? h('div', { class: 'grid2' },
                fld('Отсек', c, 'room', { options: [['', '— нет']].concat(g.rooms.map(function (r) { return [r.id, r.name]; })), after: function () { drawList(); render(); } }),
                c.room ? fld('Действует, когда отсек', c, 'roomSt', { options: [['', 'открыт (и лучше)'], ['better', 'улучшен'], ['truth', 'правда'], ['locked', 'ещё заблокирован (например, ремонт двери)'], ['unknown', 'ещё неизвестен']], hint: 'Из подходящих отвечает код с самым высоким статусом.' }) : h('div')) : null,
              c.app && c.app !== 'look' ? check('Ловушка: сработает у того, кто не «осмотрел» этот QR раньше в этой главе', c, 'trap', function () { render(); }) : null,
              c.trap ? h('div', { class: 'item-ed' }, fld('Ловушка — текст', c, 'trapText'), check('Срабатывает от любого прибора, и «осмотреть», — при первом сканировании (иначе — только «использовать» без осмотра)', c, 'trapAny'),
                h('div', { class: 'f' }, h('label', { text: 'Для кого (ничего — для всех)' }), whoEditor(c.trapWho = c.trapWho || [], '')), h('div', { class: 'f' }, h('label', { text: 'Ловушка — действия' }), actionsEditor(c.trapActions = c.trapActions || [], true))) : null,
              fld('Красный лист: «данные повреждены» до главы (0 — не лист)', c, 'sheet', { type: 'number', after: function () { c.sheet = Math.max(0, parseInt(c.sheet, 10) || 0); }, hint: 'До этой главы к ответу добавится пометка. Терминал узнаёт о каждом скане. Правда — в «Особом ответе» с этой главы.' }),
              // П49 (Т81-8 в; 06, 924): ответ прибора на бейдж персонажа («Дебаты» — прибор-сканер): код = код бейджа
              c.app ? (function () {
                var bs = h('select', {}, [h('option', { value: '', text: '— код бейджа персонажа —' })].concat(g.accounts.map(function (a) { return h('option', { value: a.id, text: (a.name || '?') + ' · ' + (a.badge || SG.badgeOf(a.id)) }); })));
                bs.addEventListener('input', function () { var a = SG.byId(g.accounts, bs.value); if (!a) return; c.code = a.badge || SG.badgeOf(a.id); changed(); drawList(); render(); });
                return h('div', { class: 'f' }, h('label', { text: 'Ответ прибора на бейдж (вставить код бейджа)' }), bs);
              })() : null,
              fld('Комментарий (за что отвечает код)', c, 'comment', { placeholder: 'для себя: зачем этот код, где он лежит', hint: 'Видно только в редакторе и таблице кодов.' })),
            c.app ? null : voiceCard(c, drawList),
            h('div', { class: 'card' }, h('h3', { text: 'Кому открывается и что показывает' }), whoEditor(c.who, 'Остальные получат «нет доступа» (ниже).'),
              h('div', { class: 'f', style: 'margin-top:10px' }, h('label', { text: 'Открывает блоки' }), blocksPicker(c.opens)),
              fld('Ответ (текст в окне после ввода)', c, 'answer', { area: true, rows: 4, placeholder: 'Необязательно. Для приборов — показание: «38,4 °C»' }),
              h('div', { class: 'f' }, h('label', { text: 'Следующие разы — другие ответы (2-й, 3-й…; последний повторяется)' }),
                textList(c.answers, function (i) { return (i + 2) + '-й раз'; })),
              c.answers.length ? h('div', { class: 'grid2' },
                fld('Порядок ответов', c, 'order', { options: [['seq', 'по счёту (1-й, 2-й, 3-й…)'], ['random', 'случайно (детектор лжи)']] }),
                fld('Как считать раз', c, 'count', { options: [['acc', 'у каждого персонажа свой счёт'], ['all', 'общий счёт на всех (нужна сеть)']], after: render })) : null),
            whenCard(c),
            h('div', { class: 'card' }, h('h3', { text: 'Ограничения выдачи' + (needNet ? ' — нужна сеть' : '') }),
              h('div', { class: 'grid2' },
                fld('Сколько раз можно (всего, на всех)', c, 'limit', { type: 'number', after: function () { c.limit = Math.max(0, parseInt(c.limit, 10) || 0); render(); }, hint: '0 — без ограничения. Пример: ампула — 1, ящик — 8.' }),
                h('div', { class: 'f' }, h('label', { text: ' ' }), check('Одному персонажу — только один раз («вы уже получили»)', c, 'perAcc', render),
                  check('Показывать, сколько осталось', c, 'showLeft'))),
              c.limit > 0 || c.perAcc ? h('div', { class: 'grid2' },
                fld('Когда всё разобрали', c, 'emptyText', { placeholder: 'например: Ампула пуста', hint: 'Пусто — «' + g.texts.empty + '».' }),
                fld('Когда этот персонаж уже брал', c, 'mineText', { placeholder: 'например: Вы уже получили свою дозу', hint: 'Пусто — «' + g.texts.mine + '».' })) : null,
              h('div', { class: 'grid2' },
                fld('Подписей нужно', c, 'sign', { options: [[0, 'одна (обычный код)'], [2, 'две разных персонажа'], [3, 'три'], [4, 'четыре']], after: function () { c.sign = +c.sign; render(); } }),
                c.sign > 1 ? fld('За сколько секунд', c, 'signWindow', { type: 'number', after: function () { c.signWindow = Math.max(5, parseInt(c.signWindow, 10) || 60); } }) : h('div')),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: needNet ?
                'Такой код спрашивает центр сети: двум игрокам одна ампула не достанется, даже если отсканировать одновременно. Без связи телефон ответит «' + g.texts.offline + '».' :
                'Код без ограничений работает и без сети.' })),
            h('div', { class: 'card' }, h('h3', { text: 'Особые ответы персонажам' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text: 'Например, стимулятор: Медику — один текст, Инженеру — другой. Подходит самый точный вариант: персонаж важнее «всем», поздняя глава — ранней.' }),
              variantsEditor(c)),
            buttonsCard(c),
            h('div', { class: 'card' }, h('h3', { text: 'Для остальных персонажей' }),
              c.who.length ? [
                check('Остальным — как неверный код (ничего не происходит)', c, 'deniedAsWrong', render),
                c.deniedAsWrong ? null : fld('Текст «нет доступа»', c, 'denied', { area: true, rows: 3, placeholder: 'Необязательно. Например: «Устройство повреждено. Нужен специалист.»' }),
                c.deniedAsWrong ? null : h('div', { class: 'f' }, h('label', { text: 'Открывает им блоки (необязательно)' }), blocksPicker(c.deniedOpens))
              ] : h('div', { class: 'hint', text: 'Код открыт всем персонажам. Отметьте выше, кому он открывается, — тогда здесь можно задать ответ для остальных.' })),
            h('div', { class: 'card' }, h('h3', { text: 'Действия' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text: 'Выполняются, когда код сработал: уведомление, авария, сбой, функция, прибор, глава всем, отсчёт, голосование, переменная терминала. Действия «всем» и «выбранным» идут через сеть.' }),
              actionsEditor(c.actions, true))];
        }
      })];
  }

  /* Т4-5 А (П14): «когда» — условия по общим переменным. Все верны — код срабатывает; иначе «нет доступа». */
  function whenCard(c, simple) {   // simple — П30: условие исхода развилки (без ответа «нет доступа»)
    var g = P.game, box = h('div', { class: simple ? 'f when-card' : 'card when-card' });
    function draw() {
      box.innerHTML = '';
      box.appendChild(h(simple ? 'label' : 'h3', { text: simple ? 'Доступен, когда (общие переменные; пусто — всегда)' : 'Когда срабатывает (общие переменные)' }));
      if (!g.shared.length) {
        box.appendChild(h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Общих переменных нет («Общее» → «Общие переменные»). С ними код может срабатывать только при условии: например, «энергия не меньше 8».' }));
        return;
      }
      c.when.forEach(function (w, i) {
        box.appendChild(h('div', { class: 'grid3 when-row' },
          fld('Переменная', w, 'var', { options: g.shared.map(function (v) { return [v.name, (v.label || v.name) + ' ($' + v.name + ')']; }) }),
          fld('Условие', w, 'op', { options: SG.WHEN_OPS }),
          h('div', { class: 'f' }, fld('Значение', w, 'value', { placeholder: 'число, текст или да/нет' }),
            h('button', { class: 'small danger', text: 'Убрать условие', on: { click: function () { c.when.splice(i, 1); changed(); draw(); } } }))));
      });
      box.appendChild(h('button', { class: 'small', text: '+ Условие', on: { click: function () {
        c.when.push({ var: g.shared[0].name, op: '>=', value: '' }); changed(); draw();
      } } }));
      if (simple) return;
      if (c.when.length) {
        // П15 (Т6-7 Б): что видит игрок, если условие не выполнено
        box.appendChild(fld('Если условие не выполнено', c, 'whenMode', { options: [['', '«' + g.texts.denied + '» и ответ'], ['inactive', '«' + g.texts.inactive + '» и ответ'], ['wrong', 'как неверный код (молча)']], after: draw, hint: c.whenMode === 'wrong' ? 'Можно завести несколько кодов с одним значением и разными условиями: ответит тот, чьё условие выполнено.' : '' }));
        if (c.whenMode !== 'wrong') box.appendChild(fld('Ответ, если условие не выполнено', c, 'whenText', { area: true, rows: 2,
          placeholder: 'Необязательно. Пусто — список невыполненных условий («Энергия: нужно не меньше 8, сейчас 5»). Можно {{' + c.when[0].var + '}}.', hint: 'Все условия должны быть верны. Значения — из центра сети (без связи — последние известные).' }));
      }
      else box.appendChild(h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Без условий код срабатывает всегда (по главе и «кому»).' }));
    }
    draw();
    return box;
  }

  /* Фраза голосом у кода (П-58). */
  function voiceCard(c, drawList) {
    return h('div', { class: 'card' }, h('h3', { text: '🎙 Голосом' }),
      (function () { var hs = SG.voiceWordHints(P.game, c.voice); return hs.length ? h('div', { class: 'hint', style: 'color:#fc6;font-size:12px', text: '⚠ ' + hs.map(function (x) { return '«' + x.word + '»: ' + x.why; }).join('; ') }) : null; })(),
      fld('Фраза голосом', c, 'voice', { after: drawList, placeholder: 'например: слава лидеру',
        hint: 'Слова, как их произносят (регистр, знаки, ё не важны). Срабатывает у персонажей с функцией «Голос» («Аккаунты»), которым код открывается. Поле «Код» пустое — только голосом; если код задан (например, «СЛАВА ЛИДЕРУ»), его можно и напечатать.' }),
      h('div', { class: 'grid2' },
        fld('Сколько телефонов срабатывает', c, 'voiceMax', { type: 'number', after: function () { c.voiceMax = Math.max(0, parseInt(c.voiceMax, 10) || 0); },
          hint: '0 — у всех, кто расслышал. 1 — у одного: телефон сначала спрашивает центр, кто первый — у того и сработало; без связи — у каждого.' }),
        fld('Пауза после срабатывания, секунд', c, 'voiceEvery', { type: 'number', after: function () { c.voiceEvery = Math.max(0, parseInt(c.voiceEvery, 10) || 0); },
          hint: '0 — без паузы. Например, 60 — фраза срабатывает не чаще раза в минуту (у всех, через центр).' })),
      check('Только при включённом экране в приложении (иначе — и в фоне, с погашенным экраном)', c, 'voiceScreen', drawList),
      check('Для терминала: слышит любой телефон с голосом и молча передаёт терминалу', c, 'term', drawList),
      h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Для терминала: фраза есть у всех персонажей с функцией «Голос», на телефоне ничего не происходит — центр передаёт терминалу «услышано» (в Twine: условие «Пришло с телефона → код или фраза»). По умолчанию передаёт один телефон (кто первый). Действия ниже выполняются только у тех, кому код открывается.' }),
      h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Все фразы и общие настройки — вкладка «Голос».' }));
  }

  /* П31: тот же QR в других местах (камера и приборы) — подсказка у поля кода */
  function sameQr(c) {
    var g = P.game, n = SG.norm(c.code);
    if (!n) return '';
    var o = g.codes.filter(function (k) { return k !== c && SG.norm(k.code) === n && (k.app || '') !== (c.app || ''); })
      .map(function (k) { var a = SG.byId(g.apps, k.app); return a ? 'прибор «' + a.name + '»' : 'камера и ручной ввод'; });
    return o.length ? ' Этот же код есть ещё: ' + o.join(', ') + ' (там — свой ответ).' : '';
  }

  /* П31 (06, 170): кнопки — несколько вариантов действий на выбор; у кнопки шаги по порядку */
  function buttonsCard(c) {
    var g = P.game, wrap = h('div', { class: 'card btns-card' });
    if (!Array.isArray(c.buttons)) c.buttons = [];
    function stepEd(b, st, i) {
      var games = [['', '— без мини-игры —']].concat((g.games || []).map(function (x) { return [x.id, x.name || x.id]; }));
      return h('div', { class: 'item-ed btn-step' },
        h('div', { class: 'ih' }, h('b', { text: 'Шаг ' + (i + 1) + (i ? ' — после прохождения шага ' + i : ' — сначала') }), h('span', { class: 'sp' }),
          b.steps.length > 1 ? h('button', { class: 'small danger', text: 'Удалить шаг', on: { click: function () { b.steps.splice(i, 1); changed(); draw(); } } }) : null),
        h('div', { class: 'f' }, h('label', { text: 'Кому (пусто — всем, кому открыт код)' }), whoEditor(st.who, '')),
        h('div', { class: 'grid2' },
          fld('С главы', st, 'chapter', { options: chapterOptions(), number: true }),
          i ? fld('Через сколько минут после прохождения шага ' + i, st, 'afterMin', { type: 'number', after: function () { st.afterMin = Math.max(0, Math.min(1440, parseInt(st.afterMin, 10) || 0)); },
            hint: '0 — сразу. Считает центр сети; уведомление (ниже) придёт и при свёрнутом приложении.' }) : h('div')),
        whenCard(st, true),
        h('div', { class: 'grid2' },
          fld('Мини-игра', st, 'game', { options: games, after: draw }),
          st.game ? fld('Уровень', st, 'level', { options: [[1, '1'], [2, '2 — быстрее, длиннее'], [3, '3 — ещё сложнее']], number: true }) : h('div')),
        st.game ? null : fld('Ответ', st, 'text', { area: true, rows: 3, placeholder: 'Текст в окне после нажатия' }),
        st.game ? null : h('div', { class: 'f' }, h('label', { text: 'Открывает блоки' }), blocksPicker(st.opens)),
        fld(st.game ? 'Если игру снова нельзя (пройдена; повтор — в настройке игры)' : 'Если нажали снова (пусто — тот же ответ)', st, 'doneText',
          { placeholder: st.game ? 'например: Калибровка уже выполнена' : 'например: Схема уже получена', hint: st.game ? 'Пусто — «Эта игра уже пройдена.» / «Снова — через …».' : '' }),
        fld('Уведомление, когда кнопка загорится «новым»', st, 'notify', { placeholder: 'Необязательно. Например: Данные собраны, готово к выгрузке', hint: 'Только этому персонажу, один раз на шаг.' }),
        h('div', { class: 'f' }, h('label', { text: 'Действия при нажатии (один раз)' }), actionsEditor(st.actions, true)));
    }
    function draw() {
      wrap.innerHTML = '';
      wrap.appendChild(h('h3', { text: 'Кнопки на выбор' }));
      wrap.appendChild(h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text:
        'Если у кода несколько вариантов действий — после скана окно с кнопками, игрок выбирает нужную. Кнопка видна, только когда подходит её шаг (кому, глава, «когда»). ' +
        'Не пройденный шаг горит точкой «новое» (цвет персонажа); гаснет после успеха мини-игры или после нажатия; загорается снова, когда открылся следующий шаг, новый исход развилки или непросмотренный блок. ' +
        'Одна кнопка без точки и без своего ответа кода — сразу, без окна. Ответ и действия самого кода (выше и ниже) — как раньше.' }));
      c.buttons.forEach(function (b, bi) {
        wrap.appendChild(h('div', { class: 'item-ed btn-ed' },
          h('div', { class: 'ih' }, h('b', { text: 'Кнопка ' + (bi + 1) }), h('span', { class: 'sp' }),
            h('button', { class: 'small danger', text: 'Удалить кнопку', on: { click: function () { c.buttons.splice(bi, 1); changed(); draw(); } } })),
          fld('Подпись', b, 'label', { placeholder: 'например: КАЛИБРОВАТЬ' }),
          b.steps.map(function (st, i) { return stepEd(b, st, i); }),
          h('button', { class: 'small', text: '+ Следующий шаг', on: { click: function () { b.steps.push(SG.normBtnStep({ id: SG.uid('bs') })); changed(); draw(); } } })));
      });
      wrap.appendChild(h('button', { text: '+ Кнопка', on: { click: function () { c.buttons.push(SG.normBtn({ id: SG.uid('bt') })); changed(); draw(); } } }));
    }
    draw();
    return wrap;
  }

  function variantsEditor(c) {
    var wrap = h('div', {});
    function draw() {
      wrap.innerHTML = '';
      c.variants.forEach(function (v, i) {
        wrap.appendChild(h('div', { class: 'item-ed' },
          h('div', { class: 'ih' }, h('b', { text: 'Вариант ' + (i + 1) }), h('span', { class: 'sp' }),
            h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { c.variants.splice(i, 1); changed(); draw(); } } })),
          h('div', { class: 'f' }, h('label', { text: 'Кому' }), whoEditor(v.who, '')),
          fld('С главы', v, 'chapter', { options: chapterOptions(), number: true }),
          fld('Ответ', v, 'answer', { area: true, rows: 3 }),
          h('div', { class: 'f' }, h('label', { text: 'Следующие разы' }), textList(v.answers, function (k) { return (k + 2) + '-й раз'; })),
          v.answers.length ? fld('Порядок', v, 'order', { options: [['seq', 'по счёту'], ['random', 'случайно']] }) : null,
          h('div', { class: 'f' }, h('label', { text: 'Открывает блоки' }), blocksPicker(v.opens))));
      });
      wrap.appendChild(h('button', { text: '+ Особый ответ', on: { click: function () {
        c.variants.push({ id: SG.uid('w'), who: [], chapter: 1, answer: '', answers: [], order: 'seq', opens: [] }); changed(); draw();
      } } }));
    }
    draw();
    return wrap;
  }

  /* П55 (К4-б, К4-в; 06, 177, 184; Т82-2 а): окно предмета и передача */
  function itemCard(a) {
    var g = P.game, box = h('div', { class: 'card item-win-card' });
    SG.normItem(a);
    function draw() {
      box.innerHTML = '';
      var pv = (g.shared || []).filter(function (v) { return v.personal; }).map(function (v) { return [v.name, v.label || v.name]; });
      [h('h3', { text: 'Предмет в ИНВ' }),
        fld('Описание (кнопка «?»): зачем он', a, 'desc', { area: true, rows: 2 }),
        fld('Голосовая команда (без имени)', a, 'voice', { placeholder: 'например: гаечный ключ', hint: 'Говорят с именем персонажа впереди: «Инженер гаечный ключ». Предмет откроется сразу с камерой. Нужна функция «Голос».' }),
        check('Ключевой: передать нельзя', a, 'key', draw),
        a.key ? null : check('Можно передать другому (скан его бейджа → «Отдать?»)', a, 'give', draw),
        a.give && !a.key ? h('div', { class: 'grid2' }, fld('Взамен просит', a.price, 'var', { options: [['', 'ничего — просто отдаёт']].concat(pv), after: draw, hint: 'Личная переменная получателя (например, дозы). Есть — обмен, нет — может взять даром.' }),
          a.price.var ? fld('Сколько', a.price, 'n', { type: 'number', after: function () { a.price.n = Math.max(1, Math.round(+a.price.n) || 1); } }) : h('div')) : null
      ].forEach(function (x) { if (x) box.appendChild(x); });
    }
    draw();
    return box;
  }
  /* ---------- П60 (К8; 06, 354, 405, 406, 888): фильтр ---------- */
  function pCensor() {
    var g = P.game, c = g.censor = SG.normCensor(g.censor), out = h('div', { class: 'hint cen-out' }), o = { v: '' };
    function test() { var f = o.v ? SG.censorFind(c, o.v) : null; out.textContent = !o.v ? '' : f ? 'Сработает: «' + f.hit + '». Ответ: «' + f.a.join('» / «') + '».' : 'Не сработает.'; }
    function area(label, k, rows, hint) { return fld(label, c, k, { area: true, rows: rows, hint: hint, after: test }); }
    return [h('h1', { text: 'Фильтр' }),
      h('p', { class: 'lead', text: 'Телефон, который распознал фразу, закрывает экран красным, пока его владелец не произнесёт ответ. Выключить — действием «Фильтр цензуры» (конфликт), у одного — после «незаметного» задания.' }),
      h('div', { class: 'card' }, check('Включён', c, 'on'), h('div', { class: 'grid2' }, fld('С главы', c, 'fromCh', { type: 'number', after: function () { c.fromCh = Math.max(1, parseInt(c.fromCh, 10) || 1); } }),
        fld('Сколько % слов засчитывает «произнесите»', g.voice, 'strict', { type: 'number', after: function () { g.voice.strict = Math.max(30, Math.min(100, parseInt(g.voice.strict, 10) || 70)); } })),
        check('Распознавать свободно: точнее, но быстрее садится батарея', c, 'free')),
      h('div', { class: 'card' }, h('h3', { text: 'Проверить фразу' }), fld('Фраза', o, 'v', { after: test }), out),
      h('div', { class: 'card' }, area('Фразы и ответы', 'pairs', 12, 'Каждая с новой строки: «фраза | ответ». Ответов несколько — через «·».'), area('Ключевые слова со всеми формами и ответы', 'keys', 8, '«слово, форма, форма | ответ · ответ». Срабатывают рядом с негативным словом (между ними — не больше одного).')),
      h('div', { class: 'card' }, area('Негативные слова (все формы)', 'neg', 6, 'Через запятую. «Не» перед словом его снимает.'), area('Негативные вместе с «не»', 'notNeg', 3, 'Например: «не прав, не люблю».')),
      h('div', { class: 'card' }, area('Слова, которые срабатывают сами', 'curse', 5, 'Через запятую; «начало*» — любое слово с этим началом, «*часть*» — где есть эта часть (только при свободном распознавании).'), area('Исключения', 'except', 2), area('Ответы на них', 'curseText', 2, 'Через «·».')),
      lineEd(g),
      h('div', { class: 'card' }, h('h3', { text: '«Дебаты»: слово-сигнал' }), h('div', { class: 'grid2' }, fld('Начало слова', c, 'alertWord'), fld('Надпись на красном', c, 'alertText')))];
  }
  /* ---------- П65 (К12-б): кражи, багаж, экспедиции ---------- */
  function theftEd(g) {
    var t = g.theft = SG.normTheft(g.theft);
    function nm(label, k, hint) { var o = { v: t[k].join(', ') }; return fld(label, o, 'v', { hint: hint, after: function () { t[k] = o.v; SG.normTheft(t); changed(); } }); }
    var owners = g.accounts.filter(function (a) { return (g.rooms || []).some(function (r) { return r.owner === a.id; }) || (g.cabinet && g.cabinet.medic === a.id); });
    return h('div', { class: 'card theft-card' }, h('h3', { text: 'Кража из чужой каюты и шкафчика' }), check('Есть', t, 'on', render),
      t.on ? h('div', {}, h('div', { class: 'hint', text: 'Минуты — по главам через запятую: «1, 3» — в главе 1 одна, дальше три.' }),
        h('div', { class: 'grid3' }, fld('Кто снимает блок (капитан)', t, 'boss', { options: [['', '— нет —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })) }), nm('Владелец застанет, если вошёл раньше, минут', 'detectMin'), nm('Ложное подозрение — блок', 'falseMin')),
        h('div', { class: 'grid3' }, nm('Виновному — блок', 'blockMin'), nm('Украл и употребил — блок', 'usedMin'), nm('Владельцу багажа — «шум» через', 'noiseMin')),
        h('div', { class: 'grid2' }, fld('«Продлить наказание», минут', t, 'moreMin', { type: 'number' }), fld('Порицание и долг — с главы', t, 'shameCh', { type: 'number' })),
        fld('Отмена тревоги — надписи (каждая с новой строки)', t, 'noTexts', { area: true, rows: 4 }),
        owners.map(function (a) { if (!Array.isArray(t.except[a.id])) t.except[a.id] = []; return h('div', { class: 'f' }, h('label', { text: a.name + ': кого не предлагать случайным' }), whoEditor(t.except[a.id], '', null, 'Никто не отмечен — исключений нет.')); })) : null);
  }
  /* П68 (К12-г): планшеты — кто и как чинит */
  function tabletsEd(g) {
    var t = g.tablets = SG.normTablets(g.tablets), accs = [['', '— не выбран —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })), talk = t.fixers.some(function (f) { return f.way === 'talk'; });
    function num(label, k, hint) { return fld(label, t, k, { type: 'number', hint: hint, after: function () { SG.normTablets(t); } }); }
    return h('div', { class: 'card tablets-card' }, h('h3', { text: 'Планшеты' }), h('div', { class: 'hint', text: 'Какой файл лежит в планшете — «Блоки данных» → блок → «Планшет». Свой планшет починить нельзя: код сканируют с чужого экрана.' }),
      t.fixers.map(function (f, i) { return h('div', { class: 'grid3' }, fld('Кто чинит', f, 'acc', { options: accs }), fld('Как', f, 'way', { options: SG.TABLET_WAYS, after: render }), h('div', {}, fld('Сколько планшетов (0 — сколько угодно)', f, 'n', { type: 'number', after: function () { f.n = Math.max(0, Math.round(+f.n) || 0); } }), h('button', { class: 'small danger', text: 'Убрать', on: { click: function () { t.fixers.splice(i, 1); changed(); render(); } } }))); }),
      h('button', { class: 'small', text: '+ Кто чинит', on: { click: function () { t.fixers.push({ acc: '', way: 'act', n: 0 }); changed(); render(); } } }),
      h('div', { class: 'grid2' }, num('Перегрев инструмента, минут', 'coolMin'), num('Сам чинится через, минут', 'autoMin', 'После того как прочитан последний файл перед ним; а если чинить некому — после находки.')),
      talk ? h('div', {}, h('div', { class: 'grid2' }, num('«Допрос»: сколько разных фраз', 'talkN'), num('за сколько секунд', 'talkSec')), h('div', { class: 'grid2' }, num('Между фразами не меньше, секунд', 'talkGap'), num('Не вышло — снова через, секунд', 'againSec')),
        fld('Фразы (каждая с новой строки)', t, 'phrases', { area: true, rows: 6, hint: 'Их видит тот, кто чинит; засчитывает телефон владельца — он должен услышать.' }),
        h('div', { class: 'f' }, h('label', { text: '«Реакция» устройства владельца — случайная, без повторов (нет записей — короткий сигнал)' }),
          t.sounds.map(function (x, j) { return mediaSelect({ type: 'audio', get file() { return t.sounds[j]; }, set file(v) { if (v) t.sounds[j] = v; else t.sounds.splice(j, 1); } }, render); }),
          mediaSelect({ type: 'audio', get file() { return ''; }, set file(v) { if (v) t.sounds.push(v); } }, render))) : null);
  }
  /* П70 (177): предмет на бейдж другого */
  function flowersEd(g) {
    var f = g.flowers = SG.normFlowers(g.flowers);
    return h('div', { class: 'card flowers-card' }, h('h3', { text: 'Предмет на бейдж другого' }), h('div', { class: 'hint', text: 'Персонаж сканирует этим предметом чужой бейдж — у обоих экраны меняют цвет, играет музыка и видно видео с фронтальной камеры другого (без звука). Любой из двоих может свернуть или прервать.' }),
      h('div', { class: 'grid3' }, fld('Предмет', f, 'app', { options: [['', '— нет —']].concat((g.apps || []).map(function (a) { return [a.id, a.name]; })) }), fld('Сколько минут', f, 'min', { type: 'number' }), fld('Цвет экранов', f, 'color', { type: 'color' })),
      h('div', { class: 'f' }, h('label', { text: 'Музыка' }), mediaSelect({ type: 'audio', get file() { return f.music; }, set file(v) { f.music = v || ''; } }, render)));
  }
  /* П74 (526): камера телефона — каналом на экране терминала */
  function tcamEd(g) {
    var t = g.tcam = SG.normTcam(g.tcam);
    return h('div', { class: 'card tcam-card' }, h('h3', { text: 'Камеры телефонов на терминале' }), h('div', { class: 'hint', text: 'Пока на терминале открыт канал с камерой телефона, телефон шлёт туда снимок с фронтальной камеры раз в секунду, без звука. Сканеру, перехвату и снимкам камера отдаётся сразу. Не снимают: свёрнутое приложение, телефон мастера, персонаж в авторежиме, в Рекреации и на экране финала.' }),
      check('Телефоны отдают камеру терминалу', t, 'on'), check('Показывать на телефоне значок, пока камера на терминале', t, 'mark'),
      h('div', { class: 'f' }, h('label', { text: 'Чьи камеры' }), whoEditor(t.who, 'Остальных терминал не покажет.', null, 'Ничего не отмечено — у всех.')));
  }
  /* П72 (204): финал — личное «после» */
  function finalEd(g) {
    var f = g.final = SG.normFinal(g.final);
    return h('div', { class: 'card final-card' }, h('h3', { text: 'Финал: личное «после»' }), h('div', { class: 'hint', text: 'Коротко: одна-две фразы на чёрном экране. Показывает действие «Финал» (например, по событию терминала) или пульт. Для итога пусто — берётся «любой итог»; пусто всё — экран у персонажа просто закроется.' }),
      check('Кнопка «ЗАКРЫТЬ» под текстом', f, 'close'),
      g.accounts.filter(function (a) { return !a.tester; }).map(function (a) {
        var x = f.after[a.id] || { any: '', e1: '', e2: '', e3: '' };
        function put() { f.after[a.id] = x; }
        return h('details', { class: 'fin-acc' }, h('summary', { text: a.name || '?' }), [['any', 'Любой итог'], ['e1', 'Итог 1'], ['e2', 'Итог 2'], ['e3', 'Итог 3']].map(function (k) { return fld(k[1], x, k[0], { area: true, rows: 2, after: put }); }));
      }));
  }
  /* П69: каскад поломок */
  function cascadeEd(g) {
    var c = g.cascade = SG.normCascade(g.cascade), rings = (g.games || []).filter(function (x) { return x.kind === 'circle'; });
    function num(label, k, hint) { return fld(label, c, k, { type: 'number', hint: hint, after: function () { SG.normCascade(c); } }); }
    return h('div', { class: 'card cascade-card' }, h('h3', { text: 'Каскад поломок' }), h('div', { class: 'hint', text: 'Ведёт каскад терминал (блок «Каскад поломок»). Пока он идёт, скан QR системы открывает мини-игру «круг»: починил — терминалу уходит событие ремонта, промах на нулевом этапе — внеочередная поломка. Вне каскада тот же QR значит то, что задано в «Кодах».' }),
      h('div', { class: 'f' }, h('label', { text: 'Кто чинит (с его телефона — крики; никто не отмечен — любой)' }), whoEditor(c.who, '', null, 'Никто не отмечен — любой.')),
      c.rows.map(function (r, i) {
        return h('div', { class: 'grid3 casc-ed' }, fld('Система ' + (i + 1), r, 'name'), fld('QR', r, 'code'), h('div', {}, fld('Событие ремонта', r, 'event', { placeholder: 'пусто — название системы' }),
          h('button', { class: 'small danger', text: 'Убрать', on: { click: function () { c.rows.splice(i, 1); changed(); render(); } } })));
      }), h('button', { class: 'small', text: '+ Система', on: { click: function () { c.rows.push({ name: '', code: randomCode(6), event: '' }); SG.normCascade(c); changed(); render(); } } }),
      h('div', { class: 'hint', text: 'Название, QR и событие — те же, что в строках блока на терминале.' }),
      h('div', { class: 'grid2' }, fld('Событие «внеочередная поломка»', c, 'miss', { hint: 'То же, что в блоке на терминале.' }), fld('Мини-игра «круг»', c, 'game', { options: [['', 'обычная: 3 этапа, зона 90°, оборот 2 с']].concat(rings.map(function (x) { return [x.id, x.name]; })), hint: 'Свои числа — «Мини-игры» → вид «круг». В каскаде нет предела ошибок, времени и облегчений.' })),
      h('div', { class: 'f' }, h('label', { text: 'Крики при ремонте — случайно, без повторов (нет записей — встроенный сигнал)' }),
        c.screams.map(function (x, j) { return mediaSelect({ type: 'audio', get file() { return c.screams[j]; }, set file(v) { if (v) c.screams[j] = v; else c.screams.splice(j, 1); } }, render); }),
        mediaSelect({ type: 'audio', get file() { return ''; }, set file(v) { if (v) c.screams.push(v); } }, render)),
      h('div', { class: 'grid2' }, num('Самый тихий крик, %', 'minVol'), num('До скольких целых систем — самый тихий', 'from', 'Дальше — громче с каждым ремонтом.')),
      h('div', { class: 'f' }, h('label', { text: 'Последний крик — починены все (полная громкость)' }), mediaSelect({ type: 'audio', get file() { return c.last; }, set file(v) { c.last = v || ''; } }, render)),
      h('div', { class: 'grid2' }, num('Тишина перед последним, секунд', 'delay'), num('Оборвать последний через, секунд (0 — запись целиком)', 'cut')));
  }
  /* П67 (К13): речь с телефонов */
  function speechEd(g) {
    return h('div', { class: 'card speech-card' }, h('h3', { text: 'Речь с телефонов' }), h('div', { class: 'hint', text: 'Записи звучат по очереди, каждая — с другого телефона, громко. Запускает действие «Речь с телефонов».' }), g.speeches.map(function (x, i) {
      SG.normSpeech(x);
      return h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Название', x, 'name'), fld('Самый длинный кусок, секунд', x, 'sec', { type: 'number' }), fld('Разнос между кусками до, секунд', x, 'spread', { type: 'number' })),
        x.files.map(function (f, j) { return mediaSelect({ type: 'audio', get file() { return x.files[j]; }, set file(v) { if (v) x.files[j] = v; else x.files.splice(j, 1); } }, render); }),
        mediaSelect({ type: 'audio', get file() { return ''; }, set file(v) { if (v) x.files.push(v); } }, render),
        h('button', { class: 'small danger', text: 'Удалить речь', on: { click: function () { g.speeches.splice(i, 1); changed(); render(); } } }));
    }), h('button', { text: '+ Речь', on: { click: function () { g.speeches.push(SG.normSpeech({})); changed(); render(); } } }));
  }
  /* П66 (К12-в): Рекреация и тесты */
  function restEd(g) {
    var r = g.rest = SG.normRest(g.rest);
    return h('div', { class: 'card rest-card' }, h('h3', { text: 'Рекреация' }), check('Есть', r, 'on', render),
      r.on ? h('div', {}, h('div', { class: 'hint', text: 'Скан помещения, потом QR музыки — отдых: уведомления ждут, тяга, сбои и фильтр молчат. Любой другой QR — конец.' }),
        h('div', { class: 'grid2' }, fld('Название', r, 'name'), fld('QR помещения', r, 'code', { button: randBtn(r, 'code', 6) })),
        h('div', { class: 'grid3' }, fld('Минут', r, 'min', { type: 'number' }), fld('Не больше за главу', r, 'perCh', { type: 'number' }), fld('Не раньше, чем через минут', r, 'gapMin', { type: 'number' })),
        h('div', { class: 'grid2' }, fld('Помещение отсканировано', r, 'text', { placeholder: g.texts.restPick }), fld('Началась', r, 'startText', { placeholder: g.texts.restStart })),
        h('div', { class: 'grid2' }, fld('Рано', r, 'earlyText', { placeholder: g.texts.restEarly }), fld('Больше нельзя', r, 'enoughText', { placeholder: g.texts.restEnough })),
        r.music.map(function (m, i) { return h('div', { class: 'grid3' }, fld('QR', m, 'code', { button: randBtn(m, 'code', 6) }), fld('Название', m, 'title'), h('div', { class: 'f' }, mediaSelect({ type: 'audio', get file() { return m.file; }, set file(v) { m.file = v || ''; } }, render), h('button', { class: 'small danger', text: 'Убрать', on: { click: function () { r.music.splice(i, 1); changed(); render(); } } }))); }),
        h('button', { class: 'small', text: '+ Музыка', on: { click: function () { r.music.push({ code: randomCode(6) }); SG.normRest(r); changed(); render(); } } })) : null);
  }
  function psyEd(g) {
    function med(q, k) { return mediaSelect({ type: 'image', get file() { return q[k]; }, set file(v) { q[k] = v || ''; } }, render); }
    return h('div', { class: 'card psy-card' }, h('h3', { text: 'Психотесты' }), g.psy.map(function (t, i) {
      SG.normPsy(t);
      return h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Название', t, 'title'), fld('Ведёт', t, 'by', { options: [['', '— не выбран —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })) }), fld('С главы', t, 'ch', { type: 'number' })),
        h('div', { class: 'f' }, h('label', { text: 'Кого можно (никто не отмечен — любого)' }), whoEditor(t.who, '')), fld('Другая картинка держится, секунд', t, 'flashSec', { type: 'number' }),
        t.steps.map(function (q, j) { return h('div', { class: 'card' }, fld('Вопрос ' + (j + 1) + ' (ведущий произносит)', q, 'q'),
          h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('label', { text: 'Картинка у обоих' }), med(q, 'pic')), h('div', { class: 'f' }, h('label', { text: 'Вспышка — только у опрашиваемого' }), med(q, 'flash'))),
          q.a.map(function (a, k) { return h('div', { class: 'grid3' }, fld('Ответ ' + (k + 1) + ': у ведущего', a, 'short'), fld('у опрашиваемого', a, 'long', { area: true, rows: 2 }), h('div', {}, fld('Шкалы: «название: очки», через запятую', a, 'par'), check('Через 10 с — «не говори»', a, 'stop'))); }),
          h('button', { class: 'small danger', text: 'Убрать вопрос', on: { click: function () { t.steps.splice(j, 1); changed(); render(); } } })); }),
        h('button', { class: 'small', text: '+ Вопрос', on: { click: function () { t.steps.push({}); SG.normPsy(t); changed(); render(); } } }), fld('Вывод ведущему', t, 'result', { area: true, rows: 3 }), h('div', { class: 'f' }, h('label', { text: 'Закончен — действия (телефон ведущего)' }), actionsEditor(t.doneActions, true)),
        h('button', { class: 'small danger', text: 'Удалить тест', on: { click: function () { g.psy.splice(i, 1); changed(); render(); } } }));
    }), h('button', { text: '+ Тест', on: { click: function () { g.psy.push(SG.normPsy({})); changed(); render(); } } }));
  }
  function bagsEd(g) {
    return h('div', { class: 'card bags-card' }, h('h3', { text: 'Багаж' }), g.bags.map(function (b, i) {
      SG.normBag(b);
      return h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Название', b, 'name'), fld('QR', b, 'code', { button: randBtn(b, 'code', 6) }), fld('Чей', b, 'owner', { options: [['', 'общий']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })) })),
        h('div', { class: 'grid3' }, fld('С главы', b, 'ch', { type: 'number' }), fld('Находок на всех', b, 'n', { type: 'number' }), fld('«Осмотреть»', b, 'text')),
        b.items.map(function (x, j) { return h('div', { class: 'card' }, h('div', { class: 'grid2' }, fld('Что нашёл', x, 'text'), fld('С главы', x, 'ch', { type: 'number' })), h('div', { class: 'f' }, h('label', { text: 'Кому попадётся (никто не отмечен — любому)' }), whoEditor(x.who, '')), actionsEditor(x.actions, true),
          h('button', { class: 'small danger', text: 'Убрать находку', on: { click: function () { b.items.splice(j, 1); changed(); render(); } } })); }),
        h('button', { class: 'small', text: '+ Находка', on: { click: function () { b.items.push({}); SG.normBag(b); changed(); render(); } } }), h('button', { class: 'small danger', text: 'Удалить багаж', on: { click: function () { g.bags.splice(i, 1); changed(); render(); } } }));
    }), h('button', { text: '+ Багаж', on: { click: function () { g.bags.push(SG.normBag({ code: randomCode(6) })); changed(); render(); } } }));
  }
  function tripsEd(g) {
    return h('div', { class: 'card trips-card' }, h('h3', { text: 'Экспедиции' }), g.trips.map(function (t, i) {
      SG.normTrip(t);
      return h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Название', t, 'name'), fld('QR входа', t, 'code', { button: randBtn(t, 'code', 6) }), fld('Строка вверху экрана', t, 'line', { placeholder: t.name })),
        fld('Текст у входа', t, 'text', { area: true, rows: 2 }), h('div', { class: 'f' }, h('label', { text: 'Участники (никто не отмечен — все); начнётся, когда готовы все' }), whoEditor(t.who, '')),
        t.points.map(function (p, j) { return h('div', { class: 'card' }, h('div', { class: 'grid3' }, fld('Точка', p, 'title'), fld('QR (можно тот же, что у другого места)', p, 'code'), fld('Сколько человек вместе (за 10 с)', p, 'need', { type: 'number' })),
          fld('Что видит', p, 'text', { area: true, rows: 2 }), h('div', { class: 'f' }, h('label', { text: 'Для кого (никто не отмечен — для всех)' }), whoEditor(p.who, '')), check('Необязательная', p, 'opt'), actionsEditor(p.actions, true),
          h('button', { class: 'small danger', text: 'Убрать точку', on: { click: function () { t.points.splice(j, 1); changed(); render(); } } })); }),
        h('button', { class: 'small', text: '+ Точка', on: { click: function () { t.points.push({}); SG.normTrip(t); changed(); render(); } } }),
        fld('Чужой QR — текст', t, 'wrongText', { placeholder: g.texts.tripWrong }), h('div', { class: 'f' }, h('label', { text: 'Чужой QR — действия' }), actionsEditor(t.wrongActions, true)),
        h('div', { class: 'f' }, h('label', { text: 'Началась — действия' }), actionsEditor(t.startActions, true)), h('div', { class: 'f' }, h('label', { text: 'Закончилась — действия' }), actionsEditor(t.doneActions, true)),
        h('button', { class: 'small danger', text: 'Удалить экспедицию', on: { click: function () { g.trips.splice(i, 1); changed(); render(); } } }));
    }), h('button', { text: '+ Экспедиция', on: { click: function () { g.trips.push(SG.normTrip({ code: randomCode(6) })); changed(); render(); } } }));
  }
  /* ---------- П64 (К12): сцены ---------- */
  function pScenes() {
    var g = P.game, d = g.duel = SG.normDuel(g.duel);
    function num(label, k, hint) { return fld(label, d, k, { type: 'number', hint: hint, after: function () { SG.normDuel(d); } }); }
    function med(label, k, t) { return h('div', { class: 'f' }, h('label', { text: label }), mediaSelect({ type: t, get file() { return d[k]; }, set file(v) { d[k] = v || ''; } }, render)); }
    var accs = [['', '— нет —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })), bl = [['', '— нет —']].concat(g.blocks.map(function (b) { return [b.id, b.title || '?']; }));
    return [h('h1', { text: 'Сцены' }),
      h('div', { class: 'card duel-card' }, h('h3', { text: 'Потасовка: камень, ножницы, бумага' }), check('Есть', d, 'on', render),
        d.on ? h('div', {}, h('div', { class: 'hint', text: 'Начинают действие «Потасовка» или пульт. Пары случайные, проигравший выбывает; победитель выбирает цели.' }),
          h('div', { class: 'grid3' }, num('Выбор, секунд', 'pickSec'), num('Смена соперника, секунд', 'restSec'), num('Проигрышей до выбывания', 'lives')),
          h('div', { class: 'grid3' }, num('Ничьих подряд — выбывают оба, больше', 'maxDraw'), num('Целей — не меньше', 'minPick'), fld('Видит выбор соперника, но в финале проигрывает', d, 'cheat', { options: accs })),
          check('После выстрела — сцена', d, 'scene', render),
          d.scene ? h('div', {}, h('div', { class: 'grid2' }, num('Музыка, минут', 'fallMin'), num('Заставка и тишина, секунд', 'goneSec')), h('div', { class: 'grid2' }, num('«Не доставлено», минут', 'deadMin'), num('Возвращение: без уведомлений, секунд', 'backSec')),
            h('div', { class: 'grid2' }, fld('Остальным открыт блок: сведения', d, 'fallInfo', { options: bl }), fld('и блок: синтезатор', d, 'fallSynth', { options: bl })),
            med('Заставка (пусто — надпись)', 'goneImg', 'image'), med('Запись жертве — пока играет музыка', 'fallAudio', 'audio'),
            h('details', { class: 'fall-by' }, h('summary', { text: 'Своя запись у каждого (пусто — общая)' }), g.accounts.filter(function (a) { return !a.tester; }).map(function (a) {
              return h('div', { class: 'f' }, h('label', { text: a.name || '?' }), mediaSelect({ type: 'audio', get file() { return d.fallBy[a.id]; }, set file(v) { if (v) d.fallBy[a.id] = v; else delete d.fallBy[a.id]; } }, render));
            })), med('Запись жертве — потом', 'deadAudio', 'audio'),
            h('div', { class: 'grid2' }, num('Сколько доз останется на всех (−1 — не менять)', 'doseLeft'), fld('Цвет вернувшегося через минуту', d, 'backColor', { options: [['', 'прежний']].concat(g.palette.map(function (c) { return [c.id, c.name]; })) }))) : null) : null),
      cascadeEd(g), tabletsEd(g), theftEd(g), bagsEd(g), tripsEd(g), restEd(g), psyEd(g), speechEd(g), flowersEd(g), finalEd(g), tcamEd(g)];
  }
  /* П63 (К11): горячая линия и чужие записи на радио */
  function lineEd(g) {
    var l = g.line = SG.normLine(g.line), a = g.air = SG.normAir(g.air);
    return h('div', {}, h('div', { class: 'card line-card' }, h('h3', { text: 'Горячая линия' }), check('Есть', l, 'on', render),
      l.on ? h('div', {}, h('div', { class: 'grid3' }, fld('Номер (набирают в КОД)', l, 'code'), fld('С главы', l, 'ch', { type: 'number' }), fld('Сколько секунд слушает', l, 'secs', { type: 'number' })),
        fld('Название', l, 'title'), fld('Надпись над полем', l, 'ask', { placeholder: g.texts.lineAsk }),
        check('Поводом считать и всё, на что срабатывает фильтр', l, 'useCensor'), fld('Другие поводы (фразы, каждая с новой строки)', l, 'triggers', { area: true, rows: 4 }),
        h('div', { class: 'grid3' }, fld('Повод был', l, 'okText', { placeholder: g.texts.lineOk }), fld('Повода не было (и при повторном звонке)', l, 'noText', { placeholder: g.texts.lineNo }), fld('Недоступна', l, 'denyText', { placeholder: g.texts.lineDeny })),
        h('div', { class: 'f' }, h('label', { text: 'Кому недоступна всегда (никто не отмечен — доступна всем)' }), whoEditor(l.denyWho, '', null, 'Никто не отмечен — исключений нет.')),
        h('div', { class: 'f' }, h('label', { text: 'Повод был — действия (один раз за игру)' }), actionsEditor(l.okActions, true))) : null),
      h('div', { class: 'card air-card' }, h('h3', { text: 'Чужие записи на радио телефона' }), check('Есть', a, 'on', render),
        a.on ? h('div', {}, h('div', { class: 'hint', text: 'Записи сюжетных файлов с отметкой «может попасть на радио» — у тех, у кого фильтр снят, и только от тех, у кого он тоже снят.' }),
          h('div', { class: 'grid3' }, fld('С главы', a, 'ch', { type: 'number' }), fld('Сколько на шкале', a, 'n', { type: 'number' }), fld('Слушал дольше, с — больше не повторится', a, 'sec', { type: 'number' })),
          h('div', { class: 'f' }, h('label', { text: 'Файлы' }), g.blocks.filter(function (b) { return b.story && b.audio; }).map(function (b) { return check(b.title || '?', b, 'air'); }))) : null));
  }
  /* П60: особое задание, которое ведёт приложение */
  function perfEd(t) {
    var k = t.perf;
    return h('div', { class: 'card perf-card' }, h('h3', { text: 'Ведёт приложение' }), fld('Как выполняется', t, 'perf', { options: SG.TASK_PERF, after: render }),
      k === 'visit' ? fld('Отсек (владелец разрешит — выполнено)', t, 'perfSys', { options: [['', '— не выбран —']].concat((P.game.rooms || []).filter(function (r) { return r.owner; }).map(function (r) { return [r.id, r.name]; })) }) : k ? fld(k === 'debate' ? 'Фразы того, кому назначено (каждая с новой строки)' : k === 'route' ? 'Лозунги по порядку (каждый с новой строки)' : k === 'letter' ? 'Подсказка над полем (пусто — нет)' : 'Текст', t, 'perfText', { area: true, rows: k === 'speech' || k === 'anthem' || k === 'debate' || k === 'route' ? 8 : 2 }) : null,
      k === 'anthem' ? fld('Сколько последних слов засчитать', t, 'perfTail', { type: 'number' }) : null,
      k === 'debate' ? h('div', {}, fld('Фразы напарника', t, 'perfText2', { area: true, rows: 8 }), fld('Ход, минут', t, 'perfMin', { type: 'number' })) : null,
      k === 'route' ? fld('Системы по порядку', t, 'perfSys', { area: true, rows: 6, hint: '«название | QR», каждая с новой строки. Потом — бейджи всех остальных.' }) : null,
      k === 'letter' ? h('div', { class: 'grid2' }, fld('Минут на письмо (0 — без счёта)', t, 'letterMin', { type: 'number', hint: 'Время вышло — только напоминание, текст не пропадёт.' }), fld('Не больше знаков (0 — без предела)', t, 'letterMax', { type: 'number', hint: 'Письма печатает терминал: чем длиннее, тем дольше.' })) : null,
      k && k !== 'slogan' && k !== 'visit' && k !== 'letter' ? fld('Сколько % слов хватит (0 — как у игры)', t, 'perfStrict', { type: 'number' }) : null);
  }
  /* ---------- П59 (К9; 06, 185, 303, 355–360, 422): зависимости ---------- */
  function pDeps() {
    var g = P.game;
    if (!Array.isArray(g.deps)) g.deps = [];
    function gl() { return [['', '— нет —']].concat(g.glitches.map(function (x) { return [x.id, x.name]; })); }
    function numsEd(label, d, k, hint) { var o = { v: d[k].join(', ') }; return fld(label, o, 'v', { hint: hint, after: function () { d[k] = o.v; SG.normDep(d); changed(); } }); }
    function num(label, d, k, hint) { return fld(label, d, k, { type: 'number', hint: hint, after: function () { SG.normDep(d); } }); }
    function snd(d, k) { return mediaSelect({ type: 'audio', get file() { return d[k]; }, set file(v) { d[k] = v || ''; } }, render); }
    return [h('h1', { text: 'Зависимости' }),
      h('p', { class: 'lead', text: 'У каждой — один персонаж. Включилась — уведомления идут всё чаще, пока персонаж не примет подходящее вещество («Вещества») или не выскажется. Фразы — каждая с новой строки; подпись кнопки — после черты: «текст | кнопка».' }),
      h('div', { class: 'card' }, fld('Затухание: общая переменная-отметка', g, 'depFade', { options: [['', '— нет —']].concat((g.shared || []).map(function (v) { return [v.name, v.label || v.name]; })), hint: 'Не пустая и не 0, а подходящего вещества у персонажа нет — уведомления приходят всё реже, потом прекращаются.' })),
      twoCol({ key: 'deps', items: g.deps, label: function (d) { return d.name; }, small: function (d) { var a = SG.byId(g.accounts, d.acc); return a ? a.name : 'не выбран персонаж'; },
        add: function () { var d = SG.normDep({ acc: (g.accounts[0] || {}).id }); g.deps.push(d); return d; },
        form: function (d, drawList) {
          SG.normDep(d);
          return [moveDel(g.deps, d, null), h('div', { class: 'card' },
            h('div', { class: 'grid2' }, fld('Название (полоса и окно)', d, 'name', { after: drawList }), fld('Персонаж', d, 'acc', { options: [['', '— не выбран —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })), after: drawList })),
            h('div', { class: 'f' }, h('label', { text: 'Чем снимается' }), h('div', { class: 'inline' }, (g.res || []).map(function (r) {
              var c = h('input', { type: 'checkbox', checked: d.res.indexOf(r.id) >= 0 });
              c.addEventListener('input', function () { d.res = d.res.filter(function (x) { return x !== r.id; }); if (c.checked) d.res.push(r.id); changed(); });
              return h('label', { class: 'check' }, c, r.name);
            }))),
            check('Любым веществом', d, 'any'), check('Высказаться другому (скан бейджа и фраза с экрана)', d, 'say', render),
            d.say ? h('div', {}, fld('Кому', d, 'sayTo', { options: [['', 'любому']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })) }), fld('Что высказать (фразы)', d, 'says', { area: true, rows: 4 }), fld('Окно по нажатию на полосу', d, 'sayHint'),
              check('Не нарастает: одно уведомление и покой', d, 'soft'), num('Принял вещество вместо высказывания: сбои и случайный цвет, минут', d, 'sub')) : null),
          h('div', { class: 'card' }, h('h3', { text: 'Когда' }),
            h('div', { class: 'grid2' }, num('С главы', d, 'fromCh'), num('Через минут от её начала', d, 'fromMin')),
            h('div', { class: 'grid2' }, numsEd('Покой после дозы, минут — по главам', d, 'gap', '«90, 60»: в главе 1 — 90, дальше — 60. Краденое — вдвое, с главы 2 — втрое меньше.'), numsEd('Между уведомлениями, минут', d, 'steps', 'Последнее число повторяется (пик).')),
            h('div', { class: 'grid2' }, num('Не больше раз за главу (0 — без ограничения)', d, 'max'), num('Не раньше, чем через минут после прочтения файла', d, 'calmRead'))),
          h('div', { class: 'card' }, h('h3', { text: 'Как проявляется' }),
            fld('Фразы: слабо', d, 'lines1', { area: true, rows: 4 }), fld('Фразы: сильнее', d, 'lines2', { area: true, rows: 4 }), fld('Фразы: пик', d, 'lines3', { area: true, rows: 4 }),
            h('div', { class: 'grid2' }, fld('Сбой: сильнее', d, 'glitch2', { options: gl() }), fld('Сбой: пик', d, 'glitch3', { options: gl() })),
            check('Надоедливая вибрация (встряхнул — минуту тихо)', d, 'vib'), check('На пике камера рябит и наводится через 10 с', d, 'cam'),
            check('На пике отложил телефон: 2 мин — вибрация, 3 — громкий сигнал и фраза', d, 'still', render), d.still ? fld('Фразы: отложил телефон', d, 'stillLines', { area: true, rows: 3 }) : null,
            h('div', { class: 'f' }, h('label', { text: 'Шёпот в наушниках (длинная запись, по кругу; сильнее тяга — громче)' }), snd(d, 'whisper')),
            d.whisper ? fld('Шёпот прекращается навсегда, когда прочитан красный лист', d, 'stopSheet', { options: [['', '— нет —']].concat(g.codes.filter(function (c) { return +c.sheet > 0; }).map(function (c) { return [c.id, c.title || c.code]; })) }) : null,
            h('div', { class: 'f' }, h('label', { text: 'Голоса вместо сигнала (со второй ступени)' }), d.voices.map(function (v, i) {
              return mediaSelect({ type: 'audio', get file() { return d.voices[i]; }, set file(x) { if (x) d.voices[i] = x; else d.voices.splice(i, 1); } }, render);
            }), mediaSelect({ type: 'audio', get file() { return ''; }, set file(x) { if (x) d.voices.push(x); } }, render)),
            fld('Фразы: затухание', d, 'fadeLines', { area: true, rows: 3 })),
          h('div', { class: 'card' }, h('h3', { text: 'Последнее уведомление' }), num('В главе (0 — нет); с неё тяга больше не приходит', d, 'lateCh'),
            d.lateCh ? h('div', {}, h('div', { class: 'grid2' }, num('Не раньше, минут', d, 'lateFrom'), num('Не позже, минут', d, 'lateTo')), fld('Текст', d, 'lateText'), fld('После «подтвердить»', d, 'lateText2')) : null)];
        } })];
  }
  /* ---------- П58 (К9; 06, 184, 360, 402, 862): вещества, медшкафчик, ящики ---------- */
  function pRes() {
    var g = P.game;
    ['res', 'boxes'].forEach(function (k) { if (!Array.isArray(g[k])) g[k] = []; });
    var cab = g.cabinet = SG.normCabinet(g.cabinet);
    function vars(personal) { return [['', '— не выбрана —']].concat((g.shared || []).filter(function (v) { return !!v.personal === personal; }).map(function (v) { return [v.name, v.label || v.name]; })); }
    return [h('h1', { text: 'Вещества' }),
      h('p', { class: 'lead', text: 'Доза — предмет в ИНВ с числом. Сколько у персонажа, хранит личная переменная («Общее» → «Общие переменные», начальное — у каждого своё); находки и награды прибавляют её действием «Переменная». Свой бейдж — принять, чужой — отдать, ящик — убрать.' }),
      twoCol({ key: 'res', items: g.res, label: function (r) { return r.name; }, small: function (r) { return r.var || 'нет переменной'; },
        add: function () { var r = SG.normRes({ name: 'Новое вещество' }); g.res.push(r); return r; },
        form: function (r, drawList) {
          SG.normRes(r);
          return [moveDel(g.res, r, null), h('div', { class: 'card' },
            h('div', { class: 'grid2' }, fld('Название', r, 'name', { after: drawList }), fld('Сколько у персонажа (личная переменная)', r, 'var', { options: vars(true), after: drawList })),
            fld('Описание («?»)', r, 'desc', { area: true, rows: 2 }), fld('Голосовая команда (без имени)', r, 'voice'),
            fld('Принял — текст', r, 'takeText'), h('div', { class: 'f' }, h('label', { text: 'Принял — действия (его телефон)' }), actionsEditor(r.takeActions, true)),
            check('После сцены «остаётся N доз» не трогать', r, 'keep'), check('Снимает любую тягу', r, 'any'), fld('Сколько минут покоя (0 — как у зависимости)', r, 'calmMin', { type: 'number', after: function () { r.calmMin = Math.max(0, +r.calmMin || 0); } }),
            h('div', { class: 'grid2' }, fld('Не действует, начиная с главы (0 — нет)', r, 'denyCh', { type: 'number', after: function () { r.denyCh = Math.max(0, parseInt(r.denyCh, 10) || 0); } }),
              r.denyCh ? fld('Через сколько минут сказать', r, 'denyMin', { type: 'number', after: function () { r.denyMin = Math.max(0, +r.denyMin || 0); } }) : h('div')),
            r.denyCh ? fld('Что сказать', r, 'denyText', { placeholder: g.texts.doseDeny }) : null)];
        } }),
      h('div', { class: 'card cab-card' }, h('h3', { text: 'Медшкафчик' }), check('Есть', cab, 'on', render),
        cab.on ? h('div', {}, h('div', { class: 'grid2' }, fld('Название', cab, 'name'), fld('QR', cab, 'code', { button: randBtn(cab, 'code', 6) })),
          h('div', { class: 'grid3' }, fld('Вещество', cab, 'res', { options: [['', '— не выбрано —']].concat(g.res.map(function (r) { return [r.id, r.name]; })) }), fld('Сколько внутри (общая переменная)', cab, 'var', { options: vars(false) }),
            fld('Кто выдаёт', cab, 'medic', { options: [['', '— никто —']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })) })),
          fld('«Осмотреть» — описание', cab, 'text', { area: true, rows: 2, hint: '«Использовать» — лист выдачи (тому, кто выдаёт, — и остаток); «особое» — выдать, а у остальных — проникнуть.' }),
          fld('Проникновение — мини-игра (успех — одна доза)', cab, 'stealGame', { options: [['', 'без игры — сразу']].concat((g.games || []).map(function (x) { return [x.id, x.name]; })) }),
          h('div', { class: 'f' }, h('label', { text: 'Проникновение — действия' }), actionsEditor(cab.breakActions, true))) : null),
      h('div', { class: 'card box-card' }, h('h3', { text: 'Ящики — спрятать и взять' }), g.boxes.map(function (b, i) {
        SG.normBox(b);
        return h('div', { class: 'item-ed' }, h('div', { class: 'grid3' }, fld('Название', b, 'name'), fld('QR', b, 'code', { button: randBtn(b, 'code', 6) }), fld('«Осмотреть»', b, 'text')), h('div', { class: 'grid2' }, fld('Принимает дозы для терминала: в общую переменную', b, 'var', { options: vars(false) }), fld('Какое вещество', b, 'res', { options: [['', '— нет —']].concat(g.res.map(function (r) { return [r.id, r.name]; })) })),
          h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { g.boxes.splice(i, 1); changed(); render(); } } }));
      }), h('button', { text: '+ Ящик', on: { click: function () { g.boxes.push(SG.normBox({ code: randomCode(6) })); changed(); render(); } } }))];
  }
  /* ---------- П57 (К5; 06, 347, 411, 621, 864, 874): отсеки ---------- */
  function pRooms() {
    var g = P.game;
    if (!Array.isArray(g.rooms)) g.rooms = [];
    return [h('h1', { text: 'Отсеки' }),
      h('p', { class: 'lead', text: 'Отсек корабля: его QR (на листе в квартире и на экране терминала — один и тот же) и точки интереса в нём — обычные коды с отметкой «отсек». Пока отсек неизвестен или заблокирован, его коды не отвечают; открывает его действие «Отсек» (у кода, задания, правила), глава или пульт.' }),
      twoCol({ key: 'rooms', items: g.rooms, label: function (r) { return r.name; },
        small: function (r) { return SG.ROOM_ST.filter(function (x) { return x[0] === r.status; })[0][1] + ' · кодов ' + g.codes.filter(function (c) { return c.room === r.id; }).length; },
        add: function () { var r = SG.normRoom({ name: 'Новый отсек', status: 'locked', code: randomCode(6) }); g.rooms.push(r); return r; },
        form: function (r, drawList) {
          SG.normRoom(r);
          var codes = g.codes.filter(function (c) { return c.room === r.id; });
          function add(code, note) { return function () { var c = newCode('look'); c.code = code || randomCode(6); c.room = r.id; c.note = note; ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); }; }
          return [moveDel(g.rooms, r, null),
            h('div', { class: 'card' }, h('h3', { text: 'Отсек' }),
              h('div', { class: 'grid2' }, fld('Название', r, 'name', { after: drawList }), fld('QR отсека', r, 'code', { button: randBtn(r, 'code', 6), hint: 'Печать — вкладка «QR-коды». Пусто — только на терминале.' })),
              fld('С начала игры', r, 'status', { options: SG.ROOM_ST, after: drawList }),
              h('div', { class: 'grid3' }, g.chapters.slice(1).map(function (c, i) {
                var sl = h('select', {}, [['', 'как был']].concat(SG.ROOM_ST).map(function (x) { return h('option', { value: x[0], text: x[1], selected: (r.byCh[i + 2] || '') === x[0] }); }));
                sl.addEventListener('input', function () { if (sl.value) r.byCh[i + 2] = sl.value; else delete r.byCh[i + 2]; changed(); });
                return h('div', { class: 'f' }, h('label', { text: 'С начала главы «' + c.name + '»' }), sl);
              })),
              h('div', { class: 'grid2' }, fld('Скан, пока неизвестен', r, 'unknownText', { placeholder: g.texts.roomUnknown, hint: 'Серое окно без названия и звука.' }), fld('Скан, пока заблокирован', r, 'lockedText', { placeholder: g.texts.roomLocked })),
              fld('Описание (открыт, а своего ответа у QR нет)', r, 'text', { area: true, rows: 2 }),
              fld('Заметка для мастера', r, 'note')),
            h('div', { class: 'card' }, h('h3', { text: 'Каюта' }),
              fld('Чья', r, 'owner', { options: [['', '— не каюта']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })), after: function () { render(); }, hint: 'Чужим: «использовать» — «заперто», «особое» — свой способ проникнуть («Аккаунты» → персонаж) и «да / нет».' }),
              r.owner ? h('div', { class: 'f' }, h('label', { text: 'Если «да» — действия (телефон проникшего)' }), actionsEditor(r.breakActions, true)) : null),
            h('div', { class: 'card' }, h('h3', { text: 'Коды отсека (' + codes.length + ')' }),
              codes.length ? h('table', { class: 'mini' }, h('tbody', {}, codes.map(function (c) {
                var t = SG.toolOf(g, c.app);
                return h('tr', {}, h('td', { text: SG.norm(c.code) === SG.norm(r.code) ? 'сам отсек' : c.qrName || c.note || c.code }), h('td', { text: t ? t.name : 'КОД' }),
                  h('td', { text: (SG.ROOM_ST.filter(function (x) { return x[0] === (c.roomSt || 'open'); })[0] || [])[1] }), h('td', { class: 'sm', text: String(c.answer || '').slice(0, 50) }),
                  h('td', {}, h('button', { class: 'small', text: '→', on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } })));
              }))) : null,
              h('div', { class: 'inline' }, h('button', { text: '+ Ответ самого отсека', disabled: !r.code, on: { click: add(r.code, r.name) } }), h('button', { text: '+ Точка интереса', on: { click: add('', r.name + ': точка') } })))];
        } })];
  }
  /* П56 (К4-г; 06, 175): «все сканеры» и «все QR» — что какой прибор показывает на одном и том же QR */
  function qrTableCard(g) {
    var l = SG.qrTable(g);
    function go(c) { return h('button', { class: 'small', text: '→', on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } }); }
    function who(c) { return (c.who || []).length ? c.who.map(function (id) { var a = SG.byId(g.accounts, id); return a ? a.name : '?'; }).join(', ') : 'все'; }
    return h('details', { class: 'card qr-all' }, h('summary', { text: 'Все QR (' + l.length + ') — что показывает каждый прибор' }),
      l.length ? h('table', { class: 'mini' }, h('tbody', {}, l.map(function (q) {
        return h('tr', {}, h('td', {}, h('b', { text: q.tag }), h('div', { class: 'sm qr-code', text: q.code })), h('td', {}, q.items.map(function (c) {
          var t = SG.toolOf(g, c.app);
          return h('div', { class: 'qr-line' }, go(c), ' ' + (t ? t.name : 'удалённый прибор') + ' · с гл. ' + (c.chapter || 1) + ' · ' + who(c) + ' — ' + String(c.answer || '').slice(0, 60));
        })));
      }))) : h('div', { class: 'hint', text: 'Пока нет ни одного кода у приборов.' }));
  }
  function baseToolsCard(g) {
    g.tools = g.tools && typeof g.tools === 'object' ? g.tools : {};
    return h('div', { class: 'card' }, h('h3', { text: 'Три основных предмета' }), SG.BASE_TOOLS.map(function (t) {
      var o = g.tools[t.id] = SG.baseInfo(g, t.id);
      return h('div', { class: 'grid2' }, fld(t.name + ' — описание («?»)', o, 'desc'), fld('Голосовая команда (без имени)', o, 'voice', { placeholder: t.name.toLowerCase() }));
    }));
  }
  /* ---------- приборы (градусник, пульсоксиметр, детектор лжи…) ---------- */
  function pApps() {
    var g = P.game;
    return [h('h1', { text: 'Приборы' }),
      h('p', { class: 'lead', text: 'Прибор — отдельное «приложение» внутри приложения игрока: только камера, без ручного ввода. Один и тот же QR (например, бейдж на груди персонажа) в разных приборах даёт разное: камерой «Сканер» — имя, градусником — температуру, детектором лжи — случайно правду или ложь. У каждого персонажа свой набор приборов.' }),
      baseToolsCard(g),
      qrTableCard(g),
      twoCol({
        key: 'apps', items: g.apps,
        label: function (a) { return a.name; }, small: function (a) { return SG.toolTag(g, a) + ' · ' + g.codes.filter(function (c) { return c.app === a.id; }).length + ' код.'; },
        add: function () {
          var a = { id: SG.uid('p'), name: 'Градусник', title: '', hint: 'Наведите на бейдж пациента', who: [], chapter: 1, start: true, uses: 0, showUses: false, emptyText: '', unknown: '', color: '' };
          g.apps.push(a);
          return a;
        },
        form: function (a, drawList) {
          var codes = g.codes.filter(function (c) { return c.app === a.id; });
          var openers = g.codes.filter(function (c) { return c.actions.some(function (x) { return x.type === 'app' && x.app === a.id; }); });
          return [moveDel(g.apps, a, null),
            h('div', { class: 'card' }, h('h3', { text: 'Прибор' }),
              h('div', { class: 'grid2' }, fld('Название (предмет в ИНВ)', a, 'name', { after: drawList }), fld('Заголовок на экране прибора', a, 'title', { placeholder: 'например: ТЕРМОМЕТР ТМ-3' })),
              fld('Подсказка под камерой', a, 'hint'),
              h('div', { class: 'grid2' },
                fld('Неизвестный код', a, 'unknown', { placeholder: g.texts.unknown, hint: 'Что показать, если у этого прибора нет ответа на код.' }),
                h('div', { class: 'f' }, h('label', { text: 'Цвет рамки (необязательно)' }), (function () {
                  var c = h('input', { type: 'color', value: a.color || '#33ff66' });
                  c.addEventListener('input', function () { a.color = c.value; changed(); });
                  return h('div', { class: 'inline' }, c, h('button', { class: 'small', text: 'как у главы', on: { click: function () { a.color = ''; changed(); } } }));
                })()))),
            h('div', { class: 'card' }, h('h3', { text: 'Кому доступен и когда' }), whoEditor(a.who, 'Другим персонажам прибор не появится, даже если ввести код открытия.'),
              h('div', { class: 'grid2' },
                fld('С главы', a, 'chapter', { options: chapterOptions(), number: true }),
                h('div', { class: 'f' }, h('label', { text: 'Как появляется' }), check('Сразу (без кода)', a, 'start', render),
                  check('Скрытый: открывается только кодом (сразу на экране), после выхода не виден', a, 'hidden'))),
              fld('Пропадает после главы', a, 'till', { options: [[0, 'нет — остаётся']].concat(chapterOptions()), after: function () { a.till = +a.till || 0; } }),
              !a.start ? h('div', { class: 'f' }, h('label', { text: 'Коды открытия' }),
                openers.length ? h('div', {}, openers.map(function (c) { return h('button', { class: 'small', style: 'margin:0 6px 6px 0', text: c.code + (c.note ? ' — ' + c.note : ''), on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } }); }))
                  : h('div', { class: 'hint', text: 'Пока нет.' }),
                h('button', { text: '+ Код открытия прибора', on: { click: function () {
                  var c = newCode(''); c.note = 'открыть «' + a.name + '»'; c.who = a.who.slice(); c.deniedAsWrong = true; c.chapter = a.chapter;
                  c.actions.push({ type: 'app', app: a.id, to: 'self' }); ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render();
                } } }), h('div', { class: 'hint', text: 'Другим персонажам такой код покажет «код не распознан».' })) : null),
            itemCard(a),
            h('div', { class: 'card' }, h('h3', { text: 'Сколько раз можно измерить' }),
              h('div', { class: 'grid2' },
                fld('Измерений на персонажа', a, 'uses', { type: 'number', after: function () { a.uses = Math.max(0, parseInt(a.uses, 10) || 0); }, hint: '0 — без ограничения; 1 — одноразовый градусник. Не считаются: чужой QR, карточка бейджа.' }),
                h('div', { class: 'f' }, h('label', { text: ' ' }), check('Показывать, сколько осталось', a, 'showUses'), check('Израсходован — пропадает из ИНВ (например, предохранитель)', a, 'gone'))),
              fld('Когда прибор исчерпан', a, 'emptyText', { placeholder: g.texts.used }),
              h('div', { class: 'grid2' }, fld('«Держи ровно»: измерение, с', a, 'steady', { type: 'number', after: function () { a.steady = Math.max(0, +a.steady || 0); }, hint: 'После QR полоса заполняется, пока телефон неподвижен; дрогнул — сначала. 0 — сразу.' }),
                fld('Строгость', a, 'steadyLevel', { options: [[1, 'мягко'], [2, 'обычно'], [3, 'строго']], after: function () { a.steadyLevel = +a.steadyLevel; } }))),
            h('div', { class: 'card' }, h('h3', { text: 'Что прибор показывает (коды прибора: ' + codes.length + ')' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:8px', text: 'Каждый код — то, что видит прибор на этом QR. Разные ответы по разам, персонажам и главам, ограничения («ампула пуста») — как у обычных кодов.' }),
              codes.length ? h('table', { class: 'mini' }, h('tbody', {}, codes.map(function (c) {
                return h('tr', {}, h('td', { class: 'qr-code', text: c.code }), h('td', { text: c.note }), h('td', { class: 'sm', text: (c.answer || '').slice(0, 40) + (c.answers.length ? ' (+' + c.answers.length + ')' : '') }),
                  h('td', {}, h('button', { class: 'small', text: '→', on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } })));
              }))) : null,
              h('div', { class: 'inline', style: 'margin-top:8px' },
                h('button', { text: '+ Код прибора', on: { click: function () { var c = newCode(a.id); c.note = a.name; ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } }),
                h('button', { text: '+ Ответы на все коды входа… (бейджи)', title: 'Если бейдж персонажа — его код входа', on: { click: function () {
                  var made = 0;
                  g.accounts.forEach(function (acc) {
                    if (!acc.login || g.codes.some(function (c) { return c.app === a.id && SG.norm(c.code) === SG.norm(acc.login); })) return;
                    var c = newCode(a.id); c.code = acc.login; c.note = a.name + ': ' + acc.name; made++;
                  });
                  changed(); render();
                  alert(made ? 'Добавлено кодов: ' + made + '. Впишите показания в каждый.' : 'Все коды входа уже есть у прибора.');
                } } })),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:6px', text: 'Подсказка: бейджу персонажа удобно дать свой код (не код входа). Тогда в «Кодах» сделайте код «бейдж» с ответом-именем, а у прибора — код с тем же значением и показанием.' }))];
        }
      })];
  }

  /* ---------- сеть и события: уведомления, аварии, сбои, правила, голосования ---------- */
  function pEvents() {
    var g = P.game;
    var sub = ui.evSub = ui.evSub || 'notices';
    var subs = [['notices', 'Уведомления'], ['alarms', 'Аварийные режимы'], ['glitches', 'Сбои и состояния'], ['rules', 'Правила'], ['votes', 'Голосования'], ['spy', 'Шпионаж'], ['hack', 'Взлом'], ['light', 'Свет'], ['net', 'Как устроена сеть']];
    var nav = h('div', { class: 'subnav' }, subs.map(function (x) {
      return h('button', { class: sub === x[0] ? 'on' : '', text: x[1] + (Array.isArray(g[x[0]]) ? ' (' + g[x[0]].length + ')' : ''), on: { click: function () { ui.evSub = x[0]; render(); } } });
    }));
    var body = { notices: evNotices, alarms: evAlarms, glitches: evGlitches, rules: evRules, votes: evVotes, spy: evSpy, hack: evHack, light: evLight, net: evNet }[sub]();
    return [h('h1', { text: 'Сеть и события' }), nav, body];
  }
  /* П25 (06, 142, 147): мини-игры (М7). Первая — «два выбора голосом». */
  /* ---------- П47 (К6-а; 06, 299, 352, 417, 551, 600; Т72-30 б, Т74-22 а): задания ЗДН ---------- */
  function pTasks() {
    var g = P.game;
    g.tasks = g.tasks || [];
    g.tasks.forEach(SG.normTask);   // сырые (Twine, проверки) — с умолчаниями на месте (14, ошибка 24)
    function opts(arr) { return arr.map(function (x) { return [x[0], x[1]]; }); }
    return [h('p', { class: 'lead', text: 'Задания раздела ЗДН. Задание живёт в своей главе; открывается с начала главы, по событию или действием; ' +
      'может ждать другие задания («после заданий» — цепочка), а «не позже» N минут открывается само. Выполняется действием «Задание → выполнено» у кода, правила или мини-игры, событием или с пульта мастера. ' +
      'Состояние ведёт центр сети: его видят все телефоны и терминал.' }),
      bossCard(g),
      ideoCard(g),
      twoCol({ key: 'tasks', items: g.tasks, label: function (t) { return t.title; },
        small: function (t) { return whoShort(t.who) + (t.after.length ? ' · после ' + t.after.length : ''); },
        group: function (t) { var c = g.chapters[t.chapter - 1]; return c ? c.name : 'Глава ' + t.chapter; },
        add: function () { var t = SG.normTask({ chapter: ui.taskCh || 1 }); g.tasks.push(t); return t; },
        form: function (t, drawList) {
          var after = h('div', { class: 'checks' }, g.tasks.filter(function (x) { return x !== t && x.chapter <= t.chapter; }).map(function (x) {
            var cb = h('input', { type: 'checkbox', checked: t.after.indexOf(x.id) >= 0 });
            cb.addEventListener('input', function () { var k = t.after.indexOf(x.id); if (cb.checked && k < 0) t.after.push(x.id); if (!cb.checked && k >= 0) t.after.splice(k, 1); changed(); drawList(); });
            return h('label', {}, cb, 'гл.' + x.chapter + ' · ' + x.title);
          }));
          return [moveDel(g.tasks, t, null), h('div', { class: 'card' },
            fld('Название (видно игроку на плашке)', t, 'title', { after: drawList }),
            fld('Текст задания', t, 'text', { area: true, rows: 4 }),
            fld('Награда (текст)', t, 'reward', { area: true, rows: 2, hint: 'Что получит исполнитель (предмет, доступ, файл) — словами; выдают её действия ниже.' }),
            fld('Заметка для мастера', t, 'note'),
            h('div', { class: 'grid2' },
              fld('Глава', t, 'chapter', { options: chapterOptions(), after: function () { t.chapter = +t.chapter || 1; ui.taskCh = t.chapter; drawList(); } }),
              fld('Кому', t, 'mode', { options: opts(SG.TASK_MODES), after: function () { render(); } })),
            h('div', { class: 'f' }, h('label', { text: 'Кто (кандидаты; ничего не отмечено — все)' }), whoEditor(t.who, '', drawList)),
            // П48 (К6-б; 06, 348, 352; Т72-33 а, Т72-42 а): кто назначает, сколько назначить, сколько влияния
            t.mode === 'one' ? h('div', { class: 'grid3' },
              fld('Назначает', t, 'asgBy', { options: [['', 'запрос назначающему (выбор кандидата)'], ['master', 'только мастер и правила (скрытое)']],
                hint: 'Кандидатов больше, чем назначить, — запрос назначающему; нет ответа — выбирает система (менее занятый; при перекосе — у кого меньше влияния).' }),
              fld('Сколько назначить', t, 'picks', { type: 'number', after: function () { t.picks = Math.max(1, Math.min(8, parseInt(t.picks, 10) || 1)); render(); },
                hint: '1 — одному; 2 — двоим по выбору (например, «на двоих»).' }),
              fld('Влияние за назначение', t, 'infKind', { options: opts(SG.TASK_INF), hint: 'Сколько очков — в карточке «Назначение и влияние» выше.' })) : null,
            fld('Что видно', t, 'view', { options: opts(SG.TASK_VIEWS), hint: 'Скрытое — серой плашкой: текст задания — до назначения, награда — до выполнения.' }),
            // П49 (Т80-1 а, Т81-21 б; 06, 348): перевес обделённым
            check('При перекосе влияния — только «нижним»' + (t.mode === 'one' ? ' (кандидаты — только они)' : ' (видят только «нижние» из «Кто»)'), t, 'low'),
            h('div', { class: 'grid2' },
              fld('Когда открывается', t, 'open', { options: opts(SG.TASK_OPEN), after: function () { render(); } }),
              t.open === 'event' ? fld('Событие', t, 'openEvent', { hint: 'Название события (код, терминал, правило).' }) : h('div', {})),
            fld('Не позже, минут от начала главы (0 — нет)', t, 'openMin', { type: 'number', after: function () { t.openMin = Math.max(0, +t.openMin || 0); },
              hint: 'Задание откроется само в это время, даже если события не было; невыполненные задания из «после заданий» (и их «после») тогда выполнятся сами, с наградой, — противоречий нет: медленный не держит остальных.' }),
            // П50 (К6-в; 06, 817 (3), 920; Т79-3 а)
            fld('В конце главы (не выполнено)', t, 'endMode', { options: opts(SG.TASK_END),
              hint: 'Когда мастер переходит к следующей главе, невыполненные задания закрываются: «само» — как выполненное, с наградой; «снимается» — пропадает без награды.' }),
            // П51 (Т83-16 а; К6-г — 06, 537, 620, 927)
            fld('Действует до главы (0 — только в своей)', t, 'till', { type: 'number', after: function () { t.till = Math.max(0, parseInt(t.till, 10) || 0); },
              hint: 'Не выполнено к концу своей главы — продолжается с того же места до конца указанной; «в конце главы» сработает после неё, а «конец дня» оно держит только в указанной.' }),
            check('Необязательное: пока не открылось, не держит «конец дня» (открылось — держит); у остальных личных, которые открываются не сразу, нужно «не позже»', t, 'opt'),
            check('Особое (идеологическое): награда — ниже, у самого задания; «Благодарность» — в карточке «Особые задания» выше', t, 'ideo'),
            // С4-2: что об этом задании можно ассистенту
            (P.game.assist || {}).on || t.orc ? fld('Ассистент об этом задании', t, 'orc', { options: [['', 'нельзя вслух; исполнителю, на его телефон, — название и с чего начать'], ['all', 'можно всем: назовёт вслух, пока задание открыто'], ['secret', 'тайное: и на телефон исполнителя — без названия']], after: function () { render(); },
              hint: t.orc === 'all' && !SG.assistTask(P.game, t) ? 'НЕ СРАБОТАЕТ: вслух — только общее (кандидатов двое и больше), не особое, не тайное и с открытым текстом.' : SG.taskSecret(t) && !t.orc ? 'Сейчас — как тайное: его текст закрыт до назначения или сделать его нужно незаметно.' : 'Закрытое центр программе «Свет» не передаёт совсем — выманить его у ассистента нельзя.' }) : null,
            h('div', { class: 'f' }, h('label', { text: 'После заданий (открывается, когда выполнены все отмеченные)' }), after),
            fld('Выполнено по событию (необязательно)', t, 'doneEvent', { hint: 'Например, событие терминала. Иначе — действие «Задание → выполнено» у кода, правила или мини-игры, или пульт мастера.' })),
            perfEd(t),   // П60
            // П59 (06, 928): осмотр прибором
            fld('Осмотр: прибор (отсканированы бейджи всех — выполнено)', t, 'examApp', { options: [['', '— нет —']].concat(SG.BASE_TOOLS.map(function (x) { return [x.id, x.name]; }), g.apps.map(function (x) { return [x.id, x.name]; })), after: render }),
            t.examApp ? h('div', { class: 'f' }, h('label', { text: 'Кого осмотреть (никто не отмечен — всех, и себя)' }), whoEditor(t.examWho, '')) : null,
            // П49 (Т81-8 в; 06, 924): действия при получении — выдать прибор-сканер (например, «Дебаты»: сканом бейджа начать) и т. п.
            h('div', { class: 'card' }, h('h3', { text: 'При получении — действия (телефон исполнителя, один раз)' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-bottom:6px', text: 'Когда задание пришло в «Текущие»: например, «Открыть прибор» — скрытый прибор-сканер, которым начинают задание сканом бейджа напарника (ответ прибора на код бейджа — в «Приборы»).' }),
              actionsEditor(t.getActions = t.getActions || [], true)),
            h('div', { class: 'card' }, h('h3', { text: 'Награда — действия (выполняет телефон исполнителя один раз)' }),
              // П48 (Т78-4 в): у задания вместе (и «одному» нескольким) — галочка «всем участникам»
              actionsEditor(t.actions, true, t.mode === 'team' || (t.mode === 'one' && t.picks > 1) ? 'Всем участникам задания (иначе — только выполнившему)' : false, false, true))];
        } })];
  }
  /* П54 (06, 206, 244): другое имя с главы N */
  function namesEd(a) {
    var g = P.game;
    a.names = a.names || {};
    return h('div', { class: 'grid3 names-ed' }, g.chapters.slice(1).map(function (c, i) {
      var inp = h('input', { type: 'text', value: a.names[i + 2] || '', placeholder: 'как раньше' });
      inp.addEventListener('input', function () { if (inp.value.trim()) a.names[i + 2] = inp.value.trim(); else delete a.names[i + 2]; changed(); });
      return h('div', { class: 'f' }, h('label', { text: 'Имя с главы «' + c.name + '»' }), inp);
    }));
  }
  /* П54 (К7; 06, 199, 206, 859, 868, 887): ход главы — предел, пауза, интерлюдия, экран, что в начале */
  function flowCard(c, idx) {
    var g = P.game, last = idx >= g.chapters.length - 1, box = h('div', { class: 'card flow-card' });
    function draw() {
      box.innerHTML = '';
      c.inter = SG.normInter(c.inter);
      var I = c.inter;
      function mins(label, o, key, hint) { return fld(label, o, key, { type: 'number', hint: hint, after: function () { o[key] = Math.max(0, +o[key] || 0); } }); }
      function lines(label, get, set, hint) {
        var ta = h('textarea', { rows: 4, value: get().join('\n'), placeholder: 'по одной в строке' });
        ta.addEventListener('input', function () { set(ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean)); changed(); });
        return h('div', { class: 'f' }, h('label', { text: label }), ta, hint ? h('div', { class: 'hint', text: hint }) : null);
      }
      var who = h('select', { class: 'inter-who' }, g.accounts.map(function (a) { return h('option', { value: a.id, text: (a.name || '?') + (I.who[a.id] && I.who[a.id].length ? ' (' + I.who[a.id].length + ')' : '') }); })), own = h('div', {});
      function drawOwn() {
        own.innerHTML = '';
        if (who.value) own.appendChild(lines('Свои темы персонажа', function () { return I.who[who.value] || []; }, function (l) { if (l.length) I.who[who.value] = l; else delete I.who[who.value]; }));
      }
      who.addEventListener('input', drawOwn);
      drawOwn();
      [h('h3', { text: 'Ход главы на телефонах' }),
        h('div', { class: 'grid2' },
          fld('Экран в начале главы', c, 'screen', { options: SG.SCREENS, hint: 'Цвет на весь телефон, крупно — название главы, ниже — вторая строка; вместо окна «переход».' }),
          fld('Вторая строка экрана', c, 'sub')),
        idx > 0 ? check('В начале главы стереть переписку и системные события прошлой (файлы, заметки и снимки остаются)', c, 'wipe') : null,
        check('В начале главы предложить каждому выбрать цвет (60 с; не выбрал — цвет главы)', c, 'reboot'),
        mins('Предел главы, минут (0 — нет)', c, 'limit', 'От начала главы с пульта. Дошло до предела — день кончается сам: невыполненные задания закрываются, как в конце главы, непрочитанные файлы остаются новыми. Всё «не позже» должно успеть раньше.'),
        check('После конца дня — пауза до следующей главы: плашка вместо бегущей строки, серый вид, часы главы стоят', c, 'pause'),
        h('div', { class: 'grid2' }, fld('Окно в конце дня — заголовок', c, 'endTitle'), h('div')),
        fld('Окно в конце дня — текст', c, 'endText', { area: true, rows: 3, hint: 'Пусто — без окна, только плашка («Общее» → надписи).' }),
        last ? null : check('Интерлюдия перед следующей главой (начинает мастер на пульте)', I, 'on', draw)
      ].concat(last || !I.on ? [] : [
        h('div', { class: 'grid2' }, fld('Название (экран и плашка)', I, 'title'), fld('Вторая строка', I, 'sub')),
        h('div', { class: 'grid3' }, fld('Экран', I, 'screen', { options: SG.SCREENS.slice(1).concat([['', 'без экрана']]) }),
          mins('Кнопка через, мин', I, 'btnMin'), mins('Сама кончается через, мин', I, 'autoMin', '0 — только когда нажали все или мастер.')),
        lines('Темы для разговора — всем', function () { return I.topics; }, function (l) { I.topics = l; }),
        h('div', { class: 'f' }, h('label', { text: 'Персонаж' }), who), own,
        check('После интерлюдии экраны телефонов чёрные до новой главы', I, 'dark'),
        h('div', { class: 'hint', text: 'Что происходит, когда интерлюдия окончена (речь, звук, глава), — правило «интерлюдия окончена» в «Сеть и события».' })
      ]).forEach(function (x) { if (x) box.appendChild(x); });
    }
    draw();
    return box;
  }
  /* П48 (К6-б; 06, 348, 352, 595, 599; Т72-31…35 а): кто назначает задания «одному» и числа влияния */
  function bossCard(g) {
    g.influence = SG.infCfg(g);
    var I = g.influence;
    function num(label, key, hint) { return fld(label, I, key, { type: 'number', hint: hint, after: function () { var v = +I[key]; I[key] = isFinite(v) && v >= 0 ? v : 0; } }); }
    return h('div', { class: 'card boss-card' }, h('h3', { text: 'Назначение и влияние' }),
      fld('Кто назначает задания «одному» (запрос с выбором кандидата)', g, 'taskBoss', { options: [['', '— никто: только пульт мастера']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })),
        hint: 'Ему приходит окно с кандидатами; не ответил за время ниже — выбирает система (менее занятый; при перекосе — у кого меньше влияния). Игроки влияние не видят, мастер — на пульте.' }),
      h('div', { class: 'grid3' }, num('Ждать ответа, мин', 'wait', 'И назначающего, и персонажа на «принять / отказаться» (нет ответа — отказ).'), num('Задание', 'task', 'Очков влияния за назначение.'), num('Ресурс или доступ', 'res'),
        num('Спор (двое хотят одно)', 'dispute'), num('Благодарность', 'thanks'), num('Порог, %', 'share', 'Доля «верхних» за главу, выше — перекос.'),
        num('«Верхних»', 'top', 'Остальные (кроме назначающего) — «нижние».'), num('Считать с, очков', 'min', 'Меньше очков за главу — перекоса нет.'),
        // П50 (К6-в; 595, 634, 861)
        num('Чтение: минут = одно задание', 'read', 'Занятость кандидата — задания и непрочитанные сюжетные файлы (время чтения).'),
        num('«Все дела сделаны» через, мин', 'idle', 'Выполнены все задания персонажа на главу и прочитаны все его файлы: окно и кнопка конца дня. Пока не нажал — общие задания с выбором «принять / отказаться», нажал — не приходят.'),
        num('Конец дня: держать кнопку, с', 'hold'),
        num('«Ждёт N мин» на пульте через, мин', 'rest', 'Сейчас персонажу делать нечего, но на главу ещё что-то придёт. 0 — не показывать.')),
      (function () {
        g.away = SG.awayCfg(g);
        function m(label, key, hint) { return fld(label, g.away, key, { type: 'number', hint: hint, after: function () { g.away[key] = Math.max(0, +g.away[key] || 0); } }); }
        return h('div', { class: 'grid2' }, m('Авторежим: предложить мастеру через, мин', 'ask', 'Телефон персонажа неподвижен или без связи столько минут. 0 — не предлагать.'), m('Авторежим: включить самому через, мин', 'self', '0 — только мастер.'));
      })(),
      h('div', { class: 'hint', text: 'Перекос: в запросах можно выбрать только «нижних» (если их хватает). Влияние — в момент назначения, только по общим заданиям (кандидатов больше, чем назначить), за главу задания.' }));
  }
  /* П51 (К6-г; 06, 537, 620, 927; Т83-23 б): награды особых заданий и «Благодарность» */
  function ideoCard(g) {
    var I = g.ideo = SG.normIdeo(g.ideo), th = I.thanks;
    var rows = I.first.map(function (r) {
      return h('div', { class: 'item-card ideo-row' }, h('div', { class: 'ih' }, h('b', { text: 'За первое' }), h('span', { class: 'sp' }), 
        h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { I.first.splice(I.first.indexOf(r), 1); changed(); render(); } } })),
        whoEditor(r.who, 'Ничего не отмечено — всем, у кого нет своей строки.'),
        fld('Что получит (текст)', r, 'text', { area: true, rows: 2 }), actionsEditor(r.actions, true));
    });
    // П52 (Т85-2 б): прежние награды «по счёту» — только если они есть в пакете
    var old = I.first.length || I.rest.length || I.restText;
    var list = g.tasks.filter(function (t) { return t.ideo || t.id === th.task; });
    return h('div', { class: 'card ideo-card' }, h('h3', { text: 'Особые задания (идеологические)' }),
      h('div', { class: 'hint', text: 'Задание отмечают галочкой «Особое». Награда — у самого задания, ниже в его карточке: у каждого своя, выдаётся исполнителю (с галочкой «Всем участникам» — каждому). Чтобы игрок не видел её заранее, — «Что видно»: награда закрыта.' }),
      old ? h('div', { class: 'ideo-old' }, h('h3', { text: 'Прежние награды по счёту (сверх наград заданий)' }),
        h('div', { class: 'hint', text: 'Осталось от старого пакета. Перенесите в награды заданий и удалите.' }),
        rows, h('h3', { text: 'За каждое следующее' }), fld('Текст (пусто — ничего)', I, 'restText', { area: true, rows: 2 }), actionsEditor(I.rest, true),
        h('button', { class: 'small danger ideo-clear', text: 'Удалить прежние награды', on: { click: function () { I.first = []; I.rest = []; I.restText = ''; changed(); render(); } } })) : null,
      h('h3', { text: '«Благодарность» (одна на игру)' }),
      check('Включить', th, 'on', function () { render(); }),
      th.on ? h('div', {}, fld('За какое задание', th, 'task', { options: [['', '— не выбрано: первому, кто выполнит любое особое задание']].concat(list.map(function (t) { return [t.id, 'гл.' + t.chapter + ' · ' + t.title]; })), after: function () { render(); },
          hint: 'Засчитывается, только если персонаж выполнил сам: не заглушкой, не в конце главы, не в авторежиме. Чтобы задание не пропало в конце главы, — «Действует до главы» у задания.' }),
        h('div', { class: 'grid2' }, th.task ? null : fld('С какой главы (никто не выполнил — следующая)', th, 'chapter', { options: chapterOptions(), number: true }), fld('Заголовок окна', th, 'title', { placeholder: 'пусто — служебная надпись' })),
        fld('Текст', th, 'text', { area: true, rows: 6, hint: 'Пролистал до 3/4 — снимок фронтальной камерой; закрыл — терминал получает событие и снимок.' })) : null);
  }
  function pGames() {
    var g = P.game;
    if (!Array.isArray(g.games)) g.games = [];
    return [h('h1', { text: 'Мини-игры' }),
      h('p', { class: 'lead', text: 'Виды: «два выбора голосом», вопрос и четыре варианта, ползунок, код под таймером, провода (схема — у напарника), круг (остановить стрелку в зоне), камера на QR (загрузка) и камеры на QR вдвоём и больше; у любой игры можно включить «держать камеру на QR». Уровень (у действия «Мини-игра») делает игру труднее: быстрее ползунок, длиннее код, больше проводов. «Два выбора голосом»: на экране телефона два варианта (и вопрос, если нужен) — игрок говорит верный. Только голос; кнопки — если задать «через N с». Ошибка — её действия и новая пара; провал — много ошибок или вышло время; успех — все этапы. Запуск — действием «Мини-игра» (у кода, правила) или с пульта мастера («ИГРА» → «МИНИ-ИГРЫ»). Выйти из игры до конца — провал.' }),
      twoCol({ key: 'games', items: g.games, label: function (x) { return x.name; }, small: function (x) { return x.stages + ' эт. · пар ' + x.pairs.length + (x.forks.length ? ' · развилок ' + x.forks.length : ''); },
        add: function () { var x = SG.normGame({ name: 'Два выбора', title: 'ВЫБЕРИТЕ ВЕРНОЕ', pairs: [{ q: '', ok: '', no: '' }] }); g.games.push(x); return x; },
        form: function (x, drawList) {
          function nm(label, key, hint) { return fld(label, x, key, { type: 'number', hint: hint, after: function () { x[key] = Math.max(0, Math.round(+x[key] || 0)); drawList(); } }); }
          var pairsBox = h('div', { class: 'mg-pairs' });
          function drawPairs() {
            pairsBox.innerHTML = '';
            x.pairs.forEach(function (p, i) {
              var del = h('button', { class: 'small danger', text: '✕', title: 'Убрать пару', on: { click: function () { x.pairs.splice(i, 1); changed(); drawPairs(); drawList(); } } });
              if (x.kind === 'quiz') {   // П72
                pairsBox.appendChild(h('div', { class: 'mg-pair mg-quiz' }, h('div', { class: 'inline' }, fld('Вопрос ' + (i + 1), p, 'q'), del), h('div', { class: 'grid2' }, fld('Верный', p, 'ok'), fld('Неверный', p, 'no')), h('div', { class: 'grid2' }, fld('Неверный', p, 'no2'), fld('Неверный', p, 'no3'))));
                return;
              }
              pairsBox.appendChild(h('div', { class: 'grid3 mg-pair' }, fld('Вопрос (по желанию)', p, 'q'), fld('Верный вариант', p, 'ok'),
                h('div', { class: 'f' }, h('label', { text: 'Неверный вариант' }), h('div', { class: 'inline' }, (function () {
                  var inp = h('input', { type: 'text', value: p.no });
                  inp.addEventListener('input', function () { p.no = inp.value; changed(); });
                  return inp;
                })(), del))));
            });
            pairsBox.appendChild(h('button', { text: x.kind === 'quiz' ? '+ Вопрос' : '+ Пара', on: { click: function () { x.pairs.push({ q: '', ok: '', no: '', no2: '', no3: '' }); changed(); drawPairs(); drawList(); } } }));
          }
          drawPairs();
          return [moveDel(g.games, x, null),
            h('div', { class: 'card' }, h('h3', { text: 'Игра' }),
              fld('Вид', x, 'kind', { options: SG.GAME_KINDS, after: function () { drawList(); render(); } }),
              h('div', { class: 'grid2' }, fld('Название (для мастера и действий)', x, 'name', { after: drawList }), fld('Заголовок на экране', x, 'title')),
              h('div', { class: 'grid3' }, nm('Этапов', 'stages'), nm('Ошибок до провала', 'maxErr'), fld('Повтор', x, 'repeat', { options: SG.GAME_REPEAT, after: function () { render(); } })),
              x.repeat === 'pause' ? nm('Пауза перед новой игрой, минут', 'pauseMin') : null,
              x.kind === 'voice2' || x.kind === 'quiz' ? check(x.kind === 'quiz' ? 'Вопросы — случайно (иначе по порядку)' : 'Пары — случайно (иначе по порядку)', x, 'random') : null,
              fld('После провала — снова', x, 'failFrom', { options: [['zero', 'с нуля'], ['stage', 'с этапа, на котором проиграл']] })),
            x.kind === 'voice2' ? h('div', { class: 'card' }, h('h3', { text: 'Пары вариантов' }),
              h('div', { class: 'hint', text: 'Варианты говорят вслух: пишите словами, как слышится (цифры — словами). Варианты на экране меняются местами случайно. Пар лучше не меньше этапов.' }), pairsBox) : null,
            x.kind === 'quiz' ? h('div', { class: 'card' }, h('h3', { text: 'Вопросы' }), h('div', { class: 'hint', text: 'Ответы на экране — в случайном порядке, нажимают верный. Ошибся — тот же вопрос, ответы перемешаны. Ответы может держать напарник: положите их в ответ кода или QR.' }), pairsBox) : null,
            x.kind === 'slider' ? h('div', { class: 'card' }, h('h3', { text: 'Ползунок' }), h('div', { class: 'hint', text: 'Ползунок падает сам — игрок ведёт пальцем вверх. Этап — продержать его в коридоре N секунд (коридор понемногу ходит); упал до нуля — ошибка. «Тихие падения» — резкие провалы без подсказки.' }),
              h('div', { class: 'grid2' }, nm('Скорость падения (из 100 в секунду)', 'speed'), nm('Ширина коридора (из 100)', 'band')),
              h('div', { class: 'grid2' }, nm('Держать в коридоре, с', 'holdSec'), nm('«Тихие падения», % в секунду', 'silent'))) : null,
            x.kind === 'code' ? h('div', { class: 'card' }, h('h3', { text: 'Код под таймером' }), h('div', { class: 'hint', text: 'Код показывается на N секунд — потом скрывается, его надо ввести. Каждый этап — на сколько-то цифр длиннее.' }),
              h('div', { class: 'grid3' }, nm('Цифр', 'digits'), nm('Показ, с', 'showSec'), nm('+ цифр на этап', 'grow'))) : null,
            x.kind === 'qr' || x.kind === 'qrall' ? h('div', { class: 'card' }, h('h3', { text: 'Загрузка' }), h('div', { class: 'hint', text: 'Пока камера видит QR, идёт загрузка этапа; камера не видит QR — помехи, загрузка стоит. Уровень (у действия) — загрузка дольше.' }),
              h('div', { class: 'grid2' }, nm('Загрузка этапа, с', 'holdSec'), h('div'))) : null,
            SG.gameCo(x) ? qrCoopCard(x) : null,
            x.kind === 'wires' ? h('div', { class: 'card' }, h('h3', { text: 'Провода' }), h('div', { class: 'hint', text: 'Провода случайных цветов; на телефоне напарника — схема: какие перерезать и в каком порядке. Неверный — ошибка. Без напарника схема видна на том же экране.' }),
              h('div', { class: 'grid2' }, nm('Проводов', 'wires'), nm('Перерезать', 'cuts')),
              h('div', { class: 'f' }, h('label', { text: 'Напарник (кому приходит схема)' }), whoEditor(x.partners, ''))) : null,
            x.kind === 'circle' ? h('div', { class: 'card' }, h('h3', { text: 'Круг' }), h('div', { class: 'hint', text: 'По кругу бежит стрелка, её останавливают в подсвеченной зоне. Попал — стрелка разворачивается, зона меньше и в новом месте. Мимо — на этап назад; мимо на нулевом этапе — ошибка, зона больше. «Этапов» — после нулевого, но не больше 3 / 4 / 5 в главах 1 / 2 / 3. «Ошибок до провала»: 0 — без предела. Уровень (у действия) — стрелка быстрее, зона меньше.' }),
              h('div', { class: 'grid2' }, nm('Зона, градусов (10–300)', 'zone'), fld('Оборот стрелки, секунд', x, 'turnSec', { type: 'number', after: function () { x.turnSec = Math.max(0.5, Math.min(20, +x.turnSec || 2)); } })),
              h('div', { class: 'grid2' }, nm('После попадания зона меньше на, %', 'zoneCut'), nm('После промаха на нулевом этапе больше на, %', 'zoneUp')),
              check('Легче после полных провалов подряд: стрелка медленнее, потом зона в полкруга, потом весь круг', x, 'ease')) : null,
            qrCard(x),
            h('div', { class: 'card' }, h('h3', { text: 'Время' + (x.kind === 'voice2' ? ' и кнопки' : '') + ' (0 — нет)' }),
              h('div', { class: 'grid3' }, nm('На этап, с', 'stageSec', 'Например, 4 этапа по 20 с.'), nm('На всю игру, с', 'totalSec', 'Например, 90 с.'),
                x.kind === 'voice2' ? nm('Кнопки через, с', 'buttonsAfter', '0 — только голос; 10 — через 10 с на этапе можно нажать вариант.') : h('div'))),
            h('div', { class: 'card' }, h('h3', { text: 'Итог' }),
              h('div', { class: 'grid2' }, fld('Текст при успехе', x, 'okText', { placeholder: 'УСПЕХ' }), fld('Текст при провале', x, 'failText', { placeholder: 'ПРОВАЛ' })),
              h('div', { class: 'f' }, h('label', { text: 'Действия при успехе' }), actionsEditor(x.okActions, true, SG.gameCo(x))),
              h('div', { class: 'f' }, h('label', { text: x.kind === 'circle' ? 'Действия при промахе на нулевом этапе' : 'Действия при ошибке (каждой)' }), actionsEditor(x.errActions, true)),
              h('div', { class: 'f' }, h('label', { text: 'Действия при провале' }), actionsEditor(x.failActions, true, SG.gameCo(x)))),
            forksCard(x, drawList),
            h('div', { class: 'card' }, h('h3', { text: 'Наблюдение' }),
              check('Другие видят ход игры по тому же коду или QR', x, 'watch'),
              h('div', { class: 'hint', text: 'Пока игра идёт, персонаж, которому код игры не открыт, вводит или сканирует тот же код — и вместо отказа видит её ход: кто играет, этап, помехи, итог. Развилка для него — обычный этап (или «что видят другие» у развилки), последствия исходов он не видит. Когда никто не играет — обычный отказ кода: свой текст задаётся у кода («Нет доступа», например «НУЖЕН ДОПУСК»).' }))];
        } })];
  }

  /* П30 (06, 165, 168): развилки — этап выбора исхода посреди игры или после успеха; у исхода — кому доступен, последствия, свой итог. */
  function forksCard(x, drawList) {
    var g = P.game, box = h('div', { class: 'card mg-forks' });
    function where() {
      var o = [];
      for (var i = 1; i < x.stages; i++) o.push([i, 'после этапа ' + i]);
      o.push([99, 'после успеха (все этапы пройдены)']);
      return o;
    }
    function draw() {
      box.innerHTML = '';
      box.appendChild(h('h3', { text: 'Развилки (' + x.forks.length + ')' }));
      box.appendChild(h('div', { class: 'hint', text: 'Развилка — отдельный этап с выбором исхода. Выбирающий видит тревожное окно и последствия каждого исхода; другие (участники, наблюдатели) — обычный ход игры. Исход выбирается один раз навсегда: при повторе игры — тот же, без окна. Доступен один исход — окна нет. Пока окно открыто, игра, её время и камера на QR стоят.' }));
      x.forks.forEach(function (f, i) {
        if (f.after >= x.stages) f.after = 99;
        var fb = h('div', { class: 'item-ed mg-fork-ed' },
          h('div', { class: 'ih' }, h('b', { text: 'Развилка ' + (i + 1) }), h('span', { class: 'sp' }),
            h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { x.forks.splice(i, 1); changed(); draw(); drawList(); } } })),
          h('div', { class: 'grid2' }, fld('Где', f, 'after', { options: where(), after: function () { f.after = +f.after || 99; } }),
            fld('Время на выбор, с', f, 'sec', { type: 'number', hint: '0 — ждать; вышло — первый доступный исход.', after: function () { f.sec = Math.max(0, Math.round(+f.sec || 0)); } })),
          h('div', { class: 'grid2' }, fld('Заголовок (видит выбирающий)', f, 'title', { placeholder: 'ВЫБОР' }), fld('Пояснение (видит выбирающий)', f, 'text')),
          h('div', { class: 'grid2' }, fld('Что видят другие во время выбора', f, 'watchText', { placeholder: 'ИДЁТ РАБОТА' }),
            fld('Записать выбор в переменную', f, 'var', { placeholder: 'необязательно', list: 'mg-fork-vars', hint: 'Значение — «значение» исхода или его название; можно проверять в «когда» у кодов.' })),
          SG.gameCo(x) ? fld('Вдвоём и больше — кто выбирает', f, 'by', { options: [['lead', 'ведущий (кто запустил); остальные видят «ВЕДУЩИЙ ВЫБИРАЕТ…»'], ['each', 'каждый сам себе, тайно (у каждого свой исход и свои действия)']] }) : null);
        f.branches.forEach(function (b, j) {
          fb.appendChild(h('div', { class: 'item-ed mg-branch' },
            h('div', { class: 'ih' }, h('b', { text: 'Исход ' + (j + 1) + (j === 0 ? ' (по умолчанию)' : '') }), h('span', { class: 'sp' }),
              h('button', { class: 'small danger', text: 'Удалить', on: { click: function () { f.branches.splice(j, 1); changed(); draw(); } } })),
            h('div', { class: 'grid2' }, fld('Кнопка', b, 'name', { placeholder: 'например: ПОДКЛЮЧИТЬ РЕАКТОР' }), fld('К чему приведёт (видит выбирающий)', b, 'hint')),
            h('div', { class: 'grid2' }, x.kind === 'voice2' ? fld('Фраза голосом (пусто — как кнопка)', b, 'voice') : h('div'), fld('Значение для переменной (пусто — кнопка)', b, 'value')),
            h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('label', { text: 'Кому доступен' }), whoEditor(b.who, '')),
              fld('С главы', b, 'chapter', { options: chapterOptions(), after: function () { b.chapter = +b.chapter || 1; } })),
            whenCard(b, true),
            fld('Что видят другие при успехе (пусто — текст успеха)', b, 'otherText'),
            h('div', { class: 'grid2' }, fld('Текст при успехе (пусто — общий)', b, 'okText'), fld('Текст при провале (пусто — общий)', b, 'failText')),
            h('div', { class: 'f' }, h('label', { text: 'Действия при успехе (есть — вместо общих)' }), actionsEditor(b.okActions, true, SG.gameCo(x))),
            h('div', { class: 'f' }, h('label', { text: 'Действия при провале (есть — вместо общих)' }), actionsEditor(b.failActions, true, SG.gameCo(x)))));
        });
        fb.appendChild(h('button', { class: 'small', text: '+ Исход', on: { click: function () { f.branches.push(SG.normFork({ branches: [{}] }).branches[0]); changed(); draw(); } } }));
        box.appendChild(fb);
      });
      box.appendChild(h('datalist', { id: 'mg-fork-vars' }, (g.shared || []).map(function (v) { return h('option', { value: v.name }); })));
      box.appendChild(h('button', { text: '+ Развилка', on: { click: function () {
        x.forks.push(SG.normFork({ after: 99, branches: [{ name: 'ИСХОД 1' }, { name: 'ИСХОД 2' }] })); changed(); draw(); drawList();
      } } }));
    }
    draw();
    return box;
  }
  /* П29 (06, 164, 167): камера на QR — проверка, срыв, какие QR годятся; у других видов — галочка «держать камеру на QR». */
  function qrCard(x) {
    function nm(label, key, hint) { return fld(label, x, key, { type: 'number', hint: hint, after: function () { x[key] = Math.max(0, Math.round(+x[key] || 0)); } }); }
    var own = x.kind === 'qr' || SG.gameCo(x);
    var box = h('div', { class: 'card mg-qrcard' }, h('h3', { text: 'Камера на QR' }),
      own ? null : check('Держать камеру на QR во время игры', x, 'qrHold', function () { render(); }));
    if (!SG.gameQr(x)) return box;
    var ta = h('textarea', { rows: 3, value: x.qrList.join('\n'), placeholder: 'по одному в строке; пусто — любой QR' });
    ta.addEventListener('input', function () { x.qrList = ta.value.split('\n').map(function (q) { return q.trim(); }).filter(Boolean); changed(); });
    box.appendChild(h('div', { class: 'hint', text: 'Камера проверяет QR раз в N секунд. Не увидела — помехи на экране, игра стоит (выбор не принимается, ползунок и загрузка стоят; время — как задано ниже). Нет QR дольше N секунд — провал (и действия провала, например сбой). Чтобы срывами не тянули время, за игру можно быть без QR не больше N секунд всего. Сначала игрок наводит камеру — игра начинается, когда камера увидела QR.' }));
    box.appendChild(h('div', { class: 'grid2' }, nm('Проверка раз в, с', 'qrEvery'), nm('Нет QR дольше, с — провал', 'qrLost')));
    box.appendChild(h('div', { class: 'grid2' }, nm('Всего без QR за игру, с — провал', 'qrLostMax', '0 — без предела.'), nm('Ждать, пока наведут камеру, с', 'joinSec')));
    box.appendChild(h('div', { class: 'grid2' }, fld('Время этапа при помехах', x, 'qrTime', { options: [['stop', 'стоит'], ['run', 'идёт']] }), h('div')));
    box.appendChild(h('div', { class: 'f' }, h('label', { text: 'Какие QR годятся (текст QR)' }), ta));
    return box;
  }
  /* П29: вдвоём и больше — участники и свой QR у каждого, вариантов. */
  function qrCoopCard(x) {
    var g = P.game, qb = h('div', { class: 'mg-qrby' });
    function drawQb() {
      qb.innerHTML = '';
      x.partners.forEach(function (id) {
        var a = SG.byId(g.accounts, id);
        if (!a) return;
        var inp = h('input', { type: 'text', value: x.qrBy[id] || '', placeholder: 'любой из списка ниже' });
        inp.addEventListener('input', function () { var v = inp.value.trim(); if (v) x.qrBy[id] = v; else delete x.qrBy[id]; changed(); });
        qb.appendChild(h('div', { class: 'f' }, h('label', { text: 'QR участника: ' + (a.name || id) }), inp));
      });
    }
    drawQb();
    return h('div', { class: 'card' }, h('h3', { text: 'Вдвоём и больше' }),
      h('div', { class: 'hint', text: 'Каждый держит камеру на своём QR. У ведущего — «НУЖНЫЙ ВАРИАНТ» на цветном фоне и серые варианты, у отвечающего — те же варианты в цветах. Ведущий называет цвет, отвечающий — вариант этого цвета, ведущий его выбирает. Роли — по кругу парами (А спрашивает Б, Б — В, В — А); остальные держат свой QR. Игру запускает один из участников — у остальных она открывается сама.' }),
      h('div', { class: 'f' }, h('label', { text: 'Участники' }), whoEditor(x.partners, 'Кто запустил игру — тоже участник.', drawQb)), qb,
      h('div', { class: 'grid2' }, fld('Вариантов', x, 'coopOpts', { options: [[2, '2 (А, Б)'], [3, '3 (А, Б, В)'], [4, '4 (А, Б, В, Г)']], after: function () { x.coopOpts = +x.coopOpts; } }), h('div')));
  }
  /* П26 (06, 155): вид глитча у жертвы прослушки — список эффектов, у каждого сила и рост. */
  var SPY_FX_HINT = { bits: 'доля букв интерфейса, ставших 0 и 1', typo: 'вероятность, что клавиша напечатает соседнюю букву (не больше 50 %)', vibe: 'чем сильнее, тем чаще и дольше (раз в 20 с → раз в 2 с)',
    ripple: 'размах волны и насыщенность полос по экрану', glitch: 'вероятность за 10 с, что сбой начнётся; кончается вместе с прослушкой' };
  function spyFxEditor(g, sp) {
    var box = h('div', { class: 'f spy-fx' });
    function draw() {
      box.innerHTML = '';
      box.appendChild(h('label', { text: 'Глитчи у жертвы (несколько сразу; ничего — жертва ничего не замечает сама)' }));
      sp.fx.forEach(function (f, i) {
        var kind = h('select', {}, SG.SPY_FX.map(function (o) { return h('option', { value: o[0], text: o[1], selected: f.kind === o[0] }); }));
        kind.addEventListener('change', function () { f.kind = kind.value; changed(); draw(); });
        var gl = null;
        if (f.kind === 'glitch') {
          gl = h('select', {}, [h('option', { value: '', text: '— сбой —' })].concat(g.glitches.map(function (x) { return h('option', { value: x.id, text: x.name, selected: f.glitch === x.id }); })));
          gl.addEventListener('change', function () { f.glitch = gl.value; changed(); });
        }
        function num(key, title) {
          var inp = h('input', { type: 'number', min: 0, value: f[key], title: title, style: 'width:80px !important;flex:0 0 80px' });
          inp.addEventListener('input', function () { f[key] = Math.max(0, +inp.value || 0); changed(); });
          return inp;
        }
        box.appendChild(h('div', { class: 'inline spy-fx-row', style: 'gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0' }, kind, gl,
          h('span', { class: 'sm', text: 'сила, %' }), num('power', 'с какой силы начинается'), h('span', { class: 'sm', text: 'рост, % в мин' }), num('grow', 'на сколько растёт за минуту'),
          h('button', { class: 'small', text: '✕', title: 'убрать эффект', on: { click: function () { sp.fx.splice(i, 1); changed(); render(); } } }),
          h('span', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: SPY_FX_HINT[f.kind] || '' })));
      });
      box.appendChild(h('button', { class: 'small', text: '+ Эффект', on: { click: function () { sp.fx.push({ kind: sp.fx.some(function (f) { return f.kind === 'bits'; }) ? 'vibe' : 'bits', power: 1, grow: 5, glitch: '' }); changed(); render(); } } }));
    }
    draw();
    return box;
  }

  /* П25 (06, 140, 146): шпионаж текстом — программа «Перехват» (функция персонажа «Перехват (шпионаж)»). */
  function evSpy() {
    var g = P.game;
    if (!g.spy) SG.normSpy(g);
    var sp = g.spy;
    function nm(label, key, hint, after) {
      return fld(label, sp, key, { type: 'number', hint: hint, after: function () { sp[key] = Math.max(0, +sp[key] || 0); if (after) after(); } });
    }
    var spies = g.accounts.filter(function (a) { return a.modules.indexOf('spy') >= 0; });
    return [h('p', { class: 'lead', text: 'Шпион открывает программу (вкладка с названием ниже), выбирает, кого слушать, — и речь у телефона жертвы приходит ему текстом (свободное распознавание; фразы кодов подсвечены). При выходе из программы запись стирается. Нужна сеть. Программу персонажу дают в «Аккаунтах» → «Функции приложения» → «Перехват (шпионаж)» (можно скрытой и с главы); код прослушки каждого персонажа — там же, в карточке «Шпионаж».' }),
      h('div', { class: 'card spy-card' }, h('h3', { text: 'Программа шпиона' }),
        h('div', { class: 'hint', text: spies.length ? 'Программа есть у: ' + spies.map(function (a) { return a.name; }).join(', ') + '.' : 'Пока ни у одного персонажа нет функции «Перехват (шпионаж)».' }),
        h('div', { class: 'grid2' }, fld('Название вкладки', sp, 'name', { placeholder: 'ПЕРЕХВАТ' }),
          fld('Как выбирается, кого слушать', sp, 'mode', { options: SG.SPY_MODES, after: function () { render(); } })),
        sp.mode !== 'code' ? h('div', { class: 'f' }, h('label', { text: 'Кого можно слушать (ничего не отмечено — всех, кроме себя)' }), whoEditor(sp.list, '')) : null,
        sp.mode === 'fake' ? h('div', { class: 'hint', text: 'Подменный: кого на самом деле слышно — у каждого персонажа в карточке «Шпионаж» (пусто — случайный другой).' }) : null,
        h('div', { class: 'grid3' }, nm('Сеанс, минут (0 — без предела)', 'maxMin'), nm('Перегрев, минут', 'coolMin', 'Сколько программа недоступна после сеанса.'),
          nm('Блок после прерывания, минут', 'cutCoolMin', 'Жертва прервала прослушку — программа шпиона заблокирована.')),
        check('Показывать недоговорённое (серой строкой)', sp, 'partial'),
        // П28 (06, 166): что слышит шпион (текст, звук, видео) — у каждого персонажа в «Аккаунтах» → «Шпионаж» → «Виды перехвата»
        h('div', { class: 'grid2' }, nm('Подмена: в одном сеансе из … (0 — нет)', 'fakeEvery', 'Слышно не того, кого выбрал (правда — у мастера в журнале).'), nm('Подмена — с главы', 'fakeCh')),
        h('div', { class: 'grid2' }, nm('Задержка звука, с (1–60)', 'soundDelay', 'Звук жертвы доходит до шпиона через столько секунд (если у шпиона открыт вид «звук»).', function () { sp.soundDelay = Math.max(1, Math.min(60, sp.soundDelay || 1)); }),
          fld('Камера «обе»: какая сначала', sp, 'videoCam', { options: [['front', 'передняя (лицо)'], ['back', 'задняя']], hint: 'Для шпионов с камерой «обе» — потом переключает «⇄».' })),
        h('div', { class: 'hint', text: 'Что слышит и видит шпион (текст, звук, видео), с какой главы и какая камера — у персонажа: «Аккаунты» → «Шпионаж» → «Виды перехвата». Открыть или закрыть вид по ходу игры — действие «Вид перехвата» (у кода, фразы, правила) или пульт мастера.' }),
        // П27: ползунок во время шпионажа (06, 151) — узкая полоса на всю высоту сбоку
        h('div', { class: 'grid2' }, check('Ползунок во время шпионажа (вне коридора — помехи)', sp, 'slider', function () { render(); }),
          sp.slider ? fld('Ползунок — с какой стороны', sp, 'sliderSide', { options: [['right', 'справа'], ['left', 'слева']] }) : h('div')),
        sp.slider ? h('div', { class: 'grid3' }, nm('Падает, % в секунду', 'sliderSpeed'), nm('Коридор, % высоты', 'sliderBand'),
          fld('Упал до нуля', sp, 'sliderZero', { options: [['cut', 'обрыв сеанса'], ['glitch', 'сбой у шпиона'], ['expose', 'жертва замечает']] })) : null,
        // П28 (06, 162): установленный ползунок стоит случайное время
        sp.slider ? h('div', { class: 'grid2' }, nm('Поставил — стоит от, с', 'sliderHoldMin', 'Игрок поднял ползунок и отпустил: он стоит случайное время между «от» и «до», потом снова падает. 0 и 0 — без паузы.'),
          nm('до, с', 'sliderHoldMax', '', function () { sp.sliderHoldMax = Math.max(sp.sliderHoldMin, sp.sliderHoldMax); })) : null,
        // П27 (06, 150, 157): сбои при долгом шпионаже
        check('Сбои при долгом сеансе (текст, звук и камера): помехи, потом обрыв', sp, 'fail', function () { render(); }),
        sp.fail ? h('div', { class: 'grid3' }, nm('Дольше, с', 'failA'), nm('шанс, %', 'failPA'), nm('Каждые, с', 'failEvery')) : null,
        sp.fail ? h('div', { class: 'grid3' }, nm('Дольше, с', 'failB'), nm('шанс, %', 'failPB'), nm('Помехи до обрыва, с', 'failNoise', 'Шпион видит «ПОМЕХИ», текст, звук и картинка — в шуме; потом «СИГНАЛ ПОТЕРЯН» и блок программы.')) : null,
        sp.fail ? nm('Блок после обрыва от сбоя, минут (0 — без блока)', 'failCoolMin', 'Сколько программа недоступна после «СИГНАЛ ПОТЕРЯН».') : null,
        h('div', { class: 'hint', text: 'Видео до 24 кадров/с (480×360) — тяжело для сети. Android может не дать камеру в фоне — тогда шпион видит «камера цели недоступна», а снимки идут, когда жертва открывает приложение.' }),
        h('div', { class: 'f' }, h('label', { text: 'Действия при перегреве (этому телефону)' }), actionsEditor(sp.heatActions, true))),
      h('div', { class: 'card' }, h('h3', { text: 'Жертва может заметить' }),
        spyFxEditor(g, sp),
        sp.fx.length ? h('div', { class: 'grid2' }, nm('С какой секунды сеанса', 'glitchFrom'), nm('Не больше, % (буквы и клавиатура)', 'glitchMax')) : null,
        // П28 (06, 161 — Т39-3 А): 0/1 мигают, как при взломе
        sp.fx.some(function (f) { return f.kind === 'bits'; }) ? h('div', { class: 'grid2' }, nm('Буква — 0/1 от, с', 'bitsOnMin'),
          nm('до, с (потом возвращается, меняется другая)', 'bitsOnMax', '', function () { sp.bitsOnMin = Math.max(0.5, sp.bitsOnMin); sp.bitsOnMax = Math.max(sp.bitsOnMin, sp.bitsOnMax); })) : null,
        h('div', { class: 'grid2' }, fld('Код «Проверка линии»', sp, 'checkCode', { hint: 'Ввести во вкладке «КОД» (или QR): окно покажет, идёт ли прослушка. Пусто — только из настроек.' }),
          check('«Проверка линии» в настройках игрока (код настроек)', sp, 'checkSettings')),
        h('div', { class: 'grid3' }, fld('Код прерывания', sp, 'breakCode', { hint: 'В окне проверки или во вкладке «КОД». Пусто — без кода.' }),
          nm('Встряхнуть, раз (0 — нельзя)', 'breakShakes'), nm('Промежуток между встряхиваниями, с', 'breakGap')))];
  }
  /* П25 (06, 141, 148): взлом — шкала «ловли волны» и программа «Взлом (чтение экрана)». */
  function evHack() {
    var g = P.game;
    if (!g.hack || !g.wave) SG.normHack(g);
    var x = g.hack, w = g.wave;
    function nm(obj, label, key, hint) { return fld(label, obj, key, { type: 'number', hint: hint, after: function () { obj[key] = Math.max(0, +obj[key] || 0); } }); }
    var hk = g.accounts.filter(function (a) { return a.modules.indexOf('hack') >= 0; });
    return [h('p', { class: 'lead', text: 'Взломщик ловит волну телефона на шкале (каналы раскладываются случайно при каждом взломе), и экран жертвы открывается у него на весь экран размытым — читается полоса в 2 строки, её двигают пальцем; времени сеанса взломщик не видит — следит за сбоями жертвы. У жертвы эта полоса сначала почти незаметна и проступает со временем, позже начинаются сбои (буквы ненадолго становятся 0 и 1); защита — встряхнуть или код / фраза. Программу дают в «Аккаунтах» → «Взлом (чтение экрана)». Та же шкала — режим «ловля волны» у шпионажа.' }),
      h('div', { class: 'card hack-card' }, h('h3', { text: 'Шкала: ловля волны' }),
        h('div', { class: 'grid3' }, nm(w, 'Каналов на шкале', 'channels'), nm(w, 'Из них настоящих', 'real', 'Телефоны (подпись — «частота» из карточки персонажа).'), nm(w, 'Волн-ловушек', 'trap', 'Остальные — помехи.')),
        h('div', { class: 'grid3' }, nm(w, 'Держать, чтобы поймать, с', 'holdSec', '0 — без поимки: кнопка «ПОДКЛЮЧИТЬ» на канале.'), nm(w, 'Ширина канала (из 100)', 'tol'),
          nm(w, 'Дольше на ловушке — сбой, с', 'trapSec')),
        fld('Сбой ловушки', w, 'trapGlitch', { options: [['', 'встряска экрана']].concat(g.glitches.map(function (q) { return [q.id, q.name]; })) }),
        check('Звук шкалы: шум, музыка, позывные персонажей', w, 'sound'),
        h('div', { class: 'hint', text: 'Музыка на шкале — mp3 из «Медиа» с отметкой «для шкалы» (сейчас: ' + (w.music.length ? w.music.join(', ') : 'нет') + '). Каждый файл — свой канал «FM …», поймать его нельзя.' })),
      h('div', { class: 'card' }, h('h3', { text: 'Программа взлома' }),
        h('div', { class: 'hint', text: hk.length ? 'Программа есть у: ' + hk.map(function (a) { return a.name; }).join(', ') + '.' : 'Пока ни у одного персонажа нет функции «Взлом (чтение экрана)».' }),
        h('div', { class: 'grid2' }, fld('Название вкладки', x, 'name', { placeholder: 'ВЗЛОМ' }), fld('Как выбирается цель', x, 'mode', { options: SG.SPY_MODES.filter(function (m) { return m[0] !== 'fake'; }), after: function () { render(); } })),
        x.mode !== 'code' ? h('div', { class: 'f' }, h('label', { text: 'Кого можно взломать (ничего не отмечено — всех, кроме себя)' }), whoEditor(x.list, '')) : null,
        h('div', { class: 'grid3' }, nm(x, 'Сеанс, минут (0 — без предела)', 'maxMin'), nm(x, 'Перегрев, минут', 'coolMin'), nm(x, 'Полоса, строк', 'strip')),
        check('У взломщика экран монохромный', x, 'spyMono'),
        h('div', { class: 'f' }, h('label', { text: 'Действия при подключении (этому телефону)' }), actionsEditor(x.okActions, true))),
      h('div', { class: 'card' }, h('h3', { text: 'Что видит жертва' }),
        h('div', { class: 'grid3' }, fld('Полоса у жертвы', x, 'look', { options: SG.HACK_LOOK }), nm(x, 'Сила полосы, %', 'power'), nm(x, 'Растёт, % в минуту', 'powerGrow')),
        h('div', { class: 'grid2' }, nm(x, 'Полоса проявляется: от, с', 'stripFrom'), nm(x, 'до, с', 'stripTo')),
        h('div', { class: 'grid2' }, nm(x, 'Сбои начинаются: от, с', 'from'), nm(x, 'до, с (случайно между)', 'to')),
        check('Буквы → 0 и 1', x, 'bits'), h('div', { class: 'grid2' }, nm(x, '0/1: рост, % в минуту', 'bitsGrow'), nm(x, '0/1: не больше, %', 'bitsMax')),
        h('div', { class: 'grid2' }, nm(x, 'Буква — 0/1 от, с', 'bitsOnMin'), nm(x, 'до, с (потом возвращается, меняется другая)', 'bitsOnMax')),
        check('Клавиатура печатает не те буквы', x, 'typo')),
      h('div', { class: 'card' }, h('h3', { text: 'Защита и итог' }),
        h('div', { class: 'grid3' }, nm(x, 'Встряхнуть, раз (0 — нельзя)', 'shakes'), nm(x, 'Промежуток, с', 'gap'), fld('Код или фраза защиты', x, 'defendCode', { hint: 'Ввести во вкладке «КОД» или сказать (словами). Пусто — только встряхнуть.' })),
        h('div', { class: 'grid2' }, fld('Итог защиты', x, 'result', { options: SG.HACK_RESULT }), nm(x, 'Блок взломщика, минут', 'blockMin')),
        h('div', { class: 'grid2' }, nm(x, 'Писк — у скольких телефонов (в руках)', 'beepN'), nm(x, 'Писк, секунд', 'beepSec')),
        check('Первое прерывание взломщика: пищат только другие, потом — и он сам', x, 'turn'),
        nm(x, 'Заслонка: обрыв через, с', 'fwSec')),
      tempEd(g)];
  }
  /* П61 (К10; 06, 894): временный инструмент */
  function tempEd(g) {
    var t = g.temp = SG.normTemp(g.temp);
    return h('div', { class: 'card temp-card' }, h('h3', { text: 'Временный перехват' }), check('Есть', t, 'on', render),
      t.on ? h('div', {}, h('div', { class: 'hint', text: 'Предмет в инвентаре до конца главы. Открывает действие «Временный перехват»; вид меняется по часам главы, у персонажей — со сдвигом.' }),
        h('div', { class: 'grid3' }, fld('Название предмета', t, 'name'), fld('Глава', t, 'ch', { type: 'number' }), fld('Вид меняется раз в … минут', t, 'kindMin', { type: 'number' })),
        h('div', { class: 'grid3' }, fld('Персонажей на шкале', t, 'real', { type: 'number' }), fld('Ложных каналов', t, 'noise', { type: 'number' }), fld('Не открывал … минут — напомнить', t, 'noticeMin', { type: 'number' })),
        fld('Текст напоминания', t, 'noticeText', { placeholder: g.texts.tempNew }),
        h('div', { class: 'f' }, h('label', { text: 'У кого (никто не отмечен — у всех, у кого нет своих программ)' }), whoEditor(t.who, '')),
        SG.tempWho(g).map(function (id) { var a = SG.byId(g.accounts, id); if (!Array.isArray(t.except[id])) t.except[id] = []; return h('div', { class: 'f' }, h('label', { text: (a.name || '?') + ': кого не ловит (никто не отмечен — ловит всех)' }), whoEditor(t.except[id], '', null, 'Никто не отмечен — исключений нет.')); })) : null);
  }
  function evNet() {
    return h('div', { class: 'card' }, h('h3', { text: 'Как устроена сеть игры' }), h('div', { class: 'rich-ed', html: [
      '<p><b>Центр сети</b> — один телефон с приложением (лучше запасной на зарядке, можно телефон мастера). На нём: мастерский код → «Пульт мастера (сеть)» → «Запустить центр на этом телефоне». Появится QR «СЕТЬ».</p>',
      '<p><b>Wi-Fi</b>: все телефоны в одной сети — роутер квартиры или точка доступа телефона (до ~20 устройств). Интернет не нужен.</p>',
      '<p><b>Подключить телефон игрока</b>: на экране входа «СКАНЕР QR» → QR «СЕТЬ» (или в аккаунте: КОД → «СКАНИРОВАТЬ QR»). В шапке появится ● — связь есть.</p>',
      '<p><b>Без связи</b> коды и QR работают как раньше; сообщения уходят, когда связь вернётся. Не работают только коды с ограничениями (ответ «' + SG.esc(P.game.texts.offline) + '») и голосования.</p>',
      '<p><b>Терминал Twine</b> подключится к тому же центру, когда в движке появится сетевой модуль (протокол — docs/06_NETWORK.md в репозитории).</p>',
      '<p><b>Пульт мастера</b>: глава для всех, авария, уведомления, сбои, отсчёт, голосования, переписка, сброс центра. Мастерский телефон видит всю переписку.</p>'].join('') }));
  }
  function evNotices() {
    var g = P.game;
    return [h('p', { class: 'lead', text: 'Шаблоны уведомлений: мастер отправляет их с пульта, их шлют коды и правила; можно поставить на таймер от начала главы. Игрок не может их отключить. На телефоне — окно в приложении и уведомление в шторке Android.' }),
      twoCol({ key: 'notices', items: g.notices, label: function (n) { return n.name || n.title; }, small: function (n) { return n.chapter ? 'гл.' + n.chapter + ' +' + n.minutes + ' мин' : ''; },
        add: function () { var n = { id: SG.uid('n'), name: 'Уведомление', title: 'СООБЩЕНИЕ', text: '', to: [], chapter: 0, minutes: 0 }; g.notices.push(n); return n; },
        form: function (n, drawList) {
          return [moveDel(g.notices, n, null), h('div', { class: 'card' },
            fld('Название (для мастера)', n, 'name', { after: drawList }), fld('Заголовок', n, 'title'), fld('Текст', n, 'text', { area: true, rows: 4 }),
            h('div', { class: 'f' }, h('label', { text: 'Кому (для таймера; с пульта — выбирает мастер)' }), whoEditor(n.to, '')),
            h('div', { class: 'grid2' },
              fld('Автоматически в главе', n, 'chapter', { options: [[0, 'нет, только вручную']].concat(chapterOptions()), after: function () { n.chapter = +n.chapter; drawList(); } }),
              fld('Через минут от начала главы', n, 'minutes', { type: 'number', after: function () { n.minutes = Math.max(0, +n.minutes || 0); drawList(); } })),
            h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Таймер ведёт центр сети: он считает от момента, когда глава пришла на центр (кнопкой мастера).' })),
            evMediaCard(n, drawList)];
        } })];
  }
  function evAlarms() {
    var g = P.game;
    return [h('p', { class: 'lead', text: 'Аварийные режимы: красное оформление, окно на весь экран, сирена (громче беззвучного режима — через будильник), вибрация, мигающий фонарик, помехи в связи. Включаются с пульта, кодом/QR или правилом (событие терминала); выключаются с пульта или кодом.' }),
      twoCol({ key: 'alarms', items: g.alarms, label: function (a) { return a.name; },
        add: function () { var a = { id: SG.uid('r'), name: 'Разгерметизация', title: 'РАЗГЕРМЕТИЗАЦИЯ', text: 'Всем в отсек 3.', red: true, full: true, siren: true, vibrate: true, torch: true, jam: true }; g.alarms.push(a); return a; },
        form: function (a, drawList) {
          return [moveDel(g.alarms, a, null), h('div', { class: 'card' },
            fld('Название (для мастера)', a, 'name', { after: drawList }), fld('Заголовок на экране', a, 'title'), fld('Текст', a, 'text', { area: true, rows: 3 }),
            h('div', { class: 'grid3' }, check('Красное оформление', a, 'red'), check('Окно на весь экран', a, 'full'), check('Сирена', a, 'siren'), fld('Сирена на телефоне, секунд (0 — всё время)', a, 'sirenSec', { type: 'number' }),
              check('Вибрация', a, 'vibrate'), check('Фонарик мигает', a, 'torch'), check('Помехи в связи', a, 'jam')),
            h('div', { class: 'inline' },
              h('button', { text: '+ Код включения', on: { click: function () { var c = newCode(''); c.note = 'авария: ' + a.name; c.actions.push({ type: 'alarm', alarm: a.id, on: true }); ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } }),
              h('button', { text: '+ Код выключения', on: { click: function () { var c = newCode(''); c.note = 'конец аварии'; c.actions.push({ type: 'alarm', on: false }); ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } })))];
        } })];
  }
  /* С3-5: вопросы ассистенту с телефона (SG.normAssist; docs/06, 2е) */
  function assistCardEd() {
    var g = P.game, A = g.assist = SG.normAssist(g.assist), keys = SG.lightKeys(g), known = keys.map(function (k) { return k[0]; });
    function box(k, nm) {
      var c = h('input', { type: 'checkbox', checked: A.hush.indexOf(k) >= 0 });
      c.addEventListener('input', function () { var i = A.hush.indexOf(k); if (c.checked && i < 0) A.hush.push(k); if (!c.checked && i >= 0) A.hush.splice(i, 1); changed(); });
      return h('label', {}, c, nm);
    }
    return h('div', { class: 'card', id: 'assist-ed' }, h('h3', { text: 'Ассистент: вопросы с телефонов' }),
      h('div', { class: 'hint', text: 'Игрок спрашивает голосом или буквами из СВЗ, отвечает вслух ноутбук со «Светом» (ассистент и его записи — там). Фильтр речи на телефонах, пока он говорит, молчит. Чего нет в записях — видно на пульте, ответить можно за него.' }),
      check('Игроки могут спрашивать', A, 'on', function () { render(); }),
      A.on ? h('div', {}, h('div', { class: 'grid2' }, fld('Как он подписан', A, 'name'), fld('Что написано над полем', A, 'hint')),
        h('div', { class: 'grid3' }, fld('С какой главы (0 — и до начала)', A, 'from', { type: 'number' }), fld('Знаков в вопросе', A, 'max', { type: 'number' }), fld('Секунд между вопросами игрока', A, 'pause', { type: 'number' })),
        check('Показывать ответ и буквами — у того, кто спросил', A, 'text'),
        check('Не говорить разом с терминалом: он ждёт конца объявления, объявление — его', A, 'turn'),
        h('div', { class: 'grid3' }, fld('Музыка терминала, пока он говорит, %', A, 'duck', { type: 'number' })),
        /* С4-2 */
        h('h3', { text: 'Что он знает об игре' }),
        check('Рассказывает об игре: цикл, глава, состояние систем, как чинить, общие задания, что объявил терминал', A, 'know', function () { render(); }),
        A.know ? h('div', {}, h('div', { class: 'hint', text: 'Знает только это; остальное центр ему не передаёт. «Как чинить» — у каждой системы выше; какие задания можно называть вслух — поле «Ассистент об этом задании» у самого задания (сейчас таких — ' + (g.tasks || []).filter(function (t) { return SG.assistTask(g, t); }).length + ').' }),
          h('div', { class: 'grid3' }, fld('Работает — процентов', A, 'pctWork', { type: 'number' }), fld('Ремонт не закончен — процентов', A, 'pctRepair', { type: 'number' }), fld('Сломана — процентов', A, 'pctBroken', { type: 'number' })),
          h('div', { class: 'grid3' }, fld('Сломанная теряет за 10 минут, %', A, 'pctDrop', { type: 'number' }), fld('Но не ниже, %', A, 'pctMin', { type: 'number' }), fld('Помнит объявления терминала, минут', A, 'said', { type: 'number' })),
          h('div', { class: 'hint', text: 'Состояние корабля — среднее по открытым системам.' })) : null,
        h('h3', { text: 'Вопрос о своём задании' }),
        h('div', { class: 'hint', text: '«Что мне делать?» с телефона: ответ — буквами, только спросившему. А в комнате (мастер меняет посреди игры — карточка «АССИСТЕНТ» на пульте):' }),
        h('div', { class: 'grid3' }, fld('В комнате', A, 'room', { options: SG.ASSIST_ROOM, after: function () { render(); } }), A.room === 'light' ? fld('Лента горит, секунд', A, 'roomSec', { type: 'number' }) : A.room === 'say' ? fld('Что звучит', A, 'roomSay') : null),
        h('div', { class: 'hint', text: 'Молчит, пока на ленте (вопросы ждут конца сцены):' }),
        h('div', { class: 'checks' }, keys.map(function (k) { return box(k[0], k[1]); }), A.hush.filter(function (k) { return known.indexOf(k) < 0; }).map(function (k) { return box(k, k + ' (нет такого момента)'); }))) : null);
  }
  /* С3-2: свет на игре — что центр сообщает программе «Свет» (SG.normLight; docs/06, 2д) */
  function evLight() {
    var g = P.game, L = g.light = SG.normLight(g.light), names = function () { return [['', '— нет —']].concat((g.shared || []).filter(function (v) { return !v.personal; }).map(function (v) { return [v.name, (v.label || v.name) + ' ($' + v.name + ')']; })); };
    function hint(t) { return h('div', { class: 'hint', text: t }); }
    function conds(list, label, empty) {
      return h('div', { class: 'f' }, h('label', { text: label }), list.length ? null : hint(empty), list.map(function (w, i) {
        return h('div', { class: 'grid3 light-cond' }, fld('Переменная', w, 'var', { options: names() }), fld('Условие', w, 'op', { options: SG.WHEN_OPS }), h('div', {}, fld('Значение', w, 'value'),
          h('button', { class: 'small danger', text: 'Убрать условие', on: { click: function () { list.splice(i, 1); changed(); render(); } } })));
      }), h('div', {}, h('button', { class: 'small', text: '+ Условие', on: { click: function () { list.push({ var: (names()[1] || [''])[0], op: '>=', value: '' }); changed(); render(); } } })));
    }
    function picks(list, opts) {
      return h('div', { class: 'checks' }, opts.map(function (o) {
        var c = h('input', { type: 'checkbox', checked: list.indexOf(o[0]) >= 0 });
        c.addEventListener('input', function () { var i = list.indexOf(o[0]); if (c.checked && i < 0) list.push(o[0]); if (!c.checked && i >= 0) list.splice(i, 1); changed(); });
        return h('label', { class: 'check' }, c, o[1]);
      }));
    }
    var rows = (g.cascade && g.cascade.rows) || [], keyHint = 'Буквы, цифры, знаки _ . : - — такой же ключ у момента в программе «Свет», экран «Игра», «Свет глав».';
    return [h('p', { class: 'lead', text: 'Лентой управляет программа «Свет» на ноутбуке, а центр игры сообщает ей, что происходит: какая глава, что поверх неё, что с системами, сколько сделано. Сообщает он ключ — короткое имя момента; чем светить при этом ключе, настроено в «Свете». Ключ двери (чтобы «Свет» пустили) создаётся на пульте мастера: ЭФФЕКТЫ → СВЕТ.' }),
      h('div', { class: 'card light-card' }, check('Центр сообщает программе «Свет», что происходит', L, 'on', render),
        L.on ? h('div', {}, h('h3', { text: 'Главы' }), h('div', { class: 'grid3' }, g.chapters.map(function (c, i) { return fld(c.name || 'Глава ' + (i + 1), c, 'light', { placeholder: 'ch' + (i + 1) }); })), hint('Пусто — ch1, ch2… ' + keyHint)) : null),
      !L.on ? null : h('div', { class: 'card light-card' }, h('h3', { text: 'Что ещё центр узнаёт сам' }), h('div', { class: 'grid3' }, SG.LIGHT_SRC.map(function (s) { return fld(s[1], L, s[0], { placeholder: 'не сообщать' }); })),
        hint('Пролог, интерлюдия и финал — вместо главы, остальное — поверх неё. Финал — с личного «после» на телефонах, «ожидание решения» — ещё глава. Пусто — центр промолчит, останется свет главы.'),
        g.alarms.length ? h('details', {}, h('summary', { text: 'Свой свет у аварийных режимов' }), hint('Пусто — «' + (L.alarm || 'не сообщать') + '», как у всех. Знак «-» — при этой аварии свет не менять.'), h('div', { class: 'grid3' }, g.alarms.map(function (a) { return fld(a.name || '?', a, 'light', { placeholder: L.alarm }); }))) : null),
      !L.on ? null : h('div', { class: 'card light-card' }, h('h3', { text: 'Свои моменты поверх главы' }), hint('С условиями — горит, пока все условия верны. Без условий — включается действием «Свет (лента)» у кода или правила и с пульта.'),
        L.moments.map(function (m, i) {
          return h('div', { class: 'item-ed light-mom' }, h('div', { class: 'grid2' }, fld('Название', m, 'name'), fld('Ключ', m, 'key', { placeholder: 'failure', hint: keyHint })), conds(m.when, 'Горит, пока (все условия)', 'Условий нет — только действием и с пульта.'),
            m.when.length ? h('div', { class: 'f' }, h('label', { text: 'В каких главах (ничего — во всех)' }), picks(m.chapters, g.chapters.map(function (c, j) { return [j + 1, c.name || 'Глава ' + (j + 1)]; }))) : null,
            h('button', { class: 'small danger', text: 'Убрать момент', on: { click: function () { L.moments.splice(i, 1); changed(); render(); } } }));
        }), h('button', { class: 'small', text: '+ Момент', on: { click: function () { L.moments.push({}); SG.normLight(L); changed(); render(); } } })),
      !L.on ? null : h('div', { class: 'card light-card' }, h('h3', { text: 'Системы — показатели на ленте' }),
        hint('Состояние системы — общая переменная, та же, что у плитки терминала: 0 — не открыта, 1 — требует ремонта, 2 — работает. Работает, но в этой главе с ней есть незакрытые задания, — «ремонтировалась». Пока идёт каскад, состояние берётся из него.'),
        L.systems.length ? null : hint(rows.length ? 'Список пуст: центр берёт строки каскада поломок по порядку — sys1, sys2… Вне каскада их состояние неизвестно.' : 'Список пуст: показателей систем на ленте не будет.'),
        L.systems.map(function (s, i) {
          return h('div', { class: 'item-ed light-sys' }, h('div', { class: 'grid2' }, fld('Название', s, 'name'), fld('Ключ показателя', s, 'key', { placeholder: 'sys' + (i + 1), hint: 'Как в «Свете», «Игра», «Показатели».' })),
            h('div', { class: 'grid2' }, fld('Состояние — общая переменная', s, 'v', { options: names() }), fld('Строка каскада поломок', s, 'row', { options: [['', '— нет —']].concat(rows.map(function (r) { return [r.name, r.name || '?']; })) })),
            (g.tasks || []).length ? h('details', {}, h('summary', { text: 'Связанные задания (' + s.tasks.length + ')' }), picks(s.tasks, g.tasks.map(function (t) { return [t.id, 'гл.' + t.chapter + ' · ' + t.title]; }))) : null,
            conds(s.urgent, 'Срочно — мигает, если сломана и', 'Условий нет — мигает только в каскаде.'),
            fld('Как чинить — словами для ассистента', s, 'fix', { area: true, rows: 2, hint: 'Где, каким прибором, с чего начать, нужен ли второй. Скажет вслух, пока система не исправна. Кодов и ответов мини-игр здесь не пишите.' }),
            h('div', { class: 'inline' }, i ? h('button', { class: 'small', text: 'Выше', on: { click: function () { L.systems.splice(i - 1, 0, L.systems.splice(i, 1)[0]); changed(); render(); } } }) : null,
              h('button', { class: 'small danger', text: 'Убрать систему', on: { click: function () { L.systems.splice(i, 1); changed(); render(); } } })));
        }),
        h('div', { class: 'inline' }, h('button', { class: 'small', text: '+ Система', on: { click: function () { var k = 1; while (L.systems.some(function (s) { return s.key === 'sys' + k; })) k++; L.systems.push({ key: 'sys' + k }); SG.normLight(L); changed(); render(); } } }),
          rows.length && !L.systems.length ? h('button', { class: 'small', text: 'Взять системы каскада (' + rows.length + ')', on: { click: function () { rows.forEach(function (r, j) { L.systems.push({ key: 'sys' + (j + 1), name: r.name, row: r.name }); }); SG.normLight(L); changed(); render(); } } }) : null)),
      !L.on ? null : h('div', { class: 'card light-card' }, h('h3', { text: 'Общий прогресс' }), h('div', { class: 'grid2' },
        fld('Что показывать', L.total, 'by', { options: [['tasks', 'сколько заданий главы закрыто (кроме необязательных)'], ['systems', 'сколько систем работает'], ['var', 'общая переменная'], ['', 'не сообщать']], after: render }), L.total.by ? fld('Ключ показателя', L.total, 'key', { placeholder: 'total' }) : null),
        L.total.by === 'var' ? h('div', { class: 'grid2' }, fld('Переменная', L.total, 'v', { options: names() }), fld('Полная шкала', L.total, 'max', { type: 'number' })) : null,
        hint('Чем выше прогресс, тем меньше «Свет» сбоит и мигает сам по себе. «Не сообщать» — «Свет» посчитает это по системам.')),
      assistCardEd()];
  }
  var FXN = [['noise', 'шум, полосы'], ['shift', 'сдвиг и цветовой сбой'], ['blur', 'размытие'], ['shake', 'дрожь экрана'], ['tunnel', 'туннельное зрение'],
    ['dark', 'темнота'], ['bright', 'засветка'], ['tint', 'красный оттенок'], ['invert', 'негатив'], ['scramble', 'пляшущие буквы'], ['jam', 'помехи в связи'],
    ['bits', 'буквы → 0 и 1 (весь интерфейс)'], ['bitschat', 'буквы → 0 и 1 (только чаты)'], ['typo', 'клавиатура печатает не те буквы']];   // П25 (06, 141)
  function evGlitches() {
    var g = P.game;
    return [h('p', { class: 'lead', text: 'Сбои системы и состояния персонажа (стимулятор, алкоголь, ранение) меняют интерфейс телефона. Запускаются с пульта, кодом, правилом или случайно в выбранных главах. Проходят сами через заданное время; тяжёлые — встряхнуть телефон или ввести код ремонта (действие «Убрать сбой»).' }),
      twoCol({ key: 'glitches', items: g.glitches, label: function (x) { return (x.state ? '◆ ' : '⚠ ') + x.name; }, small: function (x) { return x.every ? 'случайно' : ''; },
        add: function () { var x = { id: SG.uid('g'), name: 'Сбой экрана', kind: 'visual', fx: ['noise', 'shift'], text: '', seconds: 20, fix: 'time', state: false, chapters: [], every: 0, who: [] }; g.glitches.push(x); return x; },
        form: function (x, drawList) {
          var fx = h('div', { class: 'checks' }, FXN.map(function (f) {
            var c = h('input', { type: 'checkbox', checked: x.fx.indexOf(f[0]) >= 0 });
            c.addEventListener('change', function () { var i = x.fx.indexOf(f[0]); if (c.checked && i < 0) x.fx.push(f[0]); if (!c.checked && i >= 0) x.fx.splice(i, 1); changed(); });
            return h('label', {}, c, f[1]);
          }));
          var chs = h('div', { class: 'checks' }, P.game.chapters.map(function (c, i) {
            var cb = h('input', { type: 'checkbox', checked: x.chapters.indexOf(i + 1) >= 0 });
            cb.addEventListener('change', function () { var k = x.chapters.indexOf(i + 1); if (cb.checked && k < 0) x.chapters.push(i + 1); if (!cb.checked && k >= 0) x.chapters.splice(k, 1); changed(); });
            return h('label', {}, cb, c.name);
          }));
          return [moveDel(g.glitches, x, null), h('div', { class: 'card' },
            h('div', { class: 'grid2' }, fld('Название (видно игроку на полосе сверху)', x, 'name', { after: drawList }),
              fld('Что это', x, 'state', { options: [['false', 'сбой системы'], ['true', 'состояние персонажа']], after: function () { x.state = x.state === 'true'; drawList(); } })),
            fld('Вид', x, 'kind', { options: [['visual', 'искажение экрана'], ['scanner', '«сканер не отвечает» (камера не читает QR)'], ['fake', 'ложное уведомление']], after: render }),
            x.kind === 'visual' ? h('div', { class: 'f' }, h('label', { text: 'Эффекты' }), fx) : null,
            x.kind === 'visual' ? h('div', { class: 'grid3 grow-row' }, fld('0/1 и «не те буквы»: в начале, %', x, 'start', { type: 'number', after: function () { x.start = Math.max(0, Math.min(100, +x.start || 0)); } }),
              fld('Растёт, % в минуту', x, 'grow', { type: 'number', after: function () { x.grow = Math.max(0, +x.grow || 0); } }),
              fld('Не больше, %', x, 'max', { type: 'number', after: function () { x.max = Math.max(0, Math.min(100, +x.max || 0)); }, hint: 'Только для эффектов «0 и 1» и «не те буквы».' })) : null,
            fld(x.kind === 'fake' ? 'Текст ложного уведомления' : 'Сообщение при начале (необязательно)', x, 'text', { area: true, rows: 2 }),
            x.kind !== 'fake' ? h('div', { class: 'grid2' },
              fld('Длится, секунд', x, 'seconds', { type: 'number', after: function () { x.seconds = Math.max(0, parseInt(x.seconds, 10) || 0); }, hint: '0 — пока не снимут.' }),
              fld('Как проходит', x, 'fix', { options: [['time', 'сам, по времени'], ['shake', 'встряхнуть телефон (или время)'], ['code', 'код ремонта (или время)'], ['line', '«Проверка линии» в настройках (или время)'], ['say', 'произнести фразу (или время)']], after: render }), x.fix === 'say' ? fld('Фраза', x, 'say', { hint: '{роль} — у каждого имя его персонажа.' }) : null) : null),
            x.kind !== 'fake' ? check('Уведомления ждут, пока сбой не кончится (без срока — не дольше 5 минут)', x, 'hush') : null,
            x.fix === 'shake' || x.fix === 'say' ? h('div', { class: 'card' }, h('h3', { text: 'Игрок снял сам — действия' }), actionsEditor(x.fixActions = x.fixActions || [], true)) : null,
            h('div', { class: 'card' }, h('h3', { text: 'Случайно в игре' }),
              fld('Примерно раз в … минут', x, 'every', { type: 'number', after: function () { x.every = Math.max(0, parseInt(x.every, 10) || 0); drawList(); }, hint: '0 — только с пульта, кодом или правилом.' }),
              h('div', { class: 'f' }, h('label', { text: 'В главах (ничего не отмечено — во всех)' }), chs),
              h('div', { class: 'f' }, h('label', { text: 'У кого' }), whoEditor(x.who, ''))),
            h('div', { class: 'inline' },
              h('button', { text: '+ Код, запускающий это', on: { click: function () { var c = newCode(''); c.note = x.name; c.actions.push({ type: 'glitch', glitch: x.id, to: 'self' }); ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } }),
              h('button', { text: '+ Код ремонта', on: { click: function () { var c = newCode(''); c.note = 'ремонт: ' + x.name; c.actions.push({ type: 'fix', glitch: x.id }); ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } }))];
        } })];
  }
  function evRules() {
    var g = P.game;
    if (!(+g.handsThr > 0)) g.handsThr = 0.08;   // П26: новый проект — порог по умолчанию виден в поле
    return [h('p', { class: 'lead', text: 'Правила выполняет центр сети, даже если телефон мастера в кармане: событие терминала («в терминале X») → действия; начало главы + N минут → действия; каждые N минут → действия; общая переменная стала, например, ≥ 8 → действия. Мастер может выключить автоматику на пульте. В Twine СИГНАЛЫ правила — в окне «События».' }),
      h('div', { class: 'card hands-thr' }, h('h3', { text: 'Датчик «в руках»' }), fld('Порог «в руках», м/с²', g, 'handsThr', { type: 'number', after: function () { g.handsThr = +g.handsThr > 0 ? Math.min(2, +g.handsThr) : 0.08; },
        hint: 'Дрожание между замерами датчика, выше которого телефон считается «в руках» (правило «взяли в руки», адресат «тем, у кого в руках», писк взлома). Обычно 0,08. Подобрать — пульт мастера → «ТЕЛЕФОНЫ» → «В руках — настройка датчика».' })),
      twoCol({ key: 'rules', items: g.rules, label: function (r) { return r.name || r.event || '(правило)'; },
        small: function (r) { return r.on === 'event' ? 'событие' : r.on === 'chapter' ? 'гл.' + r.chapter + ' +' + r.minutes : r.on === 'var' ? '$' + r.var + ' ' + r.op + ' ' + r.value : r.on === 'limit' ? '$' + r.var + ' — предел' : r.on === 'skew' ? 'перекос' + (r.side === 'low' ? ': нижний' : r.side === 'top' ? ': верхний' : '') : r.on === 'dayend' ? 'день завершён' : r.on === 'phone' ? '📱 ' + (SG.PHONE_SENSORS.filter(function (x) { return x[0] === r.sensor; })[0] || ['', '?'])[1].replace(/ \(.*$/, '') : 'каждые ' + r.minutes; },
        add: function () { var r = { id: SG.uid('e'), name: 'Правило', on: 'event', event: '', chapter: 1, minutes: 0, chapters: [], actions: [] }; g.rules.push(r); return r; },
        form: function (r, drawList) {
          var chs = h('div', { class: 'checks' }, P.game.chapters.map(function (c, i) {
            var cb = h('input', { type: 'checkbox', checked: r.chapters.indexOf(i + 1) >= 0 });
            cb.addEventListener('change', function () { var k = r.chapters.indexOf(i + 1); if (cb.checked && k < 0) r.chapters.push(i + 1); if (!cb.checked && k >= 0) r.chapters.splice(k, 1); changed(); });
            return h('label', {}, cb, c.name);
          }));
          return [moveDel(g.rules, r, null), h('div', { class: 'card' },
            fld('Название (для мастера)', r, 'name', { after: drawList }),
            fld('Когда', r, 'on', { options: [['event', 'событие (терминал или код)'], ['chapter', 'через N минут от начала главы'], ['every', 'каждые N минут'], ['var', 'общая переменная (когда условие станет верным)'], ['limit', 'общая переменная упёрлась в предел'], ['skew', 'перекос влияния (задания, Капитан)'], ['dayend', 'день завершён (все нажали «конец дня» или предел главы)'], ['interend', 'интерлюдия окончена'], ['phone', 'на самом телефоне: встряхнули, перевернули, экран… (выполняет телефон)']], after: function () { if (r.on === 'limit') { r.side = r.side || 'max'; r.var = r.var || (g.shared[0] ? g.shared[0].name : ''); } if (r.on === 'phone') { r.sensor = r.sensor || 'shake'; r.seconds = r.seconds || 0; r.every = r.every || 0; r.who = r.who || []; } drawList(); render(); } }),
            // П16 (основа 2): событие телефона — выполняет сам телефон (тому, «кто ввёл» — этому телефону)
            r.on === 'phone' ? h('div', {},
              h('div', { class: 'grid3' },
                fld('Что случилось', r, 'sensor', { options: SG.PHONE_SENSORS, after: function () { drawList(); render(); } }),
                fld('Дольше, с', r, 'seconds', { type: 'number', after: function () { r.seconds = Math.max(0, +r.seconds || 0); }, hint: 'Для «экраном вниз», «заблокирован», «не блокировали»: 0 — сразу.' }),
                fld('Не чаще, чем раз в, с', r, 'every', { type: 'number', after: function () { r.every = Math.max(0, +r.every || 0); }, hint: '0 — каждый раз.' })),
              h('div', { class: 'f' }, h('label', { text: 'На чьих телефонах' }), whoEditor(r.who = r.who || [], 'Пусто — у всех.')),
              fld('Когда работает', r, 'screen', { options: SG.PHONE_SCREEN, hint: 'Правило срабатывает и когда приложение свёрнуто или экран погашен (следит служба Android). Можно ограничить: только при включённом экране или только при выключенном (в кармане).' }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Выполняет сам телефон — и в фоне (служба Android; снимок и QR — пока приложение открыто). «Не в приложении» — экран горит и разблокирован, но игрок свернул приложение или смотрит другое. Действия «тому, кто ввёл код» — этому телефону; «всем» и «выбранным» — через центр. «Выйти на общий экран» — действие «Событие»: его получает терминал.' })) : null,
            r.on === 'limit' ? h('div', { class: 'grid3' },
              fld('Переменная', r, 'var', { options: [['', '—']].concat(g.shared.map(function (v) { return [v.name, (v.label || v.name) + ' ($' + v.name + ')']; })), after: drawList }),
              fld('Предел', r, 'side', { options: [['max', 'наибольший (попытка прибавить сверх)'], ['min', 'наименьший'], ['any', 'любой']], after: drawList }),
              h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Предел задаётся в «Общее» → «Общие переменные». Срабатывает каждый раз, когда кто-то пытается выйти за него (значение остаётся на пределе).' })) : null,
            // П49 (Т80-1 а, Т81-20 б; 06, 348): «перекос есть» и «персонаж стал нижним / верхним»
            r.on === 'skew' ? h('div', { class: 'grid2' },
              fld('Что', r, 'side', { options: [['', 'перекос появился (доля «верхних» выше порога)'], ['low', 'персонаж стал «нижним» при перекосе'], ['top', 'персонаж стал «верхним» при перекосе']], after: function () { drawList(); render(); } }),
              r.side ? fld('Персонаж', r, 'acc', { options: [['', 'любой (у каждого своё)']].concat(g.accounts.map(function (a) { return [a.id, a.name || '?']; })), after: drawList,
                hint: 'Действия «тому, у кого сработало» — этому персонажу (например, поломка, которую чинит только обделённый).' }) : h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Порог и «верхние» — «Задания» → «Назначение и влияние». Считается за текущую главу.' })) : null,
            // П50 (К6-в; 748, 861): все нажали «конец дня» (кроме авторежима) или мастер — «Завершить день за всех»
            r.on === 'dayend' ? h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Срабатывает один раз в главе, когда все персонажи (кроме тех, кто в авторежиме) удержали кнопку конца дня в ЗДН или мастер нажал на пульте «Завершить день за всех», или вышел предел главы. Например: объявление, переход главы.' }) : null,
            r.on === 'var' ? h('div', { class: 'grid3' },
              fld('Переменная', r, 'var', { options: [['', '—']].concat(g.shared.map(function (v) { return [v.name, (v.label || v.name) + ' ($' + v.name + ')']; })), after: drawList }),
              fld('Условие', r, 'op', { options: [['=', '='], ['!=', '≠'], ['>', '>'], ['>=', '≥'], ['<', '<'], ['<=', '≤']], after: drawList }),
              fld('Значение', r, 'value', { after: drawList })) : null,
            r.on === 'event' ? fld('Название события', r, 'event', { placeholder: 'например: reactor_breach', after: drawList, hint: 'Терминал (после доработки движка) или код с действием «Событие» присылают это название.' }) : null,
            r.on === 'chapter' ? fld('Глава', r, 'chapter', { options: chapterOptions(), number: true, after: drawList }) : null,
            r.on === 'interend' ? h('div', { class: 'hint', text: 'Все нажали кнопку интерлюдии, вышло её время или мастер закончил с пульта. «Минут» — подождать ещё столько.' }) : null,
            r.on === 'chapter' || r.on === 'every' || r.on === 'interend' ? fld('Минут', r, 'minutes', { type: 'number', after: function () { r.minutes = Math.max(0, +r.minutes || 0); drawList(); } }) : null,
            r.on !== 'chapter' ? h('div', { class: 'f' }, h('label', { text: 'Только в главах (ничего не отмечено — во всех)' }), chs) : null),
            h('div', { class: 'card' }, h('h3', { text: 'Действия' }), actionsEditor(r.actions, r.on === 'phone', false, r.on === 'skew' && !!r.side))];   // П16: на телефоне — «этому телефону»
        } })];
  }
  function evVotes() {
    var g = P.game;
    return [h('p', { class: 'lead', text: 'Голосования (например, раз в полчаса — за музыку на терминале из открытых альбомов). Игроки голосуют с телефонов по сети; итог видят все голосовавшие, мастер и терминал. Варианты задаются здесь или на пульте; когда у терминала будет сеть, он сможет прислать список открытых альбомов сам.' }),
      twoCol({ key: 'votes', items: g.votes, label: function (v) { return v.name; }, small: function (v) { return v.every ? 'каждые ' + v.every + ' мин' : 'вручную'; },
        add: function () { var v = { id: SG.uid('v'), name: 'Музыка на терминале', title: 'КАКУЮ МУЗЫКУ ВКЛЮЧИТЬ?', options: ['Альбом 1', 'Альбом 2'], seconds: 120, to: [], every: 0, chapters: [], term: 'vote_music' }; g.votes.push(v); return v; },
        form: function (v, drawList) {
          var chs = h('div', { class: 'checks' }, P.game.chapters.map(function (c, i) {
            var cb = h('input', { type: 'checkbox', checked: v.chapters.indexOf(i + 1) >= 0 });
            cb.addEventListener('change', function () { var k = v.chapters.indexOf(i + 1); if (cb.checked && k < 0) v.chapters.push(i + 1); if (!cb.checked && k >= 0) v.chapters.splice(k, 1); changed(); });
            return h('label', {}, cb, c.name);
          }));
          return [moveDel(g.votes, v, null), h('div', { class: 'card' },
            fld('Название (для мастера)', v, 'name', { after: drawList }), fld('Вопрос игрокам', v, 'title'),
            h('div', { class: 'f' }, h('label', { text: 'Варианты' }), textList(v.options, function (i) { return 'Вариант ' + (i + 1); })),
            h('div', { class: 'grid2' },
              fld('Сколько секунд идёт', v, 'seconds', { type: 'number', after: function () { v.seconds = Math.max(15, parseInt(v.seconds, 10) || 120); } }),
              fld('Повторять каждые … минут', v, 'every', { type: 'number', after: function () { v.every = Math.max(0, parseInt(v.every, 10) || 0); drawList(); }, hint: '0 — только с пульта или кодом.' })),
            v.every ? h('div', { class: 'f' }, h('label', { text: 'Повторять только в главах (ничего не отмечено — во всех)' }), chs) : null,
            check('Окно выбора — сразу у всех', v, 'win'), check('Итог — только на терминале', v, 'quiet'),
            fld('Переменная терминала для итога', v, 'term', { hint: 'Терминал получит итог (сетевой модуль движка).' }),
            h('div', { class: 'f' }, h('label', { text: 'Кто голосует' }), whoEditor(v.to, '')))];
        } })];
  }

  function usage(name) {
    var where = [];
    P.game.accounts.forEach(function (a) { if (a.items.some(function (i) { return i.file === name; })) where.push('профиль ' + a.name); });
    P.game.blocks.forEach(function (b) { if (b.items.some(function (i) { return i.file === name; })) where.push(b.title); });
    if (P.game.wave && P.game.wave.music.indexOf(name) >= 0) where.push('шкала');
    // П43: радио телефона и образец «Текста» (поля — из Twine) — не «неиспользуемые»
    var r = P.game.radio;
    if (r && ((r.tx || []).concat(r.jams || []).some(function (t) { return t.file === name; }) || (r.views || []).some(function (v) { return v.noise === name; }))) where.push('радио телефона');
    if (P.game.textSample === name || (P.game.soundCheck || []).indexOf(name) >= 0) where.push('проверка звука');
    if (!where.length && SG.usedFiles(P.game)[name]) where.push('пакет');
    return where;
  }
  function pMedia() {
    var names = Object.keys(P.files).sort();
    var total = totalSize();
    return [h('h1', { text: 'Медиа' }),
      h('p', { class: 'lead', text: 'Картинки и звук, которые входят в пакет. Звук — лучше MP3 64–96 кбит/с: 10 минут займут 5–7 МБ. Весь пакет сейчас: ' + size(total) + '.' }),
      h('div', { class: 'inline', style: 'margin-bottom:12px' },
        h('button', { class: 'main', text: '+ Добавить файлы…', on: { click: function () { pickMedia('any'); } } }),
        h('button', { text: 'Удалить неиспользуемые', disabled: !names.some(function (n) { return !usage(n).length; }), on: { click: function () {
          var un = names.filter(function (n) { return !usage(n).length; });
          if (!confirm('Удалить файлы, которые нигде не используются (' + un.length + ')?')) return;
          un.forEach(function (n) { delete P.files[n]; dropUrl(n); }); changed(); render();
        } } })),
      h('div', { class: 'card', style: 'padding:0' }, names.length ? names.map(function (n) {
        var k = kindOf(n), u = usage(n);
        return h('div', { class: 'media-row' },
          k === 'image' ? h('img', { class: 'th', src: fileUrl(n) }) : h('div', { class: 'th ty', text: k === 'audio' ? '♪' : '?' }),
          h('div', {}, h('div', { text: n }), h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: u.length ? 'где: ' + u.join(', ') : 'нигде не используется' })),
          h('div', { class: 'ty', text: size(P.files[n].size) }),
          k === 'audio' ? h('audio', { controls: true, preload: 'none', src: fileUrl(n), style: 'width:200px;height:32px' }) : h('span'),
          k === 'audio' ? (function () {   // П26 (06, 153): mp3 на шкале ловли волны
            var w = P.game.wave || (SG.normHack(P.game), P.game.wave), cb = h('input', { type: 'checkbox', class: 'for-scale', checked: w.music.indexOf(n) >= 0 });
            cb.addEventListener('change', function () { var i = w.music.indexOf(n); if (cb.checked && i < 0) w.music.push(n); if (!cb.checked && i >= 0) w.music.splice(i, 1); changed(); render(); });
            var mc = h('input', { type: 'number', min: 0, class: 'scale-ch', style: 'width:54px', title: 'только в главе (0 — во всех)', value: w.musicCh[n] || 0 });   // П61
            mc.addEventListener('input', function () { w.musicCh[n] = Math.max(0, parseInt(mc.value, 10) || 0); changed(); });
            return h('span', { style: 'white-space:nowrap' }, h('label', { class: 'sm', title: 'музыка на шкале «ловля волны»' }, cb, ' для шкалы'), w.music.indexOf(n) >= 0 ? h('label', { class: 'sm' }, ' глава ', mc) : null);
          })() : h('span'),
          h('button', { class: 'small danger', text: 'Удалить', on: { click: function () {
            if (u.length && !confirm('Файл используется: ' + u.join(', ') + '. Всё равно удалить?')) return;
            delete P.files[n]; dropUrl(n); changed(); render();
          } } }));
      }) : h('div', { class: 'empty', text: 'Файлов нет' }))];
  }

  function pCheck() {
    var probs = SG.problems(P.game, P.files);
    var total = totalSize();
    if (total > 80 * 1048576) probs.push({ level: 'warn', text: 'Пакет больше 80 МБ (' + size(total) + '): загрузка на телефоны будет долгой.' });
    return [h('h1', { text: 'Проверка' }),
      h('p', { class: 'lead', text: 'Ошибки (красные) лучше исправить до игры. Предупреждения (жёлтые) — то, на что стоит посмотреть.' }),
      probs.length ? probs.map(function (p) { return h('div', { class: 'prob ' + p.level, text: p.text }); })
        : h('p', { class: 'ok', text: 'Ошибок не найдено.' })];
  }

  function allCodes() {
    return SG.allCodes(P.game).filter(function (c) { return SG.norm(c.code); });
  }

  /* ---------- таблица всех кодов ---------- */
  var WHERE = [['', 'приложение'], ['terminal', 'терминал'], ['both', 'оба'], ['prop', 'реквизит'], ['card', 'карточка мастера']];
  var KIND = { master: 'мастер', settings: 'настройки', login: 'вход', chapter: 'глава', code: 'код', spy: 'шпионаж' };
  function whereName(v) { var w = WHERE.filter(function (x) { return x[0] === (v || ''); })[0]; return w ? w[1] : v; }
  function opensText(c) {
    return c.opens.map(function (id) { var b = SG.byId(P.game.blocks, id); return b ? b.title || '?' : '?'; }).join(', ');
  }
  /* Вкладка «Голос» (П-58): общие настройки, кто слушает, все фразы. */
  function pVoice() {
    var g = P.game;
    var V = g.voice || (g.voice = SG.clone(SG.DEFAULT_VOICE));
    var list = g.codes.filter(function (c) { return c.voice; });
    function actText(c) {
      return c.actions.map(function (a) {
        var to = a.to === 'self' || a.to == null ? '' : Array.isArray(a.to) && a.to.length ? ' → ' + whoShort(a.to) : ' → всем';
        var what = a.type === 'glitch' || a.type === 'fix' ? ((SG.byId(g.glitches, a.glitch) || {}).name || (a.type === 'fix' ? 'все' : '?')) : a.type === 'game' ? ((SG.byId(g.games || [], a.game) || {}).name || '?') : a.type === 'light' ? (a.op === 'auto' ? 'по ходу игры' : (SG.lightKeys(g).filter(function (k) { return k[0] === a.key; })[0] || [0, a.key || '?'])[1]) : '';
        return (SG.ACTIONS[a.type] || a.type) + (what ? ' «' + what + '»' : '') + to;
      }).join('; ') || (c.answer || c.opens.length ? 'ответ / блоки' : '—');
    }
    function num(obj, key, after) {
      var inp = h('input', { type: 'number', min: 0, value: obj[key] || 0, style: 'width:70px' });
      inp.addEventListener('input', function () { obj[key] = Math.max(0, parseInt(inp.value, 10) || 0); changed(); if (after) after(); });
      return inp;
    }
    function txt(obj, key, ph) {
      var inp = h('input', { type: 'text', value: obj[key] || '', placeholder: ph || '' });
      inp.addEventListener('input', function () { obj[key] = inp.value; changed(); });
      return inp;
    }
    var conf = h('select', {}, [[0.4, '0,4 — ловит больше, чаще ошибается'], [0.5, '0,5'], [0.6, '0,6 — обычно'], [0.7, '0,7'], [0.8, '0,8 — только чёткая речь']].map(function (o) {
      return h('option', { value: o[0], text: o[1], selected: Math.abs(V.minConf - o[0]) < 0.01 });
    }));
    conf.addEventListener('change', function () { V.minConf = +conf.value; changed(); });
    var sens = h('select', {}, [[0, 'низкая — шумное помещение'], [1, 'обычная'], [2, 'высокая — тихая речь']].map(function (o) {
      return h('option', { value: o[0], text: o[1], selected: (V.sens == null ? 1 : V.sens) === o[0] });
    }));
    sens.addEventListener('change', function () { V.sens = +sens.value; changed(); });
    var accRows = g.accounts.map(function (a) {
      var sl = h('select', {}, SG.VOICE_MODES.map(function (o) { return h('option', { value: o[0], text: o[1], selected: (a.voiceMode || 'off') === o[0] }); }));
      sl.addEventListener('change', function () { setVoiceMode(a, sl.value); changed(); render(); });
      var ch = h('select', {}, chapterOptions().map(function (o) { return h('option', { value: o[0], text: 'с гл. ' + o[0], selected: (a.modChapter.voice || 1) === o[0] }); }));
      ch.addEventListener('change', function () { a.modChapter.voice = +ch.value; changed(); });
      var n = g.codes.filter(function (c) { return c.voice && !c.app && (c.term || SG.allowed(c.who, a.id)); }).length;
      return h('tr', {}, h('td', {}, h('b', { text: a.name || '?' })), h('td', {}, sl), h('td', {}, a.voiceMode && a.voiceMode !== 'off' ? ch : ''),
        h('td', { class: 'sm', text: 'фраз: ' + n }));
    });
    var rows = list.map(function (c) {
      return h('tr', { 'data-id': c.id },
        h('td', {}, txt(c, 'voice', 'фраза')),
        h('td', {}, txt(c, 'code', 'только голосом')),
        h('td', { class: 'sm', text: c.who.length ? whoShort(c.who) : 'все' }),
        h('td', { class: 'sm', text: String(c.chapter) }),
        h('td', {}, num(c, 'voiceMax')),
        h('td', {}, num(c, 'voiceEvery')),
        h('td', { style: 'text-align:center' }, (function () { var b = h('input', { type: 'checkbox', checked: !!c.voiceScreen, title: 'только при включённом экране в приложении' }); b.addEventListener('change', function () { c.voiceScreen = b.checked; changed(); }); return b; })()),
        h('td', { class: 'sm op', text: actText(c), title: actText(c) }),
        h('td', { class: 'sm warn', text: SG.voiceWordHints(g, c.voice).map(function (x) { return '«' + x.word + '»: ' + x.why; }).join('; '), style: 'color:#fc6' }),
        h('td', {}, txt(c, 'comment', 'комментарий')),
        h('td', {}, h('button', { class: 'small', text: '→', title: 'Открыть код полностью', on: { click: function () { ui.sel.codes = c.id; ui.tab = 'codes'; render(); } } })));
    });
    return [h('h1', { text: 'Голос' }),
      h('p', { class: 'lead', text: 'Офлайн-распознавание речи на телефоне (Vosk, малая русская модель, внутри APK). Телефон узнаёт только фразы из этого списка и цифры — всё прочее для него «непонятно». Фраза — это код: у неё те же «кому», «с главы», ответ и действия (вкладка «Коды»).' }),
      h('div', { class: 'card' }, h('h3', { text: 'Общие настройки' }),
        h('div', { class: 'grid2' },
          h('div', { class: 'f' }, h('label', { text: 'Уверенность распознавания' }), conf, h('div', { class: 'hint', text: 'Ниже — фраза срабатывает и при невнятной речи, но чаще «слышится» в разговоре. Видно в режиме мастера на телефоне: «Голос: проверка».' })),
          h('div', { class: 'f' }, h('label', { text: 'Детектор голоса (в фоне)' }), sens, h('div', { class: 'hint', text: 'Распознаватель включается, только когда громкость выше шума. Экономит батарею.' }))),
        check('Цифры голосом: «один два три четыре» — как набранный код (по кнопке — любой код; в фоне — только существующий, неверные молча пропускаются)', V, 'digits'),
        fld('Комментарий', V, 'comment', { placeholder: 'для себя' })),
      h('div', { class: 'card' }, h('h3', { text: 'Кто слушает' }),
        g.accounts.length ? h('table', { class: 'mods' }, h('tbody', {}, accRows)) : h('div', { class: 'hint', text: 'Аккаунтов пока нет.' }),
        g.accounts.length ? h('button', { class: 'small', id: 'voice-all-bg', text: 'Всем — «всегда в фоне»', style: 'margin-top:6px', on: { click: function () { g.accounts.forEach(function (a) { setVoiceMode(a, 'always'); }); changed(); render(); } } }) : null,
        h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:6px', text: 'По умолчанию все телефоны слушают в фоне — и при включённом, и при погашенном экране; все фразы срабатывают в фоне. Фразе, которая должна срабатывать только в приложении, поставьте «Только при экране» (колонка в таблице фраз или карточка кода).' }),
        h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:6px', text: 'выкл — микрофон не слушает (функцию можно включить кодом: действие «Функция приложения» → «Голос»); по кнопке — 🎙 в шапке; при разблокированном экране — в фоне, пока экран включён и разблокирован; всегда в фоне — и с погашенным экраном (значок в шторке).' })),
      h('div', { class: 'card' }, h('h3', { text: 'Фразы (' + list.length + ')' }),
        list.length ? h('table', { class: 'codes voice-table' },
          h('thead', {}, h('tr', {}, ['Фраза', 'Код (напечатать)', 'Кому', 'Гл.', 'Телефонов', 'Пауза, с', 'Только при экране', 'Действия', 'Слова', 'Комментарий', ''].map(function (t) { return h('th', { text: t }); }))),
          h('tbody', {}, rows)) : h('div', { class: 'hint', text: 'Фраз пока нет.' }),
        h('div', { class: 'inline', style: 'margin-top:8px' },
          h('button', { text: '+ Голосовая фраза', on: { click: function () { var c = newCode(''); c.code = ''; c.voice = 'новая фраза'; ui.sel.codes = c.id; ui.tab = 'codes'; changed(); render(); } } })),
        h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:6px', text: 'Телефонов: 0 — срабатывает у всех, кто расслышал; 1 (2…) — у первых, кто спросил центр (соседние телефоны тоже слышат фразу). Пауза — сколько секунд фраза молчит после срабатывания. Длинная фраза важнее короткой: «слава лидеру всем» не сработает как «слава лидеру».' })),
      h('div', { class: 'card' }, h('h3', { text: 'Проверка слов' }),
        fld('Слова, которых модель не знает', V, 'unknown', { area: true, rows: 2,
          placeholder: 'например: стлрт императив',
          hint: 'Перепишите сюда строку «Модель не знает» из окна «Голос: проверка» на телефоне (режим мастера). Такие слова Vosk молча выбрасывает, и фраза не срабатывает. В таблице фраз (колонка «Слова») и в карточке кода появится подсказка, что заменить.' }),
        h('button', { class: 'small', text: 'Обновить подсказки', on: { click: function () { render(); } } })),
      h('div', { class: 'card' }, h('h3', { text: 'Батарея: как замерить' }),
        h('div', { class: 'hint', style: 'white-space:pre-line', text:
          '1. Зарядите телефон до 100 %, закройте другие приложения, яркость — как на игре.\n' +
          '2. Режим мастера на телефоне → «Голос: проверка и замер» → «Начать замер». Телефон раз в 5 минут записывает заряд, режим, экран, сколько минут слушал и сколько распознавал.\n' +
          '3. Проведите 2 часа в одном режиме (выкл, по кнопке, при разблокированном экране, всегда в фоне) — экран так, как будет на игре. Затем — следующий режим.\n' +
          '4. В окне замера — расход «% в час» по каждому режиму. Сравните с «выкл»: разница — цена голоса. Ещё: Настройки Android → Батарея → Использование по приложениям.' }))];
  }

  function pTable() {
    var g = P.game;
    var T = ui.table = ui.table || { q: '', kind: '', sort: '', dir: 1, dups: false };
    var rows = SG.allCodes(g);
    var body = h('tbody');
    var count = h('span', { class: 'hint', style: 'color:var(--dim);font-size:12px' });
    function dupMap() {
      var seen = {};
      SG.allCodes(g).forEach(function (r) { var c = SG.norm(r.code); if (c) seen[c] = (seen[c] || 0) + 1; });
      return seen;
    }
    function mark() {
      var d = dupMap();
      body.querySelectorAll('tr').forEach(function (tr) {
        var inp = tr.querySelector('input.code');
        var c = SG.norm(inp.value);
        tr.classList.toggle('dup', !!c && d[c] > 1);
        tr.classList.toggle('nocode', !c && tr.dataset.kind !== 'chapter' && !tr.dataset.voice);
      });
    }
    function sortKey(r) {
      if (T.sort === 'code') return SG.norm(r.code);
      if (T.sort === 'kind') return ['master', 'settings', 'login', 'chapter', 'code'].indexOf(r.kind);
      if (T.sort === 'chapter') return r.chapter || 0;
      if (T.sort === 'where') return whereName(r.where ? r.obj[r.where] : 'card');
      if (T.sort === 'label') return (r.kind === 'code' ? r.obj.note : r.label).toLowerCase();
      return 0;
    }
    function draw() {
      body.innerHTML = '';
      var d = dupMap();
      var q = T.q.toLowerCase();
      var list = rows.filter(function (r) {
        if (T.kind && r.kind !== T.kind) return false;
        if (T.dups && !(SG.norm(r.code) && d[SG.norm(r.code)] > 1)) return false;
        if (!q) return true;
        var o = r.obj;
        var text = [r.code, r.label, r.comment ? o[r.comment] : '', r.kind === 'code' ? opensText(o) + ' ' + whoShort(o.who) + ' ' + (o.voice || '') : ''].join(' ').toLowerCase();
        return text.indexOf(q) >= 0;
      });
      if (T.sort) list = list.slice().sort(function (a, b) { var x = sortKey(a), y = sortKey(b); return (x > y ? 1 : x < y ? -1 : 0) * T.dir; });
      list.forEach(function (r) { body.appendChild(row(r)); });
      count.textContent = 'Показано ' + list.length + ' из ' + rows.length;
      mark();
    }
    function cellInput(obj, key, cls, ph, after) {
      var inp = h('input', { type: 'text', class: cls, value: obj[key] == null ? '' : obj[key], placeholder: ph || '' });
      inp.addEventListener('input', function () { obj[key] = inp.value; changed(); mark(); if (after) after(inp.value); });
      return inp;
    }
    function row(r) {
      var o = r.obj;
      var code = cellInput(o, r.codeKey, 'code', r.kind === 'chapter' ? 'нет кода' : '', function (v) { r.code = v; });
      var gen = h('button', { class: 'small', text: '⟳', title: 'Случайный неповторяющийся код', on: { click: function () {
        o[r.codeKey] = randomCode(r.kind === 'master' ? 8 : r.kind === 'login' ? 6 : r.kind === 'chapter' ? 5 : 4);
        code.value = o[r.codeKey]; r.code = code.value; changed(); mark();
      } } });
      var label;
      if (r.kind === 'code') {
        label = cellInput(o, 'note', 'note', 'заметка для мастера', function (v) { r.label = v; });
        if (r.app) label = h('div', {}, label, h('span', { class: 'tag g', text: r.group }));
        if (o.voice) label = h('div', {}, label, h('span', { class: 'tag', text: '🎙 ' + o.voice, title: 'фраза голосом' }));
      } else label = h('span', { class: 'lbl', text: r.label });
      var chap;
      if (r.kind === 'code') {
        chap = h('select', {}, chapterOptions().map(function (op) { return h('option', { value: op[0], text: String(op[0]), title: op[1], selected: o.chapter === op[0] }); }));
        chap.addEventListener('change', function () { o.chapter = +chap.value; r.chapter = o.chapter; changed(); });
      } else chap = h('span', { class: 'sm', text: r.kind === 'chapter' ? String(r.chapter) : '—' });
      var where;
      if (r.where) {
        where = h('select', {}, WHERE.map(function (w) { return h('option', { value: w[0], text: w[1], selected: (o[r.where] || '') === w[0] }); }));
        where.addEventListener('change', function () { o[r.where] = where.value; changed(); });
      } else where = h('span', { class: 'sm', text: 'карточка мастера' });
      var who = r.kind === 'code' ? (o.who.length ? whoShort(o.who) : 'все') : r.kind === 'login' ? (o.profession || '') : '';
      var opens = r.kind === 'code' ? opensText(o) + (o.answer ? (o.opens.length ? ' + ответ' : 'ответ') : '') : '';
      var go = { master: 'general', settings: 'general', login: 'accounts', chapter: 'chapters', code: 'codes' }[r.kind];
      var tr = h('tr', { 'data-kind': r.kind, 'data-key': r.key, 'data-voice': r.kind === 'code' && o.voice ? '1' : '' },
        h('td', { class: 'k', text: KIND[r.kind] }),
        h('td', { class: 'cc' }, h('div', { class: 'inline' }, code, gen)),
        h('td', {}, label),
        h('td', { class: 'sm', text: who, title: who }),
        h('td', { class: 'sm op', text: opens, title: opens }),
        h('td', {}, chap),
        h('td', {}, where),
        h('td', {}, cellInput(o, r.comment, 'cm', 'комментарий')),
        h('td', {}, h('button', { class: 'small', text: '→', title: 'Открыть полностью', on: { click: function () {
          if (r.kind !== 'master' && r.kind !== 'settings') ui.sel[go] = o.id;
          ui.tab = go; render();
        } } })));
      return tr;
    }
    var search = h('input', { type: 'search', placeholder: 'Поиск: код, заметка, комментарий, блок, персонаж…', value: T.q, style: 'flex:1' });
    search.addEventListener('input', function () { T.q = search.value; draw(); });
    var kind = h('select', {}, [['', 'все типы'], ['code', 'коды игры'], ['login', 'входы'], ['chapter', 'главы'], ['master', 'мастер'], ['settings', 'настройки']].map(function (k) {
      return h('option', { value: k[0], text: k[1], selected: T.kind === k[0] });
    }));
    kind.addEventListener('change', function () { T.kind = kind.value; draw(); });
    var dups = h('input', { type: 'checkbox', checked: T.dups });
    dups.addEventListener('change', function () { T.dups = dups.checked; draw(); });
    function th(text, key) {
      var el = h('th', { text: text + (T.sort === key ? (T.dir > 0 ? ' ▲' : ' ▼') : ''), class: key ? 'sortable' : '' });
      if (key) el.addEventListener('click', function () {
        if (T.sort === key) T.dir = -T.dir; else { T.sort = key; T.dir = 1; }
        render();
      });
      return el;
    }
    draw();
    return [h('h1', { text: 'Таблица кодов' }),
      h('p', { class: 'lead', text: 'Все коды пакета в одном окне: мастерский, входы в аккаунты, переходы глав и коды игры. Код, заметку, главу, «где вводится» и комментарий можно менять прямо здесь. Повторяющиеся коды подсвечены красным. Комментарий и «где вводится» видит только мастер.' }),
      h('div', { class: 'inline', style: 'margin-bottom:10px;flex-wrap:wrap' }, search, kind,
        h('label', { class: 'inline', style: 'color:var(--dim);font-size:12px;cursor:pointer' }, dups, 'только повторы'),
        h('button', { text: '+ Новый код', on: { click: function () { newCode(); changed(); T.q = ''; T.kind = ''; T.dups = false; render(); } } }),
        h('button', { text: 'Сохранить таблицу (CSV для Excel)…', on: { click: saveCsv } }),
        h('button', { text: 'Печать (A4, по главам)…', on: { click: printTable } })),
      h('div', { style: 'margin-bottom:6px' }, count),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'codes' },
        h('thead', {}, h('tr', {}, th('Тип', 'kind'), th('Код', 'code'), th('Заметка / что это', 'label'), h('th', { text: 'Кому' }),
          h('th', { text: 'Открывает' }), th('Гл.', 'chapter'), th('Где вводится', 'where'), h('th', { text: 'Комментарий' }), h('th'))),
        body))];
  }
  /* Справочник мастера для печати: коды по главам (К3). */
  function printTable() {
    var g = P.game;
    var rows = SG.allCodes(g).filter(function (r) { return SG.norm(r.code); });
    var byCh = {};
    rows.forEach(function (r) { var c = r.kind === 'code' || r.kind === 'chapter' ? r.chapter || 1 : 0; (byCh[c] = byCh[c] || []).push(r); });
    var html = ['<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Коды — ' + SG.esc(g.title) + '</title><style>',
      'body{font:11pt Arial,sans-serif;margin:12mm}h1{font-size:16pt;margin:0 0 4mm}h2{font-size:13pt;margin:6mm 0 2mm;border-bottom:1px solid #000}',
      'table{width:100%;border-collapse:collapse}td,th{border:1px solid #888;padding:3px 5px;vertical-align:top;text-align:left}th{background:#eee}',
      'td.c{font:bold 12pt Consolas,monospace;white-space:nowrap}tr{page-break-inside:avoid}@page{size:A4;margin:10mm}</style></head><body>',
      '<h1>' + SG.esc(g.title) + ' — коды (пакет v' + SG.esc(String(g.version)) + ')</h1>'];
    Object.keys(byCh).sort(function (a, b) { return a - b; }).forEach(function (c) {
      html.push('<h2>' + (c === '0' ? 'Мастер и входы' : SG.esc(g.chapters[c - 1] ? g.chapters[c - 1].name : 'Глава ' + c)) + '</h2>');
      html.push('<table><tr><th>Код</th><th>Тип</th><th>Что это</th><th>Кому</th><th>Открывает / ответ</th><th>Где</th><th>Комментарий</th></tr>');
      byCh[c].forEach(function (r) {
        var o = r.obj;
        html.push('<tr><td class="c">' + SG.esc(r.code) + '</td><td>' + KIND[r.kind] + (r.app ? '<br>' + SG.esc(r.group) : '') + '</td><td>' + SG.esc(r.kind === 'code' ? o.note : r.label) +
          '</td><td>' + SG.esc(r.kind === 'code' ? (o.who.length ? whoShort(o.who) : 'все') : r.kind === 'login' ? o.profession : '') +
          '</td><td>' + SG.esc(r.kind === 'code' ? [opensText(o), o.answer].filter(Boolean).join(' · ') : '') +
          '</td><td>' + SG.esc(r.where ? whereName(o[r.where]) : 'карточка мастера') + '</td><td>' + SG.esc(o[r.comment] || '') + '</td></tr>');
      });
      html.push('</table>');
    });
    html.push('<script>window.onload=function(){window.print()}<\/script></body></html>');
    var w = window.open('', '_blank');
    if (!w) { alert('Браузер не дал открыть окно печати. Разрешите всплывающие окна для этого файла.'); return; }
    w.document.write(html.join(''));
    w.document.close();
  }
  function csvCell(v) {
    v = String(v == null ? '' : v);
    return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function tableCsv() {
    var g = P.game;
    var lines = [['Тип', 'Код', 'Заметка / что это', 'Кому', 'Открывает', 'Ответ', 'Глава', 'Где вводится', 'Комментарий']];
    SG.allCodes(g).forEach(function (r) {
      var o = r.obj;
      lines.push([KIND[r.kind], r.code, r.kind === 'code' ? (r.app ? '[' + r.group + '] ' : '') + o.note : r.label,
        r.kind === 'code' ? (o.who.length ? whoShort(o.who) : 'все') : r.kind === 'login' ? o.profession : '',
        r.kind === 'code' ? opensText(o) : '', r.kind === 'code' ? o.answer : '',
        r.chapter || '', r.where ? whereName(o[r.where]) : 'карточка мастера', o[r.comment] || '']);
    });
    // Excel в русской Windows ждёт «;» и BOM, чтобы понять UTF-8
    return '\ufeff' + lines.map(function (l) { return l.map(csvCell).join(';'); }).join('\r\n') + '\r\n';
  }
  function saveCsv() {
    var blob = new Blob([tableCsv()], { type: 'text/csv' });
    saveBlob(blob, 'Коды-' + (P.game.title || 'signaly').replace(/[\\/:*?"<>|]+/g, '_') + '-v' + P.game.version + '.csv', 'Таблица CSV', 'text/csv', '.csv');
  }

  /* QR на холсте: схема цветов, размер, подпись. Возвращает canvas. */
  var QR_SCHEMES = [
    ['gb', 'Зелёный на чёрном (как терминал)', '#030803', '#33ff66'],
    ['bg', 'Чёрный на зелёном', '#33ff66', '#031003'],
    ['bw', 'Чёрный на белом (для печати)', '#ffffff', '#000000'],
    ['custom', 'Свои цвета', '', '']
  ];
  function qrColors(Q) {
    var sch = QR_SCHEMES.filter(function (x) { return x[0] === Q.scheme; })[0] || QR_SCHEMES[0];
    return sch[0] === 'custom' ? { bg: Q.bg, fg: Q.fg } : { bg: sch[2], fg: sch[3] };
  }
  function qrCanvas(text, Q, caption) {
    var q = window.qrcode(0, 'M');
    q.addData(String(text));
    q.make();
    var n = q.getModuleCount(), quiet = 4;
    var cell = Math.max(2, Math.floor(Q.size / (n + quiet * 2)));
    var side = Math.max(Q.size, cell * (n + quiet * 2));
    var off = Math.floor((side - cell * n) / 2);
    var capH = caption ? Math.round(side * 0.14) : 0;
    var c = document.createElement('canvas');
    c.width = side;
    c.height = side + capH;
    var x = c.getContext('2d');
    var col = qrColors(Q);
    x.fillStyle = col.bg;
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = col.fg;
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) {
      if (q.isDark(r, k)) x.fillRect(off + k * cell, off + r * cell, cell, cell);
    }
    if (caption) {
      var fs = Math.round(capH * 0.55);
      x.font = 'bold ' + fs + 'px Consolas, "Courier New", monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      while (x.measureText(caption).width > side * 0.92 && fs > 8) { fs--; x.font = 'bold ' + fs + 'px Consolas, "Courier New", monospace'; }
      x.fillText(caption, side / 2, side + capH * 0.35);
    }
    return c;
  }
  function jpgBlob(canvas) {
    return new Promise(function (ok) { canvas.toBlob(ok, 'image/jpeg', 0.95); });
  }
  function saveBlob(blob, name, desc, mime, extn) {
    if (window.showSaveFilePicker) {
      var acc = {}; acc[mime] = [extn];
      return window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept: acc }] })
        .then(function (hd) { return hd.createWritable(); })
        .then(function (w) { return w.write(blob).then(function () { return w.close(); }); })
        .catch(function (e) { if (!e || e.name !== 'AbortError') alert('Не удалось сохранить: ' + e.message); });
    }
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    return Promise.resolve();
  }
  function qrFileName(code, label) {
    return ('QR-' + code + (label ? '-' + label : '')).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.jpg';
  }
  function captionOf(Q, code, label) {
    if (Q.caption === 'code') return String(code);
    if (Q.caption === 'label') return label || String(code);
    if (Q.caption === 'own') return Q.ownText || '';
    return '';
  }
  function pQr() {
    var list = allCodes();
    var Q = ui.qr;
    if (!Q.scheme) Object.assign(Q, { scheme: 'gb', bg: '#030803', fg: '#33ff66', size: 512, caption: 'none', ownText: '', text: '' });
    if (!Q.picked) { Q.picked = {}; list.forEach(function (c) { if (c.group !== 'Мастер' && c.kind !== 'badge') Q.picked[c.key] = true; }); }   // П49: бейджи — отдельно, по галочке

    // настройки вида — общие для одиночного и для всех кодов
    var preview = h('div', { class: 'qr-prev' });
    function draw() {
      preview.innerHTML = '';
      var t = SG.norm(Q.text) ? Q.text.trim() : '';
      if (!t) { preview.appendChild(h('div', { class: 'hint', text: 'Введите код — здесь появится QR.' })); return; }
      var cv = qrCanvas(t, Q, captionOf(Q, t, ''));
      cv.className = 'qr-canvas';
      preview.appendChild(cv);
    }
    var scheme = h('select', {}, QR_SCHEMES.map(function (s) { return h('option', { value: s[0], text: s[1], selected: Q.scheme === s[0] }); }));
    var custom = h('span', { class: 'inline', style: Q.scheme === 'custom' ? '' : 'display:none' });
    ['bg', 'fg'].forEach(function (k) {
      var inp = h('input', { type: 'color', value: Q[k], title: k === 'bg' ? 'Фон' : 'Узор' });
      inp.addEventListener('input', function () { Q[k] = inp.value; draw(); });
      custom.appendChild(h('label', { class: 'inline', style: 'color:var(--dim);font-size:12px' }, inp, k === 'bg' ? 'фон' : 'узор'));
    });
    scheme.addEventListener('change', function () {
      Q.scheme = scheme.value;
      custom.style.display = Q.scheme === 'custom' ? '' : 'none';
      draw();
    });
    var sizeSel = h('select', {}, [[256, '256 точек'], [512, '512 точек'], [1024, '1024 точки']].map(function (s) {
      return h('option', { value: s[0], text: s[1], selected: Q.size === s[0] });
    }));
    sizeSel.addEventListener('change', function () { Q.size = +sizeSel.value; draw(); });
    var own = h('input', { type: 'text', value: Q.ownText, placeholder: 'текст подписи', style: Q.caption === 'own' ? '' : 'display:none' });
    own.addEventListener('input', function () { Q.ownText = own.value; draw(); });
    var cap = h('select', {}, [['none', 'без подписи'], ['code', 'сам код'], ['label', 'заметка мастера (для кодов игры)'], ['own', 'свой текст']].map(function (s) {
      return h('option', { value: s[0], text: s[1], selected: Q.caption === s[0] });
    }));
    cap.addEventListener('change', function () { Q.caption = cap.value; own.style.display = Q.caption === 'own' ? '' : 'none'; draw(); });
    var codeIn = h('input', { type: 'text', value: Q.text, placeholder: 'например 4242', style: 'font-family:Consolas,monospace;font-size:18px;width:220px' });
    codeIn.addEventListener('input', function () { Q.text = codeIn.value; draw(); });
    draw();

    var single = h('div', { class: 'card' }, h('h3', { text: 'Перевести код в QR' }),
      h('div', { class: 'two', style: 'gap:24px' },
        h('div', { style: 'flex:1' },
          h('div', { class: 'f' }, h('label', { text: 'Код' }), codeIn),
          h('div', { class: 'f' }, h('label', { text: 'Цвета' }), h('div', { class: 'inline' }, scheme, custom)),
          h('div', { class: 'grid2' },
            h('div', { class: 'f' }, h('label', { text: 'Размер картинки' }), sizeSel),
            h('div', { class: 'f' }, h('label', { text: 'Подпись под кодом' }), cap, own)),
          h('button', { class: 'main', text: 'Сохранить JPG…', on: { click: function () {
            var t = (Q.text || '').trim();
            if (!SG.norm(t)) { alert('Сначала введите код.'); return; }
            jpgBlob(qrCanvas(t, Q, captionOf(Q, t, ''))).then(function (b) { return saveBlob(b, qrFileName(t), 'Картинка JPG', 'image/jpeg', '.jpg'); });
          } } }),
          h('p', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:10px',
            text: 'Зелёный на чёрном — светлый узор на тёмном фоне: приложение «Сигналы» его читает, а обычные сканеры телефонов иногда нет. Для печати надёжнее «чёрный на белом» или «чёрный на зелёном». С экрана терминала коды сканируются; если плохо — увеличьте размер на экране и уменьшите яркость.' })),
        preview));

    // коды игры
    var groups = {};
    list.forEach(function (c) { (groups[c.group] = groups[c.group] || []).push(c); });
    var rows = Object.keys(groups).map(function (gname) {
      var all = h('input', { type: 'checkbox', checked: groups[gname].every(function (c) { return Q.picked[c.key]; }) });
      all.addEventListener('change', function () { groups[gname].forEach(function (c) { Q.picked[c.key] = all.checked; }); render(); });
      return h('div', { class: 'card' }, h('label', { style: 'display:flex;gap:6px;font-weight:600;color:var(--acc);margin-bottom:6px' }, all, gname),
        groups[gname].map(function (c) {
          var b = h('input', { type: 'checkbox', checked: !!Q.picked[c.key] });
          b.addEventListener('change', function () { Q.picked[c.key] = b.checked; });
          return h('div', { class: 'qr-row' }, b,
            h('span', { class: 'qr-code', text: c.code }), h('span', { class: 'nm', text: c.label }),
            h('button', { class: 'small', text: 'Показать', on: { click: function () { Q.text = c.code; render(); $('panel').scrollTop = 0; } } }),
            h('button', { class: 'small', text: 'JPG', on: { click: function () {
              jpgBlob(qrCanvas(c.code, Q, captionOf(Q, c.code, c.label))).then(function (bl) { return saveBlob(bl, qrFileName(c.code, c.label), 'Картинка JPG', 'image/jpeg', '.jpg'); });
            } } }));
        }));
    });
    var zipBtn = h('button', { text: 'Сохранить отмеченные в JPG (архив .zip)…', on: { click: function () {
      var pick = list.filter(function (c) { return Q.picked[c.key]; });
      if (!pick.length) { alert('Ничего не отмечено.'); return; }
      var zip = new window.JSZip();
      var used = {};
      Promise.all(pick.map(function (c) {
        return jpgBlob(qrCanvas(c.code, Q, captionOf(Q, c.code, c.label))).then(function (b) {
          var n = qrFileName(c.code, c.label), i = 2;
          while (used[n]) n = n.replace(/( \(\d+\))?\.jpg$/, ' (' + (i++) + ').jpg');
          used[n] = 1;
          zip.file(n, b);
        });
      })).then(function () { return zip.generateAsync({ type: 'blob' }); })
        .then(function (b) { return saveBlob(b, 'QR-' + (P.game.title || 'signaly').replace(/[\\/:*?"<>|]+/g, '_') + '.zip', 'Архив ZIP', 'application/zip', '.zip'); });
    } } });
    return [h('h1', { text: 'QR-коды' }),
      h('p', { class: 'lead', text: 'В QR записан сам код — тот же, что вводится руками. Картинку JPG можно вставить в терминал Twine (игроки сканируют с экрана) или напечатать и наклеить на реквизит.' }),
      single,
      h('h3', { style: 'margin:18px 0 8px;font-size:15px', text: 'Коды игры' }),
      h('p', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin:0 0 10px', text: 'Цвета, размер и подпись — как выбраны выше.' }),
      list.length ? [h('div', { style: 'margin-bottom:12px' }, zipBtn), rows] : h('div', { class: 'empty', text: 'Кодов пока нет' })];
  }

  /* ---------- SSTV: картинка → звук ---------- */
  function loadImage(blob) {
    return new Promise(function (ok, fail) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { fail(new Error('картинка не читается')); };
      im.src = URL.createObjectURL(blob);
    });
  }
  function pSstv() {
    var S = window.SGSSTV;
    var V = ui.sstv = ui.sstv || { file: '', mode: 'Robot 36', rate: 22050, fit: 'cover', result: null, label: '', code: '', codeRes: null };
    var imgs = Object.keys(P.files).sort().filter(function (n) { return kindOf(n) === 'image'; });
    var out = h('div', { class: 'sstv-out' });
    var srcCanvas = h('canvas', { class: 'sstv-cv', width: 320, height: 240 });
    var info = h('div', { class: 'hint', style: 'color:var(--dim);font-size:12px' });
    function md() { return S.mode(V.mode); }
    function drawSource() {
      var m = md();
      srcCanvas.width = m.width; srcCanvas.height = m.height;
      var x = srcCanvas.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, m.width, m.height);
      info.textContent = m.name + ': ' + m.width + '×' + m.height + ', звук ' + Math.round(S.duration(m)) + ' с.';
      if (!V.file || !P.files[V.file]) return Promise.resolve(false);
      return loadImage(P.files[V.file]).then(function (im) {
        var sw = im.naturalWidth, sh = im.naturalHeight, k;
        if (V.fit === 'stretch') x.drawImage(im, 0, 0, m.width, m.height);
        else {
          k = V.fit === 'cover' ? Math.max(m.width / sw, m.height / sh) : Math.min(m.width / sw, m.height / sh);
          x.drawImage(im, (m.width - sw * k) / 2, (m.height - sh * k) / 2, sw * k, sh * k);
        }
        return true;
      });
    }
    function make() {
      var m = md();
      out.innerHTML = '';
      drawSource().then(function (has) {
        if (!has) { alert('Сначала выберите картинку.'); return; }
        out.appendChild(h('div', { class: 'hint', text: 'Кодирую…' }));
        setTimeout(function () {
          var rgba = srcCanvas.getContext('2d').getImageData(0, 0, m.width, m.height).data;
          var snd = S.encode(m, rgba, m.width, m.height, V.rate, 0.5);
          var label = (V.label || '').trim();
          if (label && window.SGModem) {
            // метка перед картинкой: код звуком, пауза, затем SSTV (Д2)
            var mk = window.SGModem.encode(label, V.rate, 0.6), gap = Math.round(V.rate * 0.4);
            var both = new Float32Array(mk.length + gap + snd.length);
            both.set(mk); both.set(snd, mk.length + gap);
            snd = both;
          }
          var wav = new Blob([S.wav(snd, V.rate)], { type: 'audio/wav' });
          // самопроверка: тот же декодер, что в телефоне, на чистом звуке
          var got = null, heard = null;
          var d = new S.Decoder(V.rate, { onDone: function (img) { got = img; } });
          var md = window.SGModem ? new window.SGModem.Decoder(V.rate, function (c) { heard = c; }) : null;
          for (var i = 0; i < snd.length; i += 8192) { d.push(snd.subarray(i, i + 8192)); if (md) md.push(snd.subarray(i, i + 8192)); }
          var base = (V.file.replace(/\.[^.]+$/, '') || 'signal') + ' ' + m.name.replace(/\s+/g, '') + (label ? ' метка ' + label : '');
          V.result = { wav: wav, name: base.replace(/[\\/:*?"<>|]+/g, '_') + '.wav', got: got, label: label, heard: heard };
          showResult();
        }, 30);
      });
    }
    function showResult() {
      var r = V.result;
      out.innerHTML = '';
      if (!r) return;
      var check = h('canvas', { class: 'sstv-cv' });
      if (r.got) {
        check.width = r.got.width; check.height = r.got.rows;
        check.getContext('2d').putImageData(new ImageData(r.got.rgba.slice(0, r.got.width * r.got.rows * 4), r.got.width, r.got.rows), 0, 0);
      }
      out.appendChild(h('div', { class: 'two', style: 'gap:16px;align-items:flex-start' },
        h('div', {}, h('div', { class: 'f' }, h('label', { text: 'Так её примет телефон (чистый звук)' }), check)),
        h('div', { style: 'flex:1' },
          h('p', { text: r.name + ' — ' + size(r.wav.size) + (r.got ? ', проверка: ' + r.got.mode + ', ' + r.got.rows + ' строк' : ', ПРОВЕРКА НЕ ПРОШЛА') +
            (r.label ? (r.heard === r.label ? ', метка «' + r.heard + '» слышна' : ', МЕТКА НЕ РАСПОЗНАНА') : '') }),
          h('audio', { controls: true, src: URL.createObjectURL(r.wav), style: 'width:100%;margin-bottom:10px' }),
          h('div', { class: 'inline' },
            h('button', { class: 'main', text: 'Сохранить WAV…', on: { click: function () { saveBlob(r.wav, r.name, 'Звук WAV', 'audio/wav', '.wav'); } } }),
            h('button', { text: 'Добавить звук в медиа пакета', on: { click: function () {
              var n = safeName(r.name);
              P.files[n] = new File([r.wav], n, { type: 'audio/wav' });
              changed(); renderNav();
              alert('Звук «' + n + '» добавлен во вкладку «Медиа». Его можно вставить в блок как звук.');
            } } })),
          h('p', { class: 'hint', style: 'color:var(--dim);font-size:12px;margin-top:12px', text:
            'Этот звук — для терминала Twine (радио с декодером или обычный трек), колонки или реквизита. На телефонах игроков приёма SSTV нет (слишком зависит от телефона и шума). Показать на экране терминала заданную картинку — доработка движка (Д5, в очереди движка).' }))));
    }
    var fileSel = h('select', {}, h('option', { value: '', text: '— картинка из медиа пакета —' }),
      imgs.map(function (n) { return h('option', { value: n, text: n, selected: V.file === n }); }));
    fileSel.addEventListener('change', function () { V.file = fileSel.value; V.result = null; drawSource(); showResult(); });
    var modeSel = h('select', {}, S.MODES.map(function (m) {
      return h('option', { value: m.name, text: m.name + ' — ' + Math.round(S.duration(m)) + ' с, ' + m.width + '×' + m.height, selected: V.mode === m.name });
    }));
    modeSel.addEventListener('change', function () { V.mode = modeSel.value; V.result = null; drawSource(); showResult(); });
    var fitSel = h('select', {}, [['cover', 'заполнить кадр (обрезать края)'], ['contain', 'вписать целиком (поля)'], ['stretch', 'растянуть']].map(function (o) {
      return h('option', { value: o[0], text: o[1], selected: V.fit === o[0] });
    }));
    fitSel.addEventListener('change', function () { V.fit = fitSel.value; V.result = null; drawSource(); showResult(); });
    var rateSel = h('select', {}, [[22050, '22 050 Гц (меньше файл)'], [44100, '44 100 Гц'], [48000, '48 000 Гц']].map(function (o) {
      return h('option', { value: o[0], text: o[1], selected: V.rate === o[0] });
    }));
    rateSel.addEventListener('change', function () { V.rate = +rateSel.value; V.result = null; showResult(); });
    drawSource();
    showResult();
    return [h('h1', { text: 'SSTV' }),
      h('p', { class: 'lead', text: 'Картинка → звук SSTV. Звук ставится в терминал или в блок; телефон с функцией «Приём SSTV» (вкладка «Аккаунты» → «Функции приложения») набирает картинку из звука через микрофон, строку за строкой, как Robot36.' }),
      h('div', { class: 'card' }, h('h3', { text: 'Картинка' }),
        h('div', { class: 'two', style: 'gap:18px;align-items:flex-start' },
          h('div', { style: 'flex:1' },
            h('div', { class: 'f' }, h('label', { text: 'Файл' }), h('div', { class: 'inline' }, fileSel,
              h('button', { text: 'Загрузить новую…', on: { click: function () {
                pickMedia('image', function (name) { V.file = name; V.result = null; render(); });
              } } }))),
            h('div', { class: 'grid2' },
              h('div', { class: 'f' }, h('label', { text: 'Режим SSTV' }), modeSel),
              h('div', { class: 'f' }, h('label', { text: 'Как уложить в кадр' }), fitSel)),
            h('div', { class: 'grid2' },
              h('div', { class: 'f' }, h('label', { text: 'Частота звука' }), rateSel),
              fld('Метка перед картинкой (код, необязательно)', V, 'label', { placeholder: 'например 7301', hint: 'Код из «Кодов»: сработает у принявшего картинку.' })),
            h('button', { class: 'main', text: 'Сделать звук', on: { click: make } })),
          h('div', {}, h('div', { class: 'f' }, h('label', { text: 'Кадр передачи' }), srcCanvas, info)))),
      h('div', { class: 'card' }, h('h3', { text: 'Звук' }), out),
      codeSoundCard()];
  }

  /* Код звуком (М1): терминал «пищит» кодом, телефоны рядом с функцией «Приём сигналов» его получают. */
  function codeSoundCard() {
    var V = ui.sstv;
    var res = h('div', {});
    function show() {
      res.innerHTML = '';
      var r = V.codeRes;
      if (!r) return;
      res.appendChild(h('p', { text: r.name + ' — ' + size(r.wav.size) + ', ' + r.secs.toFixed(1) + ' с' + (r.heard === r.code ? ', проверка: код слышен' : ', ПРОВЕРКА НЕ ПРОШЛА') }));
      res.appendChild(h('audio', { controls: true, src: URL.createObjectURL(r.wav), style: 'width:100%;margin-bottom:8px' }));
      res.appendChild(h('div', { class: 'inline' },
        h('button', { class: 'main', text: 'Сохранить WAV…', on: { click: function () { saveBlob(r.wav, r.name, 'Звук WAV', 'audio/wav', '.wav'); } } }),
        h('button', { text: 'Добавить звук в медиа пакета', on: { click: function () {
          var n = safeName(r.name); P.files[n] = new File([r.wav], n, { type: 'audio/wav' }); changed(); renderNav(); alert('Звук «' + n + '» добавлен во вкладку «Медиа».');
        } } })));
    }
    function make() {
      var code = (V.code || '').trim();
      if (!code) { alert('Введите код.'); return; }
      var rate = 44100;
      var snd = window.SGModem.encode(code, rate, 0.7);
      var lead = new Float32Array(Math.round(rate * 0.3));
      var all = new Float32Array(lead.length * 2 + snd.length);
      all.set(snd, lead.length);
      var heard = null;
      var d = new window.SGModem.Decoder(rate, function (c) { heard = c; });
      d.push(all);
      V.codeRes = { code: code, heard: heard, secs: all.length / rate, wav: new Blob([window.SGSSTV.wav(all, rate)], { type: 'audio/wav' }), name: ('Код ' + code).replace(/[\\/:*?"<>|]+/g, '_') + '.wav' };
      show();
    }
    show();
    return h('div', { class: 'card' }, h('h3', { text: 'Код звуком' }),
      h('p', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Короткий писк (1–3 с), в котором записан код. На телефонах приёма звука нет: звук пригодится для терминала или реквизита как «передача данных» на слух.' }),
      h('div', { class: 'inline', style: 'margin-bottom:10px' }, (function () {
        var inp = h('input', { type: 'text', value: V.code || '', placeholder: 'код, например 4242', style: 'font-family:Consolas,monospace;font-size:16px;max-width:240px' });
        inp.addEventListener('input', function () { V.code = inp.value; });
        return inp;
      })(), h('button', { class: 'main', text: 'Сделать звук кода', on: { click: make } })),
      res);
  }

  /* ---------- предпросмотр ---------- */
  var frame = null, frameReady = false;
  function pPreview() {
    var g = P.game, V = ui.pv;
    if (V.account && !SG.byId(g.accounts, V.account)) V.account = '';
    if (V.chapter == null || V.chapter > g.chapters.length) V.chapter = 1;
    var acc = h('select', {}, h('option', { value: '', text: '— экран входа —' }), g.accounts.map(function (a) {
      return h('option', { value: a.id, text: a.name + (a.profession ? ' — ' + a.profession : ''), selected: V.account === a.id });
    }));
    var ch = h('select', {}, g.chapters.map(function (c, i) { return h('option', { value: i + 1, text: c.name, selected: V.chapter === i + 1 }); }));
    var all = h('input', { type: 'checkbox', checked: !!V.all });
    acc.addEventListener('change', function () { V.account = acc.value; send(); });
    ch.addEventListener('change', function () { V.chapter = +ch.value; send(); });
    all.addEventListener('change', function () { V.all = all.checked; send(); });
    frameReady = false;
    frame = h('iframe', { name: 'sg-preview', allow: 'camera; autoplay' });
    if (window.SG_PLAYER_HTML) frame.srcdoc = window.SG_PLAYER_HTML;
    else frame.src = window.SG_PLAYER_URL;
    return [h('h1', { text: 'Предпросмотр' }),
      h('p', { class: 'lead', text: 'Так приложение выглядит на телефоне. Здесь можно вводить коды и смотреть блоки; ничего не сохраняется. Сканер работает с веб-камерой компьютера, если она есть.' }),
      h('div', { class: 'two' },
        h('div', { class: 'phone' }, frame),
        h('div', { class: 'card', style: 'width:320px' },
          h('div', { class: 'f' }, h('label', { text: 'Аккаунт' }), acc),
          h('div', { class: 'f' }, h('label', { text: 'Глава' }), ch),
          h('label', { class: 'f row' }, all, 'Открыть все блоки (посмотреть содержимое)'),
          h('button', { text: 'Обновить с начала', on: { click: send } }),
          h('p', { class: 'hint', style: 'color:var(--dim);font-size:12px', text: 'Мастерский код в предпросмотре тоже работает.' })))];
  }
  function send() {
    if (!frame || !frameReady) return;
    var V = ui.pv;
    SG.writePack(P.game, P.files, true).then(function (blob) { return blob.arrayBuffer(); }).then(function (buf) {
      frame.contentWindow.postMessage({ type: 'sg-pack', data: buf, account: V.account || null, chapter: V.chapter || 1, unlockAll: !!V.all }, '*');
    });
  }
  window.addEventListener('message', function (ev) {
    if (ev.data && ev.data.type === 'sg-preview-ready' && frame && ev.source === frame.contentWindow) { frameReady = true; send(); }
  });

  /* ---------- файл пакета ---------- */
  function fileName() {
    return (P.game.title || 'signaly').replace(/[\\/:*?"<>|]+/g, '_') + '-v' + P.game.version + '.sgpack';
  }
  function savePack() {
    var probs = SG.problems(P.game, P.files).filter(function (p) { return p.level === 'error'; });
    if (probs.length && !confirm('В пакете есть ошибки (' + probs.length + '), например:\n' + probs[0].text + '\n\nВсё равно сохранить?')) return;
    var old = P.game.version;
    P.game.version = (parseInt(old, 10) || 0) + 1;
    var name = fileName();
    SG.writePack(P.game, P.files, false).then(function (blob) { return putFile(blob, name); }).then(function () {
      dirty = false;
      changed();
      status('пакет сохранён: ' + name);
      render();
    }).catch(function (e) {
      P.game.version = old;
      if (e && e.name === 'AbortError') return;
      alert('Не удалось сохранить: ' + e.message);
    });
  }
  function putFile(blob, name) {
    if (window.showSaveFilePicker) {
      return window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Пакет игры СИГНАЛЫ', accept: { 'application/zip': ['.sgpack'] } }] })
        .then(function (hd) { return hd.createWritable(); })
        .then(function (w) { return w.write(blob).then(function () { return w.close(); }); });
    }
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function openPack(file) {
    SG.readPack(file).then(function (p) {
      Object.keys(urls).forEach(dropUrl);
      P = { game: p.game, files: p.files };
      ui.sel = {}; ui.qr.picked = null;
      changed();
      render();
      status('открыт пакет ' + file.name);
    }).catch(function (e) { alert('Не удалось открыть пакет: ' + e.message); });
  }
  $('a-save').addEventListener('click', savePack);
  $('a-open').addEventListener('click', function () {
    if (dirty && !confirm('Открыть другой пакет? Несохранённый в файл черновик будет заменён.')) return;
    $('open-file').click();
  });
  $('open-file').addEventListener('change', function () {
    var f = $('open-file').files[0];
    $('open-file').value = '';
    if (f) openPack(f);
  });
  $('a-new').addEventListener('click', function () {
    if (!confirm('Начать новый пакет? Текущий черновик будет заменён (сохранённые файлы .sgpack не пострадают).')) return;
    Object.keys(urls).forEach(dropUrl);
    P = { game: SG.newGame(), files: {} };
    ui.sel = {}; ui.qr.picked = null; ui.tab = 'general';
    changed();
    render();
  });
  window.addEventListener('beforeunload', function () {
    clearTimeout(saveTimer);
    idbPut('project', { game: P.game, files: P.files });
  });

  // для проверок
  window.sgEditor = { sstv: function () { return ui.sstv; }, tableCsv: tableCsv, printTable: printTable, project: function () { return P; }, render: render, setTab: function (t) { ui.tab = t; render(); } };

  idbGet('project').then(function (saved) {
    if (saved && saved.game) {
      P = { game: SG.normalize(saved.game), files: saved.files || {} };
      status('открыт черновик из браузера');
    } else status('новый пакет');
    render();
  }).catch(function () { render(); });
})();
