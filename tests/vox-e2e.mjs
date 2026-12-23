// СИГНАЛЫ — П49: «Новые голоса» (свои голосовые команды со звуком) — настоящий центр (Java) + пульт мастера и «телефоны» в Chromium.
// Проверяет: пульт «ГОЛОСА» → «НОВЫЕ ГОЛОСА» → «+ Добавить команду» (аудиофайл, фраза активации и отмены; проверка фраз);
// команда и звук уходят на все телефоны (vox у центра, звук — частями), позже подключившийся получает их, телефон без звука
// просит у мастера и получает на свой адрес; услышал фразу — звук и сбой с обеими фразами; фраза отмены —
// стоп; звук кончился — сбой снят; без функции «Голос» слушает только «Новые голоса» (фразы кодов — нет); «Стоп на всех»;
// «Удалить команду» — пропадает у всех. Распознавания в браузере нет — фраза подаётся P.voiceHeard (как проба голоса).
// П53 (06, 948): звук — частями живым потоком (в файл центра не попадает), полоса на пульте, сумма, недостающие части — ещё раз;
// «один раз» при фразе отмены, фразы скрыты; предел 20 МБ.
// П51: фразы отмены нет — сбой снимается сам после одного воспроизведения (и когда звука на телефоне нет).
// node tests/vox-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-vox';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// звук: 2 с тона, WAV 8 кГц (нейтральный)
function wav(sec) {
  const n = 8000 * sec, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(6000 * Math.sin(i / 6)), 44 + i * 2);
  return b;
}
const SND = tmp + '/tone.wav';
writeFileSync(SND, wav(2));
const BIG = tmp + '/big.wav', HUGE = tmp + '/huge.wav';
writeFileSync(BIG, wav(200));   // ~3 МБ — 25 частей
writeFileSync(HUGE, Buffer.alloc(21 * 1024 * 1024));

const pack = await makePack(JSON.parse(JSON.stringify(g)));
buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18831;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8781', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];   // «SG-TEST» — нарочно потерянные части
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { if (!/SG-TEST/.test(e.message)) errors.push(name + ': ' + e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate|SG-TEST/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8781/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const waitFor = async (fn, ms = 6000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); }); await sleep(120); } };
const cst = (p, k) => p.evaluate((x) => window.sgPlayer.net.state[x], k);
const stat = (p) => p.evaluate(() => window.sgPlayer.P.voxStat());
const heard = (p, t) => p.evaluate((x) => !!window.sgPlayer.P.voiceHeard(x, false), t);
const lay = (p) => p.evaluate(() => { const l = document.getElementById('vox-lay'); return l && l.classList.contains('on') ? l.textContent : ''; });

console.log('«Новые голоса» (П49: свои голосовые команды со звуком на всех телефонах)');
const pM = await phone('M'), pB = await phone('B'), pD = await phone('D');
await enter(pM, NET); await closeDlg(pM);
await enter(pM, '98765432');
await pM.locator('#dlg .btn', { hasText: 'Пульт мастера' }).click();
await pM.locator('#console.on').waitFor();
await pM.locator('label', { hasText: 'Этот телефон — мастерский' }).locator('input').check();
for (const [p, login] of [[pB, '222222'], [pD, '444444']]) {
  await enter(p, NET); await closeDlg(p);
  await enter(p, login);
  await p.locator('#scr-main.on').waitFor();
}
await pM.locator('#console-tabs button', { hasText: 'ГОЛОСА' }).click();
const vcard = pM.locator('.ccard', { hasText: 'НОВЫЕ ГОЛОСА' });
ok(await waitFor(async () => (await vcard.count()) === 1 && /Команд пока нет/.test(await vcard.textContent())), 'пульт: карточка «НОВЫЕ ГОЛОСА», команд нет');

// 1. добавить: проверка фраз, затем как надо
await vcard.locator('button', { hasText: '+ Добавить команду' }).click();
await pM.locator('#dlg.on .vox-form').waitFor();
await pM.locator('#dlg.on input.vox-on').fill('включи сирену');
await pM.locator('#dlg.on input.vox-off').fill('включи сирену');
await pM.locator('#dlg.on .btn', { hasText: 'СОХРАНИТЬ' }).click();
ok(await waitFor(async () => /отличаться/.test(await pM.locator('#dlg.on .vox-fname').textContent())), 'одинаковые фразы активации и отмены — не сохраняется');
await pM.locator('#dlg.on input.vox-off').fill('выключи сирену');
await pM.locator('#dlg.on .btn', { hasText: 'СОХРАНИТЬ' }).click();
ok(await waitFor(async () => /аудиофайл/.test(await pM.locator('#dlg.on .vox-fname').textContent())), 'без аудиофайла — не сохраняется');
await pM.locator('#dlg.on input.vox-name').fill('сирена');
ok(await pM.locator('#dlg.on input.vox-loop').isChecked() && await pM.locator('#dlg.on input.vox-show').isChecked(), 'П53: по умолчанию — по кругу (есть фраза отмены), фразы видны');
await pM.locator('#dlg.on input.vox-file').setInputFiles(HUGE);
await pM.locator('#dlg.on .btn', { hasText: 'СОХРАНИТЬ' }).click();
ok(await waitFor(async () => /20 МБ/.test(await pM.locator('#dlg.on .vox-fname').textContent())), 'П53: больше 20 МБ — не сохраняется');
await pM.locator('#dlg.on input.vox-file').setInputFiles(SND);
await pM.screenshot({ path: `${shots}/vox-1-form.png` });
await pM.locator('#dlg.on .btn', { hasText: 'СОХРАНИТЬ' }).click();
ok(await waitFor(async () => { const v = await cst(pM, 'vox'); return Array.isArray(v) && v.length === 1 && v[0].on === 'включи сирену' && v[0].off === 'выключи сирену' && v[0].size > 1000; }),
  'центр: команда в общем состоянии (vox) — фразы и размер звука');
const cmd = (await cst(pM, 'vox'))[0];
ok(await waitFor(async () => /сирена/.test(await vcard.textContent()) && /КБ/.test(await vcard.textContent())), 'пульт: команда в списке (название, фразы, размер)');
await pM.screenshot({ path: `${shots}/vox-2-console.png` });

// 2. звук дошёл до телефонов в сети
ok(await waitFor(async () => (await pB.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === cmd.v && (await pD.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === cmd.v),
  'B и D: звук команды получен (частями)');

// 3. фраза активации — звук и сбой с обеими фразами; отмена — стоп
ok(await heard(pB, 'включи сирену'), 'B: фраза активации распознана');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pB)) && /включи сирену/.test(await lay(pB)) && /выключи сирену/.test(await lay(pB))), 'B: сбой на весь экран — обе фразы');
ok(await waitFor(async () => (await stat(pB)).playing), 'B: звук играет');
await pB.screenshot({ path: `${shots}/vox-3-glitch.png` });
ok((await lay(pD)) === '', 'D (не слышал) — без сбоя: срабатывает у того, кто услышал');
await heard(pB, 'выключи сирену');
ok(await waitFor(async () => (await lay(pB)) === '' && !(await stat(pB)).playing && !(await stat(pB)).on), 'B: фраза отмены — звук и сбой остановлены');

// 4. без функции «Голос» (D) — «Новые голоса» слышны, фразы кодов — нет
ok(await pD.evaluate(() => !window.sgPlayer.P.voiceHeard('слава лидеру', false)), 'D без «Голоса»: фраза кода не срабатывает');
ok(await heard(pD, 'включи сирену') && await waitFor(async () => /СБОЙ/.test(await lay(pD))), 'D без «Голоса»: «Новые голоса» срабатывают');
// 5. пульт «Стоп на всех»
await vcard.locator('button', { hasText: 'Стоп на всех' }).click();
ok(await waitFor(async () => (await lay(pD)) === ''), 'пульт «Стоп на всех» — у D остановлено');
// 6. П52 (Т84-24 б): есть фраза отмены — звук (2 с) идёт по кругу, пока её не скажут; прервали — включается снова
await heard(pB, 'включи сирену');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pB)) && (await stat(pB)).playing), 'B: снова сбой');
await sleep(5000);
ok(/СБОЙ/.test(await lay(pB)) && (await stat(pB)).playing, 'П52: прошло больше двух длин звука — играет по кругу, сбой держится');
await pB.evaluate(() => window.sgPlayer.P.audioSolo(null));
ok(await waitFor(async () => !(await stat(pB)).playing, 1400), 'П52: звук прервали');
ok(await waitFor(async () => (await stat(pB)).playing, 5000), 'П52: прерванный звук включился снова');
await heard(pB, 'выключи сирену');
ok(await waitFor(async () => (await lay(pB)) === '' && !(await stat(pB)).playing), 'П52: фраза отмены — снято');

// 7. позже подключившийся телефон — команда и звук приходят
const pE = await phone('E');
await enter(pE, NET); await closeDlg(pE);
await enter(pE, '666666');
await pE.locator('#scr-main.on').waitFor();
ok(await waitFor(async () => (await pE.evaluate(() => window.sgPlayer.P.voxList().length)) === 1 && (await pE.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === cmd.v, 8000),
  'E (подключился позже): команда и звук получены');
// 8. звука нет — телефон просит у мастера (voxneed) и получает на свой адрес
await pD.evaluate((id) => window.sgPlayer.P.voxDrop(id), cmd.id);
ok((await pD.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === 0, 'D: звук убран (проверка)');
await pD.evaluate(() => window.sgPlayer.P.voxResync());
ok(await waitFor(async () => (await pD.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === cmd.v, 8000), 'D: попросил звук у мастера — получен снова');

// П50 (Т82-7): играет только у первого услышавшего; отмена, услышанная другим, снимает у всех; Т82-13 а — «звук у N из M»
await heard(pB, 'включи сирену');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pB)) && (await cst(pD, 'voxplay:' + cmd.id) || {}).on === true), 'П50: B услышал — замок у центра (voxplay)');
await heard(pD, 'включи сирену');
await sleep(300);
ok((await lay(pD)) === '' && /СБОЙ/.test(await lay(pB)), 'П50: D услышал ту же фразу, пока у B сбой, — у D не включилось');
await heard(pD, 'выключи сирену');
ok(await waitFor(async () => (await lay(pB)) === '' && (await cst(pB, 'voxplay:' + cmd.id) || {}).on === false), 'П50: D услышал отмену — у B снято, замок снят');
await heard(pD, 'включи сирену');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pD))), 'П50: замок снят — теперь включается у D');
await heard(pD, 'выключи сирену');
ok(await waitFor(async () => (await lay(pD)) === ''), 'П50: D — отмена');
await pM.locator('#console-tabs button', { hasText: 'ГОЛОСА' }).click();
ok(await waitFor(async () => /звук у 3 из 3 телефонов/.test(await pM.locator('.vox-row').textContent())), 'П50: пульт — «звук у 3 из 3 телефонов»');

// 8а. П51: фразы отмены нет — сбой сам после одного воспроизведения; звука нет — тоже не висит
await pM.evaluate((c) => window.sgPlayer.net.set('vox', [Object.assign({}, c, { off: '' })]), cmd);
ok(await waitFor(async () => (await pB.evaluate(() => (window.sgPlayer.P.voxList()[0] || {}).off)) === ''), 'П51: команда без фразы отмены');
await heard(pB, 'включи сирену');
ok(await waitFor(async () => /СБОЙ.*Прекратится само/s.test(await lay(pB))), 'П51: B — сбой, «Прекратится само»');
ok(await waitFor(async () => (await lay(pB)) === '' && (await cst(pB, 'voxplay:' + cmd.id) || {}).on === false, 8000), 'П51: звук сыграл один раз — сбой снят, замок снят');
await pD.evaluate((id) => window.sgPlayer.P.voxDrop(id), cmd.id);
await heard(pD, 'включи сирену');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pD))), 'П51: D — сбой без звука');
ok(await waitFor(async () => (await lay(pD)) === '', 8000), 'П51: D — звука нет, сбой всё равно снят сам');

// 8б. П53 (06, 948): один раз, даже если есть фраза отмены; фразы скрыты; большой звук — частями
await waitFor(async () => (await pD.evaluate((id) => window.sgPlayer.P.voxHave(id), cmd.id)) === cmd.v, 12000);
await pM.evaluate((c) => window.sgPlayer.net.set('vox', [Object.assign({}, c, { loop: false, show: false })]), cmd);
ok(await waitFor(async () => (await pB.evaluate(() => (window.sgPlayer.P.voxList()[0] || {}).loop)) === false), 'П53: команда «один раз», фразы скрыты');
await heard(pB, 'включи сирену');
ok(await waitFor(async () => /СБОЙ/.test(await lay(pB))) && !(await pB.locator('#vox-lay .vox-on').isVisible()) && !(await pB.locator('#vox-lay .vox-off').isVisible()), 'П53: B — сбой без фраз на экране');
ok(await waitFor(async () => (await lay(pB)) === '', 8000), 'П53: фраза отмены есть, но звук сыграл один раз — снято само');
// у D «теряется» каждая третья часть (первый раз) — попросит недостающие; полоса на пульте
await pD.evaluate(() => { const a0 = window.atob; let n = 0; window.__lost = 0; window.atob = function (s) { if (s.length > 100000 && ++n % 3 === 0 && window.__lost < 5) { window.__lost++; throw new Error('SG-TEST потеряна часть'); } return a0(s); }; });
await vcard.locator('.vox-row').click();
await pM.locator('#dlg.on input.vox-file').setInputFiles(BIG);
await pM.evaluate(() => { window.__bar = 0; window.__barT = setInterval(() => { const b = document.querySelector('.vox-row .vox-bar'); if (b && !b.hidden && parseInt(b.firstChild.style.width, 10) > 0) window.__bar++; }, 20); });
await pM.locator('#dlg.on .btn', { hasText: 'СОХРАНИТЬ' }).click();
ok(await waitFor(async () => { const v = (await cst(pM, 'vox') || [])[0]; return v && v.v !== cmd.v && v.size > 3000000 && v.sum > 0; }), 'П53: новый звук ~3 МБ — в списке, с суммой');
const big = (await cst(pM, 'vox'))[0];
for (const [p, n] of [[pB, 'B'], [pE, 'E'], [pD, 'D (терял части)']])
  ok(await waitFor(async () => (await p.evaluate((id) => window.sgPlayer.P.voxHave(id), big.id)) === big.v, 40000), 'П53: ' + n + ' — звук собран');
ok((await pD.evaluate(() => window.__lost)) === 5, 'П53: у D части правда терялись');
ok((await pM.evaluate(() => { clearInterval(window.__barT); return window.__bar; })) > 0, 'П53: пульт — полоса рассылки шла');
ok(await waitFor(async () => /звук у 3 из 3 телефонов/.test(await pM.locator('.vox-row').textContent()) && !(await pM.locator('.vox-row .vox-bar').isVisible())), 'П53: пульт сам обновил «звук у 3 из 3», полосы нет');
ok(await pD.evaluate((id) => new Promise((ok) => { const r = indexedDB.open('sg-vox'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('a:' + id); q.onsuccess = () => ok(q.result.blob.size); }; }), big.id) === big.size, 'П53: размер у D — как у файла');
await sleep(2500);
ok(statSync(centerFile).size < 400000, 'П53: в файл центра звук не попал: ' + Math.round(statSync(centerFile).size / 1024) + ' КБ');

// 9. удалить команду — пропадает у всех
await vcard.locator('.vox-row').click();
await pM.locator('#dlg.on .btn', { hasText: 'УДАЛИТЬ КОМАНДУ' }).click();
ok(await waitFor(async () => /УДАЛИТЬ КОМАНДУ\?/.test(await pM.locator('#dlg.on #dlg-title').textContent().catch(() => ''))), 'окно «Удалить команду?»');
await pM.locator('#dlg.on .btn', { hasText: 'Удалить' }).click();
ok(await waitFor(async () => { const v = await cst(pM, 'vox'); return Array.isArray(v) && v.length === 0; }), 'центр: команда удалена');
ok(await waitFor(async () => (await pB.evaluate(() => window.sgPlayer.P.voxList().length + window.sgPlayer.P.voxPhrases().length)) === 0 &&
  (await pE.evaluate(() => window.sgPlayer.P.voxList().length)) === 0), 'B и E: команды нет, фраз нет');
ok(!(await heard(pB, 'включи сирену')), 'B: фраза больше не срабатывает');

ok(errors.length === 0, 'без ошибок страниц' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
web.kill();
center.kill();
console.log(`\nИТОГ: ${passed} прошло, ${failed} упало`);
process.exit(failed ? 1 : 0);
