// СИГНАЛЫ — общая подготовка проверок механик (П36: прежний mech-e2e разделён на 5 файлов по механикам — Т48-9 а):
// тестовый пакет с короткими временами, настоящий центр (Java), сервер страниц, телефоны A (Инженер), B (Медик),
// T (Психолог-шпион) и M (пульт мастера), вход по кодам, режим перехвата «по коду» и общие помощники.
// Каждый файл tests/mech-<часть>.mjs: const M = await mechSetup('<часть>'); … await M.finish('<подпись>').
// Порты (центр 18805, страницы 8767) — те же, что у прежнего mech-e2e: части идут по очереди (SG_SHIFT=N — сдвиг портов и папки: вторая ветка рядом), не одновременно.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { g, makePack } from './net-pack.mjs';

// П37 (К3): нижнее меню — 5 вкладок, прежние вкладки — разделы: перейти = вкладка меню, потом раздел (если полоса разделов видна);
// «раздел доступен» — кнопка раздела без hidden (видна она только на своей вкладке)
export const goTab = async (p, t) => {
  // П39 (Т56-6 б): ПЕРЕХВАТ и ВЗЛОМ — кнопкой из настроек, временной вкладкой (P.openProg — то же, что кнопка)
  if (await p.evaluate((t) => (window.SG.MENU_PROGS || []).includes(t), t)) { await p.evaluate((t) => window.sgPlayer.P.openProg(t), t); return; }
  const g = await p.evaluate((t) => (window.sgPlayer.P.groupOf || window.SG.menuGroupOf)(t), t);
  await p.locator('#menu button[data-top=' + g + ']').click();
  const b = p.locator('#tab-menu.on .sec[data-sec=' + t + ']');   // П39: у вкладки с несколькими разделами — экран-меню
  if (await b.count()) await b.click();
};
export const hasTab = (p, t) => p.evaluate((t) => { const b = document.querySelector('#tabs button[data-tab=' + t + ']'); return !!b && !b.hidden; }, t);

export async function mechSetup(name) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.argv[2] || 'playwright');
  const shots = resolve(process.argv[3] || '/tmp/sg-shots');
  const shift = +process.env.SG_SHIFT || 0, webPort = 8767 + shift;
  const tmp = '/tmp/sg-mech-' + name + (shift || '');
  mkdirSync(shots, { recursive: true });
  mkdirSync(tmp, { recursive: true });
  let passed = 0, failed = 0;
  function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // короткие для проверки: перегрев 4 с, блок после прерывания 8 с (сеанс 6 с — только перед проверкой перегрева)
  const game = JSON.parse(JSON.stringify(g));
  Object.assign(game.spy, { fail: false, slider: false, maxMin: 1, coolMin: 4 / 60, cutCoolMin: 8 / 60, glitchFrom: 1, glitchGrow: 600, glitchMax: 40,
    fx: [{ kind: 'bits', power: 1, grow: 600 }, { kind: 'typo', power: 20, grow: 0 }, { kind: 'vibe', power: 100, grow: 0 }, { kind: 'ripple', power: 50, grow: 0 }, { kind: 'glitch', glitch: 'gTy', power: 100, grow: 0 }] });
  game.codes.find((c) => c.id === 'kPanel').buttons[1].steps[1].afterMin = 0.15;   // П31: шаг 2 кнопки — через 9 с
  const pack = await makePack(game);

  buildJava();
  const centerFile = tmp + '/center.json';
  if (existsSync(centerFile)) rmSync(centerFile);
  const PORT = 18805 + shift;
  const center = await startCenter(PORT, centerFile);
  const NET = 'SGNET:ws://127.0.0.1:' + PORT;
  const web = spawn('python3', ['-m', 'http.server', String(webPort), '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
  await sleep(700);
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function phone(name) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['camera', 'microphone'] });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
    await p.goto('http://127.0.0.1:' + webPort + '/');
    await p.locator('#scr-boot.on').waitFor();
    await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
    await p.locator('#scr-login.on').waitFor();
    return p;
  }
  const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
  const title = (p) => p.locator('#dlg.on .dlg-title').textContent({ timeout: 4000 }).catch(() => '');
  const text = (p) => p.locator('#dlg.on .dlg-text').textContent({ timeout: 1000 }).catch(() => '');
  const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.locator('#dlg .dlg-btns .btn').last().click(); await sleep(110); } };
  const waitFor = async (fn, ms = 5000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
  const st = (p, k) => p.evaluate((k) => window.SGNet.state[k], k);
  const spyKey = 'spy:aA:aT';
  // П33: что видно, если сеанс не начался (для нестабильных проверок — причина в строке ✗)
  // П33: пока ждём, что сеанс с ползунком дошёл до жертвы, держим ползунок в коридоре: он падает 15 %/с (до нуля — 4 с, обрыв «cut»),
  // а под нагрузкой (GitHub) опрос двух страниц медленнее — сеанс обрывался раньше, чем проверка его видела
  const sliderUp = (p) => p.evaluate(() => { const e = document.querySelector('#spy-slider'); if (e && e.slider) e.slider.set(e.slider.band()); });
  const spyWhy = async () => JSON.stringify(await pT.evaluate(() => { const P = window.sgPlayer.P, m = P.mine() || {}, N = window.SGNet;
    return { mod: P.modState('spy'), cool: m.spyCool ? Math.round((m.spyCool - N.now()) / 1000) : 0, why: m.spyCoolWhy || '', up: !!N.up, tab: P.tab,
      st: N.state['spy:aA:aT'] ? N.state['spy:aA:aT'].sid : null, alarm: document.body.classList.contains('alarm-on'), dlg: (document.querySelector('#dlg.on .dlg-title') || {}).textContent || '',
      txt: (document.getElementById('tab-spy') || {}).textContent.slice(0, 160) }; })) + ' A:' + JSON.stringify(await st(pA, spyKey));


  const pA = await phone('A'), pB = await phone('B'), pT = await phone('T'), pM = await phone('M');
  for (const [p, login] of [[pA, '111111'], [pB, '222222'], [pT, '555555']]) {
    await enter(p, NET);
    await closeDlg(p);
    await enter(p, login);
    await p.locator('#scr-main.on').waitFor();
    await closeDlg(p);
  }
  // П36: как в прежнем порядке — виды перехвата, которые шпион уже «знает» (для окна «ОТКРЫТ НОВЫЙ КАНАЛ»), запоминаются через 0,5 с
  // после входа по пакету (только текст) — до режима «по коду» со всеми видами ниже; прежде это успевало за проверками голоса
  await waitFor(async () => !!(await pT.evaluate(() => (window.sgPlayer.P.mine() || {}).spyKnown)), 3000);
  await enter(pM, NET); await closeDlg(pM); await enter(pM, '98765432');
  await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
  await pM.locator('#console.on').waitFor();
  await pM.locator('label', { hasText: 'Этот телефон — мастерский' }).locator('input').check();
  // П28: старые проверки — в режиме «по коду» и со всеми видами (в тестовом пакете по умолчанию — ловля и только текст; новое — в конце)
  await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.mode = 'code'; Object.assign(g.accounts.find((a) => a.id === 'aT').spyKinds, { text: 1, sound: 1, video: 1 }); });

    // помощники, которые нужны нескольким частям (были объявлены в середине прежнего mech-e2e)
  const typeCode = async (c) => { for (const d of c) await pT.locator('#cg-pad .btn', { hasText: new RegExp('^' + d + '$') }).click(); await pT.locator('#cg-pad .btn', { hasText: '✓' }).click(); };
  const mgs = (p) => p.evaluate(() => window.sgPlayer.P.mgStat() || {});
  const see = (p, t) => p.evaluate((t) => { window.SG_QR_SEE = t; }, t);   // что «видит» камера (проверка подаёт сама)
  const mgOk = (p) => p.evaluate(() => { if (document.querySelector('#mg.on')) document.getElementById('mg-ok').click(); });
  const endTxt = async (p) => (await p.locator('#mg.on #mg-end').isVisible().catch(() => false)) ? await p.locator('#mg-end-t').textContent() : '';
  const dlgOn = (p) => p.locator('#dlg.on').count();

  async function finish(label) {
    web.kill();
    center.kill();
    await browser.close();
    ok(errors.length === 0, 'ошибок на страницах нет' + (errors.length ? ':\n    ' + errors.join('\n    ') : ''));
    console.log(failed ? `${passed}/${passed + failed} проверок механик (${label}) пройдено` : `МЕХАНИКИ (${label}): ВСЁ ХОРОШО (${passed})`);
    process.exit(failed ? 1 : 0);
  }
  return { ok, sleep, shots, NET, browser, errors, phone, enter, title, text, closeDlg, waitFor, st, spyKey, sliderUp, spyWhy,
    pA, pB, pT, pM, typeCode, mgs, see, mgOk, endTxt, dlgOn, finish };
}
