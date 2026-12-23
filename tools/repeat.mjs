// СИГНАЛЫ — повтор проверки (П33; 14, ошибки 10 и 17).
//   node tools/repeat.mjs --times 3 -- node tests/mech-spy.mjs playwright /tmp/shots
//       N прогонов подряд (новая проверка — 3 из 3 до пуша); итог «N из N», код 1, если хоть один упал.
//   node tools/repeat.mjs --times 5 --load 2 -- …
//       то же под нагрузкой: 2 процесса крутят процессор (как медленная машина GitHub).
//   node tools/repeat.mjs --retry 1 --clean -- node tests/mech-spy.mjs playwright shots
//       в сборке: упал — порты освобождаются, набор повторяется один раз; прошёл со второго раза —
//       пометка «НЕСТАБИЛЬНО» (и ::warning:: для GitHub) и код 0; упал дважды — код 1.
// --clean: перед каждым прогоном pkill центра (ru.signaly.net.SgCenter) и http.server 876x.
// --log <файл>: вывод всех прогонов ещё и в файл (строки ✗ упавших прогонов — в итоге всегда).
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';

const argv = process.argv.slice(2);
const dd = argv.indexOf('--');
if (dd < 0 || dd === argv.length - 1) {
  console.error('использование: node tools/repeat.mjs [--times N | --retry K] [--load N] [--clean] [--log файл] -- команда …');
  process.exit(2);
}
const opts = argv.slice(0, dd), cmd = argv.slice(dd + 1);
const val = (k, d) => { const i = opts.indexOf(k); return i >= 0 ? opts[i + 1] : d; };
const times = +val('--times', 1), retry = +val('--retry', 0), load = +val('--load', 0), clean = opts.includes('--clean');
const log = val('--log', '');
if (log) writeFileSync(log, '');
const name = cmd.slice(0, 3).join(' ');

function cleanPorts() {
  spawnSync('pkill', ['-f', 'sg-java ru.signaly.net.SgCenter']);
  spawnSync('pkill', ['-f', 'http.server 876']);
  spawnSync('sleep', ['1']);
}
function run(i) {
  return new Promise((done) => {
    if (clean) cleanPorts();
    const t0 = Date.now();
    const p = spawn(cmd[0], cmd.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] });
    const bad = [];
    let tail = '';
    const take = (buf, err) => {
      const s = buf.toString();
      (err ? process.stderr : process.stdout).write(s);
      if (log) appendFileSync(log, s);
      tail = (tail + s).slice(-4000);
      for (const l of s.split('\n')) if (/^\s*✗/.test(l)) bad.push(l.trim());
    };
    p.stdout.on('data', (b) => take(b, false));
    p.stderr.on('data', (b) => take(b, true));
    // 'exit', не 'close': центр (java) и http.server проверки держат вывод открытым и после её падения
    p.on('exit', (code, sig) => { setTimeout(() => { p.stdout.destroy(); p.stderr.destroy(); done({ i, code: code == null ? 1 : code, sec: Math.round((Date.now() - t0) / 1000), bad, tail }); }, 300); });
  });
}

const burners = [];
for (let i = 0; i < load; i++) burners.push(new Worker('for(;;){}', { eval: true }));

const results = [];
let exit = 0;
if (retry > 0) {
  let r;
  for (let a = 0; a <= retry; a++) {
    r = await run(a + 1);
    results.push(r);
    if (r.code === 0) break;
    console.log(`\n[repeat] ${name}: прогон ${a + 1} упал (код ${r.code})` + (a < retry ? ' — повтор' : ''));
  }
  if (r.code !== 0) exit = 1;
  else if (results.length > 1) {
    const why = results.slice(0, -1).flatMap((x) => x.bad.length ? x.bad : ['(код ' + x.code + ': ' + x.tail.trim().split('\n').pop() + ')']);
    console.log(`\n[repeat] НЕСТАБИЛЬНО: ${name} — прошёл с ${results.length}-го раза; в упавшем: ${why.join(' | ')}`);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning title=НЕСТАБИЛЬНО::${name} прошёл с ${results.length}-го раза: ${why.join(' | ').slice(0, 900)}`);
  }
} else {
  for (let i = 1; i <= times; i++) {
    const r = await run(i);
    results.push(r);
    console.log(`\n[repeat] ${name}: прогон ${i}/${times} — ${r.code === 0 ? 'прошёл' : 'УПАЛ'} за ${r.sec} с`);
  }
  const okN = results.filter((r) => r.code === 0).length;
  console.log(`\n[repeat] ${name}: ${okN} из ${times}` + (load ? ` (нагрузка ${load})` : ''));
  for (const r of results.filter((x) => x.code !== 0)) console.log(`  прогон ${r.i}: ${r.bad.join(' | ') || '(код ' + r.code + ')'}`);
  if (okN !== times) exit = 1;
}
for (const w of burners) w.terminate();
process.exit(exit);
