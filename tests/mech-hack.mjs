// СИГНАЛЫ — проверка механик, часть «взлом» (П36: mech-e2e разделён на 5 файлов по механикам — Т48-9 а).
// Взлом: ловля волны, чтение экрана, защита, ловушка, сбои 0/1 и «не те буквы», ловля волны у «ПЕРЕХВАТА» (06: 141, 148, 150, 153).
// Настоящий центр (Java) + «телефоны» в Chromium; общая подготовка — tests/mech-common.mjs.
// node tests/mech-hack.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
import { mechSetup, goTab, hasTab } from './mech-common.mjs';

const M = await mechSetup('hack');
const { ok, sleep, shots, enter, title, closeDlg, waitFor, st, pA, pB, pT, pM } = M;

console.log('Взлом: ловля волны, чтение экрана, защита (П25, 06: 141, 148)');
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.hack.list = ['aA', 'aB']; g.wave.real = 2; g.hack.blockMin = 0.08; });
for (const p of [pA, pB]) await p.evaluate(() => { const g = window.sgPlayer.game(); g.hack.from = 0; g.hack.to = 1; g.hack.bitsGrow = 300; });   // П26: рост быстрее — проверка не зависит от того, какие буквы выпали
ok(await pT.locator('#tabs button[data-tab=hack]:not([hidden])').count() === 1, 'у тестировщика вкладка «ВЗЛОМ»');
await goTab(pT, 'hack');
ok(await waitFor(async () => (await pT.locator('#hk-wave .wv-scale').count()) === 1), 'шкала ловли волны');
const chans = await pT.evaluate(() => document.querySelector('#hk-wave').wave.chans.map((c) => ({ at: c.at, kind: c.kind, id: c.id || '', label: c.label || '' })));
ok(chans.filter((c) => c.kind !== 'music').length === 6 && chans.filter((c) => c.kind === 'music').length === 1 && chans.filter((c) => c.kind === 'real').length === 2 && chans.filter((c) => c.kind === 'trap').length === 1, 'каналы: 6 и музыка (П26), из них 2 настоящих и ловушка (' + chans.map((c) => c.kind[0] + Math.round(c.at)).join(' ') + ')');
const rA = chans.find((c) => c.id === 'aA');
await pT.screenshot({ path: `${shots}/mech-11-wave.png` });
await pT.evaluate((x) => document.querySelector('#hk-wave').wave.set(x), rA.at);
ok(await waitFor(async () => /СИГНАЛ К-/.test(await pT.locator('#wv-info').textContent()), 7000), 'на канале — «СИГНАЛ» и частота ' + rA.label);
ok(await waitFor(async () => !!(await st(pA, 'hack:aA:aT')), 6000), 'удержал 3 с — взлом: сеанс «hack:Инженер:тестировщик»');
ok(await waitFor(async () => (await pT.locator('#hklay.on #hk-view .hk-clear .hk-t').count()) > 5, 6000), 'у взломщика — экран цели в окне на весь экран (П27: раскладка — размытая копия и полоса)');
const inner = () => pT.evaluate(() => document.querySelector('#hk-view .hk-clear').textContent);
ok(await waitFor(async () => /Инженер|ДАННЫЕ/.test(await inner())), 'в снимке — экран Инженера');
ok(await pT.evaluate(() => getComputedStyle(document.querySelector('#hk-view .hk-blur')).filter.includes('blur')) && await pT.locator('#hklay.mono').count() === 1, 'размыт и монохромный');
const box = await pT.locator('#hk-view').boundingBox();
await pT.mouse.move(box.x + 50, box.y + box.height * 0.6); await pT.mouse.down(); await pT.mouse.move(box.x + 60, box.y + box.height * 0.62); await pT.mouse.up();
ok(await waitFor(async () => { const o = await pA.evaluate(() => window.sgPlayer.P.hackOwn()); return o && Math.abs(o.top / 800 - 0.62) < 0.08 && /hk-noise/.test(o.cls); }), 'у жертвы полоса там, где читает взломщик (белый шум)');
ok(await waitFor(async () => (await pA.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) > 8, 6000), 'у жертвы начались 0/1');
ok(await pA.evaluate(() => window.sgPlayer.P.typoLevel()) > 0, 'и «не те буквы» на клавиатуре');
await pT.screenshot({ path: `${shots}/mech-12-hack-view.png` });
await pA.screenshot({ path: `${shots}/mech-13-hack-victim.png` });
// П27 (замечания автора к взлому): экран цели целиком на весь экран, без времени сеанса; строки там же, где у жертвы; 0/1 мигают
const hv = await pT.evaluate(() => window.sgPlayer.P.hackView());
ok(hv && hv.x >= -1 && hv.y >= -1 && hv.x + hv.w <= hv.W + 1 && hv.y + hv.h <= hv.H + 1 && (Math.abs(hv.w - hv.W) < 2 || Math.abs(hv.h - hv.H) < 2), 'П27: экран цели вписан целиком и во весь экран (' + (hv && [hv.w, hv.h, hv.W, hv.H].map(Math.round).join('×')) + ')');
ok(!/\d\d:\d\d/.test(await pT.locator('#hklay').textContent() + await pT.locator('#tab-hack').textContent()), 'П27: времени сеанса у взломщика нет');
await pT.setViewportSize({ width: 360, height: 600 });
await sleep(300);
const hv2 = await pT.evaluate(() => window.sgPlayer.P.hackView());
ok(hv2 && hv2.y >= -1 && hv2.y + hv2.h <= 601 && hv2.x + hv2.w <= 361 && hv2.fh === 800, 'П27: у шпиона экран меньше (360×600) — экран цели (400×800) всё равно целиком, низ не обрезан');
await pT.screenshot({ path: `${shots}/mech-12b-hack-small.png` });
await pT.setViewportSize({ width: 400, height: 800 });
const pos = await pA.evaluate(() => {
  const w = document.createTreeWalker(document.querySelector('#scr-main'), NodeFilter.SHOW_TEXT, null); let n, r = null;
  while ((n = w.nextNode())) { if (!/\S/.test(n.nodeValue) || !n.parentElement.getClientRects().length) continue; const rg = document.createRange(); rg.selectNodeContents(n); const q = rg.getClientRects()[0]; if (q && q.width > 20 && q.top > 0) { r = { x: q.left, y: q.top }; break; } }
  const f = window.sgPlayer.P.hackSnap();
  return { r, hit: !!r && f.items.some((it) => it[0] === 't' && Math.abs(it[1] - r.x) < 2 && Math.abs(it[2] - r.y) < 2) };
});
ok(pos.hit, 'П27: в снимке строка стоит там же, где у жертвы (' + (pos.r ? Math.round(pos.r.x) + ',' + Math.round(pos.r.y) : '—') + ')');
ok(await pT.evaluate(() => { const v = document.querySelector('#hk-view'), k = v.getBoundingClientRect().width / v.offsetWidth, R = v.getBoundingClientRect(), bad = [];
  document.querySelectorAll('#hk-view .hk-clear .hk-t').forEach((e) => { const r = e.getBoundingClientRect(); const x = R.left + parseFloat(e.style.left) * k, wd = +e.dataset.w * k; if (Math.abs(r.left - x) > 2 || Math.abs(r.width - wd) > 3) bad.push(e.textContent); });
  return bad.length === 0; }), 'П27: у шпиона каждая строка — точно в своём прямоугольнике (ширина как у жертвы)');
ok(await waitFor(async () => (await pA.evaluate(() => window.sgPlayer.P.bitsStat().back)) > 0, 12000), 'П27: 0/1 мигают — буква побыла 0/1 и вернулась (' + JSON.stringify(await pA.evaluate(() => window.sgPlayer.P.bitsStat())) + ')');
const beeps0 = await pB.evaluate(() => window.sgPlayer.P.hackBeeps || 0);
for (let i = 0; i < 3; i++) { await pA.evaluate(() => window.sgPlayer.P.shake()); await sleep(300); }
ok(await waitFor(async () => (await title(pA)) === 'ВЗЛОМ ОТРАЖЁН' && !(await st(pA, 'hack:aA:aT'))), 'жертва встряхнула 3 раза — «ВЗЛОМ ОТРАЖЁН», сеанс убран');
ok(await waitFor(async () => /ВЗЛОМ ОБНАРУЖЕН/.test(await pT.locator('#tab-hack').textContent())), 'у взломщика — «ВЗЛОМ ОБНАРУЖЕН», блок');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.hackBeeps || 0)) > beeps0, 4000), 'писк у случайного телефона в руках (Медик)');
await closeDlg(pA);
ok(await waitFor(async () => !(await pA.evaluate(() => window.sgPlayer.P.hackOwn())) && (await pA.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) < 6), 'у жертвы полоса и 0/1 прошли');
// ловушка
ok(await waitFor(async () => (await pT.locator('#hk-wave .wv-scale').count()) === 1, 9000), 'блок кончился — снова шкала');
await pT.evaluate(() => { window.sgPlayer.game().wave.trapSec = 1; });
await goTab(pT, 'data'); await goTab(pT, 'hack');
const trap = await pT.evaluate(() => document.querySelector('#hk-wave').wave.chans.find((c) => c.kind === 'trap').at);
await pT.evaluate((x) => document.querySelector('#hk-wave').wave.set(x), trap);
ok(await waitFor(async () => /ЛОЖНАЯ ВОЛНА/.test(await pT.locator('#tab-hack').textContent()), 4000), 'волна-ловушка — сбой у взломщика');
ok(await waitFor(async () => (await pT.locator('#app.gl-noise, #app.gl-shift').count()) > 0), 'сбой ловушки — «Сбой экрана»');
await pT.evaluate(() => window.sgPlayer.P.shake());
await closeDlg(pT);
// защита кодом
const ch2 = await pT.evaluate(() => document.querySelector('#hk-wave').wave.chans.find((c) => c.id === 'aB').at);
await pT.evaluate((x) => document.querySelector('#hk-wave').wave.set(x), ch2);
ok(await waitFor(async () => !!(await st(pB, 'hack:aB:aT')), 6000), 'взлом Медика');
await enter(pB, 'ЩИТ');
ok(await waitFor(async () => (await title(pB)) === 'ВЗЛОМ ОТРАЖЁН' && !(await st(pB, 'hack:aB:aT'))), 'код ЩИТ отражает взлом');
await closeDlg(pB);
// пульт видит взлом
// сбои «0/1» и «не те буквы» (06, 141)
await enter(pB, 'BITS');
await closeDlg(pB);
ok(await waitFor(async () => (await pB.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) > 4, 4000), 'сбой «0/1»: буквы → 0 и 1');
await pB.evaluate(() => window.sgPlayer.P.shake());
ok(await waitFor(async () => (await pB.evaluate(() => (document.querySelector('#scr-main').innerText.match(/[01]/g) || []).length)) < 4), 'встряхнул — прошло');
await enter(pB, 'TYPO');
await closeDlg(pB);
ok((await pB.evaluate(() => window.sgPlayer.P.typoLevel())) >= 0.19, 'сбой «не те буквы»: вероятность ' + (await pB.evaluate(() => window.sgPlayer.P.typoLevel())).toFixed(2));
// ловля волны у «ПЕРЕХВАТА»
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.spy.mode = 'wave'; g.spy.list = ['aA', 'aB']; g.wave.real = 2; });
await goTab(pT, 'data'); await goTab(pT, 'spy');
ok(await waitFor(async () => (await pT.locator('#spy-wave .wv-scale').count()) === 1), '«ПЕРЕХВАТ» в режиме «ловля волны» — та же шкала');
// П26 (06, 150, 153): на шкале — музыка «для шкалы», звук шкалы (шум, музыка, позывные)
const chM = await pT.evaluate(() => { const w = document.querySelector('#spy-wave').wave; w.power(true); return { m: w.chans.find((c) => c.kind === 'music'), n: w.chans.find((c) => c.kind === 'noise'), r: !!w.radio }; });
ok(chM.r && chM.m && chM.m.file === 'radio.mp3' && /^FM /.test(chM.m.label), 'П26: на шкале канал-музыка «' + (chM.m && chM.m.label) + '» (radio.mp3) и звук шкалы');
await pT.evaluate((x) => document.querySelector('#spy-wave').wave.set(x), chM.m.at);
ok(await waitFor(async () => { const l = await pT.evaluate(() => document.querySelector('#spy-wave').wave.radio.levels()); return l.kind === 'music' && l.music > 0.5 && l.noise < 0.1; }), 'П26: на музыке — играет mp3, шума почти нет');
ok(await waitFor(async () => /ЭФИР FM/.test(await pT.locator('#wv-info').textContent()), 6000) && !(await st(pA, 'spy:aA:aT')), 'П26: музыку поймать нельзя («ЭФИР FM …»)');
await pT.evaluate((x) => document.querySelector('#spy-wave').wave.set(x), chM.n.at);
ok(await waitFor(async () => { const l = await pT.evaluate(() => document.querySelector('#spy-wave').wave.radio.levels()); return l.kind === 'noise' && l.music === 0 && l.noise > 0.1; }), 'П26: на помехах — только шум');
const sA = await pT.evaluate(() => document.querySelector('#spy-wave').wave.chans.find((c) => c.id === 'aA'));
await pT.evaluate((x) => document.querySelector('#spy-wave').wave.set(x - 1), sA.at);
ok(await waitFor(async () => { const l = await pT.evaluate(() => document.querySelector('#spy-wave').wave.radio.levels()); return l.kind === 'real'; }), 'П26: у сигнала персонажа — его позывные');
await pT.evaluate((x) => document.querySelector('#spy-wave').wave.set(x), sA.at);
ok(await waitFor(async () => !!(await st(pA, 'spy:aA:aT')), 6000) && await waitFor(async () => new RegExp('КАНАЛ: ' + sA.label).test(await pT.locator('#tab-spy').textContent()), 6000), 'поймал волну — прослушка, канал подписан частотой ' + sA.label);
await pT.evaluate(() => document.getElementById('spy-stop').click());   // П27: лента перерисовывается — клик без ожидания «стабильности»

// П39 (К3-б2; Т56-6 б): ВЗЛОМ и ПЕРЕХВАТ — не разделы ИНВ, а кнопки «Программы» в настройках: временная вкладка, уход — пропадает
await closeDlg(pT);
await goTab(pT, 'data');
await enter(pT, '0000');
ok(await waitFor(async () => (await pT.locator('#setwin.on [data-act=hack]').count()) === 1 && (await pT.locator('#setwin.on [data-act=spy]').count()) === 1),
  'П39: в настройках — «Программы»: ПЕРЕХВАТ и ВЗЛОМ');
await pT.locator('#setwin.on [data-act=hack]').click();
ok(await waitFor(async () => (await pT.locator('#tab-hack.on').count()) === 1 && (await pT.locator('#menu button[data-top=hack].on').count()) === 1 && (await pT.locator('#setwin.on').count()) === 0),
  'П39 (Т56-6 б): ВЗЛОМ — временной вкладкой справа, настройки закрыты');
await pT.locator('#menu button[data-top=dok]').click();
const tmp = await pT.evaluate(() => ({ hack: document.querySelectorAll('#menu button[data-top=hack]').length, inv: window.SG.MENU_GROUPS.find((g) => g[0] === 'inv')[2].join(' ') }));
ok(tmp.hack === 0 && !/spy|hack/.test(tmp.inv), 'П39: ушёл с вкладки — она пропала; в ИНВ перехвата и взлома нет: ' + JSON.stringify(tmp));
await pT.screenshot({ path: `${shots}/mech-hack-settings-out.png` });
// П40 (Т59-7 б): пока идёт сеанс, временная вкладка остаётся и на другой вкладке; кончился — пропадает
await pT.evaluate(() => { const P = window.sgPlayer.P; window.__hb = P.hackBusy; P.hackBusy = () => true; P.openProg('hack'); P.setTab('code'); });
ok(await pT.evaluate(() => document.querySelectorAll('#menu button[data-top=hack]').length === 1 && window.sgPlayer.P.tempTab() === 'hack'), 'П40 (Т59-7 б): сеанс идёт — ВЗЛОМ остаётся вкладкой');
await pT.evaluate(() => { window.sgPlayer.P.hackBusy = window.__hb; });
ok(await waitFor(async () => await pT.evaluate(() => document.querySelectorAll('#menu button[data-top=hack]').length === 0 && !window.sgPlayer.P.tempTab()), 4000), 'П40 (Т59-7 б): сеанс кончился — вкладка пропала');


console.log('Временный инструмент, заслонка, журнал (П61, П62; 06, 431, 513, 878, 894, 912)');
for (const p of [pA, pB, pT, pM]) await p.evaluate(() => {
  const g = window.sgPlayer.game();
  g.temp = window.SG.normTemp({ on: true, name: 'ПРОБНИК', ch: 1, who: ['aB', 'aC'], except: { aB: ['aC'] } });
  g.accounts.find((a) => a.id === 'aC').firewall = true;
  Object.assign(window, { SG_FW_MS: 1500 });
});
await pM.evaluate(() => { window.__sl = []; window.sgPlayer.P.on('msg', (o) => { if (o.kind === 'spylog') window.__sl.push([o.from && o.from.acc, o.body.target, o.body.kind, o.body.why, !!o.body.temp].join()); }); });
await closeDlg(pB);
const has = (p) => p.evaluate(() => window.sgPlayer.P.invItems().includes('temp'));
ok(!(await has(pB)), 'не открыт — предмета нет');
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'temp', op: 'open', to: ['aB'] }]));
ok(await waitFor(() => has(pB)) && !(await has(pA)), 'открыт — предмет в ИНВ только у него');
const kinds = await pB.evaluate(() => ['aB', 'aC'].map((a) => [0, 60, 120].map((m) => window.SG.tempKind(window.sgPlayer.game(), a, m + 5)).join()));
ok(kinds[0].split(',').sort().join() === 'av,hack,text' && kinds.every((k, i) => i === 0 || k !== kinds[0]), 'за три часа — все виды, у персонажей — со сдвигом (' + kinds.join(' / ') + ')');
const setMin = (p, m) => p.evaluate((x) => { window.sgPlayer.P.state.chapterAt = window.SGNet.now() - x * 60000; }, m);
await setMin(pB, 65);   // второй час: у aB — речь
await pB.evaluate(() => window.sgPlayer.P.tempOpen());
ok(await waitFor(async () => (await pB.locator('#spy-wave .wv-scale').count()) === 1) && /ТЕКСТ/.test(await pB.locator('.spy-av').textContent()), 'второй час — захват речи');
const tw = await pB.evaluate(() => document.querySelector('#spy-wave').wave.chans.map((c) => c.kind + ':' + (c.id || '')));
ok(!tw.includes('real:aC') && !tw.some((x) => /^trap/.test(x)) && tw.filter((x) => /^(noise|music)/.test(x)).length === 1, 'на шкале — персонажи без исключённых и один ложный канал');
const tm = await pB.evaluate(() => {   // В3 (403): есть записи «для шкалы» — на месте помех звучит одна из них, а не все сверх
  const P = window.sgPlayer.P, w = P.game.wave, was = [w.music, P.mediaUrl], d = document.createElement('div');
  w.music = ['n1.mp3', 'n2.mp3', 'n3.mp3']; P.mediaUrl = (x) => 'data:audio/mpeg;base64,' + x.length; document.body.appendChild(d);
  P.waveTuner(d, { targets: ['aA', 'aC', 'aD'], real: 2, noise: 1, onCatch: () => {} });
  const l = d.wave.chans.map((c) => c.kind).sort().join(); d.remove(); w.music = was[0]; P.mediaUrl = was[1]; return l;
});
ok(tm === 'music,real,real', 'запись «для шкалы» — на месте помех: ' + tm);
await pB.evaluate(() => { const w = document.querySelector('#spy-wave').wave, c = w.chans.find((x) => x.kind === 'real'); c.id = 'aA'; w.set(c.at); });
{
  ok(await waitFor(async () => !!(await st(pA, 'spy:aA:aB')), 8000), 'поймал — сеанс');
  await pB.evaluate(() => document.querySelector('#spy-stop').click());   // сбой у взломщика качает кнопку — Playwright ждал её покоя
  ok(await waitFor(async () => (await pM.evaluate(() => window.__sl.join('|'))).includes('aB,aA,текст')), 'мастеру — строка на сеанс');
}
await setMin(pB, 5);   // первый час: у aB — взлом
ok(await waitFor(async () => (await pB.locator('#tab-hack.on #hk-wave .wv-scale').count()) === 1, 4000), 'час сменился — другая программа');
await pB.evaluate(() => { window.sgPlayer.game().temp.except = {}; });
await pB.evaluate(() => window.sgPlayer.P.setTab('data'));
ok((await pB.evaluate(() => window.sgPlayer.P.modState('hack'))) !== 'on', 'ушёл — программы снова нет');
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'temp', op: 'stop' }]));
await sleep(300);
ok(await has(pB), '«больше не открывать» — открытый остаётся');
await pM.evaluate(() => window.sgPlayer.P.doActions([{ type: 'temp', op: 'open', to: ['aC'] }]));
await sleep(300);
ok(await pM.evaluate(() => { const s = window.SGNet.state; return s['temp:aC'].at >= s['temp:stop'].at; }), 'новым — уже нет');
await closeDlg(pT);
await pT.evaluate(() => { const P = window.sgPlayer.P; P.mine().hackCool = 0; P.setTab('data'); P.setTab('hack'); });
await waitFor(async () => (await pT.locator('#hk-wave .wv-scale').count()) === 1, 9000);
const fw = await pT.evaluate(() => { const w = document.querySelector('#hk-wave').wave, c = w.chans.find((x) => x.kind === 'real'); c.id = 'aC'; w.set(c.at); return !!c; });
ok(fw && await waitFor(async () => (await pT.locator('#fwlay').count()) === 1, 8000) && !(await st(pT, 'hack:aC:aT')), 'заслонка: снимок и «синхронизация», у цели сеанса нет');
ok(await waitFor(async () => /СОЕДИНЕНИЕ ПОТЕРЯНО/.test(await pT.locator('#tab-hack').textContent()), 4000), 'потом — обрыв');
await pT.evaluate(() => { const g = window.sgPlayer.game(); g.accounts.find((a) => a.id === 'aB').spyDeny = ['aT']; window.sgPlayer.P.setTab('data'); window.sgPlayer.P.setTab('hack'); });
await waitFor(async () => (await pT.locator('#hk-wave .wv-scale').count()) === 1);
await pT.evaluate(() => { const w = document.querySelector('#hk-wave').wave, c = w.chans.find((x) => x.kind === 'real'); c.id = 'aB'; w.set(c.at); });
ok(await waitFor(async () => /ДОСТУП ЗАПРЕЩЁН/.test(await pT.locator('#tab-hack').textContent()), 8000) && !(await st(pT, 'hack:aB:aT')), 'закрытая пара — «доступ запрещён»');

await M.finish('взлом');
