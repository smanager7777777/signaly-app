// В4: плохая связь для проверок — посредник TCP между телефоном (терминалом) и центром.
// const p = await badNet(<порт центра>)  → p.port; p.freeze() — Wi-Fi пропал без разрыва (байты теряются, сокет «открыт»);
// p.cut() — разрыв и отказ в подключении; p.heal() — связь вернулась (замёрзшие сокеты закрыты).
import net from 'node:net';

export async function badNet(target) {
  let mode = 'ok';
  const pairs = new Set();
  const kill = () => { for (const [a, b] of pairs) { a.destroy(); b.destroy(); } pairs.clear(); };
  const srv = net.createServer((a) => {
    if (mode === 'cut') { a.destroy(); return; }
    if (mode === 'freeze') { a.on('error', () => {}); const p = [a, a]; pairs.add(p); return; }   // подключение повисло
    const b = net.connect({ port: target, host: '127.0.0.1' }), p = [a, b];
    pairs.add(p);
    a.on('data', (d) => { if (mode === 'ok') b.write(d); });
    b.on('data', (d) => { if (mode === 'ok') a.write(d); });
    for (const [x, y] of [[a, b], [b, a]]) { x.on('error', () => {}); x.on('close', () => { if (mode !== 'freeze') { y.destroy(); pairs.delete(p); } }); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return {
    port: srv.address().port,
    freeze() { mode = 'freeze'; },
    cut() { mode = 'cut'; kill(); },
    heal() { if (mode === 'freeze') kill(); mode = 'ok'; },
    close() { kill(); srv.close(); },
  };
}
