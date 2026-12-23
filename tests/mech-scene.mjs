// СИГНАЛЫ — П64–П69 (К12): сцены — потасовка, выстрел, сцена после него; кража, багаж, экспедиция; рекреация, тест; речь; планшеты; каскад. node tests/mech-scene.mjs [путь к playwright] [папка снимков]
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


console.log('Кража, блок, долг (П65; 06, 546, 591, 621)');
for (const p of PAGES) { await p.evaluate(() => {
  const g = window.sgPlayer.P.game, S = window.SG;
  g.duel = S.normDuel({});
  g.res = [S.normRes({ id: 'rsT', name: 'Тоник', var: 'tonic' })];
  g.theft = S.normTheft({ on: true, boss: 'aT', noTexts: 'Показалось' });
  g.rooms.push(S.normRoom({ id: 'rmA', name: 'Каюта А', code: 'QR-ROOM-A', status: 'open', owner: 'aA' }), S.normRoom({ id: 'rmB2', name: 'Каюта Б', code: 'QR-ROOM-B', status: 'open', owner: 'aB' }));
  g.bags = [S.normBag({ id: 'bg1', name: 'Сумка', code: 'QR-BAG', owner: 'aA', n: 1, items: [{ who: ['aB'], text: 'Старый билет.' }, { text: 'Монета.' }] })];
  g.trips = [S.normTrip({ id: 'tr1', name: 'ПОХОД', code: 'QR-TRIP', who: ['aA', 'aB'], points: [{ id: 'p1', title: 'Скала', code: 'QR-BAG', text: 'Скала.' }, { id: 'p2', title: 'Мост', code: 'QR-ROOM-A', need: 2, text: 'Мост.' }] })];
  g.tasks.push(S.normTask({ id: 'vVi', title: 'Проверить фильтр', chapter: 1, opt: true, open: 'manual', who: ['aB'], perf: 'visit', perfSys: 'rmA' }));
  Object.assign(window, { SG_VISIT_MS: 6000 });
}); await closeDlg(p); }
const setD = async (acc, v) => { await pM.evaluate(([a, n]) => window.sgPlayer.P.doActions([{ type: 'term', name: 'tonic', op: '=', value: n, accs: [a] }]), [acc, v]); await sleep(250); };
const dose = (p, a) => p.evaluate((x) => window.sgPlayer.P.doseCount('rsT', x), a);
const scan = (p, c, app) => p.evaluate(([a, b]) => window.sgPlayer.enter(a, 'scan', b || ''), [c, app]);
const press = (p, re) => p.locator('#dlg.on .dlg-btns .btn').filter({ hasText: new RegExp(re) }).first().click();
const blk = (p) => p.evaluate(() => { const b = document.querySelector('#blkw'); return b.hidden ? '' : b.className + '|' + b.textContent; });
const breakIn = async (p, c) => { await scan(p, c, 'spec'); await press(p, '^ДА$'); await sleep(300); };
await setD('aA', 1); await setD('aB', 0);
await breakIn(pB, 'QR-ROOM-A');
ok(await waitFor(async () => (await dose(pB, 'aB')) === 1 && (await dose(pB, 'aA')) === 0) && (await title(pB)) === 'ПОЛУЧЕН ПРЕДМЕТ', 'проник — доза владельца у вора');
await closeDlg(pB);
await scan(pA, 'QR-ROOM-A', 'look');
ok(await waitFor(async () => /^alarm\|.*ПОДНЯТЬ ТРЕВОГУ/.test(await blk(pA))) && (await pA.locator('#blkw [data-acc]').count()) === 3 && /Показалось/.test(await blk(pA)), 'владелец вовремя у своей каюты — тревога: трое и отмена');
await pA.screenshot({ path: `${shots}/mech-39-alarm.png` });
await pA.locator('#blkw [data-acc=aB]').click();
ok(await waitFor(async () => /ЗАБЛОКИРОВАНО.*КАПИТАНУ.*МИН/.test(await blk(pB)) && (await dose(pA, 'aA')) === 1), 'виновный: экран закрыт, доза вернулась');
ok((await pB.locator('#blkw svg, #blkw canvas, #blkw img').count()) > 0, 'на экране — QR');
await closeDlg(pA); await closeDlg(pT);
await scan(pT, 'SGBLKaB', 'look');
ok((await title(pT)) === 'Медик Тест' && (await pT.locator('#dlg .dlg-btns .btn').allTextContents()).join() === 'ПРОДЛИТЬ НАКАЗАНИЕ,НИЧЕГО,ПОНЯТЬ И ПРОСТИТЬ', 'капитан: три ответа');
await press(pT, 'ПРОСТИТЬ');
ok(await waitFor(async () => (await blk(pB)) === ''), 'простил — экран открыт');
await setD('aA', 1); await setD('aB', 0);
await breakIn(pB, 'QR-ROOM-A'); await closeDlg(pB);
await scan(pA, 'QR-ROOM-A', 'look');
await waitFor(async () => /^alarm/.test(await blk(pA)));
const wrong = await pA.evaluate(() => [...document.querySelectorAll('#blkw [data-acc]')].map((b) => b.dataset.acc).find((x) => x !== 'aB'));
await pA.locator(`#blkw [data-acc=${wrong}]`).click();
ok(await waitFor(async () => /ЗАБЛОКИРОВАНО/.test(await blk(pA)) && !/КАПИТАНУ/.test(await blk(pA))), 'ложное подозрение — блок самому, без QR');
await pM.evaluate(() => window.SGNet.set('blk:aA', null));
await waitFor(async () => (await blk(pA)) === '');
// глава 2: долг и порицание
for (const p of PAGES) await p.evaluate(() => { window.sgPlayer.P.state.chapter = 2; });
await setD('aA', 1); await setD('aB', 0);
await breakIn(pB, 'QR-ROOM-A'); await closeDlg(pB);
await pB.evaluate(() => window.sgPlayer.P.hook('dose', 'rsT', { stolen: true })); await setD('aB', 0);
await scan(pA, 'QR-ROOM-A', 'look');
await waitFor(async () => /^alarm/.test(await blk(pA)));
await pA.locator('#blkw [data-acc=aB]').click();
ok(await waitFor(async () => /ПОПРОСИТЬ СНЯТЬ.*15 МИН/.test(await blk(pB))), 'глава 2: употребил — 15 минут, кнопка');
await pB.locator('#blkw .btn').click();
ok(await waitFor(async () => /КАПИТАНУ ИЛИ К ВЛАДЕЛЬЦУ/.test(await blk(pB))), 'нажал — QR');
await closeDlg(pA); await closeDlg(pT);
await scan(pT, 'SGBLKaB', 'look');
await press(pT, 'ОБЪЯВИТЬ');
ok(await waitFor(() => pM.evaluate(() => (window.SGNet.state.shame || {}).acc === 'aB')) && await waitFor(() => pM.evaluate(() => /^data:image/.test((window.SGNet.state['blk:aB'] || {}).photo || ''))), 'объявить — терминалу, снимок сделан');
await scan(pA, 'SGBLKaB', 'look');
await press(pA, 'ДОЛЖЕН');
ok(await waitFor(async () => /СТАТЬ ДОЛЖНИКОМ/.test(await blk(pB))), 'владелец: «будешь должен» — вопрос вору');
await pB.locator('#blkw .btn').first().click();
ok(await waitFor(async () => (await blk(pB)) === ''), 'согласился — экран открыт');
const a0 = await dose(pA, 'aA');
await setD('aB', 1);
ok(await waitFor(async () => (await dose(pA, 'aA')) === a0 + 1 && (await dose(pA, 'aB')) === 0, 6000), 'первая полученная доза — в счёт долга');
await closeDlg(pB); await closeDlg(pA);
await breakIn(pB, 'QR-ROOM-A');
ok(await waitFor(async () => /ЗАБЛОКИРОВАНО/.test(await blk(pB)) && !/ПОПРОСИТЬ/.test(await blk(pB))), 'должник снова у той же каюты — сразу блок');
await pM.evaluate(() => window.SGNet.set('blk:aB', null));
await waitFor(async () => (await blk(pB)) === '');

console.log('Вход по заданию, багаж, экспедиция (П65; 06, 186, 191, 623, 882)');
for (const p of PAGES) { await p.evaluate(() => { window.sgPlayer.P.state.chapter = 1; }); await closeDlg(p); }
await pM.evaluate(() => window.SGNet.set('taskopen:vVi', { at: window.SGNet.now() }));
await waitFor(() => pB.evaluate(() => window.sgPlayer.P.tasksOpen().some((t) => t.id === 'vVi')));
await closeDlg(pB);
await scan(pB, 'QR-ROOM-A', 'use');
ok(/ОЖИДАНИЕ/.test(await text(pB)) && await waitFor(async () => /ДАТЬ ДОСТУП.*Медик Тест — Проверить фильтр/s.test(await text(pA))), 'владельцу — «дать доступ?»');
await press(pA, '^ДА$');
ok(await waitFor(() => pB.evaluate(() => window.sgPlayer.P.tasksDone().some((t) => t.id === 'vVi'))), 'дал — задание выполнено');
await waitFor(async () => (await pB.locator('#dlg.on').count()) > 0); await closeDlg(pB); await sleep(200); await closeDlg(pB); await closeDlg(pA);
await scan(pB, 'QR-BAG', 'use');
ok((await text(pB)) === 'Старый билет.', 'багаж: находка — по персонажу');
await closeDlg(pB);
await scan(pA, 'QR-BAG', 'use');
const bagT = await text(pA);
ok(/уже открывал/.test(bagT) && !/Монета|билет/.test(bagT), 'владельцу — «уже открывали»; находки кончились: ' + bagT.replace(/\s+/g, ' '));
await closeDlg(pA);
await scan(pA, 'QR-TRIP', 'look'); await press(pA, 'НАЧАТЬ');
await sleep(400);
ok(!(await pA.evaluate(() => !!window.sgPlayer.P.tripNow())), 'готов один — ещё не началась');
await scan(pB, 'QR-TRIP', 'look');
ok(/1 из 2/.test(await text(pB)), 'второму — сколько готовы');
await press(pB, 'НАЧАТЬ');
ok(await waitFor(() => pA.evaluate(() => !!window.sgPlayer.P.tripNow() && document.querySelector('#dayline').textContent === 'ПОХОД'), 4000), 'готовы все — началась, строка вверху');
await scan(pA, 'QR-BAG', 'use');
ok((await text(pA)) === 'Скала.', 'тот же QR — другое место');
await closeDlg(pA);
await scan(pA, 'QR-CABINET', 'look');
ok((await text(pA)) === 'НЕ ТО МЕСТО', 'чужой QR');
await closeDlg(pA);
await scan(pA, 'QR-ROOM-A', 'look');
ok(/ещё участников: 1/.test(await text(pA)), 'точка на двоих — нужен ещё один');
await scan(pB, 'QR-ROOM-A', 'look');
ok(await waitFor(() => pA.evaluate(() => !window.sgPlayer.P.tripNow() && !!window.SGNet.state['tripdone:tr1'])), 'вдвоём — последняя точка, экспедиция закончена');
await closeDlg(pA); await closeDlg(pB);
await scan(pA, 'QR-TRIP', 'look');
ok(!/НАЧАТЬ/.test((await pA.locator('#dlg .dlg-btns').textContent())), 'второй раз не начинается');
await closeDlg(pA);


console.log('Рекреация и психотест (П66; 06, 182, 412, 799, 882)');
for (const p of PAGES) { await p.evaluate(() => {
  const g = window.sgPlayer.P.game, S = window.SG;
  g.rest = S.normRest({ on: true, code: 'QR-REST', min: 10, perCh: 1, music: [{ code: 'QR-MUS1', title: 'Море', file: 'win.mp3' }, { code: 'QR-MUS2', title: 'Дождь', file: 'ev.mp3' }] });
  g.psy = [S.normPsy({ id: 'ps1', title: 'Пятна', by: 'aB', result: 'Спокоен.', steps: [
    { q: 'Что вы видите', flash: 'нет.png', a: [{ short: 'лес', long: 'Лес, полный птиц', par: 'покой: 2' }, { short: 'дым', long: 'Дым над домом', par: 'тревога: 2', stop: true }] },
    { q: 'Что вы забыли', a: [{ short: 'ключи', long: 'Ключи от дома', par: 'покой: 1' }, { short: 'всё', long: 'Почти всё', par: 'тревога: 3' }] }] })];
  Object.assign(window, { SG_FLASH_MS: 700, SG_FOG_MS: 200, SG_STOP_MS: 400 });
}); await closeDlg(p); }
await scan(pA, 'QR-MUS1', 'look');
ok(!(await pA.evaluate(() => window.sgPlayer.P.resting())) && (await pA.evaluate(() => window.sgPlayer.P.restMusic())), 'музыка без помещения — просто играет');
await closeDlg(pA);
await scan(pA, 'QR-REST', 'look');
ok(/Выберите музыку/.test(await text(pA)), 'помещение — выберите музыку');
await closeDlg(pA);
await scan(pA, 'QR-MUS1', 'look');
ok(/Запущена рекреация. 10 минут/.test(await text(pA)) && await pA.evaluate(() => window.sgPlayer.P.resting() && window.sgPlayer.P.restOn()), 'музыка — рекреация началась');
await pA.screenshot({ path: `${shots}/mech-40-rest.png` });
await closeDlg(pA);
ok(await waitFor(() => pA.evaluate(() => /РЕКРЕАЦИЯ 9:5/.test(document.querySelector('#dayline').textContent))), 'отсчёт — строкой вверху');
await pM.evaluate(() => window.SGNet.msg(['acc:aA'], 'notify', { title: 'ПОТОМ', text: '1' }));
await sleep(500);
ok(!(await pA.locator('#dlg.on').count()), 'уведомление ждёт');
await scan(pA, 'QR-MUS2', 'look');
ok((await title(pA)) === 'Дождь' && await pA.evaluate(() => window.sgPlayer.P.resting()), 'другая музыка — отдых продолжается');
await closeDlg(pA);
await scan(pA, 'QR-CABINET', 'look');
ok(await pA.evaluate(() => !window.sgPlayer.P.resting() && !window.sgPlayer.P.restMusic()), 'чужой QR — конец');
await pA.locator('#dlg .dlg-btns .btn').last().click();
ok(await waitFor(async () => (await title(pA)) === 'ПОТОМ', 3000), 'отложенное пришло');
await closeDlg(pA);
await scan(pA, 'QR-REST', 'look');
ok(/отдыхали достаточно/.test(await text(pA)), 'сверх нормы — нельзя');
await closeDlg(pA); await closeDlg(pB);
const psy = (p) => p.evaluate(() => { const b = document.querySelector('#psyw'); return b.hidden ? '' : b.className + '|' + b.textContent; });
ok(await pB.evaluate(() => window.sgPlayer.P.invItems().includes('psy')) && !(await pA.evaluate(() => window.sgPlayer.P.invItems().includes('psy'))), 'тесты — предмет только у ведущего');
await pB.evaluate(() => window.sgPlayer.P.psyScan('ps1', 'ID-ENGIN'));
ok(await waitFor(async () => /ПОДСКАЗКИ/.test(await psy(pA))), 'опрашиваемому — «включить подсказки?»');
await pA.locator('#psyw .btn').first().click();
ok(await waitFor(async () => /1 из 2.*Что вы видите.*СПРОСИЛ/.test(await psy(pB))), 'ведущему — фраза');
await pB.evaluate(() => window.sgPlayer.P.voiceHeard('скажите что вы видите тут', false));
ok(await waitFor(async () => /^acc flash/.test(await psy(pA)), 2000), 'произнёс — у опрашиваемого вспышка');
ok(await waitFor(async () => /Лес, полный птиц.*Дым над домом/.test(await psy(pA)), 4000) && await waitFor(async () => /лес.*дым/.test(await psy(pB))), 'потом — длинные ответы у него, короткие у ведущего');
ok(await waitFor(async () => /НЕ ГОВОРИ/.test(await psy(pA)), 3000) && !/НЕ ГОВОРИ/.test(await psy(pB)), 'подсказка «не говори» — только у него');
await pB.locator('#psyw [data-j="1"]').click();
await waitFor(async () => /2 из 2/.test(await psy(pB)));
await pB.locator('#psyw .btn').first().click();
await waitFor(async () => (await pB.locator('#psyw [data-j]').count()) === 2);
await pB.locator('#psyw [data-j="0"]').click();
await sleep(500);
ok(await waitFor(async () => /покой — 33 %.*тревога — 40 %.*Спокоен/.test(await psy(pB))) && (await psy(pA)) === '', 'конец: шкалы и вывод — ведущему');
await pB.locator('#psyw .btn').click();
ok(await waitFor(async () => (await psy(pB)) === ''), 'закрыл');


console.log('Речь с телефонов, строка вверху, голосование, журнал (П67; 06, 367, 884, 885, 888)');
for (const p of PAGES) { await p.evaluate(() => {
  const g = window.sgPlayer.P.game, S = window.SG;
  g.speeches = [S.normSpeech({ id: 'sp1', name: 'Проба', files: ['win.mp3', 'ev.mp3', 'win.mp3'], sec: 0.4, spread: 0.2 })];
  g.votes.push({ id: 'vW', name: 'В', title: 'ЧТО ВКЛЮЧИТЬ?', options: ['Раз', 'Два', 'Три'], seconds: 30, to: ['aA'], win: true, quiet: true });
  window.SG_JR_MS = 1500;
}); await closeDlg(p); }
const sp = await pA.evaluate(() => { const S = window.SG, g = window.sgPlayer.P.game, x = g.speeches[0], a = S.speechPlan(g, x, 1000, {}), b = S.speechPlan(g, x, 1000, {}); return { same: JSON.stringify(a) === JSON.stringify(b), who: new Set(a.map((q) => q.acc)).size, up: a.every((q, j) => !j || (q.at - a[j - 1].at >= 400 && q.at - a[j - 1].at <= 600)) }; });
ok(sp.same && sp.who === 3 && sp.up, 'план речи — одинаковый у всех, куски — с разных телефонов, по очереди');
for (const p of [pA, pB]) await p.evaluate(() => { const S0 = window.sgPlayer.P.game.accounts; window.sgPlayer.P.game.accounts.forEach((a) => { if (a.id !== 'aA' && a.id !== 'aB') a.tester = true; }); return S0.length; });
await pA.evaluate(() => window.sgPlayer.P.doActions([{ type: 'speech', speech: 'sp1' }]));
ok(await waitFor(() => pA.evaluate(() => window.sgPlayer.P.speechOn() && window.sgPlayer.P.hushOn())), 'речь идёт — уведомления ждут');
const played = async () => [...(await pA.evaluate(() => window.sgPlayer.P.speechPlayed || [])), ...(await pB.evaluate(() => window.sgPlayer.P.speechPlayed || []))].sort().join();
ok(await waitFor(async () => (await played()) === '0,1,2', 8000), 'все куски прозвучали, каждый — один раз');
ok(await waitFor(() => pA.evaluate(() => !window.sgPlayer.P.hushOn())), 'кончилась — уведомления снова идут');
const dl = (p) => p.evaluate(() => document.querySelector('#dayline').textContent);
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'topline', text: 'ТЕРМИНАЛ ЗАНЯТ' }]));
ok(await waitFor(async () => (await dl(pA)) === 'ТЕРМИНАЛ ЗАНЯТ'), 'строка вверху — с центра');
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'topline', text: '' }, { type: 'countdown', on: true, seconds: 180, title: 'ОТСЕК', line: true }]));
ok(await waitFor(async () => /^ОТСЕК 2:5\d$/.test(await dl(pA))) && !(await pA.locator('#banners .cd').count()), 'отсчёт — строкой, без плашки');
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'countdown', on: false }]));
await pM.evaluate(() => { const v = window.SG.expandActions(window.sgPlayer.P.game, [{ type: 'vote', vote: 'vW' }], { self: null, now: window.SGNet.now(), vars: {} }).net[0]; window.SGNet.set('vote', v.value); });
ok(await waitFor(async () => (await title(pA)) === 'ГОЛОСОВАНИЕ' && (await pA.locator('#dlg .dlg-btns .btn').count()) === 4), 'голосование — окно сразу');
await closeDlg(pA);
await pM.evaluate(() => window.SGNet.set('vote', Object.assign({}, window.SGNet.state.vote, { on: false })));
await sleep(500);
ok(!(await pA.locator('#dlg.on').count()), 'итог — не на телефоне');
await pA.evaluate(() => { const P = window.sgPlayer.P; P.jrWatch(); P.mine().seen.push('bst1'); P.jrWatch(); P.jr('прочёл', 'bst1'); });
const lg = await pM.evaluate(async () => {
  const P = window.sgPlayer.P, B = P.logCard({ h: (t, a, ...k) => ({ a, k }), card: (t, ...k) => k, btn: (t, f) => f, need: () => true, done: () => {}, stamp: () => 'x', save: () => {} });
  B.find((x) => typeof x === 'function')(); await new Promise((r) => setTimeout(r, 2200)); return P.lastLog;
});
ok(/=== Инженер Тест ===/.test(lg.text) && /открыл «Журнал смены 1»/.test(lg.text) && /прочёл «Журнал смены 1»/.test(lg.text) && /Чего не увидел никто/.test(lg.text), 'журнал: для чтения');
const lj = JSON.parse(lg.json);
ok(lj.v === 1 && lj.events.aA.length > 1 && lj.accounts.length >= 8, 'журнал: для разбора');

console.log('Планшеты и ремонт (П68; 06, 695, 734–742, 803, 836, 870)');
const tp = await pA.evaluate(() => {
  const S = window.SG, src = 'Смена приняла груз, и всё стало тихо. 1984', let_ = (x) => x.replace(/[^0-9A-Za-zА-Яа-яЁё]/g, '');
  const at = (s, k) => S.tabletText(src, s, 'x', k || 1), eq = (x) => x.split('').filter((c, i) => /[А-Яа-яЁё]/.test(c) && c === src[i]).length;
  const firsts = (x) => src.split(' ').filter((w, i) => x.split(' ')[i][0] === w[0]).length;
  const g = { accounts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], tasks: [{ id: 't1', title: 'т', who: ['a'] }], blocks: [
    { id: 'f0', story: true, who: ['a'], chapter: 1, items: [] }, { id: 'f1', story: true, who: ['a'], chapter: 2, items: [] }, { id: 'fo', story: true, who: ['b'], chapter: 2, items: [] },
    { id: 'f2', story: true, who: ['a'], chapter: 2, items: [] }, { id: 'T', story: true, who: ['a'], chapter: 2, start: true, items: [], tablet: S.normTablet({}) }] };
  g.tablets = S.normTablets({ fixers: [{ acc: 'a', way: 'solder', n: 3 }, { acc: 'b', way: 'act', n: 1 }] });
  const T = g.blocks[4], stt = (read, o) => { const r = S.tabletStat(g, T, 'a', Object.assign({ read, st: {}, min: 0 }, o)); return r.share + (r.full ? '!' : ''); };
  const auto = [stt({}), stt({ f1: 1 }), stt({ f1: 1, f2: 1 })].join();
  T.tablet = S.normTablet({ at: 90 }); const time = [stt({ f1: 1, f2: 1 }, { min: 89 }), stt({ f1: 1, f2: 1 }, { min: 90 }), stt({ f1: 1 }, { min: 200 }), stt({}, { past: true })].join();
  T.tablet = S.normTablet({ steps: [{ file: 'f1', min: 30 }, { task: 't1', min: 60 }] });
  const steps = [stt({}), stt({}, { min: 30 }), stt({}, { min: 60 }), stt({ f1: 1 }, { min: 60 }), stt({ f1: 1 }, { min: 10 })].join();
  const st = { account: 'a', chapter: 2 }, vis = (x) => S.visibleBlocks(g, Object.assign({}, st, x)).some((b) => b.id === 'T');
  const fx = (o, s) => S.tabletFixers(g, T, o, s || {}).map((f) => f.acc + f.left).join();
  return { zero: eq(at(0)) === 0 && !/[А-Яа-яЁё]/.test(at(0)) && at(0, 1) !== at(0, 2), first: firsts(at(0.25)) >= 7, grow: eq(at(0.3)) < eq(at(0.7)) && eq(at(0.7)) < let_(src).length, all: at(1) === src,
    auto, time, steps, vis: !vis() && vis({ tabOpen: { T: 1 } }) && S.tabletBlocks(g, st).length === 1, fx: [fx('a'), fx('b'), fx('c', { 'tablet:a:T': { by: 'b', at: 1 } })].join('|'),
    code: (S.tabletByCode(g, S.tabletCode('a', 'T')) || {}).acc === 'a' && !S.tabletByCode(g, 'QR-1'), none: S.normTablet(null) === null && S.normTablet({ on: false }) === null };
});
ok(tp.zero && tp.first && tp.grow && tp.all, 'текст: до ремонта — меняющиеся 0 и 1; сначала первые буквы слов; доля растёт');
ok(tp.auto === '0.1,0.4,0.7!', 'без списка — файлы владельца той же главы выше: ' + tp.auto);
ok(tp.time === '0.7,0.7!,0.4,0.1!', 'время файла: раньше — не целиком; непрочитанное держит; глава прошла — целиком: ' + tp.time);
ok(tp.steps === '0.1,0.4,0.7,0.7!,0.4', 'шаги: минута засчитывает задание, а файл — только в долю: ' + tp.steps);
ok(tp.vis && tp.code && tp.none, 'в «Документах» — только восстановленный');
ok(tp.fx === 'b1|a3|a3,b0', 'свой чинить нельзя, у каждого — своё число: ' + tp.fx);
for (const p of PAGES) { await p.evaluate(() => {
  const g = window.sgPlayer.P.game, S = window.SG, f = (id, x) => Object.assign({ id, title: id, section: '', who: ['aA'], chapter: 1, start: false, story: true, readSec: 0, readDelay: 0, readActions: [], audio: '', flash: '', mOf: '', pub: '', items: [{ type: 'text', text: 'Маяк погас ровно в полночь' }] }, x);
  g.blocks.push(f('tf1', { start: true }), f('tb1', { title: 'Файл маяка', tablet: S.normTablet({ steps: [{ file: 'tf1' }], fix: ['aB'], fixActions: [{ type: 'topline', text: 'РЕМОНТ СДЕЛАН' }] }) }),
    f('tb2', { who: ['aB'], tablet: S.normTablet({ at: 500 }) }), f('tb3', { story: false, tablet: S.normTablet({ at: 1000 }) }));
  g.tablets = S.normTablets({ fixers: [{ acc: 'aB', way: 'solder', n: 1 }, { acc: 'aA', way: 'act' }, { acc: 'aT', way: 'talk', n: 1 }], coolMin: 10, talkN: 2, talkSec: 4, talkGap: 1, againSec: 1, phrases: 'Я всё про тебя знаю\nГовори где был вчера\nМолчать бесполезно', sounds: ['win.mp3', 'ev.mp3'] });
}); await closeDlg(p); }
const inv = (p) => p.evaluate(() => window.sgPlayer.P.invItems().join());
const ts = (p, id) => p.evaluate((x) => window.sgPlayer.P.tabletStat(x), id);
const tk = (k) => pM.evaluate((x) => window.SGNet.state[x] || {}, k);
const doc = (p, id) => p.evaluate((x) => window.SG.visibleBlocks(window.sgPlayer.P.game, window.sgPlayer.P.flatState()).some((b) => b.id === x), id);
ok(!/solder/.test(await inv(pB)), 'пока планшет никто не нашёл — инструмента нет');
await pM.evaluate(() => window.SGNet.msg(['acc:aA'], 'open', { blocks: ['tb1'] }));
ok(await waitFor(async () => /ПЛАНШЕТ\. ДАННЫЕ ПОВРЕЖДЕНЫ\. Нужен ремонт: Медик \(ремонт\)/.test(await text(pA))) && /tab-tb1/.test(await inv(pA)) && !(await doc(pA, 'tb1')), 'открылся файл — в ИНВ планшет, в «Документах» нет; кто починит');
await closeDlg(pA);
ok(await waitFor(async () => /solder/.test(await inv(pB))), 'первый планшет найден — у ремонтника инструмент');
await pA.evaluate(() => window.sgPlayer.P.tabletWin(window.SG.byId(window.sgPlayer.P.game.blocks, 'tb1')));
const t1 = await text(pA); await sleep(900); const t2 = await text(pA);
ok(/ПОВРЕЖДЕНЫ/.test(t1) && !/Маяк/.test(t1) && t1 !== t2, 'сломан: текст пляшет, не прочесть');
await pA.screenshot({ path: `${shots}/mech-41-tablet.png` });
await press(pA, 'КОД');
ok(await waitFor(async () => (await pA.locator('#dlg.on.tablet-qr canvas').count()) === 1), 'код — на экране владельца');
const T1 = 'SGTAB:aA:tb1';
await scan(pA, T1, 'use');
ok(/Свой починить нельзя/.test(await text(pA)), 'свой — нельзя');
await scan(pB, T1, 'use');
ok(/Нужен ремонт/.test(await text(pB)) && !(await tk('tablet:aA:tb1')).at, 'без инструмента не чинится');
await closeDlg(pB);
await scan(pT, T1, 'use');
ok(/Нужен ремонт: Медик/.test(await text(pT)) && !(await pT.evaluate(() => window.sgPlayer.P.tabletTalk())), 'не из списка этого планшета — нельзя');
await closeDlg(pT);
await scan(pB, T1, 'solder');
ok(/Починено/.test(await text(pB)) && await waitFor(async () => (await tk('tablet:aA:tb1')).by === 'aB') && await waitFor(async () => (await dl(pB)) === 'РЕМОНТ СДЕЛАН'), 'инструментом — починен, действия сработали');
await closeDlg(pB);
await pB.evaluate(() => window.sgPlayer.P.tabletTool());
ok(/перегрелся/.test(await text(pB)), 'инструмент перегрелся');
await closeDlg(pB);
await closeDlg(pA);
ok(await waitFor(async () => { const s = await ts(pA, 'tb1'); return s.fixed && s.share === 0.1 && !s.open; }), 'починен: 10 %');
await sleep(300); await closeDlg(pA);
await pA.evaluate(() => window.sgPlayer.P.tabletWin(window.SG.byId(window.sgPlayer.P.game.blocks, 'tb1')));
ok(/ВОССТАНОВЛЕНИЕ ДАННЫХ: 10 %/.test(await text(pA)) && (await pA.locator('#dlg.on .tabl-bar').count()) === 1 && !(await pA.locator('#dlg .dlg-btns .btn', { hasText: 'КОД' }).count()), 'починен: проценты, кода больше нет');
await pA.screenshot({ path: `${shots}/mech-42-tablet-on.png` });
await pA.evaluate(() => { window.sgPlayer.P.mine().storyRead.tf1 = Date.now(); });
ok(await waitFor(() => doc(pA, 'tb1')) && !/tab-tb1/.test(await inv(pA)) && await waitFor(async () => (await title(pA)) === 'ДАННЫЕ ВОССТАНОВЛЕНЫ'), 'прочитано всё — файл в «Документах», планшета нет');
await press(pA, 'ОТКРЫТЬ');
ok(await waitFor(async () => /Маяк погас ровно в полночь/.test(await pA.locator('#view-body').textContent())), 'файл открывается целиком');
await pA.evaluate(() => { while (window.sgPlayer.P.stack.length) window.sgPlayer.P.closeTop(); });
await sleep(400); await closeDlg(pA);
ok((await tk('tablet:aA:tb1')).open === true, 'центру — восстановлен');

console.log('«Допрос» планшета, ремонт сам (П68; 06, 695 (8), 739, 803)');
await pM.evaluate(() => { window.__ev = []; window.SGNet.msg(['acc:aB'], 'open', { blocks: ['tb2'] }); });
await waitFor(async () => !!(await tk('tablet:aB:tb2')).found); await sleep(300); await closeDlg(pB);
const tw = (p) => p.evaluate(() => { const b = document.querySelector('#tabw'); return b.hidden ? '' : b.className + '|' + b.textContent; });
const T2 = 'SGTAB:aB:tb2', hear = (p, x) => p.evaluate((t) => { window.sgPlayer.P.voiceHeard(t, false); }, x);
await scan(pT, T2, '');
ok(await waitFor(async () => /^by\|.*Я всё про тебя знаю.*0 из 2/.test(await tw(pT)) && /^acc\|УСТРОЙСТВО СЛУШАЕТ0 из 2/.test(await tw(pB))), 'фразы — у того, кто чинит; устройство владельца слушает');
ok(await pB.evaluate(() => window.sgPlayer.P.hearWords().includes('бесполезно') && !document.querySelector('#tabw .btn')), 'телефон владельца знает фразы; кнопки в первый раз нет');
await hear(pT, 'я всё про тебя знаю'); await sleep(300);
ok(/0 из 2/.test(await tw(pB)), 'услышал телефон ремонтника — не считается');
await hear(pB, 'ну я всё про тебя знаю');
ok(await waitFor(async () => /1 из 2/.test(await tw(pT))) && /mp3/.test(await pB.evaluate(() => window.sgPlayer.P.tabletReact || '')), 'услышал владелец — засчитано, «реакция»');
await hear(pB, 'молчать бесполезно'); await sleep(200);
ok(/1 из 2/.test(await tw(pB)), 'сразу вторая — пауза ещё не прошла');
await sleep(1000); await hear(pB, 'я всё про тебя знаю'); await sleep(200);
ok(/1 из 2/.test(await tw(pB)), 'та же фраза второй раз не считается');
ok(await waitFor(async () => /Молчит/.test(await text(pT)), 6000) && await waitFor(async () => (await tw(pB)) === '') && !(await tk('tablet:aB:tb2')).at, 'время вышло — не починен');
await closeDlg(pT); await sleep(1100);
await scan(pT, T2, 'use');
ok(await waitFor(async () => (await pB.locator('#tabw .btn').count()) === 1), 'вторая попытка — у владельца есть и кнопка');
await pT.screenshot({ path: `${shots}/mech-43-talk.png` });
await pB.locator('#tabw .btn').click(); await waitFor(async () => /1 из 2/.test(await tw(pB)));
await sleep(1100); await hear(pB, 'говори где был вчера');
ok(await waitFor(async () => (await tk('tablet:aB:tb2')).by === 'aT') && await waitFor(async () => (await tw(pT)) === '' && (await tw(pB)) === ''), 'две разные фразы — починен');
await sleep(300); await closeDlg(pT); await closeDlg(pB);
ok((await ts(pB, 'tb2')).open === false, 'время файла не пришло — ещё не целиком');
await pM.evaluate(() => window.SGNet.msg(['acc:aA'], 'open', { blocks: ['tb3'] }));
await waitFor(async () => !!(await tk('tablet:aA:tb3')).found); await sleep(300); await closeDlg(pA);
ok((await ts(pA, 'tb3')).fixed === false, 'сразу сам не чинится');
await pA.evaluate(() => { window.sgPlayer.P.mine().tabAt.tb3.t -= 11 * 60000; }); await sleep(900);
ok((await ts(pA, 'tb3')).fixed === false, 'последний файл перед ним прочитан только что — ещё нет');
await pA.evaluate(() => { window.sgPlayer.P.mine().storyRead.tf1 -= 11 * 60000; });
ok(await waitFor(async () => { const v = await tk('tablet:aA:tb3'); return v.at && v.by === ''; }), 'через 10 минут после последнего файла — сам');
await sleep(300); await closeDlg(pA);
const card = await pM.evaluate(() => { const P = window.sgPlayer.P, out = []; P.tabletCard({ h: (t, a, ...k) => { if (a && a.text) out.push(a.text); return k; }, card: (t, k) => k, btn: (t, f) => { out.push(t); if (/ЦЕЛИКОМ/.test(t) && !window.__one) { window.__one = f; } return t; }, need: () => true, done: () => {} }); return out.join('; '); });
ok(/восстановлен/.test(card) && /починен \(Психолог\)/.test(card) && /починен \(сам\)/.test(card), 'пульт: кто починил и сколько раскрыто: ' + card);
await pM.evaluate(() => window.__one());
ok(await waitFor(async () => (await doc(pB, 'tb2')) || (await doc(pA, 'tb3'))), 'пульт: восстановить целиком');
await sleep(300); await closeDlg(pA); await closeDlg(pB);


console.log('Каскад поломок (П69; 06, 241, 246, 286, 886, 893; Т45-3 б)');
const cu = await pA.evaluate(() => {
  const S = window.SG, c = S.normCascade({}), lv = (ok, prev) => Math.round(100 * S.cascadeLevel(c, { ok, total: 9 }, prev)) / 100, g = { cascade: S.normCascade({ rows: [{ name: 'Насос', code: 'ab 12' }] }) };
  const seq = []; let p = -1; for (const ok of [5, 6, 5, 7, 8, 7, 8]) { p = S.cascadeLevel(c, { ok, total: 9 }, p); seq.push(Math.round(p * 100)); }
  return { lv: [lv(4), lv(5), lv(6), lv(8)].join(), seq: seq.join(), vol: [0, 1].map((l) => S.cascadeVol(c, l).toFixed(2)).join(), row: !!S.cascadeRow(g, 'SG:AB12') && !S.cascadeRow(g, 'AB13') && !S.cascadeRow(g, '') && S.cascadeEvent(g.cascade.rows[0]) === 'Насос', def: [c.from, c.minVol, c.delay, c.cut, c.miss].join() };
});
ok(cu.lv === '0,0,0.33,1' && cu.vol === '0.20,0.85' && cu.def === '5,20,2,0,cascade-miss', 'громкость — по целым системам сверх 5, полная — только у последнего: ' + cu.lv);
ok(cu.seq === '0,33,38,67,100,100,100', 'каждый следующий крик громче прежнего, даже если системы снова сломались: ' + cu.seq);
ok(cu.row, 'система — по QR; события нет — название');
for (const p of PAGES) await p.evaluate(() => {
  const P = window.sgPlayer.P, S = window.SG;
  P.game.cascade = S.normCascade({ who: ['aA'], rows: [{ name: 'НАСОС', code: 'CSQ1', event: 'fix-1' }, { name: 'ЛИФТ', code: 'CSQ2' }], miss: 'extra', screams: ['ev.mp3', 'win.mp3'], last: 'radio.mp3', delay: 1, cut: 1.5 });
});
await pA.evaluate(() => { const N = window.SGNet, s = N.msg, d = N.send; window.__out = []; N.msg = function (to, kind, body) { if (kind === 'event') window.__out.push(body.name); return s.apply(N, arguments); }; N.send = function (o) { if (o && o.kind === 'event') window.__out.push(o.body.name); return d.apply(N, arguments); }; });
const cs = (o) => pM.evaluate((o) => window.SGNet.set('cascade', Object.assign({ on: true, ok: 4, total: 9, last: '', fixed: 0, at: window.SGNet.now(), end: '' }, o)), o);
const cries = (p) => p.evaluate(() => window.sgPlayer.P.cascadeCries.map((c) => c.file + '@' + c.vol + (c.cut ? 'x' + c.cut : '')).join());
const outs = () => pA.evaluate(() => window.__out.join());
const mg = () => pA.evaluate(() => window.sgPlayer.P.mgStat());
const ringTap = (want) => pA.evaluate((want) => new Promise((done) => { const t0 = Date.now(), t = setInterval(() => {
  const s = window.sgPlayer.P.mgStat(), g = s && s.ring; if (!g || s.done || Date.now() - t0 > 15000) { clearInterval(t); done(false); return; }
  const d = Math.abs((g.a - g.c + 540) % 360 - 180); if (Date.now() - t0 > 300 && g.hit === want && Math.abs(d - g.zone / 2) > 9) { clearInterval(t); document.querySelector('#ring-stop').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); done(true); } }, 5); }), want);
await closeDlg(pA); await closeDlg(pB);
await scan(pA, 'CSQ1', '');
ok(!(await mg()), 'каскад не идёт — QR системы игру не запускает');
await closeDlg(pA);
await cs({});
await waitFor(async () => !!(await tk('cascade')).on && await pB.evaluate(() => !!window.SGNet.state.cascade) && await pA.evaluate(() => !!window.sgPlayer.P.mine().casc));
await scan(pB, 'CSQ1', '');
ok(/чинит другой/.test(await text(pB)) && !(await pB.evaluate(() => window.sgPlayer.P.mgStat())), 'чинит только выбранный (246)');
await closeDlg(pB);
await scan(pA, 'CSQ1', 'look');
ok(/ТРЕБУЕТСЯ РЕМОНТ/.test(await text(pA)) && !(await mg()), '«осмотреть» — только ответ');
await closeDlg(pA);
await scan(pA, 'CSQ1', 'use');
let m0 = await mg();
ok(m0 && m0.kind === 'circle' && m0.total === 4 && (await pA.locator('#mg-title').textContent()) === 'НАСОС' && (await pA.locator('#mg-stage').textContent()) === 'ЭТАП 0 / 3', 'скан системы — круг: нулевой и три этапа');
await pA.screenshot({ path: `${shots}/mech-45-cascade.png` });
for (let i = 0; i < 4; i++) await ringTap(false);
m0 = await mg();
ok(!m0.done && m0.err === 4 && m0.ring.zone > 200 && m0.ring.turn === 2 && (await outs()) === 'extra,extra,extra,extra', 'мимо на нулевом — внеочередная поломка каждый раз; игра не кончается, зона растёт');
for (let i = 0; i < 4; i++) await ringTap(true);
ok(await waitFor(async () => /,fix-1$/.test(await outs())), 'починил — событие ремонта сразу, не дожидаясь закрытия окна');
ok(await waitFor(async () => !(await pA.locator('#mg.on').count()), 4000), 'окно итога само закрылось быстро');
await cs({ ok: 5, fixed: 1 });
ok(await waitFor(async () => /^(ev|win)\.mp3@0\.2$/.test(await cries(pA))), 'первый ремонт — крик, самый тихий: ' + await cries(pA));
await cs({ ok: 4, fixed: 1, last: 'ЛИФТ' }); await sleep(500);
ok((await cries(pA)).split(',').length === 1, 'поломка — без крика');
await cs({ ok: 7, fixed: 2 });
ok(await waitFor(async () => (await cries(pA)).split(',').length === 2) && await pA.evaluate(() => { const c = window.sgPlayer.P.cascadeCries; return c[0].file !== c[1].file && c[1].vol > 0.6 && c[1].vol < 0.85 && window.sgPlayer.P.lastLoud.vol > 0.6; }), 'дальше — громче, запись другая: ' + await cries(pA));
await cs({ ok: 9, fixed: 3, on: false, end: 'win' });
await sleep(600);
ok((await cries(pA)).split(',').length === 2, 'починены все — сначала тишина');
ok(await waitFor(async () => /,radio\.mp3@1x1\.5$/.test(await cries(pA)), 3000), 'потом — последний, на полной громкости, обрывается');
await sleep(500);
ok((await cries(pA)).split(',').length === 3 && !(await cries(pB)), 'один раз и только с телефона того, кто чинит');
await cs({ ok: 4, fixed: 0 });
await waitFor(async () => (await pA.evaluate(() => (window.sgPlayer.P.mine().casc || {}).f)) === 0);
await scan(pA, 'CSQ2', ''); await waitFor(async () => !!(await mg()));
await cs({ ok: 0, fixed: 0, on: false, end: 'fail' });
ok(await waitFor(async () => /РЕМОНТ ПРЕКРАЩЁН/.test(await pA.locator('#mg-end-x').textContent())), 'не успел — ремонт прекращён');
await sleep(1500);
ok((await cries(pA)).split(',').length === 3 && !/ЛИФТ/.test(await outs()), 'не починено — ни крика, ни события');
await waitFor(async () => !(await pA.locator('#mg.on').count()), 4000);
await cs({ ok: 4, fixed: 0 }); await cs({ ok: 6, fixed: 2, at: 1 }); await sleep(600);
ok((await cries(pA)).split(',').length === 3, 'старое состояние (телефон вернулся в сеть) — без крика');
await cs({ ok: 6, fixed: 2, bad: ['ЛИФТ'] }); await sleep(400);
await scan(pA, 'CSQ1', '');
ok(/исправна/.test(await text(pA)) && !(await mg()), 'терминал назвал сломанные — целую чинить не надо');
await closeDlg(pA);
const cc = await pM.evaluate(() => { const P = window.sgPlayer.P, out = []; P.cascadeCard({ h: (t, a, ...k) => { if (a && a.text) out.push(a.text); return { value: '1' }; }, card: (t, k) => k, btn: (t, f) => { out.push(t); if (/ЗАСЧИТАТЬ/.test(t)) f(); return t; }, need: () => true, done: (x) => out.push('→' + x) }); return out.join('|'); });
ok(/Идёт\. Целых 6 из 9, ремонтов 2/.test(cc) && /→ЛИФТ/.test(cc), 'пульт: ход каскада и «засчитать ремонт»: ' + cc);
await pM.evaluate(() => window.SGNet.set('cascade', null));

await M.finish('СЦЕНЫ');
