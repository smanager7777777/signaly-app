// СИГНАЛЫ — ЦУ-1: программа «СИГНАЛЫ Пульт» целиком (Electron): окно открывается, пакет — файлом, вход мастерским кодом, центр
// находится сам (desk/finder.js, настоящий центр), восемь карточек; камеры и микрофона странице не дают; закрыли и открыли —
// пакет помнит, код спрашивает, связь возвращается. ЦУ-3: копия состояния игры и журнал — файлами в папке программы, чужое имя файла не принимается.
// node tests/desk-app.mjs [путь к программе .exe]    — без пути: desk/ через его Electron (npm ci в desk/; на Linux — под xvfb-run)
// В сборке GitHub — на Windows: распакованная программа и установленная установщиком.
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { _electron } = require('playwright');
const JSZip = require('jszip');
const exe = process.argv[2], PORT = 18871, tmp = join(tmpdir(), 'sg-desk-app');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const waitFor = async (fn, ms = 25000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn().catch(() => false)) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
buildJava();
const center = await startCenter(PORT, join(tmp, 'center.json'));
// свой маленький пакет, а не net-pack: тому нужен ffmpeg, на Windows его нет
const g = { format: 1, title: 'ПРОБА ПУЛЬТА', version: 1, masterCode: '98765432', chapters: [{ id: 'c1', name: 'Глава 1' }], blocks: [],
  accounts: ['Инженер', 'Медик', 'Пилот', 'Связист', 'Штурман', 'Механик', 'Биолог', 'Психолог'].map((name, i) => ({ id: 'a' + i, name, num: String(i + 1), login: '1000' + i, modules: ['chat'] })) };
const zip = new JSZip();
zip.file('game.json', JSON.stringify(g));
const pack = await zip.generateAsync({ type: 'nodebuffer' });
const errors = [];
async function open() {
  const app = await _electron.launch(Object.assign({ env: Object.assign({}, process.env, { SG_CENTER_PORT: String(PORT), SG_USER_DATA: join(tmp, 'data'), SG_FILES: join(tmp, 'files') }), timeout: 60000 },
    exe ? { executablePath: exe, args: [] } : { executablePath: require(join(root, 'desk/node_modules/electron')), args: [join(root, 'desk'), '--no-sandbox'] }));
  const p = await app.firstWindow();
  p.on('pageerror', (e) => errors.push(e.message));
  return { app, p };
}
let { app, p } = await open();
ok(await waitFor(() => p.locator('#scr-boot.on').isVisible()), 'программа открылась — просит пакет');
ok(await p.evaluate(() => typeof window.sgDesk.find === 'function' && typeof window.require === 'undefined' && !!window.sgDesk.version), 'странице — только поиск центра, версия и файлы игры');
await p.setInputFiles('#file', { name: 't.sgpack', mimeType: 'application/zip', buffer: pack });
await p.locator('#dk-login').waitFor();
await p.fill('#dk-code', g.masterCode); await p.click('#dk-in');
ok(await waitFor(() => p.evaluate(() => window.SGNet.up)), 'центр найден сам, связь есть: ' + await p.evaluate(() => window.SGNet.url));
ok(await p.locator('.ovc').count() === 8, 'восемь карточек');
ok(await p.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => false, () => true)), 'микрофон странице не даётся');
// ЦУ-2: экраны телефонов — открыты, окно свернули — не просит, развернули — снова (под Xvfb оконного диспетчера нет — событием)
await p.locator('#dk-mode button', { hasText: 'Экраны' }).click();
const looks = () => p.evaluate(() => window.sgPlayer.P.scrWatch().on);
ok(await p.locator('#dk-scr .sw').count() === 8 && await looks(), 'экраны телефонов: восемь окон, программа смотрит');
const winDo = (m) => app.evaluate(({ BrowserWindow }, x) => { const w = BrowserWindow.getAllWindows()[0]; if (process.platform === 'win32') w[x](); else w.emit(x); }, m);
await winDo('minimize'); ok(await waitFor(async () => !(await looks())), 'окно свернули — экраны не просит');
await winDo('restore'); ok(await waitFor(looks), 'развернули — снова смотрит');
await p.locator('#dk-mode button', { hasText: 'Обзор' }).click();
// ЦУ-3: файлы игры
const cop = join(tmp, 'files', 'Копии'); mkdirSync(cop, { recursive: true }); for (let i = 100; i < 170; i++) writeFileSync(join(cop, `signaly-kopiya-20260101-0${i}.json`), '{}'); writeFileSync(join(cop, 'чужой.json'), '{}');
await p.evaluate(() => window.SGNet.set('chapter', { n: 1, at: window.SGNet.now(), force: true }));
await waitFor(() => p.evaluate(() => !!window.SGNet.state.chapter));
await p.evaluate(() => window.sgPlayer.P.copyNow());
const kept = readdirSync(cop).filter((f) => /^signaly-kopiya-/.test(f)).sort(), lastCopy = kept[kept.length - 1];
ok(/-g1\.json$/.test(lastCopy) && JSON.parse(readFileSync(join(cop, lastCopy), 'utf8')).state.chapter.n === 1, 'копия игры — файлом: ' + lastCopy);
ok(kept.length === 60 && existsSync(join(cop, 'чужой.json')), 'хранятся последние 60 копий, чужие файлы не трогает');
await p.evaluate(() => { window.SG_JR_MS = 300; window.sgPlayer.P.logSave({ done() {}, stamp: () => 'проба'.replace(/./g, '1'), save: (n, t) => window.sgDesk.save(n, t, '') }); });
ok(await waitFor(async () => existsSync(join(tmp, 'files', 'signaly-zhurnal-11111.txt')) && existsSync(join(tmp, 'files', 'signaly-zhurnal-11111.json'))), 'журнал игры — двумя файлами');
ok(await p.evaluate(() => Promise.all(['../x.json', 'C:\\x.json', 'a.exe', '.json'].map((n) => window.sgDesk.save(n, 'x', '').then(() => false, () => true))).then((l) => l.every(Boolean))) && !existsSync(join(tmp, 'x.json')), 'имя с путём или другим расширением — отказ');
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
await app.close();
({ app, p } = await open());
ok(await waitFor(() => p.locator('#dk-login').isVisible()), 'открыли снова — пакет помнит, спрашивает код');
await p.fill('#dk-code', g.masterCode); await p.click('#dk-in');
ok(await waitFor(() => p.evaluate(() => window.SGNet.up)), 'связь вернулась');
ok(!errors.length, 'ошибок на странице нет' + (errors.length ? ': ' + errors[0] : ''));
await app.close();
center.kill();
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
