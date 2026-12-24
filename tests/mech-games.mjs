// СИГНАЛЫ — проверка механик, часть «мини-игры» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Мини-игры: «два выбора голосом», конструктор (ползунок, код под таймером, провода), ползунок во время шпионажа (06: 142, 147, 151).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-games.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup, goTab, hasTab } from './mech-common.mjs';

const M = await mechSetup('games');
const { ok, sleep, shots, enter, title, text, closeDlg, waitFor, st, spyKey, sliderUp, spyWhy, pA, pB, pT, pM, typeCode } = M;

console.log('Мини-игра «два выбора голосом» (П25, 06: 142, 147)');
await closeDlg(pT);
await goTab(pT, 'data');
const OK = ['красный', 'северный шлюз', 'налево', 'открыть'];
const opts = () => pT.evaluate(() => Array.from(document.querySelectorAll('#mg .mg-opt')).map((b) => b.textContent));
const okOf = async () => (await opts()).find((t) => OK.includes(t));
const noOf = async () => (await opts()).find((t) => !OK.includes(t));
const say = (p, t) => p.evaluate((t) => window.sgPlayer.P.voiceHeard(t, true), t);
await enter(pT, 'GAME');
ok(await waitFor(async () => (await pT.locator('#mg.on').count()) === 1), 'код GAME → мини-игра на экране');
ok(/ЭТАП 1 \/ 3/.test(await pT.locator('#mg-stage').textContent()) && (await opts()).length === 2 && !!(await okOf()), 'этап 1 из 3, два варианта: ' + (await opts()).join(' / '));
ok(/СКАЖИТЕ ВЕРНЫЙ ВАРИАНТ/.test(await pT.locator('#mg-hint').textContent()) && !(await pT.locator('#mg .mg-opt.can').count()), 'сначала только голос (кнопки не нажимаются)');
await pT.screenshot({ path: `${shots}/mech-8-game.png` });
const v1 = await pT.evaluate(() => JSON.parse(JSON.stringify(window.sgPlayer.P.mgPhrases())));
ok(v1.length === 2 && /^mg:\d+:[01]$/.test(v1[0].id), 'варианты этапа — в грамматике голоса (' + v1.map((p) => p.text).join(', ') + ')');
await say(pT, await noOf());
ok(await waitFor(async () => /Ошибок: 1 из 3/.test(await pT.locator('#mg-err').textContent())), 'сказал неверный — ошибка 1 из 3, новая пара');
await say(pT, 'я думаю ' + await okOf());
ok(await waitFor(async () => /ЭТАП 2 \/ 3/.test(await pT.locator('#mg-stage').textContent())), 'сказал верный (внутри фразы) — этап 2');
ok(await waitFor(async () => (await pT.locator('#mg .mg-opt.can').count()) === 2, 12000), 'через 10 с — кнопки');
await pT.locator('#mg .mg-opt', { hasText: new RegExp('^(' + OK.join('|') + ')$') }).click();
ok(await waitFor(async () => /ЭТАП 3 \/ 3/.test(await pT.locator('#mg-stage').textContent())), 'нажал верный — этап 3');
await say(pT, await okOf());
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'УСПЕХ' && /Шлюз открыт/.test(await pT.locator('#mg-end-x').textContent())), 'все этапы — «УСПЕХ» и текст успеха');
await pT.screenshot({ path: `${shots}/mech-9-game-win.png` });
await closeDlg(pT); await pT.locator('#mg-ok').click();
ok(await waitFor(async () => (await title(pT)) === 'ШЛЮЗ ОТКРЫТ'), 'действие при успехе (уведомление)');
await closeDlg(pT);
ok(await pT.evaluate(() => { const r = window.sgPlayer.P.mine().games.mg1; return r.n === 1 && r.won; }), 'запись: сыграно 1, выиграно');
// провал по ошибкам
await enter(pT, 'GAME');
await waitFor(async () => (await pT.locator('#mg.on').count()) === 1);
for (let i = 0; i < 3; i++) { await say(pT, await noOf()); await sleep(250); }
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'ПРОВАЛ' && /Шлюз заблокирован/.test(await pT.locator('#mg-end-x').textContent())), '3 ошибки — «ПРОВАЛ»');
await pT.screenshot({ path: `${shots}/mech-10-game-fail.png` });
await closeDlg(pT); await pT.locator('#mg-ok').click();
ok(await waitFor(async () => (await pT.locator('#app.gl-noise, #app.gl-shift').count()) > 0), 'действие при провале — сбой экрана');
await pT.evaluate(() => window.sgPlayer.P.shake());
// общее время и пауза
await pT.evaluate(() => { window.sgPlayer.game().games[1].totalSec = 3; });
await enter(pT, 'GAME2');
ok(await waitFor(async () => /до конца игры/.test(await pT.locator('#mg-timetxt').textContent())), 'GAME2 — время на всю игру');
ok(/альфа|бета/.test((await opts()).join()), 'пары по порядку: первая — альфа/бета');
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'ПРОВАЛ' && /ВРЕМЯ ВЫШЛО/.test(await pT.locator('#mg-end-x').textContent()), 6000), 'вышло общее время — провал');
await closeDlg(pT); await pT.locator('#mg-ok').click();
await enter(pT, 'GAME2');
ok(/Снова — через/.test(await text(pT)), 'повтор с паузой — «снова через …»');
await closeDlg(pT);
// с пульта — Медику; выход — провал
await pM.locator('#console-tabs button', { hasText: 'ЗАДАНИЯ' }).click();
const gcard = pM.locator('.ccard', { hasText: 'МИНИ-ИГРЫ' });
ok(await gcard.count() === 1, 'пульт: карточка «МИНИ-ИГРЫ»');
await gcard.locator('label', { hasText: 'Медик Тест' }).locator('input').check();
await gcard.locator('button', { hasText: 'Запустить' }).click();
ok(await waitFor(async () => (await pB.locator('#mg.on').count()) === 1) && !(await pA.locator('#mg.on').count()), 'с пульта — мини-игра у Медика (у Инженера нет)');
await pB.locator('#mg-back').click();
ok(await waitFor(async () => !(await pB.locator('#mg.on').count()) && await pB.evaluate(() => { const r = window.sgPlayer.P.mine().games.mg1; return r && r.n === 1 && !r.won; })), 'Медик вышел из игры — засчитано как провал');
await closeDlg(pM);

console.log('Конструктор мини-игр: ползунок, код, провода; ползунок в шпионаже (П25, 06: 151)');
// взломы выше дали «перегрев» (правило r10: 3 взлома за минуту) — снять аварию и сбросить счёт
await enter(pT, 'HACK0'); await sleep(1500);
const unAlarm = async (p) => { await p.evaluate(() => window.sgPlayer.enter('COOL', 'pad')); await sleep(300); if (await p.locator('#alarm.on').count()) await p.locator('#alarm-hide').click(); await closeDlg(p); };
await unAlarm(pT);
await goTab(pT, 'data');
await enter(pT, 'SLIDE');
ok(await waitFor(async () => (await pT.locator('#mg.on.kind-slider .sl-track').count()) === 1), 'SLIDE — ползунок на экране');
await pT.screenshot({ path: `${shots}/mech-15-slider.png` });
// держим в коридоре: ставим ползунок в середину коридора каждые 100 мс
const holdBand = async (ms) => { const t = Date.now() + ms; while (Date.now() < t) { await pT.evaluate(() => { const s = document.querySelector('#mg-play').slider; if (s) s.set(s.band()); }); await sleep(100); } };
await holdBand(5000);
ok(await waitFor(async () => /ЭТАП 2 \/ 2/.test(await pT.locator('#mg-stage').textContent())), 'продержал 4 с в коридоре — этап 2');
await pT.evaluate(() => { const s = document.querySelector('#mg-play').slider; s.set(0.5); });
ok(await waitFor(async () => /Ошибок: 1 из 3/.test(await pT.locator('#mg-err').textContent())), 'упал до нуля — ошибка');
await holdBand(5000);
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'УСПЕХ'), 'ползунок — «УСПЕХ»');
await closeDlg(pT); await pT.locator('#mg-ok').click();
ok(await waitFor(async () => (await title(pT)) === 'СИГНАЛ УДЕРЖАН'), 'действие успеха ползунка');
await closeDlg(pT);
// код под таймером
await enter(pT, 'CODEG');
ok(await waitFor(async () => /^\d{3}$/.test(await pT.locator('#cg-code').textContent())), 'CODEG — код из 3 цифр на экране');
const code1 = await pT.locator('#cg-code').textContent();
await pT.screenshot({ path: `${shots}/mech-16-code.png` });
ok(await waitFor(async () => !/\d/.test(await pT.locator('#cg-code').textContent()), 3500), 'через 2 с код скрыт');
await typeCode(code1);
ok(await waitFor(async () => /ЭТАП 2 \/ 2/.test(await pT.locator('#mg-stage').textContent()) && /^\d{4}$/.test(await pT.locator('#cg-code').textContent())), 'верно — этап 2, код длиннее (4 цифры)');
const code2 = await pT.locator('#cg-code').textContent();
await typeCode('0000' === code2 ? '1111' : '0000');
ok(await waitFor(async () => /Ошибок: 1 из 2/.test(await pT.locator('#mg-err').textContent())), 'неверно — ошибка');
await typeCode(code2);
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'УСПЕХ'), 'код — «УСПЕХ»');
await closeDlg(pT); await pT.locator('#mg-ok').click();
// провода: схема — у Медика
await closeDlg(pB);
await enter(pT, 'WIRES2');
ok(await waitFor(async () => (await pT.locator('#mg .wr-w').count()) === 5), 'WIRES2 (уровень 2) — 5 проводов вместо 4');
ok(await waitFor(async () => await pB.locator('#mg-scheme.on').count() === 1), 'у напарника (Медик) — схема');
const order = (await pB.locator('#mgs-text').textContent()).split(': ').pop().split(' → ');
ok(order.length === 2, 'схема: перерезать по порядку ' + order.join(' → '));
await pB.screenshot({ path: `${shots}/mech-17-scheme.png` });
await pT.screenshot({ path: `${shots}/mech-18-wires.png` });
for (const c of order) await pT.locator('#mg .wr-w', { hasText: c }).click();
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'УСПЕХ'), 'перерезал по схеме — «УСПЕХ»');
ok(await waitFor(async () => !(await pB.locator('#mg-scheme.on').count())), 'у напарника схема закрылась');
await closeDlg(pT); await pT.locator('#mg-ok').click();
// провал проводов — авария (действие провала)
await enter(pT, 'WIRES');
await waitFor(async () => (await pB.locator('#mg-scheme.on').count()) === 1);
const ord2 = (await pB.locator('#mgs-text').textContent()).split(': ').pop().split(' → ');
const wrong = (await pT.locator('#mg .wr-w span').allTextContents()).find((c) => c !== ord2[0]);
await pT.locator('#mg .wr-w', { hasText: wrong }).click();
ok(await waitFor(async () => (await pT.locator('#mg-end-t').textContent()) === 'ПРОВАЛ'), 'не тот провод — провал (1 ошибка)');
await closeDlg(pT); await pT.locator('#mg-ok').click();
ok(await waitFor(async () => (await pT.locator('#alarm.on').count()) === 1 || await pT.evaluate(() => document.body.classList.contains('alarm-on'))), 'действие провала — авария');
await enter(pT, 'ALOFF');
await closeDlg(pT);
// ползунок во время шпионажа: вне коридора текст в помехах, до нуля — обрыв
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.slider = true; g.spy.mode = 'code'; });
await goTab(pT, 'spy');
// П31: прошлый сеанс снят и в центре (иначе запоздалое «снято» от центра обрывает новый сеанс — проверка падала 1 раз из 5)
ok(await waitFor(async () => !(await st(pT, spyKey)) && !(await st(pA, spyKey)), 10000), 'перед ползунком: прошлый сеанс снят в центре');
await enter(pT, '7101');
{ const r = await waitFor(async () => { await sliderUp(pT); return (await pT.locator('#spy-slider .sl-track').count()) === 1 && !!(await st(pA, spyKey)); }, 20000); ok(r, 'шпионаж с ползунком (коридор и обрыв)' + (r ? '' : ' — ' + await spyWhy())); }   // П32: на GitHub (сборка 109) 10 с не хватило
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(s.band()); });
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('чистый сигнал есть', true));
ok(await waitFor(async () => /чистый сигнал есть/.test(await pT.locator('#spy-log').textContent())), 'в коридоре — текст чистый');
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(s.band() > 50 ? 15 : 95, true); });   // П72: «поставил сам» — стоит 5–15 с; прежде падал с 5 до нуля за 0,3 с, и сеанс обрывался до снимка
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('секретные слова здесь сейчас', true));
ok(await waitFor(async () => /▒/.test(await pT.locator('#spy-log').textContent())), 'вне коридора — помехи');
await pT.screenshot({ path: `${shots}/mech-19-spy-slider.png` });
ok(await pT.evaluate(() => { const t = document.querySelector('#spy-slider .sl-track').getBoundingClientRect(), m = document.querySelector('.spy-main').getBoundingClientRect();
  return t.width <= 60 && t.height >= window.innerHeight * 0.45 && t.left >= m.right - 1 && m.width > 200; }), 'П27: ползунок — узкая полоса во всю высоту справа, рядом — пойманный текст');
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(0.1); });
ok(await waitFor(async () => /СОЕДИНЕНИЕ ПРЕРВАНО/.test(await pT.locator('#tab-spy').textContent()) && !(await st(pA, spyKey))), 'ползунок до нуля — обрыв');
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.slider = false; window.sgPlayer.P.mine().spyCool = 0; });


console.log('Круг (П69; Т45-3 б — П-115; Т54-11, 12)');
await closeDlg(pB);
const cr = await pB.evaluate(() => {
  const S = window.SG, x = S.normGame({ kind: 'circle' }), z = (o, y) => { const r = S.circleRing(y || x, o); return Math.round(r.zone) + '/' + r.turn; };
  return { def: [x.stages, x.zone, x.zoneCut, x.zoneUp, x.turnSec, x.maxErr, x.ease].join(), st: [1, 2, 3].map((c) => S.circleStages(S.normGame({ kind: 'circle', stages: 9 }), c)).join(), low: S.circleStages(x, 3),
    hit: [0, 1, 2, 3].map((s) => z({ stage: s })).join(' '), grow: z({ grow: 1 }) + ' ' + z({ grow: 9 }), ease: [1, 2, 3, 7].map((f) => z({ stage: 2, fails: f })).join(' '), noease: z({ stage: 2, fails: 3 }, S.normGame({ kind: 'circle', ease: false })), lvl: z({ level: 2 }),
    zero: S.normGame({ kind: 'circle', maxErr: 0 }).maxErr + ',' + S.normGame({ kind: 'code', maxErr: 0 }).maxErr };
});
ok(cr.def === '3,90,30,30,2,3,true' && cr.st === '3,4,5' && cr.low === 3 && cr.zero === '0,3', 'числа по умолчанию; этапов не больше 3 / 4 / 5 по главам; ошибок 0 — только у круга: ' + JSON.stringify([cr.def, cr.st, cr.zero]));
ok(cr.hit === '90/2 63/2 44/2 31/2' && cr.grow === '117/2 300/2' && cr.lvl === '72/1.6', 'зона: попал — −30 %, мимо на нулевом — +30 %, уровень — уже и быстрее: ' + [cr.hit, cr.grow, cr.lvl].join(' | '));
ok(cr.ease === '44/3 180/3 360/3 360/3' && cr.noease === '44/2', 'после провалов подряд: медленнее → полкруга → весь круг: ' + cr.ease);
await pB.evaluate(() => { const P = window.sgPlayer.P, S = window.SG; P.game.games.push(S.normGame({ id: 'mgR', kind: 'circle', name: 'Круг', title: 'ЗАПУСТИТЬ НАСОС', stages: 1, stageSec: 0, maxErr: 2, okText: 'Насос пошёл', failText: 'Насос встал',
  errActions: [{ type: 'topline', text: 'ПРОМАХ' }], okActions: [{ type: 'notify', title: 'НАСОС', text: 'работает' }] })); P.startGame('mgR', 1); });
const rs = () => pB.evaluate(() => window.sgPlayer.P.mgStat());
/* нажать, когда стрелка в зоне (want) или вне её — в самой странице, без задержки на проверку */
const tap = (want) => pB.evaluate((want) => new Promise((done) => { const t0 = Date.now(), t = setInterval(() => {
  const P = window.sgPlayer.P, s = P.mgStat(), g = s && s.ring; if (!g || s.done || Date.now() - t0 > 15000) { clearInterval(t); done(false); return; }
  const d = Math.abs((g.a - g.c + 540) % 360 - 180), edge = Math.abs(d - g.zone / 2) > 9;
  if (Date.now() - t0 > 300 && g.hit === want && (edge || g.zone >= 360)) { clearInterval(t); document.querySelector('#ring-stop').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); done(true); } }, 5); }), want);
let r0 = await rs();
ok(r0.kind === 'circle' && r0.total === 2 && (await pB.locator('#mg-stage').textContent()) === 'ЭТАП 0 / 1' && r0.ring.zone === 90 && !r0.ring.hit, 'круг на экране: нулевой этап, стрелка не в зоне');
await sleep(150);
await pB.screenshot({ path: `${shots}/mech-44-ring.png` });
await tap(true);
let r1 = await rs();
ok(r1.stage === 1 && r1.ring.dir === -r0.ring.dir && Math.round(r1.ring.zone) === 63 && r1.err === 0 && !r1.ring.hit, 'попал — этап 1, стрелка развернулась, зона меньше и впереди неё');
await tap(false);
r1 = await rs();
ok(r1.stage === 0 && r1.err === 0 && r1.ring.zone === 90 && /НА ЭТАП НАЗАД/.test(await pB.locator('#mg-hint').textContent()), 'мимо — на этап назад, это не ошибка');
await tap(false);
r1 = await rs();
ok(r1.stage === 0 && r1.err === 1 && Math.round(r1.ring.zone) === 117 && await waitFor(async () => /ПРОМАХ/.test(await pB.evaluate(() => document.querySelector('#dayline').textContent))), 'мимо на нулевом — ошибка, зона больше, действия ошибки');
await tap(true); await tap(true);
ok(await waitFor(async () => /Насос пошёл/.test(await pB.locator('#mg-end-x').textContent())), 'нулевой и первый этапы подряд — успех');
await pB.locator('#mg-ok').click();
ok(await waitFor(async () => (await title(pB)) === 'НАСОС'), 'действия успеха');
await closeDlg(pB);
for (let i = 0; i < 3; i++) { await pB.evaluate(() => window.sgPlayer.P.startGame('mgR', 1)); await sleep(100);
  if (i === 2) { r1 = await rs(); ok(r1.ring.zone === 180 && r1.ring.turn === 3, 'после двух полных провалов — зона в полкруга, стрелка медленнее'); await pB.evaluate(() => window.sgPlayer.P.closeTop()); break; }
  await tap(false); await tap(false);
  await waitFor(async () => (await pB.locator('#mg-end-t').textContent()) === 'ПРОВАЛ'); await pB.locator('#mg-ok').click(); await sleep(300); await closeDlg(pB); }
ok(await pB.evaluate(() => window.sgPlayer.P.mine().games.mgR.fails) === 2, 'вышел сам — не полный провал');
await closeDlg(pB);

console.log('Вопрос и четыре варианта (П72; 06, 615)');
await pB.evaluate(() => { const P = window.sgPlayer.P, S = window.SG; P.game.games.push(S.normGame({ id: 'mgQ', kind: 'quiz', name: 'Памятка', title: 'НАСТРОЙКА', stages: 2, random: false, stageSec: 0, maxErr: 2, okText: 'Настроено',
  pairs: [{ q: 'Что греет воду?', ok: 'Котёл', no: 'Насос', no2: 'Лампа', no3: 'Окно' }, { q: 'Сколько ламп?', ok: '12', no: '3', no2: '5', no3: '7' }] })); });
const qzT = () => pB.evaluate(() => { const b = document.querySelector('#mg-play'); return { q: (b.querySelector('.quiz-q') || {}).textContent, a: [...b.querySelectorAll('.quiz-a')].map((x) => x.textContent) }; });
const qzTap = (t) => pB.evaluate((t) => { [...document.querySelectorAll('#mg-play .quiz-a')].find((x) => x.textContent === t).click(); }, t);
await pB.evaluate(() => window.sgPlayer.P.startGame('mgQ', 1));
let qz = await qzT();
ok(qz.q === 'Что греет воду?' && qz.a.slice().sort().join() === 'Котёл,Лампа,Насос,Окно', 'вопрос и четыре ответа: ' + qz.a.join());
await sleep(700);
await pB.screenshot({ path: `${shots}/mech-49-quiz.png` });
await qzTap('Лампа'); qz = await qzT();
ok(qz.q === 'Что греет воду?' && (await M.mgs(pB)).err === 1 && (await M.mgs(pB)).stage === 0, 'ошибка — тот же вопрос');
await qzTap('Котёл'); qz = await qzT();
ok(qz.q === 'Сколько ламп?' && qz.a.length === 4, 'верно — следующий вопрос; ответы-числа годятся');
await qzTap('12');
ok(await waitFor(async () => (await pB.locator('#mg-end-x').textContent()) === 'Настроено'), 'все вопросы — успех');
await pB.locator('#mg-ok').click(); await sleep(200);
await pB.evaluate(() => window.sgPlayer.P.startGame('mgQ', 1)); await qzTap('Насос'); await qzTap('Насос');
ok(await waitFor(async () => (await pB.locator('#mg-end-t').textContent()) === 'ПРОВАЛ'), 'ошибок больше предела — провал');
await pB.locator('#mg-ok').click();
const qp = await pB.evaluate(() => { const S = window.SG, f = (x) => S.problems(S.normalize({ accounts: [{ id: 'a', name: 'А' }], games: [Object.assign({ kind: 'quiz', name: 'Тест72', stages: 1 }, x)] })).filter((e) => /Тест72/.test(JSON.stringify(e))).length;
  return [f({ pairs: [] }), f({ pairs: [{ q: 'a', ok: '1', no: '1', no2: '2', no3: '3' }] }), f({ pairs: [{ q: 'a', ok: '1', no: '2' }] }), f({ pairs: [{ q: 'a', ok: '1', no: '2', no2: '3', no3: '4' }] })]; });
ok(qp.join() === '1,1,1,0', '«Проверка»: нет вопросов, одинаковые ответы, меньше четырёх: ' + qp.join());

await M.finish('мини-игры');
