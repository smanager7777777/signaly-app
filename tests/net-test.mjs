// СИГНАЛЫ — проверка центра сети (Java, тот же код, что в APK): маршруты, повтор пропущенного,
// общее состояние, «сколько раз взяли» (гонка), две подписи, правила, таймеры, сброс, сохранение; два пульта (ЦУ-1); экран телефона на пульте (ЦУ-2).
// node tests/net-test.mjs   (нужны javac и java)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cls = '/tmp/sg-java' + (process.env.SG_SHIFT || '');   // SG_SHIFT — вторая ветка рядом (mech-common.mjs)
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const javaCls = cls;
export function buildJava() {
  rmSync(cls, { recursive: true, force: true });
  mkdirSync(cls, { recursive: true });
  const src = resolve(root, 'android/app/src/main/java/ru/signaly/net');
  execFileSync('javac', ['-encoding', 'UTF-8', '-Xlint:none', '-d', cls, ...['SgJson', 'SgWs', 'SgCenter', 'SgLight', 'SgAsk', 'SgLink', 'SgSeen', 'SgVad', 'SgVoiceCore', 'SgB64', 'SgReplica', 'SgPhoneCore', 'SgInbox', 'SgCalls'].map((n) => `${src}/${n}.java`),
    resolve(root, 'tests/java/LinkCheck.java'), resolve(root, 'tests/java/LightCheck.java'), resolve(root, 'tests/java/VoiceCheck.java'), resolve(root, 'tests/java/BackupCheck.java'), resolve(root, 'tests/java/ReplicaPhone.java'), resolve(root, 'tests/java/PhoneCheck.java'), resolve(root, 'tests/java/InboxCheck.java'), resolve(root, 'tests/java/CallCheck.java')], { stdio: ['ignore', 'ignore', 'inherit'] });
}

export async function startCenter(port, file, more) {
  const p = spawn('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'ru.signaly.net.SgCenter', String(port), file || '', ...(more || [])], { stdio: ['ignore', 'pipe', 'inherit'] });
  p.out = '';
  p.stdout.on('data', (d) => { p.out += d; });
  await new Promise((ok, fail) => {
    p.stdout.on('data', (d) => { if (String(d).includes('SIGNALY CENTER')) ok(); });
    p.on('exit', (c) => fail(new Error('центр не запустился: ' + c)));
  });
  return p;
}

class Client {
  constructor(url, hello) {
    this.got = [];
    this.ws = new WebSocket(url);
    this.ws.onmessage = (e) => this.got.push(JSON.parse(e.data));
    this.ready = new Promise((r) => { this.ws.onopen = () => { this.send(Object.assign({ t: 'hello' }, hello)); r(); }; });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  async wait(fn, ms = 3000) {
    const t = Date.now() + ms;
    while (Date.now() < t) { const x = this.got.find(fn); if (x) return x; await sleep(20); }
    return null;
  }
  all(fn) { return this.got.filter(fn); }
  close() { this.ws.close(); }
}

if (process.argv[1] && process.argv[1].endsWith('net-test.mjs')) {
  console.log('Центр сети (Java)');
  buildJava();
  const link = spawn('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'LinkCheck'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let linkOut = '';
  link.stdout.on('data', (d) => { linkOut += d; });
  const linkDone = new Promise((r) => link.on('exit', r));
  const voice = spawn('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'VoiceCheck'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let voiceOut = '';
  voice.stdout.on('data', (d) => { voiceOut += d; });
  const voiceDone = new Promise((r) => voice.on('exit', r));
  // П17: запасной центр — копия на телефонах, подъём из копии, старый центр уступает, файл
  const backup = spawn('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'BackupCheck'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let backupOut = '';
  backup.stdout.on('data', (d) => { backupOut += d; });
  const backupDone = new Promise((r) => backup.on('exit', r));

  const file = '/tmp/sg-center-test.json';
  if (existsSync(file)) rmSync(file);
  const port = 18790;
  let center = await startCenter(port, file);
  const url = 'ws://127.0.0.1:' + port;

  const A = new Client(url, { role: 'phone', dev: 'dA', acc: 'aA', name: 'Инженер' });
  const B = new Client(url, { role: 'phone', dev: 'dB', acc: 'aB', name: 'Медик' });
  const M = new Client(url, { role: 'master', dev: 'dM', name: 'Мастер' });
  const T = new Client(url, { role: 'terminal', dev: 'dT', name: 'Терминал' });
  await Promise.all([A.ready, B.ready, M.ready, T.ready]);
  const wA = await A.wait((m) => m.t === 'welcome');
  ok(wA && wA.epoch && typeof wA.now === 'number', 'welcome: эпоха и время центра');
  const peers = await M.wait((m) => m.t === 'peers' && m.peers.length === 4);
  ok(!!peers, 'мастер видит список телефонов (4)');

  // личное сообщение
  A.send({ t: 'msg', id: 'm1', to: ['acc:aB'], kind: 'chat', body: { text: 'привет' } });
  ok(!!(await B.wait((m) => m.t === 'msg' && m.body.text === 'привет')), 'личное сообщение дошло адресату');
  ok(!!(await M.wait((m) => m.t === 'msg' && m.id === 'm1')), 'мастер видит личную переписку (В2)');
  ok(!!(await A.wait((m) => m.t === 'ack' && m.id === 'm1' && m.seq === 1)), 'отправитель получил подтверждение с номером');
  await sleep(200);
  ok(!T.all((m) => m.id === 'm1').length, 'терминал личное не получает');
  A.send({ t: 'msg', id: 'm1', to: ['acc:aB'], kind: 'chat', body: { text: 'привет' } });
  ok(!!(await A.wait((m) => m.t === 'ack' && m.dup)), 'повтор того же сообщения не дублируется');
  ok(B.all((m) => m.id === 'm1').length === 1, 'адресат получил его один раз');

  // общий канал
  B.send({ t: 'msg', id: 'm2', to: ['all'], kind: 'chat', body: { text: 'всем' } });
  ok(!!(await A.wait((m) => m.id === 'm2')) && !!(await T.wait((m) => m.id === 'm2')), 'общий канал: всем и терминалу');

  // общее состояние
  M.send({ t: 'set', key: 'alarm', value: { on: true, id: 'al1' } });
  ok(!!(await B.wait((m) => m.t === 'state' && m.key === 'alarm' && m.value.on)), 'аварийный режим включён у всех (состояние)');

  // повтор пропущенного после разрыва
  B.close();
  await sleep(200);
  A.send({ t: 'msg', id: 'm3', to: ['acc:aB'], kind: 'chat', body: { text: 'пока тебя не было' } });
  await A.wait((m) => m.t === 'ack' && m.id === 'm3');
  const B2 = new Client(url, { role: 'phone', dev: 'dB', acc: 'aB', epoch: wA.epoch, since: 2 });
  await B2.ready;
  ok(!!(await B2.wait((m) => m.id === 'm3')), 'после переподключения пришло пропущенное');
  ok(!B2.all((m) => m.id === 'm1' || m.id === 'm2').length, 'уже полученное не повторяется');
  const w2 = await B2.wait((m) => m.t === 'welcome');
  ok(w2 && w2.state.alarm && w2.state.alarm.on, 'после переподключения состояние приходит в welcome');

  // ограниченный код: 8 доз, одна в руки, 12 одновременных запросов от 10 персонажей
  const many = [];
  for (let i = 0; i < 10; i++) {
    const c = new Client(url, { role: 'phone', dev: 'r' + i, acc: 'p' + i });
    many.push(c);
  }
  await Promise.all(many.map((c) => c.ready));
  many.forEach((c, i) => c.send({ t: 'claim', id: 'c' + i, key: 'box', limit: 8, per: true }));
  many[0].send({ t: 'claim', id: 'c0b', key: 'box', limit: 8, per: true });
  many[1].send({ t: 'claim', id: 'c1b', key: 'box', limit: 8, per: true });
  const res = [];
  for (const c of many) for (const m of await Promise.all([c.wait((m) => m.t === 'claimed' && !m.id.endsWith('b')), c.wait((m) => m.t === 'claimed' && m.id.endsWith('b'), 500)])) if (m) res.push(m);
  const okN = res.filter((r) => r.ok).length;
  ok(okN === 8, 'ящик на 8 доз: выдано ровно 8 из 12 запросов (' + okN + ')');
  // порядок в гонке любой: повторный запрос получает «уже получили», если первый успел взять дозу, иначе «пусто»
  const okIds = new Set(res.filter((r) => r.ok).map((r) => r.id));
  ok(res.length === 12 && res.filter((r) => !r.ok).every((r) => r.reason === 'empty' || r.reason === 'mine'), 'отказы — только «пусто» или «уже получили»');
  ok(['c0', 'c1'].every((id) => !okIds.has(id) || res.find((r) => r.id === id + 'b').reason === 'mine'), 'второй раз тому же персонажу — «уже получили»');
  ok(new Set(res.filter((r) => r.ok).map((r) => r.n)).size === 8, 'у каждой выдачи свой номер (1…8)');
  ok(!!(await T.wait((m) => m.t === 'state' && m.key === 'claim:box' && m.value.n === 8)), 'терминал видит, сколько взяли');

  // одноразовая ампула: два почти одновременных скана
  A.send({ t: 'claim', id: 'amp-A', key: 'amp', limit: 1 });
  B2.send({ t: 'claim', id: 'amp-B', key: 'amp', limit: 1 });
  const ra = await A.wait((m) => m.id === 'amp-A'), rb = await B2.wait((m) => m.id === 'amp-B');
  ok(ra && rb && ra.ok !== rb.ok && [ra, rb].find((r) => !r.ok).reason === 'empty', 'ампула: первому — доза, второму — «пусто»');

  // две подписи
  A.send({ t: 'claim', id: 's1', key: 'sign:door', sign: 2, window: 30 });
  const s1 = await A.wait((m) => m.id === 's1');
  ok(s1 && !s1.ok && s1.reason === 'wait' && s1.have === 1, 'первая подпись: ждём вторую');
  B2.send({ t: 'claim', id: 's2', key: 'sign:door', sign: 2, window: 30 });
  const s2 = await B2.wait((m) => m.id === 's2');
  ok(s2 && s2.ok && s2.signers.length === 2, 'вторая подпись: код сработал');
  ok(!!(await A.wait((m) => m.t === 'msg' && m.kind === 'signed' && m.body.key === 'sign:door')), 'первый подписавший получил подтверждение');

  // П-39: один персонаж — один телефон
  const X = new Client(url, { role: 'phone', dev: 'dX', acc: 'aA', name: 'Инженер' });
  await X.ready;
  const busy = await X.wait((m) => m.t === 'busy');
  ok(busy && busy.acc === 'aA', 'второй телефон с тем же персонажем: центр ответил «уже в сети»');
  A.send({ t: 'msg', id: 'mx', to: ['acc:aA'], kind: 'chat', body: { text: 'только первому' } });
  await A.wait((m) => m.t === 'ack' && m.id === 'mx');
  await sleep(200);
  ok(!X.all((m) => m.id === 'mx').length, 'непущенный телефон чужие сообщения не получает');
  const pX = await M.wait((m) => m.t === 'peers' && m.peers.some((p) => p.dev === 'dX'));
  ok(pX && pX.peers.find((p) => p.dev === 'dX').acc == null, 'у мастера он в списке без персонажа');
  X.close();

  // П-40: «от имени» — только мастер; П-42: анонимно
  A.send({ t: 'msg', id: 'as1', to: ['all'], kind: 'chat', body: { text: 'подделка', as: { acc: 'aB', name: 'Медик' } } });
  const as1 = await B2.wait((m) => m.id === 'as1');
  ok(as1 && !as1.body.as, 'игрок не может писать от чужого имени (поле убрано центром)');
  M.send({ t: 'msg', id: 'as2', to: ['all'], kind: 'chat', body: { text: 'от руководителя', as: { acc: '@boss', name: 'Руководитель' } } });
  const as2 = await B2.wait((m) => m.id === 'as2');
  ok(as2 && as2.body.as && as2.body.as.name === 'Руководитель', 'мастер пишет от имени (Руководитель)');
  A.send({ t: 'msg', id: 'an1', to: ['acc:aB'], kind: 'chat', body: { text: 'тайна', anon: true } });
  const an1 = await B2.wait((m) => m.id === 'an1');
  ok(an1 && an1.from.anon && !an1.from.acc && !an1.from.dev, 'анонимное: получатель не знает отправителя');
  const an1m = await M.wait((m) => m.id === 'an1');
  ok(an1m && an1m.from.acc === 'aA', 'анонимное: мастер видит, кто писал');

  // П-43: отложенная отправка
  A.send({ t: 'msg', id: 'L1', to: ['acc:aB'], kind: 'chat', body: { text: 'через полторы секунды' }, at: Date.now() + 1500 });
  const l1 = await A.wait((m) => m.t === 'ack' && m.id === 'L1');
  ok(l1 && l1.later && l1.at > Date.now(), 'отложенное: центр принял и держит');
  const lm = await M.wait((m) => m.t === 'later' && m.list.some((x) => x.id === 'L1'));
  ok(!!lm, 'мастер видит отложенное в списке');
  await sleep(300);
  ok(!B2.all((m) => m.id === 'L1').length, 'адресат пока его не получил');
  const l1got = await B2.wait((m) => m.id === 'L1', 4000);
  ok(l1got && l1got.from.acc === 'aA' && l1got.at - l1.at >= -50, 'отложенное доставлено в срок от имени отправителя');
  ok(!!(await A.wait((m) => m.t === 'ack' && m.id === 'L1' && m.seq > 0)), 'отправитель узнал, что доставлено');
  A.send({ t: 'msg', id: 'L2', to: ['acc:aB'], kind: 'chat', body: { text: 'не дойдёт' }, at: Date.now() + 2000 });
  await M.wait((m) => m.t === 'later' && m.list.some((x) => x.id === 'L2'));
  M.send({ t: 'admin', op: 'drop', id: 'L2' });
  ok(!!(await A.wait((m) => m.t === 'dropped' && m.id === 'L2')), 'мастер удалил отложенное — отправитель узнал');
  ok(!!(await M.wait((m) => m.t === 'later' && !m.list.length)), 'список отложенных пуст');
  await sleep(2400);
  ok(!B2.all((m) => m.id === 'L2').length, 'удалённое не доставлено');

  // правила: событие терминала → уведомление; глава → уведомление через 1 с; повтор каждые 5 с
  M.send({ t: 'rules', ver: 3, list: [
    { id: 'r1', on: 'event', event: 'breach', emit: [{ t: 'msg', to: ['acc:aA'], kind: 'notify', body: { title: 'ПРОБОЙ' } }, { t: 'set', key: 'alarm', value: { on: true, id: 'breach', at: '{{now}}' } }] },
    { id: 'r2', on: 'state', key: 'chapter', n: 2, emit: [{ t: 'msg', to: ['all'], kind: 'notify', body: { title: 'ЧЕРЕЗ СЕКУНДУ' }, delay: 1000 }] },
    { id: 'r3', on: 'every', every: 5000, chapters: [2], emit: [{ t: 'msg', to: ['all'], kind: 'vote', body: { id: 'v{{now}}' } }] }
  ] });
  await sleep(100);
  T.send({ t: 'msg', id: 'e1', to: ['role:master'], kind: 'event', body: { name: 'breach' } });
  ok(!!(await A.wait((m) => m.kind === 'notify' && m.body.title === 'ПРОБОЙ')), 'событие терминала → уведомление инженеру (правило)');
  const al = await B2.wait((m) => m.t === 'state' && m.key === 'alarm' && m.value.id === 'breach');
  ok(al && typeof al.value.at === 'number', 'событие терминала → авария у всех, {{now}} подставлен числом');
  const t0 = Date.now();
  M.send({ t: 'set', key: 'chapter', value: { n: 2, at: t0 } });
  const late = await A.wait((m) => m.kind === 'notify' && m.body.title === 'ЧЕРЕЗ СЕКУНДУ', 4000);
  ok(late && late.at - t0 >= 900, 'глава 2 → уведомление по таймеру через ' + (late ? late.at - t0 : '?') + ' мс');
  const v = await A.wait((m) => m.kind === 'vote', 7000);
  ok(v && /^v\d+$/.test(v.body.id), 'повторяющееся правило (каждые 5 с) запустило голосование ' + (v && v.body.id));
  M.send({ t: 'set', key: 'auto', value: false });
  const before = A.all((m) => m.kind === 'vote').length;
  await sleep(5600);
  ok(A.all((m) => m.kind === 'vote').length === before, 'автоматика выключена мастером — правила молчат');

  // таймер от телефона
  M.send({ t: 'timer', id: 'cd', delay: 600, emit: [{ t: 'set', key: 'countdown', value: { on: false } }] });
  ok(!!(await A.wait((m) => m.key === 'countdown', 3000)), 'таймер: состояние сменилось в срок');

  // П13 (Т4-3): общие переменные — «прибавить» и правила «когда условие станет верным»
  M.send({ t: 'set', key: 'auto', value: true });
  M.send({ t: 'rules', ver: 4, list: [
    { id: 'r4', on: 'state', key: 'var:power', test: { op: '>=', value: 8 }, init: 5, emit: [{ t: 'msg', to: ['acc:aA'], kind: 'notify', body: { title: 'ЭНЕРГИЯ {{now}}', text: 'Теперь {{power}} · {{nobody}}' } }] },
    { id: 'r5', on: 'state', key: 'var:door', test: { op: '=', value: 'open' }, init: 'closed', chapters: [2], emit: [{ t: 'set', key: 'var:power', add: -3, base: 5 }] }
  ] });
  await sleep(100);
  const nPow = () => A.all((m) => m.kind === 'notify' && /^ЭНЕРГИЯ/.test(m.body.title)).length;
  A.send({ t: 'set', key: 'var:power', add: 1, base: 5 });
  const p6 = await B2.wait((m) => m.t === 'state' && m.key === 'var:power');
  ok(p6 && p6.value === 6, 'общая переменная: «+1» без значения — от начального 5 → ' + (p6 && p6.value));
  B.send({ t: 'set', key: 'var:power', add: 1, base: 5 });
  await B2.wait((m) => m.t === 'state' && m.key === 'var:power' && m.value === 7);
  await sleep(150);
  ok(nPow() === 0, 'правило «энергия ≥ 8» молчит при 7');
  T.send({ t: 'set', key: 'var:power', value: 8 });
  ok(!!(await A.wait((m) => m.kind === 'notify' && /^ЭНЕРГИЯ \d+$/.test(m.body.title))), 'терминал записал 8 → правило сработало (уведомление)');
  const nTxt = A.all((m) => m.kind === 'notify' && /^ЭНЕРГИЯ/.test(m.body.title))[0];
  ok(nTxt && nTxt.body.text === 'Теперь 8 · {{nobody}}', 'П16: «{{power}}» в уведомлении подставил центр (неизвестное имя осталось) → ' + (nTxt && nTxt.body.text));
  B2.send({ t: 'msg', id: 'n-var', to: ['acc:aA'], kind: 'notify', body: { title: 'ЗАРЯД {{power}}', text: 'ok' } });
  const nB = await A.wait((m) => m.id === 'n-var');
  ok(nB && nB.body.title === 'ЗАРЯД 8', 'П16: уведомление с телефона — тоже со значением центра');
  T.send({ t: 'set', key: 'var:power', value: 9 });
  await sleep(300);
  ok(nPow() === 1, 'условие уже верное (9) — второй раз не срабатывает');
  T.send({ t: 'set', key: 'var:power', value: 2 });
  T.send({ t: 'set', key: 'var:power', value: 12 });
  await sleep(300);
  ok(nPow() === 2, 'стало ложным и снова верным — сработало ещё раз');
  A.send({ t: 'set', key: 'var:door', value: 'Open ' });
  const p9 = await B2.wait((m) => m.t === 'state' && m.key === 'var:power' && m.value === 9 && B2.got.indexOf(m) > B2.got.findIndex((x) => x.key === 'var:power' && x.value === 12), 2000);   // В4: не прежняя 9
  ok(!!p9, 'текст сравнивается без регистра и пробелов; действие правила — «−3» к общей переменной (12 → 9)');

  // П15: предел общей переменной (bounds) и правило «упёрлась в предел» (limit)
  M.send({ t: 'rules', ver: 5, list: [
    { id: 'lim-power', on: 'bounds', key: 'var:power', emit: [], min: 0, max: 10 },
    { id: 'init-heat', on: 'init', key: 'var:heat', value: 3, emit: [] },
    { id: 'r6', on: 'limit', key: 'var:power', side: 'max', emit: [{ t: 'msg', to: ['acc:aA'], kind: 'notify', body: { title: 'РЕАКТОР ЗАРЯЖЕН' } }] }
  ] });
  await sleep(100);
  B2.send({ t: 'msg', id: 'n-init', to: ['acc:aA'], kind: 'notify', body: { title: 'НАГРЕВ {{heat}}' } });
  const nI = await A.wait((m) => m.id === 'n-init');
  ok(nI && nI.body.title === 'НАГРЕВ 3', 'П16: переменную ещё никто не записал — в уведомлении начальное значение из пакета (правило init)');
  const nFull = () => A.all((m) => m.kind === 'notify' && m.body.title === 'РЕАКТОР ЗАРЯЖЕН').length;
  A.send({ t: 'set', key: 'var:power', add: 1 });
  ok(!!(await B2.wait((m) => m.t === 'state' && m.key === 'var:power' && m.value === 10, 2000)), 'предел: 9 + 1 = 10');
  await sleep(150);
  ok(nFull() === 0, 'до предела правило «упёрлась в предел» молчит');
  A.send({ t: 'set', key: 'var:power', add: 1 });
  ok(!!(await A.wait((m) => m.kind === 'notify' && m.body.title === 'РЕАКТОР ЗАРЯЖЕН', 2000)), '10 + 1 — упёрлась в наибольшее: уведомление');
  const big = () => B2.all((m) => m.t === 'state' && m.key === 'var:power' && m.value > 10).length, big0 = big();
  T.send({ t: 'set', key: 'var:power', value: 15 });
  await sleep(400);
  ok(big() === big0 && nFull() === 2, 'терминал записал 15 — у всех 10, правило сработало снова');
  T.send({ t: 'set', key: 'var:power', value: -4 });
  ok(!!(await B2.wait((m) => m.t === 'state' && m.key === 'var:power' && m.value === 0, 2000)), 'меньше наименьшего — 0');
  await sleep(150);
  ok(nFull() === 2, 'правило «наибольшее» на наименьшее не срабатывает');

  // П20: личные переменные (var:имя@id), предел у каждого, «@#номер» с терминала, окно «за N мин» и «тому, у кого сработало»
  M.send({ t: 'rules', ver: 6, list: [
    { id: 'lim-hk@aA', on: 'bounds', key: 'var:hk@aA', emit: [], min: 0, max: 3 },
    { id: 'lim-hk@aB', on: 'bounds', key: 'var:hk@aB', emit: [], min: 0, max: 10 },
    { id: 'init-hk@aB', on: 'init', key: 'var:hk@aB', value: 5, emit: [] },
    { id: 'win-hk@aA:0.05', on: 'win', key: 'var:hk@aA', min: 0.05, emit: [] },
    { id: 'hot@aA', on: 'state', key: 'win:hk@aA:0.05', test: { op: '>=', value: 2 }, init: 0, emit: [{ t: 'msg', to: ['acc:aA'], kind: 'notify', body: { title: 'ПЕРЕГРЕВ {{hk@aA}}' } }] },
    { id: 'accs', on: 'accs', list: [{ id: 'aA', num: '7', name: 'А' }, { id: 'aB', num: '', name: 'Б' }], vars: ['hk'], emit: [] }
  ] });
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'accs' && m.value.length === 2, 2000)), 'П20: центр кладёт персонажей (номер → id) в состояние «accs» — для терминала');
  const hot = () => A.all((m) => m.kind === 'notify' && /^ПЕРЕГРЕВ/.test(m.body.title)).length;
  A.send({ t: 'set', key: 'var:hk@aA', add: 1 });
  ok(!!(await B2.wait((m) => m.t === 'state' && m.key === 'var:hk@aA' && m.value === 1, 2000)), 'П20: личная у А: 0 + 1 = 1 (видят все)');
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'win:hk@aA:0.05' && m.value === 1, 2000)), 'П20: окно «за N мин» — сумма прибавлений 1');
  T.send({ t: 'set', key: 'var:hk@#7', add: 1 });
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'var:hk@aA' && m.value === 2, 2000)), 'П20: терминал прибавил по номеру сотрудника «@#7» → у А 2');
  const h1 = await A.wait((m) => m.kind === 'notify' && /^ПЕРЕГРЕВ/.test(m.body.title), 2000);
  ok(h1 && h1.body.title === 'ПЕРЕГРЕВ 2', 'П20: за окно 2 — правило «у кого стала ≥ 2» шлёт тому, у кого сработало, «{{hk@aA}}» = 2 → ' + (h1 && h1.body.title));
  A.send({ t: 'set', key: 'var:hk@aA', add: 5 });
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'var:hk@aA' && m.value === 3, 2000)), 'П20: предел у каждого свой — у А не больше 3');
  B2.send({ t: 'set', key: 'var:hk@aB', add: 1 });
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'var:hk@aB' && m.value === 6, 2000)), 'П20: у Б своё начальное 5 → 6 (у А не изменилось)');
  await sleep(300);
  ok(hot() === 1, 'П20: условие окна уже верное — второй раз не срабатывает');
  ok(!!(await A.wait((m) => m.t === 'state' && m.key === 'win:hk@aA:0.05' && m.value === 0, 6000)), 'П20: окно остыло — сумма 0 (центр пересчитывает сам)');
  A.send({ t: 'set', key: 'var:hk@aA', value: 0 });
  A.send({ t: 'set', key: 'var:hk@aA', add: 1 });
  A.send({ t: 'set', key: 'var:hk@aA', add: 1 });
  ok(!!(await A.wait((m) => m.kind === 'notify' && /^ПЕРЕГРЕВ/.test(m.body.title) && hot() === 2, 3000)), 'П20: после остывания — снова 2 за окно — сработало ещё раз');

  // сохранение: центр перезапускается
  await sleep(2600);
  center.kill();
  await sleep(300);
  center = await startCenter(port, file);
  const C = new Client(url, { role: 'phone', dev: 'dC', acc: 'aB', epoch: wA.epoch, since: 0 });
  await C.ready;
  const wc = await C.wait((m) => m.t === 'welcome');
  ok(wc && wc.epoch === wA.epoch && wc.state.alarm && wc.state.chapter.n === 2, 'после перезапуска центр помнит состояние');
  ok(!!(await C.wait((m) => m.id === 'm3')), 'после перезапуска центр помнит переписку');
  C.send({ t: 'claim', id: 'again', key: 'box', limit: 8, per: true });
  const again = await C.wait((m) => m.id === 'again');
  ok(again && !again.ok, 'после перезапуска счёт выдач сохранён');

  // сброс мастером
  const M2 = new Client(url, { role: 'master', dev: 'dM' });
  await M2.ready;
  M2.send({ t: 'admin', op: 'reset' });
  const rs = await C.wait((m) => m.t === 'reset');
  ok(rs && rs.epoch !== wA.epoch, 'сброс центра: новая эпоха у всех');

  // обычный браузер по адресу центра видит «центр работает»
  const page = await fetch('http://127.0.0.1:' + port + '/').then((r) => r.text()).catch(() => '');
  ok(page.includes('SIGNALY CENTER OK'), 'страница центра в браузере');

  // В4: телефон сломался — персонаж входит на другом: копия данных с прежнего — до welcome, пропущенное — с её места
  const U = `ws://127.0.0.1:${port}`, who = (dev, more) => new Client(U, Object.assign({ role: 'phone', dev, acc: 'kx', name: 'Икс' }, more));
  const k1 = who('K1'); await k1.ready; const w1 = await k1.wait((o) => o.t === 'welcome');
  ok(w1.rel === 1 && !k1.all((o) => o.t === 'keep').length, 'В4: первый телефон персонажа — копии нет');
  k1.send({ t: 'msg', id: 'kx-1', to: ['acc:kx'], kind: 'open', body: { blocks: ['b1'] } }); const sk1 = (await k1.wait((o) => o.id === 'kx-1' && o.seq)).seq;
  k1.send({ t: 'keep', seq: sk1, data: { unlocked: ['b1'], storyRead: { b1: 1 } } }); await sleep(100); k1.close(); await sleep(200);
  const kA = who('KA', { acc: 'ky' }); await kA.ready;
  kA.send({ t: 'msg', id: 'kx-2', to: ['acc:kx'], kind: 'open', body: { blocks: ['b2'] } });
  for (let i = 0; i < 450; i++) kA.send({ t: 'msg', id: 'kc-' + i, to: ['acc:kx'], kind: 'chat', body: { text: 'т' + i } });
  await sleep(500);
  const k2 = who('K2', { epoch: w1.epoch, since: 999999 }); await k2.ready; await k2.wait((o) => o.id === 'kc-449');
  const iK = k2.got.findIndex((o) => o.t === 'keep'), iW = k2.got.findIndex((o) => o.t === 'welcome');
  ok(iK === 0 && iW === 1 && k2.got[0].data.unlocked[0] === 'b1' && k2.got[0].seq === sk1, 'В4: другой телефон — сначала копия данных, потом welcome');
  ok(k2.all((o) => o.kind === 'chat').length >= 399 && k2.all((o) => o.id === 'kx-2').length === 1 && !k2.all((o) => o.id === 'kx-1').length, 'В4: пропущенное — с места копии; «открыть файл» старше 400 сообщений не теряется');
  k2.close(); kA.close(); await sleep(150);
  const k3 = who('K1', { epoch: w1.epoch, since: sk1 }); await k3.ready; await k3.wait((o) => o.t === 'welcome'); ok(!k3.all((o) => o.t === 'keep').length, 'В4: прежнему телефону его же копию не присылают'); k3.close(); await sleep(200);
  // В4: ответ «можно взять» не дошёл — телефон отменяет, код снова свободен
  const k4 = who('K4'); await k4.ready; await k4.wait((o) => o.t === 'welcome');
  k4.send({ t: 'claim', id: 'cz1', key: 'code:z', limit: 1 }); await k4.wait((o) => o.t === 'claimed' && o.id === 'cz1');
  k4.send({ t: 'unclaim', id: 'cz1', cs: 'q', cn: 1 }); k4.send({ t: 'unclaim', id: 'cz1', cs: 'q', cn: 1 });
  k4.send({ t: 'claim', id: 'cz2', key: 'code:z', limit: 1 }); const cz2 = await k4.wait((o) => o.t === 'claimed' && o.id === 'cz2');
  k4.send({ t: 'claim', id: 'cz3', key: 'code:z', limit: 1 }); const cz3 = await k4.wait((o) => o.t === 'claimed' && o.id === 'cz3');
  ok(cz2 && cz2.ok && cz3 && !cz3.ok, 'В4: отменённая выдача возвращается один раз'); k4.close();

  // В5: два телефона записали один ключ почти разом; первый переподключился и повторил своё — центр возвращает ему нынешнее значение
  const k5 = who('K5'), k6 = who('K6'); await k5.ready; await k6.ready; await k5.wait((o) => o.t === 'welcome'); await k6.wait((o) => o.t === 'welcome');
  k5.send({ t: 'set', key: 'req:x', value: { at: 1 }, cs: 'w5', cn: 1 }); await k6.wait((o) => o.t === 'state' && o.key === 'req:x' && o.value.at === 1);
  k6.send({ t: 'set', key: 'req:x', value: { at: 2 }, cs: 'w6', cn: 1 }); await k5.wait((o) => o.t === 'state' && o.key === 'req:x' && o.value.at === 2);
  k5.send({ t: 'set', key: 'req:x', value: { at: 1 }, cs: 'w5', cn: 1 }); await sleep(300);
  const r5 = k5.all((o) => o.t === 'state' && o.key === 'req:x').map((o) => o.value.at).join(), r6 = k6.all((o) => o.t === 'state' && o.key === 'req:x').map((o) => o.value.at).join();
  k6.send({ t: 'set', key: 'req:x', value: { at: 2 }, cs: 'w6', cn: 1 }); await sleep(200);
  ok(r5 === '1,2,2' && r6 === '1,2' && k6.all((o) => o.t === 'state' && o.key === 'req:x').length === 2, 'В5: повтор уже принятого — приславшему нынешнее значение, если оно другое; остальным ничего: ' + r5 + ' / ' + r6);
  k5.close(); k6.close();

  // ЦУ-1: два пульта сразу — {act}: то же действие с другого пульта за 4 с не выполняется; просроченное (ttl) — тоже; кто что сделал — всем пультам
  const P1 = new Client(url, { role: 'master', dev: 'ph', acc: null, name: 'Мастер' }), P2 = new Client(url, { role: 'master', dev: 'pc', acc: null, name: 'Ноутбук мастера' }), Pl = new Client(url, { role: 'phone', dev: 'pl7', acc: 'aQ7', name: 'Q7' });
  for (const c of [P1, P2, Pl]) { await c.ready; await c.wait((o) => o.t === 'welcome'); }
  let an = 0;
  const act = (c, o, k, n, more) => c.send(Object.assign({ cs: 'a' + (c === P1 ? 1 : 2), cn: ++an, act: Object.assign({ id: 'act' + an, k, n, at: Date.now() }, more) }, o));
  const add = { t: 'set', key: 'var:q7', add: 1, base: 0 };
  act(P1, add, 'q7+1', 'Энергия +1'); await sleep(100); act(P2, add, 'q7+1', 'Энергия +1'); await sleep(300);
  const vals = () => Pl.all((o) => o.t === 'state' && o.key === 'var:q7').map((o) => o.value).join();
  const dup = P2.got.find((o) => o.t === 'acted' && o.dup);
  ok(vals() === '1' && dup && dup.by.name === 'Мастер' && !P1.got.some((o) => o.t === 'acted' && o.dup), 'ЦУ-1: одно и то же с двух пультов почти разом — выполнено один раз, второму — кто уже сделал');
  act(P1, add, 'q7+1', 'Энергия +1'); await sleep(200);
  ok(vals() === '1,2', 'ЦУ-1: тот же пульт нажал ещё раз — выполнено (это не повтор)');
  act(P1, { t: 'set', key: 'alarm', value: { on: true } }, 'al1', 'Авария'); await sleep(150); act(P2, { t: 'set', key: 'alarm', value: { on: false } }, 'al0', 'Снять'); act(P2, { t: 'set', key: 'alarm', value: { on: true } }, 'al1', 'Авария'); await sleep(200);
  ok(Pl.all((o) => o.t === 'state' && o.key === 'alarm').map((o) => o.value.on).join() === 'true,false,true', 'ЦУ-1: включил — другой выключил и снова включил: выполнено всё, ключ между ними меняли');
  act(P1, { t: 'set', key: 'alarm', value: null }, 'al-', 'x');
  act(P2, { t: 'msg', id: 'late7', to: ['all'], kind: 'notify', body: { title: 'поздно' } }, 'ntf7', 'Поздно', { at: Date.now() - 30000, ttl: 20000 }); await sleep(200);
  ok(!Pl.got.some((o) => o.id === 'late7') && P2.got.some((o) => o.t === 'acted' && o.late), 'ЦУ-1: нажатие с ноутбука, которое дошло через 30 с после обрыва, не выполняется — ноутбуку сказано');
  const id7 = 'two7';
  P1.send({ t: 'set', key: 'x7', value: 1, act: { id: id7, k: 'x7', n: 'Два кадра', at: Date.now() } }); P1.send({ t: 'set', key: 'y7', value: 1, act: { id: id7, k: 'y7', n: 'Два кадра', at: Date.now() } }); await sleep(200);
  ok(P2.all((o) => o.t === 'acted' && o.id === id7).length === 1 && Pl.got.some((o) => o.key === 'y7'), 'ЦУ-1: одно нажатие из нескольких сообщений — выполнено всё, другому пульту — одна строка');
  Pl.send({ t: 'set', key: 'z7', value: 1, act: { id: 'no', k: 'z7', n: 'не пульт', at: Date.now() } }); await sleep(150);
  ok(!P1.got.some((o) => o.t === 'acted' && o.id === 'no') && !Pl.got.some((o) => o.t === 'acted'), 'ЦУ-1: игроку строки пультов не приходят, его пометка ничего не значит');
  const P3 = new Client(url, { role: 'master', dev: 'pc3', acc: null, name: 'Ноутбук мастера' }); await P3.ready; const w3 = await P3.wait((o) => o.t === 'welcome');
  ok((w3.acts || []).some((a) => a.id === id7 && a.by.name === 'Мастер'), 'ЦУ-1: новый пульт получает, кто что сделал раньше');
  P1.got.length = 0; Pl.send({ t: 'stat', ui: { sc: 'ДОК', n: 2, f: ['b1'], gl: [] } }); await sleep(200);
  ok(P1.got.some((o) => o.t === 'ui' && o.dev === 'pl7' && o.ui.n === 2) && !P1.got.some((o) => o.t === 'peers') && !Pl.got.some((o) => o.t === 'ui'), 'ЦУ-1: экран телефона — только пультам и без всего списка');
  Pl.send({ t: 'ping' }); P3.got.length = 0; Pl.send({ t: 'stat', bat: { l: 50, c: false } }); await sleep(200);
  ok((P3.got.find((o) => o.t === 'peers') || { peers: [] }).peers.some((p) => p.dev === 'pl7' && p.ui && p.ui.sc === 'ДОК' && p.bat.l === 50), 'ЦУ-1: и в списке телефонов он остаётся');
  // ЦУ-2: экран телефона — просьба только от мастера и только телефону, копия — только тому пульту; в журнал и в файл не пишется
  const W3 = await P3.wait((o) => o.t === 'peers') && w3, Pw = new Client(url, { role: 'phone', dev: 'pl8', acc: 'aQ8', name: 'Q8' }); await Pw.ready; const w8 = await Pw.wait((o) => o.t === 'welcome');
  ok(W3.scr === 1 && w8.scr === undefined, 'ЦУ-2: центр говорит пульту, что копии экранов умеет; игроку — нет');
  for (const c of [P1, P3, Pl, Pw]) c.got.length = 0;
  P3.send({ t: 'scr', to: 'pl7', id: 1, have: 'h0' }); await sleep(150);
  const q1 = Pl.got.find((o) => o.t === 'scr');
  ok(q1 && q1.ask === 1 && q1.by === 'pc3' && q1.have === 'h0' && Math.abs(q1.at - Date.now()) < 2000 && !Pw.got.some((o) => o.t === 'scr'), 'ЦУ-2: просьба пульта — только этому телефону');
  Pl.send({ t: 'scr', to: 'pc3', id: 1, h: 'h1', f: { items: [['t', 1, 2, 3, 4, 'проба']], w: 400 } }); await sleep(150);
  const f1 = P3.got.find((o) => o.t === 'scr');
  ok(f1 && f1.dev === 'pl7' && f1.id === 1 && f1.h === 'h1' && f1.f.items[0][5] === 'проба' && !P1.got.concat(Pw.got).some((o) => o.t === 'scr'), 'ЦУ-2: копия — только тому пульту, который просил');
  Pl.got.length = 0;
  Pw.send({ t: 'scr', to: 'pl7', id: 2, have: '' }); Pw.send({ t: 'scr', to: 'pl7', ask: 3, by: 'pl8', at: Date.now() }); Pl.send({ t: 'scr', to: 'pl8', id: 4, f: {} }); P3.send({ t: 'scr', to: 'ph', id: 5 }); await sleep(200);
  ok(![Pl, Pw, P1].some((c) => c.got.some((o) => o.t === 'scr')), 'ЦУ-2: игрок просит чужой экран или шлёт копию игроку, пульт просит экран пульта — центр не передаёт');
  // телефон на связи, но не успевает принимать (очередь к нему забита) — просьба пропускается, пульту сразу «слабая связь»
  const slow = net.connect(port, '127.0.0.1'); slow.on('error', () => {});
  await new Promise((r) => { slow.write('GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n'); slow.once('data', r); });
  const hi = Buffer.from(JSON.stringify({ t: 'hello', role: 'phone', dev: 'pl9', acc: 'aQ9', name: 'Q9' })); slow.write(Buffer.concat([Buffer.from([0x81, 0x80 | hi.length, 0, 0, 0, 0]), hi]));
  await sleep(200); slow.pause();
  const bulk = 'я'.repeat(700000);
  for (let k = 0; k < 8; k++) P3.send({ t: 'live', to: ['dev:pl9'], body: { k: 'big', bulk } });
  await sleep(600); P3.got.length = 0;
  P3.send({ t: 'scr', to: 'pl9', id: 6, have: '' });
  const lag = await P3.wait((o) => o.t === 'scr', 3000);
  ok(lag && lag.id === 6 && lag.lag === 1 && lag.dev === 'pl9', 'ЦУ-2: телефон не успевает принимать — просьба пропущена, пульту — «слабая связь»');
  slow.destroy();
  for (const c of [P1, P2, P3, Pl, Pw]) c.close();

  // ЦУ-3: ход игры — центр помнит события и сработавшие правила и говорит их только пультам; «сделать сейчас»; выключенная автоматика и часы главы
  const G1 = new Client(url, { role: 'master', dev: 'g1', acc: null, name: 'Мастер' }), Gp = new Client(url, { role: 'phone', dev: 'g2', acc: 'aG', name: 'G' });
  for (const c of [G1, Gp]) { await c.ready; await c.wait((o) => o.t === 'welcome'); }
  ok(!Gp.got[0].flow && !!G1.got[0].flow, 'ЦУ-3: ход игры в welcome — только пульту');
  const nt = (t, delay) => ({ t: 'msg', to: ['all'], kind: 'notify', body: { title: t }, delay });
  G1.send({ t: 'set', key: 'auto', value: true }); G1.send({ t: 'set', key: 'daydone:1', value: null });
  G1.send({ t: 'rules', ver: 70, list: [
    { id: 'g-ev', on: 'event', event: 'g-go', chapters: [], emit: [nt('ПО СОБЫТИЮ')] },
    { id: 'g-soon', on: 'state', key: 'chapter', n: 1, emit: [nt('ЧЕРЕЗ 0,8 С', 800)] },
    { id: 'g-late', on: 'state', key: 'chapter', n: 1, emit: [nt('ЧЕРЕЗ МИНУТУ', 60000), { t: 'set', key: 'g-x', value: { at: '{{now}}' }, delay: 60000 }] },
    { id: 'g-b', on: 'state', key: 'chapter', n: 1, emit: [nt('ВТОРОЕ', 1500)] },
    { id: 'g-a', on: 'state', key: 'chapter', n: 1, emit: [nt('ПЕРВОЕ', 1200)] },
  ] });
  const titles = () => Gp.all((o) => o.kind === 'notify').map((o) => o.body.title), firedG = () => Object.assign({}, ...G1.all((o) => o.t === 'flow').map((o) => o.fired));
  G1.send({ t: 'set', key: 'chapter', value: { n: 1, at: Date.now(), force: true } }); await Gp.wait((o) => o.t === 'state' && o.key === 'chapter' && o.value.force);   // соединения разные: правила — раньше события
  Gp.send({ t: 'msg', id: 'gg1', to: ['role:terminal'], kind: 'event', body: { name: 'g-go' } }); Gp.send({ t: 'msg', id: 'gg2', to: ['role:terminal'], kind: 'event', body: { name: 'g-go' } });
  await G1.wait((o) => o.t === 'flow' && o.fired['g-ev']); ok(titles().join() === 'ПО СОБЫТИЮ,ПО СОБЫТИЮ' && Math.abs(firedG()['g-ev'] - Date.now()) < 3000 && !firedG()['g-soon'], 'ЦУ-3: правило по событию сработало — пульт знает; отложенное ещё нет');
  G1.send({ t: 'set', key: 'auto', value: false }); await sleep(2600);
  ok(!titles().includes('ЧЕРЕЗ 0,8 С') && !titles().includes('ПЕРВОЕ'), 'ЦУ-3: автоматика выключена — часы главы ждут (раньше приходило)');
  G1.send({ t: 'set', key: 'auto', value: true }); await G1.wait((o) => o.t === 'flow' && o.fired['g-b'], 4000);
  ok(titles().slice(-3).join() === 'ЧЕРЕЗ 0,8 С,ПЕРВОЕ,ВТОРОЕ' && !!firedG()['g-soon'], 'ЦУ-3: включили — накопившееся пришло по порядку времени, не по порядку правил');
  const t7 = Date.now(); G1.send({ t: 'admin', op: 'fire', id: 'g-late', act: { id: 'fire7', k: 'f7', n: 'Сделать сейчас', at: Date.now() } }); const gx = await Gp.wait((o) => o.t === 'state' && o.key === 'g-x');
  ok(titles().slice(-1)[0] === 'ЧЕРЕЗ МИНУТУ' && gx && gx.value.at >= t7 - 1000 && G1.got.some((o) => o.t === 'acted' && o.id === 'fire7'), 'ЦУ-3: «сделать сейчас» — всё правило сразу, {{now}} подставлено, строка пультам');
  Gp.send({ t: 'admin', op: 'fire', id: 'g-ev' }); G1.send({ t: 'admin', op: 'fire', id: 'нет-такого' });
  ok((await G1.wait((o) => o.t === 'flow' && o.miss)).miss === 'нет-такого' && titles().filter((t) => t === 'ПО СОБЫТИЮ').length === 2, 'ЦУ-3: неизвестное правило — сказано; от игрока «сделать сейчас» не принимается');
  G1.send({ t: 'admin', op: 'dump', id: 'dd1' }); const dd = (await G1.wait((o) => o.t === 'dump' && o.id === 'dd1')).data;
  ok(!Object.values(dd.timers).some((x) => x.rid === 'g-late') && dd.evs['g-go'].n === 2 && dd.fired['g-late'] > 0 && dd.flowAt > 0 && Math.abs(dd.at - Date.now()) < 3000, 'ЦУ-3: таймеры сделанного сняты — второй раз само не придёт; всё это — в файле центра');
  Gp.send({ t: 'msg', id: 'gph', to: ['all'], kind: 'chat', body: { text: 'снимок', photo: 'data:' + 'z'.repeat(5000) } }); await sleep(150);
  G1.send({ t: 'admin', op: 'dump', id: 'dd2', light: true }); const d2 = (await G1.wait((o) => o.t === 'dump' && o.id === 'dd2')).data, ph2 = d2.log.find((x) => x.id === 'gph');
  ok(d2.photoCut >= 1 && !ph2.body.photo && ph2.body.photoCut && ph2.body.text === 'снимок', 'ЦУ-3: выгрузка для копии — без снимков, текст на месте');
  const G2 = new Client(url, { role: 'master', dev: 'g3', acc: null, name: 'Ноутбук мастера' }); await G2.ready; const wg = await G2.wait((o) => o.t === 'welcome');
  ok(wg.flow.ev['g-go'].n === 2 && wg.flow.fired['g-ev'] > 0, 'ЦУ-3: новый пульт получает, что уже было');
  // файл старой сборки: событий и правил в нём нет — события из журнала, правила «с этого времени»
  delete dd.evs; delete dd.fired; delete dd.flowAt; G1.send({ t: 'admin', op: 'restore', data: dd }); await sleep(400);
  const G4 = new Client(url, { role: 'master', dev: 'g4', acc: null, name: 'Мастер' }); await G4.ready; const w4 = await G4.wait((o) => o.t === 'welcome');
  ok(w4.flow.ev['g-go'].n === 2 && !Object.keys(w4.flow.fired).length && w4.flow.at > t7, 'ЦУ-3: файл старой сборки — события собраны из журнала, о прежних правилах честно «не известно»');
  G4.send({ t: 'admin', op: 'reset' }); await G4.wait((o) => o.t === 'reset'); const G5 = new Client(url, { role: 'master', dev: 'g5', acc: null, name: 'Мастер' }); await G5.ready;
  ok(!Object.keys((await G5.wait((o) => o.t === 'welcome')).flow.ev).length, 'ЦУ-3: сброс центра стирает и ход игры');
  for (const c of [G1, G2, G4, G5, Gp]) c.close();

  for (const c of [A, M, T, B2, C, M2, ...many]) c.close();
  center.kill();
  await linkDone;
  for (const l of linkOut.trim().split('\n')) console.log(l);
  ok(linkOut.includes('LINK OK'), 'клиент Android (SgLink): очередь и переподключение');
  await voiceDone;
  for (const l of voiceOut.trim().split('\n')) console.log(l);
  // П17 (Т8-6 Б): события телефона в службе
  let phoneOut = '';
  try { phoneOut = execFileSync('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'PhoneCheck'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { phoneOut = String(e.stdout || ''); }
  for (const l of phoneOut.trim().split('\n')) console.log(l);
  ok(phoneOut.includes('PHONE OK'), 'события телефона в службе (SgPhoneCore): встряхнули, положение, экран, «не в приложении», когда работает правило');
  // П19 (замечание 1): state от своего же set (служба того же телефона) доходит до страницы, порядок не путается
  let inboxOut = '';
  try { inboxOut = execFileSync('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'InboxCheck'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { inboxOut = String(e.stdout || ''); }
  for (const l of inboxOut.trim().split('\n')) console.log(l);
  ok(inboxOut.includes('INBOX OK'), 'буфер службы для страницы (SgInbox): ответ центра на свой set не теряется, порядок по номерам');
  // П49 (06, 923): «вызов» в службе — запрос назначающему и голосование звонят, пока не открыли приложение, не дольше срока
  let callOut = '';
  try { callOut = execFileSync('java', ['-Dstdout.encoding=UTF-8', '-cp', cls, 'CallCheck'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { callOut = String(e.stdout || ''); }
  for (const l of callOut.trim().split('\n')) console.log(l);
  ok(callOut.includes('CALL OK'), 'вызов (SgCalls): свой запрос и голосование звонят до срока, пока не открыли приложение; чужое и снятое — нет');
  await backupDone;
  for (const l of backupOut.trim().split('\n')) console.log(l);
  ok(backupOut.includes('BACKUP OK'), 'запасной центр (SgReplica, SgCenter): копия на телефонах, подъём из копии, поиск нового центра, старый уступает, файл');
  ok(voiceOut.includes('VOICE OK'), 'голос (SgVad, SgVoiceCore): детектор голоса, фразы, цифры, предел и пауза через центр');
  console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
  process.exit(failed ? 1 : 0);
}
