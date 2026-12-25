// СИГНАЛЫ — сквозная проверка: редактор → пакет → приложение игрока (Chromium, Playwright).
// node tests/e2e.mjs <playwright> <папка для снимков>
// Нужны: dist/ (npm run build), ffmpeg, python3.
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
// П37 (К3): нижнее меню — 5 вкладок, прежние вкладки — разделы: перейти = вкладка меню, потом раздел (если полоса разделов видна);
// «раздел доступен» — кнопка раздела без hidden (видна она только на своей вкладке)
const goTab = async (p, t) => {
  // П39 (Т56-6 б): ПЕРЕХВАТ и ВЗЛОМ — кнопкой из настроек, временной вкладкой (P.openProg — то же, что кнопка)
  if (await p.evaluate((t) => (window.SG.MENU_PROGS || []).includes(t), t)) { await p.evaluate((t) => window.sgPlayer.P.openProg(t), t); return; }
  const g = await p.evaluate((t) => (window.sgPlayer.P.groupOf || window.SG.menuGroupOf)(t), t);
  await p.locator('#menu button[data-top=' + g + ']').click();
  const b = p.locator('#tab-menu.on .sec[data-sec=' + t + ']');   // П39: у вкладки с несколькими разделами — экран-меню
  if (await b.count()) await b.click();
};
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return !!(await fn()); };
const hasTab = (p, t) => p.evaluate((t) => { const b = document.querySelector('#tabs button[data-tab=' + t + ']'); return !!b && !b.hidden; }, t);

const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-e2e';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });

let passed = 0, failed = 0;
function ok(cond, what) {
  if (cond) { passed++; console.log('  ✓', what); }
  else { failed++; console.log('  ✗', what); }
}

// медиа и видео камеры
execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
im=Image.new('RGB',(320,200),'#102010');d=ImageDraw.Draw(im);d.rectangle([20,20,300,180],outline='#33ff66',width=4);d.text((40,90),'TEST',fill='#33ff66');im.save('${tmp}/plan.png')`]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-b:a', '64k', `${tmp}/signal.mp3`]);

const errors = [];
function watch(page, name) {
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ' console: ' + m.text()); });
}

const edBrowser = await chromium.launch();

/* ================= РЕДАКТОР ================= */
console.log('Редактор');
const ectx = await edBrowser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } });
const ed = await ectx.newPage();
watch(ed, 'editor');
// окно «Сохранить как» подменяется: файл забирается из страницы
await ed.addInitScript(() => {
  window.showSaveFilePicker = async (o) => ({ createWritable: async () => ({
    write: async (blob) => { window.__saved = { name: o.suggestedName, data: new Uint8Array(await blob.arrayBuffer()) }; },
    close: async () => {} }) });
});
await ed.goto('file://' + resolve(root, 'dist/editor.html'));
await ed.waitForSelector('#nav button');

const nav = (name) => ed.locator('#nav button', { hasText: new RegExp('^' + name) }).click();
const field = (label) => ed.locator('.f', { has: ed.locator(`label:text-is("${label}")`) }).locator('input, textarea, select').first();

// Общее
await field('Мастерский код').fill('9999');
await ed.locator('.doc-secs label', { hasText: 'Как на терминале' }).locator('input').uncheck();   // П70: здесь — прежние папки ДОК; разделы — story-e2e
await field('Название (видно на экране входа)').fill('ТЕСТ');

// Аккаунты через интерфейс
await nav('Аккаунты');
for (const [name, prof, login] of [['Инженер Тест', 'Инженер', '111111'], ['Медик Тест', 'Медик', '222222']]) {
  await ed.locator('.list .tools button', { hasText: '+ Добавить' }).click();
  await field('Имя (в шапке приложения)').fill(name);
  await field('Профессия').fill(prof);
  await field('Код входа').fill(login);
  if (prof === 'Инженер') await field('Номер на терминале').fill('2');
}
// Сверка-1: бейдж нового персонажа не совпадает с занятым кодом (id подбирается заново)
{
  const bd = await ed.evaluate(() => {
    const S = window.SG, g = window.sgEditor.project().game, b0 = S.badgeOf, n0 = g.accounts.length; let n = 0;
    S.badgeOf = (id) => (n++ === 0 ? b0(g.accounts[0].id) : b0(id));   // первый подбор «совпал»
    [...document.querySelectorAll('.list .tools button')].find((x) => /\+ Добавить/.test(x.textContent)).click();
    S.badgeOf = b0;
    const a = g.accounts[g.accounts.length - 1], all = g.accounts.map((x) => S.badgeOf(x.id));
    g.accounts.pop(); window.sgEditor.render();
    return { n, one: g.accounts.length === n0, ok: new Set(all).size === all.length && !!a };
  });
  ok(bd.n >= 2 && bd.one && bd.ok, 'бейдж нового персонажа совпал с занятым — подобран другой: ' + JSON.stringify(bd));
}
ok(await ed.evaluate(() => window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').num) === '2', 'номер сотрудника на терминале записан (П9)');
await ed.locator('.list .row', { hasText: 'Инженер Тест' }).click();
await ed.locator('button', { hasText: '+ Текст' }).click();
await ed.locator('.item-ed textarea').fill('**Допуск:** техотсеки\nПроцедуры: 101, 102');
ok(await ed.locator('.list .row').count() === 2, 'два аккаунта в списке');
ok(await ed.locator('.card', { hasText: 'Функции приложения' }).locator('label', { hasText: 'Приём сигналов' }).count() === 0, 'функции «Приём сигналов» в редакторе нет (П-45)');
await ed.locator('.card', { hasText: 'Функции приложения' }).locator('label', { hasText: 'Анонимная отправка' }).locator('input').check();
await ed.locator('.card', { hasText: 'Функции приложения' }).locator('label', { hasText: 'Отложенная отправка' }).locator('input').check();
ok(await ed.evaluate(() => window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').modules.join()) === 'chat,notes,voice,anon,delay' && await ed.evaluate(() => window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').voiceMode) === 'always', 'инженеру включены связь, заметки, голос «всегда в фоне» (П26), анонимная и отложенная отправка');

// цвет интерфейса персонажа (П-50, П-52): в главе 1 по умолчанию розовый, выбирает сам; «Смена цвета» в любое время
const colCard = ed.locator('.card', { has: ed.locator('h3', { hasText: /^Цвет интерфейса$/ }) });
await colCard.locator('tr', { hasText: '1. Глава 1' }).locator('select').first().selectOption({ label: 'Розовый' });
await colCard.locator('tr', { hasText: '1. Глава 1' }).locator('.c-choose input').check();
await colCard.locator('tr', { hasText: '1. Глава 1' }).locator('.c-any input').check();
ok(await ed.evaluate(() => JSON.stringify(window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').colors)) === '{"1":{"def":"pink","choose":true,"any":true}}', 'цвет инженера в главе 1: розовый, выбирает сам, меняет в любое время');
await ed.screenshot({ path: `${shots}/editor-colors-account.png` });
// П17 (Т8-5 А): скрытая программа у персонажа
await ed.locator('.card', { hasText: 'Функции приложения' }).locator('tr', { hasText: 'Заметки' }).locator('label.secret input').check();
ok(await ed.evaluate(() => window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').secret.join()) === 'notes', 'функция «Заметки» — скрытая программа (П17)');
await ed.locator('.card', { hasText: 'Функции приложения' }).locator('tr', { hasText: 'Заметки' }).locator('label.secret input').uncheck();
// П17: заметка с начала игры у персонажа
await ed.locator('.notes-card button', { hasText: '+ Заметка' }).click();
await ed.locator('.notes-card textarea').fill('ПАМЯТКА\nпроверить шлюз');
ok(await ed.evaluate(() => JSON.stringify(window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест').notes.map((n) => n.text))) === '["ПАМЯТКА\\nпроверить шлюз"]', 'заметка с начала игры записана у персонажа (П17)');
await nav('Общее');
ok(await ed.locator('.card', { hasText: 'Цвета интерфейса (палитра)' }).locator('input[type=color]').count() === 9, 'палитра: 9 цветов по умолчанию');
ok(await field('Клавиатура у игроков').inputValue() === 'own', 'по умолчанию — своя клавиатура');
await ed.screenshot({ path: `${shots}/editor-general-colors.png` });
await nav('Главы и стили');
await ed.locator('.card', { hasText: 'Цвета персонажей в этой главе' }).locator('label', { hasText: 'Белый' }).locator('input').check();
await ed.locator('.card', { hasText: 'Цвета персонажей в этой главе' }).locator('label', { hasText: 'Белый' }).locator('input').uncheck();
ok(await ed.evaluate(() => window.sgEditor.project().game.chapters[0].colors.length) === 0, 'разрешённые цвета главы: отметка и снятие');

// Блоки через интерфейс: открытый блок с картинкой
await nav('Блоки данных');
await ed.locator('.list .tools button', { hasText: '+ Добавить' }).click();
await field('Название').fill('План отсека');
await field('Папка').fill('Схемы/Палуба А');
await ed.locator('label', { hasText: 'Открыт сразу (без кода)' }).locator('input').check();
// П17 (Т8-5 А): галочка «скрытый» у блока (и снять)
await ed.locator('label', { hasText: 'Скрытый: открывается только кодом' }).locator('input').check();
ok(await ed.evaluate(() => window.sgEditor.project().game.blocks.find((b) => b.title === 'План отсека').hidden) === true, 'блок: галочка «скрытый» (П17)');
await ed.locator('label', { hasText: 'Скрытый: открывается только кодом' }).locator('input').uncheck();
await ed.locator('.item-ed .ih button', { hasText: 'Удалить' }).click();
await ed.locator('button', { hasText: '+ Картинка' }).click();
let fc = ed.waitForEvent('filechooser');
await ed.locator('button', { hasText: 'Загрузить новый…' }).click();
await (await fc).setFiles(`${tmp}/plan.png`);
ok(await ed.locator('.item-ed img').count() === 1, 'картинка загружена и видна в блоке');

// закрытый блок со звуком + код из кнопки блока
await ed.locator('.list .tools button', { hasText: '+ Добавить' }).click();
await field('Название').fill('Журнал планшета');
await field('Папка').fill('');
await ed.locator('.f', { hasText: 'Кому виден' }).locator('label', { hasText: 'Инженер Тест' }).locator('input').check();
await ed.locator('.item-ed textarea').fill('# Запись 1\nСистема **повреждена**.');
await ed.locator('button', { hasText: '+ Звук (mp3)' }).click();
fc = ed.waitForEvent('filechooser');
await ed.locator('button', { hasText: 'Загрузить новый…' }).click();
await (await fc).setFiles(`${tmp}/signal.mp3`);
await field('Название записи (видно игроку)').fill('Голосовая запись');
await ed.locator('button', { hasText: '+ Новый код для этого блока' }).click();
ok(await ed.locator('h1', { hasText: 'Коды' }).count() === 1, 'кнопка «новый код для блока» ведёт в коды');
await field('Код (цифры или буквы)').fill('4242');
await field('Заметка для мастера').fill('разбитый планшет');
await ed.locator('.card', { hasText: 'Кому открывается' }).getByRole('checkbox', { name: 'Инженер Тест — Инженер' }).check();
await field('Ответ (текст в окне после ввода)').fill('Планшет включился.');

// остальное — программно (блок для остальных, глава 2, код главы 2)
await ed.evaluate(() => {
  const P = window.sgEditor.project();
  const g = P.game;
  const damaged = { id: 'b_dmg', title: 'Повреждённое устройство', section: 'Находки', who: [], chapter: 1, start: false, items: [{ type: 'text', text: 'Экран треснут.' }] };
  const late = { id: 'b_late', title: 'Данные второй главы', section: 'Схемы', who: [], chapter: 2, start: true, items: [{ type: 'text', text: 'Новые данные.' }] };
  g.blocks.push(damaged, late);
  const code = g.codes.find((c) => c.code === '4242');
  code.denied = 'Нужен инженер.';
  code.deniedOpens.push('b_dmg');
  g.chapters.push({ id: 'c2', name: 'Глава 2', code: '55555', message: 'Сигнал усилился.', theme: Object.assign({}, g.chapters[0].theme, { text: '#ffb000', dim: '#8a6000', accent: '#ffe0a0' }) });
  g.codes.push({ id: 'k_late', code: '7777', note: 'код второй главы', who: [], opens: ['b_dmg'], answer: '', denied: '', deniedOpens: [], chapter: 2 });
  window.sgEditor.render();
});

// папки: дерево и переименование
await nav('Блоки данных');
await ed.locator('.card h3', { hasText: 'Папки' }).click();
ok(await ed.locator('.frow').count() === 3, 'дерево папок: Схемы, Палуба А, Находки (' + await ed.locator('.frow').count() + ')');
ok(await ed.locator('.frow', { hasText: 'Палуба А' }).evaluate((e) => e.style.paddingLeft) === '22px', 'вложенная папка с отступом');
ed.once('dialog', (d) => d.accept('Отсек 1'));
await ed.locator('.frow', { hasText: 'Палуба А' }).locator('button', { hasText: 'Переименовать' }).click();
ok(await ed.evaluate(() => window.sgEditor.project().game.blocks.find((b) => b.title === 'План отсека').section) === 'Схемы/Отсек 1', 'папка переименована в блоках');
await ed.locator('.frow', { hasText: 'Находки' }).locator('button', { hasText: '↑' }).click();
ok((await ed.locator('.frow .fn').first().textContent()).includes('Находки'), 'папка «Находки» поднята выше «Схемы»');
await ed.screenshot({ path: `${shots}/editor-folders.png` });

// таблица кодов
await nav('Таблица кодов');
ok(await ed.locator('table.codes tbody tr').count() === 9, 'таблица кодов: все 9 кодов в одном окне (с кодом настроек и бейджами — П49)');
const keyOf = (code) => ed.evaluate((c) => 'k' + window.sgEditor.project().game.codes.find((x) => x.code === c).id, code);
const row4242 = ed.locator(`table.codes tr[data-key="${await keyOf('4242')}"]`);
await row4242.locator('input.cm').fill('наклейка на планшете');
await row4242.locator('select').nth(1).selectOption('prop');
const row7777 = ed.locator(`table.codes tr[data-key="${await keyOf('7777')}"]`);
await row7777.locator('input.code').fill('4242');
ok(await ed.locator('table.codes tr.dup').count() === 2, 'повтор кода подсвечен');
await ed.locator('label', { hasText: 'только повторы' }).locator('input').check();
ok(await ed.locator('table.codes tbody tr').count() === 2, 'фильтр «только повторы»');
await ed.locator('label', { hasText: 'только повторы' }).locator('input').uncheck();
await row7777.locator('input.code').fill('7777');
ok(await ed.locator('table.codes tr.dup').count() === 0, 'повтор исправлен прямо в таблице');
const k4242 = await ed.evaluate(() => window.sgEditor.project().game.codes.find((c) => c.code === '4242'));
ok(k4242.comment === 'наклейка на планшете' && k4242.where === 'prop', 'комментарий и «где вводится» записаны в код');
await ed.locator('table.codes th', { hasText: 'Код' }).click();
ok((await ed.locator('table.codes tbody tr input.code').first().inputValue()) === '0000', 'сортировка по коду');
await ed.locator('input[type=search]').fill('планшет');
ok(await ed.locator('table.codes tbody tr').count() === 1, 'поиск по таблице');
await ed.screenshot({ path: `${shots}/editor-table.png` });
await ed.locator('input[type=search]').fill('');
const csv = await ed.evaluate(() => window.sgEditor.tableCsv());
ok(csv.charCodeAt(0) === 0xfeff && csv.includes('код;4242;разбитый планшет;Инженер Тест;Журнал планшета;Планшет включился.;1;реквизит;наклейка на планшете'), 'CSV для Excel');

// SSTV: картинка → звук
await nav('SSTV');
await ed.locator('.card', { hasText: 'Картинка' }).locator('select').first().selectOption('plan.png');
await ed.locator('.card', { hasText: 'Картинка' }).locator('select').nth(3).selectOption('44100');
await ed.getByRole('button', { name: 'Сделать звук', exact: true }).click();
await ed.locator('.sstv-out audio').waitFor({ timeout: 30000 });
const sstvInfo = await ed.evaluate(() => { const r = window.sgEditor.sstv().result; return { name: r.name, size: r.wav.size, rows: r.got && r.got.rows, mode: r.got && r.got.mode }; });
ok(sstvInfo.name === 'plan Robot36.wav' && sstvInfo.rows === 240 && sstvInfo.mode === 'Robot 36', 'SSTV: звук сделан и проверен декодером: ' + JSON.stringify(sstvInfo));
await ed.screenshot({ path: `${shots}/editor-sstv.png` });
await ed.locator('button', { hasText: 'Сохранить WAV…' }).click();
await ed.waitForFunction(() => window.__saved);
const wavSaved = await ed.evaluate(() => ({ name: window.__saved.name, b64: btoa(Array.from(window.__saved.data, (c) => String.fromCharCode(c)).join('')) }));
await ed.evaluate(() => { window.__saved = null; });
writeFileSync(`${tmp}/sstv.wav`, Buffer.from(wavSaved.b64, 'base64'));
ok(wavSaved.name === 'plan Robot36.wav' && Buffer.from(wavSaved.b64, 'base64').slice(0, 4).toString() === 'RIFF', 'WAV сохранён: ' + wavSaved.name);

// все вкладки открываются без ошибок
for (const t of ['Общее', 'Главы и стили', 'Аккаунты', 'Блоки данных', 'Коды', 'Приборы', 'Сеть и события', 'Таблица кодов', 'Медиа', 'Проверка', 'QR-коды', 'SSTV']) {
  await nav(t);
  await ed.screenshot({ path: `${shots}/editor-${t.split(' ')[0]}.png` });
}
await nav('Проверка');
ok(await ed.locator('.prob.error').count() === 0, 'проверка: ошибок нет');
await nav('QR-коды');
ok(await ed.locator('.qr-row').count() === 9, 'коды игры и бейджи (П49) в списке QR (' + await ed.locator('.qr-row').count() + ')');
await ed.locator('.qr-row', { hasText: '4242' }).locator('button', { hasText: 'Показать' }).click();
ok(await ed.locator('.qr-prev canvas').count() === 1, 'QR кода 4242 нарисован');
await ed.locator('.card', { hasText: 'Перевести код в QR' }).locator('select').nth(2).selectOption('code');
await ed.screenshot({ path: `${shots}/editor-QR-show.png` });
await ed.locator('button', { hasText: 'Сохранить JPG…' }).click();
await ed.waitForFunction(() => window.__saved);
const jpg = await ed.evaluate(() => ({ name: window.__saved.name, b64: btoa(Array.from(window.__saved.data, (c) => String.fromCharCode(c)).join('')) }));
await ed.evaluate(() => { window.__saved = null; });
writeFileSync(`${tmp}/qr.jpg`, Buffer.from(jpg.b64, 'base64'));
ok(jpg.name === 'QR-4242.jpg' && jpg.b64.startsWith('/9j/'), 'QR сохранён в JPG: ' + jpg.name);
const px = execFileSync('python3', ['-c', `from PIL import Image;im=Image.open('${tmp}/qr.jpg').convert('RGB');print(im.size, im.getpixel((2,2)))`]).toString().trim();
ok(/\(512, \d+\) \([0-9], (?:[0-9]|1[0-9]), [0-9]\)/.test(px), 'JPG тёмный фон, размер 512: ' + px);
await ed.locator('button', { hasText: 'Сохранить отмеченные в JPG' }).click();
await ed.waitForFunction(() => window.__saved);
const zipName = await ed.evaluate(() => window.__saved.name);
const zipCount = await ed.evaluate(async () => Object.keys((await JSZip.loadAsync(window.__saved.data)).files).length);
ok(zipName === 'QR-ТЕСТ.zip' && zipCount === 5, 'архив JPG отмеченных кодов: ' + zipName + ', файлов ' + zipCount);
await ed.evaluate(() => { window.__saved = null; });

// голос (П-58): вкладка «Голос», режим у аккаунта, фраза у кода
await nav('Голос');
ok(await ed.locator('h1', { hasText: 'Голос' }).count() === 1, 'вкладка «Голос» открывается');
await ed.locator('.card', { hasText: 'Кто слушает' }).locator('tr', { hasText: 'Инженер Тест' }).locator('select').first().selectOption('button');
const eng = await ed.evaluate(() => window.sgEditor.project().game.accounts.find((a) => a.name === 'Инженер Тест'));
ok(eng.voiceMode === 'button' && eng.modules.includes('voice'), 'Инженер: голос «по кнопке» — функция «Голос» включена');
await ed.locator('button', { hasText: '+ Голосовая фраза' }).click();
ok(await ed.locator('h1', { hasText: 'Коды' }).count() === 1, '«+ Голосовая фраза» ведёт в карточку кода');
await ed.locator('.card', { hasText: 'Голосом' }).locator('input').first().fill('Слава лидеру');
const vc = await ed.evaluate(() => window.sgEditor.project().game.codes.find((c) => c.voice === 'Слава лидеру'));
ok(vc && vc.code === '' && vc.voiceMax === 0, 'фраза записана в код (код пустой — только голосом)');
await nav('Голос');
ok(await ed.locator('table.voice-table tbody tr').count() === 1, 'фраза в перечне вкладки «Голос»');
// П9 (12А): слова, которых модель не знает, — подсказка в перечне и в карточке кода
await field('Слова, которых модель не знает').fill('лидеру');
await ed.locator('button', { hasText: 'Обновить подсказки' }).click();
ok((await ed.locator('table.voice-table td.warn').first().textContent()).includes('«лидеру»: модель этого слова не знает'), 'подсказка: «лидеру» модель не знает — заменить');
await field('Слова, которых модель не знает').fill('');
await ed.locator('button', { hasText: 'Обновить подсказки' }).click();
// П26 (06, 154): «только при экране» у фразы, «Всем — всегда в фоне»
await ed.locator('table.voice-table tbody tr').first().locator('input[type=checkbox]').check();
ok(await ed.evaluate(() => window.sgEditor.project().game.codes.find((c) => c.voice === 'Слава лидеру').voiceScreen === true), 'П26: «Только при экране» у фразы — в коде');
await ed.locator('#voice-all-bg').click();
ok(await ed.evaluate(() => window.sgEditor.project().game.accounts.every((a) => a.voiceMode === 'always' && a.modules.includes('voice'))), 'П26: «Всем — всегда в фоне»');
await ed.screenshot({ path: `${shots}/editor-voice.png` });
await nav('Проверка');
ok(await ed.locator('.prob.error').count() === 0, 'код только голосом — не ошибка «пустой код»');

// П13 (Т4-3): общие переменные и правило «общая переменная» в старом редакторе
await nav('Общее');
await ed.locator('button', { hasText: '+ Общая переменная' }).click();
const shRow = ed.locator('.shared-card .shared-row').first();
await shRow.locator('input').nth(0).fill('power');
await shRow.locator('input').nth(1).fill('Энергия');
await shRow.locator('input').nth(2).fill('5');
// П15: предел общей переменной
const limRow = ed.locator('.shared-card .limit-row').first();
await limRow.locator('input').nth(0).fill('0');
await limRow.locator('input').nth(1).fill('10');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; const l = g.limits.find((x) => x.var === 'power');
  return l && l.min === 0 && l.max === 10 && SG.clampVar(g, 'power', 12).value === 10 && SG.centerRules(g).some((r) => r.on === 'bounds' && r.max === 10); }), 'предел переменной: не меньше 0, не больше 10 → центру (bounds)');
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Правила' }).click();
await ed.locator('button', { hasText: '+ Добавить' }).click();
await field('Когда').selectOption('var');
await field('Переменная').selectOption('power');
await field('Условие').selectOption('>=');
await field('Значение').fill('8');
const shG = await ed.evaluate(() => { const g = window.sgEditor.project().game; return { shared: g.shared, rule: g.rules[g.rules.length - 1], rules: SG.centerRules(Object.assign({}, g, { rules: g.rules.map((r) => Object.assign({}, r, { actions: [{ type: 'notify', title: 'x' }] })) })).filter((r) => r.test) }; });
ok(shG.shared.length === 1 && shG.shared[0].name === 'power' && shG.shared[0].value === 5 && shG.shared[0].label === 'Энергия', 'общая переменная: имя, подпись, начальное число');
ok(shG.rule.on === 'var' && shG.rule.var === 'power' && shG.rule.op === '>=' && shG.rules.length === 1 && shG.rules[0].key === 'var:power' && shG.rules[0].test.value === 8 && shG.rules[0].init === 5,
  'правило «общая переменная ≥ 8» → правило центра с условием и начальным значением');
await ed.screenshot({ path: `${shots}/editor-rule-var.png` });
await field('Переменная').selectOption('');
await nav('Проверка');
ok(await ed.locator('.prob.error', { hasText: 'общей переменной «» нет' }).count() === 1, 'проверка: правило без общей переменной — ошибка');
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Правила' }).click();
await ed.locator('.list .row').last().click();
await field('Переменная').selectOption('power');
await nav('Проверка');
ok(await ed.locator('.prob.error').count() === 0, 'проверка: снова без ошибок');
// П25 (06, 146): шпионаж текстом — «Сеть и события» → «Шпионаж», код прослушки у персонажа, «Проверка», таблица кодов
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Шпионаж' }).click();
ok(/ни у одного персонажа нет функции/.test(await ed.locator('.spy-card').textContent()), 'П25: «Шпионаж» — пока ни у кого нет «Перехвата»');
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.accounts[0].modules.push('spy'); window.sgEditor.render(); });
await ed.locator('.subnav button', { hasText: 'Шпионаж' }).click();
await field('Название вкладки').fill('УХО');
ok(await ed.evaluate(() => window.sgEditor.project().game.spy.mode) === 'wave', 'П28: по умолчанию «ПЕРЕХВАТ» — ловля волны');
await field('Как выбирается, кого слушать').selectOption('code');
await field('Код «Проверка линии»').fill('ЛИНИЯ-1');
// П26 (06, 155): вид глитча — список эффектов
ok(await ed.evaluate(() => JSON.stringify(window.sgEditor.project().game.spy.fx.map((f) => f.kind))) === '["bits"]', 'П26: по умолчанию у жертвы — 0/1');
await ed.locator('.spy-fx button', { hasText: '+ Эффект' }).click();
await ed.locator('.spy-fx button', { hasText: '+ Эффект' }).click();
await ed.locator('.spy-fx-row').nth(2).locator('select').first().selectOption('glitch');
const glN = await ed.locator('.spy-fx-row').nth(2).locator('select').nth(1).locator('option').count();
await ed.locator('.spy-fx-row').nth(1).locator('input').first().fill('40');
const sfx = await ed.evaluate(() => window.sgEditor.project().game.spy.fx);
ok(sfx.length === 3 && sfx[1].kind === 'vibe' && sfx[1].power === 40 && sfx[2].kind === 'glitch' && glN >= 1, 'П26: эффекты — 0/1, вибрация (сила 40), сбой (список сбоев пакета)');
// П26 (06, 153): что слышит шпион, задержка звука
// П28 (06, 166): что слышит шпион — у персонажа («Виды перехвата»); здесь — задержка звука и какая камера сначала
await field('Задержка звука, с (1–60)').fill('5');
await field('Камера «обе»: какая сначала').selectOption('back');
const sps = await ed.evaluate(() => window.sgEditor.project().game.spy);
ok(sps.soundDelay === 5 && sps.videoCam === 'back' && (await field('Камера жертвы — у кого').count()) === 0, 'П28: задержка звука 5 с, камера «обе» — сначала задняя; «Камера жертвы — у кого» убрано');
// П27: ползунок сбоку; сбои при долгом сеансе (по умолчанию включены)
ok(await ed.evaluate(() => window.sgEditor.project().game.spy.fail === true) && await field('Помехи до обрыва, с').count() === 1, 'П27: «Сбои при долгом сеансе» — включены, числа видны');
await ed.locator('.spy-card label', { hasText: 'Ползунок во время шпионажа' }).locator('input').check();
await field('Ползунок — с какой стороны').selectOption('left');
ok(await ed.evaluate(() => { const s = window.sgEditor.project().game.spy; return s.slider === true && s.sliderSide === 'left'; }), 'П27: ползунок во время шпионажа — слева');
await ed.screenshot({ path: `${shots}/editor-spy.png`, fullPage: true });
await nav('Медиа');
await ed.locator('.media-row', { hasText: 'signal.mp3' }).locator('input.for-scale').check();
ok(await ed.evaluate(() => window.sgEditor.project().game.wave.music.join()) === 'signal.mp3' && /шкала/.test(await ed.locator('.media-row', { hasText: 'signal.mp3' }).textContent()), 'П26: mp3 «для шкалы» — музыка на шкале');
await ed.locator('.media-row', { hasText: 'signal.mp3' }).locator('input.for-scale').uncheck();
await nav('Сеть и события');
await nav('Проверка');
ok(await ed.locator('.prob', { hasText: 'ни у одного персонажа нет кода прослушки' }).count() === 1, 'П25: проверка — режим «по коду» без кодов прослушки');
await nav('Аккаунты');
await ed.locator('.list .row').nth(1).click();
await field('Код прослушки (и цели взлома) этого персонажа').fill('УХО-7');
// П28 (Т40-3 А, Т40-5 А): виды перехвата у шпиона (персонаж 0) и код цели со своим сочетанием (у персонажа 1)
await ed.locator('.card', { hasText: 'Ещё коды прослушки' }).locator('button', { hasText: '+ Код со своим сочетанием' }).click();
await ed.locator('.card', { hasText: 'Ещё коды прослушки' }).locator('.item-ed input').first().fill('УХО-ВИДЕО');
await ed.locator('.card', { hasText: 'Ещё коды прослушки' }).locator('.item-ed label', { hasText: 'видео' }).locator('input').check();
await ed.locator('.list .row').nth(0).click();
await field('Звук').selectOption('2');
const kE = await ed.evaluate(() => { const g = window.sgEditor.project().game; return { k: g.accounts[0].spyKinds, c: g.accounts[1].spyCodes }; });
ok(kE.k.text === 1 && kE.k.sound === 2 && kE.k.video === 0 && kE.c.length === 1 && kE.c[0].code === 'УХО-ВИДЕО' && kE.c[0].video && kE.c[0].text, 'П28: «Виды перехвата» — текст с начала, звук с главы 2; у цели код «УХО-ВИДЕО» (текст + видео)');
await ed.screenshot({ path: `${shots}/editor-spy-kinds.png`, fullPage: true });
await ed.locator('.list .row').nth(1).click();
const spyG = await ed.evaluate(() => { const g = window.sgEditor.project().game; return { name: g.spy.name, check: g.spy.checkCode, code: g.accounts[1].spyCode, all: SG.allCodes(g).filter((c) => c.kind === 'spy').map((c) => c.code).join() }; });
ok(spyG.name === 'УХО' && spyG.check === 'ЛИНИЯ-1' && spyG.code === 'УХО-7' && spyG.all === 'УХО-7,УХО-ВИДЕО,ЛИНИЯ-1', 'П25: настройки шпионажа и код прослушки записаны; в таблице кодов — ' + spyG.all);
await nav('Проверка');
ok(await ed.locator('.prob', { hasText: 'кода прослушки' }).count() === 0, 'П25: с кодом прослушки — предупреждения нет');
// П25 (06, 141, 148): «Сеть и события» → «Взлом»; сбой «0/1» в списке эффектов
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Взлом' }).click();
await field('Из них настоящих').fill('2');
await field('Итог защиты').selectOption('beep');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; return g.wave.real === 2 && g.hack.result === 'beep'; }), 'П25: взлом — шкала (2 настоящих) и итог защиты записаны');
await ed.screenshot({ path: `${shots}/editor-hack.png`, fullPage: true });
await ed.locator('.subnav button', { hasText: 'Сбои и состояния' }).click();
ok(/буквы → 0 и 1/.test(await ed.locator('#panel').textContent()) || (await ed.locator('.list .row').count()) === 0, 'П25: эффект «буквы → 0 и 1» среди эффектов сбоя');
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.wave.real = 3; g.hack.result = 'blockbeep'; window.sgEditor.render(); });
// П25 (06, 152): свои звуки (Общее) и содержимое события с видео (Уведомления)
await nav('Общее');
await ed.locator('button', { hasText: '+ Свой звук' }).click();
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; return g.soundSet.length === 1 && g.soundSet[0].ev === 'note'; }), 'П25: свой звук — строка добавлена (событие «уведомление»)');
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.soundSet = []; window.sgEditor.render(); });
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Уведомления' }).click();
await ed.locator('button', { hasText: '+ Добавить' }).click();
ok(await ed.locator('.ev-media', { hasText: 'Видео' }).count() === 1, 'П25: у уведомления — «Содержимое события»: картинка, видео, звук');
await ed.screenshot({ path: `${shots}/editor-event-media.png`, fullPage: true });
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.notices.pop(); window.sgEditor.render(); });
// П25 (06, 147): мини-игры — вкладка «Мини-игры», пары, время, кнопки; действие «Мини-игра» у кода; «Проверка»
await nav('Мини-игры');
await ed.locator('button', { hasText: '+ Добавить' }).click();
await field('Название (для мастера и действий)').fill('Реактор');
await ed.locator('.mg-pair').first().locator('input').nth(1).fill('красный');
await nav('Проверка');
ok(await ed.locator('.prob', { hasText: 'нужны оба варианта' }).count() === 1, 'П25: мини-игра — пара без неверного варианта');
await nav('Мини-игры');
await ed.locator('.mg-pair').first().locator('input').nth(2).fill('синий');
await field('На этап, с').fill('20');
await field('Кнопки через, с').fill('10');
await ed.screenshot({ path: `${shots}/editor-games.png`, fullPage: true });
const mgG = await ed.evaluate(() => { const x = window.sgEditor.project().game.games[0]; return x.name + '|' + x.pairs[0].ok + '|' + x.pairs[0].no + '|' + x.stageSec + '|' + x.buttonsAfter; });
ok(mgG === 'Реактор|красный|синий|20|10', 'П25: мини-игра записана: ' + mgG);
await nav('Проверка');
ok(await ed.locator('.prob', { hasText: 'Мини-игра «Реактор»' }).count() === 1 && await ed.locator('.prob.error', { hasText: 'Мини-игра' }).count() === 0, 'П25: проверка — только «пары будут повторяться»');
// П29 (06, 164, 167): камера на QR — карточка «Камера на QR», какие QR годятся; «вдвоём и больше» без участников — ошибка
await nav('Мини-игры');
await field('Вид').selectOption('qr2');
ok(await ed.locator('.mg-qrcard').count() === 1 && await field('Проверка раз в, с').count() === 1 && await ed.locator('h3', { hasText: 'Вдвоём и больше' }).count() === 1, 'П29: вид «вдвоём и больше» — карточки «Камера на QR» и «Вдвоём и больше»');
await field('Какие QR годятся (текст QR)').fill('REACTOR-1\nREACTOR-2');
await ed.screenshot({ path: `${shots}/editor-games-qr.png`, fullPage: true });
await nav('Проверка');
ok(await ed.locator('.prob.error', { hasText: 'не отмечен ни один участник' }).count() === 1, 'П29: проверка — «вдвоём» без участников');
await nav('Мини-игры');
const qrG = await ed.evaluate(() => { const x = window.sgEditor.project().game.games[0]; return x.kind + '|' + x.qrList.join(',') + '|' + x.qrEvery + '|' + x.qrLost + '|' + x.qrLostMax; });
ok(qrG === 'qr2|REACTOR-1,REACTOR-2|2|10|30', 'П29: записано: ' + qrG);
await field('Вид').selectOption('voice2');
ok(await ed.locator('.mg-qrcard').count() === 1 && await field('Проверка раз в, с').count() === 0, 'П29: у «два выбора» — только галочка «держать камеру на QR»');
// П30 (06, 165, 168): развилки — «+ Развилка» (два исхода), исход без названия — ошибка; галочка «Наблюдение»
await ed.locator('button', { hasText: '+ Развилка' }).click();
ok(await ed.locator('.mg-fork-ed').count() === 1 && await ed.locator('.mg-branch').count() === 2, 'П30: «+ Развилка» — развилка с двумя исходами');
const brF = (i, re) => ed.locator('.mg-branch').nth(i).locator('.f').filter({ has: ed.locator('label', { hasText: re }) }).locator('input').first();
await brF(0, /^Кнопка$/).fill('ПОДКЛЮЧИТЬ');
await brF(0, /^К чему приведёт/).fill('Реактор заработает');
await brF(1, /^Кнопка$/).fill('');
await ed.locator('label', { hasText: 'Другие видят ход игры' }).locator('input').check();
await ed.screenshot({ path: `${shots}/editor-games-fork.png`, fullPage: true });
await nav('Проверка');
ok(await ed.locator('.prob.error', { hasText: 'нет названия (кнопки)' }).count() === 1, 'П30: проверка — исход без названия');
await nav('Мини-игры');
const fkG = await ed.evaluate(() => { const x = window.sgEditor.project().game.games[0], f = x.forks[0]; return f.after + '|' + f.branches[0].name + '|' + f.branches[0].hint + '|' + f.branches.length + '|' + x.watch; });
ok(fkG === '99|ПОДКЛЮЧИТЬ|Реактор заработает|2|true', 'П30: развилка записана: ' + fkG);
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.games = []; window.sgEditor.render(); });
await ed.evaluate(() => { const g = window.sgEditor.project().game; g.accounts[0].modules = g.accounts[0].modules.filter((m) => m !== 'spy'); g.accounts[1].spyCode = ''; g.spy.checkCode = ''; g.spy.name = 'ПЕРЕХВАТ'; window.sgEditor.render(); });
// П15: правило «упёрлась в предел»
await nav('Сеть и события');
await ed.locator('.subnav button', { hasText: 'Правила' }).click();
await ed.locator('button', { hasText: '+ Добавить' }).click();
await field('Когда').selectOption('limit');
await field('Предел').selectOption('max');
const limR = await ed.evaluate(() => { const g = window.sgEditor.project().game; const r = g.rules[g.rules.length - 1];
  const c = SG.centerRules(Object.assign({}, g, { rules: [Object.assign({}, r, { actions: [{ type: 'notify', title: 'x' }] })] })).find((x) => x.on === 'limit');
  return { r, c }; });
ok(limR.r.on === 'limit' && limR.r.var === 'power' && limR.r.side === 'max' && limR.c && limR.c.key === 'var:power' && limR.c.side === 'max', 'правило «общая переменная упёрлась в предел» → центру (limit, max)');
await ed.screenshot({ path: `${shots}/editor-rule-limit.png` });
// П16 (основа 2): правило «на самом телефоне» и действие «Вспышка»
await ed.locator('button', { hasText: '+ Добавить' }).click();
await field('Когда').selectOption('phone');
await field('Что случилось').selectOption('locked');
await field('Дольше, с').fill('30');
await field('Дольше, с').blur();
await ed.locator('select', { hasText: '+ Добавить действие…' }).last().selectOption('torch');
const phR = await ed.evaluate(() => { const g = window.sgEditor.project().game; const r = g.rules[g.rules.length - 1];
  return { r, c: SG.centerRules(Object.assign({}, g, { rules: [r] })).filter((x) => x.on === 'phone').length, x: SG.expandActions(g, r.actions, { self: 'a1', now: 0 }) }; });
ok(phR.r.on === 'phone' && phR.r.sensor === 'locked' && phR.r.seconds === 30 && phR.r.actions[0].type === 'torch' && phR.r.actions[0].n === 3 && phR.c === 0 &&
  phR.x.local[0].kind === 'torch' && phR.x.local[0].body.n === 3, 'П16: правило «на телефоне» (экран заблокирован дольше 30 с → вспышка) — выполняет телефон, центру не уходит');
// П23 (Т32-1 А): окна «за N мин» из условий терминала (termWins пишет Twine) — центру, как окна шапки; старый пакет — []
const tw = await ed.evaluate(() => {
  const g = SG.normalize({ accounts: [{ id: 'aX', name: 'Икс', num: '3' }, { id: 'aY', name: 'Игрек', num: '4' }],
    shared: [{ name: 'hacks', value: 0, personal: true }, { name: 'power', value: 5 }],
    termWins: [{ var: '$hacks', min: 5, acc: 'aX' }, { var: 'hacks', min: 2, acc: '' }, { var: 'power', min: 3 }, { var: 'nope', min: 1 }, { var: 'hacks', min: 0 }] });
  const w = SG.centerRules(g).filter((r) => r.on === 'win').map((r) => r.id).sort();
  return { n: g.termWins.length, w, old: SG.normalize({}).termWins.length, chk: SG.problems(g).filter((x) => /Окно терминала/.test(x.text)).length };
});
ok(tw.n === 4 && tw.old === 0 && tw.w.join() === 'win-hacks@aX:2,win-hacks@aX:5,win-hacks@aY:2,win-power:3' && tw.chk === 1,
  'П23: окна терминала в пакете → центру (личная у №3 — 5 мин; у каждого — 2 мин; общая — 3 мин); нет переменной — предупреждение: ' + tw.w.join());
// П17 (Т8-6 Б): «не в приложении дольше N с» и «когда работает»
await field('Что случилось').selectOption('away');
await field('Когда работает').selectOption('on');
const awR = await ed.evaluate(() => { const g = window.sgEditor.project().game; const r = g.rules[g.rules.length - 1]; return { r, cfg: SG.phoneConfig(g, { account: g.accounts[0].id, chapter: 1 }).rules.filter((x) => x.id === r.id)[0] }; });
ok(awR.r.sensor === 'away' && awR.r.screen === 'on' && awR.cfg && awR.cfg.sensor === 'away' && awR.cfg.seconds === 30 && awR.cfg.screen === 'on' && awR.cfg.local[0].kind === 'torch',
  'П17: «не в приложении дольше 30 с», только при включённом экране — в настройке для службы Android');
await ed.screenshot({ path: `${shots}/editor-rule-away.png` });
// Т4-5 А (П14): у кода — «когда» по общим переменным
await nav('Коды');
await ed.locator('.list .row', { hasText: '4242' }).click();
const wc = ed.locator('.when-card');
await wc.locator('button', { hasText: '+ Условие' }).click();
await wc.locator('.when-row select').nth(1).selectOption('>');
await wc.locator('.when-row input').first().fill('6');
await wc.locator('textarea').fill('Мало энергии: {{power}}');
const wcG = await ed.evaluate(() => window.sgEditor.project().game.codes.find((c) => c.code === '4242'));
// П15 (Т6-7 Б): режим отказа
await wc.locator('select').nth(2).selectOption('inactive');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; const c = g.codes.find((x) => x.code === '4242');
  const o = SG.codeOutcome(g, { chapter: 1, unlocked: [], vars: {} }, { kind: 'code', code: c, ok: false, cond: false }, 1, null);
  return c.whenMode === 'inactive' && o.title === 'КОД ПОКА НЕ АКТИВЕН'; }), 'режим «код пока не активен»');
await wc.locator('select').nth(2).selectOption('wrong');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; return SG.resolveCode(g, { chapter: 1, account: null, vars: {} }, '4242').kind === 'wrong'; }) && await wc.locator('textarea').count() === 0, 'режим «как неверный код»: ответа нет, код — «неверный»');
await wc.locator('select').nth(2).selectOption('');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; const c = Object.assign({}, g.codes.find((x) => x.code === '4242'), { whenText: '' });
  return SG.codeOutcome(g, { chapter: 1, unlocked: [], vars: {} }, { kind: 'code', code: c, ok: false, cond: false }, 1, null).text === 'Энергия: нужно больше 6, сейчас 5'; }), 'пустой ответ — причина: «Энергия: нужно больше 6, сейчас 5»');
ok(wcG.when.length === 1 && wcG.when[0].var === 'power' && wcG.when[0].op === '>' && wcG.when[0].value === '6' && wcG.whenText === 'Мало энергии: {{power}}', 'код: условие «когда энергия > 6» и ответ, если не выполнено');
ok(await ed.evaluate(() => { const g = window.sgEditor.project().game; const c = g.codes.find((x) => x.code === '4242');
  return SG.whenOk(g, c, {}) === false && SG.whenOk(g, c, { power: 7 }) === true && SG.whenOk(g, c, { power: '6,5' }) === true; }), 'условие: начальное 5 — нет, 7 и «6,5» — да');
await ed.screenshot({ path: `${shots}/editor-when.png` });
await wc.locator('button', { hasText: 'Убрать условие' }).click();
ok((await ed.evaluate(() => window.sgEditor.project().game.codes.find((c) => c.code === '4242').when.length)) === 0, 'условие убрано');

// П14 (Т4-6 Б): шапка и меню
await nav('Шапка и меню');
await field('Первая строка').fill('{name} · {prof}');
await field('Вторая строка').fill('ЭНЕРГИЯ {{power}}');
await ed.locator('button', { hasText: '+ Показатель' }).click();
const hi = ed.locator('.hdr-item').first();
await hi.locator('input').nth(0).fill('РЕАКТОР');
await hi.locator('select').nth(1).selectOption('cells');
await ed.locator('.hdr-item').first().locator('input[type=number]').first().fill('8');
await ed.locator('.hdr-item').first().locator('input[type=number]').first().blur();
await ed.locator('button', { hasText: '+ Показатель' }).click();
await ed.locator('.hdr-item').nth(1).locator('input').nth(1).fill('10');
await ed.locator('.hdr-item').nth(1).locator('input').nth(1).blur();
await ed.locator('button', { hasText: '+ Раздел' }).click();
await ed.locator('.hdr-sec input').first().fill('Состояние корабля');
await ed.locator('.hdr-sec textarea').fill('Реактор: {{power}} из 8.');
await field('Заголовок окна').fill('БОРТОВАЯ СВОДКА');
await ed.locator('.menu-table tr[data-tab=code] input[type=text]').fill('ВВОД');
await ed.locator('.menu-table tr[data-tab=scan] input.menu-hide').check();
await ed.locator('.menu-table tr[data-tab=code] button').click();
// П15: черточки по ширине, перегрузка, порог тревоги, строки главы, вкладка «с главы» и «кому»
const hi0 = ed.locator('.hdr-item').first();
await hi0.locator('select').nth(2).selectOption('bar');
await hi0.locator('label', { hasText: 'по ширине' }).locator('input').check();
await hi0.locator('label', { hasText: 'Перегрузка' }).locator('input').check();
await ed.locator('.hdr-item').nth(1).locator('input[type=number]').nth(1).fill('6');
await ed.locator('.hdr-item').nth(1).locator('input[type=number]').nth(1).blur();
await ed.locator('button', { hasText: '+ Строки для главы' }).click();
await ed.locator('.hdr-ch input').first().fill('ГЛАВА 2 · {name}');
await ed.locator('.hdr-ch input').nth(2).fill('СВОДКА ГЛАВЫ 2');
await ed.locator('.menu-table tr[data-tab=notes] select').selectOption('2');
await ed.locator('.menu-table tr[data-tab=apps] .checks input').first().check();
const p15 = await ed.evaluate(() => { const g = window.sgEditor.project().game; const it = g.header.items[0], it2 = g.header.items[1];
  const n = g.menu.find((m) => m.tab === 'notes'), a = g.menu.find((m) => m.tab === 'apps');
  const h2 = SG.headerFor(g, { account: g.accounts[0].id, chapter: 2, vars: {} }), h1 = SG.headerFor(g, { account: g.accounts[0].id, chapter: 1, vars: {} });
  return { look: it.look, fit: it.fit, over: it.over, low: it2.low, ch: g.header.chapters[0], h2t: h2.title, h2i: h2.infoTitle, h1t: h1.title,
    nCh: n && n.chapter, off1: SG.menuOff(g, { chapter: 1, account: g.accounts[0].id }, 'notes'), off2: SG.menuOff(g, { chapter: 2, account: g.accounts[0].id }, 'notes'),
    aWho: a && a.who.length, offA: SG.menuOff(g, { chapter: 1, account: g.accounts[1].id }, 'apps'), offA0: SG.menuOff(g, { chapter: 1, account: g.accounts[0].id }, 'apps') }; });
ok(p15.look === 'bar' && p15.fit && p15.over && p15.low === 6, 'показатель: черточки, по ширине, перегрузка; второй — тревога ниже 6');
ok(p15.ch.chapter === 2 && p15.h2t.startsWith('ГЛАВА 2 · ') && p15.h2i === 'СВОДКА ГЛАВЫ 2' && !p15.h1t.startsWith('ГЛАВА 2'), 'строки шапки главы 2 (в главе 1 — общие): ' + p15.h2t);
ok(p15.nCh === 2 && p15.off1 && !p15.off2 && p15.aWho === 1 && !p15.offA0 && p15.offA, 'меню: «Заметки» с главы 2, «Приборы» — только первому персонажу');
// П16: слои перезаполнения шкалы
await hi0.locator('.hdr-layers button', { hasText: '+ Слой' }).click();
await ed.locator('.hdr-item').first().locator('.hdr-layers button', { hasText: '+ Слой' }).click();
const lyG = await ed.evaluate(() => { const g = window.sgEditor.project().game, it = g.header.items[0];
  return { n: it.layers.length, fx: it.layers.map((l) => l.fx).join(','), lm: SG.layerMax(g, it.var), lim: SG.limitOf(g, it.var).max,
    overHidden: !document.querySelector('.hdr-item label input') || ![...document.querySelectorAll('.hdr-item')][0].textContent.includes('Перегрузка: больше') }; });
ok(lyG.n === 3 && lyG.fx === 'fill,color,glitch' && lyG.lm === 24 && lyG.lim === 10 && lyG.overHidden, 'П16: слои шкалы (обычный, цвет, сбой) — предел по слоям 8 × 3 = 24, «Пределы» 10 строже; галочки перегрузки нет: ' + JSON.stringify(lyG));
for (let k = 0; k < 3; k++) await ed.locator('.hdr-item').first().locator('.hdr-layer button', { hasText: 'Удалить' }).first().click();
ok(await ed.evaluate(() => window.sgEditor.project().game.header.items[0].layers.length) === 0, 'слои удалены — снова перегрузка');
await ed.locator('.hdr-item').first().locator('input[type=number]').first().fill('4');
await ed.locator('.hdr-item').first().locator('input[type=number]').first().blur();
const hdG = await ed.evaluate(() => { const g = window.sgEditor.project().game; return { h: g.header, m: g.menu }; });
ok(hdG.h.title === '{name} · {prof}' && hdG.h.items.length === 2 && hdG.h.items[0].show === 'cells' && hdG.h.items[0].max === 4 && hdG.h.items[0].label === 'РЕАКТОР' &&
  hdG.h.items[1].show === 'num' && hdG.h.items[1].max === 10 && !hdG.h.items[1].label && hdG.h.info.length === 1 && hdG.h.infoTitle === 'БОРТОВАЯ СВОДКА', 'шапка: строки, показатели (квадратики 8, число из 10 без подписи), раздел окна');
ok(hdG.m[0].tab === 'code' && hdG.m[0].label === 'ВВОД' && hdG.m.find((m) => m.tab === 'scan').hidden, 'меню: «Код» первым и «ВВОД», «Сканер» скрыт');
await ed.screenshot({ path: `${shots}/editor-header.png`, fullPage: true });

// предпросмотр
await nav('Предпросмотр');
const pv = ed.frameLocator('.phone iframe');
await pv.locator('#scr-login.on').waitFor({ timeout: 10000 });
ok(true, 'предпросмотр показывает экран входа');
await ed.locator('.card select').first().selectOption({ label: 'Инженер Тест — Инженер' });
await pv.locator('#scr-main.on').waitFor();
ok(await pv.locator('.item.folder', { hasText: 'Схемы' }).count() === 1, 'предпросмотр: папка с открытым блоком видна');
ok((await pv.locator('#bar-name').textContent()) === 'Инженер Тест · Инженер' && (await pv.locator('#bar-prof').textContent()) === 'ЭНЕРГИЯ 5', 'шапка: свои строки с {name}, {prof} и {{power}}');
ok(await pv.locator('#bar-vars .hv-cells .cells i').count() === 4 && await pv.locator('#bar-vars .hv-cells .cells i.on').count() === 4 && (await pv.locator('#bar-vars .hv-cells b').textContent()) === 'РЕАКТОР', 'шапка: «РЕАКТОР» — 4 из 4 (значение 5)');
ok(await pv.locator('#bar-vars .hv-bar.hv-fit.hv-over .cells i.ov').count() === 1 && await pv.locator('#bar-vars .cells i.ov').evaluate((e) => getComputedStyle(e).animationName) === 'ovr', 'П15: черточки по ширине, 5 > 4 — перегрузка: первая сбоит');
const fitW = await pv.locator('#bar-vars .hv-fit').evaluate((e) => [e.getBoundingClientRect().width, e.parentNode.getBoundingClientRect().width]);
ok(fitW[0] > fitW[1] * 0.9, 'шкала по ширине экрана: ' + fitW.map(Math.round).join(' из '));
ok((await pv.locator('#bar-vars .hv').nth(1).textContent()) === '5/10' && await pv.locator('#bar-vars .hv.hv-low').count() === 1, 'шапка: второй показатель «5/10», ниже порога 6 — тревога (Т6-4 Б)');
ok(await pv.locator('#bar-vars .hv-low .v').evaluate((e) => getComputedStyle(e).animationName) === 'blink', 'тревога мигает');
const tabsNow = await pv.locator('#tabs button:not([hidden])').allTextContents();
ok(tabsNow[0] === 'ВВОД' && tabsNow[1] === 'ФАЙЛЫ' && !tabsNow.includes('СКАНЕР'), 'меню: ' + tabsNow.join(' '));
await ed.screenshot({ path: `${shots}/editor-preview.png` });
// П16 (Т6-8 Б): несколько мест нажатия в шапке
await pv.locator('#bar-name').click();
ok((await pv.locator('#dlg.on .dlg-title').textContent()) === 'ДОСЬЕ: Инженер Тест' && (await pv.locator('#dlg.on .dlg-text .profile').count()) === 1, 'П16: нажатие на имя — досье персонажа (профиль)');
await pv.locator('#dlg .dlg-btns .btn').last().click();
await pv.locator('#bar-vars .hv').first().click();
const tapT = await pv.locator('#dlg.on .dlg-text').textContent();
ok((await pv.locator('#dlg.on .dlg-title').textContent()) === 'РЕАКТОР' && /Сейчас: 5 из 4/.test(tapT) && /Пределы: от 0 до 10/.test(tapT) && /ПЕРЕГРУЗКА/.test(tapT), 'нажатие на показатель — сведения о нём: ' + tapT);
await pv.locator('#dlg .dlg-btns .btn').last().click();
await pv.locator('#bar-chap').click();
ok((await pv.locator('#dlg.on .dlg-title').textContent()) === 'БОРТОВАЯ СВОДКА' && (await pv.locator('#dlg.on .dlg-text').textContent()).includes('Реактор: 5 из 8'), 'нажатие на главу (текста главы нет) — окно со сводкой и разделом');
await ed.screenshot({ path: `${shots}/editor-preview-info.png` });
await pv.locator('#dlg .dlg-btns .btn').last().click();
await nav('Шапка и меню');
await ed.locator('.hdr-taps .hdr-tap').first().locator('select').selectOption('text');
await ed.locator('.hdr-taps .hdr-tap').first().locator('input').fill('ЛИЧНОЕ ДЕЛО {name}');
await ed.locator('.hdr-taps .hdr-tap').first().locator('textarea').fill('Энергия {{power}}');
await ed.locator('.hdr-taps .hdr-tap').first().locator('textarea').blur();
await ed.locator('.hdr-ch textarea').fill('Аварийный режим, глава 2.');
await ed.locator('.hdr-ch textarea').blur();
await ed.locator('.hdr-item').first().locator('.hdr-tap select').selectOption('block');
await ed.locator('.hdr-item').first().locator('.hdr-tap select').nth(1).selectOption({ index: 1 });
const tp = await ed.evaluate(() => { const g = window.sgEditor.project().game, h1 = SG.headerFor(g, { account: g.accounts[0].id, chapter: 2, vars: {} });
  return { who: h1.taps.who, about: h1.about, it: h1.items[0].tap }; });
ok(tp.who.kind === 'text' && tp.who.title === 'ЛИЧНОЕ ДЕЛО Инженер Тест' && tp.who.text === 'Энергия 5' && tp.about === 'Аварийный режим, глава 2.' && tp.it.kind === 'block' && tp.it.block,
  'редактор: имя — своё окно, глава 2 — текст окна главы, показатель — блок данных');
await ed.locator('button', { hasText: 'Как было' }).click();
ok((await ed.evaluate(() => window.sgEditor.project().game.menu.length)) === 0, 'меню «Как было»');
// П19 (замечание 5): размер шапки и «не больше N показателей»
await ed.locator('.hdr-size select').selectOption('compact');
await ed.locator('.hdr-size input').fill('1');
const hs = await ed.evaluate(() => { const g = window.sgEditor.project().game, h1 = SG.headerFor(g, { account: g.accounts[0].id, chapter: 1, vars: {} });
  return { size: h1.size, n: h1.items.length, all: h1.allItems.length, more: h1.more }; });
ok(hs.size === 'compact' && hs.n === 1 && hs.all >= 2 && hs.more === hs.all - 1, 'редактор: «компактно», в шапке 1 показатель, остальные (' + hs.more + ') — в окне');
await nav('Предпросмотр');
await ed.locator('.card select').first().selectOption({ label: 'Инженер Тест — Инженер' }).catch(() => {});
const waitShort = async (f) => { for (let i = 0; i < 40; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
ok(await waitShort(async () => (await pv.locator('#bar.bar-compact').count()) === 1 && (await pv.locator('#bar-vars .hv:not(.hv-more)').count()) === 1 && (await pv.locator('#bar-vars .hv-more').count()) === 1), 'предпросмотр: компактная шапка, 1 показатель и «+N»');
await nav('Шапка и меню');
await ed.locator('.hdr-size select').selectOption('normal');
await ed.locator('.hdr-size input').fill('0');
await field('Первая строка').fill('');
await field('Вторая строка').fill('');

// сохранить пакет
await ed.locator('#a-save').click();
await ed.waitForFunction(() => window.__saved);
const saved = await ed.evaluate(() => ({ name: window.__saved.name, b64: btoa(Array.from(window.__saved.data, (c) => String.fromCharCode(c)).join('')) }));
// П71 (345): ознакомительный пакет персонажа — отдельным файлом
await ed.evaluate(() => { window.__saved = null; });
await nav('Общее');
await ed.locator('.intro-card button').first().click();
await ed.waitForFunction(() => window.__saved);
{
  const i1 = await ed.evaluate(async () => { const g = JSON.parse(await (await JSZip.loadAsync(window.__saved.data)).file('game.json').async('string')); return { name: window.__saved.name, intro: !!(g.intro && g.intro.acc), n: g.accounts.length, codes: g.codes.length, login: g.accounts[0].login }; });
  ok(/до-игры\.sgpack$/.test(i1.name) && i1.intro && i1.n === 1 && !i1.codes && !i1.login, 'П71: ознакомительный пакет — один персонаж, без кодов и пароля: ' + i1.name);
}
const packPath = `${tmp}/${saved.name}`;
writeFileSync(packPath, Buffer.from(saved.b64, 'base64'));
ok(saved.name === 'ТЕСТ-v2.sgpack', 'пакет сохранён с версией: ' + saved.name);

// черновик переживает перезагрузку
await ed.reload();
await ed.waitForSelector('#nav button');
await nav('Коды');
ok(await ed.locator('.list .row', { hasText: '4242' }).count() === 1, 'черновик восстановлен после перезагрузки');
// П31 (06, 170): кнопки на выбор у кода — «+ Кнопка», шаг, «+ Следующий шаг» (через N мин), мини-игры нет — проверка
await ed.locator('.list .row', { hasText: '4242' }).click();
await ed.locator('.btns-card button', { hasText: '+ Кнопка' }).click();
ok(await ed.locator('.btns-card .btn-ed').count() === 1 && await ed.locator('.btns-card .btn-step').count() === 1, 'П31: «+ Кнопка» — кнопка с одним шагом');
await ed.locator('.btns-card .btn-ed .f').filter({ has: ed.locator('label', { hasText: /^Подпись$/ }) }).locator('input').fill('ДИАГНОСТИКА');
await ed.locator('.btns-card button', { hasText: '+ Следующий шаг' }).click();
ok(await ed.locator('.btns-card .btn-step').count() === 2 && await ed.locator('.btns-card label', { hasText: 'Через сколько минут после прохождения шага 1' }).count() === 1, 'П31: второй шаг — «через сколько минут»');
await ed.screenshot({ path: `${shots}/editor-code-buttons.png`, fullPage: true });
const btE = await ed.evaluate(() => { const c = window.sgEditor.project().game.codes.find((k) => k.code === '4242'); return c.buttons.length + '|' + c.buttons[0].label + '|' + c.buttons[0].steps.length; });
ok(btE === '1|ДИАГНОСТИКА|2', 'П31: кнопка записана: ' + btE);
await nav('Проверка');
ok(await ed.locator('.prob', { hasText: 'кнопка «ДИАГНОСТИКА», шаг 1: ничего не делает' }).count() === 1, 'П31: проверка — шаг кнопки без действия');

await edBrowser.close();

/* ================= ПРИЛОЖЕНИЕ ИГРОКА ================= */
console.log('Приложение игрока');
// микрофон слышит сигнал SSTV из редактора: секунда тишины, сигнал, тишина (Chrome повторяет файл по кругу)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-i', `${tmp}/sstv.wav`,
  '-filter_complex', '[0]atrim=0:1,asplit[s1][s2];[1]volume=0.5[v];[s1][v][s2]concat=n=3:v=0:a=1', '-ar', '48000', '-ac', '1', `${tmp}/sstv-mic.wav`]);
// камера показывает QR, сохранённый редактором (зелёный на чёрном)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-loop', '1', '-i', `${tmp}/qr.jpg`, '-t', '4', '-r', '10',
  '-vf', 'scale=360:-2,pad=640:480:(ow-iw)/2:(oh-ih)/2:black', '-pix_fmt', 'yuv420p', `${tmp}/qr.y4m`]);
const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${tmp}/qr.y4m`,
    `--use-file-for-fake-audio-capture=${tmp}/sstv-mic.wav`, '--autoplay-policy=no-user-gesture-required']
});
const server = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const pctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2, hasTouch: true, permissions: ['camera', 'microphone'] });
const app = await pctx.newPage();
watch(app, 'player');
await app.goto('http://127.0.0.1:8765/');
await app.locator('#scr-boot.on').waitFor();
await app.screenshot({ path: `${shots}/app-1-boot.png` });
// путь с кириллицей Playwright не передаёт — даём содержимое и имя
await app.setInputFiles('#file', { name: saved.name, mimeType: 'application/zip', buffer: readFileSync(packPath) });
await app.locator('#scr-login.on').waitFor();
ok((await app.locator('#login-logo').textContent()) === 'ТЕСТ', 'пакет загружен, экран входа');

async function type(code, where = 'login') {
  const pad = app.locator(`[data-pad=${where}] .pad`);
  for (const ch of code) await pad.locator('button', { hasText: new RegExp('^' + ch + '$') }).click();
  await pad.locator('button.ok').click();
}
await type('000');
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'КОД НЕ РАСПОЗНАН' }).count() === 1, 'неверный код входа');
await app.locator('#dlg .btn').click();
await type('111111');
await app.locator('#scr-main.on').waitFor();
ok((await app.locator('#bar-name').textContent()) === 'Инженер Тест', 'вход в аккаунт инженера');
ok(await app.locator('#bar-vars .cells i.on').count() === 4 && await app.locator('#bar-vars .cells i.ov').count() === 1 && (await app.locator('#bar-prof').textContent()) === 'Инженер', 'шапка приложения: имя, профессия и показатели из пакета (перегрузка: 5 из 4)');
await app.screenshot({ path: `${shots}/app-p15-header.png` });
// первый вход (П-55): разрешения, затем цвет
const cssVar = (n) => app.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), n);
// П40 (06, 541 (2)): до первого входа — экран ожидания: серые помехи и «НАЧАТЬ»
await app.locator('#wait.on').waitFor();
const wn = await app.evaluate(() => { const c = document.getElementById('wait-noise'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let gray = true, diff = new Set(); for (let i = 0; i < d.length; i += 4) { if (d[i] !== d[i + 1] || d[i] !== d[i + 2]) gray = false; diff.add(d[i]); }
  return { gray, levels: diff.size, first: document.getElementById('first').classList.contains('on'), btn: document.getElementById('wait-go').textContent }; });
ok(wn.gray && wn.levels > 20 && !wn.first && wn.btn === 'НАЧАТЬ', 'П40: экран ожидания — серые помехи и одна кнопка «НАЧАТЬ», первый вход — после неё: ' + JSON.stringify(wn));
await app.screenshot({ path: `${shots}/app-1a-wait.png` });
ok((await app.locator('#wait-rules').isHidden()) === !(await app.evaluate(() => String(window.sgPlayer.game().rulesText || '').trim())), 'П41 (Т61-5 б): «ПРАВИЛА» на экране ожидания — только если есть общие правила');
await app.locator('#wait-go').click();
await app.locator('#first.on').waitFor();
ok(await app.locator('#wait.on').count() === 0, 'П40: «НАЧАТЬ» — экран ожидания убран, первый вход');
await app.locator('#first .perm[data-perm=cam].ok').waitFor({ timeout: 5000 });
ok(true, 'первый вход: камера разрешена');
ok(await app.locator('#first .perm[data-perm=notify]').count() === 0, 'в браузере уведомления и работа в фоне не спрашиваются');
ok(await cssVar('--text') === '#ff66c4', 'до выбора — цвет персонажа по умолчанию (розовый)');
await app.screenshot({ path: `${shots}/app-1b-first.png` });
await app.locator('#first-go').click();
// П40 (06, 540, 617): наушник — выбор обязателен; потом проверка звука (число всё тише)
ok(await app.locator('#first [data-ear]').count() === 3 && await app.locator('#first-ear-go').isDisabled(), 'П40: наушник — левый, правый, оба; без выбора дальше нельзя');
await app.locator('#first [data-ear=l]').click();
ok(!(await app.locator('#first-ear-go').isDisabled()) && (await app.evaluate(() => window.sgPlayer.P.earVol().ear)) === 'l', 'П40: выбран левый наушник');
await app.screenshot({ path: `${shots}/app-1a2-ear.png` });
await app.locator('#first-ear-go').click();
// П41 (06, 828): один экран — три вертикальных ползунка (ТИХИЙ, ТЕКСТ, УВЕДОМЛ.), все с середины (6 из 12); совет — громкость телефона на максимум
await app.locator('#first .sndv-row').waitFor();
const sv0 = await app.evaluate(() => ({ n: document.querySelectorAll('#first .vsl').length, ch: [...document.querySelectorAll('#first .vsl')].map((e) => e.getAttribute('data-ch')).join(''),
  lv: [...document.querySelectorAll('#first .vsl-lv')].map((e) => e.textContent), hint: document.querySelector('#first .hint').textContent,
  vols: window.sgPlayer.P.earVol().vols, cells: document.querySelectorAll('#first .vsl[data-ch=q] .vsl-col i.on').length, now: window.sgPlayer.P.soundNow() }));
ok(sv0.n === 3 && sv0.ch === 'qtn' && sv0.lv.every((x) => x === '6 из 12') && sv0.cells === 6 && /на максимум/.test(sv0.hint) && sv0.vols.q === 0.12 && sv0.vols.t === 0.12 && sv0.vols.n === 0.12 && sv0.now === null,
  'П41 (06, 828): экран звука — три ползунка с середины (уровень 6, 0,12), совет «на максимум», пока не тронуты — тихо: ' + JSON.stringify(sv0));
const volAt = async (sel, L) => { const bb = await app.locator(sel).boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height * (12 - L + 0.5) / 12 }; };
let pt = await volAt('#first .vsl[data-ch=q] .vsl-col', 3);
await app.mouse.click(pt.x, pt.y);
const sq = await app.evaluate(() => ({ now: window.sgPlayer.P.soundNow(), last: window.sgPlayer.P.lastSound, v: window.sgPlayer.P.earVol().vols.q, act: !!document.querySelector('#first .vsl[data-ch=q].act'),
  lv: document.querySelector('#first .vsl[data-ch=q] .vsl-lv').textContent }));
ok(sq.now && sq.now.ch === 'q' && sq.now.n === 1 && sq.last === 'sample-q' && sq.v === 0.04 && sq.act && sq.lv === '3 из 12', 'П41: нажат «Тихий» на уровне 3 — звучит его образец (число), громкость 0,04: ' + JSON.stringify(sq));
await app.waitForFunction(() => { const s = window.sgPlayer.P.soundNow(); return s && s.ch === 'q' && s.n >= 2; }, null, { timeout: 4000 });
ok(true, 'П41: отпущен — образец «Тихого» повторяется');
pt = await volAt('#first .vsl[data-ch=t] .vsl-col', 8);
const pt2 = await volAt('#first .vsl[data-ch=t] .vsl-col', 10);
await app.mouse.move(pt.x, pt.y); await app.mouse.down(); await app.mouse.move(pt2.x, pt2.y, { steps: 4 }); await app.mouse.up();
const stt = await app.evaluate(() => ({ now: window.sgPlayer.P.soundNow(), v: window.sgPlayer.P.earVol().vols, act: [...document.querySelectorAll('#first .vsl.act')].map((e) => e.getAttribute('data-ch')).join('') }));
ok(stt.now && stt.now.ch === 't' && stt.v.t === 0.5 && stt.v.q === 0.04 && stt.act === 't', 'П41: «Текст» протянут с 8 до 10 — звучит он, «Тихий» замолчал: ' + JSON.stringify(stt));
pt = await volAt('#first .vsl[data-ch=n] .vsl-col', 12);
await app.mouse.click(pt.x, pt.y);
ok(await app.evaluate(() => window.sgPlayer.P.soundNow().ch === 'n' && window.sgPlayer.P.lastSound === 'sample-n' && window.sgPlayer.P.earVol().vols.n === 1), 'П41: «Уведомления» на 12 — звучит сигнал уведомления, полная громкость');
await app.screenshot({ path: `${shots}/app-1a3-sound.png` });
await app.locator('#sndv-done').click();
const ev = await app.evaluate(() => ({ e: window.sgPlayer.P.earVol(), now: window.sgPlayer.P.soundNow() }));
ok(ev.e.ear === 'l' && ev.e.vols.q === 0.04 && ev.e.vols.t === 0.5 && ev.e.vols.n === 1 && ev.now === null, 'П41: «ГОТОВО» — громкости сохранены, образец замолчал: ' + JSON.stringify(ev));
ok(await app.locator('#first [data-kbd=own]').count() === 1 && await app.locator('#first [data-kbd=sys]').count() === 1, 'первый вход: выбор клавиатуры — приложения или телефона');
await app.screenshot({ path: `${shots}/app-1b2-kbd-choice.png` });
await app.locator('#first [data-kbd=own]').click();
ok(await app.locator('#first .swatch.on[data-color=pink]').count() === 1 && await app.locator('#first .swatch').count() === 9, 'выбор цвета: заданный отмечен, все 9 цветов');
await app.locator('#first .swatch[data-color=blue]').click();
await app.screenshot({ path: `${shots}/app-1c-color.png` });
await app.locator('#first-done').click();
ok(await app.locator('#first.on').count() === 0 && await cssVar('--text') === '#4fd2ff' && (await cssVar('--bg')) !== '#030803', 'выбран голубой: весь интерфейс голубой (' + await cssVar('--bg') + ')');
await app.locator('#bar-color').click();
await app.locator('#dlg.on .swatch[data-color=violet]').click();
await app.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim() === '#b58cff', null, { timeout: 3000 }).catch(() => {});
ok(await cssVar('--text') === '#b58cff', 'кнопка ◐ («в любое время»): фиолетовый');
ok(await app.locator('#tab-data .profile').count() === 0 && !/МУЛЬТИПАСПОРТ|Допуск/.test(await app.locator('#tab-data').textContent()), 'В5: над списком файлов плашки профиля нет');
await app.locator('#bar-name').click();
{ const d = app.locator('#dlg.on .dlg-text'), acc = await app.evaluate(() => window.sgPlayer.P.acc()), t = await d.textContent();   // всё, что было на плашке, — в окне: должность и записи профиля
  ok(await d.locator('.badge-qr canvas, .badge-qr svg, .badge-qr img').count() === 1 && t.includes(acc.name) && (!acc.profession || (await d.locator('.badge-prof').textContent()) === acc.profession) && /Допуск/.test(t) && /Процедуры: 101, 102/.test(t), 'В5: нажатие на имя — QR, имя, должность и досье: ' + t.replace(/\s+/g, ' ').slice(0, 90)); }
await app.locator('#dlg .dlg-btns .btn').last().click();
await app.locator('#dlg.on').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
ok(await app.locator('.item.folder', { hasText: 'Схемы' }).count() === 1 && await app.locator('.item', { hasText: 'План отсека' }).count() === 0, 'на верхнем уровне — папка «Схемы»');
ok(await app.locator('.item.folder', { hasText: 'Находки' }).count() === 0, 'папки без открытых блоков не видно');
ok((await app.locator('.item.folder', { hasText: 'Схемы' }).locator('.new').textContent()) === 'НОВОЕ 1', 'у папки счётчик новых');
ok(await app.locator('.item', { hasText: 'Журнал планшета' }).count() === 0, 'закрытый блок не виден');
ok(await app.locator('.item', { hasText: 'Данные второй главы' }).count() === 0, 'блок второй главы не виден');
await app.waitForTimeout(1600);
ok(await app.locator('#glitch.on').count() === 0, 'эффект перехода исчезает');
await app.screenshot({ path: `${shots}/app-2-data.png` });
// П37 (К3; Т44-2 в — П-115; 06, 532): нижнее меню — 5 вкладок с пиксельными иконками (по умолчанию — иконки, Т54-18 а), разделы — полосой сверху
{
  const m = await app.evaluate(() => [...document.querySelectorAll('#menu button')].map((b) => ({ g: b.dataset.top, hid: b.hidden, on: b.classList.contains('on'),
    w: Math.round(b.getBoundingClientRect().width), svg: !!b.querySelector('.mi svg path'), mi: getComputedStyle(b.querySelector('.mi')).display, ml: getComputedStyle(b.querySelector('.ml')).display })));
  ok(m.map((x) => x.g).join(' ') === 'dok zdn svz inv kod', 'П37: в меню 5 вкладок ДОК ЗДН СВЗ ИНВ КОД: ' + m.map((x) => x.g).join(' '));
  const vis = m.filter((x) => !x.hid);
  ok(vis.length >= 4 && vis.every((x) => x.svg && x.mi !== 'none' && x.ml === 'none') && m[0].on, 'П37: видны ' + vis.map((x) => x.g).join(' ') + ' — иконки (без букв), горит ДОК');
  ok(Math.max(...vis.map((x) => x.w)) - Math.min(...vis.map((x) => x.w)) <= 1, 'П37: вкладки одной ширины: ' + vis.map((x) => x.w).join(' '));
  // П39 (К3-б; П-120, П-121): разделы вкладки — экран-меню; над разделом — строка пути #secbar
  const st = await app.evaluate(() => ({ tabs: document.getElementById('tabs').hidden, bar: document.getElementById('secbar').hidden,
    path: document.querySelector('#secbar .path') ? document.querySelector('#secbar .path').textContent : '',
    sec: [...document.querySelectorAll('#tabs button:not([hidden])')].filter((b) => window.sgPlayer.P.groupOf(b.dataset.tab) === 'dok').map((b) => b.dataset.tab) }));
  ok(st.tabs && st.sec.join(' ') === 'data notes' && !st.bar && st.path === 'ДОК / ФАЙЛЫ', 'П39: полосы разделов нет, над ФАЙЛАМИ — путь «' + st.path + '» (разделы ДОК — ' + st.sec.join(' ') + ')');
  const tri = await app.evaluate(() => document.getElementById('bar-alert').dataset.kind);
  ok(tri === 'green', 'П37 (Т51-2 б): несюжетный блок «НОВОЕ» — треугольник «!» зелёный: ' + tri);
  // Т56-3 б: открытая вкладка — квадратик залит цветом приложения, иконка чёрная
  const on = await app.evaluate(() => { const b = document.querySelector('#menu button.on'), mi = b.querySelector('.mi');
    return { g: b.dataset.top, bg: getComputedStyle(mi).backgroundColor, accent: getComputedStyle(b).color, fill: getComputedStyle(mi.querySelector('svg')).fill, off: getComputedStyle(document.querySelector('#menu button:not(.on):not([hidden]) .mi')).backgroundColor }; });
  ok(on.g === 'dok' && on.bg === on.accent && on.fill === 'rgb(0, 0, 0)' && on.off === 'rgb(0, 0, 0)', 'П39 (Т56-3 б): открытая вкладка — квадратик залит, иконка чёрная: ' + JSON.stringify(on));
  // ДОК — экран-меню: сетка шириной 3, иконка и название, новое — точкой
  await app.locator('#menu button[data-top=dok]').click();
  const mn = await app.evaluate(() => { const box = document.getElementById('tab-menu'), grid = box.querySelector('.sec-grid');
    return { on: box.classList.contains('on'), title: box.querySelector('.sec-title').textContent, cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
      secs: [...box.querySelectorAll('.sec')].map((b) => b.dataset.sec + ':' + b.querySelector('.ml').textContent + ':' + !!b.querySelector('.mi svg path') + ':' + !!b.querySelector('.sec-dot')),
      bar: document.getElementById('secbar').hidden, data: document.getElementById('tab-data').classList.contains('on') }; });
  ok(mn.on && !mn.data && mn.bar && mn.title === 'ДОК' && mn.cols === 3 && mn.secs.join(' ') === 'data:ФАЙЛЫ:true:true notes:ЗАМЕТКИ:true:false',
    'П39 (П-120, Т57-3 в): ДОК — экран-меню, сетка 3, иконки, новое — точкой: ' + JSON.stringify(mn));
  await app.screenshot({ path: `${shots}/app-2e-secmenu.png` });
  await app.locator('#tab-menu .sec[data-sec=notes]').click();
  ok(await app.locator('#tab-notes.on').count() === 1 && (await app.locator('#secbar .path').textContent()) === 'ДОК / ЗАМЕТКИ', 'П39: раздел из меню, путь «ДОК / ЗАМЕТКИ»');
  await app.locator('#secbar .up').click();
  ok(await app.locator('#tab-menu.on').count() === 1, 'П39: «‹» — к экрану-меню вкладки');
  await app.locator('#tab-menu .sec[data-sec=notes]').click();
  await app.locator('#secbar .path button', { hasText: 'ДОК' }).click();
  ok(await app.locator('#tab-menu.on').count() === 1, 'П39: имя вкладки в пути — к экрану-меню');
  // вкладка с одним разделом — сразу раздел (Т57-1 в)
  await app.locator('#menu button[data-top=kod]').click();
  ok(await app.locator('#tab-code.on').count() === 1 && await app.evaluate(() => document.getElementById('secbar').hidden), 'П39 (Т57-1 в): КОД — сразу раздел, без меню и пути');
  // П46 (Т69-2 а): общий скан QR — кнопкой «СКАНИРОВАТЬ QR» во вкладке КОД (открыть и уйти — одним шагом, ошибка 39)
  const cs = await app.evaluate(() => { document.getElementById('code-scan').click();
    const r = { on: document.getElementById('scanlay').classList.contains('on'), title: document.getElementById('scanlay-title').textContent, tab: !!document.getElementById('tab-scan') };
    window.sgPlayer.P.closeTop(); return r; });
  ok(cs.on && cs.title === 'СКАНЕР' && !cs.tab, 'П46 (Т69-2 а): КОД → «СКАНИРОВАТЬ QR» — сканер поверх; раздела «СКАНЕР» нет: ' + JSON.stringify(cs));
  await app.locator('#bar-alert').click();
  ok(await waitFor(async () => (await app.locator('#tab-data.on').count()) === 1 && (await app.locator('#menu button[data-top=dok].on').count()) === 1), 'П37: нажатие на зелёный «!» — «Файлы» (ДОК)');
  const gf = await app.evaluate(() => { const b = window.sgPlayer.P.lastNewPlain(); return { want: b ? window.SG.folderPath(b.section).join('/') : '-', got: window.sgPlayer.folder().join('/'), path: document.querySelector('#secbar .path').textContent }; });
  ok(gf.want !== '-' && gf.want !== '' && gf.got === gf.want && gf.path === 'ДОК / ФАЙЛЫ / ' + gf.want.split('/').join(' / '), 'П39 (Т56-1 б): зелёный «!» — в папку последнего нового блока: ' + JSON.stringify(gf));
  await app.locator('#secbar .path button', { hasText: 'ФАЙЛЫ' }).click();
  await goTab(app, 'tasks');
  ok(await app.locator('#tab-tasks .zdn-top .zdn-new').count() === 1 && await app.locator('#tab-tasks .zdn-top .zdn-done').count() === 1 && await app.evaluate(() => document.getElementById('secbar').hidden),
    'П37: ЗДН — «Новые файлы» и «Выполненное», строки пути нет');
  await app.locator('#tab-tasks .zdn-done').click();
  ok(/ВЫПОЛНЕННЫХ ЗАДАНИЙ НЕТ/.test(await app.locator('#tab-tasks').textContent()) && (await app.locator('#tab-tasks .crumbs .path').textContent()) === 'ВЫПОЛНЕННОЕ', 'П37: «Выполненное» — пусто (задания — К6)');
  await app.locator('#menu button[data-top=zdn]').click();
  ok(await app.locator('#tab-tasks .zdn-top').count() === 1, 'П37: ЗДН ещё раз — к началу');
  await app.screenshot({ path: `${shots}/app-2c-menu-zdn.png` });
  // классика — в настройках игрока (код 0000)
  await goTab(app, 'code');
  await type('0000', 'main');
  await app.locator('#setwin.on [data-set=menu] [data-v=classic]').click();
  ok(await waitFor(async () => (await app.locator('#setwin.on [data-set=menu] [data-v=classic].on').count()) === 1), 'П37: в настройках — «Нижнее меню: ИКОНКИ / КЛАССИКА»');
  const cl = await app.evaluate(() => [...document.querySelectorAll('#menu button:not([hidden])')].map((b) => getComputedStyle(b.querySelector('.mi')).display + ':' + (getComputedStyle(b.querySelector('.ml')).display !== 'none' ? b.querySelector('.ml').textContent : '')));
  ok(cl.every((x) => /^none:[А-Я]{3}$/.test(x)) && cl.includes('none:КОД'), 'П37: «классика» — три буквы без иконок: ' + cl.join(' '));
  await app.screenshot({ path: `${shots}/app-2h-settings.png` });
  await app.locator('#setwin-close').click();
  await app.screenshot({ path: `${shots}/app-2d-menu-classic.png` });
  const clOn = await app.evaluate(() => { const b = document.querySelector('#menu.classic button.on'); const cs = b && getComputedStyle(b);
    return cs ? { bg: cs.backgroundColor, fg: cs.color, acc: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() } : null; });
  ok(clOn && clOn.fg === 'rgb(0, 0, 0)' && clOn.bg !== 'rgba(0, 0, 0, 0)', 'П40 (Т59-5 б): и в «классике» открытая вкладка залита цветом приложения, буквы чёрные: ' + JSON.stringify(clOn));
  await goTab(app, 'code');
  await type('0000', 'main');
  await app.locator('#setwin.on [data-set=menu] [data-v=icons]').click();
  // П39 (Т57-2 б): вид разделов — своя настройка; «классика» — строками, папки ФАЙЛОВ — тем же путём (Т57-4 а)
  await app.locator('#setwin.on [data-set=sec] [data-v=classic]').click();
  ok(await waitFor(async () => (await app.locator('#setwin.on [data-set=sec] [data-v=classic].on').count()) === 1), 'П39: в настройках — «Разделы вкладок: ИКОНКИ / КЛАССИКА»');
  await app.locator('#setwin-close').click();
  await app.locator('#menu button[data-top=dok]').click();
  const cm = await app.evaluate(() => ({ rows: [...document.querySelectorAll('#tab-menu .sec-list .sec.item.folder')].map((b) => b.dataset.sec + ':' + b.querySelector('.t').textContent),
    grid: document.querySelectorAll('#tab-menu .sec-grid').length, menuClassic: document.getElementById('menu').classList.contains('classic') }));
  ok(cm.rows.join(' ') === 'data:ФАЙЛЫ notes:ЗАМЕТКИ' && !cm.grid && !cm.menuClassic, 'П39: «классика» разделов — строками, нижнее меню — по-прежнему иконки: ' + JSON.stringify(cm));
  await app.screenshot({ path: `${shots}/app-2f-secmenu-classic.png` });
  await app.locator('#tab-menu .sec[data-sec=data]').click();
  await app.locator('.item.folder', { hasText: 'Схемы' }).click();
  ok((await app.locator('#secbar .path').textContent()) === 'ДОК / ФАЙЛЫ / Схемы' && await app.locator('#tab-data .crumbs').count() === 0, 'П39 (Т57-4 а): папка — следующим уровнем пути «ДОК / ФАЙЛЫ / Схемы»');
  await app.locator('#secbar .up').click();
  ok((await app.locator('#secbar .path').textContent()) === 'ДОК / ФАЙЛЫ', 'П39: «‹» из папки — к ФАЙЛАМ');
  await app.locator('#secbar .up').click();
  ok(await app.locator('#tab-menu.on .sec-list').count() === 1, 'П39: «‹» из ФАЙЛОВ — к меню ДОК');
  // П46 (К4-а; 06, 832, 834, 835; Т69-1 а): ИНВ — предметы: три основных → радио → остальные → «Настройка» (последняя, серая)
  await goTab(app, 'code');
  await type('0000', 'main');
  ok(await app.locator('#setwin.on [data-set=out]').count() === 0, 'П46 (06, 834 (5)): в настройках нет строки «Отдельные вкладки»');
  await app.locator('#setwin.on [data-set=sec] [data-v=icons]').click();
  await app.locator('#setwin-close').click();
  await app.locator('#menu button[data-top=inv]').click();
  const iv = await app.evaluate(() => ({ secs: [...document.querySelectorAll('#tab-menu.on .sec')].map((b) => b.dataset.sec), keys: window.sgPlayer.P.invItems(),
    labels: [...document.querySelectorAll('#tab-menu.on .sec .ml')].map((b) => b.textContent), cfg: document.querySelector('#tab-menu .sec[data-sec=cfg]').className,
    svg: [...document.querySelectorAll('#tab-menu.on .sec')].every((b) => !!b.querySelector('.mi svg path')), bar: document.getElementById('secbar').hidden }));
  ok(iv.secs.slice(0, 3).join(' ') === 'look use spec' && iv.secs[iv.secs.length - 1] === 'cfg' && iv.secs.join() === iv.keys.join() && iv.svg && iv.bar &&
    iv.labels.slice(0, 3).join(' ') === 'ОСМОТРЕТЬ ИСПОЛЬЗОВАТЬ ОСОБОЕ' && /inv-cfg-item/.test(iv.cfg) && !iv.secs.includes('scan') && !iv.secs.includes('apps'),
    'П46: ИНВ — «осмотреть», «использовать», «особое» … «Настройка» последней, без разделов: ' + JSON.stringify(iv));
  await app.screenshot({ path: `${shots}/app-2g-inv.png` });
  // основной предмет — сканер с названием сверху (открыть и уйти — одним шагом)
  const lk = await app.evaluate(() => { document.querySelector('#tab-menu .sec[data-sec=look]').click();
    const r = { on: document.getElementById('scanlay').classList.contains('on'), title: document.getElementById('scanlay-title').textContent }; window.sgPlayer.P.closeTop(); return r; });
  ok(lk.on && lk.title === 'ОСМОТРЕТЬ', 'П46 (06, 177): «осмотреть» — сканер QR с названием сверху: ' + JSON.stringify(lk));
  // «Настройка»: короткое нажатие — ничего; долгое (2 с) — галочки у всех, по умолчанию сняты
  const hold = (ms) => app.evaluate((ms) => new Promise((res) => { const el = document.querySelector('#tab-menu .sec[data-sec=cfg]');
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); const w = el.classList.contains('hold');
    setTimeout(() => { const e2 = document.querySelector('#tab-menu .sec[data-sec=cfg]'); e2.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); res(w); }, ms); }), ms);
  const fillOn = await hold(600);
  ok(fillOn && !(await app.evaluate(() => window.sgPlayer.P.invCfg())), 'П46 (834 (2)): «Настройка» — заливка, пока держишь; отпустил раньше 2 с — режима нет');
  await hold(2300);
  const cf = await app.evaluate(() => ({ on: window.sgPlayer.P.invCfg(), boxes: document.querySelectorAll('#tab-menu .pin-box').length, checked: document.querySelectorAll('#tab-menu .pin-box.on').length,
    n: document.querySelectorAll('#tab-menu .sec').length }));
  ok(cf.on && cf.boxes === cf.n - 1 && cf.checked === 0, 'П46 (834 (3)): долгое нажатие 2 с — галочки у всех предметов, сняты: ' + JSON.stringify(cf));
  await app.screenshot({ path: `${shots}/app-2g-inv-cfg.png` });
  await app.locator('#tab-menu .sec[data-sec=use]').click();
  await app.locator('#tab-menu .sec[data-sec=look]').click();
  const pn = await app.evaluate(() => ({ top: [...document.querySelectorAll('#menu button:not([hidden])')].map((b) => b.dataset.top), pins: window.sgPlayer.P.pins(),
    scan: document.getElementById('scanlay').classList.contains('on'), svg: !!document.querySelector('#menu button[data-top=pin-look] .mi svg path') }));
  ok(pn.top.slice(-3).join(' ') === 'kod pin-use pin-look' && !pn.scan && pn.svg && pn.pins.join() === 'use,look',
    'П46 (834 (3)): отмеченные — сразу вкладками справа от КОД, по порядку отметки (П56, Т71-4 б); в режиме нажатие — галочка, не сканер: ' + JSON.stringify(pn));
  await app.locator('#tab-menu .sec[data-sec=use]').click();
  ok(await app.evaluate(() => window.sgPlayer.P.pins().join() === 'look' && !document.querySelector('#menu button[data-top=pin-use]')), 'П46: сняли галочку — вкладки нет');
  await app.locator('#menu button[data-top=dok]').click();
  ok(await app.evaluate(() => !window.sgPlayer.P.invCfg()), 'П46 (834 (4)): переход на другую вкладку — выход из «Настройки»');
  const pt = await app.evaluate(() => { document.querySelector('#menu button[data-top=pin-look]').click();
    const r = { on: document.getElementById('scanlay').classList.contains('on'), title: document.getElementById('scanlay-title').textContent }; window.sgPlayer.P.closeTop(); return r; });
  ok(pt.on && pt.title === 'ОСМОТРЕТЬ', 'П46: закреплённая вкладка — сразу предмет: ' + JSON.stringify(pt));
  await app.locator('#menu button[data-top=inv]').click();
  await hold(2300);
  await app.locator('#tab-menu .sec[data-sec=look]').click();
  await hold(2300);
  ok(await app.evaluate(() => !window.sgPlayer.P.invCfg() && !window.sgPlayer.P.pins().length && !document.querySelector('#menu button[data-top^=pin]')), 'П46 (834 (4)): снова долгое нажатие — выход; галочки сняты — вкладок нет');
  // П46 (06, 177; Т69-5 а; 833; 836): основные предметы и коды, отметка публикации, планшет
  const bt = await app.evaluate(() => { const SG = window.SG;
    const g = SG.normalize({ masterCode: 'MASTER1', accounts: [{ id: 'a1', name: 'Первый', login: 'A1' }], chapters: [{ name: 'Пролог' }, { name: 'Глава 1', code: 'G1' }, { name: 'Глава 2' }],
      codes: [{ code: 'LAMP', app: 'look', answer: 'смотрит' }, { code: 'LAMP', answer: 'общий' }, { code: 'DOOR', answer: 'дверь' }],
      blocks: [{ id: 'f1', title: 'Ф1', story: true, start: true, pub: 'now' }, { id: 'f2', story: true, start: true, pub: 'x' }, { id: 'f3', story: true, start: true, pub: 'no' },
        { id: 'm1', story: true, mOf: 'f1', pub: 'now' }, { id: 't1', story: true, start: true, garble: 3 }, { id: 'n1', start: true, garble: 3 }] });
    const st = (ch) => ({ account: 'a1', chapter: ch, vars: {}, unlocked: [], received: [] });
    const k = (code, app) => { const r = SG.resolveCode(g, st(1), code, app); return r.kind + (r.code ? ':' + r.code.answer : ''); };
    const vis = (ch) => SG.visibleBlocks(g, st(ch)).map((b) => b.id).join(), tab = (ch) => SG.tabletBlocks(g, st(ch)).map((b) => b.id).join();
    return { codes: [k('LAMP', 'look'), k('LAMP', 'use'), k('LAMP', ''), k('DOOR', 'spec'), k('MASTER1', 'look'), k('G1', 'look')].join(' '),
      prob: SG.problems(g, {}).some((x) => /прибор удалён/.test(x.text)), pub: g.blocks.map((b) => b.pub).join(','), vis1: vis(1), tab1: tab(1), vis3: vis(3), tab3: tab(3) };
  });
  ok(bt.codes === 'code:смотрит code:общий code:общий code:дверь wrong wrong' && !bt.prob,
    'П46 (06, 177): код с прибором «осмотреть» — только у него, общий — у любого из трёх; мастерский и главы — только в КОД: ' + bt.codes);
  ok(bt.pub === 'now,,no,,,', 'П46 (06, 833; twine2/05, 26): pub — «»/now/no, иное и у «М» — «»: ' + bt.pub);
  ok(bt.vis1 === 'f1,f2,f3,m1,n1' && bt.tab1 === 't1' && bt.vis3 === 'f1,f2,f3,m1,t1,n1' && bt.tab3 === '',
    'П46 (06, 836): искажённый сюжетный файл — не в «Документах», в ИНВ планшетом; расшифрован — в «Документах»: ' + JSON.stringify(bt));
  // П40 (06, 791): код настроек один у всех (0000), во всех главах; свои коды и settingsCodeTo (П39) не действуют — подсказка в «Проверке»
  const sc = await app.evaluate(() => { const SG = window.SG;
    const g = SG.normalize({ settingsCode: '0000', settingsCodeTo: 1, accounts: [{ id: 'a1', name: 'Первый', login: 'A1', settingsCode: '1111' }, { id: 'a2', name: 'Второй', login: 'A2', settingsCode: '2222' }],
      chapters: [{ name: 'Пролог' }, { name: 'Глава 1', code: 'G1' }], codes: [{ code: '2222', note: 'дверь' }] });
    const k = (code, acc, ch) => SG.resolveCode(g, { account: acc, chapter: ch, vars: {}, unlocked: [], received: [] }, code).kind;
    const pr = SG.problems ? SG.problems(g, {}) : [];
    return { r: [k('0000', 'a1', 1), k('0000', 'a1', 2), k('0000', 'a2', 2), k('1111', 'a1', 1), k('1111', 'a1', 2)].join(' '),
      table: SG.allCodes ? SG.allCodes(g).filter((x) => x.kind === 'settings').map((x) => x.code).join(',') : '?',
      dup: pr.some((x) => x.level === 'error' && /2222/.test(x.text) && /настроек/.test(x.text)), hint: pr.some((x) => x.level === 'warn' && /не действуют/.test(x.text)),
      none: SG.problems(SG.normalize({ settingsCode: '0000' }), {}).some((x) => /не действуют/.test(x.text)) };
  });
  ok(sc.r === 'settings settings settings wrong wrong', 'П40 (06, 791): 0000 — у всех во всех главах, свои коды не действуют: ' + sc.r);
  ok(sc.table === '0000' && !sc.dup && sc.hint && !sc.none, 'П40: в таблице кодов — один код настроек; подсказка о своих кодах: ' + JSON.stringify(sc));
  // «Функции» — коды с названием (funcTitle), доступные персонажу: пароль и голосовая команда
  const fx = await app.evaluate(() => { const g = window.sgPlayer.game(); g.codes.forEach((c, i) => { c.funcTitle = 'Функция ' + (i + 1); });
    return window.SG.funcsFor(g, window.sgPlayer.P.flatState()).length; });
  await goTab(app, 'code');
  await type('0000', 'main');
  const fr = await app.evaluate(() => [...document.querySelectorAll('#setwin.on .perm.func')].map((r) => r.querySelector('b').textContent + ' — ' + r.querySelector('small').textContent));
  ok(fx > 0 && fr.length === fx && fr.every((x) => /^Функция \d+ — (пароль|голосом)/.test(x)), 'П39 (06, 178): «Функции» — доступные пароли и голосовые команды (' + fx + '): ' + fr.slice(0, 2).join(' | '));
  await app.screenshot({ path: `${shots}/app-2i-settings-funcs.png`, fullPage: true });
  await app.locator('#setwin-close').click();
  await app.evaluate(() => window.sgPlayer.game().codes.forEach((c) => { c.funcTitle = ''; }));
  // П40 (06, 544, 540 (4), 179): в настройках — «Правила» (общие и личные), наушник, проверка звука, фильтр «голос»
  await app.evaluate(() => { const P = window.sgPlayer.P; window.sgPlayer.game().rulesText = 'Правило игры\nвторая строка'; P.acc().rulesText = 'Личное правило'; });
  await goTab(app, 'code');
  await type('0000', 'main');
  const sr = await app.evaluate(() => ({ rules: [...document.querySelectorAll('#setwin.on [data-rules]')].map((b) => b.getAttribute('data-rules') + ':' + b.textContent),
    ear: document.querySelector('#setwin.on [data-set=ear] .btn.on') && document.querySelector('#setwin.on [data-set=ear] .btn.on').getAttribute('data-v'),
    vol: document.querySelector('#setwin.on [data-set=snd] small').textContent, check: !!document.querySelector('#setwin.on #set-sound'),
    vf: document.querySelector('#setwin.on [data-set=vf] .btn.on') && document.querySelector('#setwin.on [data-set=vf] .btn.on').getAttribute('data-v') }));
  ok(sr.rules.join(' ') === 'all:ОБЩИЕ ПРАВИЛА me:ЛИЧНЫЕ ПРАВИЛА' && sr.ear === null && sr.vol === 'Наушник: ЛЕВЫЙ. ТИХИЙ 3, ТЕКСТ 10, УВЕДОМЛ. 12 (из 12).' && sr.check && sr.vf === 'fold',
    'П40, П41: настройки — «Правила», строка «Звук» (наушник и три громкости) с «НАСТРОИТЬ», фильтр «голос» (свёрнуто): ' + JSON.stringify(sr));
  await app.screenshot({ path: `${shots}/app-2j-settings-sound.png`, fullPage: true });
  await app.locator('#setwin.on [data-rules=me]').click();
  ok((await app.locator('#dlg.on .dlg-title').textContent()) === 'ЛИЧНЫЕ ПРАВИЛА' && (await app.locator('#dlg.on .rules-text').textContent()) === 'Личное правило', 'П40 (06, 544): «Личные правила» — текст персонажа');
  await app.locator('#dlg.on .btn', { hasText: 'Закрыть' }).click();
  // П41 (06, 828): «НАСТРОИТЬ» — раздел звука: наушник и те же три ползунка; закрыли окно — образец замолчал
  await app.locator('#setwin.on #set-sound').click();
  await app.locator('#setwin.on .sndv-ear [data-ear=r]').click();
  ok((await app.evaluate(() => window.sgPlayer.P.earVol().ear)) === 'r' && await app.locator('#setwin.on .vsl').count() === 3 && await app.locator('#setwin.on .sndv-ear [data-ear=r].on').count() === 1,
    'П41: раздел «ЗВУК» в настройках — наушник меняется, три ползунка');
  await app.screenshot({ path: `${shots}/app-2k-settings-sound.png`, fullPage: true });
  const ps = await volAt('#setwin.on .vsl[data-ch=t] .vsl-col', 9);
  await app.mouse.click(ps.x, ps.y);
  ok(await app.evaluate(() => window.sgPlayer.P.soundNow().ch === 't' && window.sgPlayer.P.earVol().vols.t === 0.35), 'П41: в настройках «Текст» на 9 — звучит, громкость 0,35');
  await app.locator('#setwin.on #sndv-done').click();
  ok(await app.evaluate(() => window.sgPlayer.P.soundNow() === null) && (await app.locator('#setwin.on [data-set=snd] small').textContent()) === 'Наушник: ПРАВЫЙ. ТИХИЙ 3, ТЕКСТ 9, УВЕДОМЛ. 12 (из 12).',
    'П41: «ГОТОВО» — образец замолчал, назад к настройкам, строка «Звук» обновлена');
  // вышли из окна, не нажав «ГОТОВО», — образец тоже замолкает
  await app.locator('#setwin.on #set-sound').click();
  const ps2 = await volAt('#setwin.on .vsl[data-ch=q] .vsl-col', 3);
  await app.mouse.click(ps2.x, ps2.y);
  await app.evaluate(() => window.sgPlayer.P.closeSettings());   // «Назад» телефона
  await app.waitForFunction(() => window.sgPlayer.P.soundNow() === null, null, { timeout: 4000 });
  ok(true, 'П41: окно настроек убрано на экране звука — образец замолчал');
  await goTab(app, 'code');
  await type('0000', 'main');
  // П41 (К3-г (3); Т44-2 в): порядок чатов — по умолчанию система, общий, персонажи; «по последнему» — сверху чат с последним сообщением
  await app.locator('#setwin.on [data-set=corder] [data-v=last]').click();
  const co = await app.evaluate(() => { const P = window.sgPlayer.P, st = P.state, m = P.mine(); const on = st.chatOrder;
    st.chatOrder = ''; const def = P.chatChannels(); const tgt = def[def.length - 1];
    m.chat.push({ id: 'co1', ch: tgt, at: Date.now(), from: { acc: 'x', name: 'X' }, text: 'т' });
    st.chatOrder = 'last'; const last = P.chatChannels(); st.chatOrder = ''; const back = P.chatChannels(); m.chat.pop(); st.chatOrder = on;
    return { on, def: def.slice(0, 2).join(','), tgt, last: last[0], rest: last.slice(1, 3).join(','), back: back[0] }; });
  ok(co.on === 'last' && await app.locator('#setwin.on [data-set=corder] [data-v=last].on').count() === 1 && co.def === 'sys,all' && co.last === co.tgt && co.rest === 'sys,all' && co.back === 'sys',
    'П41 (К3-г): «Порядок чатов» — по порядку (система, общий, …) или по последнему сообщению: ' + JSON.stringify(co));
  await app.locator('#setwin.on [data-set=corder] [data-v=def]').click();
  await app.locator('#setwin-close').click();
  await app.evaluate(() => { const P = window.sgPlayer.P; window.sgPlayer.game().rulesText = ''; P.acc().rulesText = ''; });
  // П40 (06, 248 [вывод]): голосовой ввод в заметках — отпустил кнопку, надиктованное дописано в конец
  await app.evaluate(() => { const P = window.sgPlayer.P; P.acc().modules.push('dictate'); P.renderModules(); P.setTab('notes'); });
  await app.locator('#tab-notes .btn', { hasText: 'НОВАЯ ЗАМЕТКА' }).click();
  await app.locator('#dlg.on textarea.note-ed').fill('Первая строка');
  const dn = await app.locator('#dlg.on .dict-note').boundingBox();
  await app.mouse.move(dn.x + dn.width / 2, dn.y + dn.height / 2);
  await app.mouse.down();
  ok(await app.locator('#dlg.on .dict-note.on').count() === 1, 'П40: кнопка голосового ввода горит, пока нажата');
  await app.mouse.up();
  await app.locator('#dict-say').fill('надиктовано');
  await app.locator('#dlg.on .btn', { hasText: 'Отправить' }).click();
  await app.waitForFunction(() => /надиктовано/.test(window.sgPlayer.P.mine().notes[0].text), null, { timeout: 3000 }).catch(() => {});
  const ntx = await app.evaluate(() => window.sgPlayer.P.mine().notes.map((n) => n.text).join(' | '));
  ok(ntx.split(' | ')[0] === 'Первая строка\nнадиктовано', 'П40: в заметке — дописано с новой строки: ' + JSON.stringify(ntx));
  await app.evaluate(() => { const P = window.sgPlayer.P, m = P.mine(); m.notes.shift(); P.acc().modules = P.acc().modules.filter((x) => x !== 'dictate'); P.renderModules(); P.save(); P.setTab('code'); });
  // свои иконки из пакета: только квадрат из 0 и 1 (5…16), остальное — по умолчанию
  const ic = await app.evaluate(() => { const g = window.SG.normalize({ menuIcons: { dok: ['10101', '01010', '10101', '01010', '10101'], zdn: ['12', '21'], kod: 'x', 'app-p1': ['10101', '01010', '10101', '01010', '10101'], 'app-p2': 'x', чужое: ['10101', '01010', '10101', '01010', '10101'] } });
    return { keys: Object.keys(g.menuIcons).join(','), dok: window.SG.menuIcon(g, 'dok').length, zdn: window.SG.menuIcon(g, 'zdn').join('') === window.SG.MENU_ICONS.zdn.join('') }; });
  ok(ic.keys === 'dok,app-p1' && ic.dok === 5 && ic.zdn, 'П37: свои иконки — только правильные, неправильные — по умолчанию: ' + JSON.stringify(ic));
  await goTab(app, 'data');
}
await app.locator('.item.folder', { hasText: 'Схемы' }).click();
await app.locator('.item.folder', { hasText: 'Отсек 1' }).click();
ok((await app.locator('.crumbs .path').textContent()) === 'ДОК / ФАЙЛЫ / Схемы / Отсек 1', 'путь папки сверху (П39 — в строке пути вкладки)');
ok(await app.locator('.item', { hasText: 'План отсека' }).count() === 1, 'открытый блок виден во вложенной папке');
await app.screenshot({ path: `${shots}/app-2b-folder.png` });

await app.locator('.item', { hasText: 'План отсека' }).click();
ok(await app.locator('#view.on .media-img img').count() === 1, 'картинка в блоке');
ok((await app.locator('#view-sec').textContent()) === 'Схемы / Отсек 1', 'в блоке виден путь папки');
await app.screenshot({ path: `${shots}/app-3-block.png` });
await app.goBack();
ok(await app.locator('#view.on').count() === 0, 'кнопка «назад» закрывает блок');
ok(await app.locator('.item.folder', { hasText: 'Схемы' }).count() === 0 && await app.locator('.item', { hasText: 'План отсека' }).count() === 1, 'после блока — та же папка');
await app.locator('.crumbs .up').click();
ok((await app.locator('.crumbs .path').textContent()) === 'ДОК / ФАЙЛЫ / Схемы', '«‹» поднимает на уровень выше');
ok(await app.locator('.item.folder', { hasText: 'Отсек 1' }).locator('.new').count() === 0, 'прочитанное снимает «НОВОЕ» с папки');
await app.locator('.crumbs .path button', { hasText: 'ФАЙЛЫ' }).click();
ok((await app.locator('.crumbs .path').textContent()) === 'ДОК / ФАЙЛЫ' && await app.locator('.item.folder', { hasText: 'Схемы' }).count() === 1, 'щелчок по «ФАЙЛЫ» — на верхний уровень');

await goTab(app, 'code');
await type('7777', 'main');
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'КОД ПОКА НЕ АКТИВЕН' }).count() === 1, 'код второй главы раньше времени');
await app.locator('#dlg .btn').click();
await type('4242', 'main');
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'ДОСТУП ОТКРЫТ' }).count() === 1, 'код открыл блок инженеру');
await app.screenshot({ path: `${shots}/app-4-opened.png` });
await app.locator('#dlg-list .item', { hasText: 'Журнал планшета' }).click();
await app.locator('#view.on').waitFor();
ok(await app.locator('#view .aud').count() === 1, 'звук в блоке');
await app.locator('#view .a-play').click();
await app.waitForFunction(() => /^0:0[1-9]/.test(document.querySelector('#view .a-time').textContent), null, { timeout: 8000 }).catch(() => {});
ok(/^0:0[1-9] \/ 0:06$/.test(await app.locator('#view .a-time').textContent()) && (await app.locator('#view .a-play').textContent()) === '❚❚',
  'звук играет: ' + await app.locator('#view .a-time').textContent());
await app.screenshot({ path: `${shots}/app-5-audio.png` });
await app.locator('#view-back').click();
ok(await app.locator('#tab-data .item', { hasText: 'Журнал планшета' }).count() === 1, 'блок появился в данных');

await type('4242', 'main');
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'ДАННЫЕ УЖЕ ПОЛУЧЕНЫ' }).count() === 1, 'повторный ввод кода');
await app.locator('#dlg .btn').click();

// своя клавиатура (П-54): «ABC» у поля кода — буквы и знаки в стиле игры, системная не открывается
await app.locator('[data-pad=main] .kb').click();
ok(await app.locator('[data-pad=main] .kbd').isVisible() && !(await app.locator('[data-pad=main] .pad').isVisible()), '«ABC»: своя клавиатура вместо цифр');
ok(await app.locator('[data-pad=main] input').getAttribute('inputmode') === 'none', 'системная клавиатура не открывается');
ok(await app.locator('[data-pad=main] .kbd .k[data-k=q]').textContent() === 'Q', 'в поле кода — заглавные буквы');
await app.screenshot({ path: `${shots}/app-4b-kbd.png` });
await app.locator('[data-pad=main] .kbd .k[data-k="123"]').click();
for (let i = 0; i < 4; i++) await app.locator('[data-pad=main] .kbd .k[data-k="0"]').click();
ok(await app.locator('[data-pad=main] .kbd .k.dn[data-k="0"]').count() === 1, 'П15: нажатая цифра на клавиатуре с буквами подсвечена');
await app.locator('[data-pad=main] .kbd .k[data-k="⏎"]').click();
ok(await waitFor(async () => (await app.locator('#setwin.on .tab-title', { hasText: 'НАСТРОЙКИ' }).count()) === 1), 'код 0000 набран своей клавиатурой');
await app.locator('#setwin.on [data-set=kbd] [data-v=sys]').click();
ok(await app.evaluate(() => window.sgPlayer.state().kbd) === 'sys' && await app.locator('#setwin.on [data-set=kbd] [data-v=sys].on').count() === 1, 'настройки (код 0000): клавиатура телефона');
await app.locator('#setwin.on [data-set=kbd] [data-v=own]').click();
ok(await app.evaluate(() => window.sgPlayer.state().kbd) === 'own', 'и обратно — клавиатура приложения');
await app.locator('#setwin-close').click();
await app.locator('[data-pad=main] .kb').click();
ok(await app.locator('[data-pad=main] .pad').isVisible(), '«123» — снова цифры');
// заметка своей клавиатурой: заглавная в начале, ё — долгим нажатием «е»
await goTab(app, 'notes');
await app.locator('#tab-notes .btn', { hasText: 'НОВАЯ ЗАМЕТКА' }).click();
const nk = app.locator('#dlg.on .kbd');
await nk.waitFor();
for (const k of ['п', 'р', 'и']) await nk.locator(`.k[data-k="${k}"]`).click();
await nk.locator('.k[data-k="␣"]').click();
const eKey = nk.locator('.k[data-k="е"]');
const eb = await eKey.boundingBox();
await app.mouse.move(eb.x + eb.width / 2, eb.y + eb.height / 2);
await app.mouse.down(); await app.waitForTimeout(600); await app.mouse.up();
await nk.locator('.k[data-k="ж"]').click();
ok(await app.locator('#dlg.on textarea').inputValue() === 'При ёж', 'заметка набрана своей клавиатурой: «' + await app.locator('#dlg.on textarea').inputValue() + '»');
await app.screenshot({ path: `${shots}/app-4c-note-kbd.png` });
await app.locator('#dlg .btn', { hasText: 'Готово' }).click();
await app.locator('#tab-notes .item', { hasText: 'При ёж' }).waitFor({ timeout: 3000 }).catch(() => {});
ok(await app.locator('#tab-notes .item', { hasText: 'При ёж' }).count() === 1, 'заметка сохранена');
await goTab(app, 'code');

// перезагрузка — аккаунт и открытое сохраняются
await app.reload();
await app.locator('#scr-main.on').waitFor();
ok(await app.locator('.item', { hasText: 'Журнал планшета' }).count() === 1, 'после перезагрузки аккаунт и данные на месте');

// П-45: приёма SSTV на телефоне нет — даже если в старом пакете функция включена
ok(!(await hasTab(app, 'sstv')), 'вкладки «СИГНАЛ» нет (П-45)');
ok(await app.evaluate(() => { const g = window.sgPlayer.game(); const a = g.accounts.find((x) => x.name === 'Инженер Тест'); a.modules.push('sstv'); return window.SG.moduleState(g, a, 1, {}, 'sstv'); }) === 'hidden', 'старый пакет с «Приёмом сигналов»: функция скрыта');
// старый WebView: оттенки цветов — переменными (без color-mix), запасные отступы без gap
const css = readFileSync(resolve(root, 'src/player/player.css'), 'utf8');
ok(!/color-mix|inset:/.test(css), 'в стилях нет color-mix и inset (их не знает старый WebView)');
ok(await app.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-30').trim().startsWith('rgba(')), 'оттенки цветов главы заданы переменными');
await app.evaluate(() => document.documentElement.classList.add('nogap'));
await app.screenshot({ path: `${shots}/app-9-nogap.png` });
const gapM = await app.evaluate(() => { const b = document.querySelector('#bar .bar-r > * + *') || document.querySelector('.item > * + *'); return b ? getComputedStyle(b).marginLeft : ''; });
ok(gapM && gapM !== '0px', 'без gap у flex: отступы полями (' + gapM + ')');
await app.evaluate(() => document.documentElement.classList.remove('nogap'));

// мастер: сменить аккаунт
await goTab(app, 'code');
await type('9999', 'main');
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'РЕЖИМ МАСТЕРА' }).count() === 1, 'мастерский код открывает режим мастера');
await app.screenshot({ path: `${shots}/app-6-master.png` });
await app.evaluate(() => { window.sgPlayer.game().rulesText = 'Общее правило\nвторая строка'; });
await app.locator('#dlg .btn', { hasText: 'Сменить аккаунт' }).click();
await app.locator('#scr-login.on').waitFor();
await type('222222');
await app.locator('#scr-main.on').waitFor();
ok((await app.locator('#bar-name').textContent()) === 'Медик Тест', 'вход в аккаунт медика');
// П41 (Т61-5 б): на экране ожидания — «ПРАВИЛА» внизу, только общие
await app.locator('#wait.on #wait-rules:not([hidden])').waitFor();
const wb = await app.evaluate(() => { const g = document.getElementById('wait-go').getBoundingClientRect(), r = document.getElementById('wait-rules').getBoundingClientRect(); return r.top > g.bottom && r.bottom <= innerHeight; });
await app.locator('#wait-rules').click();
ok(wb && (await app.locator('#dlg.on .dlg-title').textContent()) === 'ОБЩИЕ ПРАВИЛА' && (await app.locator('#dlg.on .rules-text').textContent()) === 'Общее правило\nвторая строка',
  'П41 (Т61-5 б): «ПРАВИЛА» внизу экрана ожидания — окно с общими правилами');
await app.screenshot({ path: `${shots}/app-1a1-wait-rules.png` });
await app.locator('#dlg.on .btn', { hasText: 'Закрыть' }).click();
ok(await app.locator('#wait.on').count() === 1, 'П41: правила закрыты — снова экран ожидания');
await app.evaluate(() => { window.sgPlayer.game().rulesText = ''; });
await app.locator('#wait-go').click();
await app.locator('#first.on').waitFor();
await app.locator('#first .perm[data-perm=cam].ok').waitFor({ timeout: 5000 });
await app.locator('#first-go').click();
await app.locator('#first [data-ear=b]').click();
await app.locator('#first-ear-go').click();
await app.locator('#first .sndv-row').waitFor();
await app.locator('#sndv-done').click();
const mv = await app.evaluate(() => window.sgPlayer.P.earVol().vols);
ok(mv.q === 0.12 && mv.t === 0.12 && mv.n === 0.12, 'П41: медик — свои ползунки на этом телефоне, сразу «ГОТОВО» — все на середине: ' + JSON.stringify(mv));
await app.locator('#first [data-kbd=own]').click();
ok(await app.locator('#first.on').count() === 0 && await cssVar('--text') === '#33ff66', 'медик: первый вход без выбора цвета, интерфейс главы (зелёный)');
ok(!(await app.locator('#bar-color').isVisible()), 'у медика нет кнопки ◐');

// сканер: QR 4242 у медика — нет доступа + описание повреждения (П46: КОД → «СКАНИРОВАТЬ QR»)
await goTab(app, 'code');
await app.locator('#code-scan').click();
await app.locator('#dlg.on').waitFor({ timeout: 15000 });
ok(await app.locator('#dlg.on .dlg-title', { hasText: 'НЕТ ДОСТУПА' }).count() === 1, 'зелёно-чёрный QR из редактора отсканирован: медику «нет доступа»');
ok(await app.locator('#dlg-list .item', { hasText: 'Повреждённое устройство' }).count() === 1, 'медику открылось описание повреждения');
await app.screenshot({ path: `${shots}/app-7-scan.png` });
await app.locator('#dlg .btn').click();
// П46 (06, 177): тот же общий код — и «осмотреть» в ИНВ (ответ — как у сканера)
await app.evaluate(() => window.sgPlayer.P.useTool('look'));
ok(await app.locator('#scanlay-msg', { hasText: 'КАМЕРА ВЫКЛЮЧЕНА' }).count() === 1, 'П55: камера предмета сама не включается');
await app.locator('#scanlay-btns .sl-pw').click();
await app.locator('#dlg.on .dlg-title', { hasText: 'НЕТ ДОСТУПА' }).waitFor({ timeout: 15000 });
ok(await app.locator('#scanlay.on #scanlay-title', { hasText: 'ОСМОТРЕТЬ' }).count() === 1, 'П46: «осмотреть» на общем QR — тот же ответ «НЕТ ДОСТУПА»');
await app.evaluate(() => { window.sgPlayer.P.closeTop(); window.sgPlayer.P.closeTop(); });
await goTab(app, 'data');
ok(await app.locator('.item', { hasText: 'Журнал планшета' }).count() === 0, 'журнал инженера медику не виден');

// глава 2
const before = await app.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim());
await goTab(app, 'code');
await type('55555', 'main');
await app.locator('#dlg.on .dlg-title', { hasText: 'ГЛАВА 2' }).waitFor();
const after = await app.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text').trim());
ok(before !== after && after === '#ffb000', 'смена главы меняет стиль (' + before + ' → ' + after + ')');
ok(await app.locator('#dlg-list .item', { hasText: 'Данные второй главы' }).count() === 1, 'окно главы показывает новые блоки');
await app.screenshot({ path: `${shots}/app-8-chapter2.png` });
await app.locator('#dlg .btn').click();
ok((await app.locator('#bar-chap').textContent()) === 'Глава 2', 'в шапке — Глава 2');
await type('7777', 'main');
ok(await app.locator('#dlg.on .dlg-title', { hasText: /ДОСТУП ОТКРЫТ|ДАННЫЕ УЖЕ ПОЛУЧЕНЫ/ }).count() === 1, 'код второй главы теперь работает');

server.kill();
await browser.close();
ok(errors.length === 0, 'ошибок на страницах нет' + (errors.length ? ':\n    ' + errors.join('\n    ') : ''));
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
