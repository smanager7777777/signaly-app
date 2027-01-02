/* СИГНАЛЫ — С3-2: свет на пульте мастера (docs/06, 2д). Лентой управляет программа «Свет» на ноутбуке: она сама звонит центру
   (дверь /light), центр говорит ей, что происходит, — глава, что поверх неё, системы, общий прогресс (SG.lightRule, SgLight.java).
   Здесь: карточка «СВЕТ» (вкладка ЭФФЕКТЫ; она же на ноутбуке мастера) — кто управляет лентой и что на ней, что сообщает центр,
   показать или включить момент рукой, ключ двери; P.lightSum — одной строкой для шапки ноутбука и внимания.
   Центр шлёт пультам {t:'light', key — ключ есть, list — ноутбуки, now — что сообщает, bad — кто стучался и не вошёл, on — свет
   включён в пакете}; ключ — только по просьбе (secret). Ключ помнит и пульт: центр подняли из копии на другом телефоне (в копии
   ключа нет) — пульт вернёт его сам; мастер ключ убрал (off) — забудет. */
(function () {
  'use strict';
  var P = window.SGP, SG = window.SG, Net = window.SGNet, KEY = 'sg-lightkey' + (window.SG_SLOT ? '-' + window.SG_SLOT : '');
  var info = null, form = { key: '', sec: '', own: '' }, asked = false;
  function S() { return Net.state || {}; }
  function master() { return !!(P.state && P.state.masterDev); }
  function kept() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function keep(k) { try { if (k) localStorage.setItem(KEY, JSON.stringify({ epoch: Net.epoch, key: k })); else localStorage.removeItem(KEY); } catch (e) { /* нет места — до перезапуска центр помнит сам */ } }
  P.lightInfo = function () { return info; };

  function got(o) {
    if (o.err) { P.dialog({ title: 'КЛЮЧ КОРОТКИЙ', warn: true, text: 'Нужно от 8 до 40 латинских букв и цифр. Пробелы и дефисы не считаются.' }); return; }
    var was = P.lightSum();
    info = o;
    if (o.off && !o.key) keep('');
    if (o.secret) { keep(o.secret); if (asked) { asked = false; show(o.secret); } }
    draw();
    if (JSON.stringify(was) !== JSON.stringify(P.lightSum()) && P.overDirty) P.overDirty();
  }
  Net.on('light', got);
  Net.on('welcome', function (w) {
    info = w.light || null;
    if (!info || !master()) { draw(); return; }
    var k = kept();
    if (info.off) keep('');
    else if (!info.key && k && k.epoch === Net.epoch && k.key) Net.send({ t: 'admin', op: 'light', key: k.key });
    else if (info.key && !(k && k.epoch === Net.epoch)) Net.send({ t: 'admin', op: 'light', show: true });
    draw();
  });

  function name(k) { var l = P.game ? SG.lightKeys(P.game) : [], i; for (i = 0; i < l.length; i++) if (l[i][0] === k) return l[i][1]; return SG.LIGHT_NAMES[k] || k; }
  function owner() { return info ? (info.list || []).filter(function (x) { return x.mine; })[0] || null : null; }
  /* одной строкой: {lv: 0 — порядок, 1 — внимание, 2 — срочно; t — шапка, long — что делать}; null — света нет и не ждут */
  P.lightSum = function () {
    if (!info || !info.on || !Net.up) return null;
    var l = info.list || [], o = owner(), b = info.bad, fresh = b && Net.now() - b.at < 60000;
    if (!info.key) return fresh && b.why === 'nokey' ? { lv: 1, t: 'свет: нет ключа', long: 'Программа «Свет» (' + b.ip + ') стучится в центр, а ключа у центра нет — создайте его' } : null;
    if (!l.length) return fresh && b.why === 'key' ? { lv: 1, t: 'свет: ключ не тот', long: 'На ноутбуке «' + b.name + '» в «Свете» другой ключ' } : { lv: 1, t: 'свет ○', long: 'Программа «Свет» не на связи — лента осталась как была' };
    var al = l.filter(function (x) { return x.alarm; })[0];
    if (al) return { lv: 2, t: 'АВАРИЙНЫЙ СВЕТ', long: 'На ноутбуке «' + al.name + '» ' + (al.alarm === 'dark' ? 'лента погашена кнопкой «Погасить всё»' : 'включён аварийный свет') + ' — вернуть свет игре можно только там' };
    if (!o) return { lv: 1, t: 'свет: никто', long: 'Лентой никто не управляет: на ноутбуке со «Светом» откройте «Игра» и нажмите «Взять управление»' };
    if (o.who === 'master') return { lv: 1, t: 'свет: мастер', long: 'Свет перехвачен на ноутбуке «' + o.name + '» — вернуть: «Свет», экран «Игра», «Вернуть игре»' };
    var un = [];
    l.forEach(function (x) { (x.unknown || []).forEach(function (k) { if (un.indexOf(k) < 0) un.push(k); }); });
    if (un.length) return { lv: 1, t: 'свет ● ?', long: '«Свет» не знает: ' + un.map(name).join(', ') + ' — откройте в нём пакет света или добавьте этот момент' };
    return { lv: 0, t: 'свет ●', long: '' };
  };

  function show(k) { P.dialog({ title: 'КЛЮЧ СВЕТА', text: k + '\n\nВпишите его на каждом ноутбуке: «Свет», экран «Игра», «Центр игры». Адрес центра «Свет» найдёт сам. Игрокам ключ не показывайте.' }); }

  /* ---------- карточка пульта ---------- */
  var U = null;
  function draw() {
    var b = document.getElementById('clight-box'), a = document.activeElement;
    if (!b || !U || !P.game || (a && b.contains(a) && /^(INPUT|SELECT)$/.test(a.tagName))) return;
    b.innerHTML = '';
    b.appendChild(card());
  }
  Net.on('state', function (k) { if (/^light/.test(k)) draw(); });
  Net.on('status', function () { setTimeout(draw, 0); });
  function act(o) { if (!U.need()) return false; P.doActions([Object.assign({ type: 'light' }, o)]); return true; }
  function admin(o, ask) { if (!U.need()) return; asked = ask !== false; Net.send(Object.assign({ t: 'admin', op: 'light' }, o)); }
  function card() {
    var h = U.h, st = S(), sum = P.lightSum(), keys = SG.lightKeys(P.game), sc = st.lightscene, box;
    if (!Net.up || !info) return U.card('СВЕТ', h('p', { class: 'hint', text: !Net.up ? 'Нет связи с центром.' : 'Центр этой сборки о свете не знает — обновите приложение на телефоне, где центр.' }));
    if (!info.on) return U.card('СВЕТ', h('p', { class: 'hint', text: 'В пакете центру не велено сообщать о свете («Сеть и события» → «Свет») или правила ещё не отправлены.' }));
    var now = info.now || { on: [], gauges: {} }, l = info.list || [];
    if (!keys.some(function (k) { return k[0] === form.key; })) form.key = '';
    var sel = h('select', { class: 'cin', id: 'clight-key' }, [['', '— момент —']].concat(keys).map(function (k) { return h('option', { value: k[0], text: k[1], selected: k[0] === form.key }); }));
    sel.addEventListener('input', function () { form.key = sel.value; });
    var sec = h('input', { type: 'text', inputmode: 'numeric', class: 'cin', id: 'clight-sec', value: form.sec, placeholder: 'секунд' });
    sec.addEventListener('input', function () { form.sec = sec.value; });
    var own = h('input', { type: 'text', class: 'cin', id: 'clight-own', value: form.own, placeholder: 'свой ключ', autocomplete: 'off' });
    own.addEventListener('input', function () { form.own = own.value; });
    function go(fn) { return function () { if (!form.key) { P.dialog({ title: 'СВЕТ', text: 'Сначала выберите момент.' }); return; } if (fn(form.key)) U.done(name(form.key)); }; }
    var ids = Object.keys(now.gauges || {}), man = Object.keys(st).filter(function (k) { return /^light:/.test(k) && st[k]; }).map(function (k) { return k.slice(6); });
    box = U.card('СВЕТ' + (sum && sum.lv ? ' — ' + sum.t.replace(/^свет:? ?/, '') : ''),
      sum && sum.long ? h('p', { class: sum.lv ? 'warn' : '', text: sum.long + '.' }) : null,
      l.map(function (x) {
        return h('p', { class: 'cl-pc', text: (x.mine ? '● ' : '○ ') + x.name + ' — ' + (x.mine ? 'управляет лентой' : 'ждёт' + (x.owner ? ', управляет «' + x.owner + '»' : '')) +
          (x.mine ? '; ' + (x.alarm ? 'аварийный свет' : x.key ? 'горит «' + name(x.key) + '»' : 'горит своё') + ', яркость ' + x.bri + ' %' : '') +
          (P.game.assist && P.game.assist.on && x.desk ? '; ассистент ' + (!x.desk.on ? 'выключен' : x.desk.able ? 'может отвечать' : 'включён, но отвечать нечем') : '') });
      }),
      h('p', { text: 'По ходу игры: ' + name(now.chapter) + (now.on.length ? ', поверх — ' + now.on.map(name).join(', ') : '') + (now.scene ? '. Показывается «' + name(now.scene) + '»' : '') }),
      ids.length ? h('div', { class: 'cl-g' }, ids.map(function (k) {
        var g = now.gauges[k];
        return h('span', { class: 'cl-s ' + (g.s || 'pr') + (g.u ? ' u' : ''), text: g.s ? g.name || k : 'прогресс ' + g.v + ' %', title: g.s ? SG.LIGHT_ST[g.s] + (g.u ? ', срочно' : '') : '' });
      })) : null,
      h('div', { class: 'row2' }, sel, sec),
      h('div', { class: 'row2' }, U.btn('Показать', go(function (k) { return act({ op: 'scene', key: k }); })),
        U.btn('Вернуть ходу игры', function () { if (act({ op: 'auto' })) U.done(); }, sc ? '' : 'dim')),
      h('div', { class: 'row2' }, U.btn('Включить поверх главы', go(function (k) { return act(+form.sec > 0 ? { op: 'flash', key: k, seconds: +form.sec } : { op: 'on', key: k }); }), 'dim'),
        U.btn('Короткое событие', go(function (k) { return act({ op: 'flash', key: k, seconds: +form.sec || 0 }); }), 'dim')),
      man.map(function (k) { return U.btn('Убрать: ' + name(k), function () { if (act({ op: 'off', key: k })) U.done(); }); }),
      h('p', { class: 'hint', text: '«Показать» — именно этот свет, что бы ни происходило. Если свет на ноутбуке перехвачен или включён аварийный, он подождёт.' }),
      h('div', { class: 'row2' }, info.key ? U.btn('Показать ключ', function () { admin({ show: true }); }, 'dim') : U.btn('Создать ключ', function () { admin({ gen: true }); }),
        info.key ? U.btn('Убрать ключ', function () {
          U.ask('УБРАТЬ КЛЮЧ СВЕТА?', 'Все ноутбуки со «Светом» отключатся от центра; лента останется как сейчас. Новый ключ придётся вписать на каждом.', 'Убрать', function () { admin({ key: '' }, false); });
        }, 'dim') : null),
      info.key ? null : h('div', { class: 'row2' }, own, U.btn('Поставить свой', function () { if (!form.own.trim()) return; admin({ key: form.own }); form.own = ''; own.value = ''; }, 'dim')));
    return box;
  }
  P.lightCard = function (u) { U = u; return U.h('div', { id: 'clight-box' }, card()); };
})();
