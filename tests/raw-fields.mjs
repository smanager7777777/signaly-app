// СИГНАЛЫ — П33 (14, ошибка 24): объекты пакета без необязательных полей.
// Редактор («+ Добавить»), проверки и Twine кладут объекты в пакет без SG.normalize (g.codes.push({…})).
// Новое поле, прочитанное как b.поле.length / .forEach без «|| []», роняет «Проверку», редактор или плеер.
// Здесь к полному тестовому пакету (tests/net-pack.mjs) добавляются сырые объекты каждого списка (коды, блоки, аккаунты,
// игры, приборы, события, главы…): (1) что создаёт «+ Добавить» редактора; (2) только старые обязательные поля (как k_late в e2e).
//   — логика (без браузера): problems, visibleBlocks, resolveCode, voiceConfig, centerRules, allCodes, usedFiles,
//     menuTabs, appsFor — без исключений и без «undefined» / «NaN» в текстах «Проверки»;
//     «Проверка» — чем открыть файл, выдать предмет, выполнить задание (SG.packWays): что угодно в пакете — не ошибка, нечем — строка;
//   — редактор в Chromium: каждая вкладка и каждая строка списков (сырые — тоже) без ошибок страницы;
//   — плеер в Chromium: пакет с сырыми объектами открывается (normalize), вход, вкладки, коды — без ошибок страницы.
// node tests/raw-fields.mjs <playwright>        (нужен dist/ — npm run build; ~30 с)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { g as packGame, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }

// логика пакета — та же, что у редактора и плеера
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(resolve(root, 'src/common/logic.js'), 'utf8'), ctx);
const SG = ctx.SG;

const clone = (x) => JSON.parse(JSON.stringify(x));
// Сырые объекты: (1) «как в первом формате» — только старые обязательные поля (так кладут проверки: k_late в e2e);
// (2) «+ Добавить» редактора — ровно то, что создаёт кнопка (снимается в браузере ниже).
const MIN = {
  codes: { id: 'k_rawmin', code: 'RAWMIN1', who: [], opens: [], answer: '', denied: '', deniedOpens: [], actions: [], variants: [], chapter: 1 },
  blocks: { id: 'b_rawmin', title: 'Сырой блок', section: '', who: [], chapter: 1, start: true, items: [] },
  accounts: { id: 'a_rawmin', name: 'Сырой', login: '909090', items: [], modules: [] },
  games: { id: 'mg_rawmin', name: 'Сырая игра', kind: 'voice2', pairs: [{ ok: 'да', no: 'нет' }] },
  apps: { id: 'p_rawmin', name: 'Сырой прибор', who: [], chapter: 1 },
  chapters: { id: 'c_rawmin', name: 'Сырая глава', code: '', theme: SG.clone(SG.DEFAULT_THEME) },
  notices: { id: 'n_rawmin', name: 'Сырое', title: 'С', text: '', to: [] },
  rules: { id: 'e_rawmin', name: 'Сырое правило', on: 'event', event: '', actions: [] },
  votes: { id: 'v_rawmin', name: 'Сырое голосование', options: ['а', 'б'], to: [] },
  alarms: { id: 'r_rawmin', name: 'Сырая авария', title: 'А', text: '' },
  glitches: { id: 'g_rawmin', name: 'Сырой сбой', kind: 'visual', fx: [] },
  tasks: { id: 't_rawmin', title: 'Сырое задание' },   // П47 (К6-а)
};
/* Полный пакет (normalize) + сырые объекты без normalize. */
function withRaw(src, added) {
  const G = SG.normalize(clone(src));
  let n = 0;
  for (const [k, list] of Object.entries(added)) { if (!Array.isArray(G[k])) G[k] = []; for (const o of list) { G[k].push(clone(o)); n++; } }
  return { G, n };
}

/* ---------- 1. «+ Добавить» редактора — что он создаёт ---------- */
const { chromium } = require(process.argv[2] || 'playwright');
const browser = await chromium.launch();
const errors = [];
const watch = (p, name) => { p.on('pageerror', (e) => errors.push(name + ': ' + e.message + ' @ ' + String(e.stack || '').split('\n')[1])); };
const openEditor = async (G) => {
  const ed = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  watch(ed, 'редактор');
  await ed.goto('file://' + resolve(root, 'dist/editor.html'));
  await ed.waitForFunction(() => window.sgEditor && window.sgEditor.project());
  await ed.evaluate((G) => { window.sgEditor.project().game = G; try { window.sgEditor.render(); } catch (e) { setTimeout(() => { throw e; }); } }, G);   // ошибка — в errors, обход идёт дальше
  return ed;
};
// обход: каждая вкладка, каждая подвкладка; fn(ed) — на каждой
const sweep = async (ed, fn) => {
  const tabs = await ed.evaluate(() => document.querySelectorAll('#nav button').length);
  for (let t = 0; t < tabs; t++) {
    if (!(await ed.evaluate((t) => { const b = document.querySelectorAll('#nav button')[t]; if (b) b.click(); return !!b; }, t))) break;   // вкладки пропали — редактор упал (ошибка — в errors)
    const subs = await ed.evaluate(() => document.querySelectorAll('#panel .subnav button').length);
    for (let s = 0; s <= subs; s++) {
      if (s) await ed.evaluate((s) => { const b = document.querySelectorAll('#panel .subnav button')[s - 1]; if (b) b.click(); }, s);
      await fn(ed);
    }
  }
  return tabs;
};
console.log('Редактор: что создаёт «+ Добавить»');
const added = {};
{
  const ed = await openEditor(SG.normalize(clone(packGame)));
  const before = errors.length;
  const ids = () => ed.evaluate(() => { const g = window.sgEditor.project().game, o = {}; for (const k of Object.keys(g)) if (Array.isArray(g[k])) o[k] = g[k].map((x) => x && x.id); return o; });
  await sweep(ed, async () => {
    const was = await ids();
    const has = await ed.evaluate(() => { const b = [...document.querySelectorAll('#panel .tools button.main')].find((x) => x.textContent === '+ Добавить'); if (b) b.click(); return !!b; });
    if (!has) return;
    const g = await ed.evaluate(() => window.sgEditor.project().game);
    for (const k of Object.keys(g)) if (Array.isArray(g[k])) for (const x of g[k]) if (x && x.id && !(was[k] || []).includes(x.id)) (added[k] = added[k] || []).push(x);
  });
  const mine = errors.slice(before);
  ok(Object.keys(added).length >= 8 && !mine.length, '«+ Добавить» на вкладках: ' + Object.entries(added).map(([k, v]) => k + ' ' + v.length).join(', ') + (mine.length ? ' — ОШИБКИ: ' + mine.slice(0, 3).join(' | ') : ''));
  await ed.context().close();
}
const editorAdded = clone(added);   // в редактор сырое попадает только кнопкой «+ Добавить» (загрузка — normalize) и из проверок (код без новых полей — k_late в e2e)
(editorAdded.codes = editorAdded.codes || []).push(MIN.codes);
for (const [k, o] of Object.entries(MIN)) (added[k] = added[k] || []).push(o);
added.blocks.push({ id: 'b_rawtab', title: 'Сырой планшет', section: '', who: [], chapter: 1, start: true, items: [], tablet: { on: true } });   // П68: планшет без остальных полей

/* ---------- 2. Логика пакета ---------- */
console.log('Логика: полный пакет + сырые объекты');
{
  const { G, n } = withRaw(packGame, added);
  ok(n >= 15, `сырых объектов: ${n} (${Object.keys(added).join(', ')})`);
  const tryIt = (what, fn) => { try { const r = fn(); ok(true, what); return r; } catch (e) { ok(false, what + ': ' + e.message + ' @ ' + String(e.stack || '').split('\n')[1].trim()); return null; } };
  const st = (a, ch) => ({ account: a, chapter: ch, unlocked: G.blocks.map((b) => b.id), received: [], vars: {}, used: {} });
  const probs = tryIt('problems (вкладка «Проверка»)', () => SG.problems(G, {}));
  if (probs) { const b = probs.filter((p) => /undefined|NaN|\[object Object\]/.test(p.text || JSON.stringify(p))); ok(!b.length, '«Проверка» без undefined / NaN в текстах' + (b.length ? ': ' + b.slice(0, 3).map((p) => p.text || JSON.stringify(p)).join(' | ') : '')); }
  const accs = G.accounts.map((a) => a.id);
  tryIt('visibleBlocks — каждому аккаунту, главы 1–3', () => { for (const a of accs) for (const ch of [1, 2, 3]) SG.visibleBlocks(G, st(a, ch)); });
  tryIt('resolveCode — каждый код', () => { for (const a of accs.slice(0, 4)) for (const c of G.codes) if (c.code) SG.resolveCode(G, st(a, 1), c.code); });
  tryIt('voiceConfig', () => { for (const a of accs.slice(0, 4)) SG.voiceConfig(G, st(a, 1)); });
  tryIt('centerRules, allCodes, usedFiles, menuTabs', () => { SG.centerRules(G); SG.allCodes(G); SG.usedFiles(G); SG.menuTabs(G); });
  tryIt('appsFor — каждому аккаунту', () => { for (const a of accs) SG.appsFor(G, a, 1, []); });
  // П75: «Проверка» — закрытый предмет, файл, задание: чем бы пакет их ни открывал — не ошибка; нечем — строка
  {
    const P75 = (o) => SG.problems(SG.normalize(Object.assign({ accounts: [{ id: 'a', name: 'А' }, { id: 'b', name: 'Б' }],
      apps: [{ id: 'p', name: 'ПРБ', start: false }], blocks: [{ id: 'f', title: 'ФЛ', chapter: 1 }, { id: 's', title: 'СТ', story: true, start: true, chapter: 1 }], tasks: [{ id: 't', title: 'ЗД' }] }, o)), {})
      .map((x) => x.text).filter((t) => /ни один код его не открывает|нечем выполнить/.test(t)).map((t) => (/ПРБ|ФЛ|ЗД/.exec(t) || ['?'])[0]).sort().join();
    const app = { type: 'app', app: 'p' }, open = { type: 'open', blocks: ['f'] }, done = { type: 'task', task: 't', op: 'done' }, all = [app, open, done];
    const base = { a: P75({}), f: (l) => [{ id: 's', title: 'СТ', story: true, start: true, chapter: 1, readActions: l }, { id: 'f', title: 'ФЛ', chapter: 1 }] };
    const T2 = (o) => [{ id: 't', title: 'ЗД' }, Object.assign({ id: 't2', title: 'второе', doneEvent: 'e' }, o)];
    const good = { 'код': { codes: [{ id: 'c', code: 'C1', actions: all }] }, 'правило': { rules: [{ id: 'r', name: 'пр', on: 'event', event: 'e', actions: all }] },
      'при получении задания': { tasks: T2({ getActions: all }) }, 'награда': { tasks: T2({ actions: all }) }, 'прочитанный файл': { blocks: base.f(all) },
      'мини-игра': { games: [{ id: 'g', name: 'иг', okActions: all }] }, 'сбой': { glitches: [{ id: 'gl', name: 'сб', fixActions: all }] } };
    const bad = Object.entries(good).filter(([, o]) => P75(o) !== '').map(([k, o]) => k + ': ' + P75(o));
    ok(base.a === 'ЗД,ПРБ,ФЛ' && !bad.length, '«Проверка»: нечем открыть — три строки; открывает ' + Object.keys(good).join(', ') + ' — ни одной' + (bad.length ? ' — НЕТ: ' + bad.join(' | ') : ''));
    const perf = SG.TASK_PERF.map((x) => x[0]).filter(Boolean).filter((k) => /ЗД/.test(P75({ tasks: [{ id: 't', title: 'ЗД', perf: k }] })));
    ok(!perf.length && !/ЗД/.test(P75({ tasks: [{ id: 't', title: 'ЗД', examApp: 'look' }] })) && !/ЗД/.test(P75({ tasks: [{ id: 't', title: 'ЗД', doneEvent: 'e' }] })), 'особые задания, осмотр, событие — выполнимы' + (perf.length ? ' — НЕТ: ' + perf.join() : ''));
    const none = { 'сам себя': { codes: [{ id: 'c', code: 'C1', app: 'p', actions: [app] }], blocks: [{ id: 'f', title: 'ФЛ', story: true, chapter: 1, readActions: [open] }], tasks: [{ id: 't', title: 'ЗД', actions: [done] }] },
      'задание только открывают или снимают': { rules: [{ id: 'r', name: 'пр', on: 'event', event: 'e', actions: [{ type: 'task', task: 't', op: 'open' }, { type: 'task', task: 't', op: 'drop' }] }] } };
    const miss = Object.entries(none).filter(([, o]) => P75(o) !== 'ЗД,ПРБ,ФЛ').map(([k, o]) => k + ': ' + P75(o));
    ok(!miss.length, 'настоящие видны: ' + Object.keys(none).join('; ') + (miss.length ? ' — НЕТ: ' + miss.join(' | ') : ''));
    const trap = { id: 'c', code: 'C1', app: 'p', trap: true, trapAny: true, trapText: 'x' };
    ok(!/ПРБ/.test(P75({ codes: [trap] })) && /ПРБ/.test(P75({ codes: [trap, { id: 'c2', code: 'C2', app: 'p', answer: 'x' }] })), 'на предмете только ловушки «любым прибором» — выдавать не надо; есть обычный код — надо');
    const sc = { on: true, scene: true, fallInfo: 'f' };
    ok(!/ФЛ/.test(P75({ duel: sc })) && /ФЛ/.test(P75({ duel: Object.assign({}, sc, { on: false }) })) && !/ФЛ/.test(P75({ blocks: [{ id: 'f', title: 'ФЛ', story: true, chapter: 1, openMin: 5 }] })) && !/ФЛ/.test(P75({ header: { items: [{ tap: { kind: 'block', block: 'f' } }] } })), 'файл открывает сцена, срок «не позже», нажатие в шапке');
    const cz = (perf) => SG.problems(SG.normalize({ accounts: [{ id: 'a', name: 'А' }], censor: { on: true, pairs: 'это слово | ответ' }, tasks: [{ id: 't', title: 'ЗД', perf, perfText: 'это слово' }] }), {}).some((x) => /срабатывает фильтр/.test(x.text));
    ok(cz('speech') && !cz('dark'), 'фильтр: у «прочесть вслух» — строка, у «незаметно от других телефонов» — нет');
  }
}

/* ---------- 3. Редактор: все вкладки и строки списков ---------- */
console.log('Редактор: вкладки и строки списков с сырыми объектами');
{
  const { G } = withRaw(packGame, editorAdded);
  const ed = await openEditor(G);
  const before = errors.length;
  let rows = 0;
  const tabs = await sweep(ed, async () => {
    const n = await ed.evaluate(() => document.querySelectorAll('#panel .list .row').length);
    for (let r = 0; r < n; r++) { await ed.evaluate((r) => { const x = document.querySelectorAll('#panel .list .row')[r]; if (x) x.click(); }, r); rows++; }
  });
  const mine = errors.slice(before);
  ok(!mine.length, `редактор: ${tabs} вкладок, ${rows} строк списков — без ошибок страницы` + (mine.length ? ': ' + [...new Set(mine)].slice(0, 12).join(' | ') : ''));
  await ed.context().close();
}

/* 3а. П51 (К6-г, Т83-16 а): карточка «Особые задания», галочки задания, поля сюжетного файла — в редакторе */
{
  const ed = await openEditor(SG.normalize(Object.assign(clone(packGame), { ideo: { first: [{ who: [], text: 'прежняя' }] } })));
  const before = errors.length;
  const G = () => ed.evaluate(() => window.sgEditor.project().game);
  const press = (sel, txt) => ed.evaluate(([sel, txt]) => { const b = [...document.querySelectorAll(sel)].find((x) => x.textContent.includes(txt)); if (b) b.click(); return !!b; }, [sel, txt]);
  const field = (label) => ed.locator('.f', { has: ed.locator(`label:text-is("${label}")`) }).locator('input, textarea, select').first();
  await press('#nav button', 'Задания');
  // П52 (Т85-2 б): прежние награды по счёту — видны, пока есть; убрать кнопкой
  await field('Что получит (текст)').fill('первая награда');
  ok((await G()).ideo.first[0].text === 'первая награда', 'редактор: прежние награды по счёту из старого пакета видны');
  await ed.locator('.ideo-clear').click();
  ok((await ed.locator('.ideo-old').count()) === 0 && (await G()).ideo.first.length === 0, 'редактор: прежние награды убраны');
  await ed.locator('.ideo-card label', { hasText: 'Включить' }).locator('input').check();
  await ed.locator('.ideo-card').locator('textarea').last().fill('текст благодарности');
  if (!(await ed.locator('#panel .list .row').count())) await press('#panel .tools button.main', '+ Добавить');
  await ed.locator('#panel .list .row').first().click();
  await ed.locator('label', { hasText: 'Необязательное: пока не открылось' }).locator('input').check();
  await ed.locator('label', { hasText: 'Особое (идеологическое)' }).locator('input').check();
  await field('Действует до главы (0 — только в своей)').fill('2');
  const marked = (await G()).tasks.find((t) => t.ideo).id;
  await press('#nav button', 'Задания');
  await field('За какое задание').selectOption(marked);
  let g = await G();
  ok(g.ideo.thanks.task === marked && g.tasks.find((t) => t.id === marked).till === 2 && g.ideo.thanks.on && g.ideo.thanks.text === 'текст благодарности' && g.tasks.some((t) => t.opt && t.ideo), 'редактор: награды особых заданий, «Благодарность», «необязательное», «особое»');
  await ed.evaluate(() => { const g = window.sgEditor.project().game; g.blocks.unshift({ id: 'b_st', title: 'Сюжетный тест', section: '', who: [], chapter: 1, start: false, story: true, items: [] }); });
  await press('#nav button', 'Блоки данных');
  await press('#panel .list .row', 'Сюжетный тест');
  await field('Не позже, минут от начала главы (0 — нет)').fill('12');
  await field('С какой главы виден').selectOption('0');
  g = await G();
  const b = g.blocks.find((x) => x.id === 'b_st');
  ok(b.openMin === 12 && b.chapter === 0 && SG.normalize(clone(g)).blocks.find((x) => x.id === 'b_st').chapter === 0, 'редактор: файл «не позже» и глава «до игры» (0)');
  // П68 (К12-г): планшет у блока и «Сцены» → «Планшеты»
  await ed.locator('.tablet-card label', { hasText: 'Файл лежит в планшете' }).locator('input').check();
  await field('Время файла, минут от начала главы (0 — нет)').fill('150');
  await press('.tablet-card button', '+ Шаг');
  const fid = await ed.evaluate(() => [...document.querySelectorAll('.tablet-card select option')].map((o) => o.value).find((v) => /^[ft]:/.test(v)));
  await field('Шаг 1').selectOption(fid);
  await press('#nav button', 'Сцены');
  await press('.tablets-card button', '+ Кто чинит');
  await field('Кто чинит').selectOption(packGame.accounts[0].id);
  await field('Как').selectOption('talk');
  await field('Сколько планшетов (0 — сколько угодно)').fill('2');
  await field('Фразы (каждая с новой строки)').fill('раз\nдва');
  g = SG.normalize(clone(await G()));
  const tb = g.blocks.find((x) => x.id === 'b_st').tablet, st0 = tb && tb.steps[0];
  ok(tb && tb.at === 150 && st0 && (st0.file || st0.task) === fid.slice(2) && g.tablets.fixers[0].way === 'talk' && g.tablets.fixers[0].n === 2 && SG.problems(g, {}).some((p) => /нужно не меньше 3 фраз, а есть 2/.test(p.text || JSON.stringify(p))), 'редактор: планшет, шаги, кто чинит; «Проверка» — мало фраз');
  // П70: предмет на бейдж другого
  await press('#nav button', 'Сцены');
  await field('Сколько минут').fill('2');
  // П69: каскад поломок
  await press('.cascade-card button', '+ Система');
  await field('Система 1').fill('Насос');
  await field('Самый тихий крик, %').fill('35');
  await field('Оборвать последний через, секунд (0 — запись целиком)').fill('1.5');
  g = SG.normalize(clone(await G()));
  ok(g.cascade.rows.length === 1 && g.cascade.rows[0].name === 'Насос' && g.cascade.rows[0].code.length === 6 && g.cascade.minVol === 35 && g.cascade.cut === 1.5 && SG.allCodes(g).some((x) => x.kind === 'cascade' && x.label === 'Насос') && SG.problems(g, {}).some((p) => /не выбрано, кто чинит/.test(JSON.stringify(p))), 'редактор: каскад — система, громкость, QR в списке кодов, замечания');
  await press('#nav button', 'Блоки данных');
  await press('#panel .list .row', 'Сюжетный тест');
  await field('Раздел в ДОК и на терминале').selectOption('8');
  await field('Имя для всех').fill('−2 года. Имя');
  await press('#nav button', 'Общее');
  await ed.locator('.doc-secs label', { hasText: 'Как на терминале' }).locator('input').check();
  await field('Раздел 8').fill('Свалка');
  g = SG.normalize(clone(await G()));
  ok(g.story.docSecs === true && SG.docSecNames(g)[7] === 'Свалка' && SG.docSecNum(g, g.blocks.find((x) => x.id === 'b_st')) === 8 && g.blocks.find((x) => x.id === 'b_st').showName === '−2 года. Имя' && g.flowers.min === 2, 'редактор: раздел файла и имя для всех, название раздела, предмет на бейдж');
  await press('#nav button', 'Сцены');
  await ed.locator('.tcam-card label', { hasText: 'Показывать на телефоне значок' }).locator('input').check();
  await ed.locator('.tcam-card .checks input').first().check();
  g = await G();
  ok(g.tcam.on === true && g.tcam.mark === true && g.tcam.who.length === 1 && SG.normTcam({ on: false, who: 'x' }).on === false && SG.normTcam({ who: 'x' }).who.length === 0, 'редактор: камеры телефонов на терминале');
  await press('#nav button', 'Блоки данных');
  await press('#panel .list .row', 'Сюжетный тест');
  await ed.locator('.tablet-card label', { hasText: 'Файл лежит в планшете' }).locator('input').uncheck();
  ok((await G()).blocks.find((x) => x.id === 'b_st').tablet === null, 'редактор: планшет снят');
  const mine = errors.slice(before);
  ok(!mine.length, 'без ошибок страницы' + (mine.length ? ': ' + mine.slice(0, 3).join(' | ') : ''));
  await ed.context().close();
}

console.log('Плеер: пакет с сырыми объектами (normalize при загрузке)');
{
  // в пакет — как из Twine: сырые объекты без normalize (плеер нормализует при загрузке)
  const raw = clone(packGame);
  for (const [k, list] of Object.entries(added)) { if (!Array.isArray(raw[k])) raw[k] = []; for (const o of list) raw[k].push(clone(o)); }
  const pack = await makePack(raw);
  const { spawn } = await import('node:child_process');
  const web = spawn('python3', ['-m', 'http.server', '8769', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));
  const p = await (await browser.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true })).newPage();
  watch(p, 'плеер');
  const before = errors.length;
  try {
    await p.goto('http://127.0.0.1:8769/');
    await p.locator('#scr-boot.on').waitFor();
    await p.setInputFiles('#file', { name: 'raw.sgpack', mimeType: 'application/zip', buffer: pack });
    await p.locator('#scr-login.on').waitFor({ timeout: 8000 });
    ok(true, 'пакет с сырыми объектами открылся');
    const login = (packGame.accounts.find((a) => a.login) || {}).login;
    await p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), login);
    await p.locator('#scr-main.on').waitFor({ timeout: 8000 });
    for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); if (b.length) b[b.length - 1].click(); }); await p.waitForTimeout(100); }
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs button[data-tab]')].map((b) => b.dataset.tab));
    for (const t of tabs) await p.evaluate((t) => { const b = document.querySelector('#tabs button[data-tab=' + t + ']'); if (b) b.click(); }, t);
    const codes = await p.evaluate((ids) => window.sgPlayer.game().codes.filter((c) => ids.includes(c.id) && c.code).map((c) => c.code), (added.codes || []).map((c) => c.id));
    for (const c of codes) { await p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), c); await p.waitForTimeout(60); await p.evaluate(() => { const b = document.querySelectorAll('#dlg.on .dlg-btns .btn'); if (b.length) b[b.length - 1].click(); }); }
    ok(true, `вход, ${tabs.length} вкладок, ${codes.length} сырых кодов`);
  } catch (e) { ok(false, 'плеер: ' + e.message.split('\n')[0]); }
  const mine = errors.slice(before);
  ok(!mine.length, 'плеер без ошибок страницы' + (mine.length ? ': ' + [...new Set(mine)].slice(0, 12).join(' | ') : ''));
  web.kill();
}

await browser.close();
console.log(failed ? `${passed}/${passed + failed} проверок сырых полей пройдено` : `СЫРЫЕ ПОЛЯ: все ${passed} проверок пройдены`);
process.exit(failed ? 1 : 0);
