// СИГНАЛЫ — П32, блок К2: сюжетные файлы — настоящий центр (Java) + «телефоны» в Chromium.
// Запись того же текста, точка «новое», «Прочтено» под таймером (идёт только в открытом тексте), переменные storyOpened / storyRead,
// П33: тишина ≤ quietMin и не при заблокированном экране (06, 592), квадратные видео (593), запись — в таймер «Прочтено» (631),
// действия после «Прочтено», вспышка и каталог видео, файл «М», тишина при первом чтении (уведомление ждёт, зависимость молчит),
// реклама и строка скрыты, напоминания 1 и 2, подпапка «Документы/Досье».
// П34 (06, 644–646): readDelay по умолчанию 15 с, повтор окна каждые remindEvery мин (одно на все непрочитанные, голос — один раз;
// открыто другое окно — ждёт), записи голосового — по очереди (одна очередь на телефон) и случайно, «М» без поля mOf — обычный файл.
// П35 (Т50-2 в, Т50-3 в, Т50-5 б): свой текст повторного окна (пусто — текст первого), кнопка окна-напоминания — к списку
// непрочитанных («Данные»: только непрочитанные сюжетные файлы, «‹» — обычный список), записи голоса — свои у главы (порядок — свой
// или игры), очередь одна; «Проверка» и «неиспользуемые файлы» — записи глав.
// П38 (Т51-5, Т49-6 б): у главы нет своих записей — второе напоминание без голоса (общие записи игры не играют; «Проверка» о них
// только предупреждает); свои звуки событий «remind» (окно-напоминание; второе с голосом — без звука события) и «read» («Прочтено»).
// node tests/story-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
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
// П37 (К3): нижнее меню — 5 вкладок, прежние вкладки — разделы: перейти = вкладка меню, потом раздел (если полоса разделов видна);
// «раздел доступен» — кнопка раздела без hidden (видна она только на своей вкладке)
const goTab = async (p, t) => {
  // П39 (Т56-6 б): ПЕРЕХВАТ и ВЗЛОМ — кнопкой из настроек, временной вкладкой (P.openProg — то же, что кнопка)
  if (await p.evaluate((t) => (window.SG.MENU_PROGS || []).includes(t), t)) { await p.evaluate((t) => window.sgPlayer.P.openProg(t), t); return; }
  const g = await p.evaluate((t) => (window.sgPlayer.P.groupOf || window.SG.menuGroupOf)(t), t);
  await p.locator('#menu button[data-top=' + g + ']').click();
  const b = p.locator('#tab-menu.on .sec[data-sec=' + t + ']');   // П39: у вкладки с несколькими разделами — экран-меню
  if (await b.count()) await b.click();
};
const hasTab = (p, t) => p.evaluate((t) => { const b = document.querySelector('#tabs button[data-tab=' + t + ']'); return !!b && !b.hidden; }, t);

const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-story';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// короткие для проверки: «Прочтено» — через 3 с чтения, действия — через 1 с; напоминания выключены (включаются в конце);
// реклама — каждые 3 с; два уведомления от другого телефона: обычное и «зависимость»
const game = JSON.parse(JSON.stringify(g));
for (const b of game.blocks) if (b.story) { b.readSec = 3; if (b.readDelay) b.readDelay = 1; }
game.blocks.find((b) => b.id === 'bdos').audio = 'ev.mp3';   // П33 (06, 631): запись у непрочитанного файла
game.blocks.find((b) => b.id === 'bst2').audio = 'ev.mp3';   // П40 (Т47-36): запись и видео — справа ▶ повтора видео
game.story = Object.assign({}, g.story, { remind1: 0, remind2: 0 });   // П34: повтор — из тестового пакета; общие записи (ev.mp3, win.mp3) — П38: не играют
// П38 (Т51-5): записи голосового — у главы 1 (те же ev.mp3, win.mp3; порядок — как у игры); свои звуки «напоминание» и «Прочтено»
game.chapters[0] = Object.assign({}, g.chapters[0], { remind2Mp3: 'ev.mp3', remind2More: ['win.mp3'], remind2Pick: '' });
game.soundSet = g.soundSet.concat([{ ev: 'remind', file: 'radio.mp3', chapter: 1, who: [] }, { ev: 'read', file: 'win.mp3', chapter: 1, who: [] }]);
game.ticker.adsEvery = 0.05;
game.codes.push({ id: 'kPing', code: 'PING', actions: [{ type: 'notify', title: 'ПРОВЕРКА ТИШИНЫ', text: 'Пришло во время чтения.', to: ['aT'] }] },
  { id: 'kDep', code: 'PINGDEP', actions: [{ type: 'notify', title: 'ЗАВИСИМОСТЬ', text: 'Это молчит при первом чтении.', to: ['aT'], dep: true }] });
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18806;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8768', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8768/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const title = (p) => p.locator('#dlg.on .dlg-title').textContent({ timeout: 4000 }).catch(() => '');
const text = (p) => p.locator('#dlg.on .dlg-text').textContent({ timeout: 1000 }).catch(() => '');
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); }); await sleep(110); } };
const closeOne = (p) => p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); });
const waitFor = async (fn, ms = 6000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
const stat = (p) => p.evaluate(() => window.sgPlayer.P.storyStat());
const vars = (p) => p.evaluate(() => window.sgPlayer.state().vars || {});
const back = (p) => p.evaluate(() => document.getElementById('view-back').click());
const openItem = (p, t) => p.evaluate((t) => [...document.querySelectorAll('#tab-data .item')].find((e) => e.textContent.includes(t)).click(), t);

console.log('Сюжетные файлы (П32, К2: 06 — 171, 172, 178, 185, 198, 364, 534, 552)');
const pT = await phone('T'), pB = await phone('B');
for (const [p, login] of [[pT, '555555'], [pB, '222222']]) {
  await enter(p, NET);
  await closeDlg(p);
  await enter(p, login);
  await p.locator('#scr-main.on').waitFor();
  await closeDlg(p);
}
ok(await waitFor(async () => (await pT.locator('#bar-net.up').count()) && (await pB.locator('#bar-net.up').count())), 'телефоны на связи');
{
  const sh = await pT.evaluate(() => window.sgPlayer.game().shared.filter((v) => /^story/.test(v.name)).map((v) => v.name + (v.personal ? '@' : '')).join(','));
  ok(sh === 'storyOpened@,storyRead@', 'пакет с сюжетным файлом — личные переменные «открыто» и «прочтено» добавлены сами: ' + sh);
}

// файлы пришли кодом
await enter(pT, 'FILES');
ok(await waitFor(async () => (await pT.locator('#dlg.on #dlg-list .item').count()) === 2), 'код FILES — окно с двумя файлами');
await closeDlg(pT);
ok(await pT.locator('#tab-data .item.folder', { hasText: 'Документы' }).locator('.new').count() === 1, 'папка «Документы» — «НОВОЕ»');
await openItem(pT, 'Документы');
ok(await waitFor(async () => (await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count()) === 1), 'у непрочитанного сюжетного файла — точка «новое»');
ok(await pT.locator('#tab-data .item.folder', { hasText: 'Досье' }).count() === 1, 'подпапка «Досье» внутри «Документов» (06, 544)');
await pT.screenshot({ path: `${shots}/story-1-list.png` });
ok(await waitFor(async () => (await pT.locator('#ticker:not([hidden])').count()) === 1, 8000), 'реклама в бегущей строке (до файла)');

// первое открытие: запись, кнопка закрыта таймером, «открыто» +1
await openItem(pT, 'Журнал смены 1');
await pT.locator('#view.on').waitFor();
ok(await pT.locator('#view-body .story-audio .srec-btn').textContent() === '▶ ПРОСЛУШАТЬ ЗАПИСЬ', 'в файле — кнопка записи того же текста (на всю ширину, Т47-36)');
ok(await pT.locator('#view-body .story-read-btn:disabled').count() === 1 && /ПРОЧТЕНО · 0:0\d/.test(await pT.locator('#view-body .story-read-btn').textContent()), '«Прочтено» закрыта таймером');
ok(await waitFor(async () => (await vars(pT))['storyOpened@aT'] === 1), 'первое открытие — storyOpened у персонажа 1 (центр)');
ok((await stat(pT)).quiet, 'первое чтение — тихий режим');
// реклама и строка скрыты
ok(await waitFor(async () => (await pT.locator('#ticker[hidden]').count()) === 1), 'пока открыт файл, строка скрыта');
// уведомления: обычное ждёт, зависимость молчит
await enter(pB, 'PING');
await enter(pB, 'PINGDEP');
ok(await waitFor(async () => { const s = await stat(pT); return s.held === 1 && s.dropped === 1; }), 'уведомление отложено до конца чтения, «зависимость» промолчала');
ok(await pT.locator('#dlg.on').count() === 0 && await pT.evaluate(() => window.sgPlayer.P.storyHeld()) === 1 && (await pT.locator('#view-held').count()) === 0,
  'окна поверх файла нет; отложено 1, значка «✉ N» в шапке файла нет (Т47-21, П37)');
await pT.screenshot({ path: `${shots}/story-2-reading.png` });
// таймер не идёт, пока файл закрыт
await back(pT);
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ'), 'файл закрыт — отложенное уведомление показано');
await closeDlg(pT);
await sleep(600);
ok(!(await pT.locator('#dlg.on').count()), 'уведомление «зависимости» не пришло');
ok(await waitFor(async () => (await pT.locator('#ticker:not([hidden])').count()) === 1), 'файл закрыт — строка снова видна');
const t1 = (await stat(pT)).t.bst1 || 0;
await sleep(1500);
ok(((await stat(pT)).t.bst1 || 0) === t1, 'файл закрыт — таймер стоит (' + t1.toFixed(1) + ' с)');
ok(await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count() === 1, 'открыт, но не прочитан — точка остаётся');
await openItem(pT, 'Журнал смены 1');
await pT.locator('#view.on').waitFor();
ok(await waitFor(async () => (await pT.locator('#view-body .story-read-btn:not(:disabled)').count()) === 1, 6000), 'время дочитано — «Прочтено» открыта');
ok((await vars(pT))['storyOpened@aT'] === 1, 'второе открытие «открыто» не прибавляет');
// П38 (Т49-6 б): звуки — запись «событие:что прозвучало» (P.lastSound: свой файл или событие встроенного звука)
await pT.evaluate(() => { const P = window.sgPlayer.P, s0 = P.sound; window.__snd = []; P.sound = function (k) { const r = s0.apply(this, arguments); window.__snd.push(k + ':' + P.lastSound); return r; }; });
await pT.evaluate(() => document.querySelector('#view-body .story-read-btn').click());
ok(await waitFor(async () => (await vars(pT))['storyRead@aT'] === 1), '«Прочтено» — storyRead у персонажа 1 (центр)');
{ const sn = await pT.evaluate(() => window.__snd.slice()); ok(sn[0] === 'read:win.mp3', 'П38 (Т49-6 б): «Прочтено» — свой звук события «Прочтено» (win.mp3): ' + sn.join(', ')); }
ok(await pT.locator('#view-body .story-done').count() === 1 && !(await stat(pT)).quiet, 'кнопка сменилась на «✓ ПРОЧТЕНО», тишина снята');
// через 1 с — действия после «Прочтено»: следующий файл (и его «М») и уведомление
ok(await waitFor(async () => (await pT.locator('#dlg.on #dlg-list .item').count()) === 2), 'после «Прочтено» — следующий файл вместе с файлом «М»');
const got = await pT.evaluate(() => [...document.querySelectorAll('#dlg.on #dlg-list .item .t')].map((e) => e.textContent).join('|'));
ok(got === 'Журнал смены 2|Журнал смены 2М', 'в окне: ' + got);
await closeOne(pT);   // за ним в очереди — уведомление: закрывать по одному
ok(await waitFor(async () => (await title(pT)) === 'НОВОЕ ЗАДАНИЕ'), 'и уведомление «новое задание»');
await closeDlg(pT);
await back(pT);
ok(await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count() === 0, 'прочитан — точки нет');

// вспышка
// П43 (Т63-5 б): звук видео — на ползунке «Текст» (на время проверки «Текст» = 9 из 12, 0,35; потом — как было)
const volWas = await pT.evaluate(() => { const m = window.sgPlayer.P.mine(); const w = { vols: m.vols ? Object.assign({}, m.vols) : null, vol: m.vol, ear: m.ear };
  m.ear = 'b'; window.sgPlayer.P.volSet('t', 9); return w; });
await openItem(pT, 'Журнал смены 2');
await pT.locator('#view.on').waitFor();
const fv = await pT.evaluate(() => { const v = document.querySelector('#view-body .story-flash video'); return v ? v.volume : -1; });
ok(fv === 0.35, 'П43 (Т63-5 б): звук вспышки — громкость ползунка «Текст» (0,35): ' + fv);
await pT.evaluate((w) => { const m = window.sgPlayer.P.mine(); if (w.vols) m.vols = w.vols; else delete m.vols; m.vol = w.vol; if (w.ear) m.ear = w.ear; else delete m.ear; }, volWas);
ok((await stat(pT)).flash && await pT.locator('#view-body .story-flash video').count() === 1 && await pT.locator('#view-body .story-main[hidden]').count() === 1 &&
  await pT.locator('#view-body .story-flash-go:not([hidden])').count() === 0, 'первое открытие — сначала видео, текст скрыт, пропустить нельзя');
await pT.screenshot({ path: `${shots}/story-3-flash.png` });
const tf = (await stat(pT)).t.bst2 || 0;
// видео кончилось (или не играет в этом Chromium — тогда кнопка «К ТЕКСТУ»)
ok(await waitFor(async () => !(await stat(pT)).flash || (await pT.locator('#view-body .story-flash-go:not([hidden])').count()) === 1, 8000), 'видео кончилось или есть «К ТЕКСТУ»');
const viaBtn = (await stat(pT)).flash;
if (viaBtn) await pT.evaluate(() => document.querySelector('#view-body .story-flash-go').click());
ok(await waitFor(async () => !(await stat(pT)).flash) && await pT.locator('#view-body .story-main:not([hidden])').count() === 1, 'после видео — текст' + (viaBtn ? ' (по кнопке)' : ''));
ok(tf === 0, 'пока идёт видео, таймер чтения стоит');
ok(await pT.locator('#view-body .story-flash').count() === 0, 'видео убрано');
await back(pT);
await openItem(pT, 'Журнал смены 2');
await pT.locator('#view.on').waitFor();
ok(!(await stat(pT)).flash && await pT.locator('#view-body .story-flash').count() === 0, 'второе открытие — без видео');
// П40 (Т47-36): у файла с видео — справа маленькая ▶: повтор видео, запись на паузе
ok(await pT.locator('#view-body .srec .srec-vid:not([hidden])').count() === 1, 'Т47-36: у записи файла с видео — ▶ видео справа');
const rv = await pT.evaluate(async () => { const w = document.querySelector('#view-body .story-audio'); w.audio.loop = true; w.querySelector('.srec-btn').click();
  for (let i = 0; i < 40 && w.audio.paused; i++) await new Promise((r) => setTimeout(r, 100));
  const was = !w.audio.paused; const bar = w.querySelector('.srec-bar'), r = bar.getBoundingClientRect(), x = r.left + r.width / 2;
  bar.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, bubbles: true })); bar.dispatchEvent(new PointerEvent('pointerup', { clientX: x, bubbles: true }));
  const tap = w.audio.paused && !w.querySelector('.srec-btn').hidden;
  w.querySelector('.srec-btn').click(); for (let i = 0; i < 40 && w.audio.paused; i++) await new Promise((r2) => setTimeout(r2, 100));
  w.querySelector('.srec-vid').click();
  return { was, tap, paused: w.audio.paused, video: !!document.querySelector('#view-body .srec-video'), btn: !w.querySelector('.srec-btn').hidden }; });
ok(rv.was && rv.tap && rv.paused && rv.video && rv.btn, 'Т47-36: нажатие на шкалу — пауза; ▶ видео — видео над текстом, запись на паузе, кнопка записи — прежний вид: ' + JSON.stringify(rv));
await back(pT);
await pT.evaluate(() => window.sgPlayer.folderUp());
ok(!(await pT.locator('#tab-data .item.folder', { hasText: 'Видео' }).count()), 'П44 (К3-г (4)): папки «Видео» в ФАЙЛАХ нет — свой раздел ДОК');
ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.docSecStat().video.shown))), 'П44: раздел ДОК «ВИДЕО» появился');
await pT.evaluate(() => window.sgPlayer.P.setTab('video'));
ok(await waitFor(async () => (await pT.locator('#tab-video .item', { hasText: 'Журнал смены 2' }).count()) === 1) &&
  await pT.locator('#tab-video .item', { hasText: 'Журнал смены 2' }).locator('.new').count() === 0, 'в каталоге видео (раздел ВИДЕО) — без «НОВОЕ» (уже просмотрен)');
await pT.evaluate(() => window.sgPlayer.P.setTab('data'));

// файл «М»: другим не попадает, передать нельзя
{
  const r = await pB.evaluate(() => {
    const G = window.sgPlayer.game(), SG = window.SG;
    const m = SG.byId(G.blocks, 'bst2m'), p = SG.byId(G.blocks, 'bst2');
    return { pair: SG.mPair(G, m) && SG.mPair(G, m).id, other: SG.visibleBlocks(G, { account: 'aB', chapter: 1, unlocked: ['bst2', 'bst2m'], received: ['bst2m'] }).some((b) => b.id === 'bst2m'),
      share: SG.canShare(G, Object.assign({}, p, { share: true })) || SG.canShare(G, Object.assign({}, m, { share: true })),
      gift: SG.resolveCode(G, { account: 'aB', chapter: 1, unlocked: [] }, 'SGB:bst2m').kind };
  });
  ok(r.pair === 'bst2', 'пара «М» — по полю mOf');
  ok(!r.other, 'другому персонажу «М» не виден, даже если открыт или передан');
  ok(!r.share && r.gift === 'wrong', 'сюжетный файл и «М» по QR не передаются');
}
ok(await pB.locator('#tab-data .item', { hasText: 'Журнал смены' }).count() === 0, 'у Медика сюжетных файлов тестировщика нет');
// П34 (06, 646; Т49-10 а): без поля mOf «…М» — обычный файл, по названию пара не угадывается
{
  const r = await pB.evaluate(() => {
    const G = JSON.parse(JSON.stringify(window.sgPlayer.game())), SG = window.SG, m = SG.byId(G.blocks, 'bst2m');
    m.mOf = '';
    return { pair: SG.mPair(G, m), seen: SG.visibleBlocks(G, { account: 'aB', chapter: 1, unlocked: ['bst2m'] }).some((b) => b.id === 'bst2m'),
      alone: SG.visibleBlocks(G, { account: 'aT', chapter: 1, unlocked: ['bst2m'] }).some((b) => b.id === 'bst2m') };
  });
  ok(r.pair === null && r.seen && r.alone, '«М» без поля «пара» — обычный файл: пары нет, открывается сам и виден по правам');
}

// напоминания: «Памятка» не открыта
await pT.evaluate(() => { window.__snd = []; const P = window.sgPlayer.P, n0 = P.notice; window.__nt = []; P.notice = function (t, x) { window.__nt.push([Date.now() % 100000, x]); return n0.apply(this, arguments); }; });
await pT.evaluate(() => { const P = window.sgPlayer.P, m = P.mine(); P.game.story.remind1 = 0.05; P.game.story.remind2 = 0.1; Object.keys(m.storyAt).forEach((k) => { if (m.seen.indexOf(k) < 0) { m.storyAt[k] = Date.now(); delete m.storyRem[k]; } });
  // П33: и файлы, которым время прихода ещё не записано (иначе их напоминания — на 1 с позже, отдельным окном: под нагрузкой проверка ловила его как «повтор»)
  window.SG.visibleBlocks(P.game, P.flatState()).forEach((b) => { if (b.story && m.seen.indexOf(b.id) < 0) { m.storyAt[b.id] = Date.now(); delete m.storyRem[b.id]; } }); });
ok(await waitFor(async () => (await title(pT)) === 'НАПОМИНАНИЕ' && /непрочитанный файл/.test(await text(pT)), 8000), 'не открыт N мин — «У вас непрочитанный файл»');
ok((await pT.evaluate(() => window.__snd)).includes('remind:radio.mp3'), 'П38 (Т49-6 б): окно-напоминание — свой звук события «напоминание» (radio.mp3)');
await closeDlg(pT);
await pT.evaluate(() => { window.__snd = []; });
ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.lastRemind)) === 2 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000), 'дольше — второе (голосовое) напоминание');
{ const sn = await pT.evaluate(() => window.__snd.slice()); ok(!sn.some((x) => /^remind:/.test(x)), 'П38: второе — с голосом, звука события «напоминание» нет (голос и есть звук): ' + (sn.join(', ') || 'тихо')); }
await closeDlg(pT);
await sleep(1500);
{ const on = await pT.locator('#dlg.on').count(); ok(!on, 'напоминания не повторяются' + (on ? ' — окно «' + (await title(pT)) + '»: ' + (await text(pT)) + ' ' + JSON.stringify((await stat(pT)).rem) + ' ' + JSON.stringify(await pT.evaluate(() => window.__nt)) : '')); }
await pT.screenshot({ path: `${shots}/story-4-remind.png` });

// П34 (06, 645; Т49-8 а, Т49-9 а): окно повторяется, пока файл не открыт, — одно на все; голос — один раз; записи по очереди и случайно
console.log('П34: повтор окна-напоминания и записи голосового (06, 645)');
await closeDlg(pT);
{
  const s0 = await stat(pT), late = Object.keys(s0.rem).filter((k) => s0.rem[k] === 2).length;
  ok(s0.voices === 1 && s0.voiceLast === 'ev.mp3' && s0.voiceN === 1, 'второе напоминание — первая запись (remind2Mp3), голос один раз на ' + late + ' файла: ' + s0.voices + ', ' + s0.voiceLast);
  await pT.evaluate(() => { window.__nt = []; window.sgPlayer.P.game.story.remindEvery = 0.05; });   // 3 с вместо 15 мин
  ok(await waitFor(async () => (await stat(pT)).remN >= 1 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000) &&
    await pT.evaluate(() => window.sgPlayer.P.lastRemind) === 3, 'после второго — окно снова (в проверке 3 с вместо 15 мин)');
  await sleep(5000);   // дольше remindEvery (3 с) с запасом 2 с
  ok((await stat(pT)).remN === 1 && await pT.locator('#dlg.on').count() === 1, 'окно не закрыто — повтор ждёт, в очередь не копится');
  await closeDlg(pT);
  ok(await waitFor(async () => (await stat(pT)).remN >= 2 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000), 'и ещё раз, пока файл не открыт');
  await closeDlg(pT);
  const nt = await pT.evaluate(() => window.__nt.length), s1 = await stat(pT);
  ok(late >= 2 && nt === s1.remN, 'одно окно на все непрочитанные (' + late + ' файла: окон ' + nt + ', повторов ' + s1.remN + ')');
  ok(s1.voices === 1, 'при повторах голоса нет');
  await pT.evaluate(() => { window.sgPlayer.P.game.story.remindEvery = 0; });
  const n0 = (await stat(pT)).remN; await sleep(4000);
  ok((await stat(pT)).remN === n0 && !(await pT.locator('#dlg.on').count()), 'remindEvery 0 — повторов нет');
  // записи: одна очередь на телефон — следующий файл продолжает очередь, а не начинает с первой
  const again2 = (ids) => pT.evaluate((ids) => { const P = window.sgPlayer.P, m = P.mine();
    ids.forEach((k) => { delete m.storyRem[k]; m.storyAt[k] = Date.now() - P.game.story.remind2 * 60000 - 1000; }); }, ids);
  const voiceAfter = async (ids) => { const v = (await stat(pT)).voices; await again2(ids);
    const done = await waitFor(async () => (await stat(pT)).voices === v + 1 && (await title(pT)) === 'НАПОМИНАНИЕ', 6000); await closeDlg(pT);
    return done ? (await stat(pT)).voiceLast : '(нет голоса)'; };
  const q = [await voiceAfter(['bdos']), await voiceAfter(['bst2m']), await voiceAfter(['bdos', 'bst2m'])];
  ok(q.join(',') === 'win.mp3,ev.mp3,win.mp3' && (await stat(pT)).voices === 4, 'по очереди, одна очередь на телефон (два файла сразу — один голос): ' + q.join(', '));
  // П38 (Т51-5): записи — у главы 1, порядок главы '' — как у игры
  await pT.evaluate(() => { const P = window.sgPlayer.P; P.game.story.remind2Pick = 'random'; P.game.chapters[0].remind2More = ['win.mp3', 'radio.mp3']; });
  const r = [], vn = (await stat(pT)).voiceN;
  for (let i = 0; i < 5; i++) r.push(await voiceAfter(['bdos']));
  ok(r.every((f) => ['ev.mp3', 'win.mp3', 'radio.mp3'].includes(f)) && r.every((f, i) => !i || f !== r[i - 1]) && (await stat(pT)).voiceN === vn,
    'случайно — из всех записей, не та же два раза подряд, очередь не двигается: ' + r.join(', '));

  // П35 (Т50-2 в): у повтора свой текст; пусто — текст первого напоминания
  console.log('П35: текст повтора, кнопка к непрочитанным, записи голоса у главы (Т50-2, Т50-3, Т50-5)');
  await pT.evaluate(() => { const P = window.sgPlayer.P; P.game.story.remind2Pick = 'seq'; P.game.chapters[0].remind2More = ['win.mp3']; });
  const repeatText = async () => { const n = (await stat(pT)).remN; await pT.evaluate(() => { window.sgPlayer.P.game.story.remindEvery = 0.05; });
    const got = await waitFor(async () => (await stat(pT)).remN > n && (await title(pT)) === 'НАПОМИНАНИЕ', 8000);
    await pT.evaluate(() => { window.sgPlayer.P.game.story.remindEvery = 0; });
    return got ? await text(pT) : '(нет окна)'; };
  const t1 = await repeatText();
  ok(/Файл всё ещё ждёт/.test(t1), 'Т50-2: повтор — своим текстом (remindEveryText): ' + t1);
  // Т50-3: кнопка в окне — к списку непрочитанных; последняя — закрыть
  const btns = await pT.evaluate(() => [...document.querySelectorAll('#dlg .dlg-btns .btn')].map((b) => b.textContent));
  ok(btns.length === 2 && btns[0] === 'К НЕПРОЧИТАННЫМ' && btns[1] === 'ЗАКРЫТЬ', 'Т50-3: в окне-напоминании — «К НЕПРОЧИТАННЫМ» и «ЗАКРЫТЬ»: ' + btns.join(' · '));
  await pT.evaluate(() => { const b = document.querySelector('#tabs button[data-tab=code]'); if (b && !b.hidden) b.click(); });   // окно поверх другой вкладки — кнопка всё равно ведёт к списку
  await pT.evaluate(() => document.querySelector('#dlg .dlg-btns .btn').click());
  ok(await waitFor(async () => !(await pT.locator('#dlg.on').count()) && (await pT.locator('#tab-tasks.on').count()) === 1 && await pT.evaluate(() => window.sgPlayer.P.unreadOn())),
    'Т50-3 (П37: Т47-10 б): кнопка закрыла окно и открыла ЗДН — «Новые файлы»');
  ok(await pT.locator('#menu button[data-top=zdn].on').count() === 1, 'П37: в нижнем меню горит ЗДН');
  const listNew = () => pT.evaluate(() => { const P = window.sgPlayer.P;
    const want = window.SG.visibleBlocks(P.game, P.flatState()).filter((b) => b.story && !b.hidden && P.storyIsNew(b)).map((b) => b.title).sort();
    const got = [...document.querySelectorAll('#tab-tasks .item')].map((e) => e.querySelector('.t').textContent).sort();
    return { want, got, path: (document.querySelector('#tab-tasks .crumbs .path') || {}).textContent || '', folders: document.querySelectorAll('#tab-tasks .item.folder').length,
      dots: document.querySelectorAll('#tab-tasks .item.story .dot').length }; });
  {
    const r = await listNew();
    ok(r.want.length >= 2 && r.got.join('|') === r.want.join('|') && r.folders === 0 && r.dots === r.got.length && r.path === 'НОВЫЕ ФАЙЛЫ',
      'Т50-3: в «Новых файлах» — только непрочитанные сюжетные файлы, без папок, с точкой «новое»: ' + r.got.join(', '));
  }
  await pT.screenshot({ path: `${shots}/story-6-unread.png` });
  await pT.evaluate(() => document.querySelector('#tab-tasks .crumbs .up').click());
  ok(await waitFor(async () => !(await pT.evaluate(() => window.sgPlayer.P.unreadOn())) && (await pT.locator('#tab-tasks .zdn-top .zdn-new').count()) === 1),
    'Т50-3: «‹» — к началу ЗДН («Новые файлы», «Выполненное», задания)');
  {
    // П37 (Т51-2 б, Т54-21 а): треугольник «!» — красный, мигает, пока есть непрочитанные сюжетные; нажатие — «Новые файлы»
    const n = await pT.evaluate(() => document.querySelector('#tab-tasks .zdn-new .n').textContent);
    const tri = await pT.evaluate(() => { const e = document.getElementById('bar-alert'); return { hid: e.hidden, k: e.dataset.kind, an: getComputedStyle(e).animationName }; });
    ok(+n >= 2 && !tri.hid && tri.k === 'red' && tri.an === 'tri-blink', 'П37: «Новые файлы» ' + n + '; треугольник «!» красный, мигает: ' + JSON.stringify(tri));
    ok(await pT.locator('#tab-tasks .zdn-done .n').textContent() === '0' && /НЕВЫПОЛНЕННЫХ ЗАДАНИЙ НЕТ/.test(await pT.locator('#tab-tasks').textContent()),
      'П37: «Выполненное» — 0, заданий нет (К6)');
    await goTab(pT, 'data');
    await pT.locator('#bar-alert').click();
    ok(await waitFor(async () => (await pT.locator('#tab-tasks.on').count()) === 1 && await pT.evaluate(() => window.sgPlayer.P.unreadOn())), 'П37: нажатие на красный «!» — «Новые файлы»');
    await goTab(pT, 'data');
    ok(await waitFor(async () => !(await pT.evaluate(() => window.sgPlayer.P.unreadOn()))), 'П37: ушёл с ЗДН — список «Новые файлы» снят');
  }
  await pT.evaluate(() => { window.sgPlayer.P.game.story.remindEveryText = '  '; });
  const t2 = await repeatText();
  ok(/У вас непрочитанный файл/.test(t2), 'Т50-2: поле пустое — повтор текстом первого напоминания: ' + t2);
  await closeDlg(pT);
  // Т50-5 б: записи у главы — свои (по очереди дальше той же очереди), порядок главы; П38 (Т51-5): нет своих — без голоса
  const ch = await pT.evaluate(() => window.sgPlayer.state().chapter || 1);
  await pT.evaluate((ch) => { const c = window.sgPlayer.P.game.chapters[ch - 1]; c.remind2Mp3 = 'radio.mp3'; c.remind2More = ['ev.mp3']; c.remind2Pick = ''; }, ch);
  const vn1 = (await stat(pT)).voiceN, own = ['radio.mp3', 'ev.mp3'];
  const c1 = [await voiceAfter(['bdos']), await voiceAfter(['bdos'])];
  ok(c1.join(',') === [own[vn1 % 2], own[(vn1 + 1) % 2]].join(',') && (await stat(pT)).voiceN === vn1 + 2,
    'Т50-5: у главы свои записи — по очереди, очередь та же (с ' + vn1 + '): ' + c1.join(', '));
  await pT.evaluate((ch) => { window.sgPlayer.P.game.chapters[ch - 1].remind2Pick = 'random'; }, ch);
  const c2 = [await voiceAfter(['bdos']), await voiceAfter(['bdos']), await voiceAfter(['bdos'])];
  ok(c2.every((f) => own.includes(f)) && c2.every((f, i) => !i || f !== c2[i - 1]) && (await stat(pT)).voiceN === vn1 + 2,
    'Т50-5: порядок главы «случайно» (у игры — по очереди): ' + c2.join(', '));
  await pT.evaluate((ch) => { const c = window.sgPlayer.P.game.chapters[ch - 1]; c.remind2Mp3 = ''; c.remind2More = []; c.remind2Pick = ''; }, ch);
  {
    // П38 (Т51-5): общие записи игры есть (ev.mp3, win.mp3), своих у главы нет — второе напоминание без голоса, со звуком события
    const s0 = await stat(pT), gv = await pT.evaluate(() => window.SG.storyVoices(window.sgPlayer.P.game.story).length);
    await pT.evaluate(() => { window.__snd = []; });
    await again2(['bdos']);
    const win = await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.lastRemind)) === 2 && (await title(pT)) === 'НАПОМИНАНИЕ', 6000);
    const s1 = await stat(pT), sn = await pT.evaluate(() => window.__snd.slice());
    ok(gv === 2 && win && s1.voices === s0.voices && s1.voiceN === s0.voiceN && s1.voiceLast === s0.voiceLast,
      'Т51-5: своих у главы нет — второе напоминание без голоса (общих записей игры ' + gv + ' — не играют), очередь стоит');
    ok(sn.includes('remind:radio.mp3'), 'П38 (Т49-6 б): второе без голоса — звук события «напоминание»: ' + sn.join(', '));
    await closeDlg(pT);
    // встроенные звуки новых событий, если своих нет: «напоминание» — как уведомление, «Прочтено» — как «код принят»
    const fb = await pT.evaluate(() => { const P = window.sgPlayer.P, keep = P.game.soundSet; P.game.soundSet = [];
      const r = []; P.sound('remind'); r.push(P.lastSound); P.sound('read'); r.push(P.lastSound); P.game.soundSet = keep;
      return r.join(',') + '|' + window.SG.SOUND_EVENTS.filter((e) => e[0] === 'remind' || e[0] === 'read').map((e) => e[1]).join(' / '); });
    ok(fb === 'remind,read|напоминание о непрочитанном файле / Прочтено', 'П38: своих нет — встроенные звуки (события в списке редактора): ' + fb);
  }
  await pT.evaluate(() => { const s = window.sgPlayer.P.game.story; s.remind1 = 0; s.remind2 = 0; });
}

// П33 (К2 по ответам 05.12.2026): тишина ≤ 10 мин и при заблокированном экране — нет (592), видео квадратные (593), запись — в таймер (631)
console.log('П33: тишина первого чтения, квадратные видео, запись в таймере (06: 592, 593, 631)');
const hide = (p, on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
await closeDlg(pT);
await pT.evaluate(() => { const G = window.sgPlayer.game(); G.story.quietMin = 0.05; G.blocks.find((b) => b.id === 'bdos').readSec = 60; });   // тишина 3 с, «Прочтено» — 60 с
await goTab(pT, 'data');
await openItem(pT, 'Документы');
await waitFor(async () => (await pT.locator('#tab-data .item.folder', { hasText: 'Досье' }).count()) === 1);
await openItem(pT, 'Досье');
await waitFor(async () => (await pT.locator('#tab-data .item', { hasText: 'Памятка экипажа' }).count()) === 1);
await openItem(pT, 'Памятка экипажа');
await pT.locator('#view.on').waitFor();
ok((await stat(pT)).quiet, 'Памятка: первое чтение — тихо');
await enter(pB, 'PING');
ok(await waitFor(async () => (await stat(pT)).held === 1), 'уведомление отложено');
ok(await waitFor(async () => !(await stat(pT)).quiet && (await stat(pT)).held === 0, 8000), '592: тишина кончилась (в проверке 3 с вместо 10 мин) — тихо больше не')
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ') && await pT.locator('#view.on').count() === 1, '592: отложенное пришло, файл не закрыт');
ok(((await stat(pT)).q.bdos || 0) >= 2.5, '592: время тишины копится у файла (' + ((await stat(pT)).q.bdos || 0).toFixed(1) + ' с)');
await closeDlg(pT);
await pT.evaluate(() => { window.sgPlayer.game().story.quietMin = 10; });
ok(await waitFor(async () => (await stat(pT)).quiet), 'тишина снова (предел 10 мин не вышел)');
await enter(pB, 'PING');
ok(await waitFor(async () => (await stat(pT)).held === 1), 'уведомление снова отложено');
await hide(pT, true);
ok(await waitFor(async () => (await stat(pT)).held === 0 && !(await stat(pT)).quiet), '592: экран заблокирован — не тихо, отложенное — сразу');
await hide(pT, false);
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ'), 'уведомление показано');
await closeDlg(pT);
// 631: запись идёт в таймер «Прочтено» и под окном; заблокирован экран — пауза
const tq = () => pT.evaluate(() => (window.sgPlayer.P.storyStat().t.bdos || 0));
await pT.evaluate(() => window.sgPlayer.P.dialog({ title: 'ОКНО ПОВЕРХ', text: 'проверка' }));
ok(await waitFor(async () => (await title(pT)) === 'ОКНО ПОВЕРХ'), 'окно поверх файла');
const t0 = await tq(); await sleep(1500);
ok((await tq()) === t0, 'под окном без записи таймер стоит (' + t0.toFixed(1) + ' с)');
const played = await pT.evaluate(() => { const w = document.querySelector('#view-body .story-audio'); w.audio.loop = true; w.querySelector('.srec-btn').click(); return true; });   // запись в проверке — 1 с: по кругу
ok(played && await waitFor(async () => (await stat(pT)).playing, 5000), 'запись файла играет');
ok(await pT.locator('#view-body .srec .srec-bar:not([hidden])').count() === 1 && await pT.locator('#view-body .srec .srec-btn[hidden]').count() === 1, 'Т47-36: нажал — кнопка стала шкалой');
const t1b = await tq(); await sleep(2000);
ok((await tq()) >= t1b + 1.5, '631: пока играет запись — таймер идёт и под окном (' + t1b.toFixed(1) + ' → ' + (await tq()).toFixed(1) + ' с)');
await hide(pT, true);
ok(await waitFor(async () => !(await stat(pT)).playing), '631: экран заблокирован — запись на паузе');
ok(await pT.locator('#view-body .srec .srec-btn:not([hidden])').count() === 1 && await pT.locator('#view-body .srec .srec-bar[hidden]').count() === 1, 'Т47-36: пауза — прежний вид кнопки');
const t2b = await tq(); await sleep(1500);
ok((await tq()) === t2b, 'заблокирован — таймер стоит');
await hide(pT, false);
await closeDlg(pT);
// 593: видео — квадрат на всю ширину, кнопки и шкала под ним
await back(pT);
await pT.evaluate(() => { window.sgPlayer.folderUp(); window.sgPlayer.folderUp(); window.sgPlayer.P.setTab('video'); });
await waitFor(async () => (await pT.locator('#tab-video .item', { hasText: 'Журнал смены 2' }).count()) === 1);
await pT.evaluate(() => [...document.querySelectorAll('#tab-video .item')].find((e) => e.textContent.includes('Журнал смены 2')).click());
await pT.locator('#view.on video.media-video').waitFor();
await sleep(300);
{
  const r = await pT.evaluate(() => { const v = document.querySelector('#view-body video.media-video'), c = document.querySelector('#view-body .media-ctl'), body = document.getElementById('view-body');
    const a = v.getBoundingClientRect(), b = c && c.getBoundingClientRect(), w = body.getBoundingClientRect();
    return { w: a.width, h: a.height, bw: w.width, controls: v.controls, ctlTop: b ? b.top : -1, vBottom: a.bottom, play: !!(c && c.querySelector('.a-play')), bar: !!(c && c.querySelector('.a-bar')) }; });
  ok(Math.abs(r.w - r.h) <= 2 && r.w >= r.bw * 0.85, '593: видео — квадрат на всю ширину (' + Math.round(r.w) + '×' + Math.round(r.h) + ', ширина окна ' + Math.round(r.bw) + ')');
  ok(!r.controls && r.play && r.bar && r.ctlTop >= r.vBottom - 1, '593: кнопка и шкала — строкой под квадратом, не поверх видео');
  await pT.evaluate(() => document.querySelector('#view-body .media-ctl .a-play').click());
  ok(await waitFor(async () => await pT.evaluate(() => !document.querySelector('#view-body video.media-video').paused) || /❚❚/.test(await pT.locator('#view-body .media-ctl .a-play').textContent())), 'кнопка под видео — пуск');
  const f = await pT.evaluate(() => { const w = document.createElement('div'); w.className = 'story-flash'; const v = document.createElement('video'); w.appendChild(v); document.getElementById('view-body').appendChild(w);
    const a = v.getBoundingClientRect(); w.remove(); return { w: a.width, h: a.height }; });
  ok(Math.abs(f.w - f.h) <= 2 && f.w > 200, '593: вспышка — тоже квадрат на всю ширину (' + Math.round(f.w) + '×' + Math.round(f.h) + ')');
}
await pT.screenshot({ path: `${shots}/story-5-video-square.png` });
await back(pT);
await pT.evaluate(() => window.sgPlayer.P.setTab('data'));
// П44 (К3-г (4); Т44-2 в): НОВОСТИ и АГИТАЦИЯ — папки верхнего уровня «Новости», «Агитация» (подпапки внутри)
{
  const r = await pT.evaluate(() => { const G = window.sgPlayer.game(), SG = window.SG, P = window.sgPlayer.P;
    const base = G.blocks.find((b) => !b.story && !b.hidden && (b.who || []).length === 0 && (b.chapter || 1) === 1);
    const mk = (id, title, section) => Object.assign(JSON.parse(JSON.stringify(base)), { id, title, section });
    G.blocks.push(mk('tnw1', 'Сводка цикла', 'Новости'), mk('tag1', 'Плакат реактора', 'агитация/Агитплакаты'), mk('tag2', 'Объявление шлюза', 'Агитация/Реклама'));
    P.setTab('data'); P.renderData();
    const st = P.docSecStat(), inFiles = [...document.querySelectorAll('#tab-data .item')].map((e) => e.textContent).join('|');
    P.setTab('agit');
    const ag = [...document.querySelectorAll('#tab-agit .item.folder')].map((e) => e.querySelector('.t').textContent).join(',');
    [...document.querySelectorAll('#tab-agit .item.folder')].find((e) => e.textContent.includes('Реклама')).click();
    const inner = [...document.querySelectorAll('#tab-agit .item')].map((e) => e.textContent).join('|');
    P.setTab('news');
    const nw = [...document.querySelectorAll('#tab-news .item')].map((e) => e.textContent).join('|');
    const order = [...document.querySelectorAll('#tabs button')].filter((b) => P.groupOf(b.dataset.tab) === 'dok').map((b) => b.dataset.tab).join(',');
    G.blocks = G.blocks.filter((b) => !/^(tnw1|tag1|tag2)$/.test(b.id)); P.setTab('data'); P.renderData();
    return { st, inFiles, ag, inner, nw, order, after: P.docSecStat() }; });
  ok(r.st.news.shown && r.st.agit.shown && r.st.news.ids.join() === 'tnw1' && r.st.agit.ids.filter((x) => !/^ev-/.test(x)).sort().join() === 'tag1,tag2', 'П44: разделы НОВОСТИ и АГИТАЦИЯ видны, в них — свои блоки: ' + JSON.stringify(r.st));
  ok(!/Сводка цикла|Плакат реактора|Объявление шлюза/.test(r.inFiles) && !/Новости|Агитация/.test(r.inFiles), 'П44: в ФАЙЛАХ этих папок нет');
  ok(r.ag === 'Агитплакаты,Реклама' && /Объявление шлюза/.test(r.inner) && /Сводка цикла/.test(r.nw), 'П44: АГИТАЦИЯ — подпапки «Агитплакаты», «Реклама»; НОВОСТИ — блок: ' + r.ag);
  ok(/^data,notes,news,agit,video$|^data,news,agit,video$|^notes,data,news,agit,video$/.test(r.order.replace(/,?(spy|hack|s\d+)\b/g, '')), 'П44: порядок разделов ДОК — ФАЙЛЫ, ЗАМЕТКИ, НОВОСТИ, АГИТАЦИЯ, ВИДЕО: ' + r.order);
  ok(!r.after.news.shown && (r.after.agit.shown === r.after.agit.ids.length > 0) && r.after.agit.ids.every((x) => /^ev-/.test(x)), 'П44: пустой раздел не виден (в АГИТАЦИИ может остаться реклама из строки — Т67-5 а)');
}

// проверка пакета
{
  const pr = await pT.evaluate(() => { const G = JSON.parse(JSON.stringify(window.sgPlayer.game())); G.blocks.find((b) => b.id === 'bst1').audio = 'нет.mp3'; G.blocks.find((b) => b.id === 'bst2m').mOf = 'zzz';
    G.story.remind2More = ['win.mp3', 'нет2.mp3']; G.chapters[0].remind2Mp3 = ''; G.chapters[0].remind2More = [];
    return window.SG.problems(G, { 'ev.mp3': 1, 'ev.mp4': 1, 'win.mp3': 1 }).map((p) => p.text).join('\n'); });
  ok(/запись: нет файла нет\.mp3/.test(pr) && /пары для «М» нет/.test(pr), '«Проверка»: нет файла записи, пара «М» удалена');
  ok(/общие записи голосового напоминания \(3\) приложение не играет/.test(pr) && !/нет файла нет2\.mp3/.test(pr), 'П38 (Т51-5): «Проверка» — общие записи не проверяет, только напоминает раздать их главам');
  // П35 (Т50-5 б): записи у глав — в «Проверке» и в используемых файлах; значения по умолчанию у главы и текста повтора
  const pc = await pT.evaluate(() => { const G = JSON.parse(JSON.stringify(window.sgPlayer.game())); G.chapters[0].remind2Mp3 = ''; G.chapters[0].remind2More = ['нет3.mp3'];
    const pr = window.SG.problems(G, { 'ev.mp3': 1, 'ev.mp4': 1, 'win.mp3': 1, 'radio.mp3': 1 }).map((p) => p.text).join('\n');
    const u = window.SG.usedFiles(G);
    const n = window.SG.normalize({ chapters: [{ name: 'А', remind2Mp3: ' a.mp3 ', remind2More: ['a.mp3', 'b.mp3', '', 7], remind2Pick: 'x' }, { name: 'Б' }],
      story: { remind2Mp3: 'g.mp3', remind2Pick: 'random' } });
    const at1 = window.SG.storyVoicesAt(n, 1), at2 = window.SG.storyVoicesAt(n, 2), raw = window.SG.storyVoicesAt({ chapters: [{}], story: { remind2Mp3: 'r.mp3' } }, 1);
    return { pr, used: !!(u['radio.mp3'] && u['нет3.mp3']), c: [n.chapters[0].remind2Mp3, n.chapters[0].remind2More.join('+'), n.chapters[0].remind2Pick, n.chapters[1].remind2More.length].join(','),
      at: [at1.list.join('+'), at1.pick, at1.chapter, at2.list.join('+'), at2.pick, at2.chapter, raw.list.join('+'), raw.pick].join(','),
      txt: [window.SG.normalize({}).story.remindEveryText === '', window.SG.storyEveryText({ remind1Text: 'Р1', remindEveryText: '  ' }), window.SG.storyEveryText({ remind1Text: 'Р1', remindEveryText: 'Своё' })].join(',') }; });
  ok(/Глава «Глава 1», голосовое напоминание: нет файла нет3\.mp3/.test(pc.pr) && !/нет файла radio\.mp3/.test(pc.pr) && pc.used, 'Т50-5: «Проверка» и «неиспользуемые файлы» — записи у глав');
  ok(pc.c === 'a.mp3,b.mp3,,0' && pc.at === 'a.mp3+b.mp3,random,true,,random,false,,seq', 'Т50-5: поля главы — без пустых и повторов, порядок «как у игры»; сырые главы не роняют; П38: своих нет — пусто, общие не подтягиваются: ' + pc.c + ' / ' + pc.at);
  ok(pc.txt === 'true,Р1,Своё', 'Т50-2: текст повтора — по умолчанию пусто, пустой — текст первого: ' + pc.txt);
  // П34 (06, 644, 645): значения по умолчанию
  const n = await pT.evaluate(() => { const g = window.SG.normalize({ blocks: [{ id: 'x', title: 'X', story: true }],
    story: { remind2Mp3: 'a.mp3', remind2More: ['a.mp3', '', 'b.mp3', 'b.mp3', 5], remind2Pick: 'что-то' } });
    const d = window.SG.normalize({}).story;
    return { delay: g.blocks[0].readDelay, more: g.story.remind2More.join(','), pick: g.story.remind2Pick, every: g.story.remindEvery,
      voices: window.SG.storyVoices(g.story).join(','), raw: window.SG.storyVoices({ remind2More: 'не список' }).length, d: [d.remindEvery, d.remind2Pick, d.remind2More.length].join(',') }; });
  ok(n.delay === 15, 'П34 (644): действия после «Прочтено» — через 15 с по умолчанию');
  ok(n.every === 15 && n.pick === 'seq' && n.d === '15,seq,0', 'П34 (645): окно каждые 15 мин, по очереди — по умолчанию');
  ok(n.more === 'b.mp3' && n.voices === 'a.mp3,b.mp3' && n.raw === 0, 'П34: записи — без пустых и повторов, сырые поля не роняют: ' + n.voices);
}

// П41 (Т61-3 в; 06, 828): «громко, из динамика» и «шёпот» (ползунок «Тихий») у своих звуков и «Короткого сигнала»
console.log('П41: громкие и тихие звуки (Т61-3 в; 06, 828)');
{
  const r = await pT.evaluate(() => {
    const P = window.sgPlayer.P, SG = window.SG, keep = P.game.soundSet, out = {}, ao = P.audioOut, chs = [];
    const n = SG.normalize({ soundSet: [{ ev: 'note', file: 'a.mp3', loud: true }, { ev: 'lose', file: 'b.mp3' }, { ev: 'ok', file: 'c.mp3', loud: false, quiet: true }, { ev: 'err', file: 'd.mp3', loud: 'да' }] }).soundSet;
    out.norm = n.map((x) => [x.ev, 'loud' in x ? x.loud : '-', x.quiet ? 'q' : ''].join(':')).join(',');
    out.loud = n.map((x) => SG.soundLoud(x)).join(',');
    P.audioOut = (a, c) => { chs.push(c); return ao(a, c); };
    const ls = [];
    P.game.soundSet = [{ id: 's1', ev: 'lose', file: 'win.mp3', chapter: 1, who: [] }, { id: 's2', ev: 'note', file: 'ev.mp3', chapter: 1, who: [], quiet: true }];
    P.sound('lose'); ls.push(P.lastSound); P.sound('note'); ls.push(P.lastSound);
    P.game.soundSet = [{ id: 's3', ev: 'lose', file: 'win.mp3', chapter: 1, who: [], loud: false }];
    P.sound('lose'); ls.push(P.lastSound);
    P.game.soundSet = [];
    P.phoneFx('beep', { sound: 'ok', loud: true }); ls.push(P.lastSound); P.phoneFx('beep', { sound: 'ok' }); ls.push(P.lastSound);
    P.game.soundSet = keep; P.audioOut = ao;
    out.ls = ls.join(','); out.chs = chs.join(',');
    return out; });
  ok(r.norm === 'note:true:,lose:-:,ok:false:q,err:-:' && r.loud === 'true,true,false,false', 'Т61-3 в: SG.normalize хранит loud (да / нет / нет поля) и quiet; без поля громкий только «мини-игра: провал»: ' + r.norm + ' | ' + r.loud);
  ok(r.ls === 'loud:file,ev.mp3,win.mp3,loud:ok,ok' && r.chs === 'q,n', 'Т61-3 в, 828: свой «провал» — громко из динамика, «шёпот» — на «Тихом», loud: false — обычный; «Короткий сигнал» с loud — громкий: ' + r.ls + ' | ' + r.chs);
}

// П45 (Т67-3 а, Т67-4 б, Т67-5 а): объявление цикла — первым в НОВОСТЯХ, только последнее; только последняя редакция; реклама из строки — в АГИТАЦИЮ
console.log('П45: доделки разделов ДОК (Т67-3, Т67-4, Т67-5)');
await closeDlg(pT);
{
  const r = await pT.evaluate(() => { const G = window.sgPlayer.game(), SG = window.SG, P = window.sgPlayer.P, m = P.mine();
    const base = G.blocks.find((b) => !b.story && !b.hidden && (b.who || []).length === 0 && (b.chapter || 1) === 1);
    const mk = (id, title, section, o) => Object.assign(JSON.parse(JSON.stringify(base)), { id, title, section, cycle: false, revOf: '' }, o || {});
    G.blocks.push(mk('tcy1', 'Цикл 1000', 'Новости', { cycle: true }), mk('tcy2', 'Цикл 3000', 'Документы', { cycle: true }),
      mk('trv1', 'Сводка А', 'Новости'), mk('trv2', 'Сводка Б', 'Новости/Архив', { revOf: 'trv1' }), mk('trv3', 'Сводка В', 'Новости', { revOf: 'trv2' }),
      mk('tnw9', 'Сводка шлюза', 'Новости'));
    m.events = (m.events || []).concat([{ id: 'ev-tq', at: Date.now() - 5000, title: 'Сводка реактора', text: 'старая', folder: 'Новости', ev: 'nQ' },
      { id: 'ev-tq2', at: Date.now() - 4000, title: 'Сводка реактора 2', text: 'новая', folder: 'Новости', ev: 'nQ2', revOf: 'nQ' }]);
    m.docAt.tcy1 = Date.now() - 60000; m.docAt.tcy2 = Date.now() - 1000;
    P.setTab('news'); P.renderData();
    const st = P.docSecStat();
    m.docAt.tcy1 = Date.now(); P.renderData();
    const st2 = P.docSecStat();
    const inFiles = [...document.querySelectorAll('#tab-data .item')].map((e) => e.textContent).join('|');
    G.blocks = G.blocks.filter((b) => !/^(tcy1|tcy2|trv1|trv2|trv3|tnw9)$/.test(b.id)); m.events = m.events.filter((e) => !/^ev-tq/.test(e.id));
    P.setTab('data'); P.renderData();
    return { st, st2, inFiles, after: P.docSecStat() }; });
  ok(r.st.news.ids.sort().join() === 'ev-tq2,tcy2,tnw9,trv3', 'Т67-4 б, Т67-3 а: в НОВОСТЯХ — последняя редакция (блоки цепочкой, событие по ev) и последнее объявление цикла: ' + r.st.news.ids.join());
  ok(r.st.screen[0] === 'tcy2' && r.st.screen.filter((x) => x === 'tcy2').length === 1 && !r.st.screen.includes('folder:Архив'), 'Т67-3 а: объявление цикла — первым (из любой папки); папка со скрытой редакцией не видна: ' + r.st.screen.join());
  ok(r.st2.screen[0] === 'tcy1' && !r.st2.news.ids.includes('tcy2'), 'Т67-3 а: пришло новее — видно только оно: ' + r.st2.screen.join());
  ok(!/Цикл 3000/.test(r.inFiles), 'Т67-3 а: объявление цикла не в ФАЙЛАХ');
  ok(!r.after.news.shown, 'П45: убрали — раздел пуст и не виден');
}
{
  const r = await pT.evaluate(async () => { const P = window.sgPlayer.P, m = P.mine(), sl = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const n0 = (m.events || []).length;
    P.untick();   // строка свободна: своё — сразу на экран
    P.event({ title: 'Реклама теста', text: 'купите реактор', ticker: true, ad: true, ev: 'adT1', save: false });
    for (let i = 0; i < 30 && !(m.events || []).some((e) => e.ev === 'adT1'); i++) await sl(100);
    P.untick();
    P.event({ title: 'Своя реклама', text: 'шлюз', ticker: true, ad: true, ev: 'adT2', folder: 'агитация/Плакаты' });
    for (let i = 0; i < 30 && !(m.events || []).some((e) => e.ev === 'adT2'); i++) await sl(100);
    P.untick();
    P.event({ title: 'Не реклама', text: 'событие строки', ticker: true, ev: 'evT3' });
    await sl(300);
    const ev = (m.events || []).filter((e) => /^adT|^evT/.test(e.ev));
    const out = { n: ev.map((e) => e.ev + ':' + e.folder + ':' + (m.seen.includes(e.id) ? 'seen' : 'new')).sort().join(','), st: P.docSecStat().agit.ids.filter((x) => /^ev-adT/.test(x)).length };
    P.untick(); m.events = m.events.filter((e) => !/^adT|^evT/.test(e.ev)); P.renderData();
    out.n0 = n0; return out; });
  ok(r.n === 'adT1:Агитация/Реклама:seen,adT2:агитация/Плакаты:seen' && r.st === 2, 'Т67-5 а: показанная в строке реклама — в «АГИТАЦИЯ / Реклама» (своя папка «Агитации» — как есть), прочитанной; «не сохранять» не действует; не реклама — нет: ' + r.n);
}
{
  const r = await pT.evaluate(() => { const SG = window.SG;
    const n = SG.normalize({ blocks: [{ id: 'a', title: 'A', cycle: 1, revOf: ' b ' }, { id: 'b', title: 'B' }], notices: [{ id: 'n', title: 'N', cycle: 'да', revOf: 5 }] });
    const G = JSON.parse(JSON.stringify(window.sgPlayer.game()));
    G.blocks.push({ id: 'rv1', title: 'Сводка Х', section: 'Новости', items: [], who: [], chapter: 1, start: true, revOf: 'нет-такого' });
    G.notices.push({ id: 'nv1', title: 'Сводка У', text: '', revOf: 'nv1' });
    const pr = SG.problems(G, { 'ev.mp3': 1, 'ev.mp4': 1, 'win.mp3': 1, 'radio.mp3': 1 }).filter((p) => /редакция того же/.test(p.text)).length;
    return { b: [n.blocks[0].cycle, n.blocks[0].revOf, n.blocks[1].cycle, n.blocks[1].revOf].join(','), nt: [n.notices[0].cycle, n.notices[0].revOf].join(','),
      keys: SG.EVENT_KEYS.includes('cycle') && SG.EVENT_KEYS.includes('revOf'), pr, sec: SG.docSecOf(n, { section: 'Документы', cycle: true }) }; });
  ok(r.b === 'true,b,false,' && r.nt === 'true,' && r.keys && r.sec === 'news', 'Т67-3, Т67-4: SG.normalize — cycle и revOf у блоков и событий, поля событий доходят до телефона, объявление цикла — в НОВОСТЯХ: ' + JSON.stringify(r));
  ok(r.pr === 2, '«Проверка»: «редакция того же» — нет блока или события / ссылка на себя (2): ' + r.pr);
}

// П45 (К3-г (5); 06, 675, 795, 831; Т67-9 а, Т67-10 б): «РАСКРЫТИЕ» — список, два подтверждения, ключ центра, очередь без сети, подсказка
console.log('П45: «РАСКРЫТИЕ» (06, 675, 795, 831)');
await closeDlg(pT);
const dlgIs = (p, c) => p.evaluate((c) => { const d = document.getElementById('dlg'); return d.classList.contains('on') && d.classList.contains(c); }, c);
const dlgBtn = (p, label) => p.evaluate((l) => [...document.querySelectorAll('#dlg.on .dlg-btns .btn')].find((b) => b.textContent === l).click(), label);
const rvSt = (p) => p.evaluate(() => window.sgPlayer.P.revealStat());
{
  ok(!(await rvSt(pT)).hinted, '795: подсказки нет, пока ни один файл не прочитан 15 мин назад');
  await pT.evaluate(() => { const R = window.sgPlayer.P.mine().storyRead, now = Date.now(); R.bst1 = now - 16 * 60000; R.bst2m = now - 20 * 60000; R.bdos = now - 5 * 60000; });
  ok(await waitFor(async () => (await rvSt(pT)).hinted && (await title(pT)) === 'СИСТЕМА'), '795: прошло 15 мин после «Прочтено» — одно уведомление-подсказка');
  ok(/Настройки → Раскрытие/.test(await text(pT)), '795: в подсказке — где искать: ' + await text(pT));
  await dlgBtn(pT, 'РАСКРЫТИЕ');
  ok(await waitFor(() => dlgIs(pT, 'reveal-win')), '795: кнопка подсказки открывает «РАСКРЫТИЕ»');
  const w = await pT.evaluate(() => ({ warn: document.querySelector('#dlg.on .reveal-warn').textContent, items: [...document.querySelectorAll('#dlg.on .reveal-item')].map((e) => e.dataset.id + ':' + e.querySelector('.pub').textContent + (e.classList.contains('mfile') ? ':М' : '')).join(',') }));
  ok(/доступны на терминале для общего прочтения/.test(w.warn) && w.items === 'bst1:НЕТ,bst2m:НЕТ:М', '675, 795, 831: сверху предупреждение; список — прочитанные ≥ 15 мин назад, новые сверху, и «М»; моложе 15 мин — нет: ' + w.items);
  await closeDlg(pT);
  await pT.evaluate(() => window.sgPlayer.P.settings());
  ok(await pT.locator('#setwin.on button[data-act=reveal]').count() === 1, 'Т67-9 а: кнопка «РАСКРЫТИЕ» в настройках («Программы»)');
  await pT.evaluate(() => document.querySelector('#setwin.on button[data-act=reveal]').click());
  ok(await waitFor(() => dlgIs(pT, 'reveal-win')), 'Т67-9 а: из настроек — окно «РАСКРЫТИЕ»');
  await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bst1]').click());
  ok(await waitFor(() => dlgIs(pT, 'reveal-ask')) && /точно хотите опубликовать/.test(await text(pT)), '675: первое подтверждение');
  await dlgBtn(pT, 'ДА');
  ok(await waitFor(() => dlgIs(pT, 'reveal-ask2')) && /необратимо/.test(await text(pT)), '675: второе подтверждение — «необратимо»');
  await dlgBtn(pT, 'ОПУБЛИКОВАТЬ');
  ok(await waitFor(() => dlgIs(pT, 'reveal-done')), '675: «ФАЙЛ ОПУБЛИКОВАН»');
  ok(await waitFor(async () => { const s = await rvSt(pT); return s.revealed.bst1 && s.revealed.bst1.ok && s.keys.includes('reveal:aT:bst1'); }), '675: ключ центра reveal:aT:bst1 — дошло');
  ok(await waitFor(() => pB.evaluate(() => !!(window.SGNet.state['reveal:aT:bst1'] || {}).title)), '675: ключ виден другим (терминалу — так же): название и аккаунт');
  await dlgBtn(pT, 'OK');
  ok(await waitFor(() => dlgIs(pT, 'reveal-win')), 'после публикации — снова список');
  const pub = await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bst1] .pub').textContent);
  await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bst1]').click());
  await sleep(200);
  ok(pub === 'ОПУБЛИКОВАН' && await dlgIs(pT, 'reveal-win'), '675 → 833 (5): опубликованный — «ОПУБЛИКОВАН», второй раз не публикуется');
  await closeDlg(pT);
  // Т67-10 б: без сети — в очереди, уходит при подключении; раскрыл другой — «ОПУБЛИКОВАН» и у меня
  await pT.evaluate(() => { window.sgPlayer.P.mine().storyRead.bdos = Date.now() - 16 * 60000; const N = window.SGNet; window.__net = { u: N.url, h: N.hello, f: { epoch: N.epoch, seq: N.seq } }; N.stop(); });
  await pT.evaluate(() => window.sgPlayer.P.revealOpen());
  ok(await waitFor(() => dlgIs(pT, 'reveal-win')), 'Т67-10 б: окно без сети');
  await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bdos]').click());
  await waitFor(() => dlgIs(pT, 'reveal-ask')); await dlgBtn(pT, 'ДА');
  await waitFor(() => dlgIs(pT, 'reveal-ask2')); await dlgBtn(pT, 'ОПУБЛИКОВАТЬ');
  ok(await waitFor(() => dlgIs(pT, 'reveal-done')) && /связь появится/.test(await text(pT)), 'Т67-10 б: без сети — «уйдёт, как только связь появится»');
  await dlgBtn(pT, 'OK');
  await waitFor(() => dlgIs(pT, 'reveal-win'));
  ok((await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bdos] .pub').textContent)) === 'В ОЧЕРЕДИ' && !(await rvSt(pT)).revealed.bdos.ok, 'Т67-10 б: в списке — «В ОЧЕРЕДИ»');
  await closeDlg(pT);
  await pT.evaluate(() => { const x = window.__net; window.SGNet.start(x.u, x.h, x.f); });
  ok(await waitFor(async () => { const s = await rvSt(pT); return s.revealed.bdos && s.revealed.bdos.ok && s.keys.includes('reveal:aT:bdos'); }, 10000), 'Т67-10 б: подключился — ушло на центр');
  await pB.evaluate(() => window.SGNet.set('reveal:' + window.sgPlayer.state().account + ':bst2m', { id: 'bst2m', title: 'Журнал смены 2М', at: Date.now() }));
  ok(await waitFor(async () => (await rvSt(pT)).keys.some((k) => /:bst2m$/.test(k))), 'ключ другого игрока виден');
  await pT.evaluate(() => window.sgPlayer.P.revealOpen());
  await waitFor(() => dlgIs(pT, 'reveal-win'));
  ok((await pT.evaluate(() => document.querySelector('#dlg.on .reveal-item[data-id=bst2m] .pub').textContent)) === 'ОПУБЛИКОВАН', '675 → 833 (5): раскрыл другой — у меня тоже «ОПУБЛИКОВАН»');
  await pT.screenshot({ path: `${shots}/story-6-reveal.png` });
  await closeDlg(pT);
  const d = await pT.evaluate(() => [window.SG.normalize({}).story.revealMin, window.SG.normalize({ story: { revealMin: 'x' } }).story.revealMin, window.SG.normalize({ story: { revealMin: 3 } }).story.revealMin].join(','));
  ok(d === '15,15,3', 'revealMin — 15 мин по умолчанию: ' + d);
  // П46 (06, 833, 836; контракт twine2/05, 26; Т68-3 в): «ОпубСраз» — сам после «Прочтено», «снята» — нет в списке,
  // искажённый файл планшета — в ИНВ, не в «Документах» и не в «РАСКРЫТИИ»; мастер видит строку в журнале
  await pT.evaluate(() => { const g = window.sgPlayer.game(), P = window.sgPlayer.P, now = Date.now();
    const nb = window.SG.normalize({ blocks: [{ id: 'bnow', title: 'Файл сразу', story: true, start: true, who: ['aT'], pub: 'now' },
      { id: 'bno', title: 'Файл нельзя', story: true, start: true, who: ['aT'], pub: 'no' },
      { id: 'btab', title: 'Файл планшета', story: true, start: true, who: ['aT'], garble: 9, items: [{ type: 'text', text: 'шум шлюза' }] }] }).blocks;
    g.blocks.push(...nb);
    const m = P.mine(); ['bnow', 'bno', 'btab'].forEach((id) => m.seen.push(id));
    m.storyRead.bnow = now; m.storyRead.bno = now - 20 * 60000; m.storyRead.btab = now - 20 * 60000; });
  ok(await waitFor(async () => { const s = await rvSt(pT); return s.revealed.bnow && s.revealed.bnow.ok && s.revealed.bnow.auto && s.keys.includes('reveal:aT:bnow'); }, 8000),
    '833 (4): «ОпубСраз» — после «Прочтено» владельца телефон сам публикует (ключ reveal:aT:bnow)');
  ok(await waitFor(() => pB.evaluate(() => (window.SGNet.state['reveal:aT:bnow'] || {}).auto === true)), 'контракт twine2/05, 26: в ключе — auto: true');
  await pT.evaluate(() => window.sgPlayer.P.revealOpen());
  await waitFor(() => dlgIs(pT, 'reveal-win'));
  const rl = await pT.evaluate(() => Object.fromEntries([...document.querySelectorAll('#dlg.on .reveal-item')].map((e) => [e.dataset.id, e.querySelector('.pub').textContent])));
  ok(rl.bnow === 'ОПУБЛИКОВАН' && !('bno' in rl) && !('btab' in rl), '833 (2), (5), 836: «ОпубСраз» — «ОПУБЛИКОВАН»; снятой отметки и файла планшета в списке нет: ' + JSON.stringify(rl));
  await closeDlg(pT);
  const tb = await pT.evaluate(() => ({ inv: window.sgPlayer.P.invItems().includes('tab-btab'), docs: window.SG.visibleBlocks(window.sgPlayer.game(), window.sgPlayer.P.flatState()).some((b) => b.id === 'btab') }));
  ok(tb.inv && !tb.docs, '836: искажённый файл — в ИНВ планшетом, в «Документах» его нет: ' + JSON.stringify(tb));
  await pT.locator('#menu button[data-top=inv]').click();
  await pT.locator('#tab-menu.on .sec[data-sec=tab-btab]').click();
  ok(await waitFor(() => dlgIs(pT, 'tablet')) && await pT.locator('#dlg.on .garbled').count() === 1 && !/шум шлюза/.test(await pT.locator('#dlg.on').textContent()),
    '836: планшет — текст со сбоями, прочесть нельзя');
  await pT.screenshot({ path: `${shots}/story-7-tablet.png` });
  await closeDlg(pT);
  await pB.evaluate(() => window.sgPlayer.P.console());
  await pB.evaluate(() => [...document.querySelectorAll('#console-tabs button')].find((b) => b.textContent === 'ПЕРЕПИСКА').click());
  ok(await waitFor(async () => (await pB.locator('.clog .cl', { hasText: '[раскрыт файл] «Файл сразу» — сразу после прочтения' }).count()) === 1 &&
    (await pB.locator('.clog .cl', { hasText: '[раскрыт файл] «' }).count()) >= 3), 'Т68-3 в: о раскрытии — строка в журнале пульта мастера («ПЕРЕПИСКА»)');
  await pB.evaluate(() => window.sgPlayer.P.closeTop());
}

// П45 (слово автора): у тестировщика радио открыто и без терминала (ключа «radio» нет) — старший вид, все передачи с файлом, помехи вида
console.log('П45: радио тестировщика без терминала');
{
  const t = await pT.evaluate(() => window.sgPlayer.P.radioStat()), b = await pB.evaluate(() => window.sgPlayer.P.radioStat());
  ok(t.level === 1 && t.tester && t.view === 'Эфир' && t.txN === 2 && t.jamN === 1, 'П45: у тестировщика без терминала — уровень 1, вид «Эфир», 2 передачи (без файла — нет), 1 помеха: ' + JSON.stringify([t.level, t.view, t.txN, t.jamN]));
  ok(b.level === 0 && !b.tester, 'П45: у других без терминала — «НЕТ СИГНАЛА», как было');
  const row = await pT.evaluate(() => { window.sgPlayer.P.showMenu('inv'); const r = document.querySelector('#tab-menu [data-sec=radio]'); return r ? r.className : ''; });
  ok(row && !/\boff\b/.test(row), 'П45: строка «РАДИО» в ИНВ у тестировщика не серая: ' + row);
  await pT.evaluate(() => document.querySelector('#tab-menu [data-sec=radio]').click());
  ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.radioStat())).open), 'П45: радио тестировщика открывается');
  await pT.evaluate(() => window.sgPlayer.P.closeTop());
}

// П70: разделы ДОК — те же, что на терминале, и ЛИЧНОЕ; раскрытые другими; плакат с бумаги
console.log('Разделы ДОК, раскрытые файлы, плакаты (П70; 06, 545, 860, 901)');
{
  const u = await pB.evaluate(() => { const S = window.SG, g = { story: { docSecNames: ['', '', 'Стены'] }, blocks: [] }, n = (b) => S.docSecNum(g, b);
    return { sec: [{ story: true, title: 'Файл' }, { story: true, title: '2-1-1000М' }, { story: true, title: '2-2-Б009' }, { story: true, title: 'x', cycle: true }, { story: true, title: 'x', docSec: 8 }, { section: 'Стены' }, { section: 'Плакаты' }, { section: 'Агитация/Реклама' }, { section: 'агитация' }, { section: 'Видео' }, { section: 'Разное' }].map(n).join(),
      days: [S.worldDays('−1 год 1 месяц. Отчёт', ''), S.worldDays('+7 лет. Письмо', ''), S.worldDays('', '1-1-0010'), S.worldDays('−2 недели.', ''), S.worldDays('Без даты', 'x')].join(), names: S.docSecNames(g).slice(1, 3).join(), old: S.docSecOf({ story: { docSecs: false } }, { section: 'Новости' }) + S.docSecOf({ story: { docSecs: false } }, { story: true }) }; });
  ok(u.sec === '5,6,7,2,8,3,0,10,3,4,0' && u.names === 'Новости,Стены' && u.old === 'news', '860: раздел — номером, по коду, по папке; выключено — прежние папки: ' + JSON.stringify(u));
  ok(u.days === '-395,2555,-7,-14,', '860: дата в мире игры — из имени или кода: ' + u.days);
  for (const p of [pT, pB]) { await closeDlg(p); await p.evaluate(() => { const P = window.sgPlayer.P, g = P.game, S = window.SG;
    while (P.stack.length) P.closeTop();
    g.story.docSecs = true;
    g.blocks.push(...S.normalize({ blocks: [
      { id: 'ds1', title: 'Старая запись', showName: '−2 года. Старая запись', story: true, start: true, who: ['aT'], docSec: 5, audio: 'ev.mp3', items: [{ type: 'text', text: 'архив насосной' }] },
      { id: 'ds2', title: '9-9-0100', showName: '−1 месяц. Отчёт', story: true, start: true, who: ['aT'], docSec: 5, items: [{ type: 'text', text: 'отчёт' }] },
      { id: 'ds3', title: 'Плакат шлюза', section: 'Плакаты', items: [{ type: 'image', file: 'ev.png' }] }, { id: 'ds4', title: 'Плакат маяка', section: 'Плакаты', start: true, items: [{ type: 'image', file: 'ev.png' }] }] }).blocks);
    g.codes.push(S.normCode ? S.normCode({ id: 'kds', code: 'PST1', opens: ['ds3'] }) : Object.assign(JSON.parse(JSON.stringify(g.codes.find((c) => (c.opens || []).length))), { id: 'kds', code: 'PST1', opens: ['ds3'], who: [], chapter: 1, when: [], app: '', actions: [], variants: [] }));
    P.renderModules(); P.renderData(); }); }
  await pT.locator('#menu button[data-top=dok]').click();
  const secs = (p) => p.evaluate(() => [...document.querySelectorAll('#tab-menu .sec')].map((e) => e.textContent).join());
  const m1 = await secs(pT);
  ok(/^ЛИЧНОЕ,/.test(m1) && m1.indexOf('ПЛАКАТЫ') < m1.indexOf('АРХИВ') && m1.indexOf('АРХИВ') < m1.indexOf('ЗАПИСИ ЭКИПАЖА') && !/НАЙДЕННОЕ|АГИТАЦИЯ/.test(m1), '860: ЛИЧНОЕ и разделы по порядку терминала, пустых нет: ' + m1);
  ok(await pT.locator('#tab-menu .sec[data-sec=s5] .sec-dot.blink').count() === 1, '860: в разделе свой новый сюжетный — точка мигает');
  await pT.screenshot({ path: `${shots}/story-8-docsecs.png` });
  await pT.locator('#tab-menu .sec[data-sec=s5]').click();
  const ids = (p) => p.evaluate(() => window.sgPlayer.P.docSecStat().screen);
  const a1 = await ids(pT);
  ok(a1.indexOf('ds1') >= 0 && a1.indexOf('ds1') < a1.indexOf('ds2') && !a1.some((x) => /^folder:/.test(x)), '860: по дате в мире игры, без подпапок: ' + a1.join());
  await pT.evaluate(() => window.sgPlayer.P.setTab('data'));
  ok(await pT.locator('#tab-data .item[data-id=ds1]').count() === 1 && await pT.locator('#tab-data .item[data-id=ds4]').count() === 0, 'ЛИЧНОЕ — копия своих сюжетных; плаката там нет');
  // раскрыл — у всех: под именем для всех, без «нового» и без «Прочтено»
  await pT.evaluate(() => { const S = window.SGNet; S.set('reveal:aT:ds1', { id: 'ds1', title: 'Старая запись', acc: 'aT', at: Date.now() }); });
  await pB.evaluate(() => window.sgPlayer.P.setTab('data'));
  ok(await waitFor(() => pB.evaluate(() => window.sgPlayer.P.docSecStat().s5.ids.includes('sh-ds1'))), '860: раскрытый файл — в том же разделе у других');
  await pB.evaluate(() => window.sgPlayer.P.setTab('s5'));
  const sh = pB.locator('#tab-s5 .item[data-id=sh-ds1]');
  ok((await sh.textContent()).includes('−2 года. Старая запись') && await sh.locator('.dot').count() === 0 && await pB.locator('#tab-data .item[data-id=sh-ds1]').count() === 0, 'под именем для всех, без точки, не в ЛИЧНОМ');
  await sh.click();
  ok(await waitFor(async () => /архив насосной/.test(await pB.locator('#view-body').textContent())) && !/ПРОЧТЕНО/.test(await pB.locator('#view-body').textContent()) && await pB.evaluate(() => !window.sgPlayer.P.mine().storyRead.ds1), 'открывается как обычный: без «Прочтено»');
  await pB.evaluate(() => { while (window.sgPlayer.P.stack.length) window.sgPlayer.P.closeTop(); });
  // плакат с бумаги
  ok(await pB.evaluate(() => { const P = window.sgPlayer.P, b = (id) => window.SG.byId(P.game.blocks, id); return window.SG.posterPub(P.game, b('ds3'), {}) && !window.SG.posterPub(P.game, b('ds4'), {}) && !window.SG.posterPub(P.game, b('ds1'), {}); }), '545: публикуется плакат, который ещё не открыт всем');
  await pT.evaluate(() => window.sgPlayer.enter('PST1', 'scan'));
  ok(await waitFor(() => pB.evaluate(() => (window.SGNet.state['reveal:aT:ds3'] || {}).id === 'ds3')), '545: отсканировал плакат — на терминал (ключ reveal:)');
  await closeDlg(pT);
  await pB.evaluate(() => window.sgPlayer.P.setTab('agit'));
  ok(await waitFor(async () => (await pB.locator('#tab-agit .item[data-id=ds3] .dot.still').count()) === 1), '860: и у других в «Плакатах», новый — точка без мигания');
  await pB.locator('#tab-agit .posters-all').click();
  ok(await pB.locator('#posters.on #posters-run img').count() === 2 && await pB.evaluate(() => { const r = document.querySelector('#posters-run'); return r.scrollWidth >= r.clientWidth * 2 - 2; }) && await waitFor(() => pB.evaluate(() => { const i = document.querySelector('#posters-run img'), r = i.getBoundingClientRect(); return i.complete && i.naturalWidth > 0 && r.height > 50 && r.left >= 0 && r.right <= innerWidth + 1; })), '860: «Все плакаты» — первой; по одному на экран, листать вбок');
  await pB.screenshot({ path: `${shots}/story-9-posters.png` });
  await pB.locator('#posters-back').click();
  for (const p of [pT, pB]) await p.evaluate(() => { const P = window.sgPlayer.P; P.game.story.docSecs = false; P.setTab('data'); P.renderModules(); P.renderData(); });
}

web.kill();
center.kill();
await browser.close();
ok(errors.length === 0, 'ошибок на страницах нет' + (errors.length ? ':\n    ' + errors.join('\n    ') : ''));
console.log(failed ? `${passed}/${passed + failed} проверок сюжетных файлов пройдено` : `СЮЖЕТНЫЕ ФАЙЛЫ: ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
