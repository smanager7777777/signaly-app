// СИГНАЛЫ — П47, блок К6, часть К6-а: задания ЗДН — настоящий центр (Java) + «телефоны» и пульт мастера в Chromium.
// Проверяет (06, 299, 352, 417, 551, 600; Т72-30 б, Т72-36 а): группы «ТЕКУЩИЕ» / «ЖДУТ НАЗНАЧЕНИЯ» / «ВЫПОЛНЕННОЕ»;
// один кандидат — сразу ему; несколько — ждёт назначения, пульт назначает, у других пропадает; цепочка «после заданий»;
// открытие по событию и «не позже» N мин от начала главы (правила центра); «каждому своё»; «вместе» и выполнено по событию —
// награду выдаёт телефон первого кандидата один раз (rw); «Выполнено» чужим кодом не засчитывается; серые плашки (вид
// задания); окна «НОВОЕ ЗАДАНИЕ» и «ЗАДАНИЕ ВЫПОЛНЕНО»; жёлтый «!»; «Проверка» (круг, удалённое в «после»).
// П48 (К6-б): назначающий (game.taskBoss) — окно запроса с кандидатами, «СВЕРНУТЬ» и плашка «НАЗНАЧИТЬ»; нет ответа —
// система по меньшему влиянию (by auto); числа влияния и перекос (только «нижние»); двоим по выбору (picks); награда «всем
// участникам» (co); звук «новое задание»; «Точно выполнено?» на пульте; «Проверка» — действие на удалённое задание, «не позже».
// П49 (Т80-1 а, Т80-3 б, Т81-8 в, Т81-12…21; 06, 923, 924, 925): признак перекоса у центра (skew, skew@) и правила «перекос»;
// «только нижним» («вместе» — видят нижние, «одному» — сразу нижнему, снимок taskskew); «в сети» (here:) — «НЕТ СВЯЗИ» в окне,
// система — сначала тех, кто в сети; «вызов» (call:) — пишется с запросом, на пульте «ВЫЗОВ», открыл приложение — снят;
// действия «при получении» (прибор); бейдж — карточка, ответ прибора на бейдж, QR по нажатию на имя, «Проверка» (повтор кода).
// node tests/tasks-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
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
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-tasks';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// задания главы 1 (нейтральные): A — aA, B — aB, C — aC
const game = JSON.parse(JSON.stringify(g));
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
game.tasks = [
  tk({ id: 't1', title: 'Проверить шлюз', who: ['aA'], view: 'hideReward', text: 'Осмотреть шлюз 2.', reward: 'доступ к складу',
    actions: [{ type: 'notify', title: 'НАГРАДА ОДИН', text: 'выдано', to: 'self' }] }),
  tk({ id: 't2', title: 'Починить насос', who: ['aA', 'aB'], view: 'closed', after: ['t1'], text: 'Насос в отсеке 4.', reward: 'запчасть', asgBy: 'master' }),
  tk({ id: 't3', title: 'Сверить журнал', who: ['aA', 'aB'], mode: 'each', open: 'event', openEvent: 'ev3' }),
  tk({ id: 't4', title: 'Запустить генератор', who: ['aB', 'aC'], mode: 'team', doneEvent: 'ev4',
    actions: [{ type: 'notify', title: 'НАГРАДА ЧЕТЫРЕ', text: 'выдано', to: 'self' }] }),
  // «не позже» 3 с: открывается, хотя «после» (t6) не выполнено и не откроется
  tk({ id: 't5', title: 'Обход по таймеру', who: ['aC'], after: ['t6'], openMin: 0.05 }),
  tk({ id: 't6', title: 'Никогда', who: ['aC'], open: 'manual' }),
  // П48 (К6-б)
  tk({ id: 'b1', title: 'Осмотр трюма', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 'b2', title: 'Спорный ремонт', who: ['aA', 'aB'], open: 'manual', infKind: 'dispute' }),
  tk({ id: 'b3', title: 'На двоих', who: ['aA', 'aB', 'aD'], open: 'manual', picks: 2,
    actions: [{ type: 'notify', title: 'НАГРАДА ВЫПОЛНИВШЕМУ', text: 'выдано', to: 'self' }, { type: 'notify', title: 'НАГРАДА УЧАСТНИКАМ', text: 'выдано', to: 'self', co: true }] }),
  tk({ id: 'b4', title: 'Обделённым', who: ['aA', 'aB', 'aD'], open: 'manual' }),
  tk({ id: 'b5', title: 'Вместе с наградой', who: ['aA', 'aB'], mode: 'team', open: 'manual',
    actions: [{ type: 'notify', title: 'НАГРАДА ПЯТЬ', text: 'выдано', to: 'self' }, { type: 'notify', title: 'НАГРАДА ПЯТЬ ВСЕМ', text: 'выдано', to: 'self', co: true }] }),
  // П49
  tk({ id: 'sk1', title: 'Перекос замечен', who: ['aE'], open: 'manual' }),
  tk({ id: 'sk2', title: 'Обделённому', who: ['aE'], open: 'manual' }),
  tk({ id: 'lw1', title: 'Находка нижним', who: ['aA', 'aB', 'aE'], mode: 'team', open: 'manual', low: true }),
  tk({ id: 'lw2', title: 'Поломка нижнему', who: ['aA', 'aB', 'aE'], open: 'manual', low: true }),
  tk({ id: 'on1', title: 'Кто в сети', who: ['aA', 'aB', 'aD'], open: 'manual' }),
  tk({ id: 'ga1', title: 'С прибором', who: ['aA'], open: 'manual', getActions: [{ type: 'app', app: 'pL' }] }),
];
game.taskBoss = 'aC';
// П49: правила «перекос влияния» — перекос появился; персонаж E стал «нижним»
game.rules.push({ id: 'rSk', name: 'перекос', on: 'skew', side: '', chapters: [], actions: [{ type: 'task', task: 'sk1', op: 'open' }] },
  { id: 'rSkE', name: 'нижний E', on: 'skew', side: 'low', acc: 'aE', chapters: [], actions: [{ type: 'task', task: 'sk2', op: 'open' }] });
// П49: бейдж B задан явно; прибор A («Детектор лжи») отвечает на бейдж B
game.accounts.find((a) => a.id === 'aB').badge = 'ID-MEDIC';
game.codes.push(
  { id: 'kT6', code: 'T6DONE', actions: [{ type: 'task', task: 't6', op: 'done' }] },
  { id: 'kT5', code: 'T5DONE', actions: [{ type: 'task', task: 't5', op: 'done' }] },
  { id: 'kT1', code: 'T1DONE', actions: [{ type: 'task', task: 't1', op: 'done' }] },
  { id: 'kT2', code: 'T2DONE', actions: [{ type: 'task', task: 't2', op: 'done' }] },
  { id: 'kT3', code: 'T3DONE', actions: [{ type: 'task', task: 't3', op: 'done' }] },
  { id: 'kE3', code: 'EV3', actions: [{ type: 'event', name: 'ev3' }] },
  { id: 'kE4', code: 'EV4', actions: [{ type: 'event', name: 'ev4' }] },
  ...['b1', 'b2', 'b3', 'b4', 'b5'].map((id) => ({ id: 'kO' + id, code: 'O' + id.toUpperCase(), actions: [{ type: 'task', task: id, op: 'open' }] })),
  { id: 'kB3', code: 'B3DONE', actions: [{ type: 'task', task: 'b3', op: 'done' }] },
  { id: 'kB5', code: 'B5DONE', actions: [{ type: 'task', task: 'b5', op: 'done' }] },
  ...['lw1', 'lw2', 'on1', 'ga1'].map((id) => ({ id: 'kO' + id, code: 'O' + id.toUpperCase(), actions: [{ type: 'task', task: id, op: 'open' }] })),
  { id: 'kBdg', code: 'ID-MEDIC', app: 'pL', answer: 'ДЕБАТЫ НАЧАЛИСЬ' });
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18816;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8769', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch();
const errors = [];
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8769/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const waitFor = async (fn, ms = 6000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
// окна по одному (верхнее), до пустого (14, ошибка 10)
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); }); await sleep(120); } };
const titles = (p) => p.evaluate(() => (window.__dlgLog || []).slice());
const ids = (p, kind) => p.evaluate((k) => window.sgPlayer.P['tasks' + k]().map((t) => t.id).join(','), kind);
const tst = (p) => p.evaluate(() => window.sgPlayer.P.taskState());

console.log('Задания ЗДН (П47, К6-а: 06 — 299, 352, 417, 551, 600; Т72-30 б, Т72-36 а)');
// журнал заголовков окон — без ожиданий по времени
const logDlg = (p) => p.evaluate(() => {
  window.__dlgLog = [];
  const P = window.sgPlayer.P, d0 = P.dialog;
  if (d0.__log) return;   // уже обёрнуто — только новый журнал
  P.dialog = function (o) { window.__dlgLog.push((o && o.title) || ''); return d0.apply(this, arguments); };
  P.dialog.__log = true;
});
const pM = await phone('M'), pA = await phone('A'), pB = await phone('B'), pC = await phone('C');
await enter(pM, NET); await closeDlg(pM);
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
await pM.locator('#console.on').waitFor();
await pM.locator('label', { hasText: 'Этот телефон — мастерский' }).locator('input').check();
for (const [p, login] of [[pA, '111111'], [pB, '222222'], [pC, '333333']]) {
  await logDlg(p);
  await enter(p, NET); await closeDlg(p);
  await enter(p, login);
  await p.locator('#scr-main.on').waitFor();
}
ok(await waitFor(async () => (await pM.locator('.peer.on').count()) >= 3, 8000), 'пульт видит телефоны');
// глава 1 — старт таймеров центра (задание t5 — через 3 с)
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 1, at: window.sgPlayer.net.now(), force: true }));

// 1. один кандидат — сразу ему; окно «НОВОЕ ЗАДАНИЕ»; жёлтый «!»
ok(await waitFor(async () => (await ids(pA, 'Open')) === 't1'), 'A: «Проверить шлюз» в «Текущих» (кандидат один — сразу ему)');
ok(await waitFor(async () => (await titles(pA)).includes('НОВОЕ ЗАДАНИЕ')), 'A: окно «НОВОЕ ЗАДАНИЕ»');
await closeDlg(pA);
ok(await pA.evaluate(() => window.sgPlayer.P.alertKind()) === 'yellow', 'A: «!» жёлтый — невыполненное задание');
ok((await ids(pA, 'Wait')) === '' && (await ids(pB, 'Open')) === 't4', 'A: «Починить насос» скрыто до «Проверить шлюз» (цепочка); B: «вместе» — сразу');
await pA.evaluate(() => window.sgPlayer.P.setTab('tasks'));
ok(await pA.locator('#tab-tasks .section.zdn-now').textContent() === 'ТЕКУЩИЕ' && await pA.locator('#tab-tasks .item.task[data-task=t1]').count() === 1, 'ЗДН: группа «ТЕКУЩИЕ» с заданием');
await pA.evaluate(() => document.querySelector('#tab-tasks .item.task[data-task=t1]').click());
ok(await waitFor(async () => /Осмотреть шлюз 2\./.test(await pA.locator('#dlg.on .dlg-text').textContent()) && /▒▒▒/.test(await pA.locator('#dlg.on .dlg-text').textContent())),
  'окно задания: текст открыт, награда — серой плашкой до выполнения (вид «награда после выполнения»)');
await pA.screenshot({ path: `${shots}/tasks-1-open.png` });
await closeDlg(pA);

// 2. чужой код «выполнено» не засчитывается; свой — выполнено, награда себе, окно, цепочка открыла «Починить насос»
await enter(pB, 'T1DONE'); await sleep(300); await closeDlg(pB);
ok(!((await tst(pA))['task:t1']), 'B ввёл «выполнено» чужого задания — не засчитано');
await enter(pA, 'T1DONE');
// окна идут очередью (P.later): закрывать по одному, пока не появятся оба
ok(await waitFor(async () => { await closeDlg(pA); const t = await titles(pA); return t.includes('ЗАДАНИЕ ВЫПОЛНЕНО') && t.includes('НАГРАДА ОДИН'); }), 'A: выполнено — окно «ЗАДАНИЕ ВЫПОЛНЕНО» и награда (действие «себе»)');
ok(await waitFor(async () => { const v = (await tst(pM))['task:t1'] || (await pM.evaluate(() => window.sgPlayer.net.state['task:t1'])); return v && v.st === 'done' && v.acc === 'aA' && v.rw; }), 'центр: task:t1 — выполнено A, награда выдана (rw)');
await closeDlg(pA);
ok(await waitFor(async () => (await ids(pA, 'Wait')) === 't2' && (await ids(pB, 'Wait')) === 't2'), 'цепочка: «Починить насос» — «ЖДУТ НАЗНАЧЕНИЯ» у A и B');
ok((await ids(pA, 'Done')) === 't1' && (await ids(pA, 'Open')) === '', 'A: «Проверить шлюз» — в «Выполненном»');
await pA.evaluate(() => window.sgPlayer.P.renderTasks());
ok(await pA.locator('#tab-tasks .section.zdn-wait').textContent() === 'ЖДУТ НАЗНАЧЕНИЯ' && await pA.locator('#tab-tasks .item.task.wait[data-task=t2]').count() === 1, 'ЗДН: группа «ЖДУТ НАЗНАЧЕНИЯ»');
await pA.evaluate(() => document.querySelector('#tab-tasks .item.task[data-task=t2]').click());
ok(await waitFor(async () => { const x = await pA.locator('#dlg.on .dlg-text').textContent(); return !/Насос в отсеке/.test(x) && /▒▒▒/.test(x); }), 'вид «закрыто всё»: до назначения текст — серой плашкой');
await pA.screenshot({ path: `${shots}/tasks-2-wait.png` });
await closeDlg(pA);

// 3. пульт: назначить B — у A пропадает, у B «Текущие» и текст открыт
await pM.locator('#console-tabs button', { hasText: 'ЗАДАНИЯ' }).click();
const card = pM.locator('.ctask[data-task=t2]');
ok(await waitFor(async () => /ЖДЁТ НАЗНАЧЕНИЯ/.test(await card.textContent())), 'пульт: «Починить насос» — ЖДЁТ НАЗНАЧЕНИЯ');
await card.locator('select').selectOption('aB');
await card.locator('button', { hasText: 'Назначить' }).click();
ok(await waitFor(async () => (await ids(pB, 'Open')).split(',').includes('t2') && (await ids(pA, 'Wait')) === ''), 'назначено B: у B — «Текущие», у A пропало');
await pM.screenshot({ path: `${shots}/tasks-3-console.png` });
ok(await pB.evaluate(() => { const t = window.sgPlayer.P.tasksOpen().find((x) => x.id === 't2'); return window.SG.taskShown(t, 'now').text; }), 'B: после назначения текст задания открыт');
await enter(pA, 'T2DONE'); await sleep(300); await closeDlg(pA);
ok(!((await tst(pB))['task:t2']), 'A (не назначен) ввёл «выполнено» — не засчитано');
await enter(pB, 'T2DONE');
ok(await waitFor(async () => (await ids(pB, 'Done')).split(',').includes('t2')), 'B: «Починить насос» выполнено');
await closeDlg(pB);

// 4. по событию — «каждому своё»
ok((await ids(pA, 'Open')) === '' && !(await ids(pB, 'Open')).includes('t3'), '«Сверить журнал» закрыто до события');
await enter(pC, 'EV3'); await closeDlg(pC);
ok(await waitFor(async () => (await ids(pA, 'Open')) === 't3' && (await ids(pB, 'Open')).includes('t3')), 'событие → открыто у A и B (каждому своё)');
await enter(pA, 'T3DONE');
ok(await waitFor(async () => (await ids(pA, 'Done')).includes('t3')), 'A выполнил своё');
ok((await ids(pB, 'Open')).includes('t3') && !!(await tst(pB))['task:t3@aA'] && !(await tst(pB))['task:t3@aB'], 'у B своё ещё в «Текущих» (ключи task:t3@aA / @aB)');
await closeDlg(pA);

// 5. «вместе», выполнено событием центра — награду выдаёт телефон первого кандидата (B) один раз
await logDlg(pC); await logDlg(pB);
await enter(pC, 'EV4'); await closeDlg(pC);
ok(await waitFor(async () => (await ids(pB, 'Done')).includes('t4') && (await ids(pC, 'Done')).includes('t4')), '«вместе» выполнено событием — у B и C в «Выполненном»');
ok(await waitFor(async () => { const v = await pM.evaluate(() => window.sgPlayer.net.state['task:t4']); return v && v.rw === true && v.by === 'rule'; }), 'центр: награда выдана (rw) после правила');
await waitFor(async () => { await closeDlg(pB); await closeDlg(pC); return (await titles(pB)).includes('НАГРАДА ЧЕТЫРЕ'); });
await sleep(500); await closeDlg(pB); await closeDlg(pC);
const nB = (await titles(pB)).filter((t) => t === 'НАГРАДА ЧЕТЫРЕ').length, nC = (await titles(pC)).filter((t) => t === 'НАГРАДА ЧЕТЫРЕ').length;
ok(nB === 1 && nC === 0, 'награда — один раз, у первого кандидата (B: ' + nB + ', C: ' + nC + ')');
ok((await titles(pC)).includes('ЗАДАНИЕ ВЫПОЛНЕНО'), 'C: окно «ЗАДАНИЕ ВЫПОЛНЕНО» и без своего действия (Т72-36 а)');
await closeDlg(pB); await closeDlg(pC);

// 6. «не позже» N мин от начала главы (правило центра)
ok(await waitFor(async () => (await ids(pC, 'Open')) === 't5', 8000), '«не позже 3 с»: «Обход по таймеру» открылся у C, хотя «после» не выполнено (551, 630)');
await closeDlg(pC);
// пульт: «Выполнено» за C — без rw, награды нет, у C — в «Выполненном»
await pM.locator('.ctask[data-task=t5] button', { hasText: 'Выполнено' }).click();
// П48 (Т78-5 б): окно «Точно выполнено?»
ok(await waitFor(async () => /ТОЧНО ВЫПОЛНЕНО/.test(await pM.locator('#dlg.on #dlg-title').textContent().catch(() => ''))), 'пульт: окно «Точно выполнено?»');
ok(!((await tst(pC))['task:t5']), 'до подтверждения — не выполнено');
await pM.locator('#dlg.on .btn', { hasText: 'Выполнено' }).click();
ok(await waitFor(async () => (await ids(pC, 'Done')).includes('t5')), 'пульт «Выполнено» → у C в «Выполненном»');

// 7. «Проверка»: круг и удалённое в «после»
const probs = await pA.evaluate(() => {
  const G = JSON.parse(JSON.stringify(window.sgPlayer.P.game));
  G.tasks[0].after = ['t2']; G.tasks.push({ id: 'tx', title: 'Сирота', after: ['нет-такого'] });
  return window.SG.problems(G, {}).map((p) => p.text).filter((t) => /Задание/.test(t));
});
ok(probs.some((t) => /круг/.test(t)) && probs.some((t) => /удалённое/.test(t)) && probs.some((t) => /Сирота.*нечем выполнить/.test(t)), '«Проверка»: круг, удалённое в «после», нечем выполнить');

// 8. П48 (К6-б): запрос назначающему C
const cst = (k) => pM.evaluate((x) => window.sgPlayer.net.state[x], k);
const sndLog = (p) => p.evaluate(() => { window.__snd = []; const P = window.sgPlayer.P, s0 = P.sound; if (s0.__log) return; P.sound = function (k) { window.__snd.push(k); return s0.apply(this, arguments); }; P.sound.__log = true; });
await closeDlg(pA); await closeDlg(pB); await closeDlg(pC);
await logDlg(pC); await sndLog(pB); await sndLog(pC);
await enter(pA, 'OB1'); await closeDlg(pA);
ok(await waitFor(async () => (await titles(pC)).includes('НАЗНАЧЬТЕ ИСПОЛНИТЕЛЯ')), 'C (назначающий): окно запроса «Осмотр трюма»');
ok(await waitFor(async () => (await ids(pA, 'Wait')).includes('b1') && (await ids(pB, 'Wait')).includes('b1')), 'A и B: «Осмотр трюма» — ждёт назначения');
ok(await waitFor(async () => !!(await cst('taskreq:b1'))), 'центр: время запроса (taskreq)');
ok((await pC.evaluate(() => window.__snd)).includes('ask'), 'C: звук запроса (ask)');
await pC.screenshot({ path: `${shots}/tasks-4-ask.png` });
await pC.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /СВЕРНУТЬ/.test(x.textContent)); b.click(); });
ok(await waitFor(async () => !(await pC.locator('#dlg.on').count())), '«СВЕРНУТЬ» — окно закрыто');
await pC.evaluate(() => window.sgPlayer.P.setTab('tasks'));
ok(await waitFor(async () => (await pC.locator('#tab-tasks .section.zdn-ask').count()) === 1 && (await pC.locator('#tab-tasks .item.task.ask[data-task=b1]').count()) === 1), 'C: ЗДН — раздел «НАЗНАЧИТЬ» с плашкой');
ok(await pC.evaluate(() => window.sgPlayer.P.alertKind()) === 'yellow', 'C: «!» жёлтый — есть запрос');
await pC.evaluate(() => document.querySelector('#tab-tasks .item.task.ask[data-task=b1]').click());
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 2), 'плашка → снова окно с двумя кандидатами');
await pC.evaluate(() => document.querySelector('#dlg .ask-cand[data-acc=aB]').click());
await pC.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /НАЗНАЧИТЬ/.test(x.textContent)); b.click(); });
ok(await waitFor(async () => { const v = await cst('taskasg:b1'); return v && v.acc === 'aB' && v.by === 'boss'; }), 'центр: назначено B, by boss');
ok(await waitFor(async () => (await ids(pB, 'Open')).includes('b1') && !(await ids(pA, 'Wait')).includes('b1')), 'у B — «Текущие», у A пропало');
ok(await waitFor(async () => (await pB.evaluate(() => window.__snd)).includes('task')), 'B: звук «новое задание» (task, Т78-8 б)');
await closeDlg(pB);

// 9. нет ответа — система выбирает того, у кого меньше влияния (A: 0 против B: 1); окно у C закрывается само
await enter(pA, 'OB2'); await closeDlg(pA);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 2), 'C: окно запроса «Спорный ремонт»');
await waitFor(async () => !!(await cst('taskreq:b2')));
await pM.evaluate(() => window.sgPlayer.net.set('taskreq:b2', { at: window.sgPlayer.net.now() - 600000 }));   // «прошло» время ожидания
ok(await waitFor(async () => { const v = await cst('taskasg:b2'); return v && v.acc === 'aA' && v.by === 'auto'; }), 'система: назначено A (меньше влияния), by auto');
ok(await waitFor(async () => !(await pC.locator('#dlg.on .ask-cand').count())), 'C: окно запроса закрылось само');
const inf1 = await pA.evaluate(() => window.SG.taskInfluence(window.sgPlayer.P.game, window.sgPlayer.P.taskState(), 1).pts);
ok(inf1.aA === 2 && inf1.aB === 1, 'влияние: A 2 (спор), B 1 (задание) — ' + JSON.stringify([inf1.aA, inf1.aB]));
await closeDlg(pA);

// 10. двоим по выбору; награда «всем участникам»
await enter(pB, 'OB3'); await closeDlg(pB);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 3), 'C: окно «На двоих» — три кандидата');
await pC.evaluate(() => { document.querySelector('#dlg .ask-cand[data-acc=aA]').click(); document.querySelector('#dlg .ask-cand[data-acc=aB]').click(); });
await pC.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /НАЗНАЧИТЬ/.test(x.textContent)); b.click(); });
ok(await waitFor(async () => { const v = await cst('taskasg:b3'); return v && (v.accs || []).join() === 'aA,aB'; }), 'центр: назначены двое (accs)');
ok(await waitFor(async () => (await ids(pA, 'Open')).includes('b3') && (await ids(pB, 'Open')).includes('b3')), 'у A и B — «Текущие»');
await closeDlg(pA); await closeDlg(pB);
await logDlg(pA); await logDlg(pB);
await enter(pA, 'B3DONE');
ok(await waitFor(async () => { await closeDlg(pA); await closeDlg(pB); const a = await titles(pA), b = await titles(pB); return a.includes('НАГРАДА ВЫПОЛНИВШЕМУ') && a.includes('НАГРАДА УЧАСТНИКАМ') && b.includes('НАГРАДА УЧАСТНИКАМ'); }),
  'выполнил A: себе — обе награды, B — «всем участникам»');
await sleep(400); await closeDlg(pB);
ok(!(await titles(pB)).includes('НАГРАДА ВЫПОЛНИВШЕМУ') && (await ids(pB, 'Done')).includes('b3'), 'B: без награды выполнившему, задание — в «Выполненном»');

// 11. перекос (A 3, B 2 → верхние 100 % > 60 %): в запросе — только нижние (D); пульт показывает влияние и перекос
await enter(pA, 'OB4'); await closeDlg(pA);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 1 && (await pC.locator('#dlg.on .ask-cand[data-acc=aD]').count()) === 1), 'перекос: в запросе только нижний (D)');
await pM.locator('#console-tabs button', { hasText: 'ЗАДАНИЯ' }).click();
ok(await waitFor(async () => /ПЕРЕКОС/.test(await pM.locator('.ccard', { hasText: 'ВЛИЯНИЕ' }).textContent().catch(() => '')) &&
  (await pM.locator('.cinf tr[data-acc=aA] td.n').textContent()) === '3'), 'пульт: «ВЛИЯНИЕ — ГЛАВА 1», A — 3, ПЕРЕКОС');
await pM.screenshot({ path: `${shots}/tasks-5-influence.png` });
await pC.evaluate(() => document.querySelector('#dlg .ask-cand[data-acc=aD]').click());
await pC.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /НАЗНАЧИТЬ/.test(x.textContent)); b.click(); });
ok(await waitFor(async () => { const v = await cst('taskasg:b4'); return v && v.acc === 'aD'; }), 'назначено D');

// 12. «вместе»: выполнил A — B получает только «всем участникам» (Т78-4 в)
await logDlg(pA); await logDlg(pB);
await enter(pA, 'OB5'); await closeDlg(pA);
await waitFor(async () => (await ids(pA, 'Open')).includes('b5'));
await enter(pA, 'B5DONE');
ok(await waitFor(async () => { await closeDlg(pA); await closeDlg(pB); const a = await titles(pA), b = await titles(pB); return a.includes('НАГРАДА ПЯТЬ') && a.includes('НАГРАДА ПЯТЬ ВСЕМ') && b.includes('НАГРАДА ПЯТЬ ВСЕМ'); }),
  '«вместе»: A — обе награды, B — «всем участникам»');
await sleep(400); await closeDlg(pB);
ok(!(await titles(pB)).includes('НАГРАДА ПЯТЬ'), 'B: без награды выполнившему');

// 13. «Проверка»: действие «Задание» на удалённое (Т79-6 а), «не позже» раньше, чем у задания из «после» (Т79-2 а)
const probs2 = await pA.evaluate(() => {
  const G = JSON.parse(JSON.stringify(window.sgPlayer.P.game));
  G.codes.push({ id: 'kx', code: 'GHOST', actions: [{ type: 'task', task: 'нет-такого', op: 'done' }] });
  G.tasks.push({ id: 'p1', title: 'Первое', openMin: 30, chapter: 1 }, { id: 'p2', title: 'Второе', openMin: 10, after: ['p1'], chapter: 1 });
  return window.SG.problems(window.SG.normalize(G), {}).map((p) => p.text);
});
ok(probs2.some((t) => /удалённое задание: код «GHOST»/.test(t)), '«Проверка»: действие «Задание» ведёт на удалённое задание');
ok(probs2.some((t) => /Второе.*раньше.*Первое/.test(t)), '«Проверка»: «не позже» раньше, чем у задания из «после»');

// 14. П49: перекос у центра и правила; «только нижним»; «в сети» и «вызов»; «при получении»; бейдж
ok(await waitFor(async () => (await cst('skew')) === true && (await cst('skew@aA')) === 'top' && (await cst('skew@aE')) === 'low'),
  'центр: признак перекоса (skew — да, A — верхний, E — нижний; Т80-1 а)');
ok(await waitFor(async () => !!(await cst('taskopen:sk1')) && !!(await cst('taskopen:sk2'))), 'правила «перекос появился» и «E стал нижним» сработали у центра (Т81-20 б)');
ok(await waitFor(async () => typeof (await cst('here:aA')) === 'number' && typeof (await cst('here:aC')) === 'number'), 'центр: «в сети» — here:<персонаж> от телефонов (Т80-3 б)');
await closeDlg(pA); await closeDlg(pB); await closeDlg(pC);
await enter(pA, 'OLW1'); await closeDlg(pA);
ok(await waitFor(async () => { const v = await cst('taskskew:lw1'); return v && v.on && v.low.includes('aE') && !v.low.includes('aA'); }), 'снимок нижних у задания «только нижним» (taskskew)');
await sleep(300);
ok(!(await ids(pA, 'Open')).includes('lw1') && !(await ids(pB, 'Open')).includes('lw1'), '«вместе», только нижним: верхние A и B задание не видят (Т81-21 б)');
ok(await pA.evaluate(() => window.SG.taskParts(window.sgPlayer.P.game, window.sgPlayer.P.game.tasks.find((t) => t.id === 'lw1'), window.sgPlayer.P.taskState()).join()) === 'aE', 'участники — только нижний E');
await enter(pA, 'OLW2'); await closeDlg(pA);
await waitFor(async () => !!(await cst('taskskew:lw2')));
ok(await pA.evaluate(() => window.SG.taskAssignees(window.sgPlayer.P.game, window.sgPlayer.P.game.tasks.find((t) => t.id === 'lw2'), window.sgPlayer.P.taskState()).join()) === 'aE' &&
  !(await ids(pA, 'Wait')).includes('lw2') && !(await pC.evaluate(() => window.sgPlayer.P.taskAsks().map((t) => t.id))).includes('lw2'), '«одному», только нижним: сразу нижнему E, запроса назначающему нет');
// «в сети»: D не в сети — в окне «НЕТ СВЯЗИ»; C свернул приложение — «вызов» идёт, на пульте «ВЫЗОВ»
await pC.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); });
await enter(pA, 'OON1'); await closeDlg(pA);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 3), 'C: окно «Кто в сети» — три кандидата');
ok(await pC.locator('#dlg.on .ask-cand.off[data-acc=aD]').count() === 1 && /НЕТ СВЯЗИ/.test(await pC.locator('#dlg.on .ask-cand[data-acc=aD]').textContent()) &&
  await pC.locator('#dlg.on .ask-cand.off').count() === 1, 'окно Капитана: все кандидаты, не в сети (D) — «НЕТ СВЯЗИ» (Т80-3 б)');
await pC.screenshot({ path: `${shots}/tasks-6-offline.png` });
ok(await waitFor(async () => { const v = await cst('call:aC:task:on1'); return v && v.on && v.until > v.at; }), 'вызов: call:aC:task:on1 — пишется с запросом, до срока (923, Т81-16 а)');
await pM.locator('#console-tabs button', { hasText: 'ЗАДАНИЯ' }).click();
ok(await waitFor(async () => /ВЫЗОВ: Пилот Тест, \d+:\d\d/.test(await pM.locator('.ctask[data-task=on1]').textContent().catch(() => ''))), 'пульт: «ВЫЗОВ: <имя>, M:SS» (Т81-18 а)');
await pM.screenshot({ path: `${shots}/tasks-7-call.png` });
await pC.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
ok(await waitFor(async () => { const v = await cst('call:aC:task:on1'); return v && !v.on && v.why === 'ack'; }), 'вызов: назначающий открыл приложение — снят (ack)');
await pM.evaluate(() => window.sgPlayer.net.set('taskreq:on1', { at: window.sgPlayer.net.now() - 600000 }));
ok(await waitFor(async () => { const v = await cst('taskasg:on1'); return v && v.by === 'auto' && v.acc === 'aB'; }), 'система: сначала те, кто в сети — B (D меньше влияния, но не в сети)');
await closeDlg(pB); await closeDlg(pC);
// «при получении» — прибор
await enter(pA, 'OGA1'); await closeDlg(pA);
ok(await waitFor(async () => await pA.evaluate(() => window.sgPlayer.P.mine().apps.includes('pL'))), '«при получении»: прибор выдан исполнителю (Т81-8 в; 06, 924)');
ok(await pA.evaluate(() => !!window.sgPlayer.P.mine().taskGot['task:ga1']), '«при получении» — отметка, один раз');
await closeDlg(pA);
// бейдж: сканер — карточка; прибор — свой ответ; нажатие на имя — QR, имя, должность
await sleep(400); await closeDlg(pA);
await enter(pA, 'ID-MEDIC');
ok(await waitFor(async () => (await pA.locator('#dlg.on #dlg-title').textContent().catch(() => '')) === 'БЕЙДЖ' && /Медик Тест/.test(await pA.locator('#dlg.on .dlg-text').textContent()) &&
  (await pA.evaluate(() => window.sgPlayer.state().account)) === 'aA'), 'бейдж: сканер показывает карточку сотрудника (не вход; Т81-13 а)');
await closeDlg(pA);
await pA.evaluate(() => window.sgPlayer.enter('ID-MEDIC', 'scan', 'pL'));
ok(await waitFor(async () => /ДЕБАТЫ НАЧАЛИСЬ/.test(await pA.locator('#dlg.on').textContent().catch(() => ''))), 'бейдж прибором: ответ прибора на код бейджа («Дебаты» — прибор-сканер)');
await closeDlg(pA);
const badgeA = await pA.evaluate(() => window.sgPlayer.game().accounts.find((a) => a.id === 'aA').badge);
await pA.evaluate(() => window.sgPlayer.P.headerTap('who'));
ok(await waitFor(async () => (await pA.locator('#dlg.on .badge-qr canvas').count()) === 1 && /Инженер Тест/.test(await pA.locator('#dlg.on .badge-name').textContent()) &&
  /Инженер/.test(await pA.locator('#dlg.on .badge-prof').textContent())), 'нажатие на имя — личный QR, имя и должность (06, 925)');
const qrRead = await pA.evaluate(() => { const c = document.querySelector('#dlg.on .badge-qr canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height); const r = window.jsQR(d.data, c.width, c.height); return r && r.data; });
ok(qrRead === badgeA && /^ID-[A-Z2-9]{5}$/.test(badgeA), 'QR на экране читается сканером — код бейджа (' + qrRead + ')');
await pA.screenshot({ path: `${shots}/tasks-8-badge.png` });
await closeDlg(pA);
const probs3 = await pA.evaluate(() => {
  const G = JSON.parse(JSON.stringify(window.sgPlayer.P.game));
  G.codes.push({ id: 'kdup', code: 'ID-MEDIC' });
  G.rules.push({ id: 'rx', on: 'skew', side: 'low', acc: 'нет-такого', actions: [] });
  return window.SG.problems(window.SG.normalize(G), {}).map((p) => p.text);
});
// В1 (06, 351, 604): назначающий в авторежиме — без вызова и окна, система решает сразу
for (const p of [pA, pB, pC, pM]) await p.evaluate(() => { const P = window.sgPlayer.P; P.game.tasks.push(window.SG.normTask({ id: 'zAuto', title: 'zAuto', who: ['aA', 'aB'], open: 'manual' })); });
await pM.evaluate(() => { const n = window.sgPlayer.net; n.set('auto:aC', true); n.set('taskopen:zAuto', { at: n.now() }); });
ok(await waitFor(async () => ((await cst('taskasg:zAuto')) || {}).by === 'auto', 9000) && !(await cst('call:aC:task:zAuto')) && !(await pC.locator('#dlg.on .ask-cand').count()), 'назначающий в авторежиме: система назначила сразу, без вызова и окна');
await pM.evaluate(() => window.sgPlayer.net.set('auto:aC', false));
ok(probs3.some((t) => /ID-MEDIC.*повторяется/.test(t)) && probs3.some((t) => /перекос.*персонажа нет|Правило.*персонажа нет/.test(t)), '«Проверка»: код совпадает с бейджем; правило перекоса — нет персонажа');

// В4 (604): игрок вышел, его телефон молчит — задание закрывается само, а всё, что дают его код и награда, делает за него один
// телефон (один раз): другие не ждут. Вышедший — не кандидат, даже если при перекосе остался «нижним» один он
await pC.context().close();
const vz = 'var:zfx';
for (const p of [pA, pB, pM]) await p.evaluate(() => {
  const P = window.sgPlayer.P, G = P.game, SG = window.SG; G.shared.push({ name: 'zfx', value: 0 });
  G.codes.push(SG.normCode ? SG.normCode({ id: 'kFx', code: 'ZFX', who: ['aC'], actions: [{ type: 'term', name: 'zfx', op: 'add', value: '1' }, { type: 'task', task: 'zFx', op: 'done' }] }) : { id: 'kFx', code: 'ZFX', who: ['aC'], opens: [], variants: [], actions: [{ type: 'term', name: 'zfx', op: 'add', value: '1' }, { type: 'task', task: 'zFx', op: 'done' }] });
  G.tasks.push(SG.normTask({ id: 'zFx', title: 'zFx', who: ['aC'], open: 'manual', actions: [{ type: 'term', name: 'zfx', op: 'add', value: '10' }] }));
});
await pM.evaluate(() => { const n = window.sgPlayer.net; n.set('here:aC', 1); n.set('auto:aC', true); n.set('taskopen:zFx', { at: n.now() }); });
ok(await waitFor(async () => ((await cst('task:zFx')) || {}).st === 'done', 9000), 'вышедший: задание закрылось само');
ok(await waitFor(async () => (await cst(vz)) === 11, 9000), 'вышедший: действия кода и награда — выполнены за него: ' + (await cst(vz)));
await sleep(3000);
ok((await cst(vz)) === 11 && ((await cst('task:zFx')) || {}).rw === true, 'вышедший: один раз, хотя телефонов несколько');
const fx = await pM.evaluate(() => { const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], shared: [{ name: 'n', value: 0 }], games: [{ id: 'm', okActions: [{ type: 'event', name: 'e' }, { type: 'task', task: 't2', op: 'done' }] }],
  codes: [{ id: '1', code: '1', actions: [{ type: 'game', game: 'm' }] }, { id: '2', code: '2', actions: [{ type: 'event', name: 'x' }, { type: 'task', task: 't3', op: 'done' }] }, { id: '3', code: '3', actions: [{ type: 'event', name: 'y' }, { type: 'task', task: 't3', op: 'done' }] }],
  rules: [{ id: 'r', on: 'var', var: 'n', op: '>=', value: 3, actions: [{ type: 'task', task: 't4', op: 'done' }] }],
  tasks: [{ id: 't1', title: '1', doneEvent: 'd' }, { id: 't2', title: '2' }, { id: 't3', title: '3' }, { id: 't4', title: '4' }, { id: 't5', title: '5', mode: 'each', doneEvent: 'd' }] });
  return ['t1', 't2', 't3', 't4', 't5'].map((id) => SG.taskEffects(G, SG.byId(G.tasks, id), 'a').map((a) => a.name + (a.type === 'term' ? '=' + a.value : '')).join() || '-').join(' '); });
ok(fx === 'd e - n=3 -', 'что даёт выполнение: событие, мини-игра у кода, выбор — ничего, счётчик, «каждому» — ничего: ' + fx);
const pick = await pM.evaluate(() => { const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], taskBoss: '', tasks: [{ id: 't', title: 't', who: ['a', 'b', 'c'] }].concat([1, 2, 3, 4, 5, 6].map((n) => ({ id: 'd' + n, title: 'd', who: ['a'] }))) }); const st = { 'auto:c': true };
  [1, 2, 3, 4, 5, 6].forEach((n) => { st['task:d' + n] = { st: 'done', acc: n % 2 ? 'a' : 'b' }; }); return SG.taskChoice(G, G.tasks[0], st, 1, false, null).join(); });
ok(!/c/.test(pick) && pick.length > 0, 'вышедший — не кандидат: ' + pick);

ok(errors.length === 0, 'без ошибок страниц' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
web.kill();
center.kill();
console.log(`\nИТОГ: ${passed} прошло, ${failed} упало`);
process.exit(failed ? 1 : 0);
