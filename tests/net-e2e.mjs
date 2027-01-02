// СИГНАЛЫ — сквозная проверка сети: настоящий центр (Java, как в APK) + четыре «телефона» в Chromium
// (три игрока и мастерский). Чаты, уведомления, авария, глава всем, ограниченные коды наперегонки, две подписи,
// приборы, сбои, сломанная функция, голосование, отсчёт, правило по событию терминала, очередь без связи,
// передача блока, искажённый текст, настройки 0000, заметки, камера-улика.
// П43/П44: «РАДИО» (с П44 — в ИНВ; ключ «radio» от терминала, шкала, ручка, громкости как у терминала), образец «Текста», свой чат.
// node tests/net-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter, javaCls } from './net-test.mjs';
import { readFileSync } from 'node:fs';
import { A, B, C, g, pack } from './net-pack.mjs';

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

const JSZip = require('jszip');
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-net';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));


/* ---------- центр, сервер страниц, браузер ---------- */
buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18795;
let center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8766', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=10', '-t', '3', '-pix_fmt', 'yuv420p', `${tmp}/cam.y4m`]);
await sleep(700);
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
  `--use-file-for-fake-video-capture=${tmp}/cam.y4m`, '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function phone(name, find) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['camera', 'microphone'] });
  if (find) await ctx.addInitScript((l) => { window.SG_NET_FIND = l; }, find);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8766/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const title = (p) => p.locator('#dlg.on .dlg-title').textContent({ timeout: 4000 }).catch(() => '');
const text = (p) => p.locator('#dlg.on .dlg-text').textContent({ timeout: 1000 }).catch(() => '');
const closeDlg1 = async (p) => { if (await p.locator('#dlg.on').count()) await p.locator('#dlg .dlg-btns .btn').last().click(); await sleep(60); };
// П20 (Т18-2 А): события ждут в очереди показа — закрыть все окна по очереди
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await closeDlg1(p); await sleep(110); } };
const waitFor = async (fn, ms = 5000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };

console.log('Сеть: подключение');
const pA = await phone('A'), pB = await phone('B'), pC = await phone('C'), pM = await phone('M');
for (const [p, login] of [[pA, '111111'], [pB, '222222'], [pC, '333333']]) {
  await enter(p, NET);
  await closeDlg(p);
  await enter(p, login);
  await p.locator('#scr-main.on').waitFor();
}
ok(await waitFor(async () => (await pA.locator('#bar-net.up').count()) && (await pB.locator('#bar-net.up').count()) && (await pC.locator('#bar-net.up').count())), 'три телефона подключены к центру (● в шапке)');
await pA.screenshot({ path: `${shots}/net-1-main.png` });

// нет связи: окно «СЕТЬ» объясняет почему и что сделать (замечание автора 16.11: «висит на подключении»)
const pX = await phone('X');
await enter(pX, 'SGNET:ws://127.0.0.1:18797');
ok((await title(pX)) === 'СЕТЬ', 'QR «СЕТЬ» → окно «СЕТЬ»');
ok(await waitFor(async () => (await text(pX)).includes('ПРОВЕРКА СЕТИ'), 6000), 'центр недоступен → окно показывает проверку сети');
ok((await text(pX)).includes('SIGNALY CENTER OK') && (await text(pX)).includes('http://127.0.0.1:18797') && (await text(pX)).includes('точке доступа мастера'), 'совет: точка доступа мастера, адрес в Chrome');
await pX.screenshot({ path: `${shots}/net-0-fail.png` });
await closeDlg(pX);
ok(await waitFor(async () => /НЕТ СВЯЗИ.*ПРОВЕРИТЬ/.test(await pX.locator('#login-net').textContent())), 'экран входа: «нет связи — причина · проверить»');
await pX.locator('#login-net').click();
ok((await title(pX)) === 'СЕТЬ', 'нажатие на строку связи открывает проверку');
await closeDlg(pX);
await enter(pX, NET);
ok(await waitFor(async () => (await text(pX)).includes('СВЯЗЬ ЕСТЬ')), 'верный QR → «СВЯЗЬ ЕСТЬ» в том же окне');
await closeDlg(pX);
await pX.context().close();

// П-62: без QR «СЕТЬ» — после входа телефон сам ищет центр (первым — шлюз точки доступа, затем подсеть)
const pZ = await phone('Z', ['ws://127.0.0.1:18781', 'ws://127.0.0.1:18782', 'ws://127.0.0.1:' + PORT]);
ok(!(await pZ.evaluate(() => window.sgPlayer.state().net)), 'до входа телефон не в сети и QR не сканировали');
await enter(pZ, '444444');
await pZ.locator('#scr-main.on').waitFor();
ok(await waitFor(async () => (await pZ.locator('#bar-net.up').count()) > 0, 8000), 'после входа телефон сам нашёл центр (● в шапке)');
ok((await pZ.evaluate(() => window.sgPlayer.state().net.url)) === 'ws://127.0.0.1:' + PORT, 'найденный адрес центра запомнен');
await pZ.reload();
await pZ.locator('#scr-main.on').waitFor();
ok(await waitFor(async () => (await pZ.locator('#bar-net.up').count()) > 0, 8000), 'после перезапуска — сразу по запомненному адресу');
await pZ.context().close();
const pW = await phone('W', ['ws://127.0.0.1:18783']);
await enter(pW, '333333');
await pW.locator('#bar-net:not([hidden])').click();
ok(await waitFor(async () => (await text(pW)).includes('не найден') && (await text(pW)).includes('ищу сам') && (await text(pW)).includes('QR «СЕТЬ»'), 6000), 'центра не нашлось — окно «СЕТЬ»: «ищу сам», «не найден», совет про QR');
await pW.screenshot({ path: `${shots}/net-0b-search.png` });
await pW.context().close();
await sleep(1500);

// мастерский телефон: QR «СЕТЬ», мастерский код, пульт, «этот телефон — мастерский»
await enter(pM, NET);
await closeDlg(pM);
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
await pM.locator('#console.on').waitFor();
await pM.locator('label', { hasText: 'Этот телефон — мастерский' }).locator('input').check();
ok(await waitFor(async () => (await pM.locator('.peer.on').count()) >= 4), 'пульт: список телефонов (' + await pM.locator('.peer.on').count() + ' на связи)');
await pM.screenshot({ path: `${shots}/net-2-console.png` });

console.log('Связь');
await goTab(pA, 'chat');
await pA.locator('.item.chan', { hasText: 'ОБЩИЙ КАНАЛ' }).click();
await pA.fill('#chatview-input', 'Всем привет');
await pA.click('#chatview-go');
ok(await waitFor(async () => (await pB.evaluate(() => (window.sgPlayer.P.mine().chat || []).some((x) => x.text === 'Всем привет' && x.ch === 'all')))), 'общий канал: сообщение дошло до Медика');
await goTab(pB, 'chat');
ok(await pB.locator('.item.chan', { hasText: 'ОБЩИЙ КАНАЛ' }).locator('.new').count() === 1, 'у Медика — непрочитанное в общем канале');
await pB.evaluate(() => { const P = window.sgPlayer.P; P.acc().modules.push('dictate'); P.renderModules(); });   // П40 (06, 248): голосовой ввод
await pB.locator('.item.chan', { hasText: 'Инженер Тест' }).click();
await pB.fill('#chatview-input', 'Лично инженеру');
await pB.click('#chatview-go');
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Лично инженеру' && x.ch === 'acc:aB')))), 'личное сообщение: Медик → Инженер');
ok(!(await pC.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Лично инженеру'))), 'Пилот чужое личное не видит');
ok(await waitFor(async () => (await pB.locator('#chatview-list .msg.own', { hasText: 'Лично инженеру' }).count()) === 1 && !(await pB.locator('#chatview-list .msg.own .mh', { hasText: '⌛' }).count())), 'своё сообщение подтверждено центром (без ⌛)');
// П40 (06, 248, 179): «нажми и говори» — отпустил кнопку, текст сразу в чат с пометкой «голос»; у читающего свёрнут до «голос»
ok(await pB.locator('#chatview-dict:not([hidden])').count() === 1 && await pA.locator('#chatview-dict[hidden]').count() === 1, 'П40: 🎤 — только у кого функция «Голосовой ввод»');
const db = await pB.locator('#chatview-dict').boundingBox();
await pB.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
await pB.mouse.down();
ok(await pB.locator('#chatview-dict.on').count() === 1, 'П40: пока кнопка нажата — горит');
await pB.mouse.up();
await pB.locator('#dict-say').fill('Сказано голосом');
await pB.locator('#dlg .btn', { hasText: 'Отправить' }).click();
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Сказано голосом' && x.voice && x.ch === 'acc:aB')))), 'П40: надиктованное дошло с пометкой «голос»');
await pB.screenshot({ path: `${shots}/net-3-chat.png` });
await pB.locator('#chatview-back').click();
await pA.locator('#chatview-back').click();
await pA.locator('.item.chan', { hasText: 'Медик' }).click();
const vf = pA.locator('#chatview-list .msg .mt.vfold');
ok(await vf.count() === 1 && (await vf.textContent()) === 'голос ›', 'П40 (06, 179): у читающего — свёрнуто до «голос»');
await vf.click();
ok(await pA.locator('#chatview-list .msg .mt', { hasText: 'Сказано голосом' }).count() === 1, 'П40: нажал — раскрыто');
// С4-2: второе нажатие — снова свёрнуто; «показывать» в настройках — тоже сворачивается; прокрутка на месте
{
  const mt = pA.locator('#chatview-list .msg.voiced .mt', { hasText: 'Сказано голосом' }), top = () => pA.evaluate(() => document.getElementById('chatview-list').scrollTop);
  await pA.evaluate(() => { const L = document.getElementById('chatview-list'); for (let i = 0; i < 30; i++) { const d = document.createElement('div'); d.className = 'msg'; d.innerHTML = '<div class="mt">строка</div>'; (i < 15 ? L.prepend(d) : L.append(d)); } L.scrollTop = 200; });
  const s0 = await top(), y0 = await mt.evaluate((e) => Math.round(e.getBoundingClientRect().top)); await mt.evaluate((e) => e.click());
  ok(await vf.count() === 1 && (await vf.textContent()) === 'голос ›' && Math.abs((await top()) - s0) <= 2 && Math.abs((await vf.evaluate((e) => Math.round(e.getBoundingClientRect().top))) - y0) <= 2, 'второе нажатие — снова «голос ›», прокрутка не прыгает');
  await vf.evaluate((e) => e.click()); ok(await mt.count() === 1, 'третье — опять раскрыто');
  await pA.evaluate(() => { const P = window.sgPlayer.P; P.state.voiceShow = true; P.voiceFoldReset(); }); ok(await mt.count() === 1 && await vf.count() === 0, '«показывать» в настройках — раскрыто сразу');
  await mt.evaluate((e) => e.click()); ok(await vf.count() === 1, '…и тоже сворачивается нажатием'); await pA.evaluate(() => { const P = window.sgPlayer.P; P.state.voiceShow = false; P.voiceFoldReset(); }); ok(await vf.count() === 1, 'вернули «сворачивать»'); await vf.click();
}
await pA.screenshot({ path: `${shots}/net-3b-voice.png` });
await pA.locator('#chatview-back').click();
await pM.locator('.ctabs button', { hasText: 'ПЕРЕПИСКА' }).click();
ok(await pM.locator('.clog .cl', { hasText: 'Лично инженеру' }).count() === 1, 'мастер видит личную переписку (В2)');

console.log('Связь: мастер, анонимно, отложенно, один вход, без вставки');
// мастерский телефон с персонажем пишет от персонажа, а не «от системы» (замечание автора по build-19)
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Сменить аккаунт' }).click();
// П43: кнопка окна выполняет действие через 30 мс после закрытия (14, ошибка Б10); у телефона мастера аккаунта и так нет —
// ждать нечего, поэтому пауза: иначе на быстрой машине вход Связистом успевает раньше, и «Сменить аккаунт» его сбрасывает
await pM.locator('#dlg.on').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {});
await sleep(300);
await enter(pM, '444444');
await pM.locator('#scr-main.on').waitFor();
ok(await waitFor(() => pM.evaluate(() => { const a = window.sgPlayer.P.acc(); return !!a && a.id === 'aD'; })), 'мастерский телефон: вошёл Связистом');   // П41: вход подтверждается не сразу (упало раз в полном прогоне)
await pM.evaluate(() => window.sgPlayer.P.sendChat('acc:aA', 'от связиста'));
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'от связиста' && x.ch === 'acc:aD')))), 'мастерский телефон с персонажем: личное от персонажа, не «система»');
// П-39: второй телефон тем же персонажем — вход блокируется
const pY = await phone('Y');
await enter(pY, NET); await closeDlg(pY);
await enter(pY, '111111');
ok(await waitFor(async () => (await title(pY)) === 'ЭТОТ ПЕРСОНАЖ УЖЕ В СЕТИ'), 'второй вход Инженером: «этот персонаж уже в сети»');
ok(await pY.locator('#scr-login.on').count() === 1 && !(await pY.evaluate(() => window.sgPlayer.state().account)), 'второй телефон вернулся на экран входа');
await pY.close();
// П43: телефон мастера выходит из Связиста (дальше он — мастер без персонажа: «Старый пакет: Связист Тест» у поддельного
// телефона ниже, окно перехода главы не перекрывает пульт). До П43 это получалось само — гонкой с кнопкой «Сменить аккаунт».
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Сменить аккаунт' }).click();
ok(await waitFor(() => pM.evaluate(() => !window.sgPlayer.P.state.account)), 'телефон мастера вышел из Связиста');
// пульт: от имени Руководителя и от имени игрока
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
await pM.locator('#console.on').waitFor();
await pM.locator('.ctabs button', { hasText: 'ПЕРЕПИСКА' }).click();
await pM.fill('#clog-text', 'Говорит руководитель');
await pM.click('#clog-send');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Говорит руководитель' && x.ch === 'all' && x.from.name === 'Руководитель')))), 'пульт: в общий канал от «Руководителя»');
await pM.selectOption('#clog-as', 'aC');
await pM.fill('#clog-text', 'Я пилот, честно');
await pM.click('#clog-send');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Я пилот, честно' && x.ch === 'all' && x.from.name === 'Пилот Тест')))), 'пульт: от имени Пилота (входить в его аккаунт не нужно)');
ok(await waitFor(async () => (await pC.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Я пилот, честно' && x.own)))), 'у самого Пилота — как его сообщение');
await pM.selectOption('#clog-as', '@boss');
await pM.locator('.ccard', { hasText: 'СООБЩЕНИЕ' }).locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').check();
await pM.fill('#clog-text', 'Зайдите ко мне');
await pM.click('#clog-send');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Зайдите ко мне' && x.ch === 'acc:@boss')))), 'личное от Руководителя Медику');
await goTab(pB, 'chat');
ok(await pB.locator('.item.chan', { hasText: 'Руководитель' }).count() === 1, 'у Медика появился чат с Руководителем');
await pB.locator('.item.chan', { hasText: 'Руководитель' }).click();
await pB.fill('#chatview-input', 'Иду');
await pB.click('#chatview-go');
ok(await waitFor(async () => (await pM.locator('.clog .cl', { hasText: 'Иду' }).count()) === 1), 'ответ Руководителю виден мастеру');
await pB.locator('#chatview-back').click();
await pM.locator('.ccard', { hasText: 'СООБЩЕНИЕ' }).locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').uncheck();
// П-42: анонимно
await goTab(pA, 'chat');
await pA.locator('.item.chan', { hasText: 'Медик Тест' }).click();
ok(await pA.locator('#chatview-anon').isVisible() && await pA.locator('#chatview-delay').isVisible(), 'у Инженера кнопки «?» и «⏱»');
await pA.click('#chatview-anon');
await pA.locator('#chatview-input').pressSequentially('Я знаю твою тайну');  // fill() — это вставка, её чат не пускает
await pA.click('#chatview-go');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Я знаю твою тайну' && x.ch === 'anon' && !x.from.acc)))), 'анонимное: у Медика — в «НЕИЗВЕСТНЫЙ», без имени');
ok(await waitFor(async () => (await pM.locator('.clog .cl', { hasText: 'Я знаю твою тайну' }).locator('.sm', { hasText: 'Инженер Тест (анонимно)' }).count()) === 1), 'мастер видит настоящего отправителя');
ok(await pA.locator('#chatview-list .msg.own .mh', { hasText: 'ВЫ (АНОНИМНО)' }).count() === 1, 'у Инженера — «ВЫ (АНОНИМНО)»');
await goTab(pB, 'chat');
await pB.locator('.item.chan', { hasText: 'НЕИЗВЕСТНЫЙ' }).click();
ok(!(await pB.locator('#chatview-send').isVisible()), 'анониму не ответить');
await pB.screenshot({ path: `${shots}/net-3-anon.png` });
await pB.locator('#chatview-back').click();
ok(!(await pB.evaluate(() => { window.sgPlayer.P.openChan('all'); const r = document.getElementById('chatview-anon').hidden; window.sgPlayer.P.closeTop(); return !r; })), 'у Медика кнопки «?» нет');
// П-43: отложенно — через минуту; мастер видит и удаляет
await pA.click('#chatview-delay');
await pA.locator('#dlg .btn', { hasText: '1 мин' }).click();
ok(await waitFor(async () => (await pA.locator('#chatview-delay').textContent()) === '⏱1'), 'выбрана отправка через 1 минуту');
await pA.fill('#chatview-input', 'Через минуту');
await pA.click('#chatview-go');
ok(await waitFor(async () => (await pA.locator('#chatview-list .msg.own .mh', { hasText: '⏱' }).count()) === 1), 'у отправителя — время отправки ⏱');
await pA.screenshot({ path: `${shots}/net-3-later.png` });
ok(await waitFor(async () => (await pM.locator('#clog-later .cl', { hasText: 'Через минуту' }).count()) === 1), 'мастер видит отложенное');
await pM.screenshot({ path: `${shots}/net-3-console-chat.png` });
await pM.locator('#clog-later .cl', { hasText: 'Через минуту' }).locator('.btn', { hasText: 'Удалить' }).click();
await pM.locator('#dlg .btn', { hasText: 'Удалить' }).click();
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'Через минуту' && x.dropped)))), 'мастер удалил — телефон отправителя узнал');
ok(await pA.locator('#chatview-list .msg.own', { hasText: 'Через минуту' }).locator('.mh', { hasText: '⏱' }).count() === 1, 'у отправителя по-прежнему «⏱», как будто ещё уйдёт (Ч2 — б)');
ok(await waitFor(async () => (await pM.locator('#clog-later .cl').count()) === 0), 'список отложенных пуст');
// короткая задержка напрямую: доставка в срок
const atSoon = await pA.evaluate(() => window.sgPlayer.net.now() + 2500);
await pA.evaluate((t) => { const N = window.sgPlayer.net; N.msg(['acc:aB'], 'chat', { text: 'точно в срок' }, { at: t }); }, atSoon);
await sleep(800);
ok(!(await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'точно в срок'))), 'отложенное ещё не пришло');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'точно в срок' && x.ch === 'acc:aA'))), 5000), 'отложенное пришло в срок от Инженера');
// П-41: без вставки
await pA.locator('#chatview-input').focus();
await pA.evaluate(() => { const i = document.getElementById('chatview-input'); const dt = new DataTransfer(); dt.setData('text/plain', 'вставленный текст'); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
await pA.keyboard.insertText('длинная вставка из буфера клавиатуры');
ok((await pA.inputValue('#chatview-input')) === '', 'вставка в чат не проходит');
await pA.keyboard.type('руками');
ok((await pA.inputValue('#chatview-input')) === 'руками', 'набор вручную работает');
ok(await pA.evaluate(() => getComputedStyle(document.getElementById('chatview-list')).userSelect === 'none'), 'выделить и скопировать сообщения нельзя');
await pA.fill('#chatview-input', '');
await pA.locator('#chatview-back').click();

console.log('Уведомления и действия кодов');
await pM.locator('.ctabs button', { hasText: 'ПЕРЕПИСКА' }).click();
const notCard = pM.locator('.ccard', { hasText: 'УВЕДОМЛЕНИЕ' });
await notCard.locator('select').selectOption('n1');
await notCard.locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').check();
await notCard.locator('button', { hasText: 'Отправить' }).click();
ok(await waitFor(async () => (await title(pB)) === 'ПРОВЕРКА СВЯЗИ'), 'уведомление с пульта — Медику');
await sleep(300);
ok((await title(pA)) !== 'ПРОВЕРКА СВЯЗИ', 'Инженеру оно не пришло');
await closeDlg(pB);
await enter(pA, 'NOTE');
await closeDlg(pA);
ok(await waitFor(async () => (await title(pB)) === 'ДЛЯ МЕДИКА' || (await title(pB)) === 'НОВЫЕ ДАННЫЕ'), 'код Инженера → уведомление Медику');
await closeDlg(pB); await closeDlg(pB);
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('bs')))), 'код Инженера открыл блок Медику');

console.log('Авария');
await enter(pA, 'ALARM1');
ok(await waitFor(async () => (await pB.locator('body.alarm-on').count()) && (await pC.locator('#alarm.on').count())), 'код → аварийный режим у всех (красное, окно на весь экран)');
ok((await pC.locator('#alarm-title').textContent()) === 'РАЗГЕРМЕТИЗАЦИЯ', 'заголовок аварии из пакета');
await pB.screenshot({ path: `${shots}/net-4-alarm.png` });
await pC.click('#alarm-hide');
ok(await pC.locator('#banners .banner.warn').count() === 1, 'авария свёрнута в полосу сверху');
await enter(pC, 'ALOFF');
ok(await waitFor(async () => !(await pA.locator('body.alarm-on').count()) && !(await pB.locator('body.alarm-on').count())), 'код другого игрока выключил аварию у всех');
for (const p of [pA, pB, pC]) await closeDlg(p);

console.log('Ограниченные коды');
const [rA, rB] = await Promise.all([enter(pA, 'AMP1'), enter(pB, 'AMP1')]);
await sleep(600);
const tA = await title(pA), tB = await title(pB), xA = await text(pA), xB = await text(pB);
ok([tA, tB].filter((t) => t === 'ДОСТУП ОТКРЫТ').length === 1 && [xA, xB].includes('Ампула пуста'), 'ампула наперегонки: доза одному, второму «Ампула пуста» (' + tA + ' / ' + tB + ')');
ok(tA !== 'ДОСТУП ОТКРЫТ' || xA === 'Инженеру: прилив сил', 'особый ответ Инженеру');
await closeDlg(pA); await closeDlg(pB);
await enter(pA, 'BOX8');
await sleep(500);
ok((await text(pA)).includes('ОСТАЛОСЬ: 7'), 'ящик: первая доза, «ОСТАЛОСЬ: 7»');
await closeDlg(pA);
await enter(pA, 'BOX8');
await sleep(500);
ok((await text(pA)) === 'Вы уже получили свою дозу', 'ящик: второй раз тому же — «Вы уже получили свою дозу»');
await closeDlg(pA);

console.log('Две подписи');
await enter(pA, 'DOOR');
await sleep(500);
ok((await title(pA)) === 'НУЖНА ЕЩЁ ПОДПИСЬ', 'первая подпись: ждём вторую');
await closeDlg(pA);
await enter(pB, 'DOOR');
await sleep(500);
ok((await title(pB)) === 'ПОДТВЕРЖДЕНО' && (await text(pB)) === 'Дверь открыта', 'вторая подпись: код сработал');
ok(await waitFor(async () => (await title(pA)) === 'ПОДТВЕРЖДЕНО'), 'первый подписавший получил «ПОДТВЕРЖДЕНО»');
await closeDlg(pA); await closeDlg(pB);

console.log('Приборы');
// П46 (06, 832 (2)): папки «ПРИБОРЫ» нет — каждый прибор отдельным предметом ИНВ (data-sec = «app-<id>»)
const invApps = (p) => p.evaluate(() => window.sgPlayer.P.invItems().filter((k) => /^app-/.test(k)));
const openItem = async (p, name) => { await p.locator('#menu button[data-top=inv]').click(); await p.locator('#tab-menu.on .sec.inv-item', { hasText: name }).click(); };
ok((await invApps(pB)).length > 0 && !(await invApps(pA)).length, 'градусник есть у Медика, у Инженера приборов нет');
await openItem(pB, 'Градусник');
await pB.locator('#scanlay.on').waitFor();
ok((await pB.locator('#scanlay-title').textContent()) === 'ТЕРМОМЕТР ТМ-3' && await pB.locator('#scanlay input').count() === 0, 'прибор: только камера, без ручного ввода');
const scanB = (c) => pB.evaluate((x) => window.sgPlayer.P.scanCb()(x), c);
await pB.locator('#scanlay-btns .sl-pw').click();   // П55: камера — кнопкой «ВКЛ»
await scanB('BADGE-A');
ok((await title(pB)) === 'ТЕРМОМЕТР ТМ-3' && (await text(pB)) === '36,6 °C', 'градусник на бейдже: 36,6 °C');
await pB.screenshot({ path: `${shots}/net-5-thermo.png` });
await closeDlg(pB);
await scanB('BADGE-A');
ok((await text(pB)) === '37,2 °C', 'второе измерение: 37,2 °C');
await closeDlg(pB);
await scanB('BADGE-A');
ok((await text(pB)) === 'ПРИБОР ИСЧЕРПАН', 'одноразовый ресурс градусника исчерпан (2 измерения)');
await closeDlg(pB);
await pB.locator('#scanlay-back').click();
await enter(pB, 'BADGE-A');
ok((await text(pB)) === 'Инженер Тест', 'тот же бейдж обычным сканером — имя');
await closeDlg(pB);
await enter(pB, '7001');
ok((await title(pB)) === 'КОД НЕ РАСПОЗНАН', 'код открытия детектора у Медика — «не распознан»');
await closeDlg(pB);
await enter(pA, '7001');
ok(await waitFor(async () => (await title(pA)) === 'ДОСТУПЕН ПРИБОР'), 'Инженеру код открыл детектор лжи');
await closeDlg(pA);
await openItem(pA, 'Детектор лжи');
await pA.locator('#scanlay-btns .sl-pw').click();
const lie = new Set();
for (let i = 0; i < 8; i++) { await pA.evaluate(() => window.sgPlayer.P.scanCb()('BADGE-A')); lie.add(await text(pA)); await closeDlg(pA); }
ok(lie.has('ПРАВДА') && lie.has('ЛОЖЬ'), 'детектор лжи: случайно правда или ложь (' + [...lie].join(', ') + ')');
await pA.locator('#scanlay-back').click();

console.log('Цвета, снимок из чата, своя клавиатура');
const cssV = (p, n) => p.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), n);
ok(await cssV(pC, '--text') === '#ffb43a' && await cssV(pA, '--text') === '#4fd2ff' && await cssV(pB, '--text') === '#33ff66', 'цвета по умолчанию: Пилот — янтарный, Инженер — голубой, Медик — как у главы');
await pC.evaluate(() => window.sgPlayer.P.sendChat('all', 'пилот на связи'));
const got = (p, t) => p.evaluate((x) => (window.sgPlayer.P.mine().chat.filter((m) => m.text === x)[0] || {}).color || '', t);
ok(await waitFor(async () => (await got(pB, 'пилот на связи')) === '#ff66c4'), 'закреплённый цвет Пилота в чужом чате — розовый, хотя у него янтарный (П-51)');
await goTab(pB, 'chat');
await pB.locator('.item.chan', { hasText: 'ОБЩИЙ КАНАЛ' }).click();
ok(await pB.locator('#chatview-list .msg.tinted', { hasText: 'пилот на связи' }).locator('.mt').evaluate((e) => getComputedStyle(e).color) === 'rgb(255, 102, 196)', 'у Медика сообщение Пилота — розовым');
// своя клавиатура в чате (П-54): касание поля — клавиатура, ⏎ — отправить
await pB.locator('#chatview-input').click();
ok(await pB.locator('#chatview .kbd').isVisible() && (await pB.locator('#chatview-input').getAttribute('inputmode')) === 'none', 'чат: своя клавиатура, системная не открывается');
for (const k of ['д', 'а']) await pB.locator(`#chatview .kbd .k[data-k="${k}"]`).click();
ok((await pB.inputValue('#chatview-input')) === 'Да', 'набрано своей клавиатурой (заглавная в начале): ' + await pB.inputValue('#chatview-input'));
await pB.screenshot({ path: `${shots}/net-3b-kbd.png` });
await pB.locator('#chatview .kbd .k[data-k="⏎"]').click();
ok(await waitFor(async () => (await got(pC, 'Да')) === '' && (await pC.evaluate(() => window.sgPlayer.P.mine().chat.some((m) => m.text === 'Да')))), '⏎ отправил; у Медика цвет не закреплён — у других без цвета');
await pB.locator('#chatview .kbd .k[data-k="⌄"]').click();
ok(!(await pB.locator('#chatview .kbd').isVisible()), '⌄ убирает клавиатуру');
ok(await pB.locator('#chatview-list .msg.tinted', { hasText: 'Говорит руководитель' }).locator('.mt').evaluate((e) => getComputedStyle(e).color) === 'rgb(255, 255, 255)', 'Руководитель у всех — белым (настройка «Связь»)');
await pB.locator('#chatview-back').click();
await pA.evaluate(() => window.sgPlayer.P.sendChat('acc:aB', 'анонимно и без цвета', '', { anon: true }));
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((m) => m.text === 'анонимно и без цвета' && m.ch === 'anon' && !m.color)))), 'анонимное — без цвета отправителя (не выдаёт его)');
await pB.locator('.item.chan', { hasText: 'НЕИЗВЕСТНЫЙ' }).click();
ok(await pB.locator('#chatview-list .msg.inv', { hasText: 'анонимно и без цвета' }).count() === 1, 'анонимные у всех — чёрным (тёмный текст на светлой плашке)');
await pB.screenshot({ path: `${shots}/net-3c-anon-black.png` });
await pB.locator('#chatview-back').click();
// снимок прямо из чата (П-47), фронтальная камера (П-48), перекраска в закреплённый цвет
await goTab(pA, 'chat');
await pA.locator('.item.chan', { hasText: 'Медик Тест' }).click();
ok(await pA.locator('#chatview-cam').isVisible(), 'в чате Инженера кнопка ▣ (функция «Камера-улика»)');
await pA.locator('#chatview-cam').click();
await pA.locator('#camlay.on').waitFor();
await sleep(1200);
await pA.locator('#camlay-flip').click();
await sleep(800);
await pA.screenshot({ path: `${shots}/net-8b-chatcam.png` });
await pA.locator('#camlay-take').click();
ok(await pA.locator('#camlay.on').count() === 0 && await pA.locator('#chatview.on').count() === 1, 'мгновенный снимок: нажал — отправлено, снова чат');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((m) => m.ch === 'acc:aA' && m.photo)))), 'снимок из чата дошёл Медику');
ok(await pA.evaluate(() => window.sgPlayer.P.mine().photos[0].gray) === true, 'снимок хранится без оттенка, оттенок — при показе (П-49)');
const avgImg = (p, sel) => p.locator(sel).last().evaluate((im) => new Promise((ok) => {
  const go = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; const s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } ok(s.map((v) => Math.round(v / (d.length / 4)))); };
  setTimeout(go, 600);
}));
const avgA = await avgImg(pA, '#chatview-list .msg.own img');
ok(avgA[2] > avgA[0] * 1.6, 'у Инженера свой снимок — его голубым: ' + avgA.join(','));
await pA.locator('#chatview-back').click();
await goTab(pB, 'chat');
await pB.locator('.item.chan', { hasText: 'Инженер Тест' }).click();
const avgB = await avgImg(pB, '#chatview-list .msg img');
ok(avgB[1] > avgB[0] * 1.6 && avgB[1] > avgB[2] * 1.6, 'у Медика снимок Инженера — закреплённым зелёным: ' + avgB.join(','));
await pB.screenshot({ path: `${shots}/net-8c-photo-in-chat.png` });
await pB.locator('#chatview-back').click();
// мастер: предложить сменить цвет (П-53) и поставить цвет
await pM.locator('.ctabs button', { hasText: 'ЭФФЕКТЫ' }).click();
const cc = pM.locator('.ccard', { hasText: 'ЦВЕТ ИНТЕРФЕЙСА' });
await cc.locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').check();
await cc.locator('button', { hasText: 'Предложить сменить цвет' }).click();
ok(await waitFor(async () => (await title(pB)) === 'ХОТИТЕ СМЕНИТЬ ЦВЕТ?'), 'Медику: «Хотите сменить цвет?»');
ok(!(await title(pC)), 'Пилоту предложения нет');
await pB.screenshot({ path: `${shots}/net-9-offer.png` });
await pB.locator('#dlg .btn', { hasText: 'Да' }).click();
await pB.locator('#dlg.on .swatch[data-color=red]').click();
ok(await waitFor(async () => (await cssV(pB, '--text')) === '#ff5a4a'), 'Медик выбрал красный');
await cc.locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').uncheck();
await cc.locator('.cwho label', { hasText: 'Пилот Тест' }).locator('input').check();
await cc.locator('select').selectOption('violet');
await cc.locator('button', { hasText: 'Поставить' }).click();
ok(await waitFor(async () => (await cssV(pC, '--text')) === '#b58cff'), 'мастер поставил Пилоту фиолетовый');
await cc.locator('.cwho label', { hasText: 'Пилот Тест' }).locator('input').uncheck();
ok(!(await pB.locator('#bar-color').isVisible()), 'у Медика нет ◐');
await cc.locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').check();
await cc.locator('button', { hasText: '◐ Разрешить' }).click();
ok(await waitFor(async () => await pB.locator('#bar-color').isVisible()), 'мастер разрешил Медику менять цвет в любое время — ◐ в шапке');
await closeDlg(pB);
await cc.locator('.cwho label', { hasText: 'Медик Тест' }).locator('input').uncheck();
await pM.screenshot({ path: `${shots}/net-9b-console-color.png` });
await closeDlg(pB); await closeDlg(pC);

console.log('Сбои, функции, настройки');
await enter(pA, 'GL1');
await closeDlg(pA);
ok(await pA.locator('#app.gl-noise.gl-shift').count() === 1 && (await pA.locator('#glitchbar.on').textContent()).includes('ВСТРЯХНИТЕ'), 'сбой экрана: искажения и «встряхните телефон»');
await pA.screenshot({ path: `${shots}/net-6-glitch.png` });
await pA.evaluate(() => window.sgPlayer.P.shake());
ok(await pA.locator('#app.gl-noise').count() === 0, 'встряхнули — сбой прошёл');
await goTab(pC, 'notes');
ok((await pC.locator('#tab-off.on .big').textContent()) === 'ПОВРЕЖДЕНО', 'у Пилота «ЗАМЕТКИ» повреждены');
await enter(pC, 'REP');
await closeDlg(pC);
await goTab(pC, 'notes');
ok(await pC.locator('#tab-notes.on').count() === 1, 'код ремонта включил функцию');
await goTab(pC, 'data');
await enter(pA, '0000');
ok(await waitFor(async () => (await pA.locator('#setwin.on .tab-title').count()) === 1), 'код 0000 — настройки игрока (П39 — окно, как первый вход)');
await pA.locator('#setwin.on [data-set=mute] [data-v=off]').click();
ok(await pA.evaluate(() => window.sgPlayer.state().mute === true), 'звуки интерфейса выключены игроком');
await pA.locator('#setwin-close').click();

console.log('Глава всем, отсчёт, голосование, правило');
await goTab(pA, 'data');
await pA.locator('.item', { hasText: 'Чужой язык' }).click();
const garbled = await pA.locator('#view-body .garbled').count();
await pA.locator('#view-back').click();
ok(garbled === 1, 'искажённый текст: до главы 2 текст искажён');
await pM.locator('.ctabs button', { hasText: 'ГЛАВА' }).click();
await pM.locator('.ccard', { hasText: 'ГЛАВА ДЛЯ ВСЕХ' }).locator('select').selectOption('2');
await pM.locator('.ccard', { hasText: 'ГЛАВА ДЛЯ ВСЕХ' }).locator('button', { hasText: 'Перевести' }).click();
await pM.locator('#dlg .btn', { hasText: 'Да' }).click();
ok(await waitFor(async () => (await pA.locator('#bar-chap').textContent()) === 'Глава 2' && (await pC.locator('#bar-chap').textContent()) === 'Глава 2'), 'пульт: глава 2 на всех телефонах');
for (const p of [pA, pB, pC]) await closeDlg(p);
ok(await cssV(pA, '--text') === '#33ff66' && await cssV(pB, '--text') === '#33ff66' && await cssV(pC, '--text') === '#33ff66', 'глава 2: цвет главы для всех — зелёный перебил выбор');
ok(!(await pB.locator('#bar-color').isVisible()), 'в главе с общим цветом ◐ нет (разрешение мастера было до конца главы 1)');
// «расшифровка» (П-56): сообщение приходит из 0 и 1, буквы проступают
await goTab(pB, 'chat');
await pB.locator('.item.chan', { hasText: 'ОБЩИЙ КАНАЛ' }).click();
await pC.evaluate(() => window.sgPlayer.P.sendChat('all', 'шифр прошёл'));
await pB.locator('#chatview-list .msg', { hasText: /^.*$/ }).last().waitFor();
ok(await waitFor(async () => (await pB.locator('#chatview-list .mt.enc').count()) === 1), 'сообщение пришло зашифрованным');
const encText = await pB.locator('#chatview-list .mt.enc').textContent();
ok(/^[01ш-я ]+$/i.test(encText) && encText.length === 'шифр прошёл'.length, 'вместо текста — 0 и 1: ' + encText);
await pB.screenshot({ path: `${shots}/net-7b-decode.png` });
ok(await waitFor(async () => (await pB.locator('#chatview-list .mt:not(.enc)', { hasText: 'шифр прошёл' }).count()) === 1, 6000), 'через 3 с — расшифровано');
await pB.locator('#chatview-back').click();
await pB.locator('.item.chan', { hasText: 'ОБЩИЙ КАНАЛ' }).click();
ok(await pB.locator('#chatview-list .mt.enc').count() === 0, 'расшифрованное больше не шифруется');
await pB.locator('#chatview-back').click();
await goTab(pB, 'data');
await pA.locator('.item', { hasText: 'Чужой язык' }).click();
ok((await pA.locator('#view-body').textContent()).includes('ПРАВДА ОТКРЫТА'), 'с главы 2 текст читается');
await pA.locator('#view-back').click();
const cd = pM.locator('.ccard', { hasText: 'ОБРАТНЫЙ ОТСЧЁТ' });
await cd.locator('input[type=number]').fill('2');
await cd.locator('input[type=text]').fill('ДО ОТКАЗА РЕАКТОРА');
await cd.locator('button', { hasText: 'Запустить' }).click();
ok(await waitFor(async () => /^1:5\d$|^2:00$/.test((await pB.locator('#banners .cd .v').textContent().catch(() => '')) || '')), 'обратный отсчёт у игроков: ' + await pB.locator('#banners .cd .v').textContent().catch(() => '—'));
await pM.locator('.ccard', { hasText: 'ГОЛОСОВАНИЕ' }).locator('button', { hasText: 'Начать сейчас' }).click();
ok(await waitFor(async () => (await pA.locator('#banners .vote').count()) === 1), 'голосование: полоса у игроков');
await pA.screenshot({ path: `${shots}/net-7-vote.png` });
for (const p of [pA, pB]) {
  await p.locator('#banners .vote').click();
  await p.locator('#dlg .btn', { hasText: 'Альбом 2' }).click();
}
ok(await waitFor(async () => (await title(pA)) === 'ИТОГ ГОЛОСОВАНИЯ', 9000) && (await text(pA)).includes('Выбрано: Альбом 2'), 'итог голосования: Альбом 2');
await closeDlg(pA); await closeDlg(pB); await closeDlg(pC);
const term = new WebSocket('ws://127.0.0.1:' + PORT);
await new Promise((r) => { term.onopen = r; });
term.send(JSON.stringify({ t: 'hello', role: 'terminal', dev: 'T1', name: 'Терминал' }));
await sleep(200);
term.send(JSON.stringify({ t: 'msg', id: 'ev1', to: ['role:master'], kind: 'event', body: { name: 'breach' } }));
ok(await waitFor(async () => (await title(pC)) === 'ПРОБОЙ'), 'событие терминала → правило центра → уведомление всем');
await closeDlg(pA); await closeDlg(pB); await closeDlg(pC);
// П23 (П-81): «кому: №1» — телефон узнаёт свой номер сам (до П23 центр доставлял, а телефон молча пропускал)
term.send(JSON.stringify({ t: 'msg', id: 'num1', to: ['num:1'], kind: 'notify', body: { title: 'ТОЛЬКО №1', text: 'сотруднику №1' } }));
ok(await waitFor(async () => (await title(pA)) === 'ТОЛЬКО №1'), 'терминал «кому: №1» → уведомление у сотрудника №1 (телефон узнал свой номер)');
await sleep(600);
ok((await title(pB)) !== 'ТОЛЬКО №1' && (await title(pC)) !== 'ТОЛЬКО №1', '«кому: №1» — у других телефонов нет');
await closeDlg(pA);

console.log('Общие переменные (П13, Т4-3)');
const tState = {};
term.onmessage = (e) => { const o = JSON.parse(e.data); if (o.t === 'state') tState[o.key] = o.value; };
await goTab(pA, 'data');
await pA.locator('.item', { hasText: 'Реактор' }).click();
ok((await pA.locator('#view-body').textContent()).includes('Энергия: 5 · шлюз: нет'), 'блок: {{power}} и {{open}} — начальные значения из пакета (5, «нет»)');
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 7 }));
term.send(JSON.stringify({ t: 'set', key: 'var:open', value: true }));
ok(await waitFor(async () => (await pA.locator('#view-body').textContent()).includes('Энергия: 7 · шлюз: да')), 'терминал записал 7 и «да» — открытый блок обновился сам');
ok(await waitFor(async () => (await pA.locator('#bar-vars .hv[data-var=power] .cells i.on').count()) === 7), 'шапка (П14): квадратики энергии обновились сами — 7 из 10');
// П19 (замечание 5): компактная шапка, в ней не больше 4 показателей, пятый — в окне по нажатию
ok(await pA.locator('#bar.bar-compact').count() === 1 && await pA.locator('#bar-vars .hv:not(.hv-more)').count() === 4 && (await pA.locator('#bar-vars .hv-more').textContent()) === '+1', 'шапка «компактно»: 4 показателя и «+1»');
const barH = await pA.evaluate(() => { const b = document.getElementById('bar'); const c = b.getBoundingClientRect().height; b.classList.remove('bar-compact'); const n = b.getBoundingClientRect().height;
  b.classList.add('bar-large'); const l = b.getBoundingClientRect().height; b.classList.remove('bar-large'); b.classList.add('bar-compact'); return [c, n, l].map(Math.round); });
ok(barH[0] < barH[1] && barH[1] < barH[2], 'высота шапки: компактно < обычно < крупно: ' + barH.join(' < '));
for (let i = 0; i < 20 && await pA.locator('#dlg.on').count(); i++) { await closeDlg(pA); await sleep(100); }
await pA.locator('#bar-vars .hv-more').dispatchEvent('click');
ok(/ВСТРЯХ\./.test(await pA.locator('#dlg.on .dlg-text').textContent()), '«+1» — окно-сводка со всеми показателями, и с пятым');
await closeDlg(pA);
await pA.screenshot({ path: `${shots}/net-7c-shared.png` });
await pA.locator('#view-back').click();
await enter(pB, 'POW+');
ok(await waitFor(async () => tState['var:power'] === 8), 'код телефона «+1» → центр: 8, терминал получил');
ok(await waitFor(async () => (await title(pC)) === 'ЭНЕРГИЯ НОРМА') && (await text(pC)).includes('Теперь 8'), 'правило «энергия ≥ 8» → уведомление всем, в тексте {{power}} = 8');
for (const p of [pA, pB, pC, pM]) await closeDlg(p);
await pM.locator('.ctabs button', { hasText: 'ПЕРЕМЕННЫЕ' }).click();
const sv = pM.locator('.ccard', { hasText: 'ОБЩИЕ ПЕРЕМЕННЫЕ' });
ok(await waitFor(async () => (await sv.textContent()).includes('Энергия ($power): 8')), 'пульт: общие переменные со значениями');
await sv.locator('.shared-var', { hasText: 'power' }).locator('button', { hasText: '−1' }).click();
ok(await waitFor(async () => tState['var:power'] === 7), 'пульт «−1» → 7 у терминала');
await enter(pA, 'POWQ');
ok((await text(pA)).includes('Сейчас 7'), 'ответ кода: {{power}} = 7');
await closeDlg(pA);
// Т4-5 А (П14): код с условием «когда» по общим переменным
await enter(pA, 'GATE');
ok((await title(pA)) === 'НЕТ ДОСТУПА' && (await text(pA)) === 'Энергия: нужно не меньше 8, сейчас 7', 'код «когда энергия ≥ 8 и шлюз = да»: при 7 — «нет доступа» и причина (П15): ' + (await text(pA)));
await closeDlg(pA);
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 9 }));
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.state().vars.power)) === 9), 'терминал записал 9');
await waitFor(async () => (await title(pA)) === 'ЭНЕРГИЯ НОРМА', 3000);   // правило «≥ 8» снова стало верным
await sleep(300);
for (const p of [pA, pB, pC, pM]) await closeDlg(p);
await enter(pA, 'GATE');
ok((await text(pA)) === 'Шлюз открыт', 'при 9 и «да» — код срабатывает');
await closeDlg(pA);
term.send(JSON.stringify({ t: 'set', key: 'var:open', value: false }));
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.state().vars.open)) === false), 'терминал записал «нет»');
await enter(pA, 'GATE');
ok((await title(pA)) === 'НЕТ ДОСТУПА' && (await text(pA)) === 'Шлюз открыт: нужно равно да, сейчас нет', 'шлюз «нет» — снова «нет доступа», причина — шлюз (условия — все сразу)');
await closeDlg(pA);
// П15: шлюз кодом, предел энергии и правило «упёрлась в предел», перегрузка шкалы, режимы отказа
await enter(pB, 'OPEN');
ok(await waitFor(async () => tState['var:open'] === true), 'код OPEN → шлюз «да» у терминала');
await closeDlg(pB);
await enter(pA, 'GATE');
ok((await text(pA)) === 'Шлюз открыт', 'после OPEN — GATE срабатывает');
await closeDlg(pA);
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 10 }));
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.state().vars.power)) === 10), 'энергия 10');
await enter(pB, 'POW+');
ok(await waitFor(async () => (await title(pC)) === 'РЕАКТОР ЗАРЯЖЕН ПОЛНОСТЬЮ') && (await text(pC)).includes('Энергия 10 из 10'), '10 + 1 — предел: «реактор заряжен полностью» у всех, энергия осталась 10');
ok(await waitFor(async () => tState['var:power'] === 10 && (await pA.locator('#bar-vars .hv[data-var=power] .cells i.on').count()) === 10), 'терминал и шапка — 10: ' + tState['var:power']);
for (const p of [pA, pB, pC, pM]) await closeDlg(p);
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 25 }));
await sleep(400);
ok(tState['var:power'] === 10, 'терминал записал 25 — центр оставил 10');
for (const p of [pA, pB, pC, pM]) await closeDlg(p);
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 2 }));
ok(await waitFor(async () => (await pA.locator('#bar-vars .hv-low[data-var=power]').count()) === 1), 'энергия 2 < 3 — шкала тревожным цветом и мигает (Т6-4 Б)');
ok(await pA.locator('#bar-vars .hv[data-var=heat].hv-bar.hv-fit .cells i').count() === 30, 'нагрев — 30 черточек по ширине экрана');
await enter(pA, 'HEAT+'); await closeDlg(pA);
await enter(pA, 'HEAT+'); await closeDlg(pA);
await enter(pA, 'HEAT+'); await closeDlg(pA);
ok(await waitFor(async () => (await pA.locator('#bar-vars .hv[data-var=heat].hv-over .cells i.ov').count()) === 3), 'нагрев 33 > 30 — перегрузка: сбоят 3 черточки (на сколько превышено, П16)');
// П16: слои перезаполнения шкалы «ЗАРЯД»
const chg = (p) => p.evaluate(() => { const e = document.querySelector('#bar-vars .hv[data-var=charge]'); const c = [...e.querySelectorAll('.cells i')];
  return { layer: e.getAttribute('data-layer'), on: c.filter((i) => i.classList.contains('on')).length, ov: c.filter((i) => i.classList.contains('ov')).length,
    amber: c.filter((i) => /255, 170, 0/.test(getComputedStyle(i).backgroundColor)).length, glow: c.filter((i) => i.classList.contains('gw')).length,
    l: c.map((i) => i.getAttribute('data-l') || '-').join('') }; });
for (let k = 0; k < 3; k++) { await enter(pA, 'CHG+'); await closeDlg(pA); }
ok(await waitFor(async () => { const x = await chg(pA); return x.layer === '2' && x.on === 10 && x.amber === 5; }), 'заряд 15: слой 2 — 5 делений янтарные, остальные — полные первого слоя');
await enter(pA, 'CHG+'); await closeDlg(pA); await enter(pA, 'CHG+'); await closeDlg(pA);
ok(await waitFor(async () => { const x = await chg(pA); return x.layer === '3' && x.ov === 5 && x.amber === 10; }), 'заряд 25: слой 3 — 5 делений сбоят поверх янтарных');
for (let k = 0; k < 4; k++) { await enter(pA, 'CHG+'); await closeDlg(pA); }
ok(await waitFor(async () => { const x = await chg(pA); return x.layer === '4' && x.glow === 10; }), 'заряд 45 → 40 (предел по слоям 10 × 4): последний слой — свечение у всех');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.state.vars.charge)) === 40), 'центр не дал подняться выше 40 (у второго телефона 40)');
await pA.screenshot({ path: `${shots}/net-7e-p16-layers.png` });
await enter(pA, 'CHG0'); await closeDlg(pA);
await pA.screenshot({ path: `${shots}/net-7d-p15-header.png` });
await enter(pA, 'CORE');
ok((await title(pA)) === 'КОД ПОКА НЕ АКТИВЕН' && (await text(pA)).includes('Нагрев 33'), 'режим «пока не активен» (Т6-7 Б)');
await closeDlg(pA);
await enter(pA, 'HIDDEN');
ok((await title(pA)) === 'КОД НЕ РАСПОЗНАН', 'режим «как неверный код»');
await closeDlg(pA);
await enter(pA, 'HEAT0'); await closeDlg(pA);
term.send(JSON.stringify({ t: 'set', key: 'var:power', value: 9 }));
await sleep(300);
for (const p of [pA, pB, pC, pM]) await closeDlg(p);
term.close();

console.log('Голос');
await closeDlg(pA); await closeDlg(pB); await closeDlg(pC);
const voiceBtn = (p) => p.locator('#bar-voice:not([hidden])').count();
ok(!(await voiceBtn(pA)) && !(await voiceBtn(pB)) && await voiceBtn(pC), '🎙 в шапке только «по кнопке»; в фоновых режимах не видно (П9, 13Б)');
ok(await pC.locator('#bar-voice.on').count() === 0, '🎙 «по кнопке» тусклая, пока не нажата');
const say = (p, t, bg = true) => p.evaluate(([t, bg]) => { const r = window.sgPlayer.P.voiceHeard(t, bg); return r ? (r.code || r.digits || (r.cool ? 'cool' : '')) : null; }, [t, bg]);
const blocked = (p) => p.evaluate(() => window.sgPlayer.P.activeGlitches().some((a) => a.g.id === 'gV'));
const fixedDlg = async (p) => (await waitFor(async () => (await title(p)) === 'СИСТЕМА ВОССТАНОВЛЕНА')) && (await closeDlg(p), true);
await say(pB, 'Императив, блок!');
ok(await waitFor(() => blocked(pB)) && (await title(pB)) === 'Сбой системы', 'Медик сказал «императив блок» → сбой системы на своём телефоне');
await pB.screenshot({ path: `${shots}/net-9-voice-block.png` });
await closeDlg(pB);
ok((await pB.locator('#glitchbar').textContent()).includes('НУЖЕН КОД РЕМОНТА'), 'сбой держится, в полосе — «нужен код ремонта»');
await enter(pB, 'слава лидеру');
ok(await fixedDlg(pB) && !(await blocked(pB)), 'напечатал «слава лидеру» (буквы, пробел) — сбой снят');
await say(pB, 'императив блок');
await waitFor(() => blocked(pB)); await closeDlg(pB);
await say(pB, 'слава лидеру');
ok(await fixedDlg(pB) && !(await blocked(pB)), 'сказал «слава лидеру» — сбой снят');
ok((await say(pB, 'императив блок второй')) === 'kV1' && (await waitFor(() => blocked(pB))), 'чужая ключевая фраза у Медика не срабатывает (сработала только короткая «императив блок»)');
await closeDlg(pB);
await say(pB, 'слава лидеру'); await fixedDlg(pB);
ok((await say(pA, 'императив блок второй')) === 'kV3', 'Инженер (ключевой телефон): «императив блок второй»');
ok(await waitFor(() => blocked(pB)) && !(await blocked(pA)), 'через центр: сбой у Медика, у Инженера — нет');
await closeDlg(pB);
await say(pA, 'слава лидеру второй');
ok(await fixedDlg(pB) && !(await blocked(pB)), '«слава лидеру второй» — Медик разблокирован удалённо');
await say(pA, 'императив блок оба');
ok(await waitFor(async () => (await blocked(pA)) && (await blocked(pB))), '«императив блок оба» — заблокированы оба телефона');
await closeDlg(pA); await closeDlg(pB);
await say(pA, 'слава лидеру оба');
ok(await fixedDlg(pA) && await fixedDlg(pB) && !(await blocked(pA)) && !(await blocked(pB)), '«слава лидеру оба» — оба разблокированы');
// фраза для терминала (П-60): слышит любой телефон с голосом, молча передаёт терминалу, один раз
const tv = new WebSocket('ws://127.0.0.1:' + PORT), tvGot = [];
tv.onmessage = (e) => tvGot.push(JSON.parse(e.data));
await new Promise((r) => { tv.onopen = r; });
tv.send(JSON.stringify({ t: 'hello', role: 'terminal', dev: 'T2', name: 'Терминал' }));
await sleep(300);
await Promise.all([say(pA, 'сигнал терминалу'), say(pB, 'сигнал терминалу')]);
ok(await waitFor(() => tvGot.some((o) => o.t === 'msg' && o.kind === 'code' && o.body.phrase === 'сигнал терминалу' && o.body.voice)), 'фраза для терминала: терминал получил «услышано»');
await sleep(1200);
ok(tvGot.filter((o) => o.t === 'msg' && o.kind === 'code' && o.body.phrase === 'сигнал терминалу').length === 1, 'два телефона расслышали — терминал получил один раз');
ok(!(await pA.locator('#dlg.on').count()) && !(await pB.locator('#dlg.on').count()), 'на телефонах ничего не видно');
await Promise.all([say(pA, 'внимание экипаж'), say(pC, 'внимание экипаж')]);
await sleep(1500);
const firstA = (await title(pA)) === 'ВНИМАНИЕ ЭКИПАЖ', firstC = (await title(pC)) === 'ВНИМАНИЕ ЭКИПАЖ';
ok(firstA !== firstC, 'предел 1: фраза расслышана двумя телефонами, сработала только на одном (' + (firstA ? 'Инженер' : 'Пилот') + ')');
await closeDlg(pA); await closeDlg(pC);
await say(firstA ? pA : pC, 'внимание экипаж');
await sleep(1200);
ok((await title(firstA ? pA : pC)) !== 'ВНИМАНИЕ ЭКИПАЖ', 'пауза 60 с: второй раз фраза молчит');
ok((await say(pA, 'четыре два четыре два')) === '4242' && (await text(pA)) === 'ГОЛОС: КОД ПРИНЯТ', 'цифры голосом в фоне: «четыре два четыре два» → код 4242');
ok(await waitFor(() => tvGot.some((o) => o.t === 'msg' && o.kind === 'code' && o.body.code === '4242' && o.body.num === '1')), 'терминал узнал: код 4242 введён на телефоне сотрудника №1');
tv.close();
await closeDlg(pA);
await say(pA, 'девять девять');
await sleep(300);
ok(!(await pA.locator('#dlg.on').count()), 'неверные цифры в фоне — молча');
await say(pC, 'девять девять', false);
ok((await title(pC)) === 'КОД НЕ РАСПОЗНАН', 'по кнопке неверные цифры — «неверный код», как набранный');
await closeDlg(pC);
await pC.locator('#bar-voice').click();
ok((await title(pC)) === 'ГОЛОС (ПРОБА)', 'браузер: 🎙 по кнопке — проба (фраза текстом)');
await pC.fill('#voice-say', 'императив блок');
await pC.locator('#dlg .btn', { hasText: 'Сказать' }).click();
ok(await waitFor(() => blocked(pC)), 'проба: Пилот «сказал» фразу — сбой');
await closeDlg(pC);
await say(pC, 'слава лидеру'); await fixedDlg(pC);

console.log('События телефона (П16, основа 2)');
for (const p of [pA, pB, pC]) await closeDlg(p);
const shakesOf = (p) => p.evaluate(() => window.SGNet.state['var:shakes']);
const motion = (p, z, n = 1) => p.evaluate(([z, n]) => { for (let i = 0; i < n; i++) window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0, y: 0, z } })); }, [z, n]);
const sh0 = (await shakesOf(pB)) || 0;   // P.shake() раньше в проверке сбоев — уже было встряхивание
for (let k = 0; k < 3; k++) { await motion(pA, 40); await sleep(200); }
ok(await waitFor(async () => (await shakesOf(pB)) === sh0 + 1), 'встряхнули телефон Инженера — правило «на телефоне»: общая переменная +1 (видно у всех)');
await motion(pB, 40); await sleep(200); await motion(pB, 40); await sleep(200); await motion(pB, 40);
await sleep(500);
ok((await shakesOf(pB)) === sh0 + 1, 'у Медика правило не действует («на чьих телефонах» — Инженер)');
await motion(pA, -9.8);
await sleep(300);
await motion(pA, -9.8);
ok(await waitFor(async () => (await pA.locator('#flash[data-n="2"]').count()) === 1, 3000), 'положили экраном вниз — вспышка 2 раза (в браузере — экраном)');
await motion(pA, 9.8); await sleep(1000); await motion(pA, -9.8); await sleep(1200);
ok(await pA.evaluate(() => window.sgPlayer.P.phoneEvent('facedown')) === 0, 'пауза 5 с: снова экраном вниз — не срабатывает');
const hide = (p, v) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
await hide(pA, true); await sleep(600); await hide(pA, false);
await sleep(600);
ok((await title(pB)) !== 'ИНЖЕНЕР НЕ СМОТРЕЛ', 'экран заблокирован 0,6 с — меньше 2 с, молчит');
await hide(pA, true); await sleep(2300); await hide(pA, false);
ok(await waitFor(async () => (await title(pB)) === 'ИНЖЕНЕР НЕ СМОТРЕЛ'), 'экран Инженера был заблокирован дольше 2 с — уведомление Медику через центр');
ok(await waitFor(async () => (await pB.locator('#flash[data-n="4"]').count()) === 1, 3000), 'и вспышка у Медика (действие «другим» через центр)');
await closeDlg(pB);
await pA.evaluate(() => window.sgPlayer.P.hook('photo', 'x'));
ok(await waitFor(async () => (await shakesOf(pB)) === 100), 'сделан снимок — правило «снимок»');
await enter(pA, 'CHG0'); await closeDlg(pA);
// П17 (Т8-6 Б): Пилот свернул приложение — «не в приложении дольше 10 с» (повтор — через 10 с); «только при выключенном экране»
await closeDlg(pB);
await hide(pC, true);
ok(!(await waitFor(async () => (await title(pB)) === 'ПИЛОТ НЕ В ПРИЛОЖЕНИИ', 8000)), 'свернул 8 с — ещё нет');
ok(await waitFor(async () => (await title(pB)) === 'ПИЛОТ НЕ В ПРИЛОЖЕНИИ', 4000), 'Пилот не в приложении дольше 10 с — уведомление Медику');
await closeDlg(pB);
ok(await waitFor(async () => (await title(pB)) === 'ПИЛОТ НЕ В ПРИЛОЖЕНИИ', 12000), 'всё ещё не в приложении — снова через 10 с');
await closeDlg(pB);
ok(await pC.evaluate(() => window.sgPlayer.P.phoneEvent('shake')) === 1, 'экран «выключен» — правило «только при выключенном экране» сработало');
ok(await waitFor(async () => (await shakesOf(pB)) === 110), 'встряхнули в кармане: +10');
await hide(pC, false);
await sleep(11000);
ok((await title(pB)) !== 'ПИЛОТ НЕ В ПРИЛОЖЕНИИ', 'вернулся в приложение — больше не напоминает');
ok(await pC.evaluate(() => window.sgPlayer.P.phoneEvent('shake')) === 0, 'при включённом экране правило «только при выключенном» молчит');
const pcfg = await pA.evaluate(() => window.SG.phoneConfig(window.sgPlayer.P.game, { account: 'aA', chapter: 1 }));
ok(pcfg.rules.map((r) => r.id).join() === 'r4,r5,r6' && pcfg.rules[2].local.length === 0 && pcfg.rules[2].net.length === 2 && pcfg.rules[0].local[0].kind === 'beep',
  'настройка для службы Android: правила Инженера без снимка, сообщения центру и что сделать на телефоне');

console.log('ТЕЛЕФОНЫ и проба голоса (П16, основа 1)');
for (const p of [pA, pB, pC]) await closeDlg(p);
// «телефон» со старым пакетом и низким зарядом — прямое подключение к центру
const old = new WebSocket('ws://127.0.0.1:' + PORT);
await new Promise((r) => { old.onopen = r; });
old.send(JSON.stringify({ t: 'hello', role: 'phone', dev: 'dOld', acc: 'aD', name: 'Связист Тест', pack: { t: 'СЕТЬ-ТЕСТ', v: 2 }, vmode: 'off' }));
await sleep(200);
old.send(JSON.stringify({ t: 'stat', bat: { l: 12, c: false }, voice: { mode: 'off', on: false }, apk: '0.1.99' }));
await pM.evaluate(() => window.sgPlayer.P.console());
await pM.locator('#console.on').waitFor();
await pM.locator('#console-tabs button', { hasText: 'ТЕЛЕФОНЫ' }).click();
for (const p of [pA, pB, pC]) await p.evaluate(() => window.sgPlayer.P.sendStat());
const row = (dev) => pM.locator('.phone-row[data-dev=' + dev + ']').textContent().catch(() => '');
const devA = await pA.evaluate(() => window.sgPlayer.P.state.dev);
ok(await waitFor(async () => /Инженер Тест/.test(await row(devA)) && /пакет v3/.test(await row(devA)) && /всегда в фоне/.test(await row(devA)) && /связь: сейчас/.test(await row(devA))),
  'ТЕЛЕФОНЫ: строка Инженера — пакет v3, голос «всегда в фоне», связь сейчас: ' + await row(devA));
ok(await waitFor(async () => /пакет v2 — СТАРЫЙ/.test(await row('dOld')) && /🔋 12 %/.test(await row('dOld')) && /0\.1\.99/.test(await row('dOld'))), 'старый пакет (v2) и заряд 12 % видны: ' + await row('dOld'));
// П19 (замечание 3): мастерский телефон в списке и в счёте, персонажи отдельно
const devM = await pM.evaluate(() => window.sgPlayer.P.state.dev);
ok(/ЭТОТ ТЕЛЕФОН · МАСТЕР/.test(await row(devM)), 'ТЕЛЕФОНЫ: в списке и этот (мастерский) телефон: ' + await row(devM));
const cnt = await pM.evaluate(() => window.sgPlayer.P.netCount(window.sgPlayer.P.peerList()));
ok(/телефонов в сети: \d+ из \d+ \(с этим\) · персонажей: \d+ из \d+/.test(cnt) && !/: 0 из 0/.test(cnt), 'счёт: телефонов (с этим) и персонажей отдельно: ' + cnt);
const solo = await pM.evaluate((d) => window.sgPlayer.P.netCount([{ dev: d, role: 'master', online: true }]), devM);
ok(/^телефонов в сети: 1 из 1 \(с этим\) · персонажей: 0 из 0/.test(solo), 'в сети только мастер — понятно: ' + solo);
const warnT = await pM.locator('.ph-warn').textContent().catch(() => '');
ok(/Старый или другой пакет: Связист Тест/.test(warnT) && /Заряд меньше 20 %: Связист Тест/.test(warnT), 'предупреждения: старый пакет, низкий заряд');
await pM.locator('.ccard', { hasText: 'ПРОБА ГОЛОСА' }).locator('button', { hasText: 'Начать пробу' }).click();
ok(await waitFor(() => pA.evaluate(() => !!(window.SGNet.state.probe && window.SGNet.state.probe.on))), 'проба голоса включена у телефонов (состояние центра «probe»)');
ok((await say(pA, 'зелёный апельсин лежит в траве и готовится быть съеденным мной сегодня')) === 'kP3' && (await text(pA)) === 'ПАРОЛЬ 3 (11 слов)', 'пароль 11 слов — длинный, а не «апельсин» внутри');
await closeDlg(pA);
ok((await say(pB, 'ну зелёный апельсин лежит в траве вот')) === 'kP2', 'пароль 5 слов посреди речи');
await closeDlg(pB);
ok((await say(pA, 'апельсин')) === 'kP1', 'пароль 1 слово');
await closeDlg(pA);
await say(pC, 'просто разговор рядом');
const hl = () => pM.locator('.heard-log .hl').allTextContents();
ok(await waitFor(async () => { const l = await hl(); return l.length === 4 && l.some((x) => /разговор рядом» → не фраза/.test(x)) && l.some((x) => /апельсин лежит в траве и готовится быть съеденным мной сегодня» → сработала/.test(x)); }),
  'на пульте — всё услышанное с каждого телефона (и не-фразы): ' + (await hl()).length);
ok(await waitFor(async () => /последнее: «апельсин» → сработала: апельсин/.test(await row(devA))), 'в строке телефона — последняя фраза');
await pM.locator('.ccard', { hasText: 'ПРОБА ГОЛОСА' }).locator('select').selectOption(devA);
ok((await hl()).length === 2, 'фильтр по телефону: 2 строки Инженера');
await pM.screenshot({ path: `${shots}/net-7f-p16-phones.png`, fullPage: true });
await pM.locator('.ccard', { hasText: 'ПРОБА ГОЛОСА' }).locator('label', { hasText: 'Свободное' }).locator('input').check();
ok(await waitFor(() => pA.evaluate(() => !!(window.SGNet.state.probe && window.SGNet.state.probe.free))), 'свободное распознавание включено с пульта');
await say(pA, 'синий ключ'); await closeDlg(pA);
ok(await waitFor(async () => (await hl()).some((x) => /своб\./.test(x) && /синий ключ/.test(x))), 'строка свободного распознавания помечена');
await pM.locator('.ccard', { hasText: 'ПРОБА ГОЛОСА' }).locator('button', { hasText: 'Остановить пробу' }).click();
ok(await waitFor(() => pA.evaluate(() => !window.SGNet.state.probe)), 'проба остановлена');
const n0 = (await hl()).length;
await say(pA, 'капитан'); await closeDlg(pA);
await sleep(500);
ok((await hl()).length === n0, 'после остановки пробы услышанное на пульт не идёт');
old.close();
await pM.evaluate(() => window.sgPlayer.P.closeTop());

console.log('Без связи');
center.kill();
ok(await waitFor(async () => !(await pA.locator('#bar-net.up').count()), 8000), 'центр выключен — ○ в шапке');
await enter(pA, 'BOX8');
await sleep(300);
ok((await title(pA)) === 'НЕТ СВЯЗИ С ЦЕНТРОМ — ПОВТОРИТЕ', 'ограниченный код без связи: «нет связи, повторите»');
await closeDlg(pA);
await enter(pA, 'BADGE-A');
ok((await text(pA)) === 'Инженер Тест', 'обычный код без связи работает');
await closeDlg(pA);
await pA.evaluate(() => window.sgPlayer.P.sendChat('all', 'пока нет связи'));
center = await startCenter(PORT, centerFile);
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'пока нет связи'))), 30000), 'связь вернулась — сообщение из очереди дошло');

console.log('Передача блока, заметки, камера');
await pA.locator('.item', { hasText: 'Схема для передачи' }).click();
await pA.locator('#view-body .btn', { hasText: 'ПЕРЕДАТЬ' }).click();
ok(await pA.locator('#dlg.on canvas.qr-show').count() === 1, 'QR передачи блока на экране');
await closeDlg(pA);
await pA.locator('#view-back').click();
ok(!(await pB.evaluate(() => window.sgPlayer.P.mine().received.includes('bsh'))), 'до передачи у Медика блока нет');
await enter(pB, 'SGB:bsh');
ok((await title(pB)) === 'ПОЛУЧЕНЫ ДАННЫЕ', 'Медик отсканировал QR — блок получен');
await closeDlg(pB);
ok(await pB.locator('#tab-data .item', { hasText: 'Схема для передачи' }).count() === 1, 'переданный блок в «Данных» у Медика');
await goTab(pA, 'notes');
await pA.locator('#tab-notes .btn').click();
await pA.fill('.note-ed', 'Код двери — у медика');
await pA.locator('#dlg .btn', { hasText: 'Готово' }).click();
ok(await waitFor(async () => (await pA.locator('#tab-notes .item.note', { hasText: 'Код двери' }).count()) === 1), 'заметка игрока сохранена');
await goTab(pA, 'photo');
await sleep(1500);
await pA.click('#photo-shot');
ok(await pA.locator('#photo-got img').count() === 2, 'камера-улика: снимок в галерее (рядом — снятый из чата)');
await pA.screenshot({ path: `${shots}/net-8-photo.png` });
await pA.locator('#photo-got img').first().click();
await pA.locator('#dlg .btn', { hasText: 'Отправить в «СВЯЗЬ»' }).click();
await pA.locator('#dlg .btn', { hasText: 'ОБЩИЙ КАНАЛ' }).click();
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.photo && x.photo.startsWith('data:image/jpeg'))))), 'снимок пришёл в общий канал Медику');
await closeDlg1(pA);

console.log('Сброс прогресса телефона (замечание build-26/36)');
const chatB = await pB.evaluate(() => window.sgPlayer.P.mine().chat.length);
ok(chatB > 0 && await pB.evaluate(() => window.sgPlayer.P.mine().unlocked.includes('bs')), 'до сброса у Медика есть переписка (' + chatB + ') и открытый по сети блок');
// сброс и вход тем же персонажем раньше, чем телефон вернулся в сеть (так центр присылал всё старое заново)
const scr = await pB.evaluate(() => { window.sgPlayer.P.resetPhone(); const s = document.querySelector('#scr-login.on') ? 'login' : ''; window.sgPlayer.enter('222222', 'pad'); return s; });
ok(scr === 'login', 'сброс → экран входа');
await pB.locator('#scr-main.on').waitFor();
ok(await waitFor(async () => (await pB.locator('#bar-net.up').count()) > 0, 8000), 'после сброса телефон сам вернулся в сеть (адрес центра сохранён)');
await sleep(1500);
await pB.reload();   // приложение перезапущено (старый телефон выгружает его из памяти)
await pB.locator('#scr-main.on').waitFor();
ok(await waitFor(async () => (await pB.locator('#bar-net.up').count()) > 0, 8000), 'после перезапуска — снова в сети');
await sleep(1500);
const after = await pB.evaluate(() => ({ chatT: window.sgPlayer.P.mine().chat.map((x) => JSON.stringify(Object.assign({}, x, { photo: x.photo ? x.photo.length : 0 }))).join(';'), chat: window.sgPlayer.P.mine().chat.length, bs: window.sgPlayer.P.mine().unlocked.includes('bs'), dlg: document.querySelector('#dlg.on .dlg-title') ? document.querySelector('#dlg.on .dlg-title').textContent : '' }));
ok(after.chat === 0 && !after.bs, 'старая переписка, снимки и открытое по сети не вернулись: ' + JSON.stringify(after));
ok(after.dlg !== 'ДЛЯ МЕДИКА', 'старое уведомление не всплыло');
await pA.evaluate(() => window.sgPlayer.P.sendChat('all', 'после сброса'));
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'после сброса')))), 'новое сообщение после сброса доходит');

console.log('Тестировщик (П17)');
const pT = await phone('T');
await enter(pT, NET); await closeDlg(pT);
await enter(pT, '555555');
await pT.locator('#scr-main.on').waitFor();
await sleep(2000);   // новый телефон получает старые уведомления — закрыть
for (let i = 0; i < 20 && await pT.locator('#dlg.on').count(); i++) { await closeDlg(pT); await sleep(150); }
await goTab(pT, 'notes');
const firstNote = await pT.locator('#tab-notes .item.note .t').first().textContent();
ok(/^ПРОВЕРКА ПРИЛОЖЕНИЯ/.test(firstNote), 'у тестировщика в «Заметках» — список проверки: ' + firstNote);
await pT.locator('#tab-notes .item.note').first().click();
const nv = await pT.locator('#dlg.on .note-view').textContent().catch(() => '');
ok(/ЧТО НОВОГО С ПОСЛЕДНЕЙ ПРОВЕРЕННОЙ СБОРКИ \(build-\d+\)/.test(nv) && /2\. ВСЁ ПРИЛОЖЕНИЕ/.test(nv) && nv.indexOf('ЧТО НОВОГО') < nv.indexOf('ВСЁ ПРИЛОЖЕНИЕ'), 'заметка читается окном: сначала новое в сборке, потом всё приложение');
await pT.screenshot({ path: `${shots}/net-9-tester-note.png` });
await pT.locator('#dlg .btn', { hasText: /^Править$/ }).click();
ok(await waitFor(async () => (await pT.locator('#dlg.on textarea.note-ed').count()) === 1), '«Править» — заметку можно отмечать: ' + await title(pT));
await pT.locator('#dlg .btn', { hasText: 'Готово' }).click();
await pT.reload();
await pT.locator('#scr-main.on').waitFor();
await goTab(pT, 'notes');
ok(await pT.locator('#tab-notes .item.note').count() === 1, 'после перезапуска заметка одна (не задвоилась)');
// П19 (замечание 4): имя в шапке — досье; место нажатия — весь левый верхний угол; нет профиля — «досье пусто»
await pT.locator('#bar-name').click();
ok(/^ДОСЬЕ: Психолог Тест/.test(await title(pT)) && /тестировщик приложения/.test(await pT.locator('#dlg.on .dlg-text').textContent()), 'тестировщик: имя в шапке — досье (профиль в test-net-pack)');
await closeDlg(pT);
const barBox = await pT.locator('#bar').boundingBox();
await pT.mouse.click(barBox.x + 3, barBox.y + 3);
ok(/^ДОСЬЕ:/.test(await title(pT)), 'нажатие в самый левый верхний угол шапки (отступ) — тоже досье');
await closeDlg(pT);
const varsBox = await pT.locator('#bar-vars').boundingBox();
await pT.mouse.click(barBox.x + barBox.width - 3, varsBox.y + varsBox.height + 3 < barBox.y + barBox.height ? varsBox.y + varsBox.height + 3 : barBox.y + barBox.height - 2);
ok(!/^ДОСЬЕ:/.test(await title(pT)), 'нажатие внизу справа (не на имени) — не досье: ' + await title(pT));
await closeDlg(pT);
for (const [cls, f] of [['bar-compact', 'compact'], ['', 'normal'], ['bar-large', 'large']]) {
  await pT.evaluate((c) => { const b = document.getElementById('bar'); b.classList.remove('bar-compact', 'bar-large'); if (c) b.classList.add(c); }, cls);
  await pT.locator('#bar').screenshot({ path: `${shots}/net-11-bar-${f}.png` });
}
await pT.evaluate(() => { const b = document.getElementById('bar'); b.classList.remove('bar-large'); b.classList.add('bar-compact'); });
await pB.evaluate(() => window.sgPlayer.P.headerTap('who'));
ok((await title(pB)) === 'ДОСЬЕ: Медик Тест' && /Досье пусто/.test(await pB.locator('#dlg.on .dlg-text').textContent()), 'у Медика профиля нет — «досье пусто», а не общая сводка');
await closeDlg(pB);
const subs = await pT.evaluate(() => { const g = JSON.parse(JSON.stringify(window.sgPlayer.P.game)); const st = { account: 'aT', chapter: 1, vars: {} };
  const a = window.SG.headerFor(g, st).sub; g.header = Object.assign({}, g.header, { sub: '-' }); const b = window.SG.headerFor(g, st).sub;
  g.header.sub = '{prof} · {chapter}'; return [a, b, window.SG.headerFor(g, st).sub]; });
ok(subs[0] === 'Психолог' && subs[1] === '' && subs[2] === 'Психолог · Глава 1', 'вторая строка шапки: пусто — профессия, «-» — без строки, своя — с {prof} и {chapter}: ' + JSON.stringify(subs));
// П17 (Т8-5 А): скрытые программы и блоки
await goTab(pT, 'data');
const dataHas = (t) => pT.locator('#tab-data .item', { hasText: t }).count();
ok(await dataHas('Тайный журнал') === 0, 'скрытый блок в «Данных» не виден');
await enter(pT, 'SECRET');
ok(await pT.locator('#dlg.on #dlg-list .item', { hasText: 'Тайный журнал' }).count() === 1, 'код SECRET показывает скрытый блок');
await closeDlg(pT);
ok(await dataHas('Тайный журнал') === 0, 'после выхода скрытый блок снова не виден');
await enter(pT, 'SECRET');
ok(await pT.locator('#dlg.on #dlg-list .item', { hasText: 'Тайный журнал' }).count() === 1 && (await title(pT)) !== 'УЖЕ ОТКРЫТО', 'тем же кодом — снова (не «уже открыто»)');
await closeDlg(pT);
ok(await (!(await hasTab(pT, 'photo'))), 'скрытая программа «Камера» — вкладки не видно');
await enter(pT, 'CAM');
ok(await waitFor(async () => (await hasTab(pT, 'photo')) && (await pT.locator('#tab-photo.on').count()) === 1, 3000), 'код CAM открыл скрытую программу');
await goTab(pT, 'data');
ok(await waitFor(async () => (!(await hasTab(pT, 'photo'))), 2000), 'ушёл на другую вкладку — программа снова скрыта');
ok(!(await invApps(pT)).includes('app-pS'), 'П46 (Т69-5 а): скрытый прибор — в ИНВ не виден');
await pT.evaluate(() => window.sgPlayer.P.voiceHeard('шпион на связи', false));
ok(await waitFor(async () => (await pT.locator('#scanlay.on').count()) === 1 && /СКАНЕР ШПИОНА/.test(await pT.locator('#scanlay-title').textContent()), 3000), 'голосом «шпион на связи» — скрытый прибор сразу на экране');
await pT.evaluate(() => window.sgPlayer.P.closeTop());
await sleep(300);
await pT.locator('#menu button[data-top=inv]').click();
ok((await invApps(pT)).includes('app-pS'), 'П46 (Т69-5 а): открытый голосом скрытый прибор — в ИНВ (скрытый инвентарь)');
await goTab(pT, 'data');
ok(!(await invApps(pT)).includes('app-pS'), 'П46: ушёл из ИНВ — прибор снова скрыт');
// П19 (замечание 2): код SPY набран — прибор без окна «ДОСТУП ОТКРЫТ»; одно нажатие «назад» — снова ввод кода
await enter(pT, 'SPY');
ok(await waitFor(async () => (await pT.locator('#scanlay.on').count()) === 1, 3000) && (await pT.locator('#dlg.on').count()) === 0, 'код SPY — сразу «СКАНЕР ШПИОНА», окна ответа нет');
await pT.evaluate(() => window.sgPlayer.P.closeTop());
await sleep(300);
ok((await pT.locator('#scanlay.on').count()) === 0 && (await pT.locator('#dlg.on').count()) === 0, 'одно нажатие «назад» закрыло прибор — окон больше нет');
await enter(pT, 'SPYN');
ok((await pT.locator('#dlg.on').count()) === 1 && (await pT.locator('#scanlay.on').count()) === 0 && /частоту шпиона/.test(await pT.locator('#dlg.on .dlg-text').textContent()), 'код со своим ответом — сначала окно ответа, прибор ещё не открыт');
await closeDlg(pT);
ok(await waitFor(async () => (await pT.locator('#scanlay.on').count()) === 1, 2000) && (await pT.locator('#dlg.on').count()) === 0, 'после OK — прибор на экране, окно ответа закрыто');
await pT.evaluate(() => window.sgPlayer.P.closeTop());
await sleep(300);
ok((await pT.locator('#scanlay.on').count()) === 0, 'одно нажатие «назад» — прибор закрыт');

console.log('Личные переменные, «за N мин», «После ввода», события, «Отправить мастеру» (П20)');
const pvOf = (p, k) => p.evaluate((x) => (window.sgPlayer.state().vars || {})[x], k);
for (let i = 0; i < 10 && await pT.locator('#dlg.on').count(); i++) await closeDlg(pT);
ok((await pT.locator('#bar-vars .hv').first().textContent()).includes('ВЗЛОМЫ'), 'П20: у тестировщика в шапке — личная «ВЗЛОМЫ»');
await enter(pT, 'HACK');
ok(await waitFor(async () => (await pvOf(pT, 'hacks@aT')) === 2), 'П20: HACK — у тестировщика своё начальное 1 → 2');
ok(/Взлом: 2|Взлом: 1/.test(await text(pT)), 'П20: в ответе {{hacks}} — своё значение: ' + await text(pT));
await closeDlg(pT);
ok(await waitFor(async () => (await pvOf(pT, 'win:hacks@aT:1')) === 1), 'П20: «за 1 мин» у тестировщика — 1 (считает центр)');
await enter(pA, 'HACK'); await closeDlg(pA);
ok(await waitFor(async () => (await pvOf(pT, 'hacks@aA')) === 1) && (await pvOf(pT, 'hacks@aT')) === 2, 'П20: HACK Инженера — у Инженера 1, у тестировщика своё (2)');
await enter(pT, 'HACKQ');
ok((await text(pT)) === 'Мои взломы: 2 · у Инженера: 1 · у №7: 2', 'П20: {{hacks}} — своё, {{hacks@Инженер Тест}} и {{hacks@#7}} — выбранного: ' + await text(pT));
await closeDlg(pT);
await enter(pT, 'HACKW');
ok((await title(pT)) === 'ДОСТУП ОТКРЫТ' || /Можно/.test(await text(pT)), 'П20: условие «за 1 мин < 2» (сейчас 1) — код открыт');
await closeDlg(pT);
await enter(pT, 'HACK'); await closeDlg(pT);
await enter(pT, 'HACKW');
ok((await title(pT)) === 'НЕТ ДОСТУПА' && (await text(pT)) === 'Взломы за 5 мин: нужно меньше 2, сейчас 2'.replace('5', '1'), 'П20: «за 1 мин» = 2 — нет доступа и почему: ' + await text(pT));
await closeDlg(pT);
// перегрев: третий взлом за минуту → авария только на телефоне тестировщика
await enter(pT, 'HACK');
ok(await waitFor(async () => (await pT.locator('#alarm.on').count()) === 1 && /ПЕРЕГРЕВ/.test(await pT.locator('#alarm-title').textContent()), 4000), 'П20: 3 взлома за минуту — «ПЕРЕГРЕВ» только на этом телефоне (авария одному)');
ok((await pA.locator('#alarm.on').count()) === 0 && !(await pA.evaluate(() => document.body.classList.contains('alarm-on'))), 'П20: у Инженера аварии нет');
ok(await waitFor(async () => (await pvOf(pT, 'hacks@aT')) === 4), 'П20: предел у тестировщика свой (5): 4');
await pT.screenshot({ path: `${shots}/net-12-overheat.png` });
await pT.locator('#alarm-hide').click();
for (let i = 0; i < 5 && await pT.locator('#dlg.on').count(); i++) await closeDlg(pT);
await enter(pT, 'COOL');
ok(await waitFor(async () => !(await pT.evaluate(() => document.body.classList.contains('alarm-on'))), 3000), 'П20: COOL на этом телефоне снял перегрев');
await closeDlg(pT);
// пульт: таблица личных
if (!(await pM.locator('#console.on').count())) await pM.evaluate(() => window.sgPlayer.P.console());
await pM.locator('.ctabs button', { hasText: 'ПЕРЕМЕННЫЕ' }).click();
const pvc = pM.locator('.ccard', { hasText: 'ЛИЧНЫЕ ПЕРЕМЕННЫЕ' });
ok(await waitFor(async () => (await pvc.locator('.pv-cell[data-acc=aT][data-var=hacks]').textContent()).startsWith('4/5')), 'П20: пульт «ЛИЧНЫЕ ПЕРЕМЕННЫЕ» — у тестировщика 4/5: ' + await pvc.locator('.pv-cell[data-acc=aT]').textContent().catch(() => ''));
ok((await pvc.locator('.pv-cell[data-acc=aC][data-var=hacks]').textContent()).startsWith('0'), 'П20: персонаж без телефона в сети виден (0, Т17-2 А)');
ok(/за 1\/5 мин/.test(await pvc.locator('th').nth(2).textContent()) && (await pvOf(pT, 'win:hacks@aT:5')) >= 1,
  'П23: окно терминала «за 5 мин» (termWins) — центр считает (у тестировщика ' + await pvOf(pT, 'win:hacks@aT:5') + '), на пульте «за 1/5 мин»');
await pvc.locator('input[data-acc=aC]').check();
await pvc.locator('button', { hasText: '+1 выбранным' }).click();
ok(await waitFor(async () => (await pvOf(pC, 'hacks@aC')) === 1), 'П20: пульт «+1 выбранным» — у Пилота 1');
await pvc.locator('.pv-val').fill('9');
await pM.locator('.ccard', { hasText: 'ЛИЧНЫЕ ПЕРЕМЕННЫЕ' }).locator('button', { hasText: 'Записать выбранным' }).click();
ok(await waitFor(async () => (await pvOf(pC, 'hacks@aC')) === 3), 'П20: пульт «Записать выбранным» 9 — у Пилота предел 3');
ok(await waitFor(async () => (await pM.locator('.ccard', { hasText: 'ЛИЧНЫЕ ПЕРЕМЕННЫЕ' }).locator('.pv-log').count()) >= 3), 'П20: журнал изменений на пульте');
await pM.locator('.ccard', { hasText: 'ЛИЧНЫЕ ПЕРЕМЕННЫЕ' }).screenshot({ path: `${shots}/net-12-pult-personal.png`, timeout: 8000 }).catch(() => pM.screenshot({ path: `${shots}/net-12-pult-personal.png` }));   // П23: таблица иногда перерисовывается (окна остывают) — снимок для глаз, не проверка
// «После ввода» (Т15)
await enter(pT, 'NOWB');
ok(await waitFor(async () => (await pT.locator('#view.on').count()) === 1, 2000) && (await pT.locator('#dlg.on').count()) === 0, 'П20: «После ввода: сразу» — блок открыт без окна ответа');
await pT.locator('#view-back').click();
await enter(pT, 'WINS');
ok((await pT.locator('#dlg.on').count()) === 1 && (await pT.locator('#scanlay.on').count()) === 0, 'П20: «После ввода: окно» — сначала окно, даже без ответа');
await closeDlg(pT);
ok(await waitFor(async () => (await pT.locator('#scanlay.on').count()) === 1, 2000), 'П20: после OK — прибор');
await pT.evaluate(() => window.sgPlayer.P.closeTop());
// основа 4: бегущая строка, событие с картинкой, очередь показа, архив
await enter(pA, 'NEWS');
ok(await waitFor(async () => (await pB.locator('#ticker:not([hidden])').count()) === 1 && /НОВОСТИ КОРАБЛЯ/.test(await pB.locator('#ticker .tk-run').textContent()), 4000), 'П20: NEWS — бегущая строка у всех под шапкой');
await pB.screenshot({ path: `${shots}/net-13-ticker.png` });
await pB.locator('#ticker').click();
ok(/НОВОСТИ КОРАБЛЯ/.test(await title(pB)) && (await pB.locator('#dlg.on img').count()) === 1, 'П20: нажатие на строку — событие целиком, с картинкой');
await closeDlg(pB);
await goTab(pB, 'data');
ok(await pB.locator('#tab-data .item', { hasText: 'События' }).count() === 1, 'П20: открытое событие — в «Данных», папка «События»');
await enter(pB, 'POWQ');   // открыто окно — новое событие ждёт
await enter(pA, 'ANN');
await sleep(800);
ok(/Сейчас/.test(await text(pB)), 'П20: пока открыто окно — событие ждёт (очередь показа)');
await closeDlg1(pB);
ok(await waitFor(async () => (await title(pB)) === 'ОБЪЯВЛЕНИЕ', 2000) && (await pB.locator('#dlg.on img').count()) === 1, 'П20: окно закрыли — пришло «ОБЪЯВЛЕНИЕ» с картинкой');
await pB.screenshot({ path: `${shots}/net-13-event.png` });
await closeDlg(pB);
ok(await pB.locator('#tab-data .item', { hasText: 'Объявления' }).count() === 1, 'П20: у события своя папка «Объявления»');
await enter(pA, 'NEWS0');
ok(await waitFor(async () => (await pB.locator('#ticker[hidden]').count()) === 1, 3000), 'П20: NEWS0 — строка убрана');
for (const p of [pA, pC, pM, pT]) { for (let i = 0; i < 5 && await p.locator('#dlg.on').count(); i++) await closeDlg(p); }
// «Отправить мастеру» (Т16)
await goTab(pT, 'notes');
await pT.locator('#tab-notes .item.note').first().click();
await pT.locator('#dlg .btn', { hasText: 'Отправить мастеру' }).click();
ok(await waitFor(async () => /Отправлено мастеру ✓/.test(await pT.locator('#dlg.on .rep-state').textContent().catch(() => '')), 4000), 'П20: «Отправить мастеру» — «отправлено ✓»');
await closeDlg(pT);
await pM.locator('.ctabs button', { hasText: 'ПЕРЕПИСКА' }).click();
ok(await waitFor(async () => (await pM.locator('.clog .cl', { hasText: 'ЗАМЕТКА ТЕСТИРОВЩИКА' }).count()) === 1), 'П20: на пульте в «ПЕРЕПИСКЕ» — заметка тестировщика с текстом');
ok(/Психолог Тест/.test(await pM.locator('.clog .cl', { hasText: 'ЗАМЕТКА ТЕСТИРОВЩИКА' }).textContent()), 'П20: в заметке — персонаж и сборка');

console.log('«РАДИО» в ИНВ (П44; 06, 830; было в СВЗ — П43, 829) и свой чат (К3-г (2))');
// П44: строка «РАДИО» — первой в ИНВ (из СВЗ убрана); до ремонта (нет ключа «radio» от терминала) — серая, с помехами, не открывается
await closeDlg(pA);
await goTab(pA, 'chat');
ok(!(await pA.locator('#tab-chat .chan-radio, #tab-chat [data-ch=radio]').count()), 'П44 (06, 830): в СВЗ строки «РАДИО» больше нет');
await pA.evaluate(() => window.sgPlayer.P.showMenu('inv'));
const rStat = (p) => p.evaluate(() => window.sgPlayer.P.radioStat());
ok(await pA.evaluate(() => { const f = document.querySelectorAll('#tab-menu .sec')[3]; return !!f && f.matches('.sec-radio.off') && !!f.querySelector('.rdo-static'); }),
  'П46 (Т69-1 а): «РАДИО» в ИНВ сразу за тремя основными; П44 (Т64-4 а) — до ремонта серая, вместо надписи — плашка с помехами');
await pA.locator('#tab-menu .sec-radio').click();
await sleep(200);
ok(!(await pA.locator('#radioview.on').count()) && (await rStat(pA)).level === 0, 'П43: до ремонта радио не открывается');
const rterm = new WebSocket('ws://127.0.0.1:' + PORT);
await new Promise((r) => { rterm.onopen = r; });
rterm.send(JSON.stringify({ t: 'hello', role: 'terminal', dev: 'T3', name: 'Терминал' }));
await sleep(200);
const radioOn = { level: 1, view: 'Эфир', tx: ['Радио/Мелодия', 'Радио/Маяк', 'Радио/Нет файла'], jams: ['jam:Эфир/Треск'] };
rterm.send(JSON.stringify({ t: 'set', key: 'radio', value: radioOn }));
ok(await waitFor(async () => (await pA.locator('#tab-menu .sec-radio:not(.off)').count()) === 1 && (await pA.locator('#tab-menu .sec-radio .lm').textContent()) === '◉ СИГНАЛ МАЯКА'),
  'П43: терминал прислал «radio» (уровень 1) — строка ожила, сообщение строки — своё у передачи');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.radioLevel())) === 1), 'П43: уровень ремонта — у всех телефонов');
await pA.screenshot({ path: `${shots}/net-11-radio-row.png` });
await pA.locator('#tab-menu .sec-radio').click();
await pA.locator('#radioview.on').waitFor();
let rs = await rStat(pA);
ok(rs.open && !rs.on && rs.text === 'ВЫКЛЮЧЕНО' && rs.pts.filter((x) => x.kind === 'tx').map((x) => x.id).sort().join(',') === 'Радио/Маяк,Радио/Мелодия' &&
  rs.pts.filter((x) => x.kind === 'jam').length === 1 && Object.values(rs.vols).every((v) => v === 0) && rs.pts.every((x) => x.c >= 885 && x.c <= 1075),
  'П43: экран радио — выключено; на шкале весь пул передач (без файла — нет) и одна помеха, точки 88,5…107,5: ' + JSON.stringify(rs.pts));
ok(rs.pts.every((x, i) => rs.pts.every((y, j) => i === j || Math.abs(x.c - y.c) >= 6)), 'П43: точки не ближе 0,6 МГц друг к другу');
await pA.screenshot({ path: `${shots}/net-11-radio-off.png` });
await pA.locator('#rdo-power').click();
rs = await rStat(pA);
ok(rs.on && rs.text === '◉ СИГНАЛ МАЯКА' && (await pA.locator('#rdo-power').textContent()) === 'ВЫКЛ', 'П43: «ВКЛ» — радио включено, строка — сообщение передачи');
const mel = rs.pts.find((x) => x.id === 'Радио/Мелодия');
await pA.evaluate((c) => window.sgPlayer.P.radioTune(c), mel.c);
rs = await rStat(pA);
ok(rs.exact === 'Радио/Мелодия' && rs.vols['Радио/Мелодия'] === 1 && Object.keys(rs.vols).filter((k) => k !== 'Радио/Мелодия').every((k) => rs.vols[k] === 0) && rs.noise === 0,
  'П43: точно на передаче — слышна только она, белого шума нет: ' + JSON.stringify(rs.vols));
// громкости вне точки — как у шкалы терминала (airTick движка 37): ближайшая — по слышимости, остальные — с остатком, шум — в диапазоне
const expect = (pts, f) => { let best = 0, top = null; const near = (p) => Math.max(0, 1 - Math.abs(f - p.c) / p.w);
  pts.forEach((p) => { const k = near(p); if (k > best) { best = k; top = p; } });
  const gain = { 'Радио/Мелодия': 1, 'Радио/Маяк': 0.8, 'jam:Эфир/Треск': 0.5 }, v = {};
  pts.forEach((p) => { const k = near(p); v[p.id] = Math.round(Math.max(0, Math.min(1, gain[p.id] * (p === top ? k : k * (1 - best)))) * 1000) / 1000; });
  const inR = f <= 950 ? 1 : Math.max(0, 1 - (f - 950) / 3);
  return { v, noise: Math.round(Math.max(0, 0.6 * inR * (1 - best)) * 1000) / 1000 }; };
let same = true; const seen = [];
for (const f of [880, 900, 930, 960, 1000, 1040, 1080, mel.c + 3, mel.c - 4]) {
  await pA.evaluate((f) => window.sgPlayer.P.radioTune(f), f);
  const r = await rStat(pA);
  if (r.exact) continue;
  const e = expect(r.pts, r.f);
  const okF = Object.keys(e.v).every((k) => Math.abs(e.v[k] - r.vols[k]) < 0.002) && Math.abs(e.noise - r.noise) < 0.002;
  seen.push(r.f + (okF ? ':ok' : ':' + JSON.stringify({ e, got: { v: r.vols, n: r.noise } })));
  same = same && okF;
}
ok(same, 'П43: громкости и белый шум вне точек — по правилам шкалы терминала: ' + seen.join(' '));
// ручка: четверть оборота с лишним по часовой — +0,5 МГц (полный оборот — 2 МГц); «+» и «−» — по 0,1 МГц
await pA.evaluate(() => window.sgPlayer.P.radioTune(980));
const kb = await pA.locator('#radioview .rdo-knob i').boundingBox();
const kx = kb.x + kb.width / 2, ky = kb.y + kb.height / 2, kr = kb.width * 0.35;
await pA.mouse.move(kx, ky - kr); await pA.mouse.down();
for (let a = 0; a <= 100; a += 10) await pA.mouse.move(kx + kr * Math.sin(a * Math.PI / 180), ky - kr * Math.cos(a * Math.PI / 180));
await pA.mouse.up();
ok((await rStat(pA)).f === 985, 'П43 (Т64-3): ручка повёрнута на 100° по часовой — 98,0 → 98,5 МГц: ' + (await rStat(pA)).f);
await pA.locator('#rdo-plus').click(); await pA.locator('#rdo-plus').click(); await pA.locator('#rdo-minus').click();
ok((await rStat(pA)).f === 986 && (await pA.locator('#radioview .rdo-freq').textContent()) === '98.6 МГц', 'П43: «+» дважды и «−» — 98,6 МГц');
// П44 (Т66-5 б): ручка — вместе с частотой; на краях метка вниз (180°), за край не крутится; удержание «+»/«−» — частота бежит
const kAng = () => pA.evaluate(() => { const m = /rotate\(([-\d.]+)deg\)/.exec(document.querySelector('#radioview .rdo-knob i').style.transform); return m ? Math.round(+m[1]) : null; });
const kWant = (f) => Math.round(((f - 880) / 20 * 360 + 180) % 360);
ok(await kAng() === kWant(986), 'П44: кнопками — ручка повёрнута вместе с частотой: ' + (await kAng()));
await pA.evaluate(() => window.sgPlayer.P.radioTune(880));
ok(await kAng() === 180, 'П44 (Т66-5 б): 88,0 МГц — метка ручки смотрит вниз');
await pA.locator('#rdo-minus').click();
ok((await rStat(pA)).f === 880 && await kAng() === 180, 'П44: за 88,0 «−» не уводит, ручка не крутится');
await pA.evaluate(() => window.sgPlayer.P.radioTune(1080));
ok(await kAng() === 180, 'П44 (Т66-5 б): 108,0 МГц — метка тоже вниз (на всю шкалу — 10 оборотов)');
await pA.evaluate(() => window.sgPlayer.P.radioTune(960));
const pb = await pA.locator('#rdo-plus').boundingBox();
await pA.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await pA.mouse.down();
ok(await waitFor(async () => (await rStat(pA)).f >= 966, 4000), 'П44 (Т66-5 б): удержание «+» — частота бежит: ' + (await rStat(pA)).f);
await pA.mouse.up();
const fH = (await rStat(pA)).f;
await sleep(400);
ok((await rStat(pA)).f === fH && await kAng() === kWant(fH), 'П44: отпустил — частота стоит, ручка — вместе с ней: ' + fH);
await pA.evaluate(() => window.sgPlayer.P.radioTune(883));
const mb = await pA.locator('#rdo-minus').boundingBox();
await pA.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await pA.mouse.down();
ok(await waitFor(async () => (await rStat(pA)).f === 880, 4000), 'П44: удержание «−» у края — до 88,0');
await sleep(400);
await pA.mouse.up();
ok((await rStat(pA)).f === 880 && await kAng() === 180, 'П44: удержание за край не уводит');
await pA.evaluate(() => window.sgPlayer.P.radioTune(986));
await pA.screenshot({ path: `${shots}/net-11-radio-on.png` });
// терминал поймал «Мелодию» — из пула ушла: на телефоне точка пропала (829 (3))
rterm.send(JSON.stringify({ t: 'set', key: 'radio', value: { level: 1, view: 'Эфир', tx: ['Радио/Маяк'], jams: ['jam:Эфир/Треск'] } }));
ok(await waitFor(async () => { const r = await rStat(pA); return !r.pts.some((x) => x.id === 'Радио/Мелодия') && r.pts.some((x) => x.id === 'Радио/Маяк'); }),
  'П43 (06, 829 (3)): пойманное на терминале ушло из пула — на шкале телефона его нет');
rterm.send(JSON.stringify({ t: 'set', key: 'radio', value: radioOn }));
ok(await waitFor(async () => (await rStat(pA)).pts.some((x) => x.id === 'Радио/Мелодия')), 'П43: передача снова в пуле — встала на шкалу');
await pA.locator('#radioview-back').click();
rs = await rStat(pA);
ok(!rs.open && await pA.evaluate(() => window.sgPlayer.P.mine().radioF) === 986, 'П43 (Т64-У1): закрыл — радио замолкло, частота запомнена');
await pA.locator('#tab-menu .sec-radio').click();
await pA.locator('#radioview.on').waitFor();
rs = await rStat(pA);
ok(rs.open && rs.f === 986 && !rs.on, 'П43: вошёл снова — та же частота, радио выключено, точки расставлены заново');
await pA.locator('#radioview-back').click();
rterm.close();

// П43 (Т63-2 б): образец ползунка «Текст» — запись game.textSample (а не числа)
await pA.evaluate(() => window.sgPlayer.P.settings());
await pA.locator('#setwin.on #set-sound').click();
const tsl = await pA.locator('#setwin.on .vsl[data-ch=t] .vsl-col').boundingBox();
await pA.mouse.click(tsl.x + tsl.width / 2, tsl.y + tsl.height * 0.3);
ok(await waitFor(() => pA.evaluate(() => { const s = window.sgPlayer.P.soundNow(); return !!s && s.ch === 't' && s.kind === 'text' && window.sgPlayer.P.lastSound === 'sample-t'; })),
  'П43 (Т63-2 б): образец «Текста» — запись «образец текста» из пакета');
const qsl = await pA.locator('#setwin.on .vsl[data-ch=q] .vsl-col').boundingBox();
await pA.mouse.click(qsl.x + qsl.width / 2, qsl.y + qsl.height * 0.3);
ok(await pA.evaluate(() => { const s = window.sgPlayer.P.soundNow(); return !!s && s.ch === 'q' && s.kind !== 'text'; }), 'П43: образец «Тихого» — по-прежнему числа');
await pA.locator('#setwin.on #sndv-done').click();
await pA.evaluate(() => window.sgPlayer.P.closeSettings());

// К3-г (2): свой чат — Инженер создаёт «Смена» с Медиком и Пилотом
await goTab(pA, 'chat');
ok(await pA.locator('#chat-own').count() === 1, 'П43 (К3-г (2)): кнопка «СВОЙ ЧАТ» — в конце списка');
await pA.locator('#chat-own').click();
ok((await title(pA)) === 'СВОЙ ЧАТ' && await pA.locator('#dlg.on .grp-who').count() >= 2, 'окно «СВОЙ ЧАТ»: название и выбор участников');
await pA.locator('#dlg.on .btn', { hasText: 'Создать' }).click();
ok(/Введите название/.test(await pA.locator('#dlg.on .grp-make p').textContent()), 'без названия — не создаётся');
await pA.evaluate(() => { const i = document.getElementById('grp-name'); i.value = 'Смена-12345678901234567890'.slice(0, 24); i.dispatchEvent(new Event('input')); });
await pA.locator('#dlg.on .grp-who[data-acc=' + B + ']').click();
await pA.locator('#dlg.on .btn', { hasText: 'Создать' }).click();
ok(/не меньше двух/.test(await pA.locator('#dlg.on .grp-make p').textContent()), 'Т63-8 б: с одним участником — не создаётся (от трёх с создателем)');
await pA.locator('#dlg.on .grp-who[data-acc=' + C + ']').click();
await pA.screenshot({ path: `${shots}/net-12-own-chat.png` });
await pA.locator('#dlg.on .btn', { hasText: 'Создать' }).click();
ok(await waitFor(async () => /^СОЗДАТЬ «Смена-123456789012345678»\?$/.test(await title(pA))), 'подтверждение: название до 24 знаков — ' + (await title(pA)));
await pA.locator('#dlg.on .btn', { hasText: 'Создать' }).click();
await pA.locator('#chatview.on').waitFor();
const gch = await pA.evaluate(() => window.sgPlayer.P.chatChannels().find((c) => /^grp:/.test(c)));
ok(!!gch && (await pA.locator('#chatview-title').textContent()) === 'Смена-123456789012345678' && /ЧАТ СОЗДАН: ВЫ, Медик Тест, Пилот Тест/.test(await pA.locator('#chatview-list').textContent()),
  'чат создан и открыт: «ЧАТ СОЗДАН: ВЫ, Медик Тест, Пилот Тест»');
for (const [p, who] of [[pB, 'Медик'], [pC, 'Пилот']])
  ok(await waitFor(() => p.evaluate((ch) => window.sgPlayer.P.chatChannels().includes(ch), gch)), who + ': свой чат Инженера появился в списке');
await pB.evaluate((ch) => window.sgPlayer.P.sendChat(ch, 'привет смене'), gch);
ok(await waitFor(() => pC.evaluate((ch) => window.sgPlayer.P.mine().chat.some((x) => x.ch === ch && x.text === 'привет смене'), gch)) &&
  await waitFor(() => pA.evaluate((ch) => window.sgPlayer.P.mine().chat.some((x) => x.ch === ch && x.text === 'привет смене'), gch)),
  'сообщение Медика в своём чате — у Пилота и Инженера, в этом чате');
ok(await pC.evaluate(() => !window.sgPlayer.P.mine().chat.some((x) => /^acc:/.test(x.ch) && x.text === 'привет смене')),
  'в личной переписке с Медиком его нет');
await pA.locator('#chatview-back').click();
ok(await pA.locator('#chat-own').count() === 0 && await pA.locator('#tab-chat .chan-grp').count() === 1, 'Т54-19 а: свой чат создан — кнопки больше нет (второй не создать)');
ok(await pB.evaluate(() => { window.sgPlayer.P.renderChat(); return !!document.getElementById('chat-own'); }), 'у Медика кнопка «СВОЙ ЧАТ» есть — свой он ещё не создавал');
await pM.evaluate(() => window.sgPlayer.P.console());
await pM.locator('#console.on').waitFor();
await pM.locator('.ctabs button', { hasText: 'ПЕРЕПИСКА' }).click();
ok(await waitFor(async () => (await pM.locator('.clog .cl', { hasText: '[«Смена-123456789012345678»] привет смене' }).count()) === 1), 'пульт: в «ПЕРЕПИСКЕ» — сообщение с названием своего чата');
await pM.evaluate(() => window.sgPlayer.P.closeTop());

console.log('Запасной центр (П17, основа 1 (г))');
// «телефон» с копией (как служба Android): копия набирается сама
const repFile = tmp + '/replica.json';
if (existsSync(repFile)) rmSync(repFile);
const repPh = spawn('java', ['-Dstdout.encoding=UTF-8', '-cp', javaCls, 'ReplicaPhone', 'ws://127.0.0.1:' + PORT, repFile], { stdio: ['ignore', 'pipe', 'inherit'] });
let repOut = '';
repPh.stdout.on('data', (d) => { repOut += d; });
await pA.evaluate(() => window.sgPlayer.P.sendChat('all', 'до выгрузки'));
await pM.evaluate(() => window.sgPlayer.P.console());
await pM.locator('#console.on').waitFor();
await pM.locator('#console-tabs button', { hasText: 'СЕТЬ' }).click();
const bcard = pM.locator('.ccard', { hasText: 'ЗАПАСНОЙ ЦЕНТР' });
await pM.screenshot({ path: `${shots}/net-10-backup-card.png`, fullPage: true });
ok(await bcard.count() === 1 && /только в приложении/.test(await bcard.textContent()), 'пульт: карточка «ЗАПАСНОЙ ЦЕНТР» (в браузере — поднять только в приложении)');
const dl = pM.waitForEvent('download', { timeout: 8000 }).catch(() => null);
await bcard.locator('button', { hasText: 'Выгрузить состояние в файл' }).click();
const dlf = await dl;
const dumpText = dlf ? readFileSync(await dlf.path(), 'utf8') : '';
const dump = dumpText ? JSON.parse(dumpText) : {};
ok(/^signaly-sostoyanie-\d{8}-\d{4}\.json$/.test(dlf ? dlf.suggestedFilename() : '') && dump.epoch && (dump.log || []).some((x) => x.body && x.body.text === 'до выгрузки'),
  'выгрузка состояния в файл: ' + (dlf ? dlf.suggestedFilename() : 'нет файла') + ', сообщений ' + (dump.log || []).length);
const powerWas = dump.state && dump.state['var:power'];
await pM.evaluate(() => window.SGNet.send({ t: 'set', key: 'var:power', value: 1 }));
ok(await waitFor(() => pA.evaluate(() => window.SGNet.state['var:power'] === 1)), 'переменная изменена после выгрузки (1)');
await pM.setInputFiles('#state-file', { name: 'state.json', mimeType: 'application/json', buffer: Buffer.from(dumpText) });
ok((await title(pM)) === 'ЗАГРУЗИТЬ В ЦЕНТР?', 'загрузка файла — вопрос «Загрузить в центр?»');
await pM.locator('#dlg .btn', { hasText: 'Загрузить' }).click();
ok(await waitFor(() => pA.evaluate((v) => window.SGNet.up && window.SGNet.state['var:power'] === v && window.SGNet.gen === 1, powerWas), 15000), 'загрузка из файла: у телефонов снова ' + powerWas + ', поколение центра 1');
ok(await waitFor(async () => /UPTO (\d+)/.test(repOut) && +(repOut.match(/UPTO (\d+) MSGS \d+ GEN 1\s*$/m) || [0, 0])[1] > 0, 10000), 'копия у «телефона» набралась: ' + (repOut.trim().split('\n').pop() || ''));
await pA.evaluate(() => window.sgPlayer.P.sendChat('all', 'перед падением центра'));
await sleep(3500);
// телефон-центр сел
center.kill();
repPh.kill();
ok(await waitFor(async () => !(await pA.locator('#bar-net.up').count()), 8000), 'центр пропал — ○ в шапке');
const PORT2 = 18798, url2 = 'ws://127.0.0.1:' + PORT2;
for (const p of [pA, pB, pM]) await p.evaluate((l) => { window.SG_NET_FIND = l; }, ['ws://127.0.0.1:' + PORT, url2]);
const t0 = Date.now();
// «Поднять центр отсюда» на телефоне с копией
const fileB = tmp + '/centerB.json';
if (existsSync(fileB)) rmSync(fileB);
center = await startCenter(PORT2, fileB, ['takeover', repFile]);
ok(/GEN 2/.test(center.out), 'новый центр поднят из копии: поколение 2');
ok(await waitFor(async () => (await pA.locator('#bar-net.up').count()) && (await pB.locator('#bar-net.up').count()) && (await pM.locator('#bar-net.up').count()), 60000),
  'телефоны сами нашли новый центр (' + Math.round((Date.now() - t0) / 1000) + ' с)');
ok(await pA.evaluate((u) => window.SGNet.url === u && window.sgPlayer.P.state.net.url === u, url2), 'новый адрес центра запомнен');
ok(await pB.evaluate(() => window.SGNet.state['var:power']) === powerWas, 'на новом центре переменная та же');
await pA.evaluate(() => window.sgPlayer.P.sendChat('all', 'через новый центр'));
ok(await waitFor(() => pB.evaluate(() => window.sgPlayer.P.mine().chat.some((x) => x.text === 'через новый центр'))), 'переписка идёт через новый центр');
ok(await pB.evaluate(() => window.sgPlayer.P.mine().chat.filter((x) => x.text === 'перед падением центра').length) === 1, 'старое сообщение не пришло второй раз');
// старый центр вернулся (телефон мастера зарядили) — уступает, как только его увидит телефон, знающий новый центр
const oldC = await startCenter(PORT, centerFile);
const ws2 = new WebSocket('ws://127.0.0.1:' + PORT);
const got2 = [];
ws2.onmessage = (e) => got2.push(JSON.parse(e.data));
await new Promise((r) => { ws2.onopen = r; });
ws2.send(JSON.stringify({ t: 'hello', role: 'phone', dev: 'dZ', acc: null, epoch: dump.epoch, gen: 2 }));
ok(await waitFor(async () => got2.some((m) => m.t === 'stale') && /STALE 2/.test(oldC.out), 4000), 'старый центр уступил (stale)');
oldC.kill();
await pM.evaluate(() => window.sgPlayer.P.closeTop());

for (const p of [pA, pB, pC, pM]) await p.evaluate(() => 0);
web.kill();
center.kill();
await browser.close();
ok(errors.length === 0, 'ошибок на страницах нет' + (errors.length ? ':\n    ' + errors.join('\n    ') : ''));
console.log(failed ? `${passed}/${passed + failed} проверок сети пройдено` : `СЕТЬ: ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
