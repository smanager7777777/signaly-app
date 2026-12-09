// СИГНАЛЫ — проверка механик, часть «мини-игры» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Мини-игры: «два выбора голосом», конструктор (ползунок, код под таймером, провода), ползунок во время шпионажа (06: 142, 147, 151).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-games.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup } from './mech-common.mjs';

const M = await mechSetup('games');
const { ok, sleep, shots, enter, title, text, closeDlg, waitFor, st, spyKey, sliderUp, spyWhy, pA, pB, pT, pM, typeCode } = M;

console.log('Мини-игра «два выбора голосом» (П25, 06: 142, 147)');
await closeDlg(pT);
await pT.locator('#tabs button[data-tab=data]').click();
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
await pM.locator('#console-tabs button', { hasText: 'ИГРА' }).click();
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
await pT.locator('#tabs button[data-tab=data]').click();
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
await pT.locator('#tabs button[data-tab=spy]').click();
// П31: прошлый сеанс снят и в центре (иначе запоздалое «снято» от центра обрывает новый сеанс — проверка падала 1 раз из 5)
ok(await waitFor(async () => !(await st(pT, spyKey)) && !(await st(pA, spyKey)), 10000), 'перед ползунком: прошлый сеанс снят в центре');
await enter(pT, '7101');
{ const r = await waitFor(async () => { await sliderUp(pT); return (await pT.locator('#spy-slider .sl-track').count()) === 1 && !!(await st(pA, spyKey)); }, 20000); ok(r, 'шпионаж с ползунком (коридор и обрыв)' + (r ? '' : ' — ' + await spyWhy())); }   // П32: на GitHub (сборка 109) 10 с не хватило
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(s.band()); });
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('чистый сигнал есть', true));
ok(await waitFor(async () => /чистый сигнал есть/.test(await pT.locator('#spy-log').textContent())), 'в коридоре — текст чистый');
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(s.band() > 50 ? 5 : 95); });
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('секретные слова здесь сейчас', true));
ok(await waitFor(async () => /▒/.test(await pT.locator('#spy-log').textContent())), 'вне коридора — помехи');
await pT.screenshot({ path: `${shots}/mech-19-spy-slider.png` });
ok(await pT.evaluate(() => { const t = document.querySelector('#spy-slider .sl-track').getBoundingClientRect(), m = document.querySelector('.spy-main').getBoundingClientRect();
  return t.width <= 60 && t.height >= window.innerHeight * 0.45 && t.left >= m.right - 1 && m.width > 200; }), 'П27: ползунок — узкая полоса во всю высоту справа, рядом — пойманный текст');
await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; s.set(0.1); });
ok(await waitFor(async () => /СОЕДИНЕНИЕ ПРЕРВАНО/.test(await pT.locator('#tab-spy').textContent()) && !(await st(pA, spyKey))), 'ползунок до нуля — обрыв');
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.slider = false; window.sgPlayer.P.mine().spyCool = 0; });


await M.finish('мини-игры');
