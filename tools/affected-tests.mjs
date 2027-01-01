// СИГНАЛЫ — какие проверки запускать для изменённых файлов (П33; 14, ошибки 2 и 17; docs/00, п. 5 — таблица «файл → набор»).
//   node tools/affected-tests.mjs              — список наборов для изменений против origin/main (коммиты + рабочая копия)
//   node tools/affected-tests.mjs --run        — запустить их по порядку (дешёвые первыми), вывод — /tmp/sg-<набор>.log
//   node tools/affected-tests.mjs --all --run  — все наборы (один раз перед слиянием в main)
//   --base <ссылка> — с чем сравнивать (по умолчанию origin/main); --shots <папка> — снимки (по умолчанию /tmp/sg-shots)
//   --budget <мин> — П34 (14, ошибка 35): не начинать набор, который не уложится в N мин от старта (по оценке sec); выход 3 —
//                    «продолжить»: та же команда ещё раз (прошедшие для этого дерева пропускаются). `--all --run --budget 9` — кусками ≤ 10 мин
// Прошедшие наборы записываются в .git/sg-tests.json вместе с деревом рабочей копии: `tools/preflight.mjs --push`
// не пускает пуш, если для этого дерева нужный набор не прошёл (ошибка 17).
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();

// Наборы в порядке запуска: дешёвые — первыми, сетевые долгие — последними (net-e2e ~3 мин — один раз).
export const SETS = {
  'android-check': { cmd: 'node tools/android-check.mjs', sec: 5 },
  'javac': { cmd: 'mkdir -p /tmp/jc && javac -d /tmp/jc android/app/src/main/java/ru/signaly/net/*.java tests/java/*.java', sec: 5 },
  'build': { cmd: 'npm run build', sec: 10 },
  'build-term': { cmd: 'node tools/build-term.mjs', sec: 3 },
  'raw-fields': { cmd: 'node tests/raw-fields.mjs playwright', sec: 30 },
  'sstv-test': { cmd: 'node tests/sstv-test.mjs', sec: 60 },
  'net-test': { cmd: 'node tests/net-test.mjs', sec: 60, net: true },
  'ask-test': { cmd: 'node tests/ask-test.mjs', sec: 20, net: true },   // С3-5: вопросы ассистенту
  'ask-e2e': { cmd: 'node tests/ask-e2e.mjs playwright SHOTS', sec: 50, net: true },
  'light-test': { cmd: 'node tests/light-test.mjs', sec: 25, net: true },   // С3-2: дверь /light для программы «Свет»
  'e2e': { cmd: 'node tests/e2e.mjs playwright SHOTS', sec: 120 },
  'story-e2e': { cmd: 'node tests/story-e2e.mjs playwright SHOTS', sec: 90, net: true },
  'tasks-e2e': { cmd: 'node tests/tasks-e2e.mjs playwright SHOTS', sec: 20, net: true },   // П47 (К6-а): задания ЗДН
  'vox-e2e': { cmd: 'node tests/vox-e2e.mjs playwright SHOTS', sec: 30, net: true },   // П49: «Новые голоса»
  'day-e2e': { cmd: 'node tests/day-e2e.mjs playwright SHOTS', sec: 60, net: true },   // П50 (К6-в): конец дня, выбор, заглушки, авторежим
  'flow-e2e': { cmd: 'node tests/flow-e2e.mjs playwright SHOTS', sec: 95, net: true },   // П54 (К7): предел, пауза, интерлюдия, новая глава, авторежим
  'terminal-test': { cmd: 'node tools/build-term.mjs && node tests/terminal-test.mjs playwright', sec: 60, net: true },
  'stand-test': { cmd: 'node tests/stand-test.mjs playwright SHOTS', sec: 90, net: true },
  // П36 (Т48-9 а): прежний mech-e2e (~4 мин) — 5 частей по механикам; общая подготовка — tests/mech-common.mjs
  'mech-hack': { cmd: 'node tests/mech-hack.mjs playwright SHOTS', sec: 40, net: true },
  'mech-codes': { cmd: 'node tests/mech-codes.mjs playwright SHOTS', sec: 60, net: true },
  'mech-scene': { cmd: 'node tests/mech-scene.mjs playwright SHOTS', sec: 40, net: true },   // П64
  'mech-voice': { cmd: 'node tests/mech-voice.mjs playwright SHOTS', sec: 40, net: true },   // П60
  'mech-games': { cmd: 'node tests/mech-games.mjs playwright SHOTS', sec: 45, net: true },
  'mech-camera': { cmd: 'node tests/mech-camera.mjs playwright SHOTS', sec: 90, net: true },
  'mech-spy': { cmd: 'node tests/mech-spy.mjs playwright SHOTS', sec: 110, net: true },
  'desk-e2e': { cmd: 'node tests/desk-e2e.mjs playwright SHOTS', sec: 80, net: true },   // ЦУ-1: центр управления на ноутбуке
  'scr-e2e': { cmd: 'node tests/scr-e2e.mjs playwright SHOTS', sec: 150, net: true },   // ЦУ-2: экраны телефонов на пульте
  'course-e2e': { cmd: 'node tests/course-e2e.mjs playwright SHOTS', sec: 75, net: true },   // ЦУ-3: ход главы, «почему не происходит», журнал, копии
  'light-e2e': { cmd: 'node tests/light-e2e.mjs playwright SHOTS', sec: 40, net: true },   // С3-2: свет — пульт, ноутбук, редактор
  'net-e2e': { cmd: 'node tests/net-e2e.mjs playwright SHOTS', sec: 180, net: true },
};
export const MECH = ['mech-spy', 'mech-hack', 'mech-games', 'mech-camera', 'mech-codes', 'mech-voice', 'mech-scene'];
const BROWSER = ['e2e', 'story-e2e', 'tasks-e2e', 'vox-e2e', 'day-e2e', 'flow-e2e', 'terminal-test', 'stand-test', ...MECH, 'desk-e2e', 'scr-e2e', 'course-e2e', 'light-e2e', 'ask-e2e', 'net-e2e', 'raw-fields'];
const NEEDS_BUILD = ['e2e', 'story-e2e', 'tasks-e2e', 'vox-e2e', 'day-e2e', 'flow-e2e', 'stand-test', ...MECH, 'desk-e2e', 'scr-e2e', 'course-e2e', 'light-e2e', 'ask-e2e', 'net-e2e', 'raw-fields'];

// Таблица «файл → наборы» (та же — docs/00, п. 5). Первое совпадение не останавливает: наборы складываются.
export const RULES = [
  [/^android\/.*\/net\/[^/]+\.java$/, ['android-check', 'javac', 'net-test', 'light-test', 'ask-test', 'net-e2e', 'flow-e2e', 'desk-e2e', 'scr-e2e', 'course-e2e']],
  [/^android\/.*\.java$/, ['android-check']],
  [/^tests\/java\//, ['javac', 'net-test', 'light-test']],
  [/^src\/player\/assist\.js$/, ['ask-e2e', 'desk-e2e']],   // С3-5
  [/^android\/.*\/SgAsk\.java$/, ['ask-e2e']],
  [/^src\/player\/light\.js$/, ['light-e2e', 'desk-e2e']],   // С3-2: свет на пульте
  [/^src\/common\/logic\.js$/, ['light-test', 'ask-test', 'raw-fields', 'e2e', 'story-e2e', 'tasks-e2e', 'day-e2e', 'flow-e2e', 'course-e2e', ...MECH]],
  [/^src\/common\/(sstv|modem)\.js$/, ['sstv-test', 'e2e']],
  [/^src\/editor\//, ['raw-fields', 'e2e', 'light-e2e', 'ask-e2e']],
  [/^src\/player\/story\.js$/, ['raw-fields', 'story-e2e', 'day-e2e']],   // П50: непрочитанное — занятость и «конец дня»
  [/^src\/player\/keep\.js$/, ['raw-fields', 'flow-e2e']],   // В4: персонаж на другом телефоне
  [/^tests\/bad-net\.mjs$/, ['terminal-test', 'scr-e2e']],
  [/^src\/player\/day\.js$/, ['raw-fields', 'flow-e2e', 'day-e2e']],   // П54 (К7)
  [/^src\/player\/tasks\.js$/, ['raw-fields', 'tasks-e2e', 'day-e2e', 'flow-e2e']],   // П47 (К6-а); П50 (К6-в)
  // П36: часть механик — по тому, какие модули плеера она проходит (шпионаж — ещё ловля у «ПЕРЕХВАТА» во «взломе» и ползунок в «мини-играх»;
  // взлом — ещё перегрев взлома в «шпионаже»; мини-игры — ещё камера, кнопки у кода и звук успеха)
  [/^src\/player\/spy\.js$/, ['mech-spy', 'mech-hack', 'mech-games']],
  [/^src\/player\/(hack|temp)\.js$/, ['mech-hack', 'mech-spy']],
  [/^src\/player\/games\.js$/, ['mech-games', 'mech-camera', 'mech-codes']],
  [/^src\/player\/(censor|ideo|voice|line|radio)\.js$/, ['mech-voice', 'mech-codes', 'vox-e2e']],   // П60
  [/^src\/player\/(duel|theft|trip|tablet|cascade|flowers|tcam|guard|letter|final|ink|rest|psy|speech)\.js$/, ['mech-scene']],   // П64 (К12)
  [/^src\/player\/(flow|speech)\.js$/, ['course-e2e']],   // ЦУ-3: ход главы; журнал игры
  [/^src\/player\/(btns|rooms|dose|dep)\.js$/, ['mech-codes']],   // П57: rooms.js — отсеки
  [/^src\/player\/screen\.js$/, ['scr-e2e', 'desk-e2e', 'mech-hack']],   // ЦУ-2: снимок раскладки — общий со взломом
  [/^(src\/desk|desk)\//, ['desk-e2e', 'scr-e2e', 'course-e2e', 'light-e2e']],   // ЦУ-1; сама программа — tests/desk-app.mjs (на Windows — в сборке)
  [/^src\/player\/over\.js$/, ['desk-e2e', 'scr-e2e', 'course-e2e', 'day-e2e']],
  [/^src\/player\/master\.js$/, ['desk-e2e', 'course-e2e', 'net-e2e', 'tasks-e2e', 'vox-e2e', 'day-e2e', 'flow-e2e', ...MECH]],
  [/^src\/player\/vox\.js$/, ['raw-fields', 'e2e', 'vox-e2e']],   // П49: «Новые голоса»
  [/^src\/player\/net\.js$/, ['scr-e2e', 'course-e2e']],
  [/^src\/player\/(net|phone|chat|radio)\.js$/, ['e2e', 'desk-e2e', 'net-e2e']],   // П43: radio.js — «РАДИО» в СВЗ
  [/^src\/player\/(player|feat|look|news|apps|voice)\.js$|^src\/player\/(index\.html|player\.css)$/, ['raw-fields', 'e2e']],
  [/^src\/player\/player\.js$/, ['tasks-e2e', 'day-e2e']],   // П47: ЗДН (группы заданий); П50: «конец дня», выбор
  // Т55-3 а (П37): на голосе держатся шпионаж и «два выбора голосом», на датчиках — «кнопки и датчики»
  [/^src\/player\/voice\.js$/, ['mech-spy', 'mech-games', 'vox-e2e']],
  [/^src\/player\/apps\.js$/, ['mech-codes']],
  [/^src\/stand\//, ['stand-test']],
  [/^src\/terminal\//, ['terminal-test']],
  [/^tests\/desk-app\.mjs$/, []],
  [/^tests\/raw-fields\.mjs$/, ['raw-fields']],
  [/^tests\/net-pack\.mjs$/, ['NET-PACK', 'tasks-e2e', 'vox-e2e', 'day-e2e', 'flow-e2e', ...MECH]],   // части механик импортируют его через mech-common
  [/^tests\/mech-common\.mjs$/, MECH],
  [/^tests\/([\w-]+)\.mjs$/, ['SELF']],
  [/^tools\/build\.mjs$/, BROWSER],
  [/^tools\/build-term\.mjs$/, ['terminal-test']],
  [/^tools\/android-check\.mjs$/, ['android-check']],
  [/^tools\/(preflight|affected-tests|repeat)\.mjs$/, []],   // node --check — в preflight
  [/^package(-lock)?\.json$/, Object.keys(SETS)],
];
const ORDER = Object.keys(SETS);

/* Изменённые файлы: коммиты против base + рабочая копия + новые неотслеживаемые. */
export function changedFiles(base = 'origin/main') {
  const out = new Set();
  const add = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean).forEach((f) => out.add(f));
  try { add(git('diff', '--name-only', base + '...HEAD')); } catch (e) { add(git('diff', '--name-only', base)); }
  add(git('diff', '--name-only', 'HEAD'));
  add(git('ls-files', '--others', '--exclude-standard'));
  return [...out];
}

/* Наборы для файлов; why — какой файл какой набор потребовал. */
export function setsFor(files) {
  const need = new Set(), why = {};
  const put = (s, f) => { need.add(s); (why[s] = why[s] || []).push(f); };
  for (const f of files) {
    for (const [re, sets] of RULES) {
      const m = f.match(re);
      if (!m) continue;
      for (const s of sets) {
        if (s === 'SELF') { if (SETS[m[1]]) put(m[1], f); }
        else if (s === 'NET-PACK') {   // кто импортирует net-pack — те наборы
          for (const t of readdirSync(join(root, 'tests'))) if (t.endsWith('.mjs') && t !== 'net-pack.mjs' && /net-pack\.mjs/.test(readFileSync(join(root, 'tests', t), 'utf8'))) { const n = t.replace(/\.mjs$/, ''); if (SETS[n]) put(n, f); }
        } else put(s, f);
      }
    }
  }
  if ([...need].some((s) => NEEDS_BUILD.includes(s))) put('build', '(браузерные наборы)');
  return { sets: ORDER.filter((s) => need.has(s)), why };
}

/* Дерево рабочей копии (как будет у коммита со всеми изменениями, без docs/, README, заметки тестировщика и build.yml) — ключ записи прошедших наборов. */
export function worktreeTree() {
  const idx = join(mkdtempSync(join(tmpdir(), 'sg-idx-')), 'index');
  const env = { ...process.env, GIT_INDEX_FILE: idx };
  try {
    execFileSync('git', ['read-tree', 'HEAD'], { cwd: root, env });
    execFileSync('git', ['add', '-A'], { cwd: root, env });
    // документы, заметка тестировщика, сборка GitHub (build.yml — П36, Т51-У21) и сами автопроверки на наборы не влияют —
    // правка их после прогона не требует нового прогона
    execFileSync('git', ['rm', '-r', '-q', '--cached', '--ignore-unmatch', 'docs', 'README.md', 'tests/tester-note.txt', '.github/workflows/build.yml', 'tools/preflight.mjs', 'tools/affected-tests.mjs', 'tools/repeat.mjs'], { cwd: root, env });
    return execFileSync('git', ['write-tree'], { cwd: root, env, encoding: 'utf8' }).trim();
  } finally { rmSync(dirname(idx), { recursive: true, force: true }); }
}
const stampFile = () => resolve(root, git('rev-parse', '--git-dir'), 'sg-tests.json');   // resolve: в git worktree путь полный
export function passedFor(tree) {
  try { const j = JSON.parse(readFileSync(stampFile(), 'utf8')); return j.tree === tree ? j.passed : []; } catch (e) { return []; }
}
function markPassed(tree, set) {
  const passed = passedFor(tree);
  if (!passed.includes(set)) passed.push(set);
  writeFileSync(stampFile(), JSON.stringify({ tree, passed, at: new Date().toISOString() }, null, 1));
}

/* Ф-27 а (П39): встроенного браузера Playwright нет, а системный Chrome есть — наборы идут через обёртку tools/pw-chrome.cjs
   (--no-sandbox, пустой ответ на favicon). SG_PW — свой путь вместо «playwright». */
export const PW = process.env.SG_PW || (() => {
  try {
    const exe = createRequire(import.meta.url)('playwright').chromium.executablePath();
    if (existsSync(exe) || !existsSync(process.env.SG_CHROME || '/usr/bin/google-chrome')) return 'playwright';
  } catch (e) { /* playwright не установлен — пусть набор сам скажет */ return 'playwright'; }
  return join(root, 'tools', 'pw-chrome.cjs');
})();

function cleanPorts() { spawnSync('sh', ['-c', "pkill -f 'sg-java ru.signaly.net.SgCenter'; pkill -f 'http.server 876'; sleep 1"]); }

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const base = val('--base', 'origin/main'), shots = val('--shots', '/tmp/sg-shots');
  const files = changedFiles(base);
  const { sets, why } = a.includes('--all') ? { sets: ORDER.slice(), why: {} } : setsFor(files);
  console.log('Изменено против ' + base + ': ' + (files.length ? files.join(', ') : 'ничего'));
  console.log('Наборы (' + sets.length + ', ~' + Math.round(sets.reduce((t, s) => t + SETS[s].sec, 0) / 60) + ' мин): ' + (sets.join(', ') || 'не нужны'));
  for (const s of sets) if (why[s]) console.log('  ' + s + ' ← ' + why[s].slice(0, 4).join(', ') + (why[s].length > 4 ? ' …' : ''));
  if (!a.includes('--run')) process.exit(0);
  const tree = worktreeTree();
  const done = passedFor(tree);
  let bad = 0;
  const budget = +val('--budget', 0) * 60, t00 = Date.now();
  for (const s of sets) {
    if (done.includes(s) && !a.includes('--again')) { console.log('= ' + s + ': уже прошёл для этого дерева'); continue; }
    if (budget > 0 && (Date.now() - t00) / 1000 + SETS[s].sec > budget) {
      if (sets.some((x) => SETS[x].net)) cleanPorts();
      console.log('ПАУЗА (--budget ' + budget / 60 + ' мин): следующий — ' + s + ' (~' + SETS[s].sec + ' с); запустить ту же команду ещё раз' + (bad ? '; уже не прошло: ' + bad : ''));
      process.exit(3);
    }
    if (SETS[s].net) cleanPorts();
    const cmd = SETS[s].cmd.replace('SHOTS', shots).replace(' playwright', ' ' + PW), log = '/tmp/sg-' + s + '.log';
    const t0 = Date.now();
    const r = spawnSync('sh', ['-c', cmd + ' > ' + log + ' 2>&1'], { cwd: root });
    const sec = Math.round((Date.now() - t0) / 1000);
    const txt = existsSync(log) ? readFileSync(log, 'utf8') : '';
    const fails = txt.split('\n').filter((l) => /^\s*✗/.test(l));
    if (r.status === 0) { console.log('✓ ' + s + ' (' + sec + ' с)'); markPassed(tree, s); }
    else { bad++; console.log('✗ ' + s + ' (' + sec + ' с, код ' + r.status + ') — ' + log); for (const l of (fails.length ? fails : txt.trim().split('\n').slice(-6)).slice(0, 12)) console.log('    ' + l.trim()); }
  }
  if (sets.some((s) => SETS[s].net)) cleanPorts();
  console.log(bad ? 'НЕ ПРОШЛО: ' + bad + ' из ' + sets.length : 'ВСЁ ПРОШЛО (' + sets.length + ')');
  process.exit(bad ? 1 : 0);
}
