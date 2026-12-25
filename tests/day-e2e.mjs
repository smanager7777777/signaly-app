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
// П51 (06, 930, 931; Т83; К6-г — 537, 620, 927): условие «конца дня» — всё своё на главу (SG.dayTasks, dayFiles — и не пришедшее,
// «необязательно» не держит); файл «не позже»; завершившему день общие не приходят; нет ответа на выбор — отказ; отказались
// все — запрос заново без выбора; все завершили — снято (by none); особые задания — за первое своя награда, дальше общая;
// «Благодарность» — первому: текст, 3/4 — снимок (поддельная камера), закрыл — thanks.closed и thanksimg; эфир без записей «до игры».
// П52 (06, 938, 939; Т85): «ОЖИДАЙТЕ» — свободен, но на главу ещё есть непришедшее; открывшееся «необязательное» держит; «завершить
// за него» на пульте; повторное назначение — своя надпись, назначающему — «отказались все»; «действует до главы»; случайное
// действие награды; «Благодарность» за выбранное задание; вкладки пульта и сворачивание карточек.
// П53 (06, 944, 946, 947; Т86, Т87): пульт — порядок вкладок, последняя открытая, точки у ЗАДАНИЙ и ПЕРЕПИСКИ; «ждёт N мин»;
// завершил мастер — невыполненное закрыто сразу (само / снято), чужое «после» открылось, окно у персонажа; «Снять» — с пульта и
// событием; повторное назначение системой — своя надпись; «действует до главы» — держит только в последней; награда на двоих —
// «у кого меньше / остальным» (напарник — по бейджу) и случайное без повторов.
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
const par = (n) => Array.from({ length: n }, (_, i) => 'Строка благодарности ' + (i + 1) + '.').join('\n\n');
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
const note = (t) => ({ type: 'notify', title: t, text: 'выдано', to: 'self' });
game.blocks = game.blocks.filter((b) => !b.story);
game.blocks.push({ id: 'rdC', title: 'Сводка смены', section: 'Документы', story: true, start: true, who: ['aC'], readSec: 600, readActions: [note('ПРОЧИТАНО ТЕСТ')],
  items: [{ type: 'text', text: 'Тестовая сводка.' }] });
// П51: файл B придёт сам через 5 с («не позже»)
game.blocks.push({ id: 'rdB', title: 'Сводка насосной', section: 'Документы', story: true, who: ['aB'], readSec: 600, openMin: 0.08, items: [{ type: 'text', text: 'Тестовая сводка.' }] });
game.tasks = [
  tk({ id: 'd1', title: 'Осмотр шлюза', who: ['aA'] }),
  tk({ id: 'd2', title: 'Осмотр насоса', who: ['aB'] }),
  tk({ id: 'au1', title: 'Работа вышедшего', who: ['aD'], actions: [note('НАГРАДА АВТО')] }),
  // «не позже» 5 с: lt открывается, lp и его «после» lq — заглушкой (с наградой)
  tk({ id: 'lq', title: 'Подготовка', who: ['aC'], open: 'manual' }),
  tk({ id: 'lp', title: 'Ремонт радио', who: ['aC'], open: 'manual', after: ['lq'], actions: [note('НАГРАДА ЗАГЛУШКИ')] }),
  tk({ id: 'lt', title: 'Поймать передачу', who: ['aC'], after: ['lp'], openMin: 0.08 }),
  tk({ id: 's1', title: 'Общий ремонт', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 'z1', title: 'После конца дня', who: ['aA'], open: 'manual', endMode: 'drop', opt: true }),
  tk({ id: 'e1', title: 'Итог главы', who: ['aA'], open: 'manual', actions: [note('НАГРАДА КОНЦА')], opt: true }),
  tk({ id: 'e2', title: 'Без итога', who: ['aB'], open: 'manual', endMode: 'drop', actions: [note('НЕ ДОЛЖНО')], opt: true }),
  // П51: общие после «конца дня»; особые задания главы 2
  tk({ id: 's2', title: 'Общая проверка', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 's3', title: 'Общая уборка', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 'i1', title: 'Особое один', chapter: 2, who: ['aA'], ideo: true }),
  tk({ id: 'i2', title: 'Особое два', chapter: 2, who: ['aA'], ideo: true }),
  tk({ id: 'i3', title: 'Особое три', chapter: 2, who: ['aB'], ideo: true }),
  // П52: B в главе 2 ждёт r1; dl1 — из главы 1, действует до главы 2
  tk({ id: 'r1', title: 'Поздняя проверка', chapter: 2, who: ['aB'], open: 'manual' }),
  // П53: r2 — не открылось к «завершить за него»; r3 ждёт r1; so1 — повторное назначение; dr — снять; dp — награда на двоих
  tk({ id: 'r2', title: 'Не дождались', chapter: 2, who: ['aB'], open: 'manual', endMode: 'drop' }),
  tk({ id: 'r3', title: 'После чужого', chapter: 2, who: ['aA'], after: ['r1'], opt: true }),
  tk({ id: 'so1', title: 'Снова общее', chapter: 2, who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 'dr', title: 'Лишнее', chapter: 2, who: ['aA', 'aC'], mode: 'each', open: 'manual', opt: true }),
  tk({ id: 'dp', title: 'Беседа вдвоём', chapter: 2, who: ['aA'], open: 'manual', opt: true, getActions: [{ type: 'app', app: 'pPair', to: 'self' }],
    actions: [{ type: 'term', name: 'doseA', op: 'add', value: 1, cmp: 'min', cmpVar: 'doseA' }, { type: 'term', name: 'doseB', op: 'add', value: 1, cmp: 'max', cmpVar: 'doseA' }] }),
  tk({ id: 'dl1', title: 'Долгое поручение', who: ['aA'], open: 'manual', opt: true, till: 2 }),
];
game.ideo = { first: [{ who: ['aA'], text: 'своя награда A', actions: [note('ПЕРВОЕ A')] }, { who: [], text: 'награда остальным', actions: [note('ПЕРВОЕ ВСЕМ')] }],
  restText: 'обычная похвала', rest: [note('СЛЕДУЮЩЕЕ')], thanks: { on: true, chapter: 2, title: 'ЛУЧШИЙ РАБОТНИК', text: par(40) } };
game.taskBoss = 'aC';
game.influence = { idle: 0.05, hold: 1, wait: 0.2, rest: 0.02 };
game.shared.push({ name: 'doseA', label: 'Доза А', value: 0, personal: true, byAcc: { aA: 2 } }, { name: 'doseB', label: 'Доза Б', value: 0, personal: true });
game.apps.push({ id: 'pPair', name: 'Прибор пары', title: 'ПРИБОР ПАРЫ', who: ['aA'], start: false, hidden: true });
game.codes.push({ id: 'kPair', app: 'pPair', code: 'PAIR-C', actions: [{ type: 'task', task: 'dp', op: 'done' }] },
  { id: 'kDrop', code: 'DROPIT', actions: ['dl1', 'i1'].map((task) => ({ type: 'task', task, op: 'drop' })) });
game.accounts.find((a) => a.id === 'aC').badge = 'PAIR-C';
game.rules.push({ id: 'rDay', name: 'конец дня', on: 'dayend', chapters: [], actions: [{ type: 'task', task: 'z1', op: 'open' }] });
game.codes.push(
  ...['d1', 'd2', 'lt', 's1', 's2', 'i1', 'i2', 'i3'].map((id) => ({ id: 'kD' + id, code: id.toUpperCase() + 'DONE', actions: [{ type: 'task', task: id, op: 'done' }] })),
  ...['s1', 's2', 's3'].map((id) => ({ id: 'kO' + id, code: 'O' + id.toUpperCase(), actions: [{ type: 'task', task: id, op: 'open' }] })));
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18817;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8770', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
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
await pM.locator('#console-tabs button', { hasText: 'ГЛАВА' }).click();
const dcard = pM.locator('.ccard', { hasText: 'ДЕНЬ И АВТОРЕЖИМ' });
ok(await waitFor(async () => (await dcard.count()) === 1), 'пульт: карточка «ДЕНЬ И АВТОРЕЖИМ»');
ok((await pM.locator('#console-tabs button').allTextContents()).join() === 'ГЛАВА,ОБЗОР,ЗАДАНИЯ,ПЕРЕПИСКА,ЭФФЕКТЫ,ТЕЛЕФОНЫ,ГОЛОСА,ПЕРЕМЕННЫЕ,СЕТЬ', 'П53: порядок восьми вкладок пульта');
const ctab = (t) => pM.evaluate((t) => [...document.querySelectorAll('#console-tabs button')].find((b) => b.textContent === t).click(), t);
ok(await pM.evaluate(() => { const n = document.getElementById('console-tabs'), b = n.querySelectorAll('button'); return n.scrollWidth > n.clientWidth && b[0].offsetTop === b[8].offsetTop; }), 'П52: вкладки — одной строкой, листаются');
await ctab('ПЕРЕПИСКА');
ok(await pM.evaluate(() => { const n = document.getElementById('console-tabs').getBoundingClientRect(), b = document.querySelector('#console-tabs .on').getBoundingClientRect(); return b.left >= n.left - 1 && b.right <= n.right + 1; }) &&
  (await pM.locator('.ccard', { hasText: 'УВЕДОМЛЕНИЕ' }).count()) === 1, 'П52: открытая вкладка на виду; «УВЕДОМЛЕНИЕ» — в ПЕРЕПИСКЕ');
await ctab('ГЛАВА');
const cdc = pM.locator('.ccard', { hasText: 'ОБРАТНЫЙ ОТСЧЁТ' });
await cdc.locator('.ct').click();
ok(!(await cdc.locator('input').first().isVisible()), 'П52: карточка свёрнута нажатием на заголовок');
await pM.screenshot({ path: `${shots}/day-0-console.png` });
await ctab('ЗАДАНИЯ'); await ctab('ГЛАВА');
ok(!(await cdc.locator('input').first().isVisible()) && await pM.evaluate(() => /ОБРАТНЫЙ ОТСЧЁТ/.test(localStorage.getItem('sg-cfold') || '')), 'П52: пульт помнит, что свёрнуто');
await cdc.locator('.ct').click();
ok(await cdc.locator('input').first().isVisible(), 'П52: снова развёрнута');
await dcard.locator('tr[data-acc=aD] button', { hasText: 'АВТО' }).click();
ok(await waitFor(async () => /ВКЛЮЧИТЬ АВТОРЕЖИМ/.test(await dlgTitle(pM))), 'пульт: «Включить авторежим?»');
await clickBtn(pM, '^Включить$');
ok(await pM.evaluate(() => localStorage.getItem('sg-ctab')) === 'chapter', 'П53: пульт помнит последнюю вкладку');
const dot = (t) => pM.evaluate((t) => document.querySelector('#console-tabs [data-ctab=' + t + ']').classList.contains('dot'), t);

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
// П51: файл «не позже» пришёл сам; непрочитанный (без действий после «прочтено») держит «все дела сделаны»
ok(await waitFor(async () => pB.evaluate(() => window.sgPlayer.P.dataList().some((b) => b.id === 'rdB')), 9000), 'B: файл «не позже» открылся сам');
await sleep(3500); await closeDlg(pB);
ok(!(await cst('idle:aB')) && (await dayRow(pB)) === null && (await pB.evaluate(() => window.sgPlayer.P.dayLeft().f.join())) === 'rdB', 'B: файл не прочитан — ни «все дела сделаны», ни «конца дня»');
ok(await waitFor(async () => { const v = await cst('dayleft:aB'); return v && v.t === 0 && v.f === 1; }), 'центр: dayleft:aB — файлов 1');
await pB.evaluate(() => { const P = window.sgPlayer.P; P.mine().storyRead = P.mine().storyRead || {}; P.mine().storyRead.rdB = Date.now(); P.save(); });
ok(await waitFor(async () => { const v = await cst('idle:aB'); return v && v.ch === 1; }, 8000), 'B: idle:aB');
await closeDlg(pB);

// 5. задание с выбором (Т72-37 а; 634): Капитан назначил A — «принять / отказаться»; отказ — системе, B; B закрыл — плашка; принял
await enter(pA, 'OS1'); await closeDlg(pA);
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 2, 8000), 'C: окно запроса «Общий ремонт»');
ok(await waitFor(() => dot('tasks')), 'П53: задание ждёт назначения — точка у ЗАДАНИЙ');
await ctab('ЗАДАНИЯ');
ok(!(await dot('tasks')), 'П53: открыли вкладку — точки нет');
await ctab('ГЛАВА');
await pA.evaluate(() => window.sgPlayer.net.msg(['acc:@boss'], 'chat', { text: 'проверка' }));
ok(await waitFor(() => dot('log')) && !(await dot('tasks')), 'П53: сообщение мастеру — точка у ПЕРЕПИСКИ');
await ctab('ПЕРЕПИСКА'); await ctab('ГЛАВА');
ok(!(await dot('log')), 'П53: ПЕРЕПИСКУ открыли — точки нет');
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
ok((await dayRow(pC)) === null, 'C: строки нет — не прочитан файл');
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
// П51 (Т83-4 а): A завершил — общее ему не приходит; (Т83-7 в, Т83-8 в) B не ответил — отказ, запрос заново, без выбора
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:s2', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand').count()) === 1 && (await pC.locator('#dlg.on .ask-cand[data-acc=aB]').count()) === 1, 8000), 'C: в запросе только B — A завершил день');
const askB = () => pC.evaluate(() => { document.querySelector('#dlg .ask-cand[data-acc=aB]').click(); [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /НАЗНАЧИТЬ/.test(x.textContent)).click(); });
await askB();
ok(await waitFor(async () => /ПРИНЯТЬ\?/.test(await dlgTitle(pB))), 'B: окно с выбором');
ok((await dayRow(pB)) === null, 'B: назначенное общее держит «конец дня»');
await pB.screenshot({ path: `${shots}/day-4-offer-bar.png` });
ok(await waitFor(async () => { const v = await cst('taskasg:s2'); return v && v.again === true && !v.acc; }, 20000), 'B не ответил за срок — отказ; отказались все — запрос заново (again)');
ok(await waitFor(async () => (await dlgTitle(pB)) === ''), 'B: окно с выбором закрылось само');
ok(await waitFor(async () => (await pC.locator('#dlg.on .ask-cand[data-acc=aB]').count()) === 1, 8000), 'C: снова окно запроса, B — кандидат');
ok(/ОТКАЗАЛИСЬ ВСЕ/.test(await pC.locator('#dlg.on .ask-again').textContent()), 'П52: назначающему — «ОТКАЗАЛИСЬ ВСЕ», без имён');
await askB();
ok(await waitFor(async () => (await ids(pB, 'Open')) === 's2' && (await ids(pB, 'Offer')) === ''), 'B: теперь без выбора — в «Текущих»');
ok(await waitFor(async () => (await titles(pB)).includes('НАЗНАЧЕНО ПРИКАЗОМ')), 'П52: B — окно со своей надписью');
await closeDlg(pB); await enter(pB, 'S2DONE'); await closeDlg(pB);
ok(await waitFor(async () => { const r = await dayRow(pB); return r && !r.pressed; }), 'B: выполнил — строка «конец дня» снова есть');
await holdDay(pB);
ok(await waitFor(async () => { const v = await cst('dayend:aB'); return v && v.ch === 1; }), 'B: dayend:aB');
ok(!(await cst('daydone:1')), 'день ещё не завершён (ждём C)');
// П51 (Т83-8 б): все кандидаты завершили день — общее задание снимается
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:s3', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => { const v = await cst('task:s3'); return v && v.st === 'drop' && v.by === 'none'; }), 'все кандидаты завершили день — задание снято без награды');
await ctab('ЗАДАНИЯ');
ok(await waitFor(async () => /СНЯТО/.test(await pM.locator('.ctask[data-task=s3]').textContent())), 'пульт: «СНЯТО»');
await ctab('ГЛАВА');
await pC.evaluate(() => { const P = window.sgPlayer.P; P.mine().storyRead = P.mine().storyRead || {}; P.mine().storyRead.rdC = Date.now(); P.save(); });
ok(await waitFor(async () => { const r = await dayRow(pC); return r && !r.pressed; }), 'C: прочитал — строка появилась');
await holdDay(pC);
ok(await waitFor(async () => (await cst('daydone:1')) === true), 'все нажали — daydone:1');
ok(await waitFor(async () => (await ids(pA, 'Open')).includes('z1'), 8000), 'правило «день завершён» сработало (задание открыто)');
ok(await waitFor(async () => /ДЕНЬ ЗАВЕРШЁН/.test(await dcard.textContent())), 'пульт: «ДЕНЬ ЗАВЕРШЁН»');
await pM.screenshot({ path: `${shots}/day-3-console.png` });

// 7. смена главы (920; Т79-3 а, 4 а): «само» — выполнено с наградой, «снимается» — без награды
await closeDlg(pA); await closeDlg(pB);
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 2, at: window.sgPlayer.net.now(), force: true }));
ok(await waitFor(async () => { const v = await cst('task:e1'); return v && v.st === 'done' && v.by === 'end'; }), 'глава 2: «Итог главы» — выполнено само (by end)');
ok(await waitFor(async () => { const a = await cst('task:e2'), b = await cst('task:z1'); return a && a.st === 'drop' && b && b.st === 'drop'; }), '«Без итога» и «После конца дня» — сняты (drop)');
ok(await waitFor(async () => { await closeDlg(pA); return (await titles(pA)).includes('НАГРАДА КОНЦА'); }), 'A: награда за «само»');
await sleep(800); await closeDlg(pB);
ok(!(await titles(pB)).includes('НЕ ДОЛЖНО'), 'B: за снятое награды нет');
ok((await ids(pA, 'Done')).indexOf('z1') < 0, 'снятое не в «ВЫПОЛНЕННОМ»');
ok(!(await cst('task:dl1')), 'П52: «действует до главы 2» — в конце главы 1 не закрыто');
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:dl1', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => (await ids(pA, 'Open')).split(',').includes('dl1')) && (await pA.evaluate(() => window.sgPlayer.P.dayLeft().t)).includes('dl1'), 'П52: в главе 2 — в «Текущих»; открывшееся «необязательное» держит «конец дня»');

// 7а. П51 (К6-г; 06, 537, 620, 927; Т83-23 б): особые задания главы 2
await enter(pA, 'I1DONE');
const shutA = () => pA.evaluate(() => { const b = document.querySelectorAll('#dlg.on:not(.thanks-win) .dlg-btns .btn'); if (b.length) b[b.length - 1].click(); });
let txtA = '';   // тексты окон A, пока закрываем их по одному (окно благодарности — не трогаем)
ok(await waitFor(async () => { txtA += await pA.evaluate(() => document.getElementById('dlg-text').textContent); await shutA(); await sleep(150);
  return /ОСОБАЯ НАГРАДА:\s*своя награда A/.test(txtA) && (await titles(pA)).includes('ПЕРВОЕ A'); }), 'A: за первое особое — своя награда (в окне «выполнено» и действиями)');
ok(await waitFor(async () => { const v = await cst('thanks'); return v && v.acc === 'aA' && !v.closed && v.task === 'Особое один'; }), '«Благодарность» — A (первый)');
await waitFor(async () => { await shutA(); return (await dlgTitle(pA)) === 'ЛУЧШИЙ РАБОТНИК'; }, 8000);
ok((await dlgTitle(pA)) === 'ЛУЧШИЙ РАБОТНИК', 'A: окно благодарности');
const thBtn = () => pA.evaluate(() => document.querySelector('#dlg.thanks-win .dlg-btns .btn').disabled);
ok((await thBtn()) === true, 'A: пока не пролистал — не закрыть');
await pA.screenshot({ path: `${shots}/day-5-thanks.png` });
await pA.evaluate(() => { const t = document.querySelector('.thanks-text'); t.scrollTop = t.scrollHeight * 0.4; });
await sleep(1500);
ok((await thBtn()) === true && !(await pA.evaluate(() => window.sgPlayer.P.mine().thanksImg)), 'A: пролистал до половины — снимка нет');
await pA.evaluate(() => { const t = document.querySelector('.thanks-text'); t.scrollTop = t.scrollHeight; });
ok(await waitFor(async () => (await thBtn()) === false && /^data:image\/jpeg/.test(await pA.evaluate(() => window.sgPlayer.P.mine().thanksImg || '')), 8000), 'A: 3/4 — снимок фронтальной камерой, закрыть можно');
// Сверка-1: пока центр не ответил, состояние меняется — второй раз «Благодарность» уходить не должна (уходила без снимка)
await pA.evaluate(() => {
  const N = window.SGNet, set = N.set; window.__thSets = 0;
  N.set = (k, v) => { if (k !== 'thanks') { set(k, v); return; } window.__thSets++; setTimeout(() => set(k, v), 1200); };   // ответ центра — с опозданием
  [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => /ЗАКРЫТЬ/.test(x.textContent)).click();
  return new Promise((r) => setTimeout(() => { window.sgPlayer.P.thanksSync(); window.sgPlayer.P.thanksSync(); N.set = set; r(); }, 400));
});
ok(await pA.evaluate(() => window.__thSets) === 1, 'A: «Благодарность» ушла один раз');
ok(await waitFor(async () => { const v = await cst('thanks'), i = await cst('thanksimg'); return v && v.closed > 0 && v.shot === true && /^data:image\/jpeg/.test(i || ''); }), 'центр: thanks.closed и thanksimg — терминалу');
ok(await waitFor(() => pA.evaluate(() => !window.sgPlayer.P.mine().thanksImg)), 'A: снимка на телефоне не осталось');
await closeDlg(pA); await enter(pA, 'I2DONE');
ok(await waitFor(async () => { await closeDlg(pA); return (await titles(pA)).includes('СЛЕДУЮЩЕЕ'); }), 'A: за второе — общая награда');
ok((await titles(pA)).filter((x) => x === 'ПЕРВОЕ A').length === 1, 'A: за первое — один раз');
await closeDlg(pB); await enter(pB, 'I3DONE');
ok(await waitFor(async () => { await closeDlg(pB); return (await titles(pB)).includes('ПЕРВОЕ ВСЕМ'); }), 'B: своё первое — награда «остальным»');
await sleep(2500);
ok((await cst('thanks')).acc === 'aA' && !(await titles(pB)).includes('ЛУЧШИЙ РАБОТНИК'), 'благодарность — одна на игру');
ok(await pM.evaluate(() => window.SG.taskInfluence(window.sgPlayer.P.game, window.sgPlayer.net.state, 2).pts.aA) === 2, 'влияние: благодарность +2 в своей главе');
await ctab('ЗАДАНИЯ');
ok(await waitFor(async () => /БЛАГОДАРНОСТЬ \(глава 2 и дальше\).*ждёт на терминале/.test(await pM.locator('.cthanks').textContent())), 'пульт: строка «Благодарность»');

// 7а-2. П52 (06, 938): B сделал всё, что есть, но на главу 2 ещё ждёт r1 — «ОЖИДАЙТЕ»; «завершить за него» — с пульта
await closeDlg(pB);
ok(await waitFor(async () => pB.evaluate(() => window.sgPlayer.P.dayRest())), 'П52: B — сейчас делать нечего, на главу ещё есть');
await pB.evaluate(() => window.sgPlayer.P.setTab('tasks'));
ok(await waitFor(async () => (await pB.locator('#tab-tasks .zdn-rest').textContent().catch(() => '')) === 'ОЖИДАЙТЕ') && (await dayRow(pB)) === null, 'П52: строка в ЗДН, «конца дня» нет');
await pB.screenshot({ path: `${shots}/day-6-rest.png` });
await ctab('ГЛАВА');
ok(await waitFor(async () => !!(await cst('rest:aB')) && (await dcard.locator('tr[data-acc=aB] .crest').count()) === 1, 20000), 'П53: пульт — «ждёт N мин» жёлтым');
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:r1', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => (await ids(pB, 'Open')) === 'r1' && !(await pB.evaluate(() => window.sgPlayer.P.dayRest()))), 'П52: задание пришло — строки нет');
ok(await waitFor(async () => !(await cst('rest:aB'))), 'П53: снова занят — отметки ожидания нет');
ok(!(await ids(pA, 'Open')).split(',').includes('r3'), 'П53: «После чужого» у A ещё закрыто');
await ctab('ГЛАВА');
await dcard.locator('tr[data-acc=aB] .cday-end').click();
ok(await waitFor(async () => /ЗАВЕРШИТЬ ДЕНЬ ЗА ПЕРСОНАЖА/.test(await dlgTitle(pM))), 'П52: пульт — «завершить за него», с подтверждением');
await clickBtn(pM, '^Завершить$');
ok(await waitFor(async () => { const v = await cst('dayend:aB'); return v && v.ch === 2 && v.by === 'master'; }) && await waitFor(async () => { const r = await dayRow(pB); return r && r.pressed; }), 'П52: день B завершён мастером');
ok(await waitFor(async () => /конец дня \(мастер\)/.test(await dcard.locator('tr[data-acc=aB]').textContent()) && (await dcard.locator('tr[data-acc=aB] .cday-end').count()) === 0), 'П52: на пульте — отметка, кнопки больше нет');
await pM.screenshot({ path: `${shots}/day-7-end-for.png` });
// П53 (06, 947): невыполненное закрыто сразу — «само» и «снимается», чужое «после» открылось; у персонажа — окно
ok(await waitFor(async () => { const a = await cst('task:r1'), b = await cst('task:r2'); return a && a.st === 'done' && a.by === 'day' && b && b.st === 'drop' && b.by === 'day'; }), 'П53: задания B закрыты сразу: выполнено само / снято');
ok(await waitFor(async () => (await ids(pA, 'Open')).split(',').includes('r3')), 'П53: задание A, которое ждало B, открылось');
ok(await waitFor(async () => { await closeDlg(pB); return (await titles(pB)).includes('ВАШ ДЕНЬ ЗАВЕРШЁН'); }), 'П53: B — окно «день завершён»');
// повторное назначение: выбрала система — своя надпись
await pM.evaluate(() => { const N = window.sgPlayer.net; N.set('taskasg:so1', { acc: 'aA', by: 'auto', again: true, at: N.now() }); N.set('taskopen:so1', { at: N.now() }); });
ok(await waitFor(async () => { await closeDlg(pA); return (await titles(pA)).includes('НАЗНАЧЕНО АВТОМАТИЧЕСКИ'); }), 'П53: A — повторное назначение системой, своя надпись');
// «Снять» — с пульта (каждому своё: у A и у C) и действием кода; выполненное не трогается
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:dr', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => (await ids(pA, 'Open')).split(',').includes('dr')), 'П53: «Лишнее» у A');
await ctab('ЗАДАНИЯ');
await pM.evaluate(() => document.querySelector('.ctask[data-task=dr] .ctask-drop').click());
ok(await waitFor(async () => /СНЯТЬ ЗАДАНИЕ/.test(await dlgTitle(pM))), 'П53: пульт — «Снять», с подтверждением');
await clickBtn(pM, '^Снять$');
ok(await waitFor(async () => { const a = await cst('task:dr@aA'), c = await cst('task:dr@aC'); return a && a.st === 'drop' && a.by === 'master' && c && c.st === 'drop'; }) &&
  await waitFor(async () => !(await ids(pA, 'Open')).split(',').includes('dr')), 'П53: снято у обоих, в ЗДН нет');
ok(await waitFor(async () => /СНЯТО — с пульта/.test(await pM.locator('.ctask[data-task=dr]').textContent())), 'П53: пульт — «СНЯТО — с пульта»');
await enter(pA, 'DROPIT');
ok(await waitFor(async () => { const v = await cst('task:dl1'); return v && v.st === 'drop' && v.by === 'event'; }), 'П53: действие «Задание → снять» — снято событием');
ok((await cst('task:i1')).st === 'done', 'П53: выполненное действием «снять» не тронуто');
// награда на двоих: у A доз 2, у напарника C — 0: «меньше» — C, «остальным» — A
await closeDlg(pA); await closeDlg(pC);
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:dp', { at: window.sgPlayer.net.now() }));
ok(await waitFor(async () => (await ids(pA, 'Open')).split(',').includes('dp')), 'П53: «Беседа вдвоём» у A');
await sleep(400);
await pA.evaluate(() => window.sgPlayer.enter('PAIR-C', 'scan', 'pPair'));
ok(await waitFor(async () => (await cst('taskmate:dp') || {}).acc === 'aC'), 'П53: напарник — чей бейдж отсканирован прибором задания');
ok(await waitFor(async () => { const v = await cst('taskshare:dp'); return v && JSON.stringify(v.acts) === '{"aC":[0],"aA":[1]}'; }), 'П53: раздача у центра');
ok(await waitFor(async () => (await cst('var:doseA@aC')) === 1 && (await cst('var:doseB@aA')) === 1), 'П53: у кого меньше — получил C, другое — A');
const dA = await cst('var:doseA@aA'), dC = await cst('var:doseB@aC');   // начальное значение центр может ещё не писать в состояние
ok((dA == null || dA === 2) && !dC, 'П53: лишнего никому не выдано: ' + dA + ' / ' + dC);
ok(await waitFor(async () => { await closeDlg(pC); return (await titles(pC)).includes('НАГРАДА'); }), 'П53: напарнику — окно о награде');

// 7б. П51: условие «конца дня», глава 0, «Проверка» — на модели
const D = await pM.evaluate(() => {
  const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a', num: '1', name: 'А' }, { id: 'b', name: 'Б' }], chapters: [{}, {}], taskBoss: 'b',
    tasks: [{ id: 'p', title: 'p', who: ['a'], open: 'manual' }, { id: 'o', title: 'o', who: ['a'], open: 'manual', opt: true }, { id: 'c', title: 'c', who: ['a', 'b'] },
      { id: 't', title: 't', mode: 'team' }, { id: 'e', title: 'e', mode: 'each' }, { id: 'q', title: 'q', who: ['a'], open: 'manual', openMin: 5 }],
    blocks: [{ id: 'f0', title: 'f0', story: true, who: ['a'], start: true, chapter: 0, audio: 'pre.mp3' }, { id: 'f1', title: 'f1', story: true, who: ['a'] }, { id: 'f2', title: 'f2', story: true, who: ['a'], chapter: 2, start: true },
      { id: 'fo', title: 'fo', story: true, who: ['a'], opt: true }, { id: 'fg', title: 'fg', story: true, who: ['a'], start: true, garble: 2 }, { id: 'fb', title: 'fb', story: true, who: ['b'], start: true }],
    radio: { views: [{ name: 'v' }], tx: [{ id: 'x', name: 'эфир', file: 'pre.mp3' }], jams: [] } });
  const T = (st) => SG.dayTasks(G, st, 1, 'a').map((x) => x.id).join(), F = (ch) => SG.dayFiles(G, { account: 'a', chapter: ch, unlocked: [], received: [] }, {}).map((x) => x.id).join();
  const probs = SG.problems(G, { 'pre.mp3': 1 }).map((p) => p.text);
  const inf = { 'taskasg:c': { acc: 'a', by: 'boss', at: 1 } };
  return { t0: T({}), t1: T(inf), t2: T({ 'task:p': { st: 'done' }, 'task:t': { st: 'done' }, 'task:e@a': { st: 'done' }, 'task:q': { st: 'drop' } }), f1: F(1), f2: F(2),
    tO: T({ 'taskopen:o': { at: 1 } }), fO: (() => { const G2 = SG.normalize(JSON.parse(JSON.stringify(G))); G2.blocks.find((x) => x.id === 'fo').start = true;
      return SG.dayFiles(G2, { account: 'a', chapter: 1, unlocked: [], received: [] }, {}).map((x) => x.id).join(); })(), ch0: G.blocks[0].chapter,
    pT: probs.filter((x) => /Задание «.»: личное/.test(x)).join(), pF: probs.filter((x) => /Файл «/.test(x)).map((x) => x.slice(6, 8)).join(), pN: probs.some((x) => /«Б» без номера/.test(x)), pR: probs.some((x) => /Радио: «эфир»/.test(x)) };
});
ok(D.t0 === 'p,t,e,q' && D.t1 === 'p,c,t,e,q' && D.t2 === '', 'держат: личные (и не открытые), «вместе», «каждому»; общее — только назначенное; «необязательное» — нет: ' + D.t0 + ' / ' + D.t1);
ok(D.f1 === 'f1' && D.f2 === 'f2,fg' && D.ch0 === 0, 'файлы: не пришедший — держит; «до игры», «необязательный», чужой, искажённый до своей главы — нет: ' + D.f1 + ' / ' + D.f2);
ok(D.tO === 'p,o,t,e,q' && D.fO.split(',').includes('fo'), 'П52 (06, 938): «необязательные» задание и файл открылись — держат: ' + D.tO + ' / ' + D.fO);
const M = await pM.evaluate(() => {
  const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a' }, { id: 'b' }], chapters: [{}, {}, {}], ideo: { thanks: { on: true, task: 'big', text: 'x' } },
    tasks: [{ id: 'sm', title: 'sm', ideo: true, who: ['a'] }, { id: 'big', title: 'big', ideo: true, who: ['b'], till: 2 }, { id: 'c2', title: 'c2', ideo: true, chapter: 2, who: ['a'] }] });
  const st = { 'task:sm': { st: 'done', acc: 'a', at: 1, by: 'phone' }, 'task:big': { st: 'done', acc: 'b', at: 9, by: 'phone' } };
  const w1 = SG.thanksWinner(G, { 'task:sm': st['task:sm'] }), w2 = SG.thanksWinner(G, st), w3 = SG.thanksWinner(G, { 'task:big': { st: 'done', acc: 'b', at: 9, by: 'end' } });
  G.ideo.thanks.task = '';
  const w4 = SG.thanksWinner(G, { 'task:c2': { st: 'done', acc: 'a', at: 5, by: 'phone' } });
  const e2 = Object.keys(SG.taskEndKeys(G, {}, 2)).join(), e3 = Object.keys(SG.taskEndKeys(G, {}, 3)).join();
  const acts = [{ type: 'x', n: 0 }, { type: 'x', n: 1, rnd: true }, { type: 'x', n: 2, rnd: true, co: true }, { type: 'x', n: 3, rnd: true, co: true }], R = (co, r) => SG.taskReward({ actions: acts }, co, r).map((a) => a.n).join();
  return { w: [w1, w2 && w2.acc, w3, w4 && w4.acc].join('|'), e2, e3, r: [R(false, 0), R(false, 0.99), R(true, 0), R(true, 0.6)].join('|'),
    s: [1, 2, 3].map((c) => SG.taskStatus(G, G.tasks[1], 'b', {}, c)).join() };
});
ok(M.w === '|b||a', 'П52: «Благодарность» — только за выбранное задание, выполненное самим; не выбрано — и в следующей главе: ' + M.w);
ok(M.e2 === 'task:sm' && M.e3 === 'task:big,task:c2' && M.s === 'now,now,', 'П52: «действует до главы 2» — живёт в главах 1 и 2, закрывается после второй: ' + M.e2 + ' / ' + M.e3 + ' / ' + M.s);
ok(M.r === '0,1|0,1||', 'П52, П53: «случайно» — одно из отмеченных; «всем участникам» — раздаётся отдельно: ' + M.r);
const S = await pM.evaluate(() => {
  const SG = window.SG, x = { type: 'x', rnd: true, co: true }, G = SG.normalize({ accounts: ['a', 'b', 'c', 'd'].map((id) => ({ id })), chapters: [{}, {}, {}], shared: [{ name: 'q', value: 0, personal: true, byAcc: { a: 1, b: 1, c: 3 } }],
    tasks: [{ id: 'h', title: 'h', who: ['a', 'b', 'c'], mode: 'team', actions: [x, x, x] }, { id: 'm', title: 'm', who: ['a'], actions: [{ type: 'x', cmp: 'min', cmpVar: 'q' }, { type: 'x', cmp: 'max', cmpVar: 'q' }] },
      { id: 'l', title: 'l', who: ['a'], till: 2 }, { id: 'tm', title: 'tm', who: ['a', 'b'], mode: 'team' }, { id: 'bad', title: 'bad', who: ['a'], actions: [{ type: 'x', cmp: 'min', cmpVar: 'нет' }] }] });
  const T = (id) => G.tasks.find((t) => t.id === id), D = { 'task:h': { st: 'done', acc: 'b' }, 'task:m': { st: 'done', acc: 'a' } };
  let uniq = true;
  for (let i = 0; i < 200; i++) { const o = SG.taskShare(G, T('h'), D, 'task:h', {}); uniq = uniq && Object.values(o).map((l) => l.join()).sort().join() === '0,1,2'; }
  const mate = (id) => JSON.stringify(SG.taskShare(G, T('m'), Object.assign({ 'taskmate:m': { acc: id } }, D), 'task:m', {}));
  const end = (o) => ({ ['dayend:' + o]: { ch: 1, by: 'master' } }), keys = (st, ch) => Object.keys(SG.taskDayKeys(G, st, ch || 1)).sort().join();
  return { uniq, eq: mate('b'), more: mate('c'), less: mate('d'), solo: JSON.stringify(SG.taskShare(G, T('m'), D, 'task:m', {})),
    d1: SG.dayTasks(G, {}, 1, 'a').some((t) => t.id === 'l'), d2: SG.dayTasks(G, {}, 2, 'a').some((t) => t.id === 'l'),
    k1: keys(end('a')), k2: keys(Object.assign(end('a'), end('b'))), k3: keys(Object.assign({ 'daydone:1': true }, end('a'))), k4: keys({ 'dayend:a': { ch: 1 } }),
    p: SG.problems(G, {}).filter((p) => /нужна личная переменная/.test(p.text)).length };
});
ok(S.uniq, 'П53: случайное троим — всегда три разных');
ok(S.eq === '{"a":[0],"b":[1]}' && S.more === '{"a":[0],"c":[1]}' && S.less === '{"d":[0],"a":[1]}' && S.solo === '{"a":[0]}', 'П53: «у кого меньше»: поровну — исполнителю; без напарника — исполнителю: ' + [S.eq, S.more, S.less, S.solo].join(' '));
ok(!S.d1 && S.d2, 'П53: «действует до главы 2» — держит «конец дня» только в главе 2');
ok(S.k1 === 'task:bad,task:m' && S.k2 === 'task:bad,task:m,task:tm' && !S.k3 && !S.k4, 'П53: закрываются личные; «вместе» — когда завершены все; день завершён или нажал сам — ничего: ' + [S.k1, S.k2, S.k3, S.k4].join(' / '));
ok(S.p === 1, 'П53: «Проверка» — сравнение без личной переменной');
ok(/«p»/.test(D.pT) && !/«[oqcte]»/.test(D.pT) && D.pF === 'f1' && D.pN && D.pR, '«Проверка»: нет «не позже», нет номера, запись «до игры» в эфире: ' + D.pF);
ok(await pM.evaluate(() => { const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a' }, { id: 'b' }], tasks: [{ id: 'x', who: ['a', 'b'] }, { id: 'w', who: ['a', 'b'] }], taskBoss: 'z' });
  const st = { 'taskasg:w': { acc: 'a', at: 1, by: 'boss' }, 'busy:b': 20 }, t = G.tasks[0];
  const no = SG.taskChoice(G, t, st, 1, false, null)[0];
  const st2 = Object.assign({}, st, { 'busy:b': 4 });
  return no === 'a' && SG.taskChoice(G, t, st2, 1, false, null)[0] === 'b'; }), 'система без перекоса — сначала менее занятый (Т83-1 в)');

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
