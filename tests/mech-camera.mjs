// СИГНАЛЫ — проверка механик, часть «камера и развилки» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Камера на QR (загрузка, помехи, провал, втроём и вдвоём) и развилки в мини-играх (окно выбора, наблюдение, один раз навсегда) (06: 164, 165, 167, 168).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-camera.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup } from './mech-common.mjs';

const M = await mechSetup('camera');
const { ok, sleep, shots, enter, title, text, closeDlg, waitFor, pA, pB, pT, pM, typeCode, mgs, see, mgOk, endTxt, dlgOn } = M;

console.log('П29: камера на QR — загрузка, помехи, провал, предел без QR, код у камеры, втроём и вдвоём (06, 164, 167)');
for (const p of [pT, pB, pA]) await closeDlg(p);
// короче для проверки: проверка раз в 1 с, нет QR дольше 8 с — провал
await Promise.all([pT, pB, pA].map((p) => p.evaluate(() => { for (const x of window.sgPlayer.game().games) if (window.SG.gameQr(x)) Object.assign(x, { qrEvery: 1, qrLost: 8, joinSec: 20 }); })));
await pT.evaluate(() => Object.assign(window.sgPlayer.game().games.find((x) => x.id === 'mg6'), { holdSec: 6, qrLostMax: 0 }));   // 6 с: срыв (до 2,3 с) успеет раньше конца
await see(pT, '');
await enter(pT, 'QRL');
ok(await waitFor(async () => (await pT.locator('#mg.on.kind-qr.qr .mg-cam').count()) === 1), 'QRL — игра с окном камеры');
ok(await waitFor(async () => /НАВЕДИТЕ КАМЕРУ НА QR/.test(await pT.locator('#mg-qrst').textContent())), 'сначала — «НАВЕДИТЕ КАМЕРУ НА QR»');
await see(pT, 'OTHER-QR');
await sleep(1300);
ok((await mgs(pT)).aim === true, 'чужой QR не подходит — игра не начинается');
await see(pT, 'REACTOR-1');
ok(await waitFor(async () => (await mgs(pT)).aim === false), 'камера увидела нужный QR — загрузка пошла');
ok(await waitFor(async () => (await mgs(pT)).prog > 0.8), 'загрузка растёт');
await see(pT, '');
ok(await waitFor(async () => (await mgs(pT)).lost && await pT.locator('#mg.qr-off .mg-static').isVisible()), 'QR пропал — на проверке срыв: помехи на экране');
const pr1 = (await mgs(pT)).prog; await sleep(900); const pr2 = (await mgs(pT)).prog;
ok(Math.abs(pr2 - pr1) < 0.01, 'пока QR нет — загрузка стоит');
await pT.screenshot({ path: `${shots}/mech-29-qr-lost.png` });
await see(pT, 'REACTOR-1');
ok(await waitFor(async () => !(await mgs(pT)).lost), 'QR вернулся — помехи сняты');
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ', 12000), 'загрузка до конца — «УСПЕХ»');
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'РЕАКТОР ЗАГРУЖЕН'), 'действие успеха');
await closeDlg(pT);
// провал: нет QR дольше 8 с
await enter(pT, 'QRL');
ok(await waitFor(async () => (await mgs(pT)).aim === false), 'снова QRL');
await see(pT, '');
ok(await waitFor(async () => (await endTxt(pT)) === 'ПРОВАЛ', 12000) && /QR ПОТЕРЯН/.test(await pT.locator('#mg-end-x').textContent()), 'нет QR дольше 8 с — провал «QR ПОТЕРЯН»');
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'РЕАКТОР ЗАГЛОХ'), 'действие провала');
await closeDlg(pT);
// предел «всего без QR за игру» (против «паузы» срывом): срывы короче 9 с подряд — провал
await pT.evaluate(() => Object.assign(window.sgPlayer.game().games.find((x) => x.id === 'mg6'), { holdSec: 60, qrLost: 9, qrLostMax: 4 }));
await see(pT, 'REACTOR-1');
await enter(pT, 'QRL');
ok(await waitFor(async () => (await mgs(pT)).aim === false), 'QRL: всего без QR — не больше 4 с');
let cyc = 0;
while (cyc < 8 && !(await endTxt(pT))) {
  await see(pT, '');
  await waitFor(async () => (await mgs(pT)).lost || !!(await endTxt(pT)), 4000);
  await sleep(1500);
  await see(pT, 'REACTOR-1');
  await waitFor(async () => !(await mgs(pT)).lost || !!(await endTxt(pT)), 4000);
  cyc++;
}
ok((await endTxt(pT)) === 'ПРОВАЛ' && /СЛИШКОМ ДОЛГО БЕЗ QR/.test(await pT.locator('#mg-end-x').textContent()), 'срывы подряд — всего без QR больше 4 с: «СЛИШКОМ ДОЛГО БЕЗ QR» (срывов: ' + cyc + ')');
await closeDlg(pT); await mgOk(pT); await sleep(300); await closeDlg(pT);
// код под таймером с галочкой «держать камеру на QR»: при помехах кнопки не действуют, время идёт
await enter(pT, 'QRK');
ok(await waitFor(async () => (await pT.locator('#mg.on.kind-code.qrhold .mg-cam').count()) === 1 && /^\d{4}$/.test(await pT.locator('#cg-code').textContent())), 'QRK — код под таймером с окном камеры');
const qk = await pT.locator('#cg-code').textContent();
await pT.screenshot({ path: `${shots}/mech-29-qr-code.png` });
await see(pT, '');
ok(await waitFor(async () => (await mgs(pT)).lost), 'код: QR пропал — помехи');
const tq1 = await pT.locator('#mg-timetxt').textContent(); await sleep(2200); const tq2 = await pT.locator('#mg-timetxt').textContent();
ok(!!tq1 && tq1 === tq2, 'при помехах время этапа стоит: ' + tq1);
await pT.evaluate(() => { const b = [...document.querySelectorAll('#cg-pad .btn')].find((x) => x.textContent === '1'); if (b) b.click(); });
ok((await pT.locator('#cg-in').textContent()).trim() === '', 'при помехах кнопки не действуют');
await see(pT, 'REACTOR-1');
ok(await waitFor(async () => !(await mgs(pT)).lost), 'QR вернулся');
await pT.evaluate(() => { window.sgPlayer.game().games.find((x) => x.id === 'mg7').qrTime = 'run'; });
await see(pT, '');
ok(await waitFor(async () => (await mgs(pT)).lost), 'снова помехи («время идёт» у игры)');
const tq3 = await pT.locator('#mg-timetxt').textContent(); await sleep(2200); const tq4 = await pT.locator('#mg-timetxt').textContent();
ok(!!tq3 && tq3 !== tq4, 'если у игры «время идёт» — при помехах идёт: ' + tq3 + ' → ' + tq4);
await see(pT, 'REACTOR-1');
ok(await waitFor(async () => !(await mgs(pT)).lost), 'QR вернулся');
await typeCode(qk);
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ'), 'код у камеры — «УСПЕХ»');
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'ПУЛЬТ ОТКРЫТ'), 'действие успеха кода');
await closeDlg(pT);
// втроём: Психолог (запустил) → Медик → Инженер → Психолог; у каждого свой QR
const coNeed = (p) => p.evaluate(() => { const e = document.querySelector('#mg-play .co-need'); return e ? getComputedStyle(e).backgroundColor : ''; });
const coAns = (p) => p.evaluate(() => [...document.querySelectorAll('#mg-play .co-o.co-col')].map((e) => [e.textContent, getComputedStyle(e).backgroundColor]));
const coTapL = (p, l) => p.evaluate((l) => { const b = [...document.querySelectorAll('#mg-play button.co-o')].find((x) => x.textContent === l); if (b) b.click(); return !!b; }, l);
async function coRound(ask, ans, wrong) {
  const hs = (await mgs(pT)).seq;
  await waitFor(async () => (await mgs(ask)).seq === hs && (await mgs(ans)).seq === hs && !!(await coNeed(ask)) && (await coAns(ans)).length >= 2);
  const need = await coNeed(ask), opts = await coAns(ans);
  const right = (opts.find((o) => o[1] === need) || [])[0];
  const pick = wrong ? (opts.find((o) => o[0] !== right) || [])[0] : right;
  return { right, pick, ok: !!pick && await coTapL(ask, pick) };
}
for (const p of [pT, pB, pA]) await closeDlg(p);
await see(pT, 'QR-T'); await see(pB, ''); await see(pA, 'QR-A');
await enter(pT, 'QRCO');
ok(await waitFor(async () => (await pB.locator('#mg.on.kind-qr2.guest').count()) === 1 && (await pA.locator('#mg.on.kind-qr2.guest').count()) === 1), 'QRCO — у Медика и Инженера игра открылась сама');
ok(await waitFor(async () => /ЖДЁМ: Медик Тест$/.test(await pT.locator('#mg-qrst').textContent())), 'ведущий ждёт, пока Медик наведёт камеру');
await see(pB, 'QR-T');
await sleep(1500);
ok((await mgs(pT)).aim === true, 'чужой QR (Психолога) у Медика не подходит');
await see(pB, 'QR-B');
ok(await waitFor(async () => (await mgs(pT)).aim === false && (await mgs(pB)).aim === false && (await mgs(pA)).aim === false), 'все навели камеры на свои QR — игра началась у всех');
let cs = await mgs(pT);
ok(cs.asker === 'aT' && cs.answerer === 'aB', 'этап 1: спрашивает Психолог, отвечает Медик');
ok(await waitFor(async () => (await pA.locator('#mg-play .co-wait').count()) === 1), 'третий (Инженер) — «кто кого спрашивает», держит свой QR');
ok(await waitFor(async () => (await pT.locator('#mg-play button.co-o').count()) === 2 && (await pB.locator('#mg-play .co-o.co-col').count()) === 2 && (await pB.locator('#mg-play button.co-o').count()) === 0),
  'у ведущего — «НУЖНЫЙ ВАРИАНТ» и серые кнопки, у отвечающего — варианты в цветах');
await pT.screenshot({ path: `${shots}/mech-29-co-ask.png` }); await pB.screenshot({ path: `${shots}/mech-29-co-answer.png` });
let rr = await coRound(pT, pB, false);
ok(rr.right && rr.ok, 'ведущий выбрал вариант нужного цвета (' + rr.right + ')');
ok(await waitFor(async () => (await mgs(pT)).stage === 1 && (await mgs(pB)).stage === 1 && (await mgs(pA)).stage === 1), 'этап 2 у всех');
cs = await mgs(pT);
ok(cs.asker === 'aB' && cs.answerer === 'aA', 'этап 2: роли по кругу — Медик спрашивает Инженера');
rr = await coRound(pB, pA, true);
ok(rr.ok && await waitFor(async () => (await mgs(pT)).err === 1 && (await mgs(pA)).err === 1), 'неверный вариант (с телефона участника) — ошибка у всех');
cs = await mgs(pT);
ok(cs.stage === 1 && cs.asker === 'aB', 'после ошибки — новый расклад, роли те же');
await see(pA, '');
ok(await waitFor(async () => (await mgs(pT)).lost && (await pB.locator('#mg.qr-off').count()) === 1 && (await pA.locator('#mg.qr-off').count()) === 1, 6000), 'Инженер потерял QR — помехи у всех');
ok(/Инженер Тест/.test(await pB.locator('#mg-qrst').textContent()), 'у всех видно, чей QR потерян');
await pB.screenshot({ path: `${shots}/mech-29-co-lost.png` });
await coTapL(pB, 'А'); await coTapL(pB, 'Б'); await sleep(700);
ok((await mgs(pT)).err === 1 && (await mgs(pT)).stage === 1, 'при помехах выбор не принимается');
await see(pA, 'QR-A');
ok(await waitFor(async () => !(await mgs(pT)).lost && !(await pB.locator('#mg.qr-off').count())), 'QR вернулся — помехи сняты у всех');
rr = await coRound(pB, pA, false);
ok(rr.ok && await waitFor(async () => (await mgs(pT)).stage === 2), 'этап 3');
cs = await mgs(pT);
ok(cs.asker === 'aA' && cs.answerer === 'aT', 'этап 3: Инженер спрашивает Психолога');
rr = await coRound(pA, pT, false);
ok(rr.ok && await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ' && (await endTxt(pB)) === 'УСПЕХ' && (await endTxt(pA)) === 'УСПЕХ'), 'три этапа — «УСПЕХ» у всех');
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'КОНТУР СОБРАН'), 'действие успеха — у того, кто запустил');
await closeDlg(pT);
for (const p of [pB, pA]) if (await p.locator('#mg.on').count()) await p.evaluate(() => document.getElementById('mg-ok').click());
// вдвоём: напарник вышел — провал
await see(pB, 'QR-B');
await sleep(300);
await enter(pT, 'QRCO2');
ok(await waitFor(async () => (await mgs(pB)).guest && !(await mgs(pB)).aim && !(await mgs(pT)).aim), 'QRCO2 — вдвоём, игра началась');
await pB.evaluate(() => document.getElementById('mg-back').click());
ok(await waitFor(async () => (await endTxt(pT)) === 'ПРОВАЛ' && /НАПАРНИК ВЫШЕЛ/.test(await pT.locator('#mg-end-x').textContent())), 'напарник вышел — у запустившего провал');
await closeDlg(pT); await mgOk(pT); await sleep(200); await closeDlg(pT);
// пульт запустил игру обоим сразу — ведущим остаётся один (у кого id меньше), второй — участник
// П31: камеры в этот момент не видят QR — иначе ведущий, уже увидевший QR, не уступает (проверка упала локально 1 раз из 2)
await see(pT, ''); await see(pB, ''); await sleep(400);
await Promise.all([pT.evaluate(() => window.sgPlayer.P.startGame('mg9')), pB.evaluate(() => window.sgPlayer.P.startGame('mg9'))]);
ok(await waitFor(async () => (await mgs(pT)).guest === true && (await mgs(pB)).guest === false && (await mgs(pB)).kind === 'qr2'), 'запуск обоим — ведущий один (Медик), Психолог — участник');
await see(pT, 'QR-T'); await see(pB, 'QR-B');
ok(await waitFor(async () => !(await mgs(pB)).aim), 'и игра пошла');
await pT.evaluate(() => document.getElementById('mg-back').click());
ok(await waitFor(async () => (await endTxt(pB)) === 'ПРОВАЛ'), 'участник вышел — провал у ведущего');
await closeDlg(pB); await mgOk(pB); await sleep(200); await closeDlg(pB);
for (const p of [pT, pB, pA]) await p.evaluate(() => { delete window.SG_QR_SEE; });

console.log('П30: развилки в мини-играх — окно выбора, наблюдение, один раз навсегда, голос и время, вдвоём (06, 165, 168)');
for (const p of [pT, pB, pA]) await closeDlg(p);
await pM.evaluate(() => { window.__gm = []; window.sgPlayer.P.on('msg', (o) => { if (o.kind === 'game') window.__gm.push(o.body); }); });
const gm = () => pM.evaluate(() => window.__gm);
const wst = (p) => p.evaluate(() => window.sgPlayer.P.mgWatchStat());
const wClose = (p) => p.evaluate(() => document.getElementById('mgw-close').click());
const forkBtn = (p, t) => p.evaluate((t) => { const b = [...document.querySelectorAll('#mg-fork-b .mg-fork-o')].find((x) => x.querySelector('b').textContent === t); if (b) b.click(); return !!b; }, t);
const pv = (p, n) => p.evaluate((n) => String(window.SG.varValue(window.sgPlayer.game(), window.sgPlayer.P.state.vars, n, 'aT')), n);
// никто не играет — обычный отказ кода
await enter(pB, 'CALIB');
ok(await waitFor(async () => /НУЖЕН ДОПУСК/.test(await text(pB))), 'CALIB не Психологу, пока никто не играет — отказ «НУЖЕН ДОПУСК»');
await closeDlg(pB);
// «обходной канал» ещё закрыт (нет записи): исход один — без окна
await see(pT, 'REACTOR-2');
await enter(pT, 'CALIB');
ok(await waitFor(async () => (await mgs(pT)).id === 'mg10' && (await mgs(pT)).aim === false), 'CALIB — калибровка пошла');
await enter(pB, 'CALIB');
ok(await waitFor(async () => { const w = await wst(pB); return !!w && /Психолог Тест/.test(await pB.locator('#mgw-title').textContent()) && /ЭТАП \d \/ 2/.test(w.text); }), 'Медик ввёл тот же код во время игры — видит её ход, а не отказ');
await pB.screenshot({ path: `${shots}/mech-30-watch.png` });
ok(await waitFor(async () => (await mgs(pT)).stage >= 1, 6000), 'этап 1 пройден');
let fs = await mgs(pT);
ok(!fs.fork && fs.br.fk10 === 'b10a' && !(await pT.locator('#mg.forking').count()), 'исход один («обходной канал» не открыт) — без окна развилки');
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ', 8000) && /Реактор откалиброван/.test(await pT.locator('#mg-end-x').textContent()), 'калибровка — «УСПЕХ»');
ok(await waitFor(async () => { const w = await wst(pB); return !!w && w.ph === 'end' && /УСПЕХ/.test(w.text); }), 'у наблюдателя — итог');
await wClose(pB);
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'РЕАКТОР ОТКАЛИБРОВАН'), 'общие действия успеха');
await closeDlg(pT);
// нашёл схему — исход открылся по условию
await enter(pT, 'FOUND');
ok(await waitFor(async () => /обходного канала/.test(await text(pT))), 'FOUND — «найдена схема»');
await closeDlg(pT);
ok(await waitFor(async () => (await pv(pT, 'found')) === '1'), 'личная переменная found = 1');
await enter(pT, 'CALIB');
ok(await waitFor(async () => (await mgs(pT)).aim === false), 'снова CALIB');
ok(await waitFor(async () => !!(await mgs(pT)).fork, 6000), 'после этапа 1 — развилка');
fs = await mgs(pT);
ok(fs.fork.list.join('|') === 'КАЛИБРОВАТЬ|ОТКРЫТЬ ОБХОДНОЙ КАНАЛ' && (await pT.locator('#mg.forking.fork-alarm').count()) === 1, 'у выбирающего — тревожное окно и два исхода');
ok(/Заметят — тревога/.test(await pT.locator('#mg-fork-b').textContent()) && /ДОСТУП К ЯДРУ/.test(await pT.locator('#mg-fork-t').textContent()), 'выбирающий видит последствия исходов');
await pT.screenshot({ path: `${shots}/mech-30-fork.png` });
await enter(pB, 'CALIB');
ok(await waitFor(async () => { const w = await wst(pB); return !!w && /ЭТАП 2 \/ 2 · ИДЁТ РАБОТА/.test(w.text); }), 'наблюдатель во время выбора — обычный этап');
ok(!/ОБХОДН|ВЫБОР|ЯДР/.test((await wst(pB)).text) && !(await pB.locator('#mg-watch.fork-alarm').count()), 'наблюдатель не видит исходов и тревоги');
await pB.screenshot({ path: `${shots}/mech-30-watch-fork.png` });
await see(pT, '');
await sleep(2600);
fs = await mgs(pT);
ok(!fs.lost && !fs.done && !!fs.fork, 'пока окно выбора — камера на QR не нужна (без помех и провала)');
await see(pT, 'REACTOR-2');
ok(await forkBtn(pT, 'ОТКРЫТЬ ОБХОДНОЙ КАНАЛ'), 'нажат «ОТКРЫТЬ ОБХОДНОЙ КАНАЛ»');
ok(await waitFor(async () => { const m = await mgs(pT); return !m.fork && m.br.fk10 === 'b10b'; }), 'выбор принят — игра дальше');
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ', 8000) && /Обходной канал открыт/.test(await pT.locator('#mg-end-x').textContent()), 'итог — текст исхода');
ok(await waitFor(async () => { const w = await wst(pB); return !!w && w.ph === 'end' && /Реактор откалиброван/.test(w.text) && !/бходн/.test(w.text); }), 'наблюдатель видит «что видят другие» — «Реактор откалиброван.»');
await wClose(pB);
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'КАНАЛ ОТКРЫТ'), 'действия исхода — вместо общих');
await closeDlg(pT);
ok(await waitFor(async () => { const g = await gm(); return g.some((b) => b.fork === 'fk10' && b.branchName === 'ОТКРЫТЬ ОБХОДНОЙ КАНАЛ' && b.acc === 'aT') && g.some((b) => b.game === 'mg10' && b.res === 'ok' && (b.branches || []).includes('ОТКРЫТЬ ОБХОДНОЙ КАНАЛ')); }), 'пульт получил выбор и итог');
ok(await waitFor(async () => /^(да|true)$/.test(await pv(pT, 'bypass'))), 'выбор записан в личную переменную bypass = да');
// повтор — тот же исход, без окна (один раз навсегда)
await enter(pT, 'CALIB');
ok(await waitFor(async () => (await mgs(pT)).aim === false), 'CALIB в третий раз');
ok(await waitFor(async () => (await mgs(pT)).stage >= 1, 6000), 'этап 1');
fs = await mgs(pT);
ok(!fs.fork && fs.br.fk10 === 'b10b', 'исход выбран раньше — тот же, без окна');
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ', 8000) && /Обходной канал открыт/.test(await pT.locator('#mg-end-x').textContent()), 'и тот же итог');
await closeDlg(pT); await mgOk(pT); await sleep(300); await closeDlg(pT);
// два выбора голосом: развилка после успеха, исход голосом; у другого — 4 с без выбора → первый исход
const gfStage = async (p) => {
  await enter(p, 'GAMEF');
  ok(await waitFor(async () => (await p.locator('#mg.on.kind-voice2 .mg-opt.can').count()) === 2), 'GAMEF — два выбора');
  await p.evaluate(() => { const b = [...document.querySelectorAll('#mg .mg-opt')].find((x) => x.textContent === 'открыть'); if (b) b.click(); });
  const r = await waitFor(async () => !!(await mgs(p)).fork);
  ok(r, 'после успеха — развилка' + (r ? '' : ' — ' + JSON.stringify(await mgs(p)) + ' ' + (await p.locator('#mg').textContent().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)));
};
await gfStage(pA);
const ph = await pA.evaluate(() => window.sgPlayer.P.mgPhrases().map((x) => x.text));
ok(ph.join('|') === 'запереть|оставить', 'фразы исходов — в голосе: ' + ph.join(', '));
await pA.evaluate(() => { const x = window.sgPlayer.P.mgPhrases().find((y) => y.text === 'оставить'); window.sgPlayer.P.mgVoice(x.id); });
ok(await waitFor(async () => (await endTxt(pA)) === 'УСПЕХ') && /оставлен открытым/.test(await pA.locator('#mg-end-x').textContent()), 'исход голосом — «Шлюз оставлен открытым.»');
await closeDlg(pA); await mgOk(pA); await sleep(300); await closeDlg(pA);
await gfStage(pB);
ok(await waitFor(async () => (await endTxt(pB)) === 'УСПЕХ', 9000) && /Шлюз заперт/.test(await pB.locator('#mg-end-x').textContent()), '4 с без выбора — первый исход «Шлюз заперт.»');
await closeDlg(pB); await mgOk(pB); await sleep(300); await closeDlg(pB);
// вдвоём: посередине «каждый сам себе» (у Медика тайно «САБОТАЖ»), после успеха выбирает ведущий
for (const p of [pT, pB]) await closeDlg(p);
await see(pT, 'QR-T'); await see(pB, 'QR-B');
await enter(pT, 'COFORK');
ok(await waitFor(async () => (await mgs(pB)).guest && !(await mgs(pB)).aim && !(await mgs(pT)).aim), 'COFORK — вдвоём, игра началась');
let cr = await coRound(pT, pB, false);
ok(cr.ok, 'этап 1 (Психолог спрашивает Медика)');
ok(await waitFor(async () => !!(await mgs(pB)).fork && !!(await mgs(pT)).fork), 'развилка «каждый сам себе» — у обоих');
ok(await waitFor(async () => ((await mgs(pB)).fork.list || []).length === 2 && (await pB.locator('#mg.forking.fork-alarm').count()) === 1), 'у Медика — свой выбор из двух, тревожное окно');
ok((await mgs(pT)).fork.mine === 'b12a' && !(await pT.locator('#mg.fork-alarm').count()) && /ИДЁТ ОБРАБОТКА/.test(await pT.locator('#mg-fork-x').textContent()), 'у Психолога исход один — без выбора, «ИДЁТ ОБРАБОТКА…»');
await pB.screenshot({ path: `${shots}/mech-30-co-each.png` });
ok(await forkBtn(pB, 'САБОТАЖ'), 'Медик тайно выбрал «САБОТАЖ»');
ok(await waitFor(async () => { const m = await mgs(pT); return !m.fork && m.stage === 1 && m.fb && m.fb.fk12a && m.fb.fk12a.aB === 'b12b'; }), 'ведущий дождался всех — игра дальше');
cr = await coRound(pB, pT, false);
ok(cr.ok && await waitFor(async () => { const m = await mgs(pT); return !!m.fork && m.fork.by === 'lead'; }), 'этап 2 — развилка ведущего');
ok(await waitFor(async () => /ВЕДУЩИЙ ВЫБИРАЕТ/.test(await pB.locator('#mg-fork-x').textContent())) && (await pB.locator('#mg-fork-b .mg-fork-o').count()) === 0, 'участник — «ВЕДУЩИЙ ВЫБИРАЕТ…», без кнопок');
ok(await forkBtn(pT, 'В ЖУРНАЛ'), 'ведущий выбрал «В ЖУРНАЛ»');
ok(await waitFor(async () => (await endTxt(pT)) === 'УСПЕХ' && (await endTxt(pB)) === 'УСПЕХ'), 'успех у обоих');
ok(/Записано в журнал/.test(await pT.locator('#mg-end-x').textContent()) && /Саботаж удался/.test(await pB.locator('#mg-end-x').textContent()), 'тексты: у ведущего — его исход, у Медика — свой');
await closeDlg(pT); await mgOk(pT);
ok(await waitFor(async () => (await title(pT)) === 'В ЖУРНАЛЕ'), 'у ведущего — действия его исхода');
await closeDlg(pT);
await closeDlg(pB); await mgOk(pB);
const tB = [];
while (tB.length < 4 && await waitFor(async () => (await dlgOn(pB)) > 0, 2500)) { tB.push(await title(pB)); await pB.locator('#dlg .dlg-btns .btn').last().click(); await sleep(300); }
ok(tB.includes('САБОТАЖ') && tB.includes('В ЖУРНАЛЕ') && !tB.includes('КОНТУР-2 СОБРАН'), 'у Медика — свой исход целиком и «у всех участников» из исхода ведущего: ' + tB.join(', '));
for (const p of [pT, pB, pA]) await p.evaluate(() => { delete window.SG_QR_SEE; });

// П31 (06, 169–170): кнопки у кода на выбор и точка «новое»

console.log('Камеры вместе (П73; 06, 541, 882)');
for (const p of [pA, pB, pT]) { await M.closeDlg(p); await M.see(p, ''); await p.evaluate(() => { const P = window.sgPlayer.P; P.game.games.push(window.SG.normGame({ id: 'mgAll', kind: 'qrall', name: 'Вместе', title: 'ДЕРЖИМ СТРОЙ', stages: 1, holdSec: 3, stageSec: 0, qrEvery: 1, qrLost: 30, qrLostMax: 0,
  partners: ['aA', 'aB', 'aT'], qrList: ['K1', 'K2', 'K3'], crewColor: '#33aaff', okText: 'Строй держится', okActions: [{ type: 'notify', title: 'СТРОЙ', text: 'Готово', to: 'self', co: true }] })); }); }
await pA.evaluate(() => window.sgPlayer.P.startGame('mgAll', 1));
const crew = (p) => p.evaluate(() => { const e = document.querySelector('#mg-crew'); return e.hidden ? '' : [...e.querySelectorAll('span')].map((x) => x.className).join() + '|' + e.style.borderColor; });
ok(await waitFor(async () => (await crew(pB)) === 'no,no,no|rgb(51, 170, 255)' && (await crew(pT)) === 'no,no,no|rgb(51, 170, 255)'), 'у всех троих — группа, её цвет и список');
await M.see(pA, 'K1'); await M.see(pB, 'K1'); await M.see(pT, 'K3');
ok(await waitFor(async () => /^ok,no,ok/.test(await crew(pT))) && (await M.mgs(pA)).aim, 'двое на одном коде — второй не засчитан, не начинается');
await pT.screenshot({ path: `${M.shots}/mech-54-crew.png` });
await M.see(pB, 'K2');
ok(await waitFor(async () => !(await M.mgs(pA)).aim) && await waitFor(async () => /ЗАГРУЗКА [1-9]/.test(await pB.locator('#mg-play').textContent())), 'каждый на своём — загрузка идёт, видна всем');
await M.see(pT, '');
ok(await waitFor(async () => (await M.mgs(pA)).lost && /^ok,ok,no/.test(await crew(pB))), 'один отвёл камеру — стоит, видно кто');
const prAll = (await M.mgs(pA)).prog; await M.sleep(700);
ok(Math.abs((await M.mgs(pA)).prog - prAll) < 0.3, 'загрузка не растёт');
await M.see(pT, 'K3');
ok(await waitFor(async () => (await M.endTxt(pA)) === 'УСПЕХ' && (await M.endTxt(pT)) === 'УСПЕХ', 12000), 'все вернулись — успех у всех');
for (const p of [pA, pB, pT]) await M.mgOk(p);
ok(await waitFor(async () => (await M.title(pB)) === 'СТРОЙ'), 'действия «у всех участников»');
for (const p of [pA, pB, pT]) { await M.closeDlg(p); await M.see(p, ''); }
await pA.evaluate(() => window.SGNet.set('auto:aT', true)); await waitFor(() => pA.evaluate(() => !!window.SGNet.state['auto:aT']));
await pA.evaluate(() => window.sgPlayer.P.startGame('mgAll', 1));
ok((await M.mgs(pA)).parts.join() === 'aA,aB', 'кто в авторежиме — не участвует');
await pA.evaluate(() => { window.sgPlayer.P.closeTop(); window.SGNet.set('auto:aT', null); }); await M.sleep(400);
for (const p of [pA, pB]) await M.mgOk(p);

await M.finish('камера и развилки');
