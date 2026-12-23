// СИГНАЛЫ — тестовый пакет сети (вымышленный): общий для net-e2e и проверок механик mech-*.mjs (П25; П36 — через mech-common); в релиз — test-net-pack.sgpack
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const tmp = '/tmp/sg-net';
mkdirSync(tmp, { recursive: true });
/* ---------- тестовый пакет (вымышленный) ---------- */
export const A = 'aA', B = 'aB', C = 'aC';
export const g = {
  chat: { master: 'Руководитель', anon: 'НЕИЗВЕСТНЫЙ', noPaste: true, delayMax: 60, bossColor: '#ffffff', anonColor: '#000000' },
  format: 1, title: 'СЕТЬ-ТЕСТ', version: 3, firstRun: false, masterCode: '98765432', settingsCode: '0000', sounds: true,
  rulesText: 'Пример общих правил: держите телефон при себе, вопросы — мастеру.',   // П40: «Правила» в настройках
  // П54 (К7): окно в конце дня и перерыв после главы 1 (начинает мастер на пульте)
  chapters: [{ id: 'c1', name: 'Глава 1', code: '', endTitle: 'СМЕНА ОКОНЧЕНА', endText: 'Часы главы остановлены. Отдыхайте.',
    inter: { on: true, title: 'ПЕРЕРЫВ', sub: 'МЕЖДУ СМЕНАМИ', screen: 'black', topics: ['Что было сегодня самым странным?', 'Чего ждёте от следующей смены?'], who: { aT: ['Спросите Инженера о реакторе.'] }, btnMin: 1, autoMin: 5 } }, { id: 'c2', name: 'Глава 2', code: '55555', jam: 0, force: 'green', decode: 3, remind2Mp3: 'radio.mp3' }],
  accounts: [
    { id: A, name: 'Инженер Тест', profession: 'Инженер', num: '1', login: '111111', badge: 'ID-ENGIN', spyCode: '7101', spyCodes: [{ code: '7201', video: true }], modules: ['chat', 'notes', 'photo', 'anon', 'delay', 'voice'], voiceMode: 'always',
      colors: { 1: { def: 'blue', pin: 'green' } }, items: [{ type: 'text', text: '**Досье (проба).** Инженер экипажа. Отвечает за реактор и шлюз.' }] },
    { id: B, name: 'Медик Тест', profession: 'Медик', login: '222222', spyCode: 'УХО МЕДИКА', modules: ['chat', 'voice'], voiceMode: 'screen' },
    { id: C, name: 'Пилот Тест', profession: 'Пилот', login: '333333', spyCode: '7103', modules: ['chat', 'voice'], voiceMode: 'button', modState: { notes: 'broken' },
      colors: { 1: { def: 'amber', pin: 'pink' } } },
    { id: 'aD', name: 'Связист Тест', profession: 'Связист', login: '444444', spyCode: '7104', modules: ['chat'] },
    // П24: ещё три персонажа — восемь, как в игре (стенд из 10 «телефонов»: два пульта мастера и восемь персонажей)
    { id: 'aE', name: 'Штурман Тест', profession: 'Штурман', login: '666666', modules: ['chat', 'notes'] },
    { id: 'aF', name: 'Механик Тест', profession: 'Механик', login: '777777', modules: ['chat', 'notes'] },
    { id: 'aG', name: 'Биолог Тест', profession: 'Биолог', login: '888888', modules: ['chat', 'notes'] },
    // П17: тестировщик — в «Заметках» список проверки (новое в сборке, затем всё приложение); текст — tests/tester-note.txt
    { id: 'aT', name: 'Психолог Тест', profession: 'Психолог', num: '7', login: '555555', tester: true, modules: ['chat', 'notes', 'photo', 'anon', 'delay', 'voice', 'spy', 'hack', 'dictate'], voiceMode: 'button', secret: ['photo'],
      rulesText: 'Пример личных правил персонажа: спокойный, внимательный, отвечает коротко.',
      spyKinds: { text: 1, sound: 0, video: 0 }, spyCam: 'both',   // П28 (Т40-11 А): сначала только текст; 7301 — + звук, 7302 — + видео
      // П19: досье тестировщика (нажатие на имя в шапке)
      items: [{ type: 'text', text: '**Досье (проба).** Психолог экипажа и тестировщик приложения: список проверки — в «Заметках».' }],
      notes: [{ id: 'nTest', text: readFileSync(resolve(root, 'tests/tester-note.txt'), 'utf8').trim() }] }],
  blocks: [
    { id: 'b1', title: 'Общая сводка', start: true, items: [{ type: 'text', text: 'Сводка.' }] },
    { id: 'bs', title: 'Секретный отчёт', start: false, items: [{ type: 'text', text: 'Секрет.' }] },
    { id: 'bsh', title: 'Схема для передачи', start: true, who: [A], share: true, items: [{ type: 'text', text: 'Схема.' }] },
    { id: 'bg', title: 'Чужой язык', start: true, garble: 2, items: [{ type: 'text', text: 'ПРАВДА ОТКРЫТА' }] },
    { id: 'bv', title: 'Реактор', start: true, items: [{ type: 'text', text: 'Энергия: {{power}} · шлюз: {{open}}' }] },
    // П17 (Т8-5 А): скрытый блок — только кодом SECRET, в списке не виден
    { id: 'bh', title: 'Тайный журнал', start: false, hidden: true, items: [{ type: 'text', text: 'Запись шпиона.' }] },
    // П32 (06, 171, 172, 198, 552): сюжетные файлы тестировщика (вымышленные) — открывает код FILES; запись, «Прочтено» под таймером (30 с),
    // после «Прочтено» через 5 с — следующий файл со вспышкой и его пара «М»; памятка — в подпапке «Документы/Досье»
    { id: 'bst1', title: 'Журнал смены 1', section: 'Документы', story: true, who: ['aT'], audio: 'ev.mp3', readSec: 30, readDelay: 5,
      readActions: [{ type: 'open', blocks: ['bst2'], to: 'self' }, { type: 'notify', title: 'НОВОЕ ЗАДАНИЕ', text: 'Проверить шлюз по журналу смены 2.', to: 'self' }],
      items: [{ type: 'text', text: '**Смена 1.** Реактор в норме. Шлюз закрыт. Дежурный — Психолог Тест.\n\nДочитайте до конца и нажмите «Прочтено».' }] },
    { id: 'bst2', title: 'Журнал смены 2', section: 'Документы', story: true, who: ['aT'], flash: 'ev.mp4', readSec: 30,
      items: [{ type: 'text', text: '**Смена 2.** Перед текстом — вспышка (видео); при следующих открытиях её нет, она в папке «Видео».' }] },
    // П34 (06, 646): пара «М» — только по полю mOf (по названию — нет)
    { id: 'bst2m', title: 'Журнал смены 2М', section: 'Документы', story: true, readSec: 30, mOf: 'bst2',
      items: [{ type: 'text', text: '**Мысли о смене 2.** Файл «М»: виден только владельцу и только вместе с «Журналом смены 2», передать нельзя.' }] },
    { id: 'bdos', title: 'Памятка экипажа', section: 'Документы/Досье', story: true, who: ['aT'], readSec: 30,
      items: [{ type: 'text', text: '**Памятка.** Не открывайте её 10 минут — придёт «У вас непрочитанный файл», через 20 — второе (голосом), потом окно — каждые 15 минут, пока не откроете.' }] }],
  // П34 (06, 645): голосовое напоминание — две записи по очереди; после него окно — каждые 15 мин, пока файл не открыт
  // П35 (Т50-2 в): у повторного окна свой текст; Т50-5 б: в главе 2 — своя запись голосового (radio.mp3); общие записи игры (П38, Т51-5) приложение не играет — «Проверка» о них предупреждает
  story: { docSecs: false, remind2Mp3: 'ev.mp3', remind2More: ['win.mp3'], remind2Pick: 'seq', remindEvery: 15, remindEveryText: 'Файл всё ещё ждёт: откройте его в «Данных».' },
  shared: [{ name: 'power', label: 'Энергия', value: 5 }, { name: 'open', label: 'Шлюз открыт', value: false }, { name: 'heat', label: 'Нагрев', value: 3 },
    { name: 'charge', label: 'Заряд', value: 0 }, { name: 'shakes', label: 'Встряхиваний', value: 0 },
    // П20: личная «у каждого своя» — у тестировщика своё начальное (1) и свой максимум (5), у остальных — 0 и 3
    { name: 'hacks', label: 'Взломы', value: 0, personal: true, byAcc: { aT: 1 }, maxBy: { aT: 5 } },
    { name: 'tonic', label: 'Тоник', value: 0, personal: true, byAcc: { aA: 1, aB: 2 } }, { name: 'cabTonic', label: 'Тоник в шкафчике', value: 2 },   // П58
    // П30: развилки — «нашёл схему» (условие исхода) и куда записан выбор
    { name: 'found', label: 'Нашёл схему', value: 0, personal: true }, { name: 'bypass', label: 'Обходной канал', value: '', personal: true }],
  // П15: предел энергии 0…10 (центр не даёт выйти), «упёрлась в предел» — правило r3; П20: взломы 0…3 (у тестировщика 0…5)
  limits: [{ var: 'power', min: 0, max: 10 }, { var: 'hacks', min: 0, max: 3 }],
  // П23 (Т32-1 А): окно «за 5 мин» из условий терминала (в игре его пишет «Опубликовать пакет» Twine) — центр считает, пульт показывает
  termWins: [{ var: 'hacks', min: 5, acc: '' }],
  header: { items: [
    // П20: личная в шапке тестировщика — своё значение и «за 1 мин» (сумма прибавлений за окно)
    { var: 'hacks', label: 'ВЗЛОМЫ', show: 'cells', max: 3, who: ['aT'] }, { var: 'hacks', label: 'ЗА 1 МИН', show: 'num', win: 1, who: ['aT'] },{ var: 'power', label: 'ЭНЕРГИЯ', show: 'cells', max: 10, low: 3 }, { var: 'open', label: 'ШЛЮЗ', show: 'num' },
    { var: 'heat', label: 'НАГРЕВ', show: 'cells', max: 30, look: 'bar', fit: true, over: true },
    // П16: слои перезаполнения — 1…10 обычный, 11…20 янтарный, 21…30 сбоят, 31…40 растёт свечение; выше 40 переменная не поднимается
    { var: 'charge', label: 'ЗАРЯД', show: 'cells', max: 10, layers: [{ fx: 'fill' }, { fx: 'color', color: '#ffaa00' }, { fx: 'glitch' }, { fx: 'glow' }] },
    // П19 (замечание 5): пятый показатель — в шапку не помещается (не больше 4), виден в окне по нажатию («+1»)
    { var: 'shakes', label: 'ВСТРЯХ.', show: 'num' }],
    size: 'compact', maxItems: 4,
    info: [{ title: 'Реактор', text: 'Энергия {{power}} из 10.' }], chapters: [{ chapter: 2, sub: '{prof} · ГЛАВА 2', infoTitle: 'СВОДКА ГЛАВЫ 2' }] },
  // П59 (К9): зависимости — начинаются действием (сами — через 120 мин)
  deps: [{ id: 'dpA', name: 'Голод', acc: A, res: ['rsT'], gap: '40, 30', steps: '6, 5, 4', lines1: 'Что-то не так | Потерплю', lines2: 'Кажется, здесь слишком жарко', lines3: 'Невыносимо', stillLines: 'Возьмите телефон', fadeLines: 'Уже не так сильно',
      glitch3: 'g1', cam: true, still: true, vib: true, whisper: 'win.mp3', fromCh: 9, lateFrom: 500, lateTo: 500, lateText: 'Вы чувствуете голод…', lateText2: '…но уже не хочется.' },
    { id: 'dpB', name: 'Раздражение', acc: B, say: true, any: true, sayTo: A, says: 'Отойдите, пожалуйста.', sub: 1, fromCh: 9, lateCh: 0, gap: '40', steps: '6, 5, 4', lines1: 'Он опять здесь' }],
  // П58 (К9): вещество, шкафчик (выдаёт Медик), ящик
  res: [{ id: 'rsT', name: 'Тоник', var: 'tonic', desc: 'Бодрит.', voice: 'тоник', takeText: 'Стало бодрее.', takeActions: [{ type: 'event', name: 'took' }], denyCh: 3, denyText: 'Не помогло.' }],
  cabinet: { on: true, name: 'Шкафчик', code: 'QR-CABINET', res: 'rsT', var: 'cabTonic', medic: B, text: 'Закрыт. Обратитесь к Медику.' },
  boxes: [{ id: 'bx1', name: 'Ящик у шлюза', code: 'QR-BOX', text: 'Обычный ящик.' }],
  // П57 (К5): отсеки — «Насосная» заблокирована (Инженер чинит дверь ключом — открывается), «Склад» неизвестен до главы 2, каюта Медика
  rooms: [
    { id: 'rmP', name: 'Насосная', code: 'QR-PUMP', status: 'locked', text: 'Гудит насос.' },
    { id: 'rmS', name: 'Склад', code: 'QR-STORE', status: 'unknown', byCh: { 2: 'open' } },
    { id: 'rmB', name: 'Каюта Медика', code: 'QR-CAB', status: 'open', owner: B, breakActions: [{ type: 'event', name: 'break_b' }] }],
  apps: [
    { id: 'pT', name: 'Градусник', title: 'ТЕРМОМЕТР ТМ-3', who: [B], start: true, uses: 2, showUses: true },
    { id: 'pL', name: 'Детектор лжи', who: [A], start: false },
    // П25 (06, 149): «держи ровно» — измерение 3 с, пока телефон неподвижен
    { id: 'pO', name: 'Пульсоксиметр', title: 'ПУЛЬСОКСИМЕТР', who: [B], start: true, steady: 3, steadyLevel: 2 },
    // П17 (Т8-5 А): скрытый прибор тестировщика — кодом SPY (или голосом «шпион на связи»), сразу на экране
    { id: 'pS', name: 'Сканер шпиона', title: 'СКАНЕР ШПИОНА', who: ['aT'], start: false, hidden: true },
    // П49 (Т81-8 в): прибор-сканер, который выдаёт задание «при получении»; отвечает на бейдж Инженера
    // П55 (К4-б, К4-в): предметы — окно («?», голосом), чужой QR, одноразовый, передача и обмен
    { id: 'pKl', name: 'Гаечный ключ', who: [A], start: false, desc: 'Закручивает и откручивает.', voice: 'гаечный ключ', give: true },
    { id: 'pFuse', name: 'Предохранитель', who: [A], start: false, uses: 1, gone: true, desc: 'Одноразовый.' },
    { id: 'pRec', name: 'Старая запись', who: [B], start: false, give: true, price: { var: 'hacks', n: 1 } },
    { id: 'pNap', name: 'Сканер напарника', title: 'СКАНЕР НАПАРНИКА', who: ['aT'], start: false, hidden: true }],
  codes: [
    // П32: сюжетные файлы тестировщика
    { id: 'kFiles', code: 'FILES', who: ['aT'], opens: ['bst1', 'bdos'], answer: 'Пришли сюжетные файлы.' },
    // П47 (К6-а): задания тестировщика — закрыты, пока не введён ZDN1 (в других проверках окон «НОВОЕ ЗАДАНИЕ» нет)
    { id: 'kZdn1', code: 'ZDN1', who: ['aT'], answer: 'Задания открыты.', actions: [{ type: 'task', task: 'tt1', op: 'open' }, { type: 'task', task: 'tt3', op: 'open' }] },
    { id: 'kZdnOk1', code: 'ZDN1OK', answer: 'Проверено.', actions: [{ type: 'task', task: 'tt1', op: 'done' }] },
    { id: 'kZdnOk2', code: 'ZDN2OK', answer: 'Отремонтировано.', actions: [{ type: 'task', task: 'tt2', op: 'done' }] },
    { id: 'kZdnOk3', code: 'ZDN3OK', answer: 'Сверено.', actions: [{ type: 'task', task: 'tt3', op: 'done' }] },
    // П48 (К6-б): назначающий — тестировщик; запросы открываются кодами ZDN4…ZDN7
    ...['4', '5', '6', '7'].map((n) => ({ id: 'kZdn' + n, code: 'ZDN' + n, who: ['aT'], answer: 'Задание открыто.', actions: [{ type: 'task', task: 'tt' + n, op: 'open' }] })),
    { id: 'kZdnOk6', code: 'ZDN6OK', answer: 'Готово.', actions: [{ type: 'task', task: 'tt6', op: 'done' }] },
    // П49: прибор при получении, «только нижним», «в сети» и «вызов» (ZDN10 — с любого телефона)
    ...['8', '9'].map((n) => ({ id: 'kZdn' + n, code: 'ZDN' + n, who: ['aT'], answer: 'Задание открыто.', actions: [{ type: 'task', task: 'tt' + n, op: 'open' }] })),
    // П51: особые задания — ZDN11 / ZDN12 открыть, …OK — выполнить
    ...['11', '12'].flatMap((n) => [{ id: 'kZdn' + n, code: 'ZDN' + n, answer: 'Задание открыто.', actions: [{ type: 'task', task: 'tt' + n, op: 'open' }] },
      { id: 'kZdnOk' + n, code: 'ZDN' + n + 'OK', answer: 'Готово.', actions: [{ type: 'task', task: 'tt' + n, op: 'done' }] }]),
    { id: 'kZdn10', code: 'ZDN10', answer: 'Задание открыто.', actions: [{ type: 'task', task: 'tt10', op: 'open' }] },
    { id: 'kNap', code: 'ID-ENGIN', app: 'pNap', answer: 'Напарник найден: начинайте.', actions: [{ type: 'task', task: 'tt8', op: 'done' }] },
    { id: 'kBadge', code: 'BADGE-A', answer: 'Инженер Тест' },
    { id: 'kOx', code: 'BADGE-A', app: 'pO', answer: 'SpO₂ 97 %, пульс 72' },
    // П25 (06, 149): HANDS — уведомление только тем, у кого телефон сейчас в руках
    { id: 'kHands', code: 'HANDS', actions: [{ type: 'notify', title: 'В РУКАХ', text: 'Это видят только те, у кого телефон в руках.', to: 'hands' }] },
    { id: 'kT', code: 'BADGE-A', app: 'pT', answer: '36,6 °C', answers: ['37,2 °C'] },
    { id: 'kL', code: 'BADGE-A', app: 'pL', answer: 'ПРАВДА', answers: ['ЛОЖЬ'], order: 'random' },
    { id: 'kOpenL', code: '7001', who: [A], deniedAsWrong: true, actions: [{ type: 'app', app: 'pL', to: 'self' }] },
    { id: 'kAmp', code: 'AMP1', limit: 1, answer: 'Доза получена', emptyText: 'Ампула пуста', variants: [{ who: [A], answer: 'Инженеру: прилив сил' }] },
    { id: 'kBox', code: 'BOX8', limit: 8, perAcc: true, showLeft: true, answer: 'Стимулятор', mineText: 'Вы уже получили свою дозу' },
    { id: 'kDoor', code: 'DOOR', sign: 2, signWindow: 60, answer: 'Дверь открыта' },
    { id: 'kAl', code: 'ALARM1', actions: [{ type: 'alarm', alarm: 'al1', on: true }] },
    { id: 'kAlOff', code: 'ALOFF', actions: [{ type: 'alarm', on: false }] },
    { id: 'kGl', code: 'GL1', actions: [{ type: 'glitch', glitch: 'g1', to: 'self' }] },
    { id: 'kRep', code: 'REP', actions: [{ type: 'module', module: 'notes', on: 'on', to: 'self' }] },
    // голос (П-58): «императив блок» — сбой, «слава лидеру» — сказать или напечатать; ключевой телефон (Инженер) — второй и оба
    { id: 'kV1', code: '', voice: 'императив блок', actions: [{ type: 'glitch', glitch: 'gV', to: 'self' }] },
    { id: 'kV2', code: 'СЛАВА ЛИДЕРУ', voice: 'слава лидеру', actions: [{ type: 'fix', glitch: 'gV', to: 'self' }] },
    { id: 'kV3', code: '', voice: 'императив блок второй', who: [A], voiceMax: 1, actions: [{ type: 'glitch', glitch: 'gV', to: [B] }] },
    { id: 'kV4', code: '', voice: 'императив блок оба', who: [A], actions: [{ type: 'glitch', glitch: 'gV', to: [A, B] }] },
    { id: 'kV5', code: '', voice: 'слава лидеру второй', who: [A], actions: [{ type: 'fix', glitch: 'gV', to: [B] }] },
    { id: 'kV6', code: '', voice: 'слава лидеру оба', who: [A], actions: [{ type: 'fix', glitch: 'gV', to: [A, B] }] },
    { id: 'kV9', code: '', voice: 'сигнал терминалу', term: true, who: [C] },
    { id: 'kV7', code: '', voice: 'внимание экипаж', voiceMax: 1, voiceEvery: 60, actions: [{ type: 'notify', title: 'ВНИМАНИЕ ЭКИПАЖ', text: 'Вы сказали первым.', to: 'self' }] },
    { id: 'kV8', code: '4242', answer: 'ГОЛОС: КОД ПРИНЯТ' },
    { id: 'kPow', code: 'POW+', actions: [{ type: 'term', name: 'power', op: 'add', value: '1' }] },
    { id: 'kPowQ', code: 'POWQ', answer: 'Сейчас {{power}}' },
    { id: 'kGate', code: 'GATE', answer: 'Шлюз открыт', when: [{ var: 'power', op: '>=', value: '8' }, { var: 'open', op: '=', value: 'да' }] },
    // П15: шлюз — кодами; нагрев (перегрузка шкалы); режимы отказа «когда»
    { id: 'kOpen', code: 'OPEN', answer: 'Шлюз: {{open}}', actions: [{ type: 'term', name: 'open', value: 'да' }] },
    { id: 'kShut', code: 'SHUT', answer: 'Шлюз: {{open}}', actions: [{ type: 'term', name: 'open', value: 'нет' }] },
    { id: 'kHeat', code: 'HEAT+', actions: [{ type: 'term', name: 'heat', op: 'add', value: '10' }] },
    { id: 'kHeat0', code: 'HEAT0', actions: [{ type: 'term', name: 'heat', value: '3' }] },
    // П16: проба голоса — пароли разной длины (короткий — часть длинных; длинная фраза важнее короткой)
    { id: 'kP1', code: '', voice: 'апельсин', answer: 'ПАРОЛЬ 1 (1 слово)', note: 'проба голоса' },
    { id: 'kP2', code: '', voice: 'зелёный апельсин лежит в траве', answer: 'ПАРОЛЬ 2 (5 слов)', note: 'проба голоса' },
    { id: 'kP3', code: '', voice: 'зелёный апельсин лежит в траве и готовится быть съеденным мной сегодня', answer: 'ПАРОЛЬ 3 (11 слов)', note: 'проба голоса' },
    { id: 'kP4', code: '', voice: 'синий ключ', answer: 'ПАРОЛЬ 4 (2 слова)', note: 'проба голоса' },
    { id: 'kP5', code: '', voice: 'красная звезда горит над северным отсеком', answer: 'ПАРОЛЬ 5 (6 слов)', note: 'проба голоса' },
    { id: 'kP6', code: '', voice: 'код доступа семь три девять', answer: 'ПАРОЛЬ 6 (слова и цифры)', note: 'проба голоса' },
    { id: 'kP7', code: '', voice: 'капитан', answer: 'ПАРОЛЬ 7 (частое слово)', note: 'проба голоса' },
    { id: 'kP8', code: '', voice: 'медленно и тихо открывается старая дверь', answer: 'ПАРОЛЬ 8 (6 слов, тихо и быстро)', note: 'проба голоса' },
    { id: 'kChg', code: 'CHG+', answer: 'Заряд {{charge}}', actions: [{ type: 'term', name: 'charge', op: 'add', value: '5' }] },
    { id: 'kChg0', code: 'CHG0', actions: [{ type: 'term', name: 'charge', value: '0' }] },
    { id: 'kCore', code: 'CORE', answer: 'Ядро доступно', when: [{ var: 'heat', op: '>=', value: '100' }], whenMode: 'inactive', whenText: 'Нагрев {{heat}} — ядро откроется при 100.' },
    { id: 'kHid', code: 'HIDDEN', answer: 'Тайник', when: [{ var: 'heat', op: '>=', value: '100' }], whenMode: 'wrong' },
    { id: 'kSecret', code: 'SECRET', opens: ['bh'] },
    { id: 'kSpk1', code: '7301', answer: 'Перехват: добавлен звук.', who: ['aT'], actions: [{ type: 'spykind', on: true, sound: true }] },
    { id: 'kSpk2', code: '7302', answer: 'Перехват: добавлено видео.', who: ['aT'], actions: [{ type: 'spykind', on: true, video: true, text: 'ОТКРЫТ ВИДЕОКАНАЛ. Камера цели — со следующего подключения.' }] },
    { id: 'kSpk0', code: '7300', answer: 'Перехват: снова только текст.', who: ['aT'], actions: [{ type: 'spykind', on: false, sound: true, video: true }] },
    // П55: ITEMS — предметы Инженеру (ключ, предохранитель) и Медику (запись); QR-PIPE, QR-PANEL — «труба», «электрощиток»; QR-VASE — только «осмотреть»
    { id: 'kItA', code: 'ITEMS', who: [A], actions: [{ type: 'app', app: 'pKl', to: 'self' }, { type: 'app', app: 'pFuse', to: 'self' }], deniedAsWrong: true },
    { id: 'kItB', code: 'ITEMREC', who: [B], actions: [{ type: 'app', app: 'pRec', to: 'self' }], deniedAsWrong: true },
    { id: 'kPipe', app: 'pKl', code: 'QR-PIPE', qrName: 'труба', answer: 'Закручено.' },
    { id: 'kFuseQ', app: 'pFuse', code: 'QR-PANEL', qrName: 'электрощиток', answer: 'Предохранитель на месте.' },
    { id: 'kLater', app: 'use', code: 'QR-LATER', chapter: 2, earlyText: 'Сломано, нужен ремонт.', answer: 'Работает.' },   // П56: ответ, пока не открыт
    // П57: дверь Насосной (ключ, пока заблокирована), точка «вентиль» — по отсеку, персонажу и статусу; ловушка; красный лист до главы 2
    { id: 'kDoorP', app: 'pKl', code: 'QR-PUMP', room: 'rmP', roomSt: 'locked', answer: 'Дверь поддалась.', actions: [{ type: 'room', room: 'rmP', st: 'open' }] },
    { id: 'kValve', app: 'look', code: 'QR-VALVE', room: 'rmP', qrName: 'вентиль', answer: 'Вентиль закрыт.', variants: [{ who: [B], chapter: 1, answer: 'На вентиле бурые пятна.', opens: [] }] },
    { id: 'kValve2', app: 'look', code: 'QR-VALVE', room: 'rmP', roomSt: 'better', answer: 'Вентиль блестит.' },
    { id: 'kTrap', app: 'use', code: 'QR-PANEL2', answer: 'Работает.', trap: true, trapText: 'Искры! Сначала стоило осмотреть.', trapActions: [{ type: 'event', name: 'trap_a' }] },
    { id: 'kSheet', app: 'look', code: 'QR-SHEET', answer: 'Сломанный вентилятор.', sheet: 2, variants: [{ who: [], chapter: 2, answer: 'Это не вентилятор.', opens: [] }] },
    { id: 'kVase', app: 'look', code: 'QR-VASE', answer: 'Обычная ваза.' },
    { id: 'kSpy', code: 'SPY', voice: 'шпион на связи', who: ['aT'], actions: [{ type: 'app', app: 'pS', to: 'self' }] },
    // П19: скрытый прибор кодом со своим ответом — сначала окно, после OK — прибор
    { id: 'kSpyN', code: 'SPYN', answer: 'Сканер настроен на частоту шпиона.', who: ['aT'], actions: [{ type: 'app', app: 'pS', to: 'self' }] },
    { id: 'kCam', code: 'CAM', who: ['aT'], actions: [{ type: 'module', module: 'photo', on: 'open', to: 'self' }] },
    // П20: личные — HACK (+1 себе), HACK0 (сброс себе), HACKQ (своё и чужое); «перегрев» — правило r10 (≥ 3 за 1 мин → авария только этому телефону), COOL — снять
    { id: 'kHack', code: 'HACK', answer: 'Взлом: {{hacks}}', actions: [{ type: 'term', name: 'hacks', op: 'add', value: '1' }] },
    { id: 'kHack0', code: 'HACK0', answer: 'Взломы сброшены', actions: [{ type: 'term', name: 'hacks', value: '0' }] },
    { id: 'kHackQ', code: 'HACKQ', answer: 'Мои взломы: {{hacks}} · у Инженера: {{hacks@Инженер Тест}} · у №7: {{hacks@#7}}' },
    { id: 'kHackW', code: 'HACKW', answer: 'Можно взламывать', when: [{ var: 'hacks', op: '<', value: '2', win: 1 }], whenMode: '', whenText: '' },
    // П26 (06, 154): фраза «только при экране в приложении» — в фоне молчит
    { id: 'kScr', code: '', voice: 'только при экране', voiceScreen: true, who: [A], answer: 'Фраза сработала в приложении' },
    { id: 'kCool', code: 'COOL', voice: 'охлаждение', answer: 'Телефон охлаждён', actions: [{ type: 'alarm', one: true, on: false }] },
    // П20 (Т15): «После ввода» — NOWB сразу открывает блок (без окна), WINS — окно, потом сканер; отказ — всегда окном
    { id: 'kNowB', code: 'NOWB', answer: 'Этого окна не должно быть', opens: ['bs'], after: 'now' },
    { id: 'kWinS', code: 'WINS', who: ['aT'], after: 'window', actions: [{ type: 'app', app: 'pS', to: 'self' }] },
    // П20 (основа 4): события — NEWS в бегущую строку всем, ANN — окно с картинкой и звуком «играть сразу», NEWS0 — убрать строку
    { id: 'kNews', code: 'NEWS', actions: [{ type: 'notify', notice: 'n2', to: [] }] },
    { id: 'kAnn', code: 'ANN', actions: [{ type: 'notify', notice: 'n3', to: [] }] },
    { id: 'kVideo', code: 'VIDEO', actions: [{ type: 'notify', notice: 'n6', to: 'self' }] },
    { id: 'kNews0', code: 'NEWS0', actions: [{ type: 'unticker', to: [] }] },
    { id: 'kBits', code: 'BITS', actions: [{ type: 'glitch', glitch: 'g01', to: 'self' }] },
    { id: 'kTypo', code: 'TYPO', actions: [{ type: 'glitch', glitch: 'gTy', to: 'self' }] },
    { id: 'kGame', code: 'GAME', actions: [{ type: 'game', game: 'mg1', to: 'self' }] },
    { id: 'kGame2', code: 'GAME2', actions: [{ type: 'game', game: 'mg2', to: 'self' }] },
    { id: 'kSlide', code: 'SLIDE', actions: [{ type: 'game', game: 'mg3', to: 'self' }] },
    { id: 'kCodeG', code: 'CODEG', actions: [{ type: 'game', game: 'mg4', to: 'self' }] },
    { id: 'kWires', code: 'WIRES', actions: [{ type: 'game', game: 'mg5', to: 'self' }] },
    { id: 'kWires2', code: 'WIRES2', actions: [{ type: 'game', game: 'mg5', level: 2, to: 'self' }] },
    // П29 (06, 164, 167): камера на QR — загрузка (QRL), код у камеры (QRK), вдвоём (QRCO2: Психолог + Медик), втроём (QRCO: + Инженер)
    { id: 'kQrL', code: 'QRL', actions: [{ type: 'game', game: 'mg6', to: 'self' }] },
    { id: 'kQrK', code: 'QRK', actions: [{ type: 'game', game: 'mg7', to: 'self' }] },
    { id: 'kQrCo', code: 'QRCO', actions: [{ type: 'game', game: 'mg8', to: 'self' }] },
    { id: 'kQrCo2', code: 'QRCO2', actions: [{ type: 'game', game: 'mg9', to: 'self' }] },
    // П30 (06, 165, 168): развилки — CALIB (только Психологу, у других «НУЖЕН ДОПУСК» или ход чужой игры), FOUND (нашёл запись — открывается исход «обходной канал»),
    // GAMEF (два выбора голосом, развилка после успеха, 4 с на выбор), COFORK (вдвоём: «каждый сам себе» посередине, ведущий — после успеха)
    { id: 'kCalib', code: 'CALIB', who: ['aT'], denied: 'НУЖЕН ДОПУСК', actions: [{ type: 'game', game: 'mg10', to: 'self' }] },
    { id: 'kFound', code: 'FOUND', who: ['aT'], answer: 'Найдена схема обходного канала.', actions: [{ type: 'term', name: 'found', value: '1' }] },
    { id: 'kGameF', code: 'GAMEF', actions: [{ type: 'game', game: 'mg11', to: 'self' }] },
    { id: 'kCoFork', code: 'COFORK', actions: [{ type: 'game', game: 'mg12', to: 'self' }] },
    // П31 (06, 170): кнопки на выбор — PANEL: «ДИАГНОСТИКА» всем (ответ), «ОБХОДНОЙ КАНАЛ» Психологу после записи found
    // (шаг 1 — мини-игра, шаг 2 — через 1 мин (в проверке — 3 с) уведомление и другая игра); точка «новое» — у непройденного
    { id: 'kPanel', code: 'PANEL', note: 'пульт реактора', buttons: [
      { id: 'btD', label: 'ДИАГНОСТИКА', steps: [{ id: 'bsD', text: 'Реактор в норме.' }] },
      { id: 'btC', label: 'ОБХОДНОЙ КАНАЛ', steps: [
        { id: 'bsC1', who: ['aT'], when: [{ var: 'found', op: '>=', value: '1' }], game: 'mg13', doneText: 'Канал уже открыт.' },
        { id: 'bsC2', afterMin: 1, game: 'mg14', notify: 'Данные собраны, готово к выгрузке.', doneText: 'Выгружать нечего.' }] }] },
    { id: 'kNote', code: 'NOTE', actions: [{ type: 'notify', title: 'ДЛЯ МЕДИКА', text: 'Срочно в медотсек', to: [B] }, { type: 'open', blocks: ['bs'], to: [B] }] }],
  // П25 (06, 146): шпионаж текстом — у тестировщика «ПЕРЕХВАТ» по коду прослушки (7101 Инженер, «УХО МЕДИКА» словами, 7103, 7104);
  // сеанс 2 мин, перегрев 1 мин; у жертвы глитчи с 5-й секунды; «Проверка линии» — ЛИНИЯ или настройки 0000; прервать — РАЗРЫВ или встряхнуть 3 раза
  spy: { name: 'ПЕРЕХВАТ', mode: 'wave', dv: 2, sound: 'both', soundDelay: 2, video: true, videoCam: 'front', videoWho: 'aT', slider: true, sliderSpeed: 12, sliderBand: 34, sliderZero: 'cut', maxMin: 2, coolMin: 1, cutCoolMin: 1, glitch: true, glitchFrom: 5, glitchGrow: 20, glitchMax: 40,
    // П26 (06, 155): вид глитча у жертвы — 0/1, вибрация, рябь, «не те буквы»
    fx: [{ kind: 'bits', power: 1, grow: 20 }, { kind: 'vibe', power: 20, grow: 30 }, { kind: 'ripple', power: 15, grow: 20 }, { kind: 'typo', power: 5, grow: 10 }],
    checkCode: 'ЛИНИЯ', checkSettings: true, breakCode: 'РАЗРЫВ', breakShakes: 3, breakGap: 5,
    heatActions: [{ type: 'notify', title: 'ПЕРЕГРЕВ ПЕРЕХВАТА', text: 'Программа остывает.', to: 'self' }] },
  // П25 (06, 147): мини-игры «два выбора голосом» — GAME (3 этапа по 20 с, 3 ошибки, кнопки через 10 с), GAME2 (4 этапа, 40 с на всё, только голос, снова — через 1 мин)
  games: [{ id: 'mg1', name: 'Шлюз', title: 'ОТКРОЙТЕ ШЛЮЗ', stages: 3, stageSec: 20, totalSec: 0, maxErr: 3, buttonsAfter: 10, repeat: 'any', random: true,
    pairs: [{ q: 'Какой цвет у аварии?', ok: 'красный', no: 'синий' }, { q: 'Где выход?', ok: 'северный шлюз', no: 'южный шлюз' }, { q: 'Куда повернуть?', ok: 'налево', no: 'направо' }, { ok: 'открыть', no: 'закрыть' }],
    okText: 'Шлюз открыт.', failText: 'Шлюз заблокирован.',
    okActions: [{ type: 'notify', title: 'ШЛЮЗ ОТКРЫТ', text: 'Мини-игра пройдена.', to: 'self' }], errActions: [{ type: 'beep', sound: 'err', to: 'self' }],
    failActions: [{ type: 'glitch', glitch: 'g1', to: 'self' }] },
    { id: 'mg2', name: 'Пароль', title: 'НАЗОВИТЕ ПАРОЛЬ', stages: 4, stageSec: 0, totalSec: 40, maxErr: 2, buttonsAfter: 0, repeat: 'pause', pauseMin: 1, random: false,
      pairs: [{ ok: 'альфа', no: 'бета' }, { ok: 'гамма', no: 'дельта' }, { ok: 'омега', no: 'сигма' }, { ok: 'зенит', no: 'надир' }],
      okActions: [{ type: 'term', name: 'hacks', value: '0' }] },
    // П25 (06, 151): конструктор — ползунок (SLIDE), код под таймером (CODEG), провода со схемой у Медика (WIRES; WIRES2 — уровень 2)
    { id: 'mg3', kind: 'slider', name: 'Ползунок', title: 'УДЕРЖИТЕ СИГНАЛ', stages: 2, holdSec: 4, speed: 20, band: 24, silent: 8, maxErr: 3, stageSec: 30, failFrom: 'stage',
      okActions: [{ type: 'notify', title: 'СИГНАЛ УДЕРЖАН', text: 'Ползунок пройден.', to: 'self' }] },
    { id: 'mg4', kind: 'code', name: 'Код', title: 'ЗАПОМНИТЕ КОД', stages: 2, digits: 3, showSec: 2, grow: 1, maxErr: 2, stageSec: 25 },
    { id: 'mg5', kind: 'wires', name: 'Провода', title: 'ОБЕЗВРЕДЬТЕ', stages: 1, wires: 4, cuts: 2, partners: [B], maxErr: 1, stageSec: 60,
      failActions: [{ type: 'alarm', alarm: 'al1', on: true }] },
    // П29: камера на QR (текст QR: REACTOR-1; у участников QRCO — QR-T, QR-B, QR-A)
    { id: 'mg6', kind: 'qr', name: 'Реактор', title: 'ЗАГРУЗКА РЕАКТОРА', stages: 1, holdSec: 8, maxErr: 1, stageSec: 0, qrEvery: 2, qrLost: 10, qrLostMax: 30, joinSec: 60, qrList: ['REACTOR-1'],
      okActions: [{ type: 'notify', title: 'РЕАКТОР ЗАГРУЖЕН', text: 'Камера удержана.', to: 'self' }], failActions: [{ type: 'notify', title: 'РЕАКТОР ЗАГЛОХ', text: 'Загрузка прервана.', to: 'self' }] },
    { id: 'mg7', kind: 'code', qrHold: true, name: 'Код у камеры', title: 'КОД ПУЛЬТА', stages: 1, digits: 4, showSec: 3, grow: 0, maxErr: 2, stageSec: 40, qrList: ['REACTOR-1'], qrEvery: 2, qrLost: 10, qrLostMax: 20,
      okActions: [{ type: 'notify', title: 'ПУЛЬТ ОТКРЫТ', text: 'Код принят.', to: 'self' }] },
    { id: 'mg8', kind: 'qr2', name: 'Контур втроём', title: 'СОБЕРИТЕ КОНТУР', stages: 3, maxErr: 2, stageSec: 0, partners: ['aT', B, A], qrBy: { aT: 'QR-T', [B]: 'QR-B', [A]: 'QR-A' },
      qrEvery: 2, qrLost: 10, qrLostMax: 30, joinSec: 60, okActions: [{ type: 'notify', title: 'КОНТУР СОБРАН', text: 'Втроём.', to: 'self' }], failActions: [{ type: 'notify', title: 'КОНТУР РАЗОМКНУТ', text: 'Не удержали.', to: 'self' }] },
    { id: 'mg9', kind: 'qr2', name: 'Контур вдвоём', title: 'СОБЕРИТЕ КОНТУР', stages: 4, maxErr: 2, stageSec: 0, partners: ['aT', B], qrList: ['REACTOR-1', 'QR-T', 'QR-B'],
      qrEvery: 2, qrLost: 10, qrLostMax: 30, joinSec: 60, okActions: [{ type: 'notify', title: 'КОНТУР СОБРАН', text: 'Вдвоём.', to: 'self' }] },
    // П30: развилки (QR реактора — REACTOR-2)
    { id: 'mg10', kind: 'qr', name: 'Калибровка', title: 'КАЛИБРОВКА РЕАКТОРА', stages: 2, holdSec: 3, maxErr: 1, stageSec: 0, qrEvery: 2, qrLost: 10, qrLostMax: 30, joinSec: 60, qrList: ['REACTOR-2'], watch: true,
      okText: 'Реактор откалиброван.', okActions: [{ type: 'notify', title: 'РЕАКТОР ОТКАЛИБРОВАН', text: 'Калибровка пройдена.', to: 'self' }],
      forks: [{ id: 'fk10', after: 1, title: 'ДОСТУП К ЯДРУ', text: 'Ядро открыто. Что делаем?', var: 'bypass', branches: [
        { id: 'b10a', name: 'КАЛИБРОВАТЬ', hint: 'Реактор выйдет на норму.', value: 'нет' },
        { id: 'b10b', name: 'ОТКРЫТЬ ОБХОДНОЙ КАНАЛ', hint: 'Канал останется открытым. Заметят — тревога.', who: ['aT'], when: [{ var: 'found', op: '>=', value: '1' }], value: 'да',
          otherText: 'Реактор откалиброван.', okText: 'Обходной канал открыт. Реактор работает.', failText: 'Вмешательство обнаружено.',
          okActions: [{ type: 'notify', title: 'КАНАЛ ОТКРЫТ', text: 'Данные собираются.', to: 'self' }] }] }] },
    { id: 'mg11', name: 'Шлюз с выбором', title: 'ШЛЮЗ', stages: 1, stageSec: 0, maxErr: 3, buttonsAfter: 1, repeat: 'any', random: false, pairs: [{ ok: 'открыть', no: 'закрыть' }],
      okText: 'Готово.', forks: [{ id: 'fk11', after: 99, title: 'ЧТО ДАЛЬШЕ', sec: 4, branches: [
        { id: 'b11a', name: 'ЗАПЕРЕТЬ', hint: 'Никто не пройдёт.', voice: 'запереть', okText: 'Шлюз заперт.' },
        { id: 'b11b', name: 'ОСТАВИТЬ', hint: 'Проход открыт.', voice: 'оставить', okText: 'Шлюз оставлен открытым.' }] }] },
    { id: 'mg12', kind: 'qr2', name: 'Контур с выбором', title: 'СОБЕРИТЕ КОНТУР', stages: 2, maxErr: 2, stageSec: 0, partners: ['aT', B], qrBy: { aT: 'QR-T', [B]: 'QR-B' },
      qrEvery: 2, qrLost: 10, qrLostMax: 30, joinSec: 60, okActions: [{ type: 'notify', title: 'КОНТУР-2 СОБРАН', text: 'Вдвоём.', to: 'self', co: true }],
      forks: [{ id: 'fk12a', after: 1, by: 'each', title: 'ПЕРЕГРУЗКА', branches: [
        { id: 'b12a', name: 'ДЕРЖАТЬ', hint: 'Контур устоит.' },
        { id: 'b12b', name: 'САБОТАЖ', hint: 'Контур тайно разомкнётся.', who: [B], okText: 'Саботаж удался.', okActions: [{ type: 'notify', title: 'САБОТАЖ', text: 'Никто не заметил.', to: 'self' }] }] },
      { id: 'fk12b', after: 99, by: 'lead', title: 'ЗАПИСЬ', branches: [
        { id: 'b12c', name: 'В ЖУРНАЛ', hint: 'Все узнают.', okText: 'Записано в журнал.', okActions: [{ type: 'notify', title: 'В ЖУРНАЛЕ', text: 'Записано.', to: 'self', co: true }] },
        { id: 'b12d', name: 'СТЕРЕТЬ', hint: 'Следов не будет.', okText: 'Стёрто.' }] }] },
    // П31 (06, 170): игры кнопок кода PANEL — открыть канал (раз), выгрузить (раз)
    { id: 'mg13', name: 'Канал', title: 'ОТКРОЙТЕ КАНАЛ', stages: 1, stageSec: 0, maxErr: 3, buttonsAfter: 1, repeat: 'once', random: false, pairs: [{ ok: 'открыть канал', no: 'отмена' }], okText: 'Канал открыт.' },
    { id: 'mg14', name: 'Выгрузка', title: 'ВЫГРУЗКА', stages: 1, stageSec: 0, maxErr: 3, buttonsAfter: 1, repeat: 'once', random: false, pairs: [{ ok: 'выгрузить', no: 'стереть' }], okText: 'Данные выгружены.' }],
  // П25 (06, 141, 148): взлом — ловля волны (6 каналов: 3 настоящих, 1 ловушка, держать 3 с), экран жертвы полосой; защита — встряхнуть 3 раза или ЩИТ (словом «щит»)
  wave: { channels: 6, real: 3, trap: 1, holdSec: 3, tol: 2.5, trapSec: 6, trapGlitch: 'g1', sound: true, music: ['radio.mp3'] },   // П26: звук шкалы и музыка «для шкалы»
  hack: { name: 'ВЗЛОМ', mode: 'wave', maxMin: 5, coolMin: 2, strip: 2, stripFrom: 0, stripTo: 0, turn: false, spyMono: true, look: 'noise', power: 5, powerGrow: 8, from: 30, to: 90, bits: true, bitsGrow: 3, bitsMax: 30, bitsOnMin: 2, bitsOnMax: 8, dv: 3,
    typo: true, shakes: 3, gap: 5, defendCode: 'ЩИТ', result: 'blockbeep', blockMin: 1, beepN: 3, okActions: [{ type: 'term', name: 'hacks', op: 'add', value: '1' }] },
  // П25 (06, 152): свои звуки — успех мини-игры (всем), сообщение в чате (только у Медика)
  // П39 (Т58-4 б): свои звуки «напоминание о непрочитанном файле» (радио) и «Прочтено» — тестировщик слышит их сразу
  // П43 (Т63-2 б): образец ползунка «Текст»; К3-г (1) (06, 829; контракт game.radio — Twine «Терминал-06»): радио телефона —
  // один вид с эфиром (белый шум 88–95 МГц, одна помеха), две передачи (вторая — своё сообщение строки), одна помеха
  textSample: 'win.mp3',
  radio: { views: [{ name: 'Эфир', level: 1, type: 'fixed', noise: 'win.mp3', noiseVolume: 60, noiseRanges: '88-95', jamsMin: 1, jamsMax: 1, incoming: 'ВХОДЯЩАЯ ПЕРЕДАЧА' }],
    tx: [{ id: 'Радио/Мелодия', name: 'Мелодия', file: 'radio.mp3', gain: 100, width: 1, text: '' },
      { id: 'Радио/Маяк', name: 'Маяк', file: 'ev.mp3', gain: 80, width: 0.5, text: 'СИГНАЛ МАЯКА' },
      { id: 'Радио/Нет файла', name: 'Нет файла', file: 'нет.mp3', gain: 100, width: 1, text: '' }],
    jams: [{ id: 'jam:Эфир/Треск', view: 'Эфир', name: 'Треск', file: 'win.mp3', gain: 50, width: 1 }] },
  soundSet: [{ ev: 'win', file: 'win.mp3', chapter: 1, who: [] }, { ev: 'msg', file: 'ev.mp3', chapter: 1, who: [B] },
    { ev: 'remind', file: 'radio.mp3', chapter: 1, who: [] }, { ev: 'read', file: 'win.mp3', chapter: 1, who: [] }],
  alarms: [{ id: 'al1', name: 'Разгерметизация', title: 'РАЗГЕРМЕТИЗАЦИЯ', text: 'Всем в отсек 3.', torch: false },
    { id: 'al2', name: 'Перегрев', title: 'ПЕРЕГРЕВ', text: 'Слишком много взломов. Введите COOL или скажите «охлаждение».', torch: false, siren: false }],
  glitches: [{ id: 'g1', name: 'Сбой экрана', kind: 'visual', fx: ['noise', 'shift'], seconds: 0, fix: 'shake' },
    // П25 (06, 141): буквы → 0/1 (растут) и «не те буквы» — коды BITS и TYPO
    { id: 'g01', name: 'Сбой знаков', kind: 'visual', fx: ['bits'], seconds: 0, fix: 'shake', start: 15, grow: 30, max: 60 },
    { id: 'gTy', name: 'Сбой клавиатуры', kind: 'visual', fx: ['typo'], seconds: 120, fix: 'time', start: 20, grow: 20, max: 60 },
    { id: 'gV', name: 'Сбой системы', kind: 'visual', fx: ['dark', 'scramble'], seconds: 0, fix: 'code', text: 'ИМПЕРАТИВ. ДОСТУП ЗАБЛОКИРОВАН.' }],
  notices: [{ id: 'n1', name: 'Проверка', title: 'ПРОВЕРКА СВЯЗИ', text: 'Ответьте мастеру.' },
    // П20 (основа 4): событие в бегущей строке (по нажатию — целиком, с картинкой и звуком; открытое — в «Данных» → «События»)
    { id: 'n2', name: 'Новости', title: 'НОВОСТИ КОРАБЛЯ', text: 'Реактор работает штатно. Энергия {{power}}.', ticker: true, img: 'ev.png', mp3: 'ev.mp3', leaveOpen: false },
    { id: 'n3', name: 'Объявление', title: 'ОБЪЯВЛЕНИЕ', text: 'Общий сбор в кают-компании.', img: 'ev.png', mp3: 'ev.mp3', playNow: true, folder: 'Объявления' },
    // П25 (06, 152): событие с видео (VIDEO) — в окне, «на весь экран»
    { id: 'n6', name: 'Видео', title: 'ВИДЕОСООБЩЕНИЕ', text: 'Запись с камеры шлюза.', video: 'ev.mp4', folder: 'Видео' },
    { id: 'n4', name: 'Реклама 1', title: 'РЕКЛАМА', text: 'Консервы «Орбита» — вкус дома.', ticker: true, save: false },
    { id: 'n5', name: 'Реклама 2', title: 'РЕКЛАМА', text: 'Скафандры «Луч» — дышите свободно.', ticker: true, save: false }],
  ticker: { k: 3, adsEvery: 2, adsOrder: 'seq', ads: ['n4', 'n5'] },
  // П47 (К6-а): задания ЗДН — для тестировщика (вымышленные; открываются кодом ZDN1)
  tasks: [
    // П51: opt — «необязательные» (открываются кодом, у тестировщика «конец дня» не держат)
    { id: 'tt1', title: 'Проверить датчики', chapter: 1, opt: true, who: ['aT'], mode: 'one', view: 'hideReward', open: 'manual', text: 'Обойти три датчика у шлюза.',
      reward: 'файл о датчиках', actions: [{ type: 'notify', title: 'НАГРАДА', text: 'Вы получили доступ к журналу датчиков.', to: 'self' }] },
    { id: 'tt2', title: 'Отремонтировать клапан', chapter: 1, who: ['aT', 'aA'], mode: 'one', asgBy: 'master', view: 'closed', after: ['tt1'], text: 'Клапан у шлюза 2.', reward: 'запчасть' },
    { id: 'tt3', title: 'Сверить журнал смены', chapter: 1, opt: true, who: ['aT', 'aA'], mode: 'each', open: 'manual', text: 'Сверить записи за смену.' },
    // П48 (К6-б): запросы назначающему (тестировщику)
    { id: 'tt4', title: 'Осмотреть трюм', chapter: 1, who: ['aA', 'aB'], mode: 'one', open: 'manual', text: 'Осмотреть трюм 2.' },
    { id: 'tt5', title: 'Спорный ремонт', chapter: 1, who: ['aA', 'aB'], mode: 'one', open: 'manual', infKind: 'dispute', text: 'Двое хотят чинить одно.' },
    { id: 'tt6', title: 'На двоих', chapter: 1, who: ['aA', 'aB', 'aC'], mode: 'one', picks: 2, open: 'manual', text: 'Работа вдвоём.',
      actions: [{ type: 'notify', title: 'НАГРАДА', text: 'Выполнившему.', to: 'self' }, { type: 'notify', title: 'НАГРАДА УЧАСТНИКАМ', text: 'Каждому участнику.', to: 'self', co: true }] },
    { id: 'tt7', title: 'Обделённым', chapter: 1, who: ['aA', 'aB', 'aC'], mode: 'one', open: 'manual', text: 'Кому меньше досталось.' },
    // П49 (Т81-8 в, Т81-21 б, Т80-3 б)
    { id: 'tt8', title: 'Опрос напарника', chapter: 1, opt: true, who: ['aT'], mode: 'one', open: 'manual', text: 'Чтобы начать, отсканируйте прибором «Сканер напарника» бейдж Инженера.',
      getActions: [{ type: 'app', app: 'pNap' }] },
    { id: 'tt9', title: 'Находка нижним', chapter: 1, opt: true, who: ['aA', 'aB', 'aC'], mode: 'team', open: 'manual', low: true, text: 'Видят только те, у кого меньше влияния (при перекосе).' },
    { id: 'tt10', title: 'Кто в сети', chapter: 1, who: ['aA', 'aB', 'aD'], mode: 'one', open: 'manual', text: 'Не в сети — с пометкой; система выбирает тех, кто в сети.' },
    // П51 (К6-г): особые задания (два — первая награда и следующая), «Благодарность» — первому
    { id: 'tt11', title: 'Особое поручение 1', chapter: 1, who: ['aT', 'aA', 'aB'], mode: 'each', open: 'manual', opt: true, ideo: true, view: 'closed', reward: 'запасная батарея и случайная деталь', text: 'Прочитать вслух лозунг смены.',
      actions: [{ type: 'notify', title: 'ВЫДАНО', text: 'Запасная батарея.', to: 'self' }].concat(['Кабель', 'Плата', 'Фильтр'].map((n) => ({ type: 'notify', title: 'ВЫДАНО', text: n + '.', to: 'self', rnd: true }))) },
    { id: 'tt12', title: 'Особое поручение 2', chapter: 1, who: ['aT', 'aA', 'aB'], mode: 'each', open: 'manual', opt: true, ideo: true, till: 2, text: 'Записать лозунг смены.' },
  ],
  taskBoss: 'aT',
  ideo: {
    thanks: { on: true, task: 'tt12', chapter: 1, title: 'БЛАГОДАРНОСТЬ ЗА СМЕНУ', text: Array.from({ length: 24 }, (_, i) => 'Строка ' + (i + 1) + ': экипаж ценит вашу работу.').join('\n\n') } },
  votes: [{ id: 'v1', name: 'Музыка', title: 'КАКУЮ МУЗЫКУ?', options: ['Альбом 1', 'Альбом 2'], seconds: 6, term: 'music' }],
  rules: [{ id: 'r1', name: 'Пробой', on: 'event', event: 'breach', actions: [{ type: 'notify', title: 'ПРОБОЙ', text: 'Пробой корпуса!', to: [] }] },
    // П49 (Т80-1 а, Т81-20 б): перекос влияния — тестировщику (назначающему)
    { id: 'rSkew', name: 'Перекос', on: 'skew', side: '', actions: [{ type: 'notify', title: 'ПЕРЕКОС ВЛИЯНИЯ', text: 'Доля верхних выше порога.', to: ['aT'] }] },
    { id: 'r2', name: 'Энергия в норме', on: 'var', var: 'power', op: '>=', value: '8', actions: [{ type: 'notify', title: 'ЭНЕРГИЯ НОРМА', text: 'Теперь {{power}}', to: [] }] },
    // П16 (основа 2): события самого телефона (выполняет телефон Инженера)
    { id: 'r4', name: 'Встряхнули', on: 'phone', sensor: 'shake', who: [A], actions: [{ type: 'term', name: 'shakes', op: 'add', value: '1' }, { type: 'beep', to: 'self' }] },
    { id: 'r5', name: 'Экраном вниз', on: 'phone', sensor: 'facedown', who: [A], every: 5, actions: [{ type: 'torch', n: 2, to: 'self' }, { type: 'event', name: 'face_down' }] },
    { id: 'r6', name: 'Долго не смотрел', on: 'phone', sensor: 'locked', seconds: 2, who: [A], actions: [{ type: 'notify', title: 'ИНЖЕНЕР НЕ СМОТРЕЛ', text: 'Экран был заблокирован.', to: [B] }, { type: 'torch', n: 4, to: [B] }] },
    { id: 'r7', name: 'Снимок', on: 'phone', sensor: 'photo', who: [A], actions: [{ type: 'term', name: 'shakes', value: '100' }] },
    // П17 (Т8-6 Б): «не в приложении дольше N с» и «только при выключенном экране» (Пилот)
    { id: 'r8', name: 'Не в приложении', on: 'phone', sensor: 'away', seconds: 10, who: [C], actions: [{ type: 'notify', title: 'ПИЛОТ НЕ В ПРИЛОЖЕНИИ', text: 'Вернитесь.', to: [B] }] },
    { id: 'r9', name: 'В кармане', on: 'phone', sensor: 'shake', screen: 'off', who: [C], actions: [{ type: 'term', name: 'shakes', op: 'add', value: '10' }] },
    // П25 (06, 149): Медик взял телефон в руки — короткий сигнал
    { id: 'r11', name: 'Взяли в руки', on: 'phone', sensor: 'hands', who: [B], every: 60, actions: [{ type: 'beep', to: 'self' }, { type: 'term', name: 'shakes', op: 'add', value: '1' }] },
    { id: 'r10', name: 'Перегрев', on: 'var', var: 'hacks', op: '>=', value: '3', win: 1, actions: [{ type: 'alarm', alarm: 'al2', one: true, on: true },
      { type: 'notify', title: 'ПЕРЕГРЕВ', text: 'Взломов за минуту: {{hacks}}.', to: 'hit' }] },
    { id: 'r3', name: 'Реактор полон', on: 'limit', var: 'power', side: 'max', actions: [{ type: 'notify', title: 'РЕАКТОР ЗАРЯЖЕН ПОЛНОСТЬЮ', text: 'Энергия {{power}} из 10.', to: [] }] }]
};
// П20: картинка и звук события (вымышленные: таблица и тон)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x160:rate=1', '-frames:v', '1', `${tmp}/ev.png`]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=1', '-b:a', '64k', `${tmp}/ev.mp3`]);
// П25 (06, 152): видео события (вымышленное: таблица 2 с, H.264) и свой звук (другой тон)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15', '-t', '2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${tmp}/ev.mp4`]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=0.4', '-b:a', '64k', `${tmp}/win.mp3`]);
// П26 (06, 153): музыка на шкале — вымышленная мелодия (чередование тонов, 8 с)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc=0.3*sin(2*PI*(440+220*floor(mod(t*2\\,4)))*t):s=22050:d=8", '-b:a', '64k', `${tmp}/radio.mp3`]);
/* П25: пакет из любого варианта игры (mech-common меняет время сеансов) */
export async function makePack(game) {
  const zip = new JSZip();
  zip.file('game.json', JSON.stringify(game));
  zip.file('media/ev.png', readFileSync(`${tmp}/ev.png`));
  zip.file('media/ev.mp3', readFileSync(`${tmp}/ev.mp3`));
  zip.file('media/ev.mp4', readFileSync(`${tmp}/ev.mp4`));
  zip.file('media/win.mp3', readFileSync(`${tmp}/win.mp3`));
  zip.file('media/radio.mp3', readFileSync(`${tmp}/radio.mp3`));
  return zip.generateAsync({ type: 'nodebuffer' });
}
export const pack = await makePack(g);
writeFileSync(tmp + '/net-test.sgpack', pack);   // в релиз: попробовать сеть на телефонах
