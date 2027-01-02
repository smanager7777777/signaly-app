// СИГНАЛЫ — С3-5: вопросы ассистенту (docs/06, 2е) — настоящий центр (Java), восемь телефонов, пульт, выдуманный «Свет».
// node tests/ask-test.mjs      (нужны JDK; настоящие модули «Света» — SG_LIGHT=<клон signaly-light>: desk.js разбирает ask, reply, hush)
import { rmSync, existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildJava, startCenter } from './net-test.mjs';
import { Sock, Light } from './light-test.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
(0, eval)(readFileSync(resolve(root, 'src/common/logic.js'), 'utf8')); const SG = globalThis.SG;
let passed = 0, failed = 0;
function ok(c, what, more) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what, more === undefined ? '' : JSON.stringify(more)); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* «Свет» с ассистентом: ask, reply, hush — без rev */
class Desk extends Light {
  constructor(port, key, name, o) { super(port, key, name, o); this.asks = []; this.replies = []; this.hushed = 0; this.busy = []; this.drops = []; const was = this.on; this.on = (m) => { if (m.t === 'ask') this.asks.push(m); else if (m.t === 'reply') this.replies.push(m); else if (m.t === 'busy') this.busy.push(m.ms); else if (m.t === 'drop') this.drops.push(m.id); else if (m.t === 'hush') this.hushed++; else was(m); }; }
  st1(id, st, o) { this.send(Object.assign({ t: 'ask', id, st }, o)); }
  async asked(fn, ms = 4000) { const t = Date.now() + ms; while (Date.now() < t) { const x = this.asks.find(fn); if (x) return x; await sleep(15); } return null; }
}
const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const game = (assist) => SG.normalize({ title: 'Проба', version: '1', accounts: names.map((id) => ({ id, name: 'Игрок ' + id, code: '1' + id })), chapters: [{ id: 'c1', name: 'Один' }, { id: 'c2', name: 'Два' }],
  light: { moments: [{ key: 'scene', name: 'Сцена' }] }, assist });
console.log('Вопросы ассистенту');
const g = game({ on: true, name: 'ГОЛОС', max: 60, pause: 1, hush: ['scene', 'ch2'] });
ok(SG.centerRules(g).filter((r) => r.on === 'assist').length === 1 && !SG.centerRules(game({})).some((r) => r.on === 'assist'), 'правило центру — только когда включено; в прежнем пакете ассистента нет');
ok(SG.assistOpen(g, 0) && !SG.assistOpen(game({ on: true, from: 2 }), 1) && SG.assistOpen(game({ on: true, from: 2 }), 2), 'с какой главы');
buildJava();
const file = '/tmp/sg-ask-center.json', port = 18894; if (existsSync(file)) rmSync(file);
let center = await startCenter(port, file);
const url = 'ws://127.0.0.1:' + port, M = new Sock(url); await M.ready; M.send({ t: 'hello', role: 'master', dev: 'dM', name: 'Мастер' });
const ph = {}; for (const id of names) { const p = ph[id] = new Sock(url); await p.ready; p.send({ t: 'hello', role: 'phone', dev: 'd' + id, acc: id, name: 'Игрок ' + id }); await p.wait((m) => m.t === 'welcome'); }
const last = (p) => p.got.filter((m) => m.t === 'asst').pop(), q = (p, id) => ((last(p) || { list: [] }).list || []).find((x) => x.id === id);
const until = async (fn, ms = 3000) => { const t = Date.now() + ms; while (Date.now() < t) { if (fn()) return true; await sleep(15); } return false; };
const asks = () => M.got.filter((m) => m.t === 'asks').pop() || {};
ph.a.send({ t: 'asst', id: 'q0', text: 'Кто здесь?' });
ok(await until(() => (last(ph.a) || {}).err === 'off'), 'в пакете не включено — «молчит»');
M.send({ t: 'rules', ver: '1', list: SG.centerRules(g) });
M.send({ t: 'admin', op: 'light', gen: true }); const KEY = (await M.wait((m) => m.t === 'light' && m.secret)).secret;
ph.a.send({ t: 'asst', id: 'q1', text: 'Где   шлюз?<b>' + 'х'.repeat(200) });
ok(await until(() => (q(ph.a, 'q1') || {}).st === 'hold') && q(ph.a, 'q1').text.length === 60 && !/[<>]/.test(q(ph.a, 'q1').text), '«Света» нет — вопрос ждёт у центра, длина и знаки обрезаны');
ok(await until(() => (asks().list || []).some((x) => x.id === 'q1' && x.name === 'Игрок a') && asks().live === 0), 'пульт видит вопрос сразу, даже без «Света»');
ok(!ph.b.got.some((m) => m.t === 'asst'), 'другой игрок чужих вопросов не видит');
const L = new Desk(port, KEY, 'Ноутбук'); ok(await L.is(() => true), '«Свет» вошёл');
const a1 = await L.asked((m) => m.id === 'q1'); ok(a1 && a1.from === 'Игрок a' && (await until(() => q(ph.a, 'q1').st === 'wait')), 'вопрос ушёл «Свету», у игрока — «в очереди»');
ph.a.send({ t: 'asst', id: 'q1', text: 'повтор' }); ph.a.send({ t: 'asst', id: 'q2', text: 'Ещё?' });
ok(await until(() => last(ph.a).err === 'busy') && L.asks.length === 1, 'повтор после обрыва не двоится; второй вопрос до ответа — «подождите»');
L.st1('q1', 'think'); ok(await until(() => q(ph.a, 'q1').st === 'think'), '«обдумывает»');
L.st1('q1', 'say', { kind: 'say', say: 'Прямо по коридору.' }); L.send({ t: 'say', on: true, id: 'q1', max: 4000 });
ok(await until(() => q(ph.a, 'q1').st === 'say' && q(ph.a, 'q1').say === 'Прямо по коридору.'), '«отвечает» и ответ буквами');
ok(!!(await ph.c.wait((m) => m.t === 'state' && m.key === 'censor:all')), 'фильтр речи на телефонах молчит, пока он говорит');
L.st1('q1', 'done', { kind: 'say', say: 'Прямо по коридору.' }); ok(await until(() => q(ph.a, 'q1').st === 'done'), '«отвечено»');
// восемь сразу
await sleep(1100); const t0 = Date.now(); for (const id of names) { ph[id].send({ t: 'asst', id: 'm' + id, text: 'Вопрос от ' + id }); await until(() => q(ph[id], 'm' + id)); }   // по одному: восемь соединений порядка не хранят
ok(await until(() => L.asks.length === 4 && names.every((id) => ['wait', 'hold'].includes((q(ph[id], 'm' + id) || {}).st))), 'восемь телефонов спросили разом — приняты все за ' + (Date.now() - t0) + ' мс, «Свету» ушли три, остальные — в очереди у центра');
ok(names.slice(3).every((id) => q(ph[id], 'm' + id).st === 'hold' && q(ph[id], 'm' + id).line === true) && !q(ph.a, 'ma').line, 'у остальных — «в очереди», а не «ответ будет позже»');
ok(names.every((id) => last(ph[id]).list.every((x) => x.acc === id)), 'каждый видит только свои');
L.st1('ma', 'done', { kind: 'no', say: 'Доступ ограничен.' }); L.st1('mb', 'done', { kind: 'alarm', say: 'Зову мастера.' });
ok(!!(await L.asked((m) => m.id === 'md')) && !!(await L.asked((m) => m.id === 'me')) && !L.asks.some((m) => m.id === 'mf'), 'ответил — по порядку ушли следующие');
L.st1('mc', 'late'); ok(!!(await L.asked((m) => m.id === 'mc.1')), '«Свет» не успел за свои полторы минуты — вопрос не пропал, ушёл ещё раз');
M.send({ t: 'admin', op: 'assist', id: 'mb', seen: true }); ok(await until(() => asks().list.some((x) => x.id === 'mb' && x.seen === true)), '«подошли» видно всем пультам');
ok(await until(() => (asks().list || []).some((x) => x.id === 'ma' && x.kind === 'no') && asks().list.some((x) => x.id === 'mb' && x.kind === 'alarm')), 'пульт: «в записях нет» и «похоже на беду»');
M.send({ t: 'admin', op: 'assist', id: 'ma', text: 'Спросите Капитана.' });
ok(await until(() => L.replies.some((r) => r.id === 'ma' && r.text === 'Спросите Капитана.') && q(ph.a, 'ma').say === 'Спросите Капитана.'), 'мастер ответил его голосом — и буквами у игрока');
M.send({ t: 'admin', op: 'assist', id: 'mc', drop: true }); ok(await until(() => q(ph.c, 'mc').st === 'drop'), 'мастер снял вопрос'); ok(await until(() => L.drops.includes('mc.1')), 'снятый вопрос снят и у «Света» — вслух не ответит');
ph.d.send({ t: 'admin', op: 'assist', hush: true }); await sleep(150); ok(L.hushed === 0, 'телефон игрока замолчать не велит');
// сцена
L.st1('md', 'say', { kind: 'say', say: 'Начал отвечать' }); L.send({ t: 'say', on: true, id: 'md', max: 9000 }); await sleep(100);
M.send({ t: 'set', key: 'light:scene', value: { at: Date.now(), until: 0 } });
ok(await until(() => L.hushed === 1) && (await until(() => q(ph.d, 'md').st === 'hold' && q(ph.e, 'me').st === 'hold')), 'началась сцена — он замолчал, вопросы вернулись к центру');
L.st1('md', 'drop', { why: 'замолчал' }); L.st1('me', 'drop', { why: 'замолчал' }); await sleep(200);
ok(q(ph.d, 'md').st === 'hold' && asks().list.filter((x) => x.name === 'Игрок d' && x.st !== 'done').length === 1, '«снят» по просьбе центра вопрос не закрывает и не двоит');
ok(await until(() => asks().quiet === true), 'пульт видит: сейчас он молчит');
const was = L.asks.length; await sleep(1200); ok(L.asks.length === was, 'пока сцена — «Свету» ничего не уходит');
M.send({ t: 'set', key: 'light:scene', value: null });
ok(!!(await L.asked((m) => m.id === 'md.1')) && !!(await L.asked((m) => m.id === 'me.1')), 'сцена кончилась — те же вопросы ушли снова, под новым id');
L.st1('md.1', 'done', { kind: 'say', say: 'Теперь целиком.' }); ok(await until(() => q(ph.d, 'md').st === 'done' && q(ph.d, 'md').say === 'Теперь целиком.'), 'ответ пришёл тому, кто спрашивал');
// ассистент и терминал — по очереди
L.send({ t: 'say', on: true, id: 'x', max: 5000 });
ok(await until(() => ph.b.got.some((m) => m.t === 'state' && m.key === 'asay' && m.value && m.value.until > Date.now() + 3000)), 'ассистент заговорил — ключ asay: терминал ждёт и делает тише музыку');
L.send({ t: 'say', on: false, id: 'x' }); ok(await until(() => ph.b.got.filter((m) => m.key === 'asay').pop().value === null), 'договорил — ключ снят');
const T = new Sock(url); await T.ready; T.send({ t: 'hello', role: 'terminal', dev: 'term', name: 'Терминал' }); L.busy = [];
T.send({ t: 'set', key: 'termsay', value: { until: Date.now() + 4000, at: Date.now() } }); ok(await until(() => L.busy.length === 1 && L.busy[0] > 2500 && L.busy[0] <= 4100), 'терминал говорит — «Свету»: не начинать', L.busy);
T.send({ t: 'set', key: 'termsay', value: { until: 0, at: Date.now() } }); ok(await until(() => L.busy.length === 2 && L.busy[1] === 0), 'замолчал раньше — «Свету» сразу', L.busy);
// ассистент на ноутбуке выключен
L.send({ t: 'now', mine: true, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk: { on: false, able: false } });
ok(await until(() => asks().why === 'off' && q(ph.e, 'me').st === 'hold'), 'ассистент на ноутбуке выключен — вопросы ждут у центра, пульт знает почему', asks().why);
L.send({ t: 'now', mine: true, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk: { on: true, able: false } }); ok(await until(() => asks().why === 'able'), 'включён, а отвечать нечем — тоже видно');
const L0 = new Desk(port, KEY, 'Без ассистента'); await L0.is(() => true); L0.send({ t: 'now', mine: false, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk: { on: false, able: false } }); await until(() => (M.got.filter((m) => m.t === 'light').pop().list || []).some((x) => x.name === 'Без ассистента' && x.desk && !x.desk.on));
L.send({ t: 'now', mine: true, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk: { on: true, able: true } });
ok(!!(await L.asked((m) => m.id === 'me.2')) && asks().why === '' && !L0.asks.length, 'снова может — вопрос ушёл ему, а не ноутбуку без ассистента'); L0.close();
L.send({ t: 'say', on: true, id: 'y', max: 30000 }); await until(() => ph.b.got.filter((m) => m.key === 'asay').pop().value);
// ответил, пока связи не было: вопрос уже у другого
for (let i = 0; i < 4; i++) { L.asks.filter((m) => /^m[fgh]/.test(m.id)).forEach((m) => L.st1(m.id, 'done', { kind: 'say', say: 'Да.' })); await sleep(150); }   // очередь у «Света» — свободна
ph.a.send({ t: 'asst', id: 'a2', text: 'Без связи?' }); await L.asked((m) => m.id === 'a2'); L.st1('a2', 'think'); await until(() => q(ph.a, 'a2').st === 'think');
const L9 = new Desk(port, KEY, 'Запасной'); await L9.is(() => true); L9.send({ t: 'now', mine: false, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk: { on: true, able: true } }); await until(() => (M.got.filter((m) => m.t === 'light').pop().list || []).length === 2);
L.st1('a2', 'late'); ok(!!(await L9.asked((m) => m.id === 'a2.1')), 'связь пропала — вопрос у другого ноутбука'); L9.st1('a2.1', 'think'); await until(() => q(ph.a, 'a2').st === 'think');
L.st1('a2', 'drop', { again: true }); await sleep(100); ok(q(ph.a, 'a2').st === 'think', 'прежний «снят» ничего не меняет');
L.st1('a2', 'done', { kind: 'say', say: 'Ответил без связи.', again: true }); ok(await until(() => q(ph.a, 'a2').st === 'done' && q(ph.a, 'a2').say === 'Ответил без связи.') && await until(() => L9.drops.includes('a2.1')), 'прежний ответил, пока связи не было, — ответ принят, второму сказано не отвечать');
const before = asks().list.length; L.st1('давний', 'done', { kind: 'say', text: 'Давний', say: 'Да.', again: true }); await sleep(150); ok(asks().list.length === before, 'рассказ о незнакомом прежнем вопросе — не новый вопрос'); L9.close(); await until(() => asks().live === 1);
// обрыв «Света», телефона
L.close(); ok(await until(() => q(ph.e, 'me').st === 'hold' && asks().live === 0), '«Свет» пропал — вопросы вернулись к центру'); ok(await until(() => ph.b.got.filter((m) => m.key === 'asay').pop().value === null), 'оборвалось на полуслове — терминал больше не ждёт');
const L2 = new Desk(port, KEY, 'Второй'); ok(!!(await L2.asked((m) => m.id === 'me.3')), 'другой ноутбук подхватил');
L2.st1('mic1', 'wait', { from: '' }); L2.st1('mic1', 'done', { from: '', kind: 'no', text: 'С микрофона', say: 'Доступ ограничен.' }); ok(await until(() => asks().list.some((x) => x.text === 'С микрофона' && x.acc === '')), 'вопрос с микрофона ноутбука — на пульте');
ph.e.close(); L2.st1('me.3', 'done', { kind: 'say', say: 'Ответ без связи.' }); await sleep(200);
const e2 = new Sock(url); await e2.ready; e2.send({ t: 'hello', role: 'phone', dev: 'de', acc: 'e', name: 'Игрок e' }); e2.send({ t: 'asst' });
ok(await until(() => (q(e2, 'me') || {}).say === 'Ответ без связи.'), 'телефон вернулся — ответ ждёт его');
M.send({ t: 'set', key: 'chapter', value: { n: 2, at: 1 } }); ok(await until(() => asks().quiet === true), 'молчит и на главе, если велено');
M.send({ t: 'set', key: 'chapter', value: { n: 1, at: 2 } }); await until(() => asks().quiet === false);
const M2 = new Sock(url); await M2.ready; M2.send({ t: 'hello', role: 'master', dev: 'dM2', name: 'Мастер 2' }); ok((await M2.wait((m) => m.t === 'welcome')).asks.list.length > 8, 'второй пульт сразу видит все вопросы');
M.send({ t: 'admin', op: 'reset' }); ok(await until(() => (asks().list || [1]).length === 0 && last(ph.a).list.length === 0), 'сброс игры — вопросов нет');

// настоящий «Свет»: понимает ли desk.js наши сообщения
const real = process.env.SG_LIGHT;
if (real) { const src = readFileSync(resolve(real, 'desk.js'), 'utf8') + readFileSync(resolve(real, 'DOOR.md'), 'utf8'); ok(['ask', 'reply', 'hush'].every((t) => src.includes("'" + t + "'") || src.includes('"t":"' + t + '"')), 'DOOR.md и desk.js «Света» знают ask, reply, hush'); }
[M, M2, L2, e2, ...Object.values(ph)].forEach((x) => { try { x.close(); } catch { /* закрыт */ } }); center.kill ? center.kill() : center.stop && center.stop();
console.log(failed ? 'НЕ ПРОШЛО: ' + failed : 'ВСЁ ХОРОШО (' + passed + ')'); process.exit(failed ? 1 : 0);
