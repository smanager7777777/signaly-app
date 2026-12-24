// СИГНАЛЫ — проверка механик, часть «шпионаж» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Шпионаж: текст, звук, видео, сбои при долгом сеансе, блок после сбоя, мигающие 0/1, ползунок с паузой, виды перехвата по персонажам, радиошкала (06: 140, 146, 150, 153–159, 161–162, 166).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-spy.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup, goTab, hasTab } from './mech-common.mjs';

const M = await mechSetup('spy');
const { ok, sleep, shots, enter, title, text, closeDlg, waitFor, st, spyKey, sliderUp, spyWhy, pA, pB, pT, pM } = M;

console.log('Шпионаж текстом (П25, 06: 140, 146)');
// П26 (06, 154): голос в фоне по умолчанию; фраза «только при экране в приложении»
await pA.evaluate(() => { window.SG_NO_MIC = true; });   // П26: звук шпионажа подаёт проверка (P.spyAudioFeed); микрофон страницы — ниже
{
  const cfgScr = await pA.evaluate(() => (window.SG.voiceConfig(window.sgPlayer.game(), window.sgPlayer.P.flatState()).phrases.find((x) => x.id === 'kScr') || {}).scr);
  ok(cfgScr === true, 'П26: у фразы флаг «только при экране» уходит в настройку голоса');
  const rb = await pA.evaluate(() => window.sgPlayer.P.voiceHeard('только при экране', true));
  ok(rb && rb.scr === 'kScr' && !(await pA.locator('#dlg.on').count()), 'П26: в фоне фраза «только при экране» молчит');
  const rf = await pA.evaluate(() => window.sgPlayer.P.voiceHeard('только при экране', false));
  ok(rf && !rf.scr && await waitFor(async () => /Фраза сработала в приложении/.test(await text(pA))), 'П26: в приложении — срабатывает');
  await closeDlg(pA);
  const dm = await pA.evaluate(() => { const g = JSON.parse(JSON.stringify(window.sgPlayer.game())); const a = g.accounts.find((x) => x.id === 'aB'); delete a.voiceMode; window.SG.normalize(g); return a.voiceMode; });
  ok(dm === 'always', 'П26: голос без режима — «всегда в фоне»');
}
ok(await waitFor(async () => (await pA.locator('#bar-net.up').count()) && (await pT.locator('#bar-net.up').count())), 'телефоны на связи');

ok(await pT.locator('#tabs button[data-tab=spy]:not([hidden])').count() === 1 && (await pT.locator('#tabs button[data-tab=spy]').textContent()) === 'ПЕРЕХВАТ', 'у шпиона вкладка «ПЕРЕХВАТ»');
ok(await pA.locator('#tabs button[data-tab=spy]:not([hidden])').count() === 0, 'у остальных вкладки нет');
await goTab(pT, 'spy');
ok(await pT.locator('#tab-spy.on #spy-code').count() === 1, 'режим «по коду»: поле кода прослушки');
await pT.screenshot({ path: `${shots}/mech-1-spy-idle.png` });
await pT.locator('#spy-code').fill('9999');
await pT.locator('#spy-go').click();
ok(/НЕТ ТАКОГО КАНАЛА/.test(await pT.locator('#tab-spy').textContent()), 'неверный код — «нет такого канала»');
// код прослушки из вкладки «КОД»
const bits = () => pA.evaluate(() => { const t = document.querySelector('#scr-main').innerText; const n = (t.match(/[01]/g) || []).length; return n; });
const bits0 = await bits();   // П33: «0 и 1» у жертвы — от начала сеанса (под нагрузкой к замеру позже рост уже прошёл: 69 → 74)
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'код 7101 → в центре сеанс «spy:<жертва>:<шпион>», жертва его видит');
ok(await waitFor(async () => /СИГНАЛ ЕСТЬ/.test(await pT.locator('#tab-spy').textContent())), 'телефон жертвы ответил — «СИГНАЛ ЕСТЬ»');
ok(await waitFor(async () => /КАНАЛ: Инженер Тест/.test(await pT.locator('#tab-spy').textContent()), 12000), 'канал — Инженер Тест (название проявляется из 0/1)');
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('где лежит ключ от шлюза', true));
ok(await waitFor(async () => /где лежит ключ от шлюза/.test(await pT.locator('#spy-log').textContent())), 'речь жертвы пришла шпиону текстом');
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('я сказал слава лидеру всем', true));
ok(await waitFor(async () => (await pT.locator('#spy-log mark.spy-hit').count()) > 0 && /слава лидеру/.test(await pT.locator('#spy-log mark.spy-hit').first().textContent())), 'фраза кода подсвечена');
await pA.evaluate(() => window.sgPlayer.P.spyRelay('медленно и тихо', true));
ok(await waitFor(async () => /медленно и тихо…/.test(await pT.locator('#spy-log .spy-part').textContent().catch(() => ''))), 'недоговорённое — серой строкой');
ok(!(await pB.evaluate(() => (window.sgPlayer.P.mine().chat || []).some((x) => /ключ от шлюза/.test(x.text)))), 'у третьего телефона ничего нет');
await pT.screenshot({ path: `${shots}/mech-2-spy-session.png` });
// пульт мастера: кто кого слушает
await pM.locator('#console-tabs button', { hasText: 'ТЕЛЕФОНЫ' }).click();
ok(await waitFor(async () => /Психолог Тест → Инженер Тест/.test(await pM.locator('.ccard', { hasText: 'ПРОСЛУШКА И ВЗЛОМ' }).textContent().catch(() => ''))), 'пульт «ПРОСЛУШКА»: Психолог Тест → Инженер Тест');
await pM.screenshot({ path: `${shots}/mech-3-pult-spy.png`, fullPage: true });
// глитчи 0/1 у жертвы
ok(await waitFor(async () => (await bits()) > bits0 + 10, 6000), 'у жертвы буквы интерфейса становятся 0 и 1 (' + bits0 + ' → ' + (await bits()) + ')');
// П26 (06, 155): вид глитча — несколько эффектов сразу
ok(await waitFor(async () => { const f = await pA.evaluate(() => window.sgPlayer.P.spyFxNow()); return f.typo > 0 && f.vibe > 0 && f.ripple > 0 && f['glitch:gTy'] > 0; }), 'П26: у жертвы — 0/1, «не те буквы», вибрация, рябь и сбой из списка');
ok(await pA.locator('#spy-ripple.on').count() === 1 && await pA.locator('#app.spy-rip').count() === 1, 'П26: рябь экрана видна');
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.spyVibes || 0)) > 0), 'П26: вибрация была');
ok((await pA.evaluate(() => window.sgPlayer.P.typoLevel())) >= 0.2, 'П26: «не те буквы» — уровень клавиатуры от прослушки');
ok(await waitFor(async () => await pA.evaluate(() => window.sgPlayer.P.activeGlitches().some((a) => a.g.id === 'gTy')), 12000), 'П26: сбой «Сбой клавиатуры» начался от прослушки');
await pA.screenshot({ path: `${shots}/mech-4-victim-bits.png` });
// П26 (06, 153): шпионаж звуком — у шпиона строка «ЗВУК», куски 0,5 с через центр, играют с задержкой
ok(await pT.locator('#spy-snd').count() === 1 && /задержка 2 с/.test(await pT.locator('#spy-snd').textContent()), 'П26: у шпиона — «🔊 ЗВУК · задержка 2 с»');
await pA.evaluate(() => { const f = new Float32Array(8000); for (let i = 0; i < f.length; i++) f[i] = 0.5 * Math.sin(i / 3); window.sgPlayer.P.spyAudioFeed(f); });
ok((await pA.evaluate(() => window.sgPlayer.P.spySndStat().sent)) >= 2, 'П26: жертва отправила звук (1 с — 2 куска)');
ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.spySndStat().got)) >= 2, 4000), 'П26: шпион получил звук через центр');
ok((await pT.evaluate(() => window.sgPlayer.P.spySndStat().played)) === 0, 'П26: сразу не играет — задержка');
ok(await waitFor(async () => { const s = await pT.evaluate(() => window.sgPlayer.P.spySndStat()); return s.played >= 2 && s.level > 0.3; }, 5000), 'П26: через 2 с звук играет (уровень на полосе)');
await pT.screenshot({ path: `${shots}/mech-2b-spy-sound.png` });
// П26 (06, 156): видео-шпионаж — приложение жертвы на экране: видео; свёрнуто (браузер) — «камера цели недоступна»
ok(await pT.locator('#spy-cam').count() === 1, 'П26: у шпиона — окно камеры цели');
ok(await waitFor(async () => { const c = await pT.evaluate(() => window.sgPlayer.P.spyCamStat()); return c && c.cam === 'video' && c.frames >= 3; }, 10000) && /● ВИДЕО/.test(await pT.locator('#spy-cam-st').textContent()), 'П26: жертва на экране — «● ВИДЕО», кадры идут');
ok(await pT.evaluate(() => /^data:image\/jpeg;base64,/.test(document.getElementById('spy-img').src)), 'П26: кадр — JPEG');
await pT.screenshot({ path: `${shots}/mech-2c-spy-video.png` });
const hide = (p, h) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
await hide(pA, true);
ok(await waitFor(async () => /КАМЕРА ЦЕЛИ НЕДОСТУПНА/.test(await pT.locator('#spy-cam-st').textContent()), 8000), 'П26: жертва свернула (браузер — камеры в фоне нет) — «○ КАМЕРА ЦЕЛИ НЕДОСТУПНА»');
await hide(pA, false);
ok(await waitFor(async () => /● ВИДЕО/.test(await pT.locator('#spy-cam-st').textContent()), 10000), 'П26: жертва открыла приложение — снова видео');
const sent0 = await pA.evaluate(() => window.sgPlayer.P.spySndStat().sent);
await pA.evaluate(() => { window.SG_NO_MIC = false; });
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.spySndStat().sent)) > sent0 + 2, 8000), 'П26: браузер жертвы — звук со своего микрофона (8 кГц, кусками)');
// проверка линии и прервать встряхиванием
await enter(pA, 'ЛИНИЯ');
ok((await title(pA)) === 'ПРОВЕРКА ЛИНИИ' && /ОБНАРУЖЕНО ПОДКЛЮЧЕНИЕ/.test(await text(pA)), 'жертва: «Проверка линии» — обнаружено подключение');
ok(/встряхните телефон 3 раза/.test(await text(pA)), 'подсказка: встряхнуть 3 раза');
ok(!/[01]{3}/.test(await pA.locator('#dlg').innerText()), 'окно проверки без глитчей');
await pA.screenshot({ path: `${shots}/mech-5-victim-check.png` });
for (let i = 0; i < 3; i++) { await pA.evaluate(() => window.sgPlayer.P.shake()); await sleep(300); }
ok(await waitFor(async () => (await title(pA)) === 'ПРОСЛУШКА ПРЕРВАНА'), 'три встряхивания — «ПРОСЛУШКА ПРЕРВАНА»');
ok(await waitFor(async () => !(await st(pT, spyKey))), 'сеанс убран из центра');
ok(await waitFor(async () => (await bits()) <= bits0), 'у жертвы глитчи прошли');
ok(await pA.locator('#spy-ripple.on').count() === 0 && (await pA.evaluate(() => window.sgPlayer.P.typoLevel())) === 0 && !(await pA.evaluate(() => window.sgPlayer.P.activeGlitches().some((a) => a.g.id === 'gTy'))), 'П26: рябь, клавиатура и сбой от прослушки прошли');
ok(await waitFor(async () => /СОЕДИНЕНИЕ ПРЕРВАНО/.test(await pT.locator('#tab-spy').textContent())), 'у шпиона — «СОЕДИНЕНИЕ ПРЕРВАНО», программа заблокирована');
await pT.screenshot({ path: `${shots}/mech-6-spy-cut.png` });
await closeDlg(pA);
await enter(pT, '7101');
ok(!(await st(pT, spyKey)) && /СОЕДИНЕНИЕ ПРЕРВАНО/.test(await pT.locator('#tab-spy').textContent()), 'во время блока подключиться нельзя');
ok(await waitFor(async () => !!(await pT.locator('#spy-code').count()), 10000), 'блок кончился — снова поле кода');
// кодом прерывания из вкладки «КОД»
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'снова подключились');
await enter(pA, 'РАЗРЫВ');
ok(await waitFor(async () => (await title(pA)) === 'ПРОСЛУШКА ПРЕРВАНА' && !(await st(pA, spyKey))), 'код РАЗРЫВ во вкладке «КОД» прерывает');
await closeDlg(pA);
await enter(pA, 'ЛИНИЯ');
ok(/Линия чиста/.test(await text(pA)), 'после прерывания — «линия чиста»');
await closeDlg(pA);
// настройки 0000 — строка «Проверка линии»
await enter(pB, '0000');
ok(await waitFor(async () => (await pB.locator('#setwin.on .btn', { hasText: 'Проверка линии' }).count()) === 1), 'в настройках игрока — «Проверка линии»');
await pB.locator('#setwin.on .btn', { hasText: 'Проверка линии' }).click();
ok(/Линия чиста/.test(await text(pB)), 'Медик: линия чиста');
await closeDlg(pB);
// перегрев: сеанс 6 с
await waitFor(async () => !!(await pT.locator('#spy-code').count()), 12000);
await pT.evaluate(() => { window.sgPlayer.game().spy.maxMin = 0.1; });
await enter(pT, 'УХО МЕДИКА');
ok(await waitFor(async () => !!(await st(pB, 'spy:aB:aT'))), 'код прослушки словами (Медик)');
ok(await waitFor(async () => /ПЕРЕГРЕВ/.test(await pT.locator('#tab-spy').textContent()), 9000), 'через N минут — «ПЕРЕГРЕВ»');
ok(!(await st(pT, 'spy:aB:aT')), 'перегрев — сеанс убран из центра');
ok(await waitFor(async () => (await title(pT)) === 'ПЕРЕГРЕВ ПЕРЕХВАТА'), 'действие при перегреве (уведомление себе)');
await closeDlg(pT);
await pT.screenshot({ path: `${shots}/mech-7-spy-heat.png` });
ok(await waitFor(async () => !!(await pT.locator('#spy-code').count()), 7000), 'перегрев кончился');
await pT.evaluate(() => { window.sgPlayer.game().spy.maxMin = 1; });
// голосом у шпиона: «ухо медика»
await pT.evaluate(() => window.sgPlayer.P.voiceHeard('ухо медика', false));
ok(await waitFor(async () => !!(await st(pB, 'spy:aB:aT'))), 'код прослушки голосом шпиона');
await pB.evaluate(() => window.sgPlayer.P.voiceHeard('проверка связи', true));
ok(await waitFor(async () => /проверка связи/.test(await pT.locator('#spy-log').textContent())), 'Медик без голоса в фоне — всё равно слышно');
// выход из программы — запись стирается
await goTab(pT, 'data');
ok(await waitFor(async () => !(await st(pB, 'spy:aB:aT'))), 'ушёл из программы — сеанс закрыт');
await goTab(pT, 'spy');
ok(!(await pT.locator('#spy-log').count()) && !/проверка связи/.test(await pT.locator('#tab-spy').textContent()), 'запись стёрта');
// старый сеанс после перезапуска шпиона убирается
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'подключились к Инженеру');
await pT.reload();
await pT.locator('#scr-main.on').waitFor();
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.mode = 'code'; Object.assign(g.accounts.find((a) => a.id === 'aT').spyKinds, { text: 1, sound: 1, video: 1 }); });   // П28: после перезагрузки — снова как в начале
ok(await waitFor(async () => !(await st(pA, spyKey)), 8000), 'шпион перезапустил приложение — старый сеанс убран');
// пульт может прервать
await enter(pT, '7101');
await waitFor(async () => !!(await st(pA, spyKey)));
await pM.locator('#console-tabs button', { hasText: 'ГЛАВА' }).click();
await pM.locator('#console-tabs button', { hasText: 'ТЕЛЕФОНЫ' }).click();
await pM.locator('.ccard', { hasText: 'ПРОСЛУШКА' }).locator('button', { hasText: 'Прервать' }).first().click();
ok(await waitFor(async () => !(await st(pA, spyKey)) && /СОЕДИНЕНИЕ ПРЕРВАНО/.test(await pT.locator('#tab-spy').textContent())), 'мастер прервал с пульта');
// П26 (Т37-6 А): «в руках / лежит» на пульте «ТЕЛЕФОНЫ»
const rowB = () => pM.locator('.phone-row', { hasText: 'Медик Тест' }).locator('.pr4').textContent().catch(() => '');
ok(await waitFor(async () => /в руках/.test(await rowB()), 8000), 'П26: на пульте — «✋ в руках» (браузер без датчика)');
await pB.evaluate(() => { window.SG_HANDS = false; });
ok(await waitFor(async () => /лежит/.test(await rowB()), 8000), 'П26: положили — «лежит» (сразу при смене)');
await pM.locator('.ccard', { hasText: 'В РУКАХ — НАСТРОЙКА' }).locator('button', { hasText: 'Следить у всех' }).click();
ok(await waitFor(async () => /дрожание .* порог 0,08/.test(await rowB()), 8000) && !!(await pB.evaluate(() => window.SGNet.state.handsProbe && window.SGNet.state.handsProbe.on)), 'П26: «Следить у всех» — дрожание и порог у каждого телефона');
await pM.screenshot({ path: `${shots}/mech-3b-pult-hands.png`, fullPage: true });
await pM.locator('.ccard', { hasText: 'В РУКАХ — НАСТРОЙКА' }).locator('button', { hasText: 'Перестать следить' }).click();
ok(await waitFor(async () => !(await pB.evaluate(() => window.SGNet.state.handsProbe))), 'П26: «Перестать следить»');
await pB.evaluate(() => { window.SG_HANDS = null; });

console.log('Сбои при долгом шпионаже (П27, 06: 150, 157)');
await closeDlg(pT); await closeDlg(pA);
// П36: условие из прежнего порядка — перед этой частью шёл сеанс с ползунком (часть «мини-игры»), после которого блок шпиона
// снимался (spyCool = 0); здесь так же снимается блок после «Прервать» с пульта. Подготовка, не проверка.
await pT.evaluate(() => { window.sgPlayer.P.mine().spyCool = 0; });
await waitFor(async () => !(await st(pA, spyKey)));
ok(await pT.evaluate(() => { const x = { spy: {} }; window.SG.normSpy(x); return x.spy.fail === true && x.spy.failA === 10 && x.spy.failPA === 5 && x.spy.failB === 60 && x.spy.failPB === 40 && x.spy.failEvery === 5; }),
  'по умолчанию включено: дольше 10 с — 5 % каждые 5 с, дольше 60 с — 40 % (06, 150)');
await pT.evaluate(() => { const g = window.sgPlayer.game(); Object.assign(g.spy, { fail: true, failA: 1, failPA: 100, failEvery: 1, failB: 600, failPB: 100, failNoise: 2, failCoolMin: 6 / 60 }); });
await goTab(pT, 'data'); await goTab(pT, 'spy');
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'сеанс начался');
ok(await waitFor(async () => (await pT.evaluate(() => (window.sgPlayer.P.spyFailStat() || {}).noise)) && /ПОМЕХИ/.test(await pT.locator('#tab-spy').textContent()), 5000), 'дольше 1 с (шанс 100 %) — сбой: «ПОМЕХИ»');
await pA.evaluate(() => window.sgPlayer.P.voiceHeard('слова в помехах сейчас', true));
ok(await waitFor(async () => /▒/.test(await pT.locator('#spy-log').textContent()), 2500), 'во время сбоя услышанное — в помехах');
await pT.screenshot({ path: `${shots}/mech-19b-spy-fail.png` });
ok(await waitFor(async () => /СИГНАЛ ПОТЕРЯН/.test(await pT.locator('#tab-spy').textContent()) && !(await st(pA, spyKey)), 5000), 'через 2 с помех — обрыв «СИГНАЛ ПОТЕРЯН», сеанс снят');
// П28 (06, 161 — Т39-2 Б): после обрыва от сбоя — блок программы (в проверке 3 с)
ok(await waitFor(async () => /СИГНАЛ ПОТЕРЯН/.test(await pT.locator('#tab-spy .spy-heat').textContent().catch(() => '')) && (await pT.locator('#spy-code').count()) === 0, 3000) &&
  await pT.evaluate(() => window.sgPlayer.P.mine().spyCoolWhy === 'lost'), 'П28: после обрыва — блок «СИГНАЛ ПОТЕРЯН», подключиться нельзя (' + (await pT.locator('#tab-spy').textContent()).slice(0, 120) + ')');
await enter(pT, '7101');
ok(!(await st(pA, spyKey)), 'П28: во время блока код прослушки не подключает');
ok(await waitFor(async () => (await pT.locator('#spy-code').count()) === 1, 8000), 'П28: блок кончился — можно подключиться снова');
await pT.evaluate(() => { window.sgPlayer.game().spy.fail = false; });

console.log('Видео-шпионаж: до 24 кадров/с, камеру выбирает шпион, видео — у одного шпиона (П27, 06: 159)');
await closeDlg(pT); await closeDlg(pA);
await goTab(pT, 'data'); await goTab(pT, 'spy');
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'сеанс с камерой');
ok(await waitFor(async () => ((await pT.evaluate(() => window.sgPlayer.P.spyCamStat())) || {}).fps >= 8, 10000), 'видео — до 24 кадров/с с подтверждением: у шпиона ' + ((await pT.evaluate(() => window.sgPlayer.P.spyCamStat())) || {}).fps + ' к/с');
ok(/● ВИДЕО · \d+ К\/С/.test(await pT.locator('#spy-cam-st').textContent()), 'строка «● ВИДЕО · N К/С»');
ok(await pT.evaluate(() => { const i = document.getElementById('spy-img'); return i.naturalWidth === 480 && i.naturalHeight === 360; }), 'кадр 480×360');
ok(await pA.evaluate(() => Object.values(window.sgPlayer.P.spyVidStat().out).every((q) => q.n - q.ack <= 2)), 'в пути не больше 2 кадров без подтверждения');
ok(/ОСНОВНАЯ/.test(await pT.locator('#spy-cam-sw').textContent()), 'у шпиона кнопка «⇄ ОСНОВНАЯ» (сейчас передняя)');
await pT.locator('#spy-cam-sw').click();
ok(await waitFor(async () => { const v = await pA.evaluate(() => window.sgPlayer.P.spyVidStat()); return v.on && v.side === 'back'; }, 8000) && (await st(pA, spyKey)).cam === 'back', 'шпион переключил — у жертвы основная (задняя) камера');
ok(/ФРОНТАЛЬНАЯ/.test(await pT.locator('#spy-cam-sw').textContent()) && await waitFor(async () => ((await pT.evaluate(() => window.sgPlayer.P.spyCamStat())) || {}).cam === 'video', 8000), 'видео идёт с основной; кнопка «⇄ ФРОНТАЛЬНАЯ»');
await pT.screenshot({ path: `${shots}/mech-19c-spy-video24.png` });
await pT.locator('#spy-cam-sw').click();
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.spyVidStat())).side === 'front', 8000), 'обратно — фронтальная');
await pT.evaluate(() => document.getElementById('spy-stop').click());   // П27: лента перерисовывается — клик без ожидания «стабильности»
// П28 (Т40-7 А): «у кого видео» — у персонажа: вид «видео» закрыт — без камеры
await pT.evaluate(() => { window.sgPlayer.game().accounts.find((a) => a.id === 'aT').spyKinds.video = 0; window.sgPlayer.P.mine().spyCool = 0; });
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))) && !(await st(pA, spyKey)).vid && (await pT.locator('#spy-cam').count()) === 0, 'вид «видео» у шпиона закрыт — без камеры');
await pT.evaluate(() => document.getElementById('spy-stop').click());   // П27: лента перерисовывается — клик без ожидания «стабильности»
await pT.evaluate(() => { window.sgPlayer.game().accounts.find((a) => a.id === 'aT').spyKinds.video = 1; window.sgPlayer.P.mine().spyCool = 0; });

console.log('П28: ответы Т39 — блок после сбоя, мигающие 0/1 у «ПЕРЕХВАТА», перегрев взлома 5 мин, пауза ползунка (06: 161, 162)');
await closeDlg(pT); await closeDlg(pA); await closeDlg(pB);
ok(await pT.evaluate(() => { const x = { spy: {} }; window.SG.normSpy(x); const s = x.spy;
  return s.failCoolMin === 1 && s.sliderHoldMin === 5 && s.sliderHoldMax === 15 && s.bitsOnMin === 2 && s.bitsOnMax === 8; }),
  'по умолчанию: блок после обрыва 1 мин, ползунок стоит 5–15 с, 0/1 у жертвы прослушки — на 2–8 с');
ok(await pT.evaluate(() => { const t = (h) => { const x = { hack: h }; window.SG.normHack(x); return x.hack; };
  const a = t(undefined), b = t({ dv: 2, maxMin: 3 }), c = t({ dv: 2, maxMin: 4 }), d = t({ dv: 3, maxMin: 3 }), e = t({ maxMin: 3, power: 30 });
  return a.maxMin === 5 && a.dv === 3 && b.maxMin === 5 && c.maxMin === 4 && d.maxMin === 3 && e.maxMin === 5 && e.power === 5; }),
  'взлом: перегрев по умолчанию через 5 мин; в старом пакете прежние 3 → 5, свои числа автора не трогаются');
// мигающие 0/1 у жертвы прослушки (Т39-3 А)
await pA.evaluate(() => { const g = window.sgPlayer.game(); g.spy.bitsOnMin = 1; g.spy.bitsOnMax = 1.5; });
await pT.evaluate(() => { const g = window.sgPlayer.game(); Object.assign(g.spy, { fail: false, slider: false, mode: 'code' }); window.sgPlayer.P.mine().spyCool = 0; });
await goTab(pT, 'data'); await goTab(pT, 'spy');
const back0 = await pA.evaluate(() => window.sgPlayer.P.bitsStat().back);
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'сеанс прослушки');
ok(await waitFor(async () => (await pA.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) > 8, 8000), 'у жертвы — 0/1');
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.bitsStat().back)) > back0 + 3, 10000), '0/1 у «ПЕРЕХВАТА» мигают — буквы возвращаются (' + JSON.stringify(await pA.evaluate(() => window.sgPlayer.P.bitsStat())) + ')');
await pT.evaluate(() => document.getElementById('spy-stop').click());
ok(await waitFor(async () => (await pA.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) < 6, 6000), 'сеанс кончился — 0/1 прошли');
// пауза ползунка (06, 162): игрок поднял и отпустил — стоит, потом снова падает
await pT.evaluate(() => { const g = window.sgPlayer.game(); Object.assign(g.spy, { slider: true, sliderHoldMin: 1.5, sliderHoldMax: 2 }); window.sgPlayer.P.mine().spyCool = 0; });
ok(await waitFor(async () => !(await st(pT, spyKey)) && !(await st(pA, spyKey)), 10000), 'перед паузой ползунка: прошлый сеанс снят в центре');
await enter(pT, '7101');
{ const r = await waitFor(async () => { await sliderUp(pT); return (await pT.locator('#spy-slider .sl-track').count()) === 1 && !!(await st(pA, spyKey)); }, 20000); ok(r, 'шпионаж с ползунком (пауза ползунка)' + (r ? '' : ' — ' + await spyWhy())); }
const tb = await pT.locator('#spy-slider .sl-track').boundingBox();
await pT.evaluate(() => document.querySelector('#spy-slider').slider.set(30));
await pT.mouse.move(tb.x + tb.width / 2, tb.y + tb.height - 10);
await pT.mouse.down();
await pT.mouse.move(tb.x + tb.width / 2, tb.y + tb.height * 0.5, { steps: 6 });
await pT.mouse.up();
await waitFor(async () => pT.evaluate(() => document.querySelector('#spy-slider .sl-knob').classList.contains('hold')), 1000);
const h1 = await pT.evaluate(() => { const s = document.querySelector('#spy-slider').slider; return { held: s.held(), v: s.level(), cls: document.querySelector('#spy-slider .sl-knob').classList.contains('hold') }; });
ok(h1.held > 800 && h1.held <= 2000 && h1.cls, 'отпустил — ползунок стоит (ещё ' + h1.held + ' мс, от 1,5 до 2 с)');
await sleep(800);
const v2 = await pT.evaluate(() => document.querySelector('#spy-slider').slider.level());
ok(Math.abs(v2 - h1.v) < 0.01, 'во время паузы не падает (' + h1.v.toFixed(1) + ' → ' + v2.toFixed(1) + ')');
ok(await waitFor(async () => (await pT.evaluate(() => document.querySelector('#spy-slider').slider.held())) === 0, 3000), 'пауза кончилась');
const v3 = await pT.evaluate(() => document.querySelector('#spy-slider').slider.level());
await sleep(600);
ok((await pT.evaluate(() => document.querySelector('#spy-slider').slider.level())) < v3 - 2, 'потом снова падает');
await pT.evaluate(() => document.getElementById('spy-stop').click());
await pT.evaluate(() => { window.sgPlayer.game().spy.slider = false; window.sgPlayer.P.mine().spyCool = 0; });

console.log('П28: виды перехвата по персонажам, радиошкала, обрывки при ловле, окно кода (06, 166)');
await closeDlg(pT); await closeDlg(pA);
ok(await pT.evaluate(() => {
  const g = { accounts: [{ id: 'x1', modules: ['spy'] }, { id: 'x2', modules: ['spy'] }], spy: { mode: 'code', sound: 'both', video: true, videoWho: 'x2' } };
  window.SG.normalize(g);
  const a = g.accounts[0].spyKinds, b = g.accounts[1].spyKinds;
  const g2 = { accounts: [], spy: { mode: 'code', dv: 2 } }; window.SG.normalize(g2);
  const g3 = { accounts: [] }; window.SG.normalize(g3);
  return a.text === 1 && a.sound === 1 && a.video === 0 && b.video === 1 && g.accounts[0].spyCam === 'both' && g.spy.mode === 'wave' && g2.spy.mode === 'code' && g3.spy.mode === 'wave';
}), 'старый пакет: виды — из общих настроек (текст и звук всем, видео — у videoWho), «по коду» → ловля; новый — ловля по умолчанию');
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.mode = 'code'; g.spy.fail = false; g.spy.slider = false; g.wave.holdSec = 3;
  Object.assign(g.accounts.find((a) => a.id === 'aT').spyKinds, { text: 1, sound: 0, video: 0 }); window.sgPlayer.P.mine().spyCool = 0; window.sgPlayer.P.mine().spyUse = {}; });
const kn = async () => pT.evaluate(() => window.sgPlayer.P.spyKindsNow());
ok(JSON.stringify((await kn()).open) === JSON.stringify({ text: true, sound: false, video: false }), 'тестировщик: сначала только текст');
await enter(pT, '7301');
ok(await waitFor(async () => (await kn()).open.sound === true), '7301 — открыт звук (состояние центра spyk:aT:sound)');
// окна закрывать по одному (верхнее), а не все сразу: нужное может лежать под другим (П30: на GitHub закрывалось вместе с другим)
const dlgSeen = (re) => waitFor(async () => { const t = await text(pT); if (re.test(t)) return true; if (t) { await pT.evaluate(() => { const b = [...document.querySelectorAll('#dlg .dlg-btns .btn')].pop(); if (b) b.click(); }); await sleep(200); } return false; }, 8000);
ok(await dlgSeen(/ОТКРЫТ НОВЫЙ КАНАЛ: ТЕКСТ \+ ЗВУК/), 'окно «ОТКРЫТ НОВЫЙ КАНАЛ: ТЕКСТ + ЗВУК»');
await closeDlg(pT); await closeDlg(pT);
await enter(pT, '7302');
ok(await waitFor(async () => (await kn()).open.video === true) && await dlgSeen(/ОТКРЫТ ВИДЕОКАНАЛ/), '7302 — видео, окно со своим текстом действия');
await closeDlg(pT); await closeDlg(pT);
await goTab(pT, 'data'); await goTab(pT, 'spy');
ok(await waitFor(async () => /ДОСТУПНО: ТЕКСТ \+ ЗВУК \+ ВИДЕО/.test(await pT.locator('#tab-spy').textContent())) && (await pT.locator('#tab-spy .spy-kind.on').count()) === 3, 'в программе — «ДОСТУПНО: ТЕКСТ + ЗВУК + ВИДЕО» и три галочки');
await pT.locator('#tab-spy .spy-kind[data-k=video]').click();
ok((await kn()).use.video === false && (await pT.locator('#tab-spy .spy-kind.on').count()) === 2, 'шпион снял галочку «видео» — не применять');
await pT.screenshot({ path: `${shots}/mech-28-kinds.png` });
await enter(pT, '7101');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'подключение по 7101');
const sv1 = await st(pA, spyKey);
ok(sv1.snd === 'both' && !sv1.vid && sv1.txt === true, 'по галочкам: текст и звук, без видео (' + JSON.stringify({ snd: sv1.snd, vid: sv1.vid, txt: sv1.txt }) + ')');
await pT.evaluate(() => document.getElementById('spy-stop').click());
ok(await waitFor(async () => !(await st(pA, spyKey))), 'отключился');
await enter(pT, '7201');
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'код цели 7201 (своё сочетание)');
const sv2 = await st(pA, spyKey);
ok(sv2.vid === true && !sv2.snd && sv2.txt === false, 'у 7201 — только видео, галочки шпиона не мешают (' + JSON.stringify({ snd: sv2.snd, vid: sv2.vid, txt: sv2.txt }) + ')');
ok(await waitFor(async () => (await pT.locator('#spy-cam').count()) === 1 && (await pT.locator('#spy-log').count()) === 0 && (await pT.locator('#spy-cam-sw').count()) === 1), 'только видео: картинка без ленты, камера «обе» — кнопка ⇄');
await pT.evaluate(() => document.getElementById('spy-stop').click());
ok(await waitFor(async () => !(await st(pA, spyKey))), 'отключился');
// пульт мастера: виды у шпиона — видеть, закрыть
const pc = () => pM.locator('.ccard', { hasText: 'ПРОСЛУШКА И ВЗЛОМ' });
const pmDlg = await pM.locator('#dlg.on').textContent().catch(() => '');
for (let i = 0; i < 6 && await pM.locator('#dlg.on').count(); i++) await closeDlg(pM);
await pM.evaluate(() => { const b = [...document.querySelectorAll('#console-tabs button')]; b.find((x) => x.textContent === 'ГЛАВА').click(); b.find((x) => x.textContent === 'ТЕЛЕФОНЫ').click(); });
if (pmDlg) console.log('    (у мастера было окно: ' + pmDlg.slice(0, 80) + ')');
ok(await waitFor(async () => /Психолог Тест: текст \+ звук \+ видео/.test(await pc().textContent().catch(() => ''))), 'пульт: «Психолог Тест: текст + звук + видео»');
await pM.evaluate(() => { const b = [...document.querySelectorAll('.ccard .spy-kr button')].find((x) => x.closest('.spy-kr').textContent.indexOf('Психолог Тест') >= 0 && x.textContent === '− звук'); b.click(); });
ok(await waitFor(async () => (await kn()).open.sound === false), 'пульт «− звук» — у шпиона звук закрыт');
await enter(pT, '7300');
ok(await waitFor(async () => JSON.stringify((await kn()).open) === JSON.stringify({ text: true, sound: false, video: false })), '7300 — снова только текст');
await closeDlg(pT);
// радиошкала: по умолчанию ловля, ВКЛ, ▲, проявление названия, обрывки при ловле
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.mode = 'wave'; g.spy.list = ['aA']; g.wave.real = 1; g.wave.holdSec = 9; window.sgPlayer.P.mine().spyUse = {}; });
await goTab(pT, 'data'); await goTab(pT, 'spy');
ok(await waitFor(async () => (await pT.locator('#spy-wave .rd').count()) === 1) && (await pT.locator('#spy-wave .rd.on').count()) === 0 && /ВЫКЛЮЧЕНО/.test(await pT.locator('#spy-wave #wv-info').textContent()), 'шкала-радио выключена: «ВЫКЛЮЧЕНО»');
await pT.screenshot({ path: `${shots}/mech-28-radio-off.png` });
await pT.evaluate(() => document.getElementById('wv-pow').click());
ok(await waitFor(async () => (await pT.locator('#spy-wave .rd.on').count()) === 1), 'ВКЛ — шкала подсвечена');
const lv0 = await pT.evaluate(() => document.querySelector('#spy-wave').wave.level());
const ub = await pT.locator('#spy-wave #wv-up').boundingBox();
await pT.mouse.move(ub.x + ub.width / 2, ub.y + ub.height / 2); await pT.mouse.down(); await sleep(600); await pT.mouse.up();
const lv1 = await pT.evaluate(() => document.querySelector('#spy-wave').wave.level());
ok(lv1 > lv0 + 2, '▲ держать — шкала едет вверх (' + lv0.toFixed(1) + ' → ' + lv1.toFixed(1) + ')');
const cA = await pT.evaluate(() => document.querySelector('#spy-wave').wave.chans.find((c) => c.id === 'aA'));
await pT.evaluate((x) => document.querySelector('#spy-wave').wave.set(x), cA.at);
await sleep(700);
const rv1 = await pT.locator('#spy-wave #wv-info').textContent();
ok(/^СИГНАЛ [01]+$/.test(rv1), 'название сначала набирается 0 и 1: «' + rv1 + '»');
ok(await waitFor(async () => (await pT.locator('#spy-wave #wv-info').textContent()) === 'СИГНАЛ ' + cA.label, 6000), 'потом проявляется: «СИГНАЛ ' + cA.label + '»');
ok(await waitFor(async () => !!(await st(pA, 'spy:aA:aT:p'))), 'на канале — ловля: у цели временное подключение (обрывки)');
await pT.screenshot({ path: `${shots}/mech-28-radio-on.png` });
const full = 'один два три четыре пять шесть';
for (let i = 0; i < 6; i++) { await pA.evaluate((t) => window.sgPlayer.P.spyRelay(t, false), full); await sleep(150); }
const ps = await pT.evaluate(() => window.sgPlayer.P.spyPreStat());
ok(ps && ps.lines.length >= 1 && ps.lines.every((l) => l !== full && /…/.test(l)), 'при ловле — только обрывки: ' + JSON.stringify(ps && ps.lines));
ok((await pA.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) < 6, 'ловля жертве не заметна (нет 0/1)');
ok(await waitFor(async () => !!(await st(pA, spyKey)) && !(await st(pA, 'spy:aA:aT:p')), 12000), 'удержал — полная передача, временное подключение снято');
ok(await waitFor(async () => /КАНАЛ: /.test(await pT.locator('#tab-spy .spy-head').textContent().catch(() => ''))), 'передача целиком: «КАНАЛ: …»');
await pT.evaluate(() => document.getElementById('spy-stop').click());
ok(await waitFor(async () => !(await st(pA, spyKey))), 'отключился');
// окно кода цели в режиме ловли
ok(await waitFor(async () => (await pT.locator('#spy-codebtn').count()) === 1), 'в режиме ловли — кнопка «ВВЕСТИ КОД ЦЕЛИ»');
await pT.evaluate(() => document.getElementById('spy-codebtn').click());
ok(await waitFor(async () => (await pT.locator('.spy-codewin #spy-code').count()) === 1), 'окно кода цели');
await pT.screenshot({ path: `${shots}/mech-28-codewin.png` });
await pT.locator('#spy-code').fill('7101');
await pT.evaluate(() => document.getElementById('spy-go').click());
ok(await waitFor(async () => !!(await st(pA, spyKey))), 'из окна кода — подключение по 7101');
await pT.evaluate(() => document.getElementById('spy-stop').click());
ok(await waitFor(async () => !(await st(pA, spyKey))), 'отключился');
// ВЗЛОМ — та же шкала-радио
await pT.evaluate(() => { window.sgPlayer.P.mine().hackCool = 0; window.sgPlayer.game().hack.mode = 'wave'; });
await goTab(pT, 'hack');
ok(await waitFor(async () => (await pT.locator('#hk-wave .rd').count()) === 1), 'ВЗЛОМ — та же вертикальная шкала-радио');
await pT.screenshot({ path: `${shots}/mech-28-hack-radio.png` });
await goTab(pT, 'data');

// В2: «ПЕРЕХВАТ», выданный по ходу игры действием «Функция» (в списке функций персонажа его нет), и закрытая пара
console.log('Сверка: функция, выданная кодом (06, 429, 696, 796), закрытая пара');
const own = await pB.evaluate(() => {
  const g = JSON.parse(JSON.stringify(window.sgPlayer.game())), SG = window.SG;
  g.accounts.forEach((a) => { a.modules = a.modules.filter((m) => m !== 'spy' && m !== 'hack'); });
  g.temp = SG.normTemp({});
  const no = [SG.spyInGame(g), SG.hackInGame(g)];
  g.temp = SG.normTemp({ on: true });
  g.codes.push({ id: 'kGive', code: 'GIVE', who: ['aB'], actions: [{ type: 'module', module: 'spy', on: 'on', to: 'self' }] });
  g.rules.push({ id: 'rGive', actions: [{ type: 'module', module: 'hack', on: 'on', to: ['aC'] }] });
  const who = SG.tempWho(g);
  g.temp.on = false;
  return { no, yes: [SG.spyInGame(g), SG.hackInGame(g)], spy: Object.keys(SG.moduleOwners(g, 'spy').who).join(), hack: Object.keys(SG.moduleOwners(g, 'hack').who).join(), temp: who.includes('aB') || who.includes('aC') || !who.includes('aA') };
});
ok(!own.no[0] && !own.no[1] && own.yes[0] && own.yes[1] && own.spy === 'aB' && own.hack === 'aC' && !own.temp, 'функция из действия — в игре есть; у кого — по коду и правилу; временного прибора ему не положено');
await pB.evaluate(() => { const P = window.sgPlayer.P; P.mine().mods.spy = 'on'; P.renderModules(); });
await sleep(500);
ok(await pB.evaluate(() => window.SG.resolveCode(window.sgPlayer.game(), window.sgPlayer.P.flatState(), '7101', '').kind) === 'spy', 'выдали «ПЕРЕХВАТ» — код прослушки действует');
await pB.evaluate(() => { window.sgPlayer.game().spy.mode = 'wave'; });
await goTab(pB, 'spy');
await waitFor(async () => (await pB.locator('#spy-wave .rd').count()) === 1);
const catchB = (id) => pB.evaluate((x) => { const e = document.querySelector('#spy-wave'), w = e && e.wave; if (!w) return; const c = w.chans.find((y) => y.kind === 'real'); c.id = x; w.set(c.at); }, id);   // шкалу могли перерисовать — ставить снова, пока ждём
ok(await waitFor(async () => { await catchB('aA'); return !!(await st(pA, 'spy:aA:aB')); }, 15000), 'и ловля на шкале — сеанс идёт');
await pB.evaluate(() => document.getElementById('spy-stop').click());
await waitFor(async () => !(await st(pA, 'spy:aA:aB')));
await pB.evaluate(() => { const g = window.sgPlayer.game(); g.accounts.find((a) => a.id === 'aA').spyDeny = ['aB']; window.sgPlayer.P.mine().spyCool = 0; window.sgPlayer.P.setTab('data'); });
await goTab(pB, 'spy');
await waitFor(async () => (await pB.locator('#spy-wave .rd').count()) === 1);
let leak = false;
ok(await waitFor(async () => { if (!/ДОСТУП ЗАПРЕЩЁН/.test(await pB.locator('#tab-spy').textContent())) await catchB('aA'); leak = leak || !!(await st(pA, 'spy:aA:aB:p')); return /ДОСТУП ЗАПРЕЩЁН/.test(await pB.locator('#tab-spy').textContent()); }, 15000) && !leak && !(await st(pA, 'spy:aA:aB')), 'закрытая пара: ни обрывков при ловле, ни сеанса');
await pB.evaluate(() => { const P = window.sgPlayer.P; window.sgPlayer.game().accounts.find((a) => a.id === 'aA').spyDeny = []; delete P.mine().mods.spy; P.setTab('data'); P.renderModules(); });

await M.finish('шпионаж');
