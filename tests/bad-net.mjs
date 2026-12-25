// В4: плохая связь для проверок — посредник TCP между телефоном (терминалом) и центром.
// const p = await badNet(<порт центра>)  → p.port; p.freeze() — Wi-Fi пропал без разрыва (байты теряются, сокет «открыт»);
// p.cut() — разрыв и отказ в подключении; p.heal() — связь вернулась (замёрзшие сокеты закрыты).
// ЦУ-2: p.up, p.down — сколько байт прошло к центру и от него; p.slow(<байт в секунду>) — медленная связь (0 — обычная).
import net from 'node:net';

export async function badNet(target) {
  let mode = 'ok', rate = 0;
  const n = { up: 0, down: 0 };
  // медленная связь: кусками по 50 мс, пока получатель не освободится — источник ждёт (как TCP на слабом Wi-Fi)
  const pipe = (from, to, k) => {
    let busy = false;
    const q = [];
    const step = () => {
      const d = q.shift();
      if (!d) { busy = false; from.resume(); return; }
      busy = true;
      const max = rate ? Math.max(1, Math.round(rate / 20)) : d.length;
      if (d.length > max) q.unshift(d.subarray(max));
      if (mode === 'ok' && !to.destroyed) to.write(d.subarray(0, max));
      setTimeout(step, rate ? 50 : 0);
    };
    from.on('data', (d) => {
      if (mode !== 'ok') return;
      n[k] += d.length;
      if (!rate && !busy) { to.write(d); return; }
      q.push(d); from.pause();
      if (!busy) step();
    });
  };
  const pairs = new Set();
  const kill = () => { for (const [a, b] of pairs) { a.destroy(); b.destroy(); } pairs.clear(); };
  const srv = net.createServer((a) => {
    if (mode === 'cut') { a.destroy(); return; }
    if (mode === 'freeze') { a.on('error', () => {}); const p = [a, a]; pairs.add(p); return; }   // подключение повисло
    const b = net.connect({ port: target, host: '127.0.0.1' }), p = [a, b];
    pairs.add(p);
    pipe(a, b, 'up'); pipe(b, a, 'down');
    for (const [x, y] of [[a, b], [b, a]]) { x.on('error', () => {}); x.on('close', () => { if (mode !== 'freeze') { y.destroy(); pairs.delete(p); } }); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return {
    port: srv.address().port,
    get up() { return n.up; }, get down() { return n.down; },
    slow(bytes) { rate = bytes || 0; },
    freeze() { mode = 'freeze'; },
    cut() { mode = 'cut'; kill(); },
    heal() { if (mode === 'freeze') kill(); mode = 'ok'; },
    close() { kill(); srv.close(); },
  };
}
