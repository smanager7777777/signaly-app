// СИГНАЛЫ — П64 (К12): сцены — потасовка, выстрел, сцена после него. node tests/mech-scene.mjs [путь к playwright] [папка снимков]
import { mechSetup } from './mech-common.mjs';
const M = await mechSetup('scene');
const { pA, pB, pT, pM, ok, sleep, waitFor, shots, closeDlg, title, text } = M;
const PAGES = [pA, pB, pT, pM];

console.log('Правила (06, 187, 863, 881)');
const pure = await pA.evaluate(() => {
  const S = window.SG, o = { cheat: 'c', final: false, lives: 2, maxDraw: 2 }, y0 = { a: 'a', b: 'c', la: 0, lb: 0, dr: 0, t: 1 };
  const t = (y, a, b, f) => S.duelTurn(y, a, b, Object.assign({}, o, { final: !!f }));
  const p7 = S.duelPairs(['1', '2', '3', '4', '5', '6', '7']);
  let d = y0; for (let i = 0; i < 3; i++) d = t(d, 'r', 'r');
  const f1 = t(y0, 'r', 'p', true), f2 = t(f1, 'r', 'p', true), f3 = t(f2, 'r', 'p', true);
  return { p7: p7.pairs.length === 3 && !!p7.free && new Set(p7.pairs.flat().concat(p7.free)).size === 7,
    win: ['rs', 'sp', 'pr'].every((x) => t(y0, x[0], x[1]).res.w === 'a') && t(y0, 's', 'r').res.w === 'c', draw: d.win === '-', out: t(t(y0, 'r', 's'), 'r', 's').win === 'a',
    cheat: f1.res.w === 'a' && f1.res.cb === 's' && f2.res.w === 'c' && f3.win === 'a',
    vic: [S.duelVictim(['x', 'me', 'c'], 'me', 'c'), S.duelVictim(['x', 'c'], 'me', 'c'), S.duelVictim(['x', 'z'], 'me', 'c', 0.9)].join() };
});
ok(pure.p7, 'семеро: три пары и один без боя');
ok(pure.win && pure.out && pure.draw, 'камень — ножницы — бумага; два проигрыша — выбыл; ничьих больше предела — оба');
ok(pure.cheat, 'мошенник в финале: первая и третья части — всегда проигрыш, вторая — честная');
ok(pure.vic === 'me,c,z', 'цель: себя — в себя, мошенник — в него, иначе случайно: ' + pure.vic);
const dz = await pA.evaluate(() => {
  const g = { accounts: ['a', 'b', 'c', 'v'].map((id) => ({ id })), shared: [{ name: 'm', personal: true, byAcc: {} }, { name: 'x', personal: true, byAcc: {} }, { name: 'k' }],
    res: [{ id: 'M', var: 'm' }, { id: 'X', var: 'x' }], cabinet: { on: true, res: 'M', var: 'k' }, deps: [{ acc: 'a', res: ['X'] }] };
  const run = (m, x) => { g.shared[0].byAcc = m; g.shared[1].byAcc = x; const l = window.SG.doseReset(g, {}, 5, 'v'); const c = l.find((q) => q.name === 'k').value;
    const sum = (n) => { const w = l.filter((q) => q.name === n); return w.reduce((s, q) => s + q.value, 0); }; return { c, m: sum('m'), x: sum('x'), av: l.some((q) => q.name === 'x' && q.accs[0] === 'a' && q.value > 0), v: l.some((q) => q.accs && q.accs[0] === 'v' && q.value > 0) }; };
  return [run({ a: 7 }, { v: 1 }), run({ v: 1 }, { a: 2 })];
});
ok(dz[0].x === 1 && dz[0].m === 4 && dz[0].c === 0 && !dz[0].v && !dz[0].av, 'после сцены — пять доз на всех: сначала не из шкафчика: ' + JSON.stringify(dz[0]));
ok(dz[1].x === 2 && !dz[1].av && dz[1].m === 1 && dz[1].c === 2, 'меньше пяти — остальное в шкафчике: ' + JSON.stringify(dz[1]));

console.log('Потасовка вдвоём (06, 187, 881)');
for (const p of PAGES) { await closeDlg(p); await p.evaluate(() => {
  const g = window.sgPlayer.P.game;
  g.duel = window.SG.normDuel({ on: true, pickSec: 2, restSec: 3, cheat: 'aB', fallInfo: g.blocks[0].id, doseLeft: 5 });
  window.SG_SCENE = { fall: 600, gone: 600, dead: 600, back: 600 }; window.SG_COL_MS = 1200;
}); }
await pM.evaluate(() => { window.__ev = []; window.sgPlayer.P.on('msg', (o) => { if (o.kind === 'event') window.__ev.push(o.body.name); }); });
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'duel', to: ['aA', 'aB'] }]));
const dv = (p) => p.evaluate(() => { const b = document.querySelector('#duelw'); return b.hidden ? '' : b.className + '|' + b.textContent; });
ok(await waitFor(async () => /СОПЕРНИК.*Медик/.test(await dv(pA)) && /СОПЕРНИК.*Инженер/.test(await dv(pB))), 'обоим — кто соперник');
ok(await waitFor(async () => /^play/.test(await dv(pA)) && /^play/.test(await dv(pB)), 5000), 'выбор: три луча');
await pA.evaluate(() => window.sgPlayer.P.duelPick('p')); await pB.evaluate(() => window.sgPlayer.P.duelPick('s'));
await sleep(150);
await pA.screenshot({ path: `${shots}/mech-37-duel.png` });
const dp = () => pM.evaluate(() => window.SGNet.state['dp:0'] || {});
ok(await waitFor(async () => (await dp()).t === 2, 7000), 'ход посчитан');
let y = await dp();
ok(y.res.w === 'aA' && (y.a === 'aB' ? y.la : y.lb) === 1, 'финал, часть 1: мошенник проиграл, хоть и выбрал ножницы против бумаги');
ok(await waitFor(async () => /ВЫ ВЫИГРАЛИ/.test(await dv(pA)) && /ВЫ ПРОИГРАЛИ/.test(await dv(pB))), 'итог хода — у обоих');
await waitFor(async () => /^play/.test(await dv(pB)), 5000);
ok(await waitFor(async () => (await pB.locator('.duel-rad .mid').count()) === 1) && !(await pA.locator('.duel-rad .mid').count()), 'часть 2: мошенник видит выбор соперника, соперник — нет');
await pB.evaluate(() => window.sgPlayer.P.duelPick('r'));
ok(await waitFor(async () => (await pM.evaluate(() => (window.SGNet.state.duel || {}).win)) === 'aA', 15000), 'победитель определён');
ok(await waitFor(async () => /ОТДАЙТЕ ПРЕДМЕТ.*Инженер/.test(await dv(pB))), 'остальным — отдать победителю');
await pA.locator('#duelw [data-a=got]').click();
await waitFor(async () => (await pA.locator('#duelw [data-v]').count()) > 2);
await pA.locator('#duelw [data-v=aC]').click();
ok(await pA.locator('#duelw [data-a=fire]').isDisabled(), 'цель одна — стрелять нельзя');
await pA.locator('#duelw [data-v=aB]').click();
await pA.locator('#duelw [data-a=fire]').click();
ok(await waitFor(async () => (await pM.evaluate(() => (window.SGNet.state.scene || {}).victim)) === 'aB') && (await dv(pA)) === '', 'выстрел: мошенник среди целей — в него; экран потасовки закрыт');

console.log('Сцена (06, 418, 863)');
const sv = (p) => p.evaluate(() => { const b = document.querySelector('#scenew'); return b.hidden ? '' : b.className + '|' + b.textContent; });
ok(await waitFor(async () => /^fall victim/.test(await sv(pB)) && /^fall\|./.test(await sv(pA))), 'у жертвы темно, у остальных — только разделы сцены');
await pA.screenshot({ path: `${shots}/mech-38-scene.png` });
await pM.evaluate(() => window.SGNet.msg(['acc:aB'], 'notify', { title: 'ПОЗЖЕ', text: 'ждёт' }));
await sleep(500);
ok(!(await pB.locator('#dlg.on').count()), 'жертве уведомление не показывается');
await pA.evaluate(() => window.sgPlayer.P.sendChat('acc:aB', 'ты живой?'));
ok((await title(pA)) === 'НЕ ДОСТАВЛЕНО', 'сообщение жертве — «не доставлено»');
await closeDlg(pA);
const next = () => pM.evaluate(() => window.sgPlayer.P.sceneSkip());
await next();
ok(await waitFor(async () => /^gone\|/.test(await sv(pA)) && /ВЫЙДИТЕ/.test(await sv(pB))), 'заставка у остальных, жертве — выйти');
await next();
ok(await waitFor(async () => (await sv(pA)) === '' && /^dead victim/.test(await sv(pB))), 'дальше — телефон как обычно, жертва ещё «не доставлено»');
await next();
ok(await waitFor(async () => /ПЕРЕЗАГРУЗКА/.test(await sv(pB))), 'возвращение: выбор цвета');
const c0 = await pB.evaluate(() => window.sgPlayer.P.curHex());
await pB.evaluate(() => { const b = [...document.querySelectorAll('#scenew [data-col]')].pop(); b.click(); });
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.curHex())) !== c0, 3000), 'цвет сменился');
await next();
ok(await waitFor(async () => (await title(pB)) === 'ПОЗЖЕ'), 'сцена кончилась — отложенное уведомление пришло');
const evs = await pM.evaluate(() => window.__ev.join());
ok(/duel-start,(.*,)?duel-win,(.*,)?duel-got,(.*,)?shot,scene-gone,scene-dead,scene-back,scene-end/.test(evs) && evs.split(',').length === new Set(evs.split(',')).size, 'события терминалу и правилам — по одному: ' + evs);
await closeDlg(pB);

await M.finish('СЦЕНЫ');
