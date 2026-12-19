// СИГНАЛЫ — П50, блок К6, часть К6-в: «все дела сделаны», задание с выбором, конец дня, заглушки, конец главы, авторежим —
// настоящий центр (Java) + «телефоны» и пульт мастера в Chromium.
// Проверяет (06, 350, 530, 600, 604, 634, 748, 817 (3), 861, 919…921; Т72-37…40 а, Т72-44 б; Т79-1…4 а; Т82-10 а):
// авторежим (пульт «АВТО», задание вышедшего выполнено сразу — by auto); «не позже» — незакрытые «после» (и их «после»)
// выполнены заглушкой с наградой; занятость чтением (busy:<персонаж>, SG.taskLoad); «все дела сделаны» — окно, строка в ЗДН,
// idle:<персонаж>; общее задание после этого — окно «принять / отказаться»: отказ — задание другому (система, без отказавшегося),
// закрыл без ответа — плашка «ждут ответа», принял — в «Текущих»; «конец дня» — строка появляется, когда открытые задания
// главы закрыты, не у того, кто не прочёл файл с действиями после «прочтено»; держать кнопку — dayend; кого ждём; нажали
// все (авторежим — как нажал) — daydone и правило «день завершён»; карточка пульта; смена главы — «само» с наградой,
// «снимается» без награды.
// node tests/day-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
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
const tmp = '/tmp/sg-day';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// задания главы 1 (нейтральные); A — aA, B — aB, C — aC (назначает); D, E, F, G, T — в авторежиме
const game = JSON.parse(JSON.stringify(g));
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
const note = (t) => ({ type: 'notify', title: t, text: 'выдано', to: 'self' });
game.blocks = game.blocks.filter((b) => !b.story);
game.blocks.push({ id: 'rdC', title: 'Сводка смены', section: 'Документы', story: true, start: true, who: ['aC'], readSec: 600, readActions: [note('ПРОЧИТАНО ТЕСТ')],
  items: [{ type: 'text', text: 'Тестовая сводка.' }] });
game.tasks = [
  tk({ id: 'd1', title: 'Осмотр шлюза', who: ['aA'] }),
  tk({ id: 'd2', title: 'Осмотр насоса', who: ['aB'] }),
  tk({ id: 'au1', title: 'Работа вышедшего', who: ['aD'], actions: [note('НАГРАДА АВТО')] }),
  // «не позже» 5 с: lt открывается, lp и его «после» lq — заглушкой (с наградой)
  tk({ id: 'lq', title: 'Подготовка', who: ['aC'], open: 'manual' }),
  tk({ id: 'lp', title: 'Ремонт радио', who: ['aC'], open: 'manual', after: ['lq'], actions: [note('НАГРАДА ЗАГЛУШКИ')] }),
  tk({ id: 'lt', title: 'Поймать передачу', who: ['aC'], after: ['lp'], openMin: 0.08 }),
  tk({ id: 's1', title: 'Общий ремонт', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 'z1', title: 'После конца дня', who: ['aA'], open: 'manual', endMode: 'drop' }),
  tk({ id: 'e1', title: 'Итог главы', who: ['aA'], open: 'manual', actions: [note('НАГРАДА КОНЦА')] }),
  tk({ id: 'e2', title: 'Без итога', who: ['aB'], open: 'manual', endMode: 'drop', actions: [note('НЕ ДОЛЖНО')] }),
];
game.taskBoss = 'aC';
game.influence = { idle: 0.05, hold: 1 };
game.rules.push({ id: 'rDay', name: 'конец дня', on: 'dayend', chapters: [], actions: [{ type: 'task', task: 'z1', op: 'open' }] });
game.codes.push(
  ...['d1', 'd2', 'lt', 's1'].map((id) => ({ id: 'kD' + id, code: id.toUpperCase() + 'DONE', actions: [{ type: 'task', task: id, op: 'done' }] })),
  { id: 'kOs1', code: 'OS1', actions: [{ type: 'task', task: 's1', op: 'open' }] });
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18817;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8770', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch();
const errors = [];
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8770/');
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
const cst = (k) => pM.evaluate((x) => window.sgPlayer.net.state[x], k);
const dlgTitle = (p) => p.evaluate(() => { const d = document.getElementById('dlg'); return d.classList.contains('on') ? document.getElementById('dlg-title').textContent : ''; });
const clickBtn = (p, re) => p.evaluate((s) => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => new RegExp(s).test(x.textContent)); if (b) b.click(); return !!b; }, re);
const logDlg = (p) => p.evaluate(() => {
  window.__dlgLog = [];
  const P = window.sgPlayer.P, d0 = P.dialog;
  if (d0.__log) return;
  P.dialog = function (o) { window.__dlgLog.push((o && o.title) || ''); return d0.apply(this, arguments); };
  P.dialog.__log = true;
});
const dayRow = (p) => p.evaluate(() => window.sgPlayer.P.dayRow());
// держать кнопку конца дня (hold — 1 с)
async function holdDay(p) {
  await p.evaluate(() => window.sgPlayer.P.dayOpen());
  await p.locator('#dlg.on .day-pwr').waitFor();
  await p.evaluate(() => document.querySelector('#dlg .day-pwr').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })));
  await sleep(1400);
}

console.log('Конец дня, задание с выбором, заглушки, авторежим (П50, К6-в)');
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
// авторежим: E, F, G, T — ключом; D — кнопкой на пульте
await pM.evaluate(() => ['aE', 'aF', 'aG', 'aT'].forEach((id) => window.sgPlayer.net.set('auto:' + id, true)));
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 1, at: window.sgPlayer.net.now(), force: true }));
await pM.locator('#console-tabs button', { hasText: 'ИГРА' }).click();
const dcard = pM.locator('.ccard', { hasText: 'ДЕНЬ И АВТОРЕЖИМ' });
ok(await waitFor(async () => (await dcard.count()) === 1), 'пульт: карточка «ДЕНЬ И АВТОРЕЖИМ»');
await dcard.locator('tr[data-acc=aD] button').click();
ok(await waitFor(async () => /ВКЛЮЧИТЬ АВТОРЕЖИМ/.test(await dlgTitle(pM))), 'пульт: «Включить авторежим?»');
await clickBtn(pM, '^Включить$');

// 1. авторежим (604): задание вышедшего выполнено сразу
ok(await waitFor(async () => { const v = await cst('task:au1'); return v && v.st === 'done' && v.by === 'auto' && v.acc === 'aD'; }), 'авторежим: задание D выполнено сразу (by auto)');
// 2. «не позже» (921, Т79-У3): lp и его «после» lq — заглушкой, награда — исполнителю; lt открылось
ok(await waitFor(async () => (await ids(pC, 'Open')).includes('lt'), 9000), 'C: «не позже» — «Поймать передачу» открылось');
ok(await waitFor(async () => { const a = await cst('task:lp'), b = await cst('task:lq'); return a && a.st === 'done' && a.by === 'stub' && b && b.st === 'done' && b.by === 'stub'; }),
  'заглушка: «Ремонт радио» и его «после» «Подготовка» — выполнены (by stub)');
ok(await waitFor(async () => { await closeDlg(pC); return (await titles(pC)).includes('НАГРАДА ЗАГЛУШКИ'); }), 'C: награда за выполненное заглушкой (как обычное, 600)');
// 3. занятость чтением (595, Т82-10): busy:aC — минуты непрочитанного, в SG.taskLoad
ok(await waitFor(async () => (await cst('busy:aC')) === 10, 25000), 'C: busy:aC = 10 (минут чтения осталось)');
ok(await pM.evaluate(() => { const P = window.sgPlayer; return Math.abs(window.SG.taskLoad(P.P.game, P.net.state, 1, 'aC') - (1 + 10 / 5)) < 0.01; }), 'SG.taskLoad: задание + 10 мин чтения / 5');
await closeDlg(pC);
await enter(pC, 'LTDONE'); await closeDlg(pC);

// 4. «все дела сделаны» (530, 634; Т72-38 а)
await enter(pA, 'D1DONE'); await closeDlg(pA);
ok(await waitFor(async () => (await titles(pA)).includes('ВСЕ ДЕЛА СДЕЛАНЫ'), 8000), 'A: окно «ВСЕ ДЕЛА СДЕЛАНЫ» (через idle без дел)');
ok(await waitFor(async () => { const v = await cst('idle:aA'); return v && v.ch === 1; }), 'центр: idle:aA (глава 1)');
await closeDlg(pA);
await pA.evaluate(() => window.sgPlayer.P.setTab('tasks'));
ok(await waitFor(async () => (await pA.locator('#tab-tasks .zdn-idle').count()) === 1), 'A: строка в ЗДН');
await enter(pB, 'D2DONE'); await closeDlg(pB);
ok(await waitFor(async () => { const v = await cst('idle:aB'); return v && v.ch === 1; }, 8000), 'B: idle:aB');
await closeDlg(pB);

// 5. задание с выбором (Т72-37 а; 634): Капитан назначил A — «принять / отказаться»; отказ — системе, B; B закрыл — плашка; принял
await enter(pA, 'OS1'); await closeDlg(pA);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 2, 8000), 'C: окно запроса «Общий ремонт»');
await pC.evaluate(() => document.querySelector('#dlg .ask-cand[data-acc=aA]').click());
await pC.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /НАЗНАЧИТЬ/.test(x.textContent)); b.click(); });
ok(await waitFor(async () => /ПРИНЯТЬ\?/.test(await dlgTitle(pA))), 'A: окно «НОВОЕ ЗАДАНИЕ — ПРИНЯТЬ?»');
ok((await ids(pA, 'Offer')) === 's1' && (await ids(pA, 'Open')) === '', 'A: задание ждёт ответа (не в «Текущих»)');
await pA.screenshot({ path: `${shots}/day-1-offer.png` });
await clickBtn(pA, 'ОТКАЗАТЬСЯ');
ok(await waitFor(async () => { const v = await cst('taskasg:s1'); return v && v.acc === 'aB' && v.by === 'auto' && (v.no || []).includes('aA'); }), 'отказ: задание у B (система), A — в отказавшихся');
ok(await waitFor(async () => /ПРИНЯТЬ\?/.test(await dlgTitle(pB))), 'B: окно с выбором');
await closeDlg(pB);
await pB.evaluate(() => window.sgPlayer.P.setTab('tasks'));
ok(await waitFor(async () => (await pB.locator('#tab-tasks .section.zdn-offer').count()) === 1 && (await pB.locator('#tab-tasks .item.task.offer[data-task=s1]').count()) === 1),
  'B: закрыл без ответа — плашка «ЖДУТ ОТВЕТА» в ЗДН');
ok(await pB.evaluate(() => window.sgPlayer.P.alertKind()) === 'yellow', 'B: «!» жёлтый — ждёт ответа');
await pB.evaluate(() => document.querySelector('#tab-tasks .item.task.offer[data-task=s1]').click());
ok(await waitFor(async () => /ПРИНЯТЬ\?/.test(await dlgTitle(pB))), 'плашка → снова окно');
await clickBtn(pB, '^ПРИНЯТЬ$');
ok(await waitFor(async () => (await ids(pB, 'Open')) === 's1' && (await ids(pA, 'Offer')) === ''), 'B принял — в «Текущих»; у A ничего');
await enter(pB, 'S1DONE'); await closeDlg(pB);

// 6. конец дня (748, 861; Т72-39 а, Т72-40): открытые задания закрыты; у C — непрочитанный файл с действиями после «прочтено»
ok(await waitFor(async () => { const r = await dayRow(pA); return r && !r.pressed && /КОНЕЦ ДНЯ/.test(r.text); }), 'A: строка «КОНЕЦ ДНЯ»');
ok(await pA.evaluate(() => { window.sgPlayer.P.renderTasks(); return document.querySelectorAll('#tab-tasks .zdn-day').length; }) === 1, 'A: строка в ЗДН');
ok((await dayRow(pC)) === null, 'C: строки нет — не прочитан файл, от которого зависят события');
await pA.evaluate(() => window.sgPlayer.P.dayOpen());
await pA.locator('#dlg.on .day-pwr').waitFor();
await pA.screenshot({ path: `${shots}/day-2-power.png` });
await pA.evaluate(() => { const b = document.querySelector('#dlg .day-pwr'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
await sleep(300);
await pA.evaluate(() => document.querySelector('#dlg .day-pwr').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
await sleep(1200);
ok(!(await cst('dayend:aA')), 'A: отпустил раньше времени — не засчитано');
await closeDlg(pA);
await holdDay(pA);
ok(await waitFor(async () => { const v = await cst('dayend:aA'); return v && v.ch === 1; }), 'A: удержал — dayend:aA');
ok(await waitFor(async () => { const r = await dayRow(pA); return r && r.pressed && /НЕ ЗАВЕРШИЛИ:/.test(r.text) && r.wait.length === 2; }), 'A: «НЕ ЗАВЕРШИЛИ: …» — двое (авторежим не ждём)');
await holdDay(pB);
ok(await waitFor(async () => { const v = await cst('dayend:aB'); return v && v.ch === 1; }), 'B: dayend:aB');
ok(!(await cst('daydone:1')), 'день ещё не завершён (ждём C)');
await pC.evaluate(() => { const P = window.sgPlayer.P; P.mine().storyRead = P.mine().storyRead || {}; P.mine().storyRead.rdC = Date.now(); P.save(); });
ok(await waitFor(async () => { const r = await dayRow(pC); return r && !r.pressed; }), 'C: прочитал — строка появилась');
await holdDay(pC);
ok(await waitFor(async () => (await cst('daydone:1')) === true), 'все нажали — daydone:1');
ok(await waitFor(async () => (await ids(pA, 'Open')).includes('z1'), 8000), 'правило «день завершён» сработало (задание открыто)');
ok(await waitFor(async () => /ДЕНЬ ЗАВЕРШЁН/.test(await dcard.textContent())), 'пульт: «ДЕНЬ ЗАВЕРШЁН»');
await dcard.screenshot({ path: `${shots}/day-3-console.png` });

// 7. смена главы (920; Т79-3 а, 4 а): «само» — выполнено с наградой, «снимается» — без награды
await closeDlg(pA); await closeDlg(pB);
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 2, at: window.sgPlayer.net.now(), force: true }));
ok(await waitFor(async () => { const v = await cst('task:e1'); return v && v.st === 'done' && v.by === 'end'; }), 'глава 2: «Итог главы» — выполнено само (by end)');
ok(await waitFor(async () => { const a = await cst('task:e2'), b = await cst('task:z1'); return a && a.st === 'drop' && b && b.st === 'drop'; }), '«Без итога» и «После конца дня» — сняты (drop)');
ok(await waitFor(async () => { await closeDlg(pA); return (await titles(pA)).includes('НАГРАДА КОНЦА'); }), 'A: награда за «само»');
await sleep(800); await closeDlg(pB);
ok(!(await titles(pB)).includes('НЕ ДОЛЖНО'), 'B: за снятое награды нет');
ok((await ids(pA, 'Done')).indexOf('z1') < 0, 'снятое не в «ВЫПОЛНЕННОМ»');

// 8. «Проверка» и редактор: поле «в конце главы», правило «день завершён»
ok(await pM.evaluate(() => { const G = window.SG.normalize({ tasks: [{ id: 'x', endMode: 'drop' }, { id: 'y' }] }); return G.tasks[0].endMode === 'drop' && G.tasks[1].endMode === 'self'; }), 'пакет: endMode (по умолчанию «само»)');
ok(await pM.evaluate(() => window.SG.centerRules(window.SG.normalize({ chapters: [{}, {}], rules: [{ id: 'r', on: 'dayend', actions: [{ type: 'event', name: 'x' }] }] }))
  .filter((r) => /^daydone:/.test(r.key || '')).length === 2), 'центр: правило «день завершён» — по ключу daydone:<глава>');

ok(errors.length === 0, 'без ошибок страниц' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
web.kill();
center.kill();
console.log(`\nИТОГ: ${passed} прошло, ${failed} упало`);
process.exit(failed ? 1 : 0);
