/* СИГНАЛЫ — ЦУ-1: найти центр в сетях ноутбука, без ввода адреса.
   Центр — приложение на телефоне мастера, порт 8790. Сначала — шлюзы и .1 каждой сети ноутбука и точки доступа по умолчанию
   (центр обычно на телефоне, который и раздаёт Wi-Fi), затем все адреса каждой подсети /24. Порт открыт — спрашиваем строку
   «SIGNALY CENTER OK»: чужой сервис на том же порту — не центр. Первый ответивший — он и есть. */
'use strict';
const net = require('node:net');
const http = require('node:http');
const os = require('node:os');

const PORT = 8790;
const DEFAULTS = ['192.168.43.1', '192.168.49.1', '172.20.10.1', '192.168.137.1'];

function own() {
  const out = [];
  for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) {
    if ((a.family === 'IPv4' || a.family === 4) && !a.internal && !/^169\.254\./.test(a.address)) out.push(a.address);
  }
  return out;
}
/* адреса по порядку: быстрые (шлюзы), затем подсети целиком; свои — тоже (центр проверки на этом же компьютере) */
function candidates(ips, extra) {
  const nets = [...new Set(ips.map((ip) => ip.split('.').slice(0, 3).join('.')))];
  const first = [...(extra || []), ...nets.flatMap((n) => [n + '.1', n + '.254']), ...DEFAULTS, ...ips, '127.0.0.1'];
  const all = nets.flatMap((n) => Array.from({ length: 254 }, (_, i) => n + '.' + (i + 1)));
  return { first: [...new Set(first)], rest: all.filter((x) => !first.includes(x)) };
}
function open(ip, port, ms) {
  return new Promise((ok) => {
    const s = net.connect({ host: ip, port, timeout: ms });
    const end = (r) => { s.destroy(); ok(r); };
    s.once('connect', () => end(true));
    s.once('timeout', () => end(false));
    s.once('error', () => end(false));
  });
}
function isCenter(ip, port, ms) {
  return new Promise((ok) => {
    const r = http.get({ host: ip, port, path: '/', timeout: ms, agent: false }, (res) => {
      let t = '';
      res.on('data', (d) => { t += d; if (t.length > 4096) { r.destroy(); ok(false); } });
      res.on('end', () => ok(/SIGNALY CENTER/.test(t)));
      res.on('error', () => ok(false));
    });
    r.on('timeout', () => { r.destroy(); ok(false); });
    r.on('error', () => ok(false));
  });
}
async function scan(list, port, skip, ms, width) {
  let found = null, i = 0;
  async function one() {
    while (!found && i < list.length) {
      const ip = list[i++], url = 'ws://' + ip + ':' + port;
      if (skip.has(url)) continue;
      if (await open(ip, port, ms) && await isCenter(ip, port, 2000) && !found) found = url;
    }
  }
  await Promise.all(Array.from({ length: Math.min(width, list.length || 1) }, one));
  return found;
}
let busy = null;
/* skip — адреса центров, которые уступили другому (ws://…); opt — для проверок: {port, ips, extra} */
function find(skip, opt) {
  if (busy) return busy;
  const o = opt || {}, port = o.port || +process.env.SG_CENTER_PORT || PORT, no = new Set(skip || []);
  const c = candidates(o.ips || own(), o.extra);
  busy = (async () => (await scan(c.first, port, no, 900, 24)) || scan(c.rest, port, no, 700, 96))().finally(() => { busy = null; });
  return busy;
}
module.exports = { find, candidates, own, PORT };
