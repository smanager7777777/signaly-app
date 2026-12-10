// СИГНАЛЫ — дешёвые проверки до любого прогона и перед пушем (П33; 14, ошибки Б4, Б10 (П44, Ф-34 а), Б17, Б21, В1, В7, В8, В15).
//   node tools/preflight.mjs           — ветка, node --check изменённых .js/.mjs, Java (если менялась), служебные пометки
//                                        в строках интерфейса, событие `change` в редакторе, повторы id и классов
//   node tools/preflight.mjs --push    — ещё: рабочая копия чистая, будущая голова main без [skip ci], нужные наборы прошли
//                                        для этого дерева (tools/affected-tests.mjs --run)
//   node tools/preflight.mjs --all     — пометки и повторы — по всем файлам src/, не только по изменённым
//   --base <ссылка> (по умолчанию origin/main)
//   Зеркало документов рядом (../signaly-docs или SG_DOCS) — П-… из app/05, которых нет в docs/05, — предупреждение (П34).
// Код выхода 1 — есть ОШИБКИ; ПРЕДУПРЕЖДЕНИЯ не роняют.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { root, changedFiles, setsFor, worktreeTree, passedFor } from './affected-tests.mjs';

const a = process.argv.slice(2);
const val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const base = val('--base', 'origin/main'), push = a.includes('--push'), all = a.includes('--all');
const git = (...x) => execFileSync('git', x, { cwd: root, encoding: 'utf8' }).trim();
const errs = [], warns = [];
const err = (m) => errs.push(m), warn = (m) => warns.push(m);

/* ---------- 1. Ветка (14, В1: клон --branch main; Б19: работа — main или session-NN) ---------- */
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
let hasBase = true;
try { git('rev-parse', '--verify', '--quiet', base); } catch (e) { hasBase = false; }
if (!hasBase) err(`нет ${base}: клон сделан не командой из 14 (git clone --depth 5 --branch main …) — ветка по умолчанию старая (В1)`);
if (!/^(main|session-\d+)$/.test(branch)) err(`ветка «${branch}» — работа идёт в main или session-NN (Б19)`);
if (hasBase && spawnSync('git', ['merge-base', '--is-ancestor', base, 'HEAD'], { cwd: root }).status !== 0)
  err(`${branch} не продолжает ${base} — ветка от старой ветки по умолчанию? (В1)`);

/* ---------- 2. Изменённые файлы ---------- */
const files = hasBase ? changedFiles(base) : [];
const exists = (f) => existsSync(join(root, f));
const walk = (d, out = []) => { for (const n of readdirSync(join(root, d))) { const p = d + '/' + n; if (statSync(join(root, p)).isDirectory()) walk(p, out); else out.push(p); } return out; };

/* ---------- 3. node --check (Б4) ---------- */
for (const f of files.filter((f) => /\.(m?js)$/.test(f) && exists(f))) {
  const r = spawnSync('node', ['--check', f], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) err(`node --check ${f}: ${(r.stderr || '').split('\n').filter(Boolean).slice(0, 4).join(' / ')}`);
}

/* ---------- 4. Java (Б4, В12) ---------- */
if (files.some((f) => /^android\/.*\.java$/.test(f))) {
  const r = spawnSync('node', ['tools/android-check.mjs'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) err('android-check: ' + (r.stdout + r.stderr).trim().split('\n').slice(-5).join(' / '));
}
if (files.some((f) => /^android\/.*\/net\/[^/]+\.java$|^tests\/java\//.test(f))) {
  const r = spawnSync('sh', ['-c', 'mkdir -p /tmp/jc && javac -d /tmp/jc android/app/src/main/java/ru/signaly/net/*.java tests/java/*.java'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) err('javac net + tests/java: ' + (r.stderr || '').trim().split('\n').slice(0, 5).join(' / '));
}

/* ---------- 5. Строки интерфейса: без служебных пометок (В7) ---------- */
// Строковые литералы JS без комментариев; в .html — текст вне <script> и комментариев.
export function jsStrings(src) {
  const out = []; let i = 0, line = 1, prev = '';
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; line += (src.slice(i, end).match(/\n/g) || []).length; i = end; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1, s = '';
      while (j < n && src[j] !== c) { if (src[j] === '\\') { s += src[j + 1] || ''; j += 2; continue; } if (src[j] === '\n') { if (c !== '`') break; line++; } s += src[j]; j++; }
      out.push({ s, line }); i = j + 1; prev = 'x'; continue;
    }
    if (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]|^$|return$/.test(prev)) {   // регулярное выражение
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break; j++; }
      i = j + 1; prev = 'x'; continue;
    }
    if (!/\s/.test(c)) prev = /[\w$]/.test(c) ? (/[\w$]/.test(prev.slice(-1)) ? prev + c : c) : c;
    if (/\w/.test(prev) && prev.length > 6) prev = prev.slice(-6);
    i++;
  }
  return out;
}
const W = '[\\wА-Яа-яЁё]', B = '(?<!' + W + ')', E = '(?!' + W + ')';
const MARK = new RegExp([B + 'Т\\d{2}-\\d+' + E, '\\(П\\d{1,2}[а-я]?\\)', B + 'П-\\d{1,3}' + E, B + 'П\\d{2}' + E, B + '06,\\s?\\d{3}' + E, 'С-ИДЕИ'].join('|'));
const uiFiles = (all ? walk('src') : files.filter(exists)).filter((f) => /^src\/(editor|player|stand)\/.*\.(js|html)$/.test(f));
for (const f of uiFiles) {
  const t = readFileSync(join(root, f), 'utf8');
  const strs = f.endsWith('.js') ? jsStrings(t) : [];
  if (f.endsWith('.html')) {   // текст разметки вне <script>, <style> и <!-- -->
    const keepNl = (m) => m.replace(/[^\n]/g, '');
    t.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, keepNl).split('\n').forEach((l, k) => strs.push({ s: l, line: k + 1 }));
  }
  for (const x of strs) { const m = x.s.match(MARK); if (m) err(`${f}:${x.line}: служебная пометка «${m[0]}» в строке интерфейса — только в комментарии (В7): ${x.s.trim().slice(0, 90)}`); }
}

/* ---------- 6. Редактор: поле — событие input, не change (В8) ---------- */
const added = (f) => {   // добавленные строки файла против base (и рабочей копии)
  if (!hasBase) return [];
  const d = spawnSync('git', ['diff', '-U0', base, '--', f], { cwd: root, encoding: 'utf8' }).stdout || '';
  const out = []; let ln = 0;
  for (const l of d.split('\n')) { const h = l.match(/^@@ .*\+(\d+)/); if (h) { ln = +h[1]; continue; } if (l.startsWith('+') && !l.startsWith('+++')) out.push({ s: l.slice(1), line: ln++ }); }
  return out;
};
const newFile = (f) => hasBase && spawnSync('git', ['cat-file', '-e', base + ':' + f], { cwd: root }).status !== 0;
for (const f of files.filter((f) => /^src\/editor\/.*\.js$/.test(f) && exists(f))) {
  const lines = newFile(f) ? readFileSync(join(root, f), 'utf8').split('\n').map((s, k) => ({ s, line: k + 1 })) : added(f);
  for (const x of lines) if (/['"]change['"]|\bonchange\b|\bchange\s*:/.test(x.s.replace(/\/\/.*$/, '')) && !/select|checkbox|radio|type: ?['"](file|color|range)|['"]file['"]/i.test(x.s))
    err(`${f}:${x.line}: событие change у поля — нужно input (change съедает следующий клик; В8): ${x.s.trim().slice(0, 90)}`);
}

/* ---------- 7. Повторы id и классов (В15) ---------- */
// (а) статичная разметка: один id дважды в одном .html — ошибка
for (const f of walk('src').filter((f) => f.endsWith('.html'))) {
  const seen = {};
  readFileSync(join(root, f), 'utf8').split('\n').forEach((l, k) => { if (/^\s*<script/.test(l)) return; for (const m of l.matchAll(/\bid="([^"$+{}]+)"/g)) (seen[m[1]] = seen[m[1]] || []).push(k + 1); });
  for (const [id, at] of Object.entries(seen)) if (at.length > 1) err(`${f}: id «${id}» дважды (строки ${at.join(', ')}) (В15)`);
}
// (б) новые id в изменённых файлах: такой id уже задан в другом файле src/ — предупреждение (проверить, не тот ли это экран)
const idDefs = {};
const ID_RE = /\bid=\\?["']([\w-]+)\\?["']|\bid: ?['"]([\w-]+)['"]|\.id = ['"]([\w-]+)['"]/g;
const srcFiles = walk('src').filter((f) => /\.(js|html)$/.test(f));
for (const f of srcFiles) readFileSync(join(root, f), 'utf8').split('\n').forEach((l) => { for (const m of l.matchAll(ID_RE)) { const id = m[1] || m[2] || m[3]; (idDefs[id] = idDefs[id] || new Set()).add(f); } });
for (const f of files.filter((f) => /^src\/.*\.(js|html)$/.test(f) && exists(f))) {
  for (const x of (newFile(f) ? [] : added(f))) for (const m of x.s.matchAll(ID_RE)) {
    const id = m[1] || m[2] || m[3];
    const was = hasBase ? srcFiles.filter((g) => g !== f && idDefs[id] && idDefs[id].has(g)) : [];
    if (was.length && !/^(dlg|mg|scr)-?$/.test(id)) warn(`${f}:${x.line}: id «${id}» уже есть в ${was.join(', ')} — искать внутри своего блока (Б10, В15)`);
  }
}
// (в) новые классы CSS: правило для класса, который уже описан в том же файле выше — предупреждение
for (const f of files.filter((f) => /^src\/.*\.css$/.test(f) && exists(f) && !newFile(f))) {
  const old = spawnSync('git', ['show', base + ':' + f], { cwd: root, encoding: 'utf8' }).stdout || '';
  const oldCls = new Set([...old.matchAll(/(^|[\s,}])\.([\w-]+)\s*\{/g)].map((m) => m[2]));
  // правило переписано (старая строка убрана в том же изменении) — не повтор
  const gone = (spawnSync('git', ['diff', '-U0', base, '--', f], { cwd: root, encoding: 'utf8' }).stdout || '').split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---'));
  for (const l of gone) for (const m of l.matchAll(/(^|[\s,}-])\.([\w-]+)\s*\{/g)) oldCls.delete(m[2]);
  for (const x of added(f)) for (const m of x.s.matchAll(/(^|[\s,}])\.([\w-]+)\s*\{/g))
    if (oldCls.has(m[2])) warn(`${f}:${x.line}: класс «.${m[2]}» уже описан — новое правило его переопределит (В15)`);
}

/* ---------- 7а. Гонка с кнопкой окна в проверках (Б10; Ф-34 а, П44) ----------
   Кнопка окна P.dialog действует через 30 мс: клик по ней (#dlg … .btn / button) и следующей строкой — действие
   (enter(, evaluate(, click(, goTab() без ожидания (waitFor, sleep, waitForFunction) — предупреждение. Смотрим только
   добавленные строки изменённых проверок (новый файл — целиком). */
for (const f of files.filter((f) => /^tests\/.*\.mjs$/.test(f) && exists(f))) {
  const all = readFileSync(join(root, f), 'utf8').split('\n');
  const lines = newFile(f) ? all.map((s, k) => ({ s, line: k + 1 })) : added(f);
  for (const x of lines) {
    if (!/#dlg[^'"`]*(\.btn|button)[^;]*\.click\(|#dlg[^'"`]*(\.btn|button)[\s\S]*\)\.click\(/.test(x.s) || /waitFor|sleep\(|waitForFunction/.test(x.s)) continue;
    const nx = (all[x.line] || '').trim();
    if (/\b(enter|goTab)\(|\.evaluate\(|\.click\(/.test(nx) && !/waitFor|sleep\(|waitForFunction/.test(nx))
      warn(`${f}:${x.line}: клик по кнопке окна и сразу действие (строка ${x.line + 1}) — кнопка действует через 30 мс: ждать её результата (Б10, Ф-34)`);
  }
}

/* ---------- 8. Перед пушем (Б17, Б21) ---------- */
if (push) {
  const dirty = git('status', '--porcelain');
  if (dirty) err('рабочая копия не чистая — сначала коммит: ' + dirty.split('\n').slice(0, 5).join('; '));
  // П36 (Т51-У20): смотреть на голову, которая станет головой main: на main — её, на ветке session-NN — голову ветки
  // (после merge --ff-only она и будет головой main); старая голова main с [skip ci] до слияния — не ошибка
  const msg = git('log', '-1', '--format=%B', 'HEAD');
  if (/\[skip ci\]/.test(msg)) err((branch === 'main' ? 'голова main' : `голова ветки ${branch} (после merge --ff-only — голова main)`) + ' с [skip ci] — не будет сборки и релиза (Б21): commit --amend или пустой коммит');
  if (hasBase) {
    const { sets } = setsFor(files);
    const tree = worktreeTree(), ok = passedFor(tree);
    const miss = sets.filter((s) => !ok.includes(s));
    if (miss.length) err('для этого дерева не прошли наборы: ' + miss.join(', ') + ' — node tools/affected-tests.mjs --run (Б17)');
  }
}

/* ---------- 9. П34: решения П-… в зеркале, которых нет в docs/05 (сессия «Терминал» пишет П-… только в зеркало) ---------- */
{
  const mir = process.env.SG_DOCS || join(root, '..', 'signaly-docs'), mf = join(mir, 'app', '05_DECISIONS.md');
  if (existsSync(mf)) {
    const nums = (t) => new Set((t.match(/^\| П-\d+ \|/gm) || []).map((x) => x.slice(2, -2)));
    const here = nums(readFileSync(join(root, 'docs', '05_DECISIONS.md'), 'utf8')), there = nums(readFileSync(mf, 'utf8'));
    const lost = [...there].filter((n) => !here.has(n));
    if (lost.length) warn('в зеркале (app/05) есть ' + lost.join(', ') + ', а в docs/05 нет — перенести строку из зеркала до правки docs/05, иначе копия в конце сессии её затрёт (П34)');
  }
}

console.log(`preflight: ветка ${branch}; изменено ${files.length}: ${files.slice(0, 12).join(', ')}${files.length > 12 ? ' …' : ''}`);
for (const w of warns) console.log('  ПРЕДУПРЕЖДЕНИЕ: ' + w);
for (const e of errs) console.log('  ОШИБКА: ' + e);
console.log(errs.length ? `ОШИБОК: ${errs.length}` : 'ОК' + (warns.length ? ` (предупреждений: ${warns.length})` : ''));
process.exit(errs.length ? 1 : 0);
