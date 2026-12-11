// СИГНАЛЫ — проверка механик, часть «датчики, события, кнопки» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Датчики («держи ровно», «в руках»), свои звуки и видео в событии, кнопки у кода и точка «новое» (06: 149, 152, 169–170).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-codes.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup, goTab, hasTab } from './mech-common.mjs';

const M = await mechSetup('codes');
const { ok, sleep, shots, enter, title, text, closeDlg, waitFor, pA, pB, pT, pM, mgOk, endTxt, dlgOn } = M;

console.log('Датчики: «держи ровно», «в руках» (П25, 06: 149)');
const motion = (p, x, y, z) => p.evaluate(([x, y, z]) => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x, y, z } })), [x, y, z]);
await closeDlg(pB);
const sh0 = await pB.evaluate(() => window.SGNet.state['var:shakes'] || 0);
// П46 (06, 832 (2)): прибор — отдельный предмет ИНВ
await pB.locator('#menu button[data-top=inv]').click();
await pB.locator('#tab-menu.on .sec.inv-item', { hasText: 'Пульсоксиметр' }).click();
await pB.locator('#scanlay.on').waitFor();
await pB.evaluate(() => window.sgPlayer.P.appScanned('BADGE-A'));
ok(await waitFor(async () => /ИЗМЕРЕНИЕ/.test(await pB.locator('#scanlay-hint').textContent())), 'прибор: после QR — «ИЗМЕРЕНИЕ…», полоса');
await sleep(1200);
for (let i = 0; i < 4; i++) { await motion(pB, i % 2 ? 3 : -3, 0, 9.8); await sleep(40); }
ok(await waitFor(async () => /ДЕРЖИТЕ РОВНО/.test(await pB.locator('#scanlay-hint').textContent()), 1500), 'дрогнул — «ДЕРЖИТЕ РОВНО», полоса с начала');
await pB.screenshot({ path: `${shots}/mech-14-steady.png` });
ok(!(await pB.locator('#dlg.on').count()), 'результата ещё нет');
ok(await waitFor(async () => (await title(pB)) === 'ПУЛЬСОКСИМЕТР' && /SpO₂ 97/.test(await text(pB)), 6000), 'держал ровно 3 с — показание');
await closeDlg(pB);
if (await pB.locator('#scanlay.on').count()) await pB.locator('#scanlay-back').click();
// в руках: неподвижно → не в руках; дрогнул — в руках (правило «взяли в руки» у Медика)
for (let i = 0; i < 5; i++) { await motion(pB, 0, 0, 9.8); await sleep(30); }
await pB.evaluate(() => { window.__t = Date.now; const d = Date.now() + 11000; Date.now = () => d; });
ok(!(await pB.evaluate(() => window.sgPlayer.P.inHands())), 'неподвижно 10 с — не в руках');
await pB.evaluate(() => { Date.now = window.__t; });
await motion(pB, 0, 0, 9.8);
await pB.evaluate(() => { window.__t = Date.now; const d = Date.now() + 11000; Date.now = () => d; });
await motion(pB, 0.3, 0.1, 9.8);
await pB.evaluate(() => { Date.now = window.__t; });
ok(await pB.evaluate(() => window.sgPlayer.P.inHands()), 'дрогнул — в руках');
ok(await waitFor(async () => (await pB.evaluate(() => window.SGNet.state['var:shakes'] || 0)) > sh0), 'правило «взяли в руки» сработало (Медик; не чаще раза в минуту)');
// уведомление «тем, у кого в руках»: у Медика — да, у Инженера (SG_HANDS = false) — нет
await pA.evaluate(() => { window.SG_HANDS = false; });
await pB.evaluate(() => { window.SG_HANDS = true; });
await closeDlg(pA); await closeDlg(pB); await closeDlg(pT);
await enter(pT, 'HANDS');
ok(await waitFor(async () => (await title(pB)) === 'В РУКАХ'), 'HANDS: у Медика (в руках) — уведомление');
await sleep(800);
ok((await title(pA)) !== 'В РУКАХ', 'у Инженера (не в руках) — нет');
await closeDlg(pB); await closeDlg(pT);

console.log('Свои звуки и видео в событии (П25, 06: 152)');
await closeDlg(pT);
await enter(pT, 'VIDEO');
ok(await waitFor(async () => (await title(pT)) === 'ВИДЕОСООБЩЕНИЕ' && (await pT.locator('#dlg.on video.media-video').count()) === 1), 'VIDEO — окно события с видео');
ok(/^blob:/.test(await pT.locator('#dlg.on video.media-video').getAttribute('src')) && (await pT.locator('#dlg.on .btn', { hasText: 'НА ВЕСЬ ЭКРАН' }).count()) === 1, 'видео из пакета и кнопка «на весь экран»');
await pT.screenshot({ path: `${shots}/mech-20-video.png` });
await closeDlg(pT);
ok(await pT.evaluate(() => (window.sgPlayer.P.mine().events || []).some((e) => e.video === 'ev.mp4' && e.folder === 'Видео')), 'событие с видео — в архиве («Данные» → «Видео»)');
// свои звуки: сообщение в чате — у Медика свой (ev.mp3), у Инженера встроенный; успех мини-игры — свой у всех
await closeDlg(pA); await closeDlg(pB);
await pT.evaluate(() => window.sgPlayer.P.sendChat('acc:aB', 'звук проверка'));
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.lastSound)) === 'ev.mp3'), 'Медику пришло сообщение — свой звук «сообщение» (ev.mp3)');
await pT.evaluate(() => window.sgPlayer.P.sendChat('acc:aA', 'звук проверка'));
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.lastSound)) === 'msg'), 'Инженеру — встроенный (своего нет)');
await enter(pT, 'CODEG');
await waitFor(async () => /^\d+$/.test(await pT.locator('#cg-code').textContent()));
const cz = await pT.locator('#cg-code').textContent();
await pT.evaluate(() => { const g = window.sgPlayer.game().games.find((x) => x.id === 'mg4'); g.stages = 1; });
for (const d of cz) await pT.locator('#cg-pad .btn', { hasText: new RegExp('^' + d + '$') }).click();
await pT.locator('#cg-pad .btn', { hasText: '✓' }).click();
ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.lastSound)) === 'win.mp3'), 'успех мини-игры — свой звук (win.mp3)');
await closeDlg(pT); if (await pT.locator('#mg.on').count()) await pT.locator('#mg-ok').click();

console.log('Кнопки у кода и точка «новое» (П31, 06: 169–170)');
for (const p of [pT, pB, pA]) await closeDlg(p);
// П36: условие из прежнего порядка — запись found (её делала часть «камера и развилки», код FOUND): у Психолога
// «ОБХОДНОЙ КАНАЛ» есть. Подготовка, не проверка: проверки ниже — те же.
await enter(pT, 'FOUND');
await waitFor(async () => /обходного канала/.test(await text(pT)));
await closeDlg(pT);
await waitFor(async () => (await pT.evaluate(() => String(window.SG.varValue(window.sgPlayer.game(), window.sgPlayer.P.state.vars, 'found', 'aT')))) === '1');
await pM.evaluate(() => { window.__nw = []; window.sgPlayer.P.on('msg', (o) => { if (o.kind === 'new') window.__nw.push(o.body); }); });
const cbtns = (p) => p.evaluate(() => [...document.querySelectorAll('#dlg.on .dlg-btns .code-btn')].map((b) => b.textContent + (b.classList.contains('is-new') ? '*' : '')));
const cpress = (p, t) => p.evaluate((t) => { const b = [...document.querySelectorAll('#dlg.on .dlg-btns .code-btn')].find((x) => x.textContent === t); if (b) b.click(); return !!b; }, t);
const bst = (p) => p.evaluate(() => window.sgPlayer.P.btnsStat('PANEL'));
const winStep = async (p, w) => {
  ok(await waitFor(async () => (await p.locator('#mg.on.kind-voice2 .mg-opt.can').count()) === 2), 'мини-игра шага кнопки');
  await p.evaluate((w) => { const b = [...document.querySelectorAll('#mg .mg-opt')].find((x) => x.textContent === w); if (b) b.click(); }, w);
  ok(await waitFor(async () => (await endTxt(p)) === 'УСПЕХ'), 'успех');
  await closeDlg(p); await mgOk(p); await sleep(300); await closeDlg(p);
};
// Медик: одна кнопка, ещё не нажата — окно с точкой
await enter(pB, 'PANEL');
ok(await waitFor(async () => (await cbtns(pB)).join('|') === 'ДИАГНОСТИКА*'), 'Медик: PANEL — одна кнопка «ДИАГНОСТИКА» с точкой «новое»');
ok(await pB.evaluate(() => { const b = document.querySelector('#dlg.on .code-btn.is-new'); return !!b && getComputedStyle(b, ':after').width === '11px' && /^#/.test(b.style.getPropertyValue('--dot').trim()); }), 'точка в углу кнопки — цвет персонажа');
await pB.screenshot({ path: `${shots}/mech-31-dot.png` });
ok(await cpress(pB, 'ДИАГНОСТИКА') && await waitFor(async () => (await title(pB)) === 'ДИАГНОСТИКА' && /Реактор в норме/.test(await text(pB))), 'нажал — ответ кнопки');
await closeDlg(pB);
ok((await bst(pB)).map((x) => x.label + ':' + x.lit).join('|') === 'ДИАГНОСТИКА:false', 'после нажатия точка погасла; «ОБХОДНОЙ КАНАЛ» Медику не виден');
await enter(pB, 'PANEL');
ok(await waitFor(async () => (await title(pB)) === 'ДИАГНОСТИКА' && /Реактор в норме/.test(await text(pB))) && !(await cbtns(pB)).length, 'одна кнопка без точки — сразу, без окна выбора');
await closeDlg(pB);
// Психолог (запись found есть): две кнопки, обе новые
await enter(pT, 'PANEL');
ok(await waitFor(async () => (await cbtns(pT)).join('|') === 'ДИАГНОСТИКА*|ОБХОДНОЙ КАНАЛ*'), 'Психолог: две кнопки, обе «новые»');
await pT.screenshot({ path: `${shots}/mech-31-buttons.png` });
ok(await cpress(pT, 'ОБХОДНОЙ КАНАЛ'), 'нажал «ОБХОДНОЙ КАНАЛ»');
await winStep(pT, 'открыть канал');
let bs = (await bst(pT))[1];
ok(bs.step === 0 && bs.done && !bs.lit, 'шаг 1 пройден — точка погасла, шаг 2 ещё не открыт');
await enter(pT, 'PANEL');
ok(await waitFor(async () => (await cbtns(pT)).join('|') === 'ДИАГНОСТИКА*|ОБХОДНОЙ КАНАЛ'), 'окно: у «ОБХОДНОГО КАНАЛА» точки нет');
await cpress(pT, 'ОБХОДНОЙ КАНАЛ');
ok(await waitFor(async () => /Канал уже открыт/.test(await text(pT))), 'пройденная игра (один раз) — свой текст «Канал уже открыт.»');
await closeDlg(pT);
// шаг 2 — через 9 с после прохождения: уведомление от центра, точка снова, журнал пульта
ok(await waitFor(async () => (await title(pT)) === 'ОБХОДНОЙ КАНАЛ' && /Данные собраны/.test(await text(pT)), 16000), 'через N мин — уведомление «Данные собраны, готово к выгрузке.»');
await closeDlg(pT);
ok(await waitFor(async () => { const b = (await bst(pT))[1]; return b.step === 1 && b.lit; }), 'шаг 2 открыт — точка снова горит');
ok(await waitFor(async () => (await pM.evaluate(() => window.__nw)).some((b) => b.label === 'ОБХОДНОЙ КАНАЛ' && b.code === 'PANEL')), 'журнал пульта: «[новое] ОБХОДНОЙ КАНАЛ»');
await sleep(1500);
ok(!(await dlgOn(pT)), 'уведомление одно (не повторилось с телефона)');
await enter(pT, 'PANEL');
ok(await waitFor(async () => (await cbtns(pT)).join('|') === 'ДИАГНОСТИКА*|ОБХОДНОЙ КАНАЛ*'), 'окно: «ОБХОДНОЙ КАНАЛ» снова с точкой');
await cpress(pT, 'ОБХОДНОЙ КАНАЛ');
await winStep(pT, 'выгрузить');
bs = (await bst(pT))[1];
ok(bs.step === 1 && bs.done && !bs.lit, 'шаг 2 (другая игра) пройден — точка погасла');
await enter(pT, 'PANEL');
ok(await waitFor(async () => (await cbtns(pT)).length === 2), 'окно с двумя кнопками');
await cpress(pT, 'ОБХОДНОЙ КАНАЛ');
ok(await waitFor(async () => /Выгружать нечего/.test(await text(pT))), 'снова — «Выгружать нечего.»');
await closeDlg(pT);


await M.finish('датчики, события, кнопки');
