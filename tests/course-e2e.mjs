// СИГНАЛЫ — ЦУ-3: «Ход» — ход главы и помощь мастеру (src/player/flow.js, SG.flow) — настоящий центр (Java), телефоны игроков,
// пульт в телефоне мастера и ноутбук в Chromium. Проверяет: списки «случилось», «идёт», «придёт по часам», «ждёт условия» по заданиям,
// правилам и termPlan; у ждущего — чего не хватает и на чём всё держится; «почему» у задания, события, файла и правила, поиск по названию;
// вручную — задание, событие, правило, файл: сначала окно «точно?», «назад» ничего не делает, сделанное видно на обоих пультах, снятый
// таймер второй раз не приходит; файл — что на телефонах (нет, пришёл, открывал, прочитал, нет связи); кто без дела — что дать; не
// сработавшее само — красным; выключенная автоматика — сказано; без связи — не делает; журнал игры — общий ход и телефон, который не
// ответил (из копии у центра), сам — с блокировкой приложений; копии состояния на ноутбук; загрузка файла честно предупреждает.
// node tests/course-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const shots = resolve(process.argv[3] || '/tmp/sg-shots'), tmp = '/tmp/sg-course';
mkdirSync(shots, { recursive: true }); mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };

const game = JSON.parse(JSON.stringify(g));
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
const rule = (id, name, o) => Object.assign({ id, name, chapters: [1], actions: [] }, o);
game.blocks = game.blocks.filter((b) => !b.story).concat([
  { id: 'fA', title: 'Схема насосной', section: 'Документы', story: true, chapter: 1, who: ['aC'], openMin: 200, readSec: 600, items: [{ type: 'text', text: 'Проба.' }] },
  { id: 'fB', title: 'Памятка смены', section: 'Документы', chapter: 1, who: ['aB'], items: [{ type: 'text', text: 'Проба.' }] },
]);
game.shared = [{ name: 'cnt', label: 'Готовность шлюза', value: 0 }];
game.tasks = [
  tk({ id: 'k1', title: 'Пуск насоса', who: ['aA'], doneEvent: 'c-power' }),
  tk({ id: 'k2', title: 'Общий ремонт', who: ['aA', 'aB'], open: 'manual', asgBy: 'master' }),
  tk({ id: 'k3', title: 'Проверка труб', who: ['aC'], open: 'event', openEvent: 'c-power', openMin: 190 }),
  tk({ id: 'k4', title: 'Отчёт о трубах', who: ['aC'], after: ['k3'] }),
  tk({ id: 'k5', title: 'Обход палубы', who: ['aB'], open: 'manual', note: 'Дать, если скучает' }),
  tk({ id: 'k6', title: 'Дело второй главы', who: ['aA'], chapter: 2 }),
];
game.taskBoss = ''; game.notices = []; game.votes = []; game.codes = game.codes || [];
game.rules = [
  rule('r-power', 'Глава 1: насос заработал — схема связисту', { on: 'event', event: 'c-power', actions: [{ type: 'open', blocks: ['fA'], to: ['aC'] }, { type: 'term', name: 'cnt', op: 'add', value: 1 }] }),
  rule('r-120', 'Глава 1: проверка связи', { on: 'chapter', chapter: 1, minutes: 120, chapters: [], actions: [{ type: 'notify', title: 'ПРОВЕРКА СВЯЗИ', text: 'проба', to: [] }] }),
  rule('r-min', 'Глава 1: шлюз — не раньше 2:30', { on: 'chapter', chapter: 1, minutes: 150, chapters: [], actions: [{ type: 'term', name: 'cnt', op: 'add', value: 1 }] }),
  rule('r-door', 'Глава 1: шлюз открыт', { on: 'var', var: 'cnt', op: '>=', value: '2', actions: [{ type: 'event', name: 'c-door' }, { type: 'notify', title: 'ШЛЮЗ ОТКРЫТ', text: 'проба', to: [] }] }),
  rule('r-back', 'Глава 1: насос остыл', { on: 'event', event: 'c-back', actions: [{ type: 'notify', title: 'НАСОС ОСТЫЛ', text: 'проба', to: [] }] }),
  rule('r-tech', 'Глава 1: служебная отметка', { on: 'event', event: 'c-power', actions: [{ type: 'term', name: 'mark', value: 1 }] }),
  rule('r-two', 'Глава 2: другое', { on: 'event', event: 'c-power', chapters: [2], actions: [{ type: 'notify', title: 'НЕ СЕЙЧАС', to: [] }] }),
];
game.termPlan = [{ ch: 1, after: '', min: 0, event: '', title: 'Пробуждение станции', takes: 3, who: [] }, { ch: 1, after: 'c-power', min: 0, event: '', title: 'Запись о насосе', takes: 5, who: [] }, { ch: 1, after: 'c-power', min: 10, event: 'c-back', title: '', takes: 0, who: [] }, { ch: 1, after: '', min: 100, event: '', title: 'Общий сбор', takes: 5, who: ['aA', 'aB'] }];
game.chapters[0].limit = 240;
const pack = await makePack(game);

buildJava();
const file = tmp + '/center.json'; if (existsSync(file)) rmSync(file);
const PORT = 18866;
let center = await startCenter(PORT, file);
const web = spawn('python3', ['-m', 'http.server', '8779', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch(), errors = [];
const watch = (p, n) => { p.on('pageerror', (e) => errors.push(n + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|vibrate|favicon|404/.test(m.text())) errors.push(n + ' console: ' + m.text()); }); };
async function phone(name, code) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }), p = await ctx.newPage(); watch(p, name);
  await p.addInitScript(() => { window.SG_KEEP_MS = 700; });
  await p.goto('http://127.0.0.1:8779/www/'); await p.locator('#scr-boot.on').waitFor(); await p.setInputFiles('#file', { name: 't.sgpack', mimeType: 'application/zip', buffer: pack }); await p.locator('#scr-login.on').waitFor();
  await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), 'SGNET:ws://127.0.0.1:' + PORT);
  if (code) { await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), code); await waitFor(() => p.evaluate(() => window.SGNet.up && !!window.sgPlayer.P.acc())); }
  await p.evaluate(() => { window.__t = []; new MutationObserver(() => window.__t.push(document.getElementById('dlg-title').textContent)).observe(document.getElementById('dlg-title'), { childList: true }); });
  await clear(p); return p;
}
const clear = (p) => p.evaluate(() => { const P = window.sgPlayer.P; for (let i = 0; i < 12 && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg'; i++) P.closeTop(); });
const ph = { aA: await phone('aA', '111111'), aB: await phone('aB', '222222'), aC: await phone('aC', '333333') };
const pM = await phone('мастер', '');
await pM.evaluate(() => { const P = window.sgPlayer.P; P.state.masterDev = true; P.save(); P.helloNet(); });
await waitFor(() => pM.evaluate(() => window.SGNet.up && window.SGNet.peers.length >= 4)); await clear(pM);
await pM.evaluate(() => window.sgPlayer.P.console());
const dctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await dctx.addInitScript((u) => { window.__files = []; window.sgDesk = { version: 'проба', find: () => Promise.resolve(u), save: (n, t, k) => { window.__files.push([n, t, k]); return Promise.resolve({ where: '/папка/' + n }); }, folder: () => { window.__folder = 1; } }; }, 'ws://127.0.0.1:' + PORT);
const pD = await dctx.newPage(); watch(pD, 'ноутбук');
await pD.goto('http://127.0.0.1:8779/desk/'); await pD.locator('#scr-boot.on').waitFor(); await pD.setInputFiles('#file', { name: 't.sgpack', mimeType: 'application/zip', buffer: pack });
await pD.locator('#dk-login').waitFor(); await pD.fill('#dk-code', '98765432'); await pD.keyboard.press('Enter'); await waitFor(() => pD.evaluate(() => window.SGNet.up));
const L = (p, l) => p.evaluate((x) => (document.querySelector('.flv [data-l="' + x + '"]') || {}).innerText || '', l), dlg = (p) => p.evaluate(() => { const d = document.querySelector('#dlg.on'); return d ? d.innerText : ''; });
const why = (k, id) => pD.evaluate(([k, id]) => { const o = window.sgPlayer.P.flow().why(k, id); return { s: o.s, line: o.line, why: o.why.map((x) => x.t).join(' | '), then: o.then.join(' | '), root: o.root && o.root.t, acts: o.acts.map((a) => a.op).join() }; }, [k, id]);
const press = async (p, t) => { await p.locator('#dlg.on .btn', { hasText: t }).first().click(); await sleep(150); }, open = async (p, k, id) => { await clear(p); await p.evaluate(([k, id]) => window.sgPlayer.P.flowWhy(k, id), [k, id]); await sleep(60); };
const S = (p, k) => p.evaluate((x) => window.SGNet.state[x], k);

console.log('До начала и начало главы');
await pD.locator('#dk-mode button', { hasText: 'Ход' }).click();
ok(await pD.locator('.flv').isVisible() && /ещё не начата/.test(await L(pD, 'top')) && !(await pD.locator('#dk-cards').isVisible()), 'глава не начата — так и сказано; список вместо карточек');
await pM.evaluate(() => window.SGNet.set('chapter', { n: 1, at: window.SGNet.now(), force: true }));
ok(await waitFor(async () => /Пробуждение станции/.test(await L(pD, 'live')) && /Пуск насоса/.test(await L(pD, 'live'))), 'идёт: сцена у терминала (termPlan) и задание — у кого');
ok(/Проверка связи/i.test(await L(pD, 'soon')) && /2:00/.test(await L(pD, 'soon')) && /Общий сбор/.test(await L(pD, 'soon')) && /Предел главы/.test(await L(pD, 'soon')), 'по часам: правила, сцены, предел главы');
const w0 = await L(pD, 'wait');
ok(/Запись о насосе/.test(w0) && /Ждёт: задание «Пуск насоса»/.test(w0) && /не позже 3:10/.test(w0), 'ждёт условия: сцена и задание — кто держит и запасной срок');
ok(/Шлюз открыт/.test(w0) && /Дальше по цепочке/.test(w0) && /Отчёт о трубах/.test(w0), 'дальше по цепочке: правило по переменной, задание после другого');
ok(/Открывает только мастер — 2/.test(w0) && !/другое|Дело второй/.test(w0), 'что открывает мастер — отдельно; чужая глава не показана');
ok(!/служебная/.test(w0) && !/Шлюз — не раньше/.test(await L(pD, 'soon')), 'служебное спрятано');
await pD.locator('.fl-tech input').check(); await sleep(100);
ok(/Шлюз — не раньше 2:30/.test(await L(pD, 'soon')), 'и показывается галочкой'); await pD.locator('.fl-tech input').uncheck();

console.log('Почему не происходит');
let y = await why('task', 'k3');
ok(/Ещё не открыто/.test(y.line) && /ждёт события: «Запись о насосе»/.test(y.why) && /Пуск насоса.*Инженер Тест, идёт/.test(y.why) && /не позже 3:10/.test(y.why), 'задание: событие, кто его даёт, когда откроется само');
y = await why('task', 'k4'); ok(/Проверка труб.*ещё не открыто/.test(y.why) && /Пуск насоса/.test(y.root), 'задание после другого: чего ждёт и на чём держится вся цепочка');
y = await why('rule', 'r-door'); ok(/Готовность шлюза; нужно ≥ 2, сейчас 0/.test(y.line) && /по часам: 2:30/.test(y.why) && /насос заработал/.test(y.why), 'правило по переменной: сколько есть, сколько нужно и что прибавит');
y = await why('file', 'fA'); ok(/ещё не открывал/.test(y.line) && /насос заработал/.test(y.why) && /не позже 3:20/.test(y.why), 'файл: какое правило откроет, запасной срок');
y = await why('task', 'k6'); ok(/главы 2/.test(y.line) && !y.acts, 'задание другой главы — сказано, кнопок нет');
await pD.fill('.fl-find', 'труб'); await sleep(200); ok(/Проверка труб/.test(await pD.locator('.fl-found').innerText()) && /Отчёт о трубах/.test(await pD.locator('.fl-found').innerText()), 'поиск по названию');
await pD.locator('.fl-found .fl-r').first().click(); await sleep(150);
ok(/Проверка труб/i.test(await dlg(pD)) && !(await pD.locator('.fl-found').isVisible()), 'найденное — сразу разбор');
await pD.locator('#dlg .fl-w.link').first().click(); await sleep(150); ok(/Запись о насосе/i.test(await dlg(pD)) && /НАЗАД/.test(await dlg(pD)), 'строка ведёт глубже — к событию'); await press(pD, 'НАЗАД'); ok(/Проверка труб/i.test(await dlg(pD)), '«назад» — к заданию');
await pD.screenshot({ path: shots + '/course-why.png' });
await clear(pD); await pD.evaluate(() => window.sgPlayer.P.consoleGo('tasks', 'ЗАДАНИЯ')); await pD.evaluate(() => document.querySelector('.ctask[data-task=k3] .ctask-why').click()); await sleep(150);
ok(/Проверка труб/i.test(await dlg(pD)), '«Почему?» — и у задания во вкладке «ЗАДАНИЯ»');

console.log('Файл: что на телефонах');
await open(pD, 'file', 'fA'); ok(await waitFor(async () => /Пилот Тест — нет у него/.test(await dlg(pD))), 'файла ещё нет — ответил сам телефон');
await open(pD, 'file', 'fB'); await press(pD, 'Открыть сейчас');
ok(/ОТКРЫТЬ ФАЙЛ/.test(await dlg(pD)) && !(await ph.aB.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('fB'))), 'открыть вручную — сначала окно «точно?»');
await press(pD, 'НАЗАД'); ok(/Памятка смены/i.test(await dlg(pD)) && !(await ph.aB.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('fB'))), '«назад» — ничего не сделано');
await press(pD, 'Открыть сейчас'); await press(pD, 'Открыть');
ok(await waitFor(() => ph.aB.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('fB'))), 'подтвердили — файл у игрока'); await clear(ph.aB);
await open(pD, 'file', 'fB'); ok(await waitFor(async () => /Медик Тест — пришёл, не открывал/.test(await dlg(pD))), 'пришёл, не открывал');
await ph.aB.evaluate(() => { const P = window.sgPlayer.P; P.openBlock(window.SG.byId(P.game.blocks, 'fB')); }); await sleep(300);
await open(pD, 'file', 'fB'); ok(await waitFor(async () => /Медик Тест — открывал/.test(await dlg(pD))), 'открывал');

console.log('Сделать вручную');
await open(pD, 'task', 'k2'); await press(pD, 'Открыть сейчас'); await press(pD, 'Открыть'); ok(await waitFor(() => S(ph.aA, 'taskopen:k2')), 'задание открыто раньше условия');
ok(await waitFor(async () => /Общий ремонт[\s\S]*ждёт назначения/.test(await L(pD, 'live'))), 'в «Идёт» — ждёт назначения');
await open(pD, 'task', 'k2'); await press(pD, 'Назначить'); await press(pD, 'Медик'); ok(/НАЗНАЧИТЬ/.test(await dlg(pD)) && !(await S(pD, 'taskasg:k2')), 'назначить — кому, потом «точно?»'); await press(pD, 'Назначить');
ok(await waitFor(async () => { const v = await S(ph.aB, 'taskasg:k2'); return v && v.acc === 'aB' && v.by === 'master'; }), 'назначено выбранному');
await open(pD, 'rule', 'r-120'); await press(pD, 'Сделать сейчас'); ok(/СДЕЛАТЬ СЕЙЧАС/.test(await dlg(pD)) && /ПРОВЕРКА СВЯЗИ/.test(await dlg(pD)) && /второй раз не придёт/.test(await dlg(pD)), 'правило раньше срока — окно говорит, что случится');
await press(pD, 'Сделать сейчас');
ok(await waitFor(() => ph.aA.evaluate(() => { if (window.__t.some((x) => /ПРОВЕРКА СВЯЗИ/.test(x))) return true; const P = window.sgPlayer.P; if (P.stack.length && P.stack[P.stack.length - 1].id === 'dlg') P.closeTop(); return false; })), 'уведомление пришло игрокам сразу'); await clear(ph.aA);
const tm = await pD.evaluate(() => window.sgPlayer.P.dumpCenter({ light: true }).then((d) => Object.values(d.timers).map((x) => x.rid))); ok(!tm.includes('r-120') && tm.includes('r-min'), 'таймер сделанного снят, остальные на месте');
ok(await waitFor(async () => /Проверка связи/i.test(await L(pD, 'past')) && !/Проверка связи/i.test(await L(pD, 'soon'))), 'перешло из «придёт» в «случилось»');
await open(pD, 'ev', 'c-power'); const evT = await dlg(pD); await press(pD, 'Прислать событие'); ok(/Схема насосной/.test(evT) && /ПРИСЛАТЬ СОБЫТИЕ/.test(await dlg(pD)) && /ещё раз/.test(await dlg(pD)), 'событие: что даст, предупреждение о повторе'); await press(pD, 'Прислать событие');
ok(await waitFor(() => ph.aC.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('fA') && !!window.SGNet.state['taskopen:k3'])), 'правила центра сработали: файл и задание у игрока'); await clear(ph.aC);
ok(await waitFor(async () => /Запись о насосе[\s\S]*ещё 5 мин/.test(await L(pD, 'live')) && /Проверка труб/.test(await L(pD, 'live'))), 'сцена и задание — в «Идёт»');
ok(await waitFor(async () => (await why('rule', 'r-power')).s === 'done' && (await why('ev', 'c-power')).s === 'done'), 'центр сказал пульту, что правило сработало');
ok(/0:10[\s\S]*Насос остыл/.test(await L(pD, 'soon')), 'терминал пришлёт своё через 10 минут — в «придёт по часам»');
await open(pD, 'file', 'fA'); ok(/Открыт центром в 0:0/.test(await dlg(pD)), 'файл: когда открыт');

console.log('Второй пульт — телефон мастера');
await clear(pM); await pM.evaluate(() => window.sgPlayer.P.consoleGo('over')); await pM.locator('.ov-mode button', { hasText: 'Ход главы' }).click();
ok(await waitFor(async () => /Проверка связи/i.test(await L(pM, 'past')) && /Проверка труб/.test(await L(pM, 'live'))) && await pM.evaluate(() => window.SGNet.acts.some((a) => /ХОД ГЛАВЫ · .*Прислать событие/.test(a.n) && /Ноутбук/.test(a.by.name))), 'ОБЗОР → «Ход главы»: то же самое; кто нажал — видно');
await pM.screenshot({ path: shots + '/course-phone.png' });
await pM.evaluate(() => { window.sgPlayer.P.consoleGo('chapter'); [...document.querySelectorAll('#console .btn')].find((b) => /^Ход главы/.test(b.textContent)).click(); }); await sleep(200);
ok(await pM.locator('.flv').isVisible(), 'кнопка «Ход главы» есть и во вкладке «ГЛАВА»');

console.log('Кто без дела');
await pM.evaluate(() => { const N = window.SGNet, t = N.now() - 21 * 60000; N.set('chapter', { n: 1, at: t, force: true }); N.set('rest:aB', { ch: 1, at: t }); N.set('task:k2', { st: 'done', acc: 'aB', at: t, by: 'master' }); });
await ph.aB.evaluate(() => { const P = window.sgPlayer.P; while (P.stack.length) P.closeTop(); });
ok(await waitFor(async () => /Медик Тест — без дела 2\d мин/.test(await L(pD, 'top')), 12000), 'дольше 15 минут без дела — строкой сверху');
await clear(pD); await pD.locator('.fl-idle').first().click(); await sleep(150); const gv = await dlg(pD);
ok(/ЧТО ДАТЬ: Медик/i.test(gv) && /Обход палубы/.test(gv) && /Дать, если скучает/.test(gv) && !/Проверка труб\n/.test(gv.replace(/помочь[\s\S]*/, '')), 'что можно дать: только его задания, с пометкой мастеру');
await pD.screenshot({ path: shots + '/course-give.png' });
await pD.locator('[data-give-id=k5] .btn').click(); await sleep(100); await press(pD, 'Открыть'); ok(await waitFor(() => ph.aB.evaluate(() => (window.sgPlayer.P.tasksOpen() || []).some((t) => t.id === 'k5'))), 'открыли — задание у игрока');
await clear(pD); await pD.locator('#dk-mode button', { hasText: 'Обзор' }).click();
await pD.evaluate(() => window.sgPlayer.P.overFlag('aB', 'idle')); await sleep(150); ok(/ЧТО ДАТЬ: Медик/.test(await dlg(pD)), 'пометка «без дела» на карточке — туда же'); await clear(pD);

console.log('Не сработало само, автоматика, нет связи');
await pD.evaluate(() => { const P = window.sgPlayer.P, i = P.flowInfo(), N = window.SGNet; i.at = N.now() - 9e6; delete i.fired['r-120']; N.state.chapter = { n: 1, at: N.now() - 130 * 60000 }; P.flowChanged(); }); await sleep(1200);
ok(/Не сработало само: 1/.test(await pD.evaluate(() => document.getElementById('dk-warn').innerText)), 'должно было прийти по часам, а центр не выполнил — предупреждение на обзоре');
await pD.locator('#dk-warn .dk-c', { hasText: 'Не сработало' }).click(); await sleep(200);
ok(/Не сработало в 2:00: Проверка связи/i.test(await L(pD, 'top')) && /центр его не выполнил/.test((await why('rule', 'r-120')).line), 'щелчок — в «Ход», что именно и почему');
ok(await pD.evaluate(() => { const P = window.sgPlayer.P, i = P.flowInfo(), r = window.SG.byId(P.game.rules, 'r-back'), c = r.chapters, f = i.fired['r-back']; r.chapters = []; i.fired['r-back'] = window.SGNet.state.chapter.at - 600000; const x = P.flow().why('rule', 'r-back').line; r.chapters = c; if (f) i.fired['r-back'] = f; else delete i.fired['r-back']; return x; }) === 'Сработало до начала этой главы.', 'сработало в прошлой главе — так и сказано, а не «в 0:00»');
await pM.evaluate(() => { const N = window.SGNet; N.set('chapter', { n: 1, at: N.now() - 21 * 60000, force: true }); N.set('auto', false); });
ok(await waitFor(async () => /Автоматика выключена/.test(await L(pD, 'top'))) && /Автоматика выключена/.test((await why('rule', 'r-min')).why), 'автоматика выключена — сказано и в списке, и в разборе');
await pM.evaluate(() => window.SGNet.set('auto', true));
await sleep(300); center.kill(); await waitFor(() => pD.evaluate(() => !window.SGNet.up));
await open(pD, 'task', 'k3'); await press(pD, 'Засчитать'); ok(/НЕТ СВЯЗИ/.test(await dlg(pD)), 'без связи — «не выполнено», ничего не копится'); await clear(pD);
center = await startCenter(PORT, file); await waitFor(() => pD.evaluate(() => window.SGNet.up), 20000); await waitFor(() => ph.aC.evaluate(() => window.SGNet.up), 20000);
ok(await waitFor(async () => (await why('rule', 'r-power')).s === 'done' || (await pD.evaluate(() => !!window.sgPlayer.P.flowInfo().fired['r-power']))) && !(await S(pD, 'task:k3')), 'центр перезапущен — что было, помнит');

console.log('Журнал, копии, загрузка');
const files = () => pD.evaluate(() => window.__files);
await pD.evaluate(() => window.sgPlayer.P.keeping());
ok(await waitFor(async () => (await files()).some((f) => f[2] === 'copy' && /^signaly-kopiya-\d{8}-\d{4}-g1\.json$/.test(f[0]) && JSON.parse(f[1]).state.chapter.n === 1)), 'копия состояния — на ноутбук сама');
await pD.evaluate(() => window.sgPlayer.P.consoleGo('net', 'ЗАПАСНОЙ ЦЕНТР')); ok(/Последняя копия — \d\d:\d\d/.test(await pD.evaluate(() => document.getElementById('dk-copy').textContent)), 'во вкладке «СЕТЬ» — когда последняя');
await waitFor(async () => (await pD.evaluate(() => window.sgPlayer.P.dumpCenter({ light: true }).then((d) => ((((d.keeps || {}).aC || {}).data || {}).jr || []).length))) > 1, 10000);
await ph.aC.close(); await sleep(400);
await pD.evaluate(() => { window.SG_JR_MS = 1500; }); await pM.evaluate(() => window.SGNet.set('lock', { on: true, at: window.SGNet.now() })); await waitFor(() => S(pD, 'lock')); await pD.evaluate(() => window.sgPlayer.P.keeping());
ok(await waitFor(async () => (await files()).filter((f) => /^signaly-zhurnal-/.test(f[0])).length === 2, 12000), 'приложения заблокированы — журнал сохранён сам, два файла');
const jr = (await files()).find((f) => /zhurnal.*txt/.test(f[0]))[1];
ok(/=== Ход игры ===/.test(jr) && /МАСТЕР \(ноутбук\): ХОД ГЛАВЫ/.test(jr) && /Запись о насосе \(вручную\)/.test(jr) && /Проверка связи/i.test(jr), 'в журнале — общий ход: события, правила, что делал мастер');
ok(/=== Пилот Тест — телефон не ответил, запись центра/.test(jr) && /=== Инженер Тест ===/.test(jr) && /Глава 1/.test(jr), 'телефон не ответил — его журнал из копии у центра');
const old = JSON.parse((await files()).find((f) => f[2] === 'copy')[1]); old.at = Date.now() - 40 * 60000; const nCopy = (await files()).filter((f) => f[2] === 'copy').length;
await pD.evaluate(() => window.sgPlayer.P.consoleGo('net', 'ЗАПАСНОЙ ЦЕНТР')); await pD.setInputFiles('#state-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
ok(await waitFor(async () => /Сохранено 40 мин назад, глава 1/.test(await dlg(pD))) && /Назад вернётся только центр/.test(await dlg(pD)) && !/ДРУГОЙ/.test(await dlg(pD)), 'загрузка старого файла: сколько ему и чем обернётся');
await press(pD, 'Загрузить'); ok(await waitFor(async () => (await files()).filter((f) => f[2] === 'copy').length > nCopy) && await waitFor(async () => !(await S(ph.aA, 'lock')), 15000), 'перед загрузкой — копия нынешнего; загружено');
await pD.setInputFiles('#state-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Object.assign({}, old, { epoch: 'чужая' }))) }); ok(await waitFor(async () => /ДРУГОЙ игры/.test(await dlg(pD))), 'файл другой игры — сказано'); await clear(pD);

console.log('Экран');
await waitFor(() => pD.evaluate(() => window.SGNet.up), 15000);
const fits = () => pD.evaluate(() => { const bad = [], d = document.documentElement, r = (e) => e.getBoundingClientRect(); if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) bad.push('страница');
  const m = r(document.getElementById('dk-main')), b = r(document.getElementById('dk-btns')); document.querySelectorAll('.fl-s').forEach((s) => { const x = r(s); if (x.right > m.right || x.bottom > b.top + 1 || x.height < 90) bad.push(s.className); const l = s.querySelector('.fl-l'); if (l.scrollWidth > l.clientWidth + 1) bad.push(s.className + ' вширь'); });
  const box = document.querySelector('#dlg.on .dlg-box'); if (box) { const x = r(box); if (x.top < 0 || x.bottom > innerHeight || box.scrollWidth > box.clientWidth + 1) bad.push('окно'); } return bad.join(', '); });
for (const [w, hh] of [[1920, 1080], [1366, 768], [1280, 720]]) {
  await pD.setViewportSize({ width: w, height: hh }); await sleep(250); const b = await fits(); await open(pD, 'task', 'k3'); const b2 = await fits(); await clear(pD); ok(!b && !b2, w + '×' + hh + ' — всё помещается, и окно разбора' + (b || b2 ? ': ' + b + ' ' + b2 : ''));
  await pD.screenshot({ path: shots + '/course-' + w + '.png' });
}
ok(await pD.evaluate(() => { const t = performance.now(); for (let i = 0; i < 20; i++) window.sgPlayer.P.flow().lists(); return (performance.now() - t) / 20; }) < 30, 'пересчёт списков — доли секунды');
ok(!errors.length, 'ошибок на страницах нет' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); web.kill(); center.kill();
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
