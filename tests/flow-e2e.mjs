// СИГНАЛЫ — П54, блок К7: ход главы — настоящий центр (Java) + пульт мастера и «телефоны» в Chromium.
// Проверяет (06, 199, 206, 244, 351, 859, 868, 887, 933, 938; Т72-14 а, 45 а, 47 а): предел главы — день кончается сам,
// невыполненное закрыто, вечернее — нет; пауза — плашка, серый вид, окно; таймеры главы на паузе и после неё не срабатывают;
// интерлюдия с пульта — экран, темы (свои и общие), кнопка, кого ждём, правило «интерлюдия окончена», чёрный экран; новая
// глава — экран главы, переписка и системные события стёрты (и после перезапуска), имя по главе, выбор цвета с отсчётом, «кто
// ещё не начал»; вернулся в сеть — сбои не играют, уведомления одной сводкой; нет связи — плашка; «перемотать к пределу»;
// авторежим — предложение и сам, без звуков и окон, вернуть с начала следующей главы; чат с мастером вне игры;
// персонаж на другом телефоне — с того же места (В4).
// node tests/flow-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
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
const tmp = '/tmp/sg-flow';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const game = JSON.parse(JSON.stringify(g));
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
game.blocks = game.blocks.filter((b) => !b.story);
game.chapters = [
  { id: 'c1', name: 'Глава 1', code: '', limit: 0.3, endTitle: 'СМЕНА ОКОНЧЕНА', endText: 'Отдыхайте.', reboot: true,
    inter: { on: true, title: 'ПЕРЕРЫВ', sub: 'МЕЖДУ СМЕНАМИ', screen: 'black', topics: ['Общая тема'], who: { aA: ['Своя тема'] }, btnMin: 0.08, autoMin: 30, dark: true } },
  { id: 'c2', name: 'Глава 2', code: '55555', screen: 'white', sub: 'ВТОРАЯ СТРОКА', limit: 60, reboot: true },
  { id: 'c3', name: 'Глава 3', code: '', screen: 'red', force: 'green' }];
game.accounts.find((a) => a.id === 'aA').names = { 2: '1Н51Н' };
game.tasks = [
  tk({ id: 'f1', title: 'Не успел', who: ['aA'], open: 'manual', openMin: 0.1 }),
  tk({ id: 'f2', title: 'Вечернее', who: ['aB'], open: 'manual', opt: true }),
  tk({ id: 'f3', title: 'Работа главы 2', who: ['aA'], chapter: 2 }),
];
game.taskBoss = '';
game.away = { ask: 0.05, self: 0.25 };
game.shared.push({ name: 'fl_pause', value: 0 }, { name: 'fl_inter', value: 0 }, { name: 'fl_half', value: 0 });
const setv = (name) => ({ type: 'term', name, value: 1 });
game.rules = [
  { id: 'rP', name: 'поздно', on: 'chapter', chapter: 1, minutes: 0.4, chapters: [], actions: [setv('fl_pause')] },   // после предела — не сработает
  { id: 'rI', name: 'перерыв окончен', on: 'interend', minutes: 0, chapters: [], actions: [setv('fl_inter')] },
  { id: 'rH', name: 'полчаса', on: 'chapter', chapter: 2, minutes: 30, chapters: [], actions: [setv('fl_half')] },
];
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18841;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8771', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch();
const errors = [];
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.addInitScript(() => { window.SG_REBOOT_SEC = 3; window.SG_SCREEN_MS = 4000; window.SG_LINK_MS = 700; });
  await p.goto('http://127.0.0.1:8771/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const waitFor = async (fn, ms = 6000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); }); await sleep(120); } };
const cst = (k) => pM.evaluate((x) => window.sgPlayer.net.state[x], k);
const dlgText = (p) => p.evaluate(() => { const d = document.getElementById('dlg'); return d.classList.contains('on') ? document.getElementById('dlg-title').textContent + '|' + document.getElementById('dlg-text').textContent : ''; });
const clickBtn = (p, re) => p.evaluate((s) => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].find((x) => new RegExp(s).test(x.textContent)); if (b) b.click(); return !!b; }, re);
const line = (p) => p.evaluate(() => { const l = document.getElementById('dayline'); return l.hidden ? '' : l.textContent; });
const color = (p) => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim());
const login = async (p, code) => { await enter(p, NET); await closeDlg(p); await enter(p, code); await p.locator('#scr-main.on').waitFor(); };
const cbtn = (re) => pM.evaluate((s) => { const b = [...document.querySelectorAll('#console-body .btn')].find((x) => new RegExp(s).test(x.textContent)); if (b) b.click(); return !!b; }, re);

console.log('Ход главы: предел, пауза, интерлюдия, новая глава, авторежим (П54, К7)');
const pM = await phone('M'), pA = await phone('A'), pB = await phone('B');
await enter(pM, NET); await closeDlg(pM);
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
await pM.locator('#console.on').waitFor();
await pM.locator('label', { hasText: 'Этот телефон — мастерский' }).locator('input').check();
await login(pA, '111111'); await login(pB, '222222');
ok(await waitFor(async () => (await pM.locator('.peer.on').count()) >= 2, 8000), 'пульт видит телефоны');
await pM.evaluate(() => ['aC', 'aD', 'aE', 'aF', 'aG', 'aT'].forEach((id) => window.sgPlayer.net.set('auto:' + id, true)));
await pA.evaluate(() => { window.sgPlayer.net.msg(['all'], 'chat', { text: 'старое сообщение' }); });
await pM.evaluate(() => window.sgPlayer.net.msg(['acc:aA'], 'notify', { title: 'СТАРОЕ СОБЫТИЕ', text: 'x', img: 'a.jpg', save: true }));
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.length)) === 1), 'B: переписка есть');
await closeDlg(pA);
const c0 = await color(pA);
await pM.locator('#console-tabs button', { hasText: 'ГЛАВА' }).click();
const flow = pM.locator('#cflow-box .ccard');
ok(/ещё не начата/.test(await flow.textContent()), 'пульт: часы главы ещё не идут');
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 1, at: window.sgPlayer.net.now(), force: true }));
ok(await waitFor(async () => /Идёт 0:00 из 0:00/.test(await flow.textContent()) && !(await flow.locator('.cf-late').count())), 'пульт: ход главы, все начали');

// 1. предел (18 с): день кончается сам
ok(await waitFor(async () => (await cst('daydone:1')) === true && !!(await cst('daylimit:1')), 25000), 'предел главы — daylimit:1, daydone:1');
ok(await waitFor(async () => { const v = await cst('task:f1'); return v && v.st === 'done' && v.by === 'end'; }), 'невыполненное закрыто само: ' + JSON.stringify([await cst('task:f1'), await cst('taskopen:f1'), await cst('daylimit:1')]));
{ const l = await cst('daylimit:1'), c = await cst('chapter'); ok(l.at - c.at >= 17000 && l.at - c.at < 24000, 'время предела — когда сработал, а не когда поставлен: +' + (l.at - c.at)); }
ok(await waitFor(async () => (await line(pA)) === 'ДЕНЬ ОКОНЧЕН' && (await line(pB)) === 'ДЕНЬ ОКОНЧЕН'), 'плашка у A и B');
ok(await waitFor(async () => (await color(pA)) === '#a9a9a9') && c0 !== '#a9a9a9', 'серый вид');
ok(await waitFor(async () => { const t = await dlgText(pB); if (/СМЕНА ОКОНЧЕНА\|Отдыхайте/.test(t)) return true; await clickBtn(pB, '.'); return false; }), 'B: окно в конце дня');
await pB.screenshot({ path: `${shots}/flow-1-pause.png` });
await closeDlg(pA); await closeDlg(pB);
await pM.evaluate(() => window.sgPlayer.net.set('taskopen:f2', { at: window.sgPlayer.net.now() }));
await sleep(1500);
ok(!(await cst('task:f2')) && (await pB.evaluate(() => window.sgPlayer.P.tasksOpen().map((t) => t.id).join())) === 'f2', 'вечернее задание (после предела) не закрыто');
ok(/ДЕНЬ ЗАВЕРШЁН — по пределу главы\. Пауза/.test(await flow.textContent()), 'пульт: день завершён, пауза');

// 2. интерлюдия — с пульта
ok(await cbtn('Начать интерлюдию') && await waitFor(async () => /НАЧАТЬ ИНТЕРЛЮДИЮ/.test(await dlgText(pM))), 'пульт: «Начать интерлюдию» — с подтверждением');
await clickBtn(pM, '^Начать$');
ok(await waitFor(async () => pA.evaluate(() => { const l = document.getElementById('chscr'); return !!l && l.classList.contains('on') && l.textContent === 'ПЕРЕРЫВМЕЖДУ СМЕНАМИ' && getComputedStyle(l).backgroundColor === 'rgb(0, 0, 0)'; })), 'A: экран интерлюдии, чёрный');
await pA.screenshot({ path: `${shots}/flow-2-inter.png` });
ok(await waitFor(async () => /О ЧЁМ ПОГОВОРИТЬ\|— Своя тема\s*— Общая тема/.test(await dlgText(pA)), 8000), 'A: темы — своя и общая');
ok((await line(pA)) === 'ПЕРЕРЫВ', 'плашка — название интерлюдии');
await closeDlg(pA);
ok(await waitFor(async () => (await pA.locator('#tab-tasks .inter-go').count()) === 1 && (await pA.locator('#tab-tasks .inter-topic').count()) === 2, 8000), 'A: в ЗДН — темы и кнопка (через btnMin)');
await pA.evaluate(() => document.querySelector('#tab-tasks .inter-go').click());
ok(await waitFor(async () => /ЖДЁМ: /.test(await pA.locator('#tab-tasks .inter-wait').textContent().catch(() => ''))), 'A нажал — кого ждём');
await pA.screenshot({ path: `${shots}/flow-3-topics.png` });
ok(!(await cst('interdone:1')), 'B не нажал — интерлюдия идёт');
await closeDlg(pB);
await waitFor(async () => (await pB.locator('#tab-tasks .inter-go').count()) === 1, 9000);
await pB.evaluate(() => document.querySelector('#tab-tasks .inter-go').click());
ok(await waitFor(async () => (await cst('interdone:1')) === true), 'нажали все — interdone:1');
ok(await waitFor(async () => (await cst('var:fl_inter')) === 1), 'правило «интерлюдия окончена» сработало');
ok(await waitFor(async () => (await pA.locator('#dayblack').count()) === 1), 'A: чёрный экран до новой главы');
ok((await cst('var:fl_pause')) !== 1, 'таймер главы на паузе не сработал');

// 3. новая глава — кнопкой пульта; C ещё не начал
await pM.evaluate(() => window.sgPlayer.net.set('auto:aC', false));
ok(await waitFor(() => cbtn('Начать «Глава 2»')) && await waitFor(async () => /НАЧАТЬ НОВУЮ ГЛАВУ/.test(await dlgText(pM))), 'пульт: «Начать «Глава 2»»');
await clickBtn(pM, '^Начать$');
ok(await waitFor(async () => pA.evaluate(() => { const l = document.getElementById('chscr'); return l.classList.contains('on') && l.textContent === 'Глава 2ВТОРАЯ СТРОКА' && getComputedStyle(l).color === 'rgb(0, 0, 0)'; })), 'A: экран главы — белый, текст чёрный');
await pA.screenshot({ path: `${shots}/flow-4-chapter.png` });
ok((await pA.locator('#dayblack').count()) === 0 && (await line(pA)) === '' && (await color(pA)) !== '#a9a9a9', 'A: ни плашки, ни серого, ни чёрного экрана');
ok(await pA.evaluate(() => window.sgPlayer.P.mine().chat.length) === 0 && await pB.evaluate(() => window.sgPlayer.P.mine().chat.length) === 0, 'переписка стёрта');
ok(await pA.evaluate(() => (window.sgPlayer.P.mine().events || []).length) === 0, 'системные события стёрты');
ok((await pA.locator('#bar-name').textContent()).includes('1Н51Н') && await pB.evaluate(() => window.SG.byId(window.sgPlayer.P.game.accounts, 'aA').name) === '1Н51Н', 'имя по главе — у себя и у других');
ok(await waitFor(async () => { const t = await dlgText(pA); if (t && !/ВЫБЕРИТЕ ЦВЕТ/.test(t)) await clickBtn(pA, 'ЗАКРЫТЬ|OK'); return /ВЫБЕРИТЕ ЦВЕТ\|ОСТАЛОСЬ: \d С/.test(t); }, 12000), 'A: выбор цвета с отсчётом: ' + await dlgText(pA));
await pA.screenshot({ path: `${shots}/flow-5-color.png` });
ok(await waitFor(async () => (await dlgText(pA)) === '', 8000), 'не выбрал — окно закрылось само');
ok(await waitFor(async () => /Ещё не начали главу: [^,]+ — начнут сами/.test(await flow.textContent())), 'пульт: кто ещё не начал — только C');
await pB.reload();
await pB.locator('#scr-main.on').waitFor();
await sleep(1500);
ok(await pB.evaluate(() => window.sgPlayer.P.mine().chat.length) === 0, 'B перезапущен: переписка прошлой главы не вернулась');
await closeDlg(pB);

// 4. связь: пропала — плашка; вернулась — сводка, сбои не играют
const cut = (p) => p.evaluate(() => { const N = window.SGNet; window.__net = { u: N.url, h: N.hello, f: { epoch: N.epoch, seq: N.seq } }; N.stop(); N.start('ws://127.0.0.1:9', window.__net.h, window.__net.f); });
await cut(pB);
ok(await waitFor(async () => (await line(pB)) === 'НЕТ СВЯЗИ С ЦЕНТРОМ', 8000), 'B без связи — плашка');
await pB.evaluate(() => { window.SG_LATE_MS = 1500; window.__gl = 0; const P = window.sgPlayer.P, m0 = new MutationObserver(() => { if (document.getElementById('glitch').classList.contains('on')) window.__gl++; }); m0.observe(document.getElementById('glitch'), { attributes: true }); });
await pM.evaluate(() => { const N = window.sgPlayer.net; N.msg(['all'], 'notify', { title: 'ПЕРВОЕ', text: 'один' }); N.msg(['all'], 'notify', { title: 'ВТОРОЕ', text: 'два' }); N.msg(['all'], 'glitch', { id: window.sgPlayer.P.game.glitches.find((x) => !x.state).id }); });
await sleep(2200);
await pB.evaluate(() => { const N = window.SGNet; N.stop(); N.start(window.__net.u, window.__net.h, window.__net.f); });
ok(await waitFor(async () => /ДАННЫЕ ОБНОВЛЕНЫ\|— ПЕРВОЕ: один\s*— ВТОРОЕ: два/.test(await dlgText(pB)), 8000), 'B вернулся — одна сводка пропущенного');
ok(await pB.evaluate(() => window.__gl) === 0, 'прошедший сбой не догнал');
ok(await waitFor(async () => (await line(pB)) === ''), 'связь есть — плашки нет');
await closeDlg(pA); await closeDlg(pB);

// 5. «перемотать к пределу»
ok(await waitFor(() => cbtn('Перемотать к пределу')) && await waitFor(async () => /ПЕРЕМОТАТЬ/.test(await dlgText(pM))), 'пульт: «Перемотать к пределу»');
await clickBtn(pM, '^Перемотать$');
ok(await waitFor(async () => (await cst('var:fl_half')) === 1 && (await cst('daydone:2')) === true), 'назначенное на 30-ю минуту сработало, день завершён');
ok((await cst('var:fl_pause')) !== 1, 'таймер прошлой главы не сработал и сейчас');
await pM.evaluate(() => { const N = window.sgPlayer.net; N.set('daydone:2', null); N.set('daylimit:2', null); N.set('chapter', { n: 2, at: N.now(), force: true }); });

// 6. чат с мастером вне игры
await closeDlg(pA); await closeDlg(pM);
await pA.evaluate(() => window.sgPlayer.P.extraOpen());
await pA.locator('#dlg.on.extra-win').waitFor();
await pA.evaluate(() => document.querySelector('#dlg .extra-help').click());
ok(await waitFor(async () => /^⚠ .*\|НУЖНА ПОМОЩЬ/.test(await dlgText(pM))), 'мастеру — вызов с номером и именем: ' + await dlgText(pM));
await sleep(200); await closeDlg(pA);
await clickBtn(pM, 'ОТВЕТИТЬ');
await pM.locator('#dlg.on .extra-reply').fill('иду');
await clickBtn(pM, 'ОТПРАВИТЬ');
ok(await waitFor(async () => /МАСТЕР ИГРЫ\|иду/.test(await dlgText(pA))), 'A: ответ мастера');
await closeDlg(pA);
ok(await pA.evaluate(() => { window.sgPlayer.P.settings(); const b = !!document.querySelector('#setwin [data-act=extra]'); window.sgPlayer.P.closeSettings(); return b; }), 'кнопка — в настройках');

// 7. авторежим: B без связи — пульт предлагает, потом включает сам; вернуть — с главы 3
await closeDlg(pM);
await cut(pB);
ok(await waitFor(async () => /ВКЛЮЧИТЬ АВТОРЕЖИМ\?/.test(await dlgText(pM)), 15000), 'пульт предлагает авторежим');
await clickBtn(pM, 'Нет, играет');
ok(await waitFor(async () => { const v = await cst('auto:aB'); return v && v.on && v.self; }, 25000), 'молчит дальше — включился сам');
await closeDlg(pM);
await pB.evaluate(() => { const N = window.SGNet; N.stop(); N.start(window.__net.u, window.__net.h, window.__net.f); });
ok(await waitFor(async () => pB.evaluate(() => window.sgPlayer.P.autoMe()), 8000), 'B снова на связи — в авторежиме');
await closeDlg(pB);
await pB.evaluate(() => { window.sgPlayer.P.lastSound = ''; });
await pM.evaluate(() => window.sgPlayer.net.msg(['acc:aB'], 'notify', { title: 'НЕ ДОЛЖНО', text: 'x' }));
await sleep(1200);
ok((await dlgText(pB)) === '' && !(await pB.evaluate(() => window.sgPlayer.P.lastSound)), 'авторежим: ни окна, ни звука');
await pM.evaluate(() => document.querySelector('.cday tr[data-acc=aB] td:last-child .btn').click());
ok(await waitFor(async () => /ВЕРНУТЬ ИГРОКА\?/.test(await dlgText(pM))), 'пульт: вернуть игрока');
await clickBtn(pM, '^С главы 3$');
ok(await waitFor(async () => ((await cst('auto:aB')) || {}).back === 3), 'вернётся с главы 3');
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 3, at: window.sgPlayer.net.now(), force: true }));
ok(await waitFor(async () => (await cst('auto:aB')) === false), 'глава 3 — авторежим снят');
ok(await waitFor(async () => pA.evaluate(() => { const l = document.getElementById('chscr'); return l.classList.contains('on') && getComputedStyle(l).backgroundColor === 'rgb(179, 18, 29)' && getComputedStyle(l).color === 'rgb(0, 0, 0)'; })), 'A: красный экран главы 3');
await sleep(5500);
ok(!/ВЫБЕРИТЕ ЦВЕТ/.test(await dlgText(pA)), 'цвет главы один — выбора нет');

// 7б. В4: телефон сломался — персонаж входит на другом и продолжает с того же места; то, что открыли, пока телефона не было, — тоже
const own = await pB.evaluate(() => {
  const P = window.sgPlayer.P, m = P.mine(), b = P.game.blocks.filter((x) => m.unlocked.indexOf(x.id) < 0).slice(0, 2).map((x) => x.id);
  m.unlocked.push(b[0]); m.apps.push('kp'); m.notes.unshift({ id: 'nk', at: 1, text: 'своя заметка' }); m.storyRead[b[0]] = 5; P.save();
  return { b, sent: P.keepSend(), again: P.keepSend() };
});
ok(own.sent && !own.again, 'копия данных — на центр, без изменений второй раз не шлётся');
await sleep(300); await pB.context().close(); await sleep(400);
await pM.evaluate((b) => { window.sgPlayer.net.msg(['acc:aB'], 'open', { blocks: [b] }); window.sgPlayer.net.msg(['all'], 'notify', { title: 'ВСЕМ' }); }, own.b[1]);
const pC = await phone('B2');
await enter(pC, NET); await sleep(500); await pC.evaluate(() => { const l = document.querySelectorAll('#dlg.on .dlg-btns .btn'); if (l.length) l[l.length - 1].click(); });
await enter(pC, game.accounts.find((a) => a.id === 'aB').login);
ok(await waitFor(() => pC.evaluate((b) => { const m = window.sgPlayer.P.mine(); return b.every((x) => m.unlocked.indexOf(x) >= 0); }, own.b)), 'другой телефон: открытое раньше и открытое без него — на месте');
ok(await pC.evaluate((b) => { const m = window.sgPlayer.P.mine(); return m.apps.indexOf('kp') >= 0 && m.notes.some((n) => n.text === 'своя заметка') && m.storyRead[b] === 5 && window.sgPlayer.P.state.chapter === 3; }, own.b[0]), 'приборы, заметки, «Прочтено», глава — тоже');
await pC.evaluate((b) => { const m = window.sgPlayer.P.mine(); m.unlocked = [b]; m.notes.unshift({ id: 'n2', at: 2, text: 'новая' }); window.sgPlayer.P.save(); }, own.b[1]); await sleep(400);
await pC.reload(); await pC.waitForFunction(() => window.SGNet && window.SGNet.up); await sleep(500);
const mC = await pC.evaluate(() => { const m = window.sgPlayer.P.mine(); return { u: m.unlocked, n: m.notes.map((x) => x.text) }; });
ok(mC.u.indexOf(own.b[1]) >= 0 && mC.u.indexOf(own.b[0]) < 0 && mC.n.indexOf('новая') >= 0, 'свои данные телефона копия не затирает ' + JSON.stringify(mC));

// 8. на модели: умолчания, «Проверка», прибор до главы, старый пакет
const D = await pM.evaluate(() => {
  const SG = window.SG, G = SG.normalize({ accounts: [{ id: 'a', name: 'А', names: { 3: 'А3' } }], chapters: [{ limit: 10, inter: { on: true } }, {}, {}, {}], apps: [{ id: 'p', who: [], start: true, chapter: 1, till: 2 }],
    tasks: [{ id: 't', title: 't', who: ['a'], open: 'manual', openMin: 20 }] });
  const nm = (n) => { SG.applyNames(G, n); return G.accounts[0].name; };
  return { p: G.chapters.map((c) => +c.pause).join(''), w: G.chapters.map((c) => +c.wipe).join(''), raw: SG.chapterFlow({ chapters: [{}, {}] }, 1).pause, names: [1, 2, 3, 4, 1].map(nm).join(),
    app: [1, 2, 3].map((n) => SG.appsFor(G, 'a', n, ['p']).length).join(''), away: JSON.stringify(SG.awayCfg({})), pr: SG.problems(G, {}).map((x) => x.text).filter((t) => /предела главы|нет ни одной темы/.test(t)).length,
    r: SG.centerRules(G).filter((x) => /^(chl-|pause)/.test(x.id)).map((x) => x.id).join() };
});
ok(D.p === '1110' && D.w === '0111' && D.raw === true, 'умолчания: пауза — у всех, кроме последней; стирание — кроме первой: ' + D.p + ' ' + D.w);
ok(D.names === 'А,А,А3,А3,А', 'имена по главам: ' + D.names);
ok(D.app === '110' && D.away === '{"ask":15,"self":20}' && D.pr === 2 && D.r === 'chl-1,pause', 'прибор до главы 2, авторежим 15 / 20, «Проверка», правила центра: ' + [D.app, D.away, D.pr, D.r].join(' '));

ok(errors.length === 0, 'без ошибок страниц' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
web.kill();
center.kill();
console.log(`\nИТОГ: ${passed} прошло, ${failed} упало`);
process.exit(failed ? 1 : 0);
