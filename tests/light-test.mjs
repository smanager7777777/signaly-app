// СИГНАЛЫ — С3-2: дверь центра для программы «Свет» (docs/06, 2д; DOOR.md в signaly-light): рукопожатие и ключ, что центр сообщает
// (главы, что поверх них, системы, прогресс), пропуск номера, событие, несколько ноутбуков, обрыв и перезапуск, ключ не утекает;
// расчёт центра (Java) и SG.lightNow (logic.js) совпадают на случайных состояниях. node tests/light-test.mjs   (нужны javac и java)
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildJava, startCenter, javaCls } from './net-test.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SG = loadSG();
function loadSG() {
  const src = readFileSync(resolve(root, 'src/common/logic.js'), 'utf8'), w = {};
  new Function('window', 'module', 'self', src + '\n;if (!window.SG && typeof SG !== "undefined") window.SG = SG;').call(w, w, undefined, w);
  return w.SG;
}
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (k) => String(k || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
const sign = (key, who, a, b) => createHmac('sha256', clean(key)).update(who + ':' + a + ':' + b).digest('hex');

export class Sock {
  constructor(url) { this.got = []; this.closed = false; this.ws = new WebSocket(url); this.ws.onmessage = (e) => { const m = JSON.parse(e.data); this.got.push(m); if (this.on) this.on(m); }; this.ws.onclose = () => { this.closed = true; }; this.ws.onerror = () => {}; this.ready = new Promise((r) => { this.ws.onopen = r; }); }
  send(o) { this.ws.send(JSON.stringify(o)); }
  async wait(fn, ms = 3000) { const t = Date.now() + ms; while (Date.now() < t) { const x = this.got.find(fn); if (x) return x; await sleep(15); } return null; }
  close() { this.ws.close(); }
}
/* «Свет»: те же шаги, что windows/door.js, и то же понимание сообщений, что game.js */
export class Light extends Sock {
  constructor(port, key, name, o = {}) {
    super('ws://127.0.0.1:' + port + '/light');
    this.st = null; this.rev = 0; this.ev = []; this.ok = false; this.a = randomBytes(12).toString('hex');
    this.on = (m) => {
      if (m.t === 'hi') { this.hi = m; this.proved = m.sig === sign(key, 'center', this.a, m.n); if (!this.proved && !o.liar) { this.close(); return; } this.send({ t: 'in', sig: sign(key, 'light', m.n, this.a) }); }
      else if (m.t === 'ok') this.ok = true;
      else if (m.t === 'state') { this.rev = m.rev; this.st = { chapter: m.chapter, on: new Set(m.on), scene: m.scene, g: Object.assign({}, m.gauges) }; }
      else if (m.rev !== this.rev + 1) this.send({ t: 'again' });
      else { this.rev = m.rev; if (m.t === 'event') this.ev.push(m); else { if (m.chapter !== undefined) this.st.chapter = m.chapter; if (m.scene !== undefined) this.st.scene = m.scene; Object.entries(m.on || {}).forEach(([k, v]) => (v ? this.st.on.add(k) : this.st.on.delete(k))); Object.entries(m.gauges || {}).forEach(([k, v]) => { if (v === null) delete this.st.g[k]; else this.st.g[k] = Object.assign({}, this.st.g[k], v); }); } }
    };
    this.ready.then(() => this.send({ t: 'hi', v: 1, id: o.id || name, name, n: this.a }));
  }
  async is(fn, ms = 3000) { const t = Date.now() + ms; while (Date.now() < t) { if (this.st && fn(this.st, this)) return true; await sleep(15); } return false; }
}

const pack = () => SG.normalize({ title: 'Проба', version: '1', chapters: [{ id: 'c1', name: 'Один', pause: true, inter: { on: true } }, { id: 'c2', name: 'Два', light: 'second' }, { id: 'c3', name: 'Три' }],
  accounts: [{ id: 'a', name: 'А' }, { id: 'b', name: 'Б' }], alarms: [{ id: 'al1', name: 'Дым' }, { id: 'al2', name: 'Тихая', light: '-' }, { id: 'al3', name: 'Пожар', light: 'fire' }],
  shared: [{ name: 'pump', value: 1 }, { name: 'valve', value: 0 }, { name: 'crash', value: 0 }, { name: 'num', value: 1 }, { name: 'own', value: 0, personal: true }],
  tasks: [{ id: 't1', title: 'Раз', chapter: 1, mode: 'each' }, { id: 't2', title: 'Два', chapter: 1, mode: 'team', after: ['t1'] }, { id: 't3', title: 'Три', chapter: 1, mode: 'one', open: 'manual' }, { id: 't4', title: 'Четыре', chapter: 2, till: 3, mode: 'team' }, { id: 't5', title: 'Лишнее', chapter: 1, opt: true }],
  cascade: { rows: [{ name: 'НАСОС', code: '1' }, { name: 'КЛАПАН', code: '2' }] },
  light: { moments: [{ key: 'failure', name: 'Сбой', when: [{ var: 'crash', op: '>=', value: '5' }], chapters: [1, 2] }, { key: 'flash', name: 'Вспышка' }],
    systems: [{ key: 'sys1', name: 'Насос', v: 'pump', row: 'НАСОС', tasks: ['t2', 't3'], urgent: [{ var: 'crash', op: '>', value: 0 }, { var: 'num', op: '=', value: '1' }] }, { key: 'sys2', name: 'Клапан', v: 'valve', row: 'КЛАПАН', tasks: ['t4'] }, { key: 'sys3', name: 'Без переменной', row: 'КЛАПАН' }] } });

if (process.argv[1] && process.argv[1].endsWith('light-test.mjs')) {
  console.log('Дверь для «Света»');
  const g = pack(), R = SG.lightRule(g);
  const bare = SG.lightRule(SG.normalize({ chapters: [{}, {}], cascade: { rows: [{ name: 'X', code: '9' }] } }));
  ok(bare.base.join() === 'ch1,ch2' && bare.sys[0].id === 'sys1' && bare.sys[0].row === 'X' && bare.total.by === 'tasks', 'старый пакет без раздела «Свет»: главы ch1, ch2, системы — строки каскада по порядку');
  ok(SG.lightRule(SG.normalize({ light: { on: false } })) === null && !SG.centerRules(SG.normalize({ light: { on: false } })).some((r) => r.on === 'light'), 'выключено в редакторе — центру не отправляется');
  ok(SG.lightRule(SG.normalize({ shared: [{ name: 'own', value: 0, personal: true }], light: { moments: [{ key: 'x', when: [{ var: 'own', op: '=', value: 1 }, { var: 'net', op: '=', value: 1 }] }] } })).when.length === 0, 'условие с личной или удалённой переменной момент не включает');
  ok(SG.lightKeys(g).map((x) => x[0]).join() === 'prologue,ch1,second,ch3,interlude,finale,failure,flash,alarm,fire,expedition,evening', 'список моментов для действия и пульта');
  const A = (list) => SG.expandActions(g, list, { self: 'a', now: 1000 }).net;
  ok(JSON.stringify(A([{ type: 'light', key: 'flash', op: 'flash' }, { type: 'light', key: 'flash', op: 'flash', seconds: '5' }, { type: 'light', key: 'flash', op: 'on' }, { type: 'light', key: 'flash', op: 'off' }, { type: 'light', key: 'ch1', op: 'scene' }, { type: 'light', op: 'auto' }]).map((m) => [m.key, m.value])) ===
    JSON.stringify([['light:flash', { at: 1000, ev: true }], ['light:flash', { at: 1000, until: 6000 }], ['light:flash', { at: 1000, until: 0 }], ['light:flash', null], ['lightscene', { key: 'ch1', at: 1000 }], ['lightscene', null]]), 'действие «Свет»: событие, на время, включить, убрать, показать, вернуть');

  const fin = (st) => SG.lightNow(R, { chapter: { n: 1, at: 1 }, final: st }, 500).chapter;
  ok(fin({ st: 'wait' }) === 'ch1' && fin({ st: 'after', end: 1 }) === 'finale' && fin(null) === 'ch1', '«ожидание решения» — ещё глава, финал — с личного «после»');

  // --- центр считает то же, что logic.js
  buildJava();
  let seed = 7; const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; }, pick = (l) => l[rnd(l.length)];
  const val = { chapter: () => ({ n: 1 + rnd(4), at: 1 }), inter: () => ({ n: 1 + rnd(3), at: 1 }), 'interdone:1': () => pick([true, false]), 'daydone:1': () => pick([true, false]), 'daydone:2': () => true, alarm: () => ({ on: pick([true, true, false]), id: pick(['al1', 'al2', 'al3', '', 'нет']) }), final: () => pick([{ st: 'wait' }, { st: 'after', end: 2 }]), trip: () => ({ id: 'x', st: pick(['wait', 'on']) }),
    cascade: () => ({ on: pick([true, true, false]), end: pick(['', '', 'win', undefined]), bad: pick([['НАСОС'], [], ['КЛАПАН', 'НАСОС'], undefined]) }), 'var:pump': () => pick([0, 1, 2, 1.5, '2', true, false, '', 'нет']), 'var:valve': () => pick([0, 1, 2, 3]), 'var:crash': () => pick([0, 1, 5, 11, '7', '5,5']), 'var:num': () => pick([1, 2, '1']),
    'taskopen:t3': () => ({ at: 1, late: pick([true, undefined]) }), 'taskopen:t2': () => pick([{ at: 1, late: true }, { at: 1 }]), 'task:t1@a': () => ({ st: pick(['done', 'drop', 'x']) }), 'task:t1@b': () => ({ st: 'done' }), 'task:t2': () => ({ st: pick(['done', 'now']) }), 'task:t3': () => ({ st: 'done' }), 'task:t4': () => ({ st: 'done' }),
    'light:flash': () => ({ at: 1, until: pick([0, 400, 600]) }), 'light:Я бад': () => ({ at: 1, until: 0 }), 'light:ёж': () => ({ at: 1, until: 0 }), lightscene: () => ({ key: pick(['ch1', 'плохой ключ', 'flash']), at: 1 }) };
  const rules = [R, bare, SG.lightRule(Object.assign(pack(), { light: SG.normLight(Object.assign(pack().light, { total: { by: 'systems' }, pro: '', fin: '', casc: '' })) })), SG.lightRule(Object.assign(pack(), { light: SG.normLight(Object.assign(pack().light, { total: { by: 'var', v: 'crash', max: 10 } })) }))], cases = [];
  for (let i = 0; i < 3000; i++) { const st = {}; Object.keys(val).forEach((k) => { if (rnd(3) === 0) st[k] = val[k](); }); cases.push(JSON.parse(JSON.stringify({ r: rules[i % rules.length], st, now: 500 }))); }
  writeFileSync('/tmp/sg-light-in.json', JSON.stringify({ cases }));
  execFileSync('java', ['-cp', javaCls, 'ru.signaly.net.LightCheck', '/tmp/sg-light-in.json', '/tmp/sg-light-out.json'], { stdio: ['ignore', 'ignore', 'ignore'] });
  const res = JSON.parse(readFileSync('/tmp/sg-light-out.json', 'utf8')).out, srt = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));
  const diff = cases.map((c, i) => [c, SG.lightNow(c.r, c.st, c.now), res[i]]).filter(([, x, y]) => srt(x) !== srt(y));
  if (diff[0]) console.log(JSON.stringify(diff[0][0].st), '\n js', srt(diff[0][1]), '\n java', srt(diff[0][2]));
  ok(res.length === 3000 && !diff.length, 'центр и logic.js считают свет одинаково: 3000 случайных состояний, расхождений ' + diff.length);
  const seen = new Set(res.flatMap((x) => [x.chapter, ...x.on, ...Object.values(x.gauges).map((v) => v.s || 'v')]));
  ok(['prologue', 'ch1', 'second', 'ch4', 'interlude', 'finale', 'evening', 'alarm', 'fire', 'expedition', 'failure', 'flash', 'ёж', 'work', 'repair', 'broken', 'closed'].every((k) => seen.has(k)), 'случаи прошли все моменты и состояния');

  // --- живой центр
  const file = '/tmp/sg-light-center.json', port = 18890;
  if (existsSync(file)) rmSync(file);
  let center = await startCenter(port, file);
  const M = new Sock('ws://127.0.0.1:' + port); await M.ready; M.send({ t: 'hello', role: 'master', dev: 'dM', name: 'Мастер' });
  const P = new Sock('ws://127.0.0.1:' + port); await P.ready; P.send({ t: 'hello', role: 'phone', dev: 'dA', acc: 'a', name: 'А' });
  const w = await M.wait((m) => m.t === 'welcome');
  ok(w.light && w.light.key === false && !(await P.wait((m) => m.t === 'welcome')).light, 'пульт знает о двери, телефон игрока — нет');
  const early = new Light(port, 'ABCD-EFGH', 'Рано'); await sleep(300);
  ok(early.closed && !early.hi, 'ключа в центре нет — дверь закрыта');
  ok(!!(await M.wait((m) => m.t === 'light' && m.bad && m.bad.why === 'nokey')), 'пульт видит: «Свет» стучится, а ключа нет');
  M.send({ t: 'rules', ver: '1', list: SG.centerRules(g) });
  M.send({ t: 'admin', op: 'light', key: 'коротк1' });
  ok((await M.wait((m) => m.t === 'light' && m.err)).err === 'short', 'короткий ключ не принимается');
  M.send({ t: 'admin', op: 'light', gen: true });
  const KEY = (await M.wait((m) => m.t === 'light' && m.secret)).secret;
  ok(/^\w{4}-\w{4}-\w{4}$/.test(KEY), 'центр придумал ключ и показал его тому, кто просил');
  P.send({ t: 'admin', op: 'light', show: true }); await sleep(200);
  ok(!P.got.some((m) => m.t === 'light'), 'телефону игрока ключ не показывается');

  const L1 = new Light(port, ' ' + KEY.toLowerCase().replace(/-/g, ' '), 'Ноутбук 1');
  ok(await L1.is((s) => s.chapter === 'prologue') && L1.ok && L1.proved, 'вошёл: центр доказал ключ первым; главы нет — пролог');
  ok(L1.st.g.sys1.s === 'broken' && L1.st.g.sys1.u === false && L1.st.g.sys1.name === 'Насос' && L1.st.g.sys2.s === 'closed' && !L1.st.g.sys3 && L1.st.g.total.v === 0, 'системы — по начальным значениям переменных; прогресс 0');
  const liar = new Light(port, 'НЕТ-1234-5678-XXXX', 'Чужой'); await sleep(300);
  ok(liar.closed && !liar.ok, 'чужой ключ — не вошёл');
  ok(!!(await M.wait((m) => m.t === 'light' && m.bad && m.bad.why === 'key' && m.bad.name === 'Чужой')), 'пульт видит, у какого ноутбука ключ не подошёл');
  const force = new Light(port, '1234-5678-XXXX', 'Взлом', { liar: true }); await sleep(300);
  ok(force.closed && !force.ok && !force.st, 'не проверил центр и ответил чужой подписью — связь закрыта');

  const set = (k, v) => M.send({ t: 'set', key: k, value: v });
  set('chapter', { n: 1, at: Date.now() });
  ok(await L1.is((s) => s.chapter === 'ch1'), 'глава 1');
  set('var:pump', 2);
  ok(await L1.is((s) => s.g.sys1.s === 'work'), 'насос починен — «работает»');
  set('taskopen:t3', { at: 1 });
  ok(await L1.is((s) => s.g.sys1.s === 'repair'), 'открылось задание по насосу — «ремонтировалась»');
  set('task:t3', { st: 'done', at: 1 });
  ok(await L1.is((s) => s.g.sys1.s === 'work' && s.g.total.v === 33), 'задание закрыто: снова «работает», прогресс главы — одно из трёх');
  set('var:pump', 1); set('var:crash', 3);
  ok(await L1.is((s) => s.g.sys1.s === 'broken' && s.g.sys1.u === true && !s.on.has('failure')), 'срочная поломка — мигает');
  set('var:crash', 7);
  ok(await L1.is((s) => s.on.has('failure')), 'условие момента выполнено — «сбой»');
  set('var:crash', 0);
  ok(await L1.is((s) => !s.on.has('failure') && s.g.sys1.u === false), 'условие прошло — момент убран');
  set('alarm', { on: true, id: 'al3', title: 'x' });
  ok(await L1.is((s) => s.on.has('fire') && !s.on.has('alarm')), 'у аварии свой момент');
  set('alarm', { on: true, id: 'al2' }); ok(await L1.is((s) => !s.on.has('fire') && !s.on.has('alarm')), 'авария «свет не менять»');
  set('alarm', { on: false });
  set('cascade', { on: true, bad: ['НАСОС'], ok: 1, total: 2 });
  ok(await L1.is((s) => s.g.sys1.s === 'broken' && s.g.sys1.u && s.g.sys2.s === 'work' && s.g.sys3.s === 'work' && s.on.has('alarm')), 'каскад: сломанная мигает, целая работает, «тревога»');
  set('cascade', null);
  set('daydone:1', true); ok(await L1.is((s) => s.on.has('evening') && !s.g.sys3), 'конец дня — «Вечер»; система без переменной после каскада убрана');
  set('inter', { n: 1, at: 1 }); ok(await L1.is((s) => s.chapter === 'interlude' && !s.on.has('evening')), 'интерлюдия');
  set('interdone:1', true); set('chapter', { n: 2, at: 2 }); ok(await L1.is((s) => s.chapter === 'second' && s.on.size === 0), 'глава 2 — свой ключ момента');
  set('trip', { id: 'x', st: 'on', at: 1 }); ok(await L1.is((s) => s.on.has('expedition')), 'экспедиция'); set('trip', null);

  // действия
  P.send({ t: 'set', key: 'light:flash', value: { at: 1, ev: true } });
  ok(await L1.is((s, l) => l.ev.length === 1 && l.ev[0].key === 'flash' && l.ev[0].sec === undefined), 'событие с телефона: «Свет» получил, длительность — его');
  await sleep(200); ok(!P.got.some((m) => m.t === 'state' && m.key === 'light:flash'), 'событие в общем состоянии не остаётся');
  P.send({ t: 'set', key: 'light:flash', value: { at: 1, until: Date.now() + 1200 } });
  ok(await L1.is((s) => s.on.has('flash')), 'на время — включилось'); ok(await L1.is((s) => !s.on.has('flash'), 3000), 'и само кончилось');
  ok(!!(await P.wait((m) => m.t === 'state' && m.key === 'light:flash' && m.value === null)), 'ключ состояния убран');
  set('lightscene', { key: 'ch1', at: 1 }); ok(await L1.is((s) => s.scene === 'ch1' && s.chapter === 'second'), 'показать именно это');
  set('lightscene', null); ok(await L1.is((s) => s.scene === ''), 'вернуть ходу игры');

  // второй ноутбук, кто управляет, пропуск номера
  const L2 = new Light(port, KEY, 'Ноутбук 2'); await L2.is(() => true);
  L1.send({ t: 'now', mine: true, owner: 'Ноутбук 1', who: 'master', key: 'ch1', alarm: '', bri: 60, unknown: ['second'] }); L2.send({ t: 'now', mine: false, owner: 'Ноутбук 1', who: 'game', key: '', alarm: '', bri: 100, unknown: [] });
  ok(!!(await M.wait((m) => m.t === 'light' && m.list && m.list.length === 2 && m.list.some((x) => x.mine && x.who === 'master' && x.bri === 60 && x.unknown[0] === 'second'))), 'пульт: два ноутбука, кто управляет, перехват мастера, незнакомый момент');
  ok(!M.got.some((m) => m.t === 'light' && !m.secret && JSON.stringify(m).includes(KEY)) && !P.got.some((m) => JSON.stringify(m).includes(KEY)), 'ключ не уходит ни пультам без просьбы, ни телефонам');
  L1.rev -= 3; set('var:valve', 1);
  ok(await L1.is((s, l) => s.g.sys2.s === 'broken' && l.rev === L2.rev), 'пропустил номер — попросил всё заново и догнал');
  const again = new Light(port, KEY, 'Ноутбук 1'); await again.is(() => true); await sleep(150);
  ok(L1.closed && !again.closed, 'тот же ноутбук подключился снова — прежняя связь закрыта, не двоится');

  // ассистент говорит
  again.send({ t: 'say', on: true, sec: 5 });
  const c1 = await P.wait((m) => m.t === 'state' && m.key === 'censor:all' && m.value && m.value.until > Date.now() + 4000); ok(!!c1, 'ассистент говорит — фильтр цензуры у всех молчит до срока');
  again.send({ t: 'say', on: false }); ok(!!(await P.wait((m) => m.t === 'state' && m.key === 'censor:all' && m.value && m.value.until < Date.now() + 2000 && m.value.at > c1.value.at)), 'договорил — фильтр вернётся через полторы секунды');
  again.send({ t: 'say', on: true, id: 'q1', max: 6000 }); await sleep(300); const n1 = P.got.filter((m) => m.key === 'censor:all').length, u1 = P.got.filter((m) => m.key === 'censor:all').pop().value.until;
  ok(u1 > Date.now() + 5500 && u1 < Date.now() + 8000, '«max» из «Света» — миллисекунды');
  again.send({ t: 'say', on: true, id: 'q1', max: 5700 }); await sleep(300); ok(P.got.filter((m) => m.key === 'censor:all').length === n1, 'повтор «говорит» с тем же сроком телефоны не будит');
  again.send({ t: 'say', on: true, id: 'q1', max: 9000 }); await sleep(300); ok(P.got.filter((m) => m.key === 'censor:all').pop().value.until > u1 + 2000, 'говорит дольше — срок отодвигается');
  again.send({ t: 'say', on: false, id: 'q1' }); await sleep(300); ok(P.got.filter((m) => m.key === 'censor:all').pop().value.until < Date.now() + 2000, 'после повторов «договорил» по-прежнему возвращает фильтр');
  set('censor:all', { off: true, at: 1 }); await sleep(100); again.send({ t: 'say', on: true, sec: 5 }); await sleep(200);
  ok(P.got.filter((m) => m.key === 'censor:all').pop().value.off === true, 'мастер выключил фильтр — «говорит» его не включает');

  // выгрузка, перезапуск, убрать ключ
  M.send({ t: 'admin', op: 'dump', id: 'd1' }); const d = await M.wait((m) => m.t === 'dump');
  ok(!JSON.stringify(d).includes(clean(KEY)) && d.data.light === undefined, 'в выгрузке состояния ключа нет');
  await sleep(2600); center.kill(); await sleep(300);
  ok(JSON.parse(readFileSync(file, 'utf8')).light.key === clean(KEY), 'ключ — в файле центра');
  center = await startCenter(port, file);
  const L3 = new Light(port, KEY, 'Ноутбук 1'); ok(await L3.is((s) => s.chapter === 'second' && s.g.sys2.s === 'broken'), 'центр перезапущен: тот же ключ, нынешнее место');
  const M2 = new Sock('ws://127.0.0.1:' + port); await M2.ready; M2.send({ t: 'hello', role: 'master', dev: 'dM', name: 'Мастер' }); await M2.wait((m) => m.t === 'welcome');
  M2.send({ t: 'admin', op: 'reset' }); ok(await L3.is((s) => s.chapter === 'prologue'), 'сброс игры — снова пролог, связь и ключ остались');
  M2.send({ t: 'admin', op: 'light', key: '' }); await sleep(900);
  ok(L3.closed && !!(await M2.wait((m) => m.t === 'light' && m.key === false && m.off === true)), 'ключ убран — «Свет» отключён');
  center.kill();

  // настоящий «Свет», если рядом лежит signaly-light (в сборке его нет)
  const real = process.env.SG_LIGHT || ''; if (real) await realLight(real);
  console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
  process.exit(failed ? 1 : 0);
}

async function realLight(dir) {
  const req = createRequire(resolve(dir, 'x.js')), door = req('./windows/door.js'), Game = req('./game.js'), port = 18891, c = await startCenter(port, '');
  const M = new Sock('ws://127.0.0.1:' + port); await M.ready; M.send({ t: 'hello', role: 'master', dev: 'dM' }); M.send({ t: 'rules', ver: '1', list: SG.centerRules(pack()) }); M.send({ t: 'admin', op: 'light', key: 'REAL-LIGHT-KEY1' });
  const moments = ['failure', 'alarm', 'evening', 'flash'].map((key) => ({ key, name: key, kind: 'over', scn: 's-' + key })).concat(['prologue', 'ch1', 'second', 'interlude'].map((key) => ({ key, name: key, kind: 'base', scn: 's-' + key })));
  let D; const brain = Game.createBrain({ id: 'pc1', name: 'Настоящий', cfg: { moments, gauges: [{ id: 'total', name: 'Всё', kind: 'total' }, { id: 'sys1', name: '1', kind: 'sys' }] }, changed: () => { if (D) D.tell(); } });
  D = door.create({ conf: () => ({ on: true, key: 'real light key1', ip: '127.0.0.1', port }), nets: () => [], known: () => '', met() {}, id: 'pc1', name: () => 'Настоящий', data: (m) => brain.data(m), now: () => { const v = brain.view(); return { mine: v.mine, owner: v.owner, who: v.alarm ? 'alarm' : v.who, key: v.key, alarm: v.alarm, bri: v.bri, unknown: v.unknown || [] }; }, state: (v, t) => { brain.center(v, t); } });
  brain.cmd('on', true); brain.cmd('take'); D.start(); const T = setInterval(() => brain.tick(), 100);
  const until = async (f, ms = 5000) => { const t = Date.now() + ms; while (Date.now() < t) { if (f()) return true; await sleep(30); } return false; };
  ok(await until(() => brain.view().key === 'prologue'), 'настоящий «Свет»: вошёл, горит пролог');
  const set = (k, v) => M.send({ t: 'set', key: k, value: v });
  set('chapter', { n: 2, at: 1 }); ok(await until(() => brain.wish().scn === 's-second'), 'настоящий «Свет»: глава 2 — свой сценарий');
  set('light:flash', { at: 1, ev: true }); ok(await until(() => brain.view().key === 'flash'), 'настоящий «Свет»: событие поверх главы');
  set('var:crash', 9); ok(await until(() => brain.view().key === 'failure' && brain.view(true).vals.sys1.u === true), 'настоящий «Свет»: сбой главнее события, система мигает');
  ok(!!(await M.wait((m) => m.t === 'light' && m.list && m.list[0] && m.list[0].mine && m.list[0].key === 'failure')), 'настоящий «Свет»: пульт видит, кто управляет и что горит');
  brain.cmd('alarm', 'light'); ok(!!(await M.wait((m) => m.t === 'light' && m.list && m.list[0] && m.list[0].alarm === 'light')), 'настоящий «Свет»: аварийный свет виден на пульте');
  clearInterval(T); D.stop(); c.kill();
}
