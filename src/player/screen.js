/* СИГНАЛЫ — ЦУ-2: экраны телефонов на пульте мастера (docs/06, раздел 2в). Только просмотр.
   Снимки экрана в приложении запрещены (guard.js) и для этого не нужны: телефон по просьбе пульта сам описывает свою страницу —
   прямоугольники и строки текста с их местом (P.snap; раньше жил в hack.js, взлом берёт его отсюда), пульт рисует это у себя.
   Картинка из пакета уходит названием файла (пакет на пульте тот же); камера, видео, снимки игрока и набранный пароль — не уходят.
   Просит только пульт и только пока смотрит: маленькие окна — раз в 4 с, крупное — раз в секунду; следующая просьба — после ответа,
   экран не изменился — вместо копии «то же», связь слабая — реже (P.scrRate). Просьбу и копию центр передаёт только между пультом
   и телефоном: другому игроку копия не попадёт.
   P.screens — окна пульта: grid(куда, по щелчку), big(кто, куда), close(); рисуют их over.js (телефон мастера) и desk.js (ноутбук). */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet;
  function esc(t) { return SG.esc(String(t == null ? '' : t)); }

  /* ---------- снимок раскладки (П27) ----------
     {w, h, bg, C: цвета, F: шрифты, items: ['b', x, y, ширина, высота, фон, рамка, толщины, скругление] | ['t', x, y, ширина, высота, текст, цвет, размер, жирность, шрифт]
      | ['i', x, y, ширина, высота, файл пакета, вписать] | ['g', x, y, ширина, высота, фигуры значка SVG]}. Порядок — как рисует браузер: слои выше — позже; то, что закрыто целиком, не уходит.
     o.master — для пульта: картинки пакета, значки, подписи камеры и видео, экран взлома целиком. */
  var SHAPE = { path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'], rect: ['x', 'y', 'width', 'height', 'rx'], polyline: ['points'], polygon: ['points'] };
  var rg = document.createRange(), cv = document.createElement('canvas').getContext('2d');
  P.snap = function (o) {
    o = o || {};
    var W = window.innerWidth, H = window.innerHeight, out = [];
    function clear(c) { return !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c); }
    function solid(c) { return /^rgb\(/.test(c); }
    function cut(r, k) { var x0 = Math.max(r.left, k[0]), y0 = Math.max(r.top, k[1]), x1 = Math.min(r.right, k[2]), y1 = Math.min(r.bottom, k[3]); return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null; }
    function R(v) { return Math.round(v * 10) / 10; }
    function tt(s, t) { return s.textTransform === 'uppercase' ? t.toUpperCase() : s.textTransform === 'lowercase' ? t.toLowerCase() : t; }
    function line(x0, y0, x1, y1, t, s, k) {
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (cy < k[1] || cy > k[3] || x1 <= x0 || y1 <= y0 || x0 > k[2]) return;
      if (x1 > k[2] + 2 && x0 >= k[0] - 2) { t = t.slice(0, Math.max(1, Math.floor(t.length * (k[2] - x0) / (x1 - x0)) - 1)) + '…'; x1 = k[2]; }   // строка обрезана краем (ellipsis)
      else if (cx < k[0] || cx > k[2]) return;
      out.push(['t', R(x0), R(y0), R(x1 - x0), R(y1 - y0), tt(s, t), s.color, R(parseFloat(s.fontSize) || 14), s.fontWeight, s.fontFamily]);
    }
    function text(tn, s, k) {
      var txt = tn.nodeValue;
      if (!txt || !/\S/.test(txt)) return;
      var re = /\S+/g, m, L = null;
      while ((m = re.exec(txt)) && out.length < 2000) {
        rg.setStart(tn, m.index); rg.setEnd(tn, m.index + m[0].length);
        var r = rg.getClientRects()[0];
        if (!r || !r.width) continue;
        if (L && Math.abs(r.top - L[1]) < r.height / 2 && r.left >= L[2] - 2) { L[2] = Math.max(L[2], r.right); L[3] = Math.max(L[3], r.bottom); L[4] += ' ' + m[0]; }
        else { if (L) line(L[0], L[1], L[2], L[3], L[4], s, k); L = [r.left, r.top, r.right, r.bottom, m[0]]; }
      }
      if (L) line(L[0], L[1], L[2], L[3], L[4], s, k);
    }
    /* значок SVG — фигурами: место и размер — из матрицы на экране, цвета — вычисленные */
    function vec(el, r, k) {
      var l = [];
      Array.prototype.slice.call(el.querySelectorAll('path,circle,ellipse,line,rect,polyline,polygon,text'), 0, 150).forEach(function (n) {
        var t = n.tagName.toLowerCase(), s = getComputedStyle(n), M = n.getScreenCTM && n.getScreenCTM();
        if (!M || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return;
        if (t === 'text') { if (n.firstChild) text(n.firstChild, { color: s.fill, fontSize: s.fontSize, fontWeight: s.fontWeight, fontFamily: s.fontFamily }, k); return; }
        l.push([t, SHAPE[t].map(function (a) { return n.getAttribute(a) || ''; }), clear(s.fill) || s.fill === 'none' ? '' : s.fill, clear(s.stroke) || s.stroke === 'none' ? '' : s.stroke, parseFloat(s.strokeWidth) || 0,
          [M.a, M.b, M.c, M.d, M.e - r.left, M.f - r.top].map(function (x) { return Math.round(x * 1000) / 1000; })]);
      });
      if (l.length) out.push(['g', R(r.left), R(r.top), R(r.width), R(r.height), l]);
    }
    function label(t, v, s) {   // подпись посередине: «КАМЕРА», «ВИДЕО»
      var fs = 13, w;
      cv.font = fs + 'px sans-serif';
      w = cv.measureText(t).width;
      if (w > v[2] - v[0] || v[3] - v[1] < 18) return;
      var x = (v[0] + v[2] - w) / 2, y = (v[1] + v[3]) / 2 - 8;
      out.push(['t', R(x), R(y), R(w), 16, t, 'rgb(220, 220, 230)', fs, '400', 'sans-serif']);
    }
    function mediaName(el, t) {
      if (t === 'VIDEO') return el.srcObject ? 'КАМЕРА' : 'ВИДЕО' + (el.duration > 0 && isFinite(el.duration) ? ' ' + clock(el.currentTime) + ' / ' + clock(el.duration) : '');
      if (t === 'CANVAS') return el.closest('#tab-photo,#camlay,#scanlay') ? 'КАМЕРА' : '';
      return t === 'IMG' ? (/^data:/.test(el.src) ? 'СНИМОК' : 'КАРТИНКА') : '';
    }
    function clock(x) { x = Math.floor(x || 0); return Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2); }
    /* дети — в порядке, в котором их рисует браузер: слой с большим z-index — позже. Кто целиком за краем экрана (длинная переписка,
       низ документа), не разбирается вовсе — это почти всё время снимка */
    function kids(el, k) {
      var l = [], z = false, n, i = 0;
      for (n = el.firstChild; n; n = n.nextSibling, i++) {
        if (n.nodeType === 3) { l.push({ n: n, z: 0, i: i }); continue; }
        if (n.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|AUDIO|LINK|META)$/.test(n.tagName) || skip(n)) continue;
        var r = n.getBoundingClientRect();
        if (r.height > 0 && (r.bottom < k[1] - 1 || r.top > k[3] + 1)) continue;
        var s = getComputedStyle(n);
        if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') continue;
        var zi = s.position !== 'static' ? parseInt(s.zIndex, 10) || 0 : 0;
        if (zi) z = true;
        l.push({ n: n, s: s, r: r, z: zi, i: i });
      }
      return z ? l.sort(function (a, b) { return a.z - b.z || a.i - b.i; }) : l;
    }
    function skip(el) { var id = el.id; return id === 'hk-own' || id === 'spy-ripple' || id === 'fx' || (o.master ? el.className === 'hk-l hk-clear' : id === 'hklay'); }
    function walk(el, s, r, k, full) {
      if (out.length > 2000) return;
      var t = el.tagName;
      if (s.position === 'fixed') k = [0, 0, W, H];
      if (+s.opacity < 1) full = false;
      var v = cut(r, k), media = /^(IMG|VIDEO|CANVAS|IFRAME|svg)$/.test(t);
      if (v) {
        var bc = [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor], bi = '';
        var bw = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(function (x, i) { return clear(bc[i]) ? 0 : Math.round(parseFloat(x) || 0); });
        for (var i = 0; i < 4; i++) if (bw[i]) { bi = bc[i]; break; }
        var pic = o.master && t === 'IMG' && P.mediaName ? P.mediaName(el.src) : '';
        var svg = o.master && t === 'svg';
        var bg = pic || svg ? '' : media ? 'rgba(60,60,80,.85)' : s.backgroundColor, gr = o.master && !media ? s.backgroundImage : 'none';
        // непрозрачное во весь экран — всё, что под ним, не видно и не нужно
        if (full && !media && solid(bg) && v[0] <= 0 && v[1] <= 0 && v[2] >= W && v[3] >= H) out.length = 0;
        if (gr !== 'none' && gr.length < 400 && /gradient/.test(gr) && !/url|repeating/.test(gr)) bg = clear(bg) ? gr : gr + ', ' + bg;   // провод, полоса, кнопка с переходом цвета
        if (pic) out.push(['i', R(r.left), R(r.top), R(r.width), R(r.height), pic, s.objectFit === 'cover' ? 1 : s.objectFit === 'contain' ? 2 : 0]);
        else if (svg) vec(el, r, k);
        else if (!clear(bg) || bi) out.push(['b', R(v[0]), R(v[1]), R(v[2] - v[0]), R(v[3] - v[1]), clear(bg) ? '' : bg, bi, bi ? bw : 0, Math.round(parseFloat(s.borderTopLeftRadius) || 0)]);
      }
      if (media) { if (v && o.master && !pic) { var nm = mediaName(el, t); if (nm) label(nm, v, s); } return; }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t)) {
        var ty = t === 'INPUT' ? el.type : '';
        if (/^(checkbox|radio|range|color|file)$/.test(ty)) { if (v && el.checked) out.push(['b', R(r.left + 3), R(r.top + 3), R(Math.max(2, r.width - 6)), R(Math.max(2, r.height - 6)), s.color, '', 0, ty === 'radio' ? 8 : 0]); return; }
        var val = t === 'SELECT' ? (el.options[el.selectedIndex] || {}).text : ty === 'password' ? el.value.replace(/[\s\S]/g, '•') || el.placeholder : el.value || el.placeholder;
        if (v && val) {
          cv.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
          var fs = parseFloat(s.fontSize) || 14, x0 = r.left + (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.borderLeftWidth) || 0), y0 = r.top + (r.height - fs * 1.2) / 2;
          val = String(val).split('\n')[0];
          line(x0, y0, Math.min(r.right - 2, x0 + cv.measureText(val).width), y0 + fs * 1.2, val, s, k);
        }
        return;
      }
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { if (!v) return; k = v; }
      kids(el, k).forEach(function (x) { if (x.s) walk(x.n, x.s, x.r, k, full); else text(x.n, s, k); });
    }
    var b = document.body;
    walk(b, getComputedStyle(b), b.getBoundingClientRect(), [0, 0, W, H], true);
    // цвета и шрифты — списками: в строках они повторяются
    var C = [], F = [], cm = {}, fm = {};
    function ci(c) { if (!c) return -1; if (!(c in cm)) { cm[c] = C.length; C.push(c); } return cm[c]; }
    function fi(f) { f = String(f || '').replace(/"/g, "'").slice(0, 80); if (!(f in fm)) { fm[f] = F.length; F.push(f); } return fm[f]; }
    out.forEach(function (it) {
      if (it[0] === 'b') { it[5] = ci(it[5]); it[6] = ci(it[6]); while (it.length > 6 && !it[it.length - 1]) it.pop(); if (it.length === 7 && it[6] < 0) it.pop(); }
      else if (it[0] === 't') { it[6] = ci(it[6]); it[9] = fi(it[9]); }
      else if (it[0] === 'g') it[5].forEach(function (x) { x[2] = ci(x[2]); x[3] = ci(x[3]); });
    });
    var bg = getComputedStyle(b).backgroundColor;
    if (clear(bg)) bg = getComputedStyle(document.documentElement).backgroundColor;
    return { items: out, C: C, F: F, bg: clear(bg) ? '#000' : bg, w: W, h: H };
  };

  /* ---------- рисование копии ----------
     Копия пришла по сети: в стиль идут только числа, цвет и название шрифта. */
  function N(v) { return Math.round((+v || 0) * 10) / 10; }
  function col(c) { return /^[#\w(),.\s%\/-]{1,460}$/.test(c || '') && !/url|image/i.test(c) ? c : 'transparent'; }
  function fam(f) { return /^[\w\s,'.-]{1,90}$/.test(f || '') ? f : 'inherit'; }
  function one(it, f) {
    var C = f.C || [], pos = 'left:' + N(it[1]) + 'px;top:' + N(it[2]) + 'px;', box = 'width:' + N(it[3]) + 'px;height:' + N(it[4]) + 'px;';
    if (it[0] === 'b') {
      var st = pos + box;
      if (it[5] >= 0) st += 'background:' + col(C[it[5]]) + ';';
      if (it[6] >= 0) st += 'border-style:solid;border-color:' + col(C[it[6]]) + ';border-width:' + (it[7] || [1, 1, 1, 1]).map(N).join('px ') + 'px;';
      if (it[8]) st += 'border-radius:' + N(it[8]) + 'px;';
      return '<i class="hk-b" style="' + esc(st) + '"></i>';
    }
    if (it[0] === 'i') {
      var u = P.mediaUrl(String(it[5]));
      return u ? '<img class="hk-b" alt="" src="' + esc(u) + '" style="' + esc(pos + box + 'object-fit:' + ['fill', 'cover', 'contain'][+it[6] || 0]) + '">' : '<i class="hk-b" style="' + esc(pos + box + 'background:rgba(60,60,80,.85)') + '"></i>';
    }
    if (it[0] === 'g') return '<svg class="hk-b" xmlns="http://www.w3.org/2000/svg" style="' + esc(pos + box) + '">' + (it[5] || []).map(function (x) {
      var a = SHAPE[x[0]];
      return a ? '<' + x[0] + a.map(function (n, i) { var v = String((x[1] || [])[i] || ''); return v && /^[\w\s.,%+-]{1,6000}$/.test(v) ? ' ' + n + '="' + v + '"' : ''; }).join('') +
        ' fill="' + (x[2] >= 0 ? esc(col(C[x[2]])) : 'none') + '" stroke="' + (x[3] >= 0 ? esc(col(C[x[3]])) : 'none') + '" stroke-width="' + N(x[4]) + '" transform="matrix(' + (x[5] || []).map(function (v) { return +v || 0; }).join(' ') + ')"/>' : '';
    }).join('') + '</svg>';
    return '<b class="hk-t" data-w="' + N(it[3]) + '" data-h="' + N(it[4]) + '" style="' + esc(pos + 'color:' + col(C[it[6]]) + ';font-size:' + N(it[7]) + 'px;font-weight:' + (parseInt(it[8], 10) || 400) +
      ';font-family:' + fam((f.F || [])[it[9]])) + '">' + esc(it[5]) + '</b>';
  }
  P.snapHtml = function (f) { return (f.items || []).map(function (it) { return one(it, f); }).join(''); };
  /* Строка текста — точно в свой прямоугольник (ширина и высота — как на телефоне, шрифт здесь может быть другим). */
  function fit(list) {
    var m = [];
    for (var i = 0; i < list.length; i++) m.push([list[i].offsetWidth || 1, list[i].offsetHeight || 1]);
    for (var j = 0; j < list.length; j++) {
      var e = list[j], sx = (+e.dataset.w || m[j][0]) / m[j][0], sy = (+e.dataset.h || m[j][1]) / m[j][1];
      e.style.transform = 'scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    }
  }
  P.snapFit = function (layer) { fit(layer.querySelectorAll('.hk-t')); };
  /* Копия в окне: меняются только строки, которые стали другими, — без мигания. */
  function put(layer, f) {
    var l = (f.items || []).map(function (it) { return one(it, f); }), old = layer.sgList || [], ch = layer.children, tmp = document.createElement('div'), upd = [];
    l.forEach(function (x, i) {
      if (x === old[i]) return;
      tmp.innerHTML = x;
      var n = tmp.firstChild;
      if (ch[i]) layer.replaceChild(n, ch[i]); else layer.appendChild(n);
      if (n.className === 'hk-t') upd.push(n);
    });
    while (ch.length > l.length) layer.removeChild(layer.lastChild);
    layer.sgList = l;
    fit(upd);
  }

  /* ---------- телефон игрока: ответ пульту ---------- */
  var last = null, lastAt = 0, cost = 0, sent = 0;
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
  /* Снимок занимает время телефона: не чаще двух раз в секунду и не больше ~5 % его времени — сколько бы пультов ни смотрело. */
  function now2() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function copy() {
    if (last && Date.now() - lastAt < Math.max(450, cost * 20)) return last;
    var t = now2(), f = P.snap({ master: 1 }), js = JSON.stringify(f);
    cost = now2() - t;
    lastAt = Date.now();
    return (last = { h: hash(js), f: f, n: js.length });
  }
  function answer(o) {
    if (P.preview || !P.game || !P.state || P.state.masterDev || Net.now() - o.at > 4000) return;   // телефон спал: просьба старая
    var r = { t: 'scr', to: o.by, id: o.ask };
    if (document.hidden) r.off = 1;
    else { var x = copy(); if (x.h === o.have) r.same = 1; else { r.h = x.h; r.f = x.f; } }
    sent++;
    Net.send(r);
  }
  P.scrStat = function () { return { sent: sent, cost: cost, size: last ? last.n : 0 }; };   // проверки

  /* ---------- пульт: кого и как часто просить ---------- */
  var RATE = P.scrRate = { small: 4000, big: 1000, wait: 5000, max: 20000 };
  var W = {}, grid = null, big = null, seen = true, asks = 0, body = null;
  /* f — копия, h — её метка (телефон ответит «то же»), at — когда подтверждена, ask/askAt — просьба без ответа, next — когда просить, miss — сколько раз не ответил */
  function blank(dev) { return { dev: dev, f: null, h: '', at: 0, ask: 0, askAt: 0, next: 0, miss: 0, st: '' }; }
  function st(acc) { return W[acc] || (W[acc] = blank('')); }
  function peer(acc) { var l = (Net.peers || []).filter(function (p) { return p.acc === acc && p.role === 'phone'; }); return l.filter(function (p) { return p.online; })[0] || l[0] || null; }
  function shown(e) { return !!e && document.body.contains(e) && e.getClientRects().length > 0; }
  function watching() { return !document.hidden && seen && !!(P.state && P.state.masterDev); }
  P.scrSeen = function (v) { seen = v !== false; };   // программа на ноутбуке: окно свёрнуто — не просить
  function tick() {
    if (grid && !document.body.contains(grid.box)) grid = null;
    if (!grid && !big) { clearInterval(T); T = 0; return; }   // смотреть нечего — и счёта нет (телефоны игроков его и не начинают)
    if (!P.game) return;
    var on = watching() && Net.up && Net.scr, t = Date.now(), one = false;
    var full = big && big.box === body && shown(body);   // на телефоне крупное окно закрывает маленькие — их не просить
    var list = !on ? [] : (big && shown(big.box) ? [big.acc] : []).concat(grid && !full && shown(grid.box) ? P.game.accounts.map(function (a) { return a.id; }).filter(function (id) { return !big || id !== big.acc; }) : []);
    list.map(function (id) { return { id: id, s: st(id), b: !!big && id === big.acc }; }).sort(function (a, b) { return (b.b - a.b) || a.s.next - b.s.next; }).forEach(function (x) {
      var s = x.s, p = peer(x.id);
      if (!p || !p.online) { s.ask = 0; s.next = 0; s.st = p ? 'net' : 'never'; return; }
      if (p.dev !== s.dev) { W[x.id] = s = blank(p.dev); s.st = 'wait'; }
      if (s.ask) {
        if (t - s.askAt < RATE.wait) return;
        s.ask = 0; s.miss++; s.st = 'none';
        s.next = t + Math.min(RATE.max, RATE.wait * (s.miss - 1));
      }
      if (t < s.next) return;
      if (!x.b) { if (one) return; one = true; }   // маленькие — по одному за раз: восемь копий разом заняли бы Wi-Fi
      s.ask = ++asks; s.askAt = t;
      Net.send({ t: 'scr', to: p.dev, id: s.ask, have: s.f ? s.h : '' });
    });
    states();
  }
  function got(o) {
    var acc = Object.keys(W).filter(function (k) { return W[k].dev === o.dev && W[k].ask && W[k].ask === o.id; })[0], s = W[acc], t = Date.now();
    if (!s) return;   // не просили или уже не ждём
    var ms = t - s.askAt;
    s.ask = 0; s.miss = 0;
    s.next = s.askAt + Math.max(big && big.acc === acc ? RATE.big : RATE.small, ms * 4, o.lag ? RATE.wait : 0);   // связь слабая — копии занимают не больше четверти времени
    if (o.off) s.st = 'off';
    else if (o.lag) s.st = 'lag';
    else {
      s.st = 'ok'; s.at = t;
      if (o.f) { s.f = o.f; s.h = o.h; draw(acc); }
    }
    states();
  }
  Net.on('scr', function (o) { if (o.ask != null) answer(o); else if (P.state && P.state.masterDev) got(o); });
  ['status', 'reset'].forEach(function (k) { Net.on(k, function () { Object.keys(W).forEach(function (id) { W[id].ask = 0; W[id].next = 0; }); }); });
  var T = 0;
  function go() { if (!T) T = setInterval(tick, 150); }
  P.scrWatch = function () { return { asks: asks, on: watching() && !!(grid || big), big: big ? big.acc : '', w: JSON.parse(JSON.stringify(W, function (k, v) { return k === 'f' ? !!v : v; })) }; };   // проверки

  /* ---------- окна ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function win(acc, cls) {
    var a = SG.byId(P.game.accounts, acc) || {}, w = el('div', 'sw ' + cls), h = el('div', 'sw-h');
    w.setAttribute('data-scr', acc);
    h.appendChild(el('i', 'ov-dot'));
    h.appendChild(el('b', 'sw-n', (a.num ? a.num + ' · ' : '') + (a.name || '?')));
    h.appendChild(el('span', 'sw-at'));
    w.appendChild(h);
    var b = el('div', 'sw-b');
    b.appendChild(el('div', 'hk-stage sw-st'));
    b.firstChild.appendChild(el('div', 'hk-l'));
    b.appendChild(el('p', 'sw-m'));
    w.appendChild(b);
    return w;
  }
  function each(acc, fn) {
    if (grid) Array.prototype.forEach.call(grid.box.querySelectorAll('.sw'), function (w) { if (!acc || w.getAttribute('data-scr') === acc) fn(w, w.getAttribute('data-scr')); });
    if (big) { var w = big.box.querySelector('.sw'); if (w && (!acc || big.acc === acc)) fn(w, big.acc); }
  }
  function draw(acc) {
    each(acc, function (w, id) {
      var s = W[id], b = w.querySelector('.sw-b'), g = w.querySelector('.sw-st'), f = s && s.f;
      if (!f || !b.clientWidth) return;   // спрятанное не измерить — нарисуется, когда покажут (redraw)
      var fw = N(f.w) || 400, fh = N(f.h) || 800, k = Math.min(b.clientWidth / fw, b.clientHeight / fh);
      g.style.width = fw + 'px'; g.style.height = fh + 'px'; g.style.background = col(f.bg);
      g.style.transform = 'translate(' + Math.round((b.clientWidth - fw * k) / 2) + 'px,0) scale(' + k.toFixed(4) + ')';
      put(g.firstChild, f);
    });
  }
  var MSG = { net: 'НЕТ СВЯЗИ', never: 'НЕ ВХОДИЛ', off: 'ЭКРАН ПОГАШЕН или приложение свёрнуто', none: 'ТЕЛЕФОН НЕ ОТВЕЧАЕТ', lag: 'СЛАБАЯ СВЯЗЬ — копия пропущена', wait: '…' };
  function ago(t) { var s = Math.round((Date.now() - t) / 1000); return s < 60 ? s + ' с' : Math.floor(s / 60) + ' мин'; }
  function put1(e, t) { if (e.textContent !== t) e.textContent = t; }
  var lvl = {}, lvlAt = 0;   // внимание и связь — как на карточках; считать их дорого, раз в 2 с хватит
  function levels() {
    if (Date.now() - lvlAt < 2000 || !P.game) return;
    lvlAt = Date.now();
    P.game.accounts.forEach(function (a) { var o = P.over(a.id); lvl[a.id] = ' lv' + o.lv + (o.on ? ' on' : ''); });
  }
  function states() {
    levels();
    each('', function (w, id) {
      var s = st(id), m = !Net.up ? 'НЕТ СВЯЗИ С ЦЕНТРОМ' : !Net.scr ? 'Центр — на телефоне мастера со старой сборкой: обновите его' : s.st === 'ok' ? '' : MSG[s.st || 'wait'];
      var c = 'sw ' + (w.classList.contains('sw-big') ? 'sw-big' : 'sw-small') + (lvl[id] || '') + (m ? ' old' : '') + (big && big.acc === id ? ' sel' : '');
      if (w.className !== c) w.className = c;
      put1(w.querySelector('.sw-m'), m);
      put1(w.querySelector('.sw-at'), s.f && (m || Date.now() - s.at > 6000) ? ago(s.at) + ' назад' : '');
    });
  }
  window.addEventListener('resize', function () { draw(''); });
  P.screens = {
    /* восемь маленьких окон; pick(id) — щелчок по окну */
    grid: function (box, pick) {
      box.innerHTML = '';
      box.classList.add('sw-grid');
      P.game.accounts.forEach(function (a) { box.appendChild(win(a.id, 'sw-small')); });
      box.onclick = function (e) { var w = e.target.closest('.sw'); if (w) pick(w.getAttribute('data-scr')); };
      grid = { box: box };
      go();
      setTimeout(function () { draw(''); states(); }, 0);
    },
    gridOff: function () { grid = null; },
    big: function (acc, box) {
      box.innerHTML = '';
      box.appendChild(win(acc, 'sw-big'));
      big = { acc: acc, box: box };
      st(acc).next = 0;
      go();
      draw(acc); states();
    },
    bigOff: function () { if (big) big.box.innerHTML = ''; big = null; },
    who: function () { return big ? big.acc : ''; },
    redraw: function () { draw(''); }
  };

  /* ---------- телефон мастера: крупное окно — на весь экран ---------- */
  var lay = el('section', 'overlay');
  lay.id = 'scrlay';
  var bar = el('div', 'view-bar'), back = el('button', 'back', '‹ НАЗАД');
  body = el('div', 'sw-full');
  back.type = 'button';
  back.addEventListener('click', function () { P.closeTop(); });
  bar.appendChild(back);
  lay.appendChild(bar);
  lay.appendChild(body);
  document.body.appendChild(lay);
  P.screenBig = function (acc) {
    if (!P.state || !P.state.masterDev) return;
    if (!lay.classList.contains('on')) P.pushLayer('scrlay', P.screens.bigOff);
    P.screens.big(acc, body);
  };
})();
