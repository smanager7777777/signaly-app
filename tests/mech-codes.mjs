// СИГНАЛЫ — проверка механик, часть «датчики, события, кнопки» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Датчики («держи ровно», «в руках»), свои звуки и видео в событии, кнопки у кода и точка «новое» (06: 149, 152, 169–170).
// П55 (К4-б, К4-в; 06, 177, 184, 415 (3), 864; Т82-2 а): окно предмета — «ВКЛ», «?», голосом; чужой QR — «только для: …», ответ
// «как осмотреть»; одноразовый пропадает; передача сканом бейджа; обмен на личную переменную и даром.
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


console.log('Предметы: окно, чужой QR, одноразовые, передача и обмен (П55, К4-б, К4-в)');
const inv = (p) => p.evaluate(() => window.sgPlayer.P.invItems());
const seen = (p, c) => p.evaluate((x) => window.sgPlayer.P.appScanned(x), c);
const openIt = (p, id) => p.evaluate((x) => { const P = window.sgPlayer.P; P.openApp(P.appList([x]).find((a) => a.id === x)); }, id);
const back = async (p) => { await closeDlg(p); if (await p.locator('#scanlay.on').count()) await p.evaluate(() => document.getElementById('scanlay-back').click()); await sleep(150); };
const press = (p, re) => p.evaluate((s) => { const b = [...document.querySelectorAll('#dlg.on .dlg-btns .btn')].find((x) => new RegExp(s).test(x.textContent)); if (b) b.click(); return !!b; }, re);
const hacks = (p) => p.evaluate(() => +window.SG.varValue(window.sgPlayer.P.game, window.sgPlayer.P.state.vars, 'hacks', window.sgPlayer.P.state.account));
await back(pA); await back(pB);
await enter(pA, 'ITEMS'); await closeDlg(pA); await enter(pB, 'ITEMREC'); await closeDlg(pB);
ok((await inv(pA)).includes('app-pKl') && (await inv(pA)).includes('app-pFuse') && (await inv(pB)).includes('app-pRec'), 'предметы — в ИНВ');
await openIt(pA, 'pKl');
ok(await pA.evaluate(() => document.getElementById('scanlay').classList.contains('cam-off') && document.querySelectorAll('#scanlay-btns .btn').length === 3), 'окно предмета: камера выключена; «ВКЛ», «?», «ОТДАТЬ»');
await pA.evaluate(() => document.querySelector('#scanlay-btns .sl-help').click());
ok(/Закручивает и откручивает\..*«инженер тест гаечный ключ»/s.test(await text(pA)), '«?» — описание и голосовая команда: ' + (await text(pA)));
await closeDlg(pA);
await pA.screenshot({ path: `${shots}/mech-30-item.png` });
await seen(pA, 'QR-PIPE');
ok((await text(pA)) === 'Закручено.', 'свой QR — ответ предмета');
await closeDlg(pA);
await seen(pA, 'НЕТ-ТАКОГО');
ok(/ТОЛЬКО ДЛЯ: труба/.test(await text(pA)), 'чужой QR — «только для: труба»');
await closeDlg(pA);
await seen(pA, 'QR-VASE');
ok((await text(pA)) === 'Обычная ваза.', 'не настроенный QR — ответ «как осмотреть» (864)');
await back(pA);
ok(await pA.evaluate(() => window.sgPlayer.P.toolVoice('app-pKl')) && await waitFor(async () => pA.evaluate(() => document.getElementById('scanlay').classList.contains('on') && !document.getElementById('scanlay').classList.contains('cam-off'))), 'голосом — сразу с включённой камерой');
await back(pA);
await openIt(pA, 'pFuse');
await seen(pA, 'QR-VASE'); await closeDlg(pA);
ok((await inv(pA)).includes('app-pFuse'), 'одноразовый: чужой QR его не тратит');
await seen(pA, 'QR-PANEL');
ok((await text(pA)) === 'Предохранитель на месте.' && !(await inv(pA)).includes('app-pFuse'), 'одноразовый: сработал — пропал из ИНВ');
await back(pA);
// передача: бейдж Медика → «Отдать?» → предмет у Медика, хотя в «кому» его нет
const badgeB = await pA.evaluate(() => { const a = window.SG.byId(window.sgPlayer.P.game.accounts, 'aB'); return a.badge || window.SG.badgeOf('aB'); });
await openIt(pA, 'pKl');
await pA.evaluate(() => document.querySelector('#scanlay-btns .sl-give').click());
await seen(pA, 'QR-PIPE');
ok(/НУЖЕН БЕЙДЖ/.test(await pA.locator('#scanlay-hint').textContent()) && !(await dlgOn(pA)), '«ОТДАТЬ»: не бейдж — подсказка');
await seen(pA, badgeB);
ok((await title(pA)) === 'ОТДАТЬ?' && /Гаечный ключ/.test(await text(pA)), 'бейдж получателя — «Отдать?»');
await press(pA, '^ОТДАТЬ$');
ok(await waitFor(async () => (await inv(pB)).includes('app-pKl') && !(await inv(pA)).includes('app-pKl')), 'предмет у Медика, у Инженера его нет');
ok(await waitFor(async () => (await title(pB)) === 'ПОЛУЧЕН ПРЕДМЕТ'), 'Медику — окно');
await back(pB);
// обмен: Медик предлагает запись Инженеру за 1; у Инженера есть 1 — обмен
await enter(pA, 'ITEMS'); await closeDlg(pA);
ok(!(await inv(pA)).includes('app-pKl'), 'отданное кодом повторно не появляется');
await pA.evaluate(() => window.sgPlayer.P.doActions([{ type: 'term', name: 'hacks', value: 1, accs: ['aA'] }, { type: 'term', name: 'hacks', value: 0, accs: ['aB'] }]));
ok(await waitFor(async () => (await hacks(pA)) === 1 && (await hacks(pB)) === 0), 'у Инженера 1, у Медика 0');
const offer = async (from, to, badge) => { await openIt(from, 'pRec'); await seen(from, badge); await press(from, 'ПРЕДЛОЖИТЬ'); return waitFor(async () => (await title(to)) === 'ПРЕДЛАГАЮТ ОБМЕН'); };
ok(await offer(pB, pA, 'ID-ENGIN'), 'Инженеру — предложение обмена');
await pA.screenshot({ path: `${shots}/mech-31-offer.png` });
await press(pA, 'ОТКАЗАТЬСЯ');
ok(await waitFor(async () => (await title(pB)) === 'ОБМЕН ОТКЛОНЁН') && (await inv(pB)).includes('app-pRec'), 'отказ — предмет остался');
await back(pB);
await offer(pB, pA, 'ID-ENGIN');
await press(pA, 'ОБМЕНЯТЬ');
ok(await waitFor(async () => (await inv(pA)).includes('app-pRec') && !(await inv(pB)).includes('app-pRec') && (await hacks(pA)) === 0 && (await hacks(pB)) === 1), 'обмен: предмет у Инженера, единица — у Медика');
await back(pA); await back(pB);
await pB.evaluate(() => window.sgPlayer.P.doActions([{ type: 'term', name: 'hacks', value: 0, accs: ['aB'] }]));
await waitFor(async () => (await hacks(pB)) === 0);
await offer(pA, pB, badgeB);
ok(/у вас нет/.test(await text(pB)) && await press(pB, 'ВЗЯТЬ ДАРОМ'), 'нечем платить — можно взять даром');
ok(await waitFor(async () => (await inv(pB)).includes('app-pRec')) && (await hacks(pA)) === 0, 'отдано даром');
await back(pA); await back(pB);

console.log('Ничего особенного, пока не открыт, запрос персонажу, порядок вкладок (П56, К4-г)');
await pA.evaluate(() => window.sgPlayer.enter('НЕТ-ТАКОГО', 'scan', 'look'));
ok((await title(pA)) === 'ОСМОТРЕТЬ' && (await text(pA)) === 'НИЧЕГО ОСОБЕННОГО', '«осмотреть» на незнакомом QR — «ничего особенного»');
await closeDlg(pA);
await pA.evaluate(() => window.sgPlayer.enter('QR-LATER', 'scan', 'use'));
ok((await text(pA)) === 'Сломано, нужен ремонт.', 'QR раньше главы — свой ответ');
await closeDlg(pA);
await pM.evaluate(() => { window.__ev = []; window.SGNet.on('msg', (o) => { if (o.kind === 'event' || o.kind === 'answer') window.__ev.push(o.kind + ':' + (o.body.name || o.body.ok + ':' + o.body.num)); }); });
await pB.evaluate(() => { window.SG_ASK_MS = 1500; });
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'ask', title: 'ДОСТУП К НАСОСНОЙ', text: 'Открыть?', evYes: 'pump_yes', evNo: 'pump_no', to: ['aB'] }]));
ok(await waitFor(async () => (await title(pB)) === 'ДОСТУП К НАСОСНОЙ' && (await pB.locator('#dlg .dlg-btns .btn').allTextContents()).join() === 'ПОДТВЕРДИТЬ,ОТКЛОНИТЬ'), 'запрос персонажу — две кнопки');
await pB.evaluate(() => window.sgPlayer.P.closeTop());
ok(await waitFor(async () => (await title(pB)) === 'ДОСТУП К НАСОСНОЙ', 8000), 'закрыл без ответа — окно пришло снова');
await press(pB, 'ПОДТВЕРДИТЬ');
ok(await waitFor(async () => (await pM.evaluate(() => window.__ev.join())) === 'answer:true:,event:pump_yes' || /answer:true:.*event:pump_yes/.test(await pM.evaluate(() => window.__ev.join()))), 'ответ — терминалу и событием');
await sleep(2500);
ok(!(await dlgOn(pB)), 'ответил — больше не спрашивает');
await pA.evaluate(() => { const P = window.sgPlayer.P; P.mine().pins = ['use', 'look']; P.save(); P.renderBar(); });
ok(await pA.evaluate(() => { const P = window.sgPlayer.P; if (P.menuSync) P.menuSync(); return [...document.querySelectorAll('#menu button[data-top^=pin-]')].map((b) => b.dataset.top).join(); }) === 'pin-use,pin-look', 'закреплённые вкладки — по порядку отметки');
ok(await pA.evaluate(() => { const SG = window.SG, G = window.sgPlayer.P.game, a = SG.byId(G.apps, 'pKl'), t = SG.qrTable(G); return SG.toolTag(G, a) === 'СК-1-1-гаечный_ключ' && t.find((x) => x.code === 'QR-PIPE').tag === 'К-1-труба' && t.find((x) => x.code === 'BADGE-A').items.length >= 2; }), 'имена СК-… и К-…, «все QR»');

console.log('Отсеки: статусы, точки, каюта, ловушка, красный лист (П57, К5)');
const scan = async (p, c, tool) => { await closeDlg(p); await p.evaluate(([c, t]) => window.sgPlayer.enter(c, 'scan', t), [c, tool]); };
const cls = (p) => p.evaluate(() => document.getElementById('dlg').className);
await scan(pB, 'QR-STORE', 'look');
ok((await title(pB)) === '' && (await text(pB)) === 'НИЧЕГО НЕ ИЗВЕСТНО' && /room-unknown/.test(await cls(pB)), 'неизвестный отсек — серое окно без названия');
await scan(pB, 'QR-PUMP', 'look');
ok((await title(pB)) === 'Насосная' && (await text(pB)) === 'ЗАБЛОКИРОВАНО' && /room-locked/.test(await cls(pB)), 'заблокированный — название и замок');
await pB.screenshot({ path: `${shots}/mech-32-locked.png` });
await scan(pB, 'QR-VALVE', 'look');
ok((await title(pB)) === 'Насосная' && /room-locked/.test(await cls(pB)), 'точка в закрытом отсеке — тоже «заблокировано»');
await closeDlg(pA); await closeDlg(pB); await closeDlg(pT);
await scan(pA, 'QR-PUMP', 'pKl');
ok((await text(pA)) === 'Дверь поддалась.', 'код для заблокированного отсека (ремонт двери) — отвечает');
ok(await waitFor(async () => /ОТКРЫТ ОТСЕК/.test(await title(pB)) && /Насосная/.test(await text(pB))), 'отсек открылся — уведомление всем');
ok(await waitFor(async () => ((await M.st(pB, 'room:rmP')) || {}).st === 'open'), 'центр: room:rmP');
await scan(pA, 'QR-VALVE', 'look');
ok((await text(pA)) === 'Вентиль закрыт.', 'точка — общий ответ');
await scan(pB, 'QR-VALVE', 'look');
ok((await text(pB)) === 'На вентиле бурые пятна.', 'та же точка — свой ответ персонажу');
await scan(pB, 'QR-PUMP', 'look');
ok((await title(pB)) === 'Насосная' && (await text(pB)) === 'Гудит насос.', 'открыт, а своего ответа нет — описание отсека');
await closeDlg(pB);
await pM.evaluate(() => { document.querySelector('#console-tabs [data-ctab=tasks]').click(); const s = document.querySelector('.croom select[data-room=rmP]'); s.value = 'better'; s.dispatchEvent(new Event('change', { bubbles: true })); });
ok(await waitFor(async () => ((await M.st(pB, 'room:rmP')) || {}).st === 'better'), 'пульт: «улучшен»');
await sleep(400);
ok(!/ОТКРЫТ ОТСЕК/.test(await title(pB)), 'был открыт — второго уведомления нет');
await scan(pB, 'QR-VALVE', 'look');
ok((await text(pB)) === 'Вентиль блестит.', 'улучшен — ответ с более высоким статусом');
// каюта Медика
await scan(pA, 'QR-CAB', 'use');
ok((await text(pA)) === 'ЗАПЕРТО', 'чужая каюта: «использовать» — заперто');
await pA.evaluate(() => { window.sgPlayer.P.acc().breakText = 'Замок хлипкий.'; window.__e2 = 0; });
await pM.evaluate(() => { window.__ev = []; });
await scan(pA, 'QR-CAB', 'spec');
ok((await title(pA)) === 'ПРОНИКНУТЬ?' && (await text(pA)) === 'Замок хлипкий.', '«особое» — свой способ и «да / нет»');
await press(pA, '^ДА$');
ok(await waitFor(async () => /break_b/.test(await pM.evaluate(() => window.__ev.join())) && /cabin:rmB/.test(await pM.evaluate(() => window.__ev.join()))), '«да» — действия отсека и событие');
await scan(pB, 'QR-CAB', 'use');
ok((await title(pB)) !== 'ПРОНИКНУТЬ?' && (await text(pB)) !== 'ЗАПЕРТО', 'своя каюта — открыта');
// ловушка
await scan(pA, 'QR-PANEL2', 'use');
ok(/Искры/.test(await text(pA)) && await waitFor(async () => /trap_a/.test(await pM.evaluate(() => window.__ev.join()))), 'ловушка: «использовать», не осмотрев, — текст и действия');
await scan(pA, 'QR-PANEL2', 'use');
ok((await text(pA)) === 'Работает.', 'второй раз — обычный ответ');
await scan(pB, 'QR-PANEL2', 'look'); await scan(pB, 'QR-PANEL2', 'use');
ok((await text(pB)) === 'Работает.', 'сначала осмотрел — ловушки нет');
// красный лист
await scan(pB, 'QR-SHEET', 'look');
ok(/Сломанный вентилятор\.\s*ДАННЫЕ ПОВРЕЖДЕНЫ/.test(await text(pB)) && await waitFor(async () => ((await M.st(pB, 'sheet:kSheet')) || {}).st === 'bad'), 'красный лист, глава 1 — описание и «данные повреждены»');
await closeDlg(pA); await closeDlg(pB);
await pM.evaluate(() => window.sgPlayer.net.set('chapter', { n: 2, at: window.sgPlayer.net.now(), force: true }));
ok(await waitFor(async () => pB.evaluate(() => window.sgPlayer.P.state.chapter === 2)), 'глава 2');
await sleep(900);
await scan(pB, 'QR-SHEET', 'look');
ok((await text(pB)) === 'Это не вентилятор.' && await waitFor(async () => ((await M.st(pB, 'sheet:kSheet')) || {}).st === 'true'), 'красный лист, глава 2 — правда');
await scan(pB, 'QR-STORE', 'look');
ok((await title(pB)) === 'Склад', 'отсек открылся с главы 2');
ok(await pB.evaluate(() => { const SG = window.SG, r = { id: 'x', status: 'locked', byCh: { 3: 'truth' } }, c = { n: 2, at: 100 };
  return [SG.roomStatus(r, {}, 1), SG.roomStatus(r, {}, 3), SG.roomStatus(r, { 'room:x': { st: 'open', at: 150 }, chapter: c }, 2), SG.roomStatus(r, { 'room:x': { st: 'open', at: 150, ch: 2 } }, 3), SG.roomStatus(r, { 'room:x': { st: 'better', ch: 3 } }, 3)].join(); }) === 'locked,truth,open,truth,better', 'статус: пакет, глава, центр');

console.log('Вещества: принять, отдать, ящик, шкафчик, кража (П58, К9)');
const dose = (p, a) => p.evaluate((x) => window.sgPlayer.P.doseCount('rsT', x), a);
const see3 = async (p, c) => { await closeDlg(p); await p.evaluate((x) => { window.sgPlayer.P.resOpen('rsT'); window.sgPlayer.P.resScanned('rsT', x); }, c); };
await closeDlg(pA); await closeDlg(pB);
ok((await inv(pA)).includes('res-rsT') && !(await inv(pT)).includes('res-rsT') && (await dose(pA)) === 1 && (await dose(pB)) === 2, 'вещество — предмет ИНВ, пока есть (начальное — у каждого своё)');
await see3(pB, 'ID-ENGIN');
ok((await title(pB)) === 'ОТДАТЬ?' && /Тоник → Инженер/.test(await text(pB)), 'чужой бейдж — «Отдать?»');
await press(pB, '^ОТДАТЬ$');
ok(await waitFor(async () => (await dose(pA)) === 2 && (await dose(pB)) === 1) && await waitFor(async () => (await title(pA)) === 'ПОЛУЧЕН ПРЕДМЕТ'), 'отдано: у Инженера 2, у Медика 1, окно');
await back(pA); await back(pB);
await pM.evaluate(() => { window.__ev = []; });
await see3(pA, 'ID-ENGIN');
ok((await title(pA)) === 'ПРИНЯТЬ?', 'свой бейдж — «Принять?»');
await press(pA, '^ПРИНЯТЬ$');
ok(await waitFor(async () => (await dose(pA)) === 1 && ((await M.st(pA, 'take:aA')) || {}).res === 'rsT') && await waitFor(async () => /took/.test(await pM.evaluate(() => window.__ev.join()))), 'принято: −1, ключ приёма, действия');
await back(pA);
await see3(pA, 'QR-BOX');
await press(pA, '^УБРАТЬ$');
ok(await waitFor(async () => (await dose(pA)) === 0 && (await M.st(pA, 'box:bx1:rsT')) === 1) && !(await inv(pA)).includes('res-rsT'), 'в ящик — из ИНВ пропало');
await back(pA);
await scan(pB, 'QR-BOX', 'look');
ok((await text(pB)) === 'Обычный ящик.', 'ящик: «осмотреть» — описание, без подсказки');
await scan(pB, 'QR-BOX', 'use');
await press(pB, 'ВЗЯТЬ: Тоник');
ok(await waitFor(async () => (await dose(pB)) === 2 && (await M.st(pB, 'box:bx1:rsT')) === 0), 'ящик: «использовать» — взял');
await scan(pA, 'QR-CABINET', 'look');
ok(/Обратитесь/.test(await text(pA)), 'шкафчик: «осмотреть»');
await scan(pB, 'QR-CABINET', 'spec');
ok((await pB.locator('#dlg .cab-who').count()) === 8, 'шкафчик: «особое» Медика — кому выдать');
await pB.screenshot({ path: `${shots}/mech-33-cabinet.png` });
await pB.evaluate(() => document.querySelector('#dlg .cab-who[data-acc=aA]').click());
await waitFor(async () => (await title(pB)) === 'ВЫДАТЬ?' && /Инженер/.test(await text(pB)));
await press(pB, '^ВЫДАТЬ$');
ok(await waitFor(async () => (await dose(pA)) === 1 && (await pB.evaluate(() => window.sgPlayer.P.cabinetStock())) === 1), 'выдано: Инженеру +1, в шкафчике 1');
await scan(pA, 'QR-CABINET', 'use');
ok((await title(pA)) === 'ЛИСТ ВЫДАЧИ' && /Инженер Тест — 1/.test(await text(pA)) && !/Осталось/.test(await text(pA)), 'лист выдачи — всем, без остатка');
await scan(pB, 'QR-CABINET', 'use');
ok(/Осталось: 1/.test(await text(pB)), 'Медику — и остаток');
await scan(pA, 'QR-CABINET', 'spec');
ok((await title(pA)) === 'ПРОНИКНУТЬ?', '«особое» другого — проникнуть');
await press(pA, '^ДА$');
ok(await waitFor(async () => (await dose(pA)) === 2 && (await pA.evaluate(() => window.sgPlayer.P.mine().stolen.rsT)) === 1), 'украдено: +1, помечено краденым');
await back(pA);
await pA.evaluate(() => { window.SG_DENY_MS = 800; window.sgPlayer.P.state.chapter = 3; });
await see3(pA, 'ID-ENGIN'); await press(pA, '^ПРИНЯТЬ$');
await sleep(300);
const quiet = !(await dlgOn(pA));
ok(quiet && await waitFor(async () => (await text(pA)) === 'Не помогло.') && ((await M.st(pA, 'take:aA')) || {}).stolen === true, 'не действует: тишина, потом текст; краденое — первым');
await closeDlg(pA);

await M.finish('датчики, события, кнопки');
