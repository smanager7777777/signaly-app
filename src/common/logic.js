/* СИГНАЛЫ — общая логика пакета игры (плеер и редактор).
   Пакет игры (.sgpack) — zip: game.json + media/<файлы>. */
(function (root) {
  'use strict';

  var FORMAT = 1;

  var DEFAULT_THEME = {
    bg: '#030803',
    panel: '#071407',
    text: '#33ff66',
    dim: '#1d8a3a',
    accent: '#a8ffbf',
    warn: '#ff4d4d',
    scanlines: true,
    glow: true,
    flicker: false,
    font: 'mono'
  };

  var FONTS = {
    mono: '"Consolas", "Lucida Console", "Courier New", monospace',
    courier: '"Courier New", Courier, monospace',
    sans: '"Segoe UI", Roboto, Arial, sans-serif'
  };

  var DEFAULT_TEXTS = {
    loginTitle: 'ВВЕДИТЕ КОД ДОСТУПА',
    wrongCode: 'КОД НЕ РАСПОЗНАН',
    denied: 'НЕТ ДОСТУПА',
    already: 'ДАННЫЕ УЖЕ ПОЛУЧЕНЫ',
    tooEarly: 'КОД ПОКА НЕ АКТИВЕН',
    inactive: 'КОД ПОКА НЕ АКТИВЕН',
    opened: 'ДОСТУП ОТКРЫТ',
    chapter: 'ПЕРЕХОД',
    empty: 'РЕСУРС ИСЧЕРПАН',
    mine: 'ВЫ УЖЕ ПОЛУЧИЛИ СВОЮ ДОЛЮ',
    offline: 'НЕТ СВЯЗИ С ЦЕНТРОМ — ПОВТОРИТЕ',
    sign: 'НУЖНА ЕЩЁ ПОДПИСЬ',
    signed: 'ПОДТВЕРЖДЕНО',
    unknown: 'НЕТ ДАННЫХ',
    used: 'ПРИБОР ИСЧЕРПАН',
    broken: 'ПОВРЕЖДЕНО',
    alarm: 'АВАРИЙНЫЙ РЕЖИМ',
    scanFail: 'СКАНЕР НЕ ОТВЕЧАЕТ',
    busy: 'ЭТОТ ПЕРСОНАЖ УЖЕ В СЕТИ',
    noPaste: 'ВСТАВКА НЕДОСТУПНА — НАБЕРИТЕ ВРУЧНУЮ',
    // П47 (К6-а; Т72-30 б, Т72-36 а): ЗДН — группы, окна заданий
    taskNow: 'ТЕКУЩИЕ',
    taskWait: 'ЖДУТ НАЗНАЧЕНИЯ',
    taskNew: 'НОВОЕ ЗАДАНИЕ',
    taskDone: 'ЗАДАНИЕ ВЫПОЛНЕНО',
    taskReward: 'НАГРАДА',
    // П48 (К6-б; Т72-31 а, Т72-42 а): запрос «кому» тому, кто назначает (game.taskBoss)
    taskAsk: 'НАЗНАЧЬТЕ ИСПОЛНИТЕЛЯ',
    taskAskSec: 'НАЗНАЧИТЬ',
    taskAskBtn: 'НАЗНАЧИТЬ',
    taskAskLater: 'СВЕРНУТЬ',
    taskOffline: 'НЕТ СВЯЗИ',   // П49 (Т80-3 б): кандидат не в сети
    // П50 (К6-в; 06, 530, 634, 748, 861; Т72-37…40 а): «все дела сделаны», задание с выбором, конец дня (тексты автора — в пакете)
    idleTitle: 'ВСЕ ДЕЛА СДЕЛАНЫ',
    idleText: 'Все ваши задания выполнены. Можно отдохнуть или продолжить работу.',
    offerTitle: 'НОВОЕ ЗАДАНИЕ — ПРИНЯТЬ?',
    offerSec: 'ЖДУТ ОТВЕТА',
    offerYes: 'ПРИНЯТЬ',
    offerNo: 'ОТКАЗАТЬСЯ',
    dayBtn: 'КОНЕЦ ДНЯ',
    dayAsk: 'Перед завершением проверьте, всё ли прочитано.',
    dayHold: 'УДЕРЖИВАЙТЕ КНОПКУ',
    dayWait: 'НЕ ЗАВЕРШИЛИ:',
    dayDone: 'ДЕНЬ ЗАВЕРШЁН',
    // П52 (06, 938, 939): сейчас свободен, но на главу ещё есть непришедшее; повторное назначение (отказаться нельзя); все отказались
    dayRest: 'ОЖИДАЙТЕ',
    taskOrder: 'НАЗНАЧЕНО ПРИКАЗОМ',
    taskAgain: 'ОТКАЗАЛИСЬ ВСЕ',
    // П53 (06, 947): повторное назначение выбрала система; день завершён мастером за персонажа (тексты автора — в пакете)
    taskOrderSys: 'НАЗНАЧЕНО АВТОМАТИЧЕСКИ',
    dayForced: 'ВАШ ДЕНЬ ЗАВЕРШЁН',
    // П55 (К4-б, К4-в; 06, 177, 184): окно предмета, чужой QR, передача и обмен сканом бейджа
    // П57 (К5; 06, 411, 621, 864, 874): отсеки и QR в них (тексты автора — в пакете)
    roomUnknown: 'НИЧЕГО НЕ ИЗВЕСТНО',
    roomLocked: 'ЗАБЛОКИРОВАНО',
    roomOpen: 'ОТКРЫТ ОТСЕК',
    cabinShut: 'ЗАПЕРТО',
    cabinAsk: 'ПРОНИКНУТЬ?',
    sheetBad: 'ДАННЫЕ ПОВРЕЖДЕНЫ',
    // П58 (К9; 06, 184, 360, 862): вещества, медшкафчик, ящики
    doseHint: 'Бейдж — свой или другого, ящик',
    doseTake: 'ПРИНЯТЬ?',
    dosePut: 'УБРАТЬ?',
    doseFit: 'бейдж, ящик',
    doseDeny: 'НЕ ДЕЙСТВУЕТ',
    cabList: 'ЛИСТ ВЫДАЧИ',
    cabNone: 'Пока никому.',
    cabLeft: 'Осталось:',
    cabGive: 'ВЫДАТЬ?',
    // П66 (К12-в)
    restPick: 'Выберите музыку.',
    restStart: 'Запущена рекреация. {n} минут. Не советуем прерывать процесс.',
    restEarly: 'Вы ещё не устали. Попробуйте позже.',
    restEnough: 'На сегодня вы отдыхали достаточно.',
    restLine: 'РЕКРЕАЦИЯ',
    restBusy: 'Данный сотрудник отдыхает. Дать задание?',
    restMate: 'Ваш коллега отдыхает. Попробуйте позже или обратитесь за помощью лично.',   // В3 (689)
    psyName: 'ТЕСТЫ',
    psyWait: 'ОЖИДАНИЕ…',
    psyHints: 'ВКЛЮЧИТЬ ПОДСКАЗКИ?',
    psyAsked: 'СПРОСИЛ',
    psyStop: 'НЕ ГОВОРИ',
    // П68 (К12-г; 06, 695, 734–742): планшет и его ремонт (тексты автора — в пакете)
    tabName: 'ПЛАНШЕТ',
    tabBroken: 'ДАННЫЕ ПОВРЕЖДЕНЫ',
    tabNeed: 'Нужен ремонт:',
    tabNobody: 'Восстановление начнётся само. Ожидайте.',
    tabRest: 'ВОССТАНОВЛЕНИЕ ДАННЫХ',
    tabCode: 'ПОКАЗАТЬ КОД',
    tabCodeHint: 'Дайте отсканировать этот код.',
    tabOwn: 'Свой починить нельзя.',
    tabTool: 'РЕМОНТ',
    tabToolHint: 'Наведите на код на чужом экране',
    tabHot: 'Инструмент перегрелся, попробуйте позже.',
    tabFixed: 'Починено.',
    tabAlready: 'Уже починено.',
    tabLimit: 'Больше чинить нельзя.',
    tabOn: 'Включился. Данные восстанавливаются.',
    tabOpen: 'ДАННЫЕ ВОССТАНОВЛЕНЫ',
    tabSay: 'Говорите так, чтобы вас услышало это устройство.',
    tabHear: 'УСТРОЙСТВО СЛУШАЕТ',
    tabHeard: 'УСЛЫШАНО',
    tabSilent: 'Молчит. Попробуйте позже.',
    // П71 (345, 867): ознакомительная версия, блокировка
    docIntro: 'ЗАГРУЗ',
    introTitle: 'ЗАКРЫТО',
    introShut: 'ДОСТУПНО ПОСЛЕ НАЧАЛА ИГРЫ',
    // П72 (06, 203, 204, 793): письмо и экран финала
    letterSend: 'ОТПРАВИТЬ',
    letterSure: 'ТОЧНО ОТПРАВИТЬ?',
    letterHold: 'ОТЛОЖИТЬ',
    letterLate: 'Время вышло. Отправьте письмо.',
    letterYour: 'ВАШЕ ПИСЬМО',
    letterBack: 'НЕ ДОСТАВЛЕНО',
    letterBackWhy: 'Почтовый ящик отсутствует.',
    // С3-5: вопрос ассистенту (отвечает вслух ноутбук со «Светом»)
    asRow: 'спросить — ответит вслух',
    asSend: 'СПРОСИТЬ',
    asHold: 'Вопрос принят. Ответ будет позже.',
    asWait: 'В очереди.',
    asThink: 'Обдумывает.',
    asSay: 'Отвечает вслух.',
    asLate: 'Без ответа.',
    asBusy: 'Сначала дождитесь ответа на прежний вопрос.',
    asSoon: 'Не так часто. Подождите.',
    asOff: 'Молчит.',
    // С4-2: вопрос о своём задании — ответ буквами, только спросившему; варианты — через |, подряд не повторяются
    asOwnOne: 'Сейчас: «{задание}». {шаг}|Ваше дело — «{задание}». {шаг}',
    asOwnMany: 'Сейчас у вас: {список}. Начните с первого. {шаг}|Дел — {число}: {список}. Сначала первое. {шаг}',
    asOwnWait: 'Ждёт назначения: {список}.',
    asOwnNone: 'Для вас сейчас ничего нет.',
    asOwnSecret: 'Есть личное поручение. Откройте задания, когда рядом никого.',
    asOwnOpen: 'ОТКРЫТЬ ПЕРЕПИСКУ',
    // П73 (06, 541): пролог
    sayRole: 'НАЗВАНИЕ СВОЕЙ РОЛИ',
    inkAsk: 'КАКИМ ЦВЕТОМ НАПИСАНО СЛОВО НА ЭКРАНЕ?',
    inkOk: 'ВЕРНО',
    inkNo: 'НЕВЕРНО',
    crewYour: 'ВАША ГРУППА',
    tcamMark: 'КАМЕРА ВКЛЮЧЕНА',
    finalWait: 'ОЖИДАНИЕ РЕШЕНИЯ',
    finalVote: 'ВАШ ГОЛОС',
    lockTitle: 'ИГРА ОКОНЧЕНА',
    lockText: 'Приложение заблокировано.',
    // П70 (860, 886): разделы ДОК, терминал занят
    docMine: 'ЛИЧНОЕ',
    postersAll: 'Все плакаты',
    termBusy: 'ТЕРМИНАЛ ЗАНЯТ',
    flowerBusy: 'Сейчас не время.',
    // П69 (К12, К14): каскад поломок
    cascNo: 'Эту систему чинит другой сотрудник.',
    cascWhole: 'Система исправна.',
    cascLook: 'ТРЕБУЕТСЯ РЕМОНТ',
    cascEnd: 'РЕМОНТ ПРЕКРАЩЁН',
    // П65 (К12-б)
    robNone: 'НИЧЕГО НЕ НАШЛОСЬ',
    alarmAsk: 'ПОДНЯТЬ ТРЕВОГУ?',
    blkTitle: 'УСТРОЙСТВО ЗАБЛОКИРОВАНО',
    blkText: 'ОБРАТИТЕСЬ К КАПИТАНУ',
    blkBoth: 'ОБРАТИТЕСЬ К КАПИТАНУ ИЛИ К ВЛАДЕЛЬЦУ',
    blkOwner: 'ОБРАТИТЕСЬ К ВЛАДЕЛЬЦУ',
    blkCall: 'ПОПРОСИТЬ СНЯТЬ',
    blkOther: 'устройство заблокировано',
    blkMore: 'ПРОДЛИТЬ НАКАЗАНИЕ',
    blkNothing: 'НИЧЕГО',
    blkFree: 'ПОНЯТЬ И ПРОСТИТЬ',
    blkNo: 'НЕ ПРОЩАТЬ',
    blkDebt: 'БУДЕШЬ ДОЛЖЕН',
    blkShame: 'ОБЪЯВИТЬ ВСЕМ',
    debtAsk: 'СТАТЬ ДОЛЖНИКОМ?',
    visitWait: 'ОЖИДАНИЕ ДОСТУПА…',
    visitAsk: 'ДАТЬ ДОСТУП?',
    visitRob: 'ОБЫСКАТЬ КОМНАТУ?',
    bagEmpty: 'ПУСТО',
    bagOpened: 'Кто-то это уже открывал.',
    bagNoise: 'Рядом с вашими вещами кто-то шумит.',
    tripGo: 'НАЧАТЬ ЭКСПЕДИЦИЮ',
    tripReady: 'Готовы',
    tripWrong: 'НЕ ТО МЕСТО',
    tripMore: 'Нужно ещё участников:',
    // П64 (К12-а)
    duelOpp: 'СОПЕРНИК',
    duelFree: 'ВЫ ПРОХОДИТЕ ДАЛЬШЕ',
    duelOut: 'ВЫ ВЫБЫЛИ',
    duelNext: 'ПОБЕДА. ЖДИТЕ СЛЕДУЮЩЕГО',
    duelDraw: 'НИЧЬЯ',
    duelWon: 'ВЫ ВЫИГРАЛИ',
    duelLost: 'ВЫ ПРОИГРАЛИ',
    duelGive: 'ОТДАЙТЕ ПРЕДМЕТ',
    duelTake: 'ВЫ ПОБЕДИЛИ',
    duelGot: 'ПОЛУЧЕНО',
    duelPick: 'ВЫБЕРИТЕ ЦЕЛИ',
    duelFire: 'ОГОНЬ',
    sceneInfo: 'СВЕДЕНИЯ',
    sceneSynth: 'СИНТЕЗАТОР',
    sceneScan: 'СКАНИРОВАТЬ',   // В3 (863)
    sceneScanHint: 'Наведите камеру на код синтезатора.',
    sceneCut: 'СЦЕНА УДАЛЕНА',
    sceneLeave: 'ВЫЙДИТЕ В ДРУГУЮ КОМНАТУ',
    sceneBack: 'ПЕРЕЗАГРУЗКА ПРОФИЛЯ',
    notSent: 'НЕ ДОСТАВЛЕНО',
    synthGive: 'СКОЛЬКО ОТДАТЬ?',
    // П63 (К11)
    lineAsk: 'ГОВОРИТЕ',
    lineOk: 'ВАС СЛЫШАТ',
    lineNo: 'ПОПРОБУЙТЕ ПОЗЖЕ',
    lineDeny: 'ЛИНИЯ НЕДОСТУПНА',
    airNew: 'НОВОЕ В ЭФИРЕ',
    radioEar: 'ПОДКЛЮЧИТЕ НАУШНИК',   // В2 (06, 880): радио телефона — только в наушнике
    // П61, П62 (К10)
    tempNew: 'В инвентаре что-то новое.',
    spyDeny: 'ДОСТУП ЗАПРЕЩЁН',
    fwSync: 'СИНХРОНИЗАЦИЯ…',
    fwLost: 'СОЕДИНЕНИЕ ПОТЕРЯНО',
    // П60 (К8; 06, 353, 354, 407, 536, 876, 877, 943): голос — фильтр, «произнесите», особые задания
    sayTitle: 'ПРОИЗНЕСИТЕ',
    sayHint: 'Не расслышано. Говорите громче и чётче.',
    sayKbd: 'ВВЕСТИ ТЕКСТОМ',
    perfGo: 'НАЧАТЬ',
    perfScan: 'НАВЕДИТЕ НА',
    perfNoMate: 'Сначала отсканируйте бейдж напарника.',
    perfTurn: 'ВАШ ХОД',
    perfWait: 'ГОВОРИТ НАПАРНИК',
    perfSys: 'Систем',
    perfAcc: 'Товарищей',
    perfDup: 'Этот бейдж уже засчитан.',
    perfCheck: 'ПРОВЕРКА…',
    perfHeard: 'ВАС УСЛЫШАЛИ',
    sloganAsk: 'ПРОИЗНЕСИТЕ ЛОЗУНГ ДНЯ',
    sloganFail: 'ЗАДАНИЕ ПРОВАЛЕНО',
    // П59 (К9; 06, 185): зависимости
    depClose: 'ЗАКРЫТЬ',
    depOk: 'ПОДТВЕРДИТЬ',
    depThanks: '+{n} СПОКОЙСТВИЯ',
    depSay: 'ВЫСКАЗАТЬ',
    depDone: 'СКАЗАНО',
    depBadge: 'Бейдж',
    examCount: 'Осмотрено',
    notFit: 'НЕ ПОДХОДИТ. ТОЛЬКО ДЛЯ:',
    lookNone: 'НИЧЕГО ОСОБЕННОГО',   // П56 (К4-г; 06, 175, 864): основной предмет на QR без ответа или ещё не открытом
    askYes: 'ПОДТВЕРДИТЬ',   // П56 (06, 176): запрос персонажу
    askNo: 'ОТКЛОНИТЬ',
    giveAsk: 'ОТДАТЬ?',
    itemGot: 'ПОЛУЧЕН ПРЕДМЕТ',
    itemOffer: 'ПРЕДЛАГАЮТ ОБМЕН',
    itemNo: 'ОБМЕН ОТКЛОНЁН',
    // П54 (К7; 06, 859, 887; Т72-14 а, 45 а, 47 а): плашка на паузе, связь потеряна дольше 2 мин, сводка пропущенного,
    // интерлюдия (темы, кнопка), выбор цвета в начале главы, чат с мастером вне игры (тексты автора — в пакете)
    pauseLine: 'ДЕНЬ ОКОНЧЕН',
    noLink: 'НЕТ СВЯЗИ С ЦЕНТРОМ',
    lateTitle: 'ДАННЫЕ ОБНОВЛЕНЫ',
    interTopics: 'О ЧЁМ ПОГОВОРИТЬ',
    interBtn: 'ПРОДОЛЖИТЬ',
    interWait: 'ЖДЁМ:',
    rebootTitle: 'ВЫБЕРИТЕ ЦВЕТ',
    extraTitle: 'МАСТЕР ИГРЫ',
    extraHelp: 'НУЖНА ПОМОЩЬ',
    // П51 (К6-г; 06, 537, 620, 927): награда за особое задание и «Благодарность»
    ideoReward: 'ОСОБАЯ НАГРАДА',
    thanksTitle: 'БЛАГОДАРНОСТЬ',
    thanksBtn: 'ЗАКРЫТЬ'
  };
  /* Цвета интерфейса персонажей (П-50): палитра пакета. Из основного цвета выводятся фон, панели, приглушённый и выделение. */
  var DEFAULT_PALETTE = [
    { id: 'green', name: 'Зелёный', color: '#33ff66' },
    { id: 'lightgreen', name: 'Светло-зелёный', color: '#9dffb8' },
    { id: 'darkgreen', name: 'Тёмно-зелёный', color: '#22b84e' },
    { id: 'pink', name: 'Розовый', color: '#ff66c4' },
    { id: 'amber', name: 'Янтарный', color: '#ffb43a' },
    { id: 'blue', name: 'Голубой', color: '#4fd2ff' },
    { id: 'violet', name: 'Фиолетовый', color: '#b58cff' },
    { id: 'red', name: 'Красный', color: '#ff5a4a' },
    { id: 'white', name: 'Белый', color: '#dfe9df' }
  ];
  /* Связь (П-40…П-44): имя мастера в чатах, подпись анонимных, запрет вставки, предел отложенной отправки. */
  var DEFAULT_CHAT = { master: 'Руководитель', masterProf: '', anon: 'НЕИЗВЕСТНЫЙ', noPaste: true, delayMax: 60, masterContact: false, auto: true,
    bossColor: '', anonColor: '' };   // цвет сообщений Руководителя (и «Системы» с пульта) и анонимных у всех: '' — цветом читающего (П-51)

  /* Голос (П-58): общие настройки. minConf — уверенность распознавания (0…1), digits — цифры голосом,
     sens — детектор голоса: 0 низкая, 1 обычная, 2 высокая чувствительность. */
  var DEFAULT_VOICE = { minConf: 0.6, digits: true, sens: 1, comment: '', unknown: '', strict: 70 };   // strict — П60 (877): сколько % слов хватит, чтобы засчитать сказанное
  /* П32 (06, 171, 172, 198, 364, 552): сюжетные файлы — общие настройки. remind1 / remind2 — минуты после прихода неоткрытого файла
     (0 — нет): мягкое напоминание и голосовое (remind2Mp3 — запись из «Медиа»; нет — только окно и сигнал); videoFolder — папка
     «Данных», куда ложатся просмотренные вспышки; readLabel — подпись кнопки «Прочтено».
     П34 (06, 645): remindEvery — после второго напоминания окно повторяется каждые N мин (0 — нет), пока файл не открыт, одно окно
     на все непрочитанные; записи голосового — remind2Mp3 (первая) и remind2More (ещё), порядок remind2Pick: 'seq' — по очереди
     (одна очередь на телефон), 'random' — случайно.
     П35 (Т50-2 в): remindEveryText — текст повторного окна (пусто — remind1Text). Т50-5 б: у главы свои записи голосового
     (chapter.remind2Mp3 + remind2More, порядок remind2Pick: '' — как у игры).
     П38 (Т51-5 — П-114): своих у главы нет — второе напоминание без голоса; общие записи игры (story.remind2Mp3, remind2More)
     приложение не играет и в «Проверке» не проверяет — их раздаёт главам кнопка Twine «Раздать главам» (twine2/10). */
  var DEFAULT_STORY = { remind1: 10, remind1Text: 'У вас непрочитанный файл', remind2: 20, remind2Text: 'Откройте непрочитанный файл',
    remind2Mp3: '', remind2More: [], remind2Pick: 'seq', remindEvery: 15, remindEveryText: '',
    remindTitle: 'НАПОМИНАНИЕ', videoFolder: 'Видео', readLabel: 'ПРОЧТЕНО', quietMin: 10,   // П33 (06, 592): тишина ≤ quietMin мин на файл
    // П45 (06, 675, 795): «РАСКРЫТИЕ» — сюжетный файл можно опубликовать через revealMin мин после «Прочтено»; когда это впервые
    // стало можно — одно уведомление revealTitle / revealHint (пусто — без подсказки)
    revealMin: 15, revealTitle: 'СИСТЕМА', revealHint: 'Файлы можно опубликовать: Настройки → Раскрытие.' };
  /* П34 (06, 645): все записи голосового напоминания по порядку (без пустых и повторов); и у настроек без normalize (Twine, проверки). */
  function storyVoices(s) {
    var out = [];
    if (!s || typeof s !== 'object') return out;
    [s.remind2Mp3].concat(Array.isArray(s.remind2More) ? s.remind2More : []).forEach(function (f) {
      f = typeof f === 'string' ? f.trim() : '';
      if (f && out.indexOf(f) < 0) out.push(f);
    });
    return out;
  }
  /* П35 (Т50-5 б): записи голосового напоминания для главы; порядок — у главы (remind2Pick 'seq' / 'random'; '' — как у игры).
     Очередь «по очереди» — одна на телефон через всю игру (Т50-4 а). П38 (Т51-5): своих у главы нет — список пуст (без голоса),
     общие записи игры не подтягиваются. */
  function storyVoicesAt(game, chapter) {
    var s = (game && game.story) || DEFAULT_STORY, gp = s.remind2Pick === 'random' ? 'random' : 'seq';
    var c = game && Array.isArray(game.chapters) ? game.chapters[(+chapter || 1) - 1] : null, own = storyVoices(c);
    return { list: own, pick: own.length && (c.remind2Pick === 'random' || c.remind2Pick === 'seq') ? c.remind2Pick : gp, chapter: own.length > 0 };
  }
  /* П35 (Т50-2 в): текст повторного окна-напоминания — свой или, если пусто, текст первого. */
  function storyEveryText(s) {
    s = s || DEFAULT_STORY;
    return typeof s.remindEveryText === 'string' && s.remindEveryText.trim() ? s.remindEveryText : s.remind1Text;
  }
  /* П32 (06, 534): личные переменные «открыто / прочтено сюжетных файлов» — добавляются сами, если в пакете есть сюжетный файл. */
  var STORY_VARS = { opened: 'storyOpened', read: 'storyRead' };
  var STORY_VAR_LABELS = { storyOpened: 'Открыто сюжетных файлов', storyRead: 'Прочтено сюжетных файлов' };
  var VOICE_MODES = [['off', 'выкл'], ['button', 'по кнопке'], ['screen', 'при разблокированном экране'], ['always', 'всегда в фоне']];

  function uid(prefix) {
    return (prefix || 'x') + Math.random().toString(36).slice(2, 8);
  }

  function newGame() {
    var ch1 = { id: uid('c'), name: 'Глава 1', code: '', theme: clone(DEFAULT_THEME) };
    return {
      format: FORMAT,
      title: 'СИГНАЛЫ',
      version: 1,
      masterCode: String(10000000 + Math.floor(Math.random() * 89999999)),
      texts: clone(DEFAULT_TEXTS),
      chat: clone(DEFAULT_CHAT),
      voice: clone(DEFAULT_VOICE),
      chapters: [ch1],
      accounts: [],
      blocks: [],
      codes: [],
      apps: [],
      notices: [],
      alarms: [],
      glitches: [],
      rules: [],
      votes: [],
      shared: [],
      settingsCode: '0000',
      sounds: true,
      palette: clone(DEFAULT_PALETTE),
      keyboard: 'own',
      firstRun: true,
      photo: { tint: '#33ff66', pixel: 3, grain: true, scan: true, stamp: true, stampText: 'КАМЕРА 01', mono: true }
    };
  }

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  /* Число из поля: пусто или не число — по умолчанию; в пределах lo…hi. */
  function numOr(v, def, lo, hi) { var n = v === '' || v === null || v === undefined ? NaN : +v; return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def; }

  /* Приводит game.json к полному виду: недостающие поля — по умолчанию. */
  function normalize(game) {
    var g = game || {};
    var base = newGame();
    g.format = g.format || FORMAT;
    if (typeof g.title !== 'string') g.title = base.title;
    if (!g.version) g.version = 1;
    if (typeof g.masterCode !== 'string') g.masterCode = base.masterCode;
    g.masterComment = g.masterComment || '';
    g.settingsComment = g.settingsComment || '';
    g.settingsCode = typeof g.settingsCode === 'string' ? g.settingsCode : '0000';
    // П39 (06, 243, 617): settingsCodeTo и a.settingsCode — «общий код до главы N» и свои коды; с П40 (06, 791) не действуют
    // (код настроек один у всех, во всех главах), поля сохраняются, чтобы пакет открывался как был; «Проверка» подсказывает.
    g.settingsCodeTo = Math.max(0, Math.floor(+g.settingsCodeTo || 0));
    g.sounds = g.sounds !== false;
    g.palette = Array.isArray(g.palette) && g.palette.length ? g.palette : clone(DEFAULT_PALETTE);
    g.palette.forEach(function (p, i) { p.id = p.id || uid('k'); p.name = p.name || 'Цвет ' + (i + 1); p.color = hexOk(p.color) || '#33ff66'; });
    g.keyboard = g.keyboard === 'sys' ? 'sys' : 'own';   // own — своя (игрок может выбрать системную), sys — только системная
    g.firstRun = g.firstRun !== false;
    // П40 (06, 540, 544): голос проверки звука — файлы «Медиа» для чисел 1…9 (пусто — синтез речи телефона или сигналы);
    // «Общие правила» игры (настройки → «Правила»; у персонажа — a.rulesText, «Личные правила»); game.rules — правила событий, не путать
    g.soundCheck = Array.isArray(g.soundCheck) ? g.soundCheck.slice(0, 9).map(function (f) { return String(f || ''); }) : [];
    g.rulesText = String(g.rulesText || '');
    // П71 (06, 867): запрет копирования (copy) и снимков экрана (shots); intro — ознакомительный пакет {acc} (только у пакета из introPack)
    g.protect = g.protect && typeof g.protect === 'object' ? g.protect : {};
    g.protect.copy = g.protect.copy !== false; g.protect.shots = g.protect.shots !== false;
    if (g.intro && typeof g.intro === 'object' && g.intro.acc) g.intro = { acc: String(g.intro.acc) }; else delete g.intro;
    // П43 (Т63-2 б; П-127): образец ползунка «Текст» — одна запись media/app (как элемент soundCheck); пусто — числа
    if (g.textSample) g.textSample = String(g.textSample); else delete g.textSample;
    // П43 (06, 829; П-128; контракт — Twine «Терминал-06»): радио телефона — виды с эфиром, передачи, помехи (файлы — mp3)
    g.radio = radioNorm(g.radio);
    if (!g.radio) delete g.radio;
    g.photo = Object.assign({ tint: '#33ff66', pixel: 3, grain: true, scan: true, stamp: true, stampText: 'КАМЕРА 01', mono: true }, g.photo || {});
    g.texts = Object.assign(clone(DEFAULT_TEXTS), g.texts || {});
    g.chat = Object.assign(clone(DEFAULT_CHAT), g.chat || {});
    g.chat.delayMax = Math.max(1, Math.min(240, +g.chat.delayMax || 60));
    normHeader(g);
    g.voice = Object.assign(clone(DEFAULT_VOICE), g.voice || {});
    g.voice.strict = Math.max(30, Math.min(100, Math.round(+g.voice.strict) || 70));
    g.censor = normCensor(g.censor);   // П60 (К8)
    g.voice.minConf = Math.max(0.1, Math.min(1, +g.voice.minConf || DEFAULT_VOICE.minConf));
    if (!Array.isArray(g.chapters) || !g.chapters.length) g.chapters = base.chapters;
    g.chapters.forEach(function (c, i) {
      c.id = c.id || uid('c');
      if (typeof c.name !== 'string') c.name = 'Глава ' + (i + 1);
      if (typeof c.code !== 'string') c.code = '';
      c.theme = Object.assign(clone(DEFAULT_THEME), c.theme || {});
      c.comment = c.comment || '';
      c.where = c.where || '';
      c.jam = +c.jam || 0;
      c.colors = Array.isArray(c.colors) ? c.colors : [];   // какие цвета можно выбрать ([] — все)
      c.senderColor = !!c.senderColor;                     // сообщения в чужих чатах — цветом отправителя
      c.colorReset = !!c.colorReset;                       // при переходе в главу выбор игроков сбрасывается
      c.force = typeof c.force === 'string' ? c.force : '';   // цвет главы для всех — перебивает выбор (П-50)
      c.decode = Math.max(0, Math.min(120, +c.decode || 0));   // сообщения в чате «расшифровываются» N секунд (П-56)
      // П35 (Т50-5 б): свои записи голосового напоминания у главы (пусто — общие игры), порядок ('' — как у игры)
      c.remind2Mp3 = typeof c.remind2Mp3 === 'string' ? c.remind2Mp3.trim() : '';
      c.remind2More = storyVoices({ remind2More: c.remind2More }).filter(function (f) { return f !== c.remind2Mp3; });
      c.remind2Pick = c.remind2Pick === 'seq' || c.remind2Pick === 'random' ? c.remind2Pick : '';
      normFlow(c, i, g.chapters.length);
    });
    g.accounts = Array.isArray(g.accounts) ? g.accounts : [];
    g.accounts.forEach(function (a) {
      a.id = a.id || uid('a');
      a.name = a.name || '';
      a.profession = a.profession || '';
      // номер сотрудника на терминале Twine (сессия П9): терминал шлёт этому персонажу по адресу num:<номер>
      a.num = String(a.num == null ? '' : a.num).trim();
      a.login = String(a.login == null ? '' : a.login);
      // П49 (06, 180, 310; Т81-12 а, Т81-13 а): личный QR бейджа — короткий код персонажа, не код входа; пусто — из id
      a.spyDeny = Array.isArray(a.spyDeny) ? a.spyDeny : [];   // П62 (429, 431): кому этот персонаж закрыт всегда
      a.firewall = !!a.firewall; a.firewallImg = String(a.firewallImg || '');   // П62 (431, 878): взлом видит один снимок и обрывается
      a.badge = String(a.badge == null ? '' : a.badge).trim() || badgeOf(a.id);
      // П54 (06, 206, 244): имя с главы N — {номер главы: имя} (действует до следующей указанной главы)
      a.names = a.names && typeof a.names === 'object' && !Array.isArray(a.names) ? a.names : {};
      a.breakText = String(a.breakText || '');   // П57 (621): как проникает в чужую каюту
      a.call = String(a.call || '').trim();   // П55: как персонажа зовут в голосовых командах предметов
      a.items = Array.isArray(a.items) ? a.items : [];
      a.comment = a.comment || '';
      a.where = a.where || '';
      a.modules = Array.isArray(a.modules) ? a.modules : [];
      a.modState = a.modState && typeof a.modState === 'object' ? a.modState : {};
      a.modChapter = a.modChapter && typeof a.modChapter === 'object' ? a.modChapter : {};
      // цвет по главам: { '1': { def: id палитры, choose: выбирает сам при первом входе, any: меняет в любое время, pin: id — всегда этим цветом в чужих чатах } }
      a.colors = a.colors && typeof a.colors === 'object' && !Array.isArray(a.colors) ? a.colors : {};
      // голос (П-58): режим микрофона, когда функция «Голос» включена ('off' — функции нет)
      a.voiceMode = ['button', 'screen', 'always'].indexOf(a.voiceMode) >= 0 ? a.voiceMode : (a.modules.indexOf('voice') >= 0 ? 'always' : 'off');   // П26 (06, 154): по умолчанию — всегда в фоне
      // П17 (Т8-5 А): скрытые программы — функция есть, но вкладки не видно; код («Функция приложения» → «открыть скрытую») открывает её до выхода
      a.secret = Array.isArray(a.secret) ? a.secret : [];
      a.tester = !!a.tester;
      // П39 (06, 243, 617): свой код входа в настройки (1111…8888 — задаёт автор; пусто — только общий код)
      a.settingsCode = String(a.settingsCode == null ? '' : a.settingsCode).trim();
      a.settingsComment = String(a.settingsComment || '');
      a.rulesText = String(a.rulesText || '');   // П40 (06, 544): «Личные правила» — психопортрет персонажа, выжимка из файлов загруза
      // П25 (06, 146): шпионаж текстом — «код прослушки» этого персонажа (его добывают в игре) и подмена (кого слышно на самом деле: id / 'random')
      a.spyCode = String(a.spyCode == null ? '' : a.spyCode).trim();
      a.spyFake = String(a.spyFake || '');
      a.hackFreq = String(a.hackFreq == null ? '' : a.hackFreq).trim();   // П25 (06, 148): «частота» телефона на шкале (подпись канала)   // П20 (Т16-2 А): тестировщик — у его заметок из пакета кнопка «Отправить мастеру»
      // П17: заметки с начала игры («Заметки» персонажа: памятка, список проверки тестировщика)
      a.notes = Array.isArray(a.notes) ? a.notes.filter(function (n) { return n && typeof n.text === 'string'; }).map(function (n, i) { return { id: n.id || 'pn' + (i + 1), text: n.text }; }) : [];
    });
    g.blocks = Array.isArray(g.blocks) ? g.blocks : [];
    g.blocks.forEach(function (b) {
      b.id = b.id || uid('b');
      b.title = b.title || '';
      b.section = folderKey(b.section);
      b.who = Array.isArray(b.who) ? b.who : [];
      // П51 (Т72-24 а; 06, 931): глава 0 — выдано до игры: виден с начала, считается прочитанным, в эфир радио не попадает
      b.chapter = b.chapter === 0 || b.chapter === '0' ? 0 : +b.chapter || 1;
      b.start = !!b.start;
      b.items = Array.isArray(b.items) ? b.items : [];
      b.share = !!b.share;
      b.hidden = !!b.hidden;   // П17 (Т8-5 А): скрытый — открывается только кодом, в списке не виден
      b.garble = +b.garble || 0;
      // П32 (06, 171, 172, 198, 552): сюжетный файл — текст + запись того же текста (audio), «Прочтено» под таймером (readSec, по умолчанию 2 мин),
      // действия после «Прочтено» (readActions через readDelay с; 06, 364, 1), вспышка (flash — видео 10–30 с перед первым чтением), mOf — пара файла «М»
      b.story = !!b.story;
      b.audio = typeof b.audio === 'string' ? b.audio : '';
      b.flash = typeof b.flash === 'string' ? b.flash : '';
      b.readSec = numOr(b.readSec, 120, 0, 3600);
      b.readDelay = numOr(b.readDelay, 15, 0, 3600);   // П34 (06, 644): по умолчанию 15 с (было 60)
      b.readActions = Array.isArray(b.readActions) ? b.readActions : [];
      b.mOf = typeof b.mOf === 'string' ? b.mOf : '';
      // П51 (Т83-16 а): openMin — «не позже», мин от начала главы: файл откроется сам (таймер центра; 0 — нет); opt —
      // «необязательно»: не держит «конец дня»
      b.openMin = Math.max(0, +b.openMin || 0);
      b.opt = !!b.opt;
      // П45 (Т67-3 а, Т67-4 б): «объявление цикла» — в НОВОСТЯХ первым, видно только последнее; «редакция того же» — id прежней новости
      b.cycle = !!b.cycle;
      b.revOf = typeof b.revOf === 'string' ? b.revOf.trim() : '';
      // П46 (06, 833; контракт twine2/05, 26): отметка публикации — '' «ОпубМож» (по умолчанию), 'now' «ОпубСраз»
      // (после «Прочтено» владельца телефон публикует сам), 'no' — снята (в списке «РАСКРЫТИЯ» нет); у «М» — всегда ''
      b.tablet = normTablet(b.tablet);   // П68 (06, 695): файл в планшете — до ремонта и восстановления; нет — null
      b.docSec = +b.docSec === Math.round(+b.docSec) && +b.docSec >= 1 && +b.docSec <= 10 ? +b.docSec : 0;   // П70 (860)
      b.showName = typeof b.showName === 'string' ? b.showName : '';
      b.air = !!b.air;   // П63 (432): запись файла может попасть на радио других персонажей
      b.pub = (b.pub === 'now' || b.pub === 'no') && !b.mOf ? b.pub : '';
    });
    g.story = Object.assign(clone(DEFAULT_STORY), g.story && typeof g.story === 'object' ? g.story : {});
    g.story.remind1 = numOr(g.story.remind1, 10, 0, 1440);
    g.story.remind2 = numOr(g.story.remind2, 20, 0, 1440);
    g.story.quietMin = numOr(g.story.quietMin, 10, 0, 120);
    g.story.docSecs = g.story.docSecs !== false;   // П70 (860)
    g.story.docSecNames = Array.isArray(g.story.docSecNames) ? g.story.docSecNames.map(function (x) { return String(x == null ? '' : x); }) : [];
    g.story.revealMin = numOr(g.story.revealMin, 15, 0, 1440);   // П45 (06, 675)
    g.story.remindEvery = numOr(g.story.remindEvery, 15, 0, 1440);   // П34 (06, 645)
    g.story.remind2More = storyVoices({ remind2More: g.story.remind2More }).filter(function (f) { return f !== String(g.story.remind2Mp3 || '').trim(); });
    g.story.remind2Pick = g.story.remind2Pick === 'random' ? 'random' : 'seq';
    g.story.remindEveryText = typeof g.story.remindEveryText === 'string' ? g.story.remindEveryText : '';   // П35 (Т50-2 в)
    g.codes = Array.isArray(g.codes) ? g.codes : [];
    g.codes.forEach(normCode);
    g.rooms = (Array.isArray(g.rooms) ? g.rooms : []).map(normRoom);   // П57 (К5)
    g.res = (Array.isArray(g.res) ? g.res : []).map(normRes);   // П58 (К9)
    g.deps = (Array.isArray(g.deps) ? g.deps : []).map(normDep);   // П59 (К9)
    g.depFade = String(g.depFade || '');
    g.boxes = (Array.isArray(g.boxes) ? g.boxes : []).map(normBox);
    g.cabinet = normCabinet(g.cabinet);
    g.apps = Array.isArray(g.apps) ? g.apps : [];
    g.apps.forEach(function (a) {
      a.id = a.id || uid('p');
      a.name = a.name || 'Прибор';
      a.title = a.title || '';
      a.hint = a.hint || '';
      a.who = Array.isArray(a.who) ? a.who : [];
      a.chapter = a.chapter || 1;
      a.start = a.start !== false;
      a.uses = +a.uses || 0;
      a.showUses = !!a.showUses;
      normItem(a);
      a.hidden = !!a.hidden;   // П17 (Т8-5 А): скрытый прибор — открывается только кодом, после выхода не виден
      a.emptyText = a.emptyText || '';
      a.unknown = a.unknown || '';
      a.color = a.color || '';
      // П25 (06, 149): «держи ровно» — измерение идёт N с, пока телефон неподвижен (0 — сразу); строгость 1–3
      a.steady = Math.max(0, Math.min(60, +a.steady || 0));
      a.steadyLevel = [1, 2, 3].indexOf(+a.steadyLevel) >= 0 ? +a.steadyLevel : 2;
    });
    g.notices = Array.isArray(g.notices) ? g.notices : [];
    g.notices.forEach(function (n) {
      n.id = n.id || uid('n');
      n.name = n.name || '';
      n.title = n.title || '';
      n.text = n.text || '';
      n.to = Array.isArray(n.to) ? n.to : [];
      n.chapter = +n.chapter || 0;
      n.minutes = +n.minutes || 0;
      normEvent(n);
    });
    // П20 (основа 4, Т18-3, Т21-2…4): бегущая строка — под шапкой; лента последних K событий по кругу; реклама по расписанию
    var tk = g.ticker = Object.assign({ speed: 60, color: '', k: 5, chapter: 1, who: [], adsEvery: 0, adsOrder: 'seq', ads: [] }, g.ticker || {});
    tk.speed = Math.max(10, Math.min(400, +tk.speed || 60));
    tk.color = hexOk(tk.color) || '';
    tk.k = Math.max(1, Math.min(20, Math.round(+tk.k || 5)));
    tk.chapter = +tk.chapter || 1;
    tk.who = Array.isArray(tk.who) ? tk.who : [];
    tk.adsEvery = Math.max(0, +tk.adsEvery || 0);
    tk.adsOrder = tk.adsOrder === 'random' ? 'random' : 'seq';
    tk.ads = Array.isArray(tk.ads) ? tk.ads.filter(function (x) { return typeof x === 'string'; }) : [];
    g.alarms = Array.isArray(g.alarms) ? g.alarms : [];
    g.alarms.forEach(function (a) {
      a.id = a.id || uid('r');
      a.name = a.name || 'Авария';
      a.title = a.title || '';
      a.text = a.text || '';
      ['red', 'full', 'siren', 'vibrate', 'torch', 'jam'].forEach(function (k) { if (a[k] == null) a[k] = true; });
      a.light = a.light === '-' ? '-' : lightKey(a.light);   // С3-2: момент света ('' — как у всех, '-' — не сообщать)
      a.sirenSec = a.sirenSec == null || a.sirenSec === '' ? 10 : Math.max(0, +a.sirenSec || 0);   // П67 (192): сирена на телефоне, с; 0 — пока авария
    });
    g.glitches = Array.isArray(g.glitches) ? g.glitches : [];
    g.glitches.forEach(function (x) {
      x.id = x.id || uid('g');
      x.name = x.name || 'Сбой';
      x.kind = x.kind || 'visual';
      x.fx = Array.isArray(x.fx) ? x.fx : ['noise'];
      x.text = x.text || '';
      x.seconds = x.seconds == null ? 20 : +x.seconds || 0;
      x.fix = x.fix || 'time';
      x.fixActions = Array.isArray(x.fixActions) ? x.fixActions : [];   // П73: игрок снял сам — встряхнул или произнёс
      x.say = String(x.say || '');   // П60 (864): fix 'say' — снять фразой
      x.hush = !!x.hush;   // Р5 (864; ответ к Т71-1): пока сбой идёт, уведомления ждут его конца
      x.state = !!x.state;
      x.chapters = Array.isArray(x.chapters) ? x.chapters : [];
      x.every = +x.every || 0;
      x.who = Array.isArray(x.who) ? x.who : [];
      // П25 (06, 141): «0/1» и «не те буквы» растут сами: с start % на grow % в минуту до max %
      x.start = isFinite(+x.start) && x.start !== '' && x.start != null ? Math.max(0, Math.min(100, +x.start)) : 3;
      x.grow = isFinite(+x.grow) && x.grow !== '' && x.grow != null ? Math.max(0, Math.min(1000, +x.grow)) : 10;
      x.max = isFinite(+x.max) && x.max !== '' && x.max != null ? Math.max(0, Math.min(100, +x.max)) : 50;
    });
    /* П13 (Т4-3): общие переменные терминала и телефонов — {name, label, value}; value — начальное значение. */
    g.shared = Array.isArray(g.shared) ? g.shared : [];
    g.shared = g.shared.filter(function (v) { return v && typeof v.name === 'string' && v.name.replace(/^\$/, ''); });
    g.shared.forEach(function (v) {
      v.name = v.name.replace(/^\$/, '');
      v.label = v.label || '';
      if (v.value === undefined) v.value = 0;
      // П20 (Т12, Т20): «у каждого своя» — личная переменная: значение у каждого персонажа своё (ключ центра var:имя@id);
      // byAcc — своё начальное у персонажа (Т12-1 А), maxBy — свой максимум шкалы и предела (Т20-2 Б)
      v.personal = !!v.personal;
      v.byAcc = v.byAcc && typeof v.byAcc === 'object' && !Array.isArray(v.byAcc) ? v.byAcc : {};
      v.maxBy = v.maxBy && typeof v.maxBy === 'object' && !Array.isArray(v.maxBy) ? v.maxBy : {};
    });
    // П32 (06, 534): «открыто / прочтено сюжетных файлов» — личные, у каждого свои; добавляются сами, если есть сюжетный файл
    if (g.blocks.some(function (b) { return b.story; })) [STORY_VARS.opened, STORY_VARS.read].forEach(function (n) {
      if (!sharedVar(g, n)) g.shared.push({ name: n, label: STORY_VAR_LABELS[n], value: 0, personal: true, byAcc: {}, maxBy: {} });
    });
    // П15: пределы общих переменных — [{var, min, max}] ('' — нет предела); центр не даёт выйти за предел
    g.limits = (Array.isArray(g.limits) ? g.limits : []).filter(function (l) { return l && l.var; }).map(function (l) {
      return { var: String(l.var).replace(/^\$/, ''), min: limNum(l.min), max: limNum(l.max) };
    });
    // П23 (Т32-1 А, П-81): окна «за N мин» из условий терминала — [{var, min, acc}] (acc '' — у каждого, у личной; у общей — одно окно).
    // Пишет «Опубликовать пакет» Twine (по sgPersonalWin в истории); центр считает их точно, как окна шапки и «когда».
    g.termWins = (Array.isArray(g.termWins) ? g.termWins : []).filter(function (w) { return w && w.var && +w.min > 0; }).map(function (w) {
      return { var: String(w.var).replace(/^\$/, ''), min: +w.min, acc: w.acc ? String(w.acc) : '' };
    });
    g.rules = Array.isArray(g.rules) ? g.rules : [];
    g.rules.forEach(function (r) {
      r.id = r.id || uid('e');
      r.name = r.name || '';
      r.on = r.on || 'event';
      r.event = r.event || '';
      if (r.on === 'var') { r.var = String(r.var || '').replace(/^\$/, ''); r.op = r.op || '='; if (r.value === undefined) r.value = ''; }
      // П20 (Т13): win — «за N минут» (сумма прибавлений за N мин; 0 — само значение); acc — у личной: '' — у любого (у каждого), id — у этого персонажа
      if (r.on === 'var' || r.on === 'limit') { r.win = Math.max(0, Math.min(WIN_MAX, +r.win || 0)); r.acc = typeof r.acc === 'string' ? r.acc : ''; }
      // П15: «общая переменная упёрлась в предел» (game.limits): side — max / min / any
      if (r.on === 'limit') { r.var = String(r.var || '').replace(/^\$/, ''); r.side = r.side === 'min' || r.side === 'any' ? r.side : 'max'; }
      // П16 (основа 2): событие на самом телефоне — встряхнули, экраном вниз/вверх, экран заблокирован дольше N с…; выполняет телефон
      if (r.on === 'phone') {
        r.sensor = PHONE_SENSORS.some(function (x) { return x[0] === r.sensor; }) ? r.sensor : 'shake';
        r.seconds = Math.max(0, +r.seconds || 0);
        r.every = Math.max(0, +r.every || 0);
        r.who = Array.isArray(r.who) ? r.who : [];
        r.screen = r.screen === 'on' || r.screen === 'off' ? r.screen : '';
      }
      // П49 (Т80-1 а, Т81-20 б): «перекос влияния» — side '' (перекос появился), 'low' / 'top' (персонаж стал «нижним» /
      // «верхним» при перекосе; acc '' — любой, действия «тому, у кого сработало» — ему)
      if (r.on === 'skew') { r.side = r.side === 'low' || r.side === 'top' ? r.side : ''; r.acc = typeof r.acc === 'string' ? r.acc : ''; }
      r.chapter = +r.chapter || 1;
      r.minutes = +r.minutes || 0;
      r.chapters = Array.isArray(r.chapters) ? r.chapters : [];
      r.actions = Array.isArray(r.actions) ? r.actions : [];
    });
    normSpy(g);
    g.temp = normTemp(g.temp);   // П61 (К10)
    g.line = normLine(g.line);   // П63 (К11)
    g.air = normAir(g.air);
    g.duel = normDuel(g.duel);   // П64 (К12-а)
    g.theft = normTheft(g.theft);   // П65 (К12-б)
    g.tablets = normTablets(g.tablets);   // П68 (К12-г)
    g.cascade = normCascade(g.cascade);   // П69
    g.light = normLight(g.light);   // С3-2: свет на игре
    g.assist = normAssist(g.assist);   // С3-5: вопросы ассистенту
    g.flowers = normFlowers(g.flowers);   // П70
    g.final = normFinal(g.final);   // П72
    g.tcam = normTcam(g.tcam);   // П74
    g.rest = normRest(g.rest);   // П66 (К12-в)
    g.speeches = (Array.isArray(g.speeches) ? g.speeches : []).map(normSpeech);   // П67 (К13)
    g.psy = (Array.isArray(g.psy) ? g.psy : []).map(normPsy);
    g.bags = (Array.isArray(g.bags) ? g.bags : []).map(normBag);
    g.trips = (Array.isArray(g.trips) ? g.trips : []).map(normTrip);
    normSpyKinds(g);
    // П26 (Т37-6 А): порог движения «в руках» (м/с²; дрожание между замерами датчика)
    g.handsThr = +g.handsThr > 0 ? Math.min(2, +g.handsThr) : 0.08;
    // П25 (06, 152): свои звуки приложения — mp3 из пакета на события, по главам, по желанию — свой у персонажа
    g.soundSet = (Array.isArray(g.soundSet) ? g.soundSet : []).filter(function (x) { return x && x.ev; }).map(function (x) {
      var o = { id: x.id || uid('snd'), ev: String(x.ev), file: String(x.file || ''), chapter: Math.max(1, +x.chapter || 1), who: Array.isArray(x.who) ? x.who : [] };
      // П41 (Т61-3 в, `twine2/05`, 21): loud — «громко, из динамика»; нет поля — громкий только «мини-игра: провал» (soundLoud).
      // quiet (06, 828) — звук на ползунке «Тихий» (шёпот); loud важнее.
      if (x.loud === true || x.loud === false) o.loud = x.loud;
      if (x.quiet === true) o.quiet = true;
      return o;
    });
    normHack(g);
    g.games = (Array.isArray(g.games) ? g.games : []).map(normGame);
    g.votes = Array.isArray(g.votes) ? g.votes : [];
    g.votes.forEach(function (v) {
      v.id = v.id || uid('v');
      v.name = v.name || 'Голосование';
      v.title = v.title || '';
      v.options = Array.isArray(v.options) ? v.options : [];
      v.seconds = +v.seconds || 120;
      v.to = Array.isArray(v.to) ? v.to : [];
      v.every = +v.every || 0;
      v.chapters = Array.isArray(v.chapters) ? v.chapters : [];
      v.term = v.term || '';
    });
    g.tasks = (Array.isArray(g.tasks) ? g.tasks : []).filter(function (t) { return t && typeof t === 'object'; }).map(normTask);
    g.taskBoss = typeof g.taskBoss === 'string' ? g.taskBoss : '';
    g.influence = infCfg(g);
    g.ideo = normIdeo(g.ideo);
    return g;
  }

  /* ---------- П47 (К6-а; 06, 299, 307, 352, 417, 551, 600, 815; Т72-30 б, Т72-36 а): задания (ЗДН) ----------
     Задание — в своей главе (chapter). Кто: who (пусто — все). mode: one — одному из кандидатов (один кандидат — сразу ему,
     несколько — «ждёт назначения» до назначения: пульт мастера, потом Капитан — К6-б); team — всем из «кто» вместе (выполняет
     любой); each — каждому своё. view — виды по видимости (352, 417): open — открыто всё; hideReward — награда после
     выполнения; hideTask — текст задания после назначения; closed — текст после назначения, награда после выполнения.
     open — когда открывается: '' — с начала главы (и после заданий after), event — по событию openEvent, manual — действием
     «Задание → открыть» (код, правило, пульт). openMin — «не позже» (551, 630, 859): через N мин от начала главы задание
     открывается само, даже если «после заданий» не выполнены и события не было (таймер центра, как у уведомлений; 0 — нет).
     Выполнение — действием «Задание → выполнено» (у кода, правила, мини-игры) или событием doneEvent (правило центра).
     actions — награда (действия «тому, кто выполнил»; их выполняет телефон исполнителя один раз), reward — текст награды.
     Состояние — у центра: taskopen:<id> = {at}; taskasg:<id> = {acc, at, by}; task:<id> (у each — task:<id>@<персонаж>) =
     {st: 'done', acc, at, by, rw} (rw — награда выдана). */
  var TASK_MODES = [['one', 'одному (кандидат один — сразу ему; несколько — ждёт назначения)'], ['team', 'всем из «Кто» вместе (выполняет любой)'],
    ['each', 'каждому из «Кто» своё']];
  var TASK_VIEWS = [['open', 'открыто задание и награда'], ['hideReward', 'открыто задание, награда — после выполнения'],
    ['hideTask', 'задание — после назначения, награда открыта'], ['closed', 'закрыто всё: задание — после назначения, награда — после выполнения']];
  /* П48 (К6-б; 06, 348, 349, 352, 595, 599; Т72-31…35 а, Т72-42 а): назначение «одному» и влияние.
     game.taskBoss — персонаж, который назначает задания «одному» с выбором кандидата ('' — только пульт мастера). Ему —
     окно запроса с кандидатами и полосой (wait мин); нет ответа — система выбирает тех, у кого меньше влияния (Т72-32 а).
     Задание: asgBy — '' (запрос назначающему) или 'master' (только пульт и правила — скрытые поручения); picks — сколько
     назначить (1; «двоим по выбору» — 2: Т72-42 а); infKind — сколько влияния даёт назначение (348; числа — game.influence).
     Влияние — в момент назначения (595), только по общим заданиям (349: кандидатов больше, чем назначить; не asgBy master),
     за главу задания (Т72-34 а). Стороны (599): назначающий — вне сторон; «верхние» — top с наибольшим влиянием (>0),
     остальные — «нижние»; доля верхних > share % при сумме ≥ min — перекос: в запросах выбор только из нижних (348). */
  var TASK_INF = [['task', 'задание'], ['res', 'ресурс или доступ'], ['dispute', 'спор (двое хотят одно)']];
  /* П50 (К6-в): read — минут чтения, равных одному заданию (595: кандидаты — кому меньше читать; Т82-10); idle — через сколько
     минут без дел «все дела сделаны» (634: 3 мин); hold — сколько секунд держать кнопку конца дня (861: 5 с) */
  var INF_DEF = { task: 1, res: 1, dispute: 2, thanks: 2, share: 60, top: 3, min: 4, wait: 3, read: 5, idle: 3, hold: 5, rest: 10 };   // rest — П53 (06, 947 (3)): через сколько минут «ОЖИДАЙТЕ» — жёлтым на пульте (0 — нет)
  function infCfg(g) {
    var x = g && g.influence && typeof g.influence === 'object' ? g.influence : {}, o = {};
    Object.keys(INF_DEF).forEach(function (k) { var v = +x[k]; o[k] = isFinite(v) && v >= 0 && x[k] !== '' && x[k] != null ? v : INF_DEF[k]; });
    o.top = Math.max(1, Math.round(o.top));
    o.share = Math.min(100, o.share);
    o.read = Math.max(0.5, o.read);
    o.hold = Math.max(1, Math.min(30, o.hold));
    return o;
  }
  var TASK_OPEN = [['', 'с начала главы (и после заданий из списка)'], ['event', 'по событию'],
    ['manual', 'действием «Задание → открыть» (код, правило, пульт)']];
  /* ---------- П58 (К9, часть 1; 06, 184, 360, 402, 862): вещества ----------
     game.res: {id, name, var — личная переменная «сколько у персонажа», desc, voice, takeText, takeActions, denyCh (0 — нет), denyMin,
     denyText}; game.cabinet: {on, name, code, res, var — общая переменная «сколько в шкафчике», medic, text, breakActions, stealGame};
     game.boxes: {id, name, code, text} — ящики: спрятать и взять. */
  function normRes(r) {
    r = r && typeof r === 'object' ? r : {};
    r.id = r.id || uid('rs'); r.name = String(r.name || 'Вещество'); r.var = String(r.var || '');
    ['desc', 'voice', 'takeText', 'denyText'].forEach(function (k) { r[k] = String(r[k] || ''); });
    r.takeActions = Array.isArray(r.takeActions) ? r.takeActions : [];
    r.keep = !!r.keep;                                // П64 (863): сцена «остаётся N доз» это вещество не трогает
    r.any = !!r.any;                                  // П59 (360 (4)): снимает любую тягу
    r.calmMin = Math.max(0, +r.calmMin || 0);         // свой срок покоя, мин (0 — как у зависимости)
    r.denyCh = Math.max(0, parseInt(r.denyCh, 10) || 0);
    r.denyMin = r.denyMin == null || r.denyMin === '' ? 2 : Math.max(0, +r.denyMin || 0);
    return r;
  }
  /* ---------- П60 (К8; 06, 354, 405, 406, 875): фильтр цензуры ----------
     game.censor — строками: pairs «фраза | ответ · ответ»; keys «слово, форма, форма | ответ · ответ»; neg, notNeg, curse, except — списки
     через запятую или с новой строки (в них могут быть и два слова); curse — и «начало*», «*часть*». Срабатывает: фраза — слова подряд;
     ключевое рядом с негативным (зазор — до одного слова, порядок любой), «не» перед негативным снимает, кроме notNeg. */
  function normCensor(c) {
    c = c && typeof c === 'object' ? c : {};
    c.on = !!c.on; c.free = !!c.free; c.fromCh = Math.max(1, parseInt(c.fromCh, 10) || 1);
    ['pairs', 'keys', 'neg', 'notNeg', 'curse', 'except', 'curseText', 'alertWord', 'alertText'].forEach(function (k) { c[k] = String(c[k] || ''); });
    return c;
  }
  function wordList(s) { return String(s || '').split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function answers(s) { return String(s || '').split('·').map(function (x) { return x.trim(); }).filter(Boolean); }
  function censorRows(s) { return String(s || '').split('\n').map(function (l) { var i = l.indexOf('|'); return i < 0 ? null : { t: l.slice(0, i).trim(), a: answers(l.slice(i + 1)) }; }).filter(function (x) { return x && x.t && x.a.length; }); }
  var cenMemo = { key: '', v: null };
  function censorBuild(c) {
    var key = JSON.stringify(c);
    if (cenMemo.key === key) return cenMemo.v;
    function ws(x) { return voiceNorm(x).split(' ').filter(Boolean); }
    var b = { pairs: censorRows(c.pairs).map(function (r) { return { w: ws(r.t), a: r.a }; }), keys: [], neg: wordList(c.neg).map(ws), not: wordList(c.notNeg).map(ws),
      curse: wordList(c.curse).map(function (x) { return { p: voiceNorm(x), s: /^\*/.test(x), e: /\*$/.test(x) }; }).filter(function (x) { return x.p; }),
      except: wordList(c.except).map(voiceNorm), ca: answers(c.curseText) };
    censorRows(c.keys).forEach(function (r) { wordList(r.t).forEach(function (k) { b.keys.push({ w: ws(k), a: r.a }); }); });
    cenMemo = { key: key, v: b };
    return b;
  }
  function seqAt(w, p, from) { if (!p.length) return -1; for (var i = from || 0; i + p.length <= w.length; i++) { var k = 0; while (k < p.length && w[i + k] === p[k]) k++; if (k === p.length) return i; } return -1; }
  function seqAll(w, p) { var out = [], i = seqAt(w, p, 0); while (i >= 0) { out.push([i, i + p.length]); i = seqAt(w, p, i + 1); } return out; }
  /* → {hit: что сработало, a: [ответы], why: pair | key | curse} или null */
  function censorFind(c, text) {
    var b = censorBuild(c), w = voiceNorm(text).split(' ').filter(Boolean), i, r = null;
    function cut(x, y) { return w.slice(x, y).join(' ').replace(/\[unk\]/g, '…'); }
    for (i = 0; i < b.pairs.length; i++) { var at = seqAt(w, b.pairs[i].w, 0); if (at >= 0) return { hit: cut(at, at + b.pairs[i].w.length), a: b.pairs[i].a, why: 'pair' }; }
    for (i = 0; i < w.length; i++) {
      if (b.except.indexOf(w[i]) >= 0) continue;
      if (b.ca.length && b.curse.some(function (x) { var k = w[i].indexOf(x.p); return x.s && x.e ? k >= 0 : x.e ? k === 0 : x.s ? k >= 0 && k === w[i].length - x.p.length : w[i] === x.p; })) return { hit: w[i], a: b.ca, why: 'curse' };
    }
    var neg = [];
    b.not.forEach(function (n) { seqAll(w, n).forEach(function (x) { neg.push(x); }); });
    b.neg.forEach(function (n) { seqAll(w, n).forEach(function (x) { if (w[x[0] - 1] !== 'не') neg.push(x); }); });
    if (neg.length) b.keys.some(function (k) {
      return seqAll(w, k.w).some(function (x) { return neg.some(function (n) {
        var gap = n[0] >= x[1] ? n[0] - x[1] : x[0] >= n[1] ? x[0] - n[1] : -1;
        if (gap < 0 || gap > 1) return false;
        r = { hit: cut(Math.min(n[0], x[0]), Math.max(n[1], x[1])), a: k.a, why: 'key' };
        return true;
      }); });
    });
    return r;
  }
  /* слова и фразы фильтра — в грамматику распознавания */
  function censorWords(c) {
    var b = censorBuild(c), s = {};
    b.pairs.concat(b.keys).forEach(function (x) { s[x.w.join(' ')] = 1; });
    b.neg.concat(b.not).forEach(function (x) { s[x.join(' ')] = 1; });
    b.curse.forEach(function (x) { if (!x.s && !x.e) s[x.p] = 1; });
    if (Object.keys(s).length) s['не'] = 1;
    return Object.keys(s).filter(Boolean);
  }
  /* П60 (877): сказанное против текста — какие слова текста прозвучали по порядку (LCS); from — с какого слова текста. → [номера] */
  function sayMatch(text, heard, from) {
    var a = voiceNorm(text).split(' ').filter(Boolean).slice(from || 0), b = voiceNorm(heard).split(' ').filter(function (x) { return x && x !== '[unk]'; }), n = a.length, m = b.length, i, j, L = [];
    for (i = 0; i <= n; i++) { L.push([]); for (j = 0; j <= m; j++) L[i][j] = 0; }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = [];
    i = j = 0;
    while (i < n && j < m) { if (a[i] === b[j] && L[i][j] === L[i + 1][j + 1] + 1) { out.push(i + (from || 0)); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return out;
  }
  function sayOk(text, heard, strict) { var n = voiceNorm(text).split(' ').filter(Boolean).length; return n > 0 && sayMatch(text, heard).length >= Math.ceil(n * (strict || 70) / 100 - 1e-9); }
  /* П60: особые задания, которые ведёт приложение — tasks[].perf */
  var TASK_PERF = [['', '— нет —'], ['speech', 'прочесть вслух'], ['anthem', 'спеть (засчитывается по последним словам)'], ['debate', 'двое по очереди: фразы и ходы'], ['route', 'сканировать и произносить: системы, потом персонажи'], ['slogan', 'лозунг: показать и спросить позже'], ['dark', 'произнести незаметно от других телефонов'], ['visit', 'войти в чужой отсек: владелец даёт доступ'], ['letter', 'письмо: набрать или надиктовать']];
  function normPerf(t) {
    t.perf = TASK_PERF.some(function (x) { return x[0] === t.perf; }) ? t.perf : '';
    ['perfText', 'perfText2', 'perfSys'].forEach(function (k) { t[k] = String(t[k] || ''); });
    t.perfTail = Math.max(1, parseInt(t.perfTail, 10) || 5);
    t.perfMin = Math.max(0.1, +t.perfMin || 2);
    t.perfStrict = Math.max(0, Math.min(100, parseInt(t.perfStrict, 10) || 0));
    t.letterMin = numOr(t.letterMin, 5, 0, 120); t.letterMax = Math.round(numOr(t.letterMax, 600, 0, 5000));   // П72: минут на письмо, знаков (0 — без счёта)
  }
  function rowsOf(s) { return String(s || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  /* П59 (К9, часть 2; 06, 185, 302, 303, 355–360, 422): зависимости game.deps — ход и смысл полей — src/player/dep.js.
     lines1–3, says, stillLines, fadeLines — строками: одна строка — одна фраза, «текст | подпись кнопки». */
  function normDep(d) {
    d = d && typeof d === 'object' ? d : {};
    d.id = d.id || uid('dp'); d.name = String(d.name || 'Тяга'); d.acc = String(d.acc || '');
    d.res = Array.isArray(d.res) ? d.res.map(String) : [];
    ['any', 'say', 'soft', 'vib', 'cam', 'still'].forEach(function (k) { d[k] = !!d[k]; });
    d.fromCh = Math.max(1, parseInt(d.fromCh, 10) || 1);
    d.fromMin = d.fromMin == null || d.fromMin === '' ? 120 : Math.max(0, +d.fromMin || 0);
    d.gap = nums(d.gap, [90, 60]); d.steps = nums(d.steps, [10, 5, 5, 5, 5, 2]);
    ['lines1', 'lines2', 'lines3', 'stillLines', 'fadeLines', 'says', 'sayTo', 'sayHint', 'glitch2', 'glitch3', 'whisper', 'stopSheet', 'lateText', 'lateText2'].forEach(function (k) { d[k] = String(d[k] || ''); });
    d.voices = Array.isArray(d.voices) ? d.voices.filter(Boolean) : [];
    d.max = Math.max(0, parseInt(d.max, 10) || 0); d.calmRead = Math.max(0, +d.calmRead || 0); d.sub = Math.max(0, +d.sub || 0);
    d.lateCh = d.lateCh == null || d.lateCh === '' ? 3 : Math.max(0, parseInt(d.lateCh, 10) || 0);
    d.lateFrom = d.lateFrom == null || d.lateFrom === '' ? 20 : Math.max(0, +d.lateFrom || 0);
    d.lateTo = Math.max(d.lateFrom, d.lateTo == null || d.lateTo === '' ? 80 : +d.lateTo || 0);
    return d;
  }
  /* «90, 60» или [90, 60] — числа больше нуля */
  function nums(v, def) { var l = (Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,;\s]+/)).map(Number).filter(function (x) { return x > 0; }); return l.length ? l : def.slice(); }
  function depLines(text) {
    return String(text || '').split('\n').map(function (s) { var i = s.lastIndexOf('|'); return { text: (i < 0 ? s : s.slice(0, i)).trim(), btn: i < 0 ? '' : s.slice(i + 1).trim() }; }).filter(function (x) { return x.text; });
  }
  /* что сказать, чтобы получить отсрочку: конец фразы, не больше трёх слов (185) */
  function depWords(text) { return voiceNorm(String(text || '').replace(/[*_#~]/g, '')).split(' ').filter(Boolean).slice(-3).join(' '); }
  /* П69 (06, 241, 286, 886, 893; Т45-3 б — П-115): каскад поломок — src/player/cascade.js; ход считает терминал (ключ cascade).
     who — чей телефон кричит и чинит (пусто — чинит любой, кричит у того, кто починил); rows — системы: название, QR, событие ремонта
     (пусто — название), как в строках блока терминала; game — мини-игра «круг» ('' — обычные числа); miss — событие «внеочередная
     поломка»; screams — крики (случайно, без повторов, пока не прозвучат все); last — последний; from — до скольких целых систем крик
     самый тихий; minVol — самый тихий, %; delay — тишина перед последним, с; cut — оборвать последний через столько секунд (0 — запись целиком). */
  function normCascade(c) {
    c = c && typeof c === 'object' ? c : {};
    c.who = Array.isArray(c.who) ? c.who : [];
    c.rows = (Array.isArray(c.rows) ? c.rows : []).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
      r.id = r.id || uid('cs');
      ['name', 'code', 'event', 'comment', 'where'].forEach(function (k) { r[k] = String(r[k] == null ? '' : r[k]); });
      return r;
    });
    c.game = String(c.game || ''); c.miss = String(c.miss == null ? 'cascade-miss' : c.miss); c.last = String(c.last || '');
    c.screams = (Array.isArray(c.screams) ? c.screams : []).filter(function (f) { return typeof f === 'string' && f; });
    c.from = Math.round(numOr(c.from, 5, 0, 50)); c.minVol = numOr(c.minVol, 20, 1, 100); c.delay = numOr(c.delay, 2, 0, 30); c.cut = numOr(c.cut, 0, 0, 10);
    return c;
  }
  /* П72 (06, 204): финал — src/player/final.js. after — личное «после»: {персонаж: {any, e1, e2, e3}} — для любого итога и для итогов 1–3
     (пусто — any); close — кнопка «ЗАКРЫТЬ» под текстом */
  function normFinal(f) {
    f = f && typeof f === 'object' ? f : {};
    var o = f.after && typeof f.after === 'object' && !Array.isArray(f.after) ? f.after : {}, r = {};
    Object.keys(o).forEach(function (id) { var x = {}; ['any', 'e1', 'e2', 'e3'].forEach(function (k) { x[k] = String((o[id] || {})[k] || ''); }); r[id] = x; });
    f.after = r; f.close = f.close !== false;
    return f;
  }
  function finalText(game, acc, end) { var x = ((game.final || {}).after || {})[acc] || {}; return String(x['e' + (+end || 0)] || x.any || ''); }
  /* П70 (06, 177): предмет на бейдж другого — src/player/flowers.js; app — предмет ('' — нет), min — минут, music, color */
  function normFlowers(f) {
    f = f && typeof f === 'object' ? f : {};
    f.app = String(f.app || ''); f.min = numOr(f.min, 3, 0.5, 60); f.music = String(f.music || '');
    f.color = /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '#ff7ab8';
    return f;
  }
  /* П74 (06, 526): камера телефона — каналом на терминале; who — у кого (пусто — у всех), mark — значок на телефоне, пока камера в эфире */
  function normTcam(t) {
    t = t && typeof t === 'object' ? t : {};
    t.on = t.on !== false; t.mark = !!t.mark; t.who = Array.isArray(t.who) ? t.who.map(String) : [];
    return t;
  }
  /* П70 (06, 886): терминал занят другим — ключ центра termbusy = {acc, num, at, until}; старше 10 мин без until — не считается */
  function termBusy(v, acc, now) {
    if (!v || typeof v !== 'object' || (v.acc && v.acc === acc)) return '';
    if ((+v.until || (+v.at || 0) + 600000) <= now) return '';
    return String(v.num == null ? '' : v.num) || '?';
  }
  function cascadeRow(game, raw) {
    var k = qrNorm(norm(raw));
    return k ? ((game.cascade && game.cascade.rows) || []).filter(function (r) { return qrNorm(norm(r.code)) === k; })[0] || null : null;
  }
  function cascadeEvent(r) { return String(r.event || r.name || '').trim(); }
  /* Громкость крика (доля от самого громкого): чем больше целых систем сверх from, тем громче; каждый следующий — громче прежнего
     (prev), даже если системы за это время снова сломались. Полная громкость — только у последнего. */
  function cascadeLevel(c, v, prev) {
    var s = Math.max(0, Math.min(1, ((+v.ok || 0) - c.from) / Math.max(1, (+v.total || 0) - 1 - c.from)));
    return prev == null || prev < 0 ? s : Math.min(1, Math.max(s, prev + 0.05));
  }
  function cascadeVol(c, level) { var lo = Math.min(0.85, c.minVol / 100); return lo + (0.85 - lo) * level; }
  /* ---------- С3-2: свет на игре (программа «Свет», дверь /light центра — docs/06, 2д) ----------
     Центр сообщает «Свету», что происходит, ключами моментов; чем светить, решает «Свет». game.light:
       on — центр открывает дверь;
       pro, inter, fin — ключи пролога (главы ещё нет), интерлюдии, финала; у глав — chapters[].light (пусто — ch1, ch2…);
       eve, alarm, trip, casc — поверх главы: пауза после конца дня, авария у всех, экспедиция, каскад ('' — не сообщать);
         у аварийного режима свой ключ — alarms[].light ('' — как у всех, '-' — не сообщать);
       moments — [{id, key, name, when: [{var, op, value}], chapters}]: свои моменты поверх главы — пока условия верны; без условий —
         только действием «Свет» или с пульта;
       systems — [{id, key, name, v, row, tasks, urgent}]: показатель системы — общая переменная v (0 — не открыта, 1 — требует ремонта,
         2 и больше — работает), строка каскада row, задания (есть открытые — «ремонтировалась»), срочная поломка urgent;
         пусто — строки каскада по порядку: sys1, sys2…
       total — {by: 'tasks' | 'systems' | 'var' | '', key, v, max}: общий прогресс, %.
     Действие «Свет» — ключи центра light:<момент> = {at, until — 0: пока не уберут} и lightscene = {key, at} (показать именно это);
     ev: true — короткое событие, длится сколько настроено в «Свете».
     lightRule(game) — всё это для центра (правило {on: 'light'}); lightNow(правило, st, now) → {chapter, on, scene, gauges} — то же
     считает центр (SgLight.java); менять — в обоих местах, сверяет tests/net-test.mjs. */
  var LIGHT_SRC = [['pro', 'Пролог (глава ещё не началась)', 'prologue'], ['inter', 'Интерлюдия', 'interlude'], ['fin', 'Финал', 'finale'],
    ['eve', 'Пауза после конца дня', 'evening'], ['alarm', 'Аварийный режим у всех', 'alarm'], ['trip', 'Экспедиция', 'expedition'], ['casc', 'Каскад поломок', 'alarm']];
  var LIGHT_NAMES = { prologue: 'Пролог', interlude: 'Интерлюдия', finale: 'Финал', evening: 'Вечер', alarm: 'Тревога', expedition: 'Экспедиция', failure: 'Сбой не устранён' };
  var LIGHT_ST = { work: 'работает', repair: 'ремонтировалась', broken: 'требует ремонта', closed: 'не открыта' };
  function lightKey(v) { v = String(v == null ? '' : v).trim(); return /^[\wа-яё.:-]{1,40}$/i.test(v) ? v : ''; }
  function lightConds(l) { return (Array.isArray(l) ? l : []).filter(function (w) { return w && typeof w === 'object'; }).map(function (w) { w.var = String(w.var || ''); w.op = w.op || '='; if (w.value == null) w.value = ''; return w; }); }
  function normLight(x) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    x.on = x.on !== false;
    LIGHT_SRC.forEach(function (s) { x[s[0]] = typeof x[s[0]] === 'string' ? x[s[0]].trim() : s[2]; });
    x.moments = (Array.isArray(x.moments) ? x.moments : []).filter(function (m) { return m && typeof m === 'object'; }).map(function (m) {
      m.id = m.id || uid('lm'); m.key = String(m.key || '').trim(); m.name = String(m.name || ''); m.when = lightConds(m.when); m.chapters = Array.isArray(m.chapters) ? m.chapters : []; return m;
    });
    x.systems = (Array.isArray(x.systems) ? x.systems : []).filter(function (s) { return s && typeof s === 'object'; }).map(function (s, i) {
      s.id = s.id || uid('ls'); s.key = String(s.key || 'sys' + (i + 1)).trim(); s.name = String(s.name || ''); s.v = String(s.v || ''); s.row = String(s.row || '');
      s.tasks = Array.isArray(s.tasks) ? s.tasks : []; s.urgent = lightConds(s.urgent); s.fix = String(s.fix || ''); return s;   // fix — С4-2: как чинить, словами ассистента
    });
    var t = x.total = x.total && typeof x.total === 'object' ? x.total : {};
    t.by = ['tasks', 'systems', 'var', ''].indexOf(t.by) >= 0 ? t.by : 'tasks'; t.key = String(t.key || 'total').trim(); t.v = String(t.v || ''); t.max = +t.max > 0 ? +t.max : 100;
    return x;
  }
  /* моменты, которые центр этой игры может назвать: [[ключ, подпись]] — для списков действия и пульта */
  function lightKeys(game) {
    var L = game.light && game.light.moments ? game.light : normLight(game.light), out = [], seen = {};
    function put(k, n) { k = lightKey(k); if (k && !seen[k]) { seen[k] = 1; out.push([k, n || LIGHT_NAMES[k] || k]); } }
    put(L.pro); (game.chapters || []).forEach(function (c, i) { put(c.light || 'ch' + (i + 1), c.name || 'Глава ' + (i + 1)); }); put(L.inter); put(L.fin);
    L.moments.forEach(function (m) { put(m.key, m.name); });
    put(L.alarm); (game.alarms || []).forEach(function (a) { if (a.light && a.light !== '-') put(a.light); });
    put(L.trip); put(L.eve); put(L.casc);
    return out;
  }
  function lightRule(game) {
    var L = game.light && game.light.moments ? game.light : normLight(game.light), n = (game.chapters || []).length;
    if (!L.on) return null;
    function conds(l) {   // личные переменные — не сюда: свет один на всех
      return l.filter(function (w) { var v = sharedVar(game, w.var); return v && !v.personal; }).map(function (w) { var i = initOf(sharedVar(game, w.var)); return { k: 'var:' + w.var, op: w.op, v: termValue(w.value), i: i === undefined || i === '' ? null : termValue(i) }; });
    }
    function done(t) { return t.mode === 'each' ? taskCands(game, t).map(function (id) { return taskKey(t.id, id); }) : [taskKey(t.id)]; }
    var r = { id: 'light', on: 'light', emit: [], base: [], al: {}, when: [], sys: [], pause: [] };
    LIGHT_SRC.forEach(function (s) { r[s[0]] = lightKey(L[s[0]]); });
    (game.chapters || []).forEach(function (c, i) { r.base.push(lightKey(c.light) || 'ch' + (i + 1)); if (chapterFlow(game, i + 1).pause) r.pause.push(i + 1); });
    (game.alarms || []).forEach(function (a) { if (a.light) r.al[a.id] = a.light === '-' ? '' : lightKey(a.light); });
    L.moments.forEach(function (m) { var a = conds(m.when); if (lightKey(m.key) && m.when.length && a.length === m.when.length) r.when.push({ key: lightKey(m.key), a: a, ch: m.chapters.map(Number) }); });
    var rows = (game.cascade && game.cascade.rows) || [];
    (L.systems.length ? L.systems : rows.map(function (x, i) { return { key: 'sys' + (i + 1), name: x.name, v: '', row: x.name, tasks: [], urgent: [] }; })).forEach(function (s) {
      var v = sharedVar(game, s.v), i = v && !v.personal ? initOf(v) : undefined, u = conds(s.urgent);
      if (!lightKey(s.key)) return;
      r.sys.push({ id: lightKey(s.key), name: String(s.name || s.row || s.key).slice(0, 40), k: v && !v.personal ? 'var:' + s.v : '', i: i === undefined || i === '' ? null : termValue(i), row: s.row,
        t: s.tasks.map(function (id) { return byId(game.tasks || [], id); }).filter(Boolean).map(tn).map(function (t) { return lightTask(game, t); }),
        u: u.length === s.urgent.length ? u : [] });
    });
    if (L.total.by && lightKey(L.total.key)) {
      var tv = sharedVar(game, L.total.v);
      r.total = { id: lightKey(L.total.key), by: L.total.by };
      if (L.total.by === 'var') { if (tv && !tv.personal) { r.total.k = 'var:' + L.total.v; r.total.i = num(initOf(tv)); r.total.max = L.total.max; } else delete r.total; }
      if (L.total.by === 'tasks') r.total.t = (game.tasks || []).map(tn).filter(function (t) { return !t.opt; }).map(function (t) { return { d: done(t), a: t.chapter, b: taskLast(t) }; });
    }
    r.n = n;
    return r;
  }
  /* задание — для центра: o — ключ «открыто», need — без него закрыто, p — после каких, d — ключи «выполнено», a…b — главы */
  function lightTask(game, t) {
    function done(q) { return q.mode === 'each' ? taskCands(game, q).map(function (id) { return taskKey(q.id, id); }) : [taskKey(q.id)]; }
    return { o: 'taskopen:' + t.id, need: !!t.open, p: t.after.map(function (id) { return byId(game.tasks || [], id); }).filter(function (q) { return q && q.id !== t.id; }).map(tn).map(done), d: done(t), a: t.chapter, b: taskLast(t) };
  }
  /* С3-5: вопросы ассистенту с телефона — отвечает вслух программа «Свет» (docs/06, 2е). game.assist: on — строка в СВЗ у игроков; name —
     как он подписан; hint — что написано над полем; from — с какой главы (0 — и до начала); max — знаков в вопросе; pause — секунд между
     вопросами одного игрока; hush — моменты света, на которых он молчит (вопросы ждут у центра); text — показывать ответ и буквами;
     С3-7: turn — не говорить разом с терминалом (объявление ждёт его, он — объявление); duck — до скольких процентов становится тише
     музыка терминала, пока он говорит (100 — не трогать).
     С4-2: know — центр рассказывает «Свету» об игре (assistKnow): закрыто всё, что не открыто здесь; said — сколько минут помнить
     объявления терминала; pctWork, pctRepair, pctBroken — на сколько процентов система «работает», если исправна, если в этой главе с ней
     ещё есть дела, если сломана; сломанная теряет pctDrop за десять минут, но не ниже pctMin.
     room — что в комнате, когда игрок с телефона спросил о своём задании (ответ — только ему): light — лента горит, как при речи,
     roomSec секунд, без звука; say — звучит roomSay; none — ничего. Мастер меняет посреди игры — ключ центра asroom {how}. */
  function normAssist(x) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    x.on = x.on === true; x.name = String(x.name || 'АССИСТЕНТ'); x.hint = String(x.hint || ''); x.from = Math.max(0, Math.floor(+x.from) || 0);
    x.max = Math.max(20, Math.min(400, Math.round(+x.max) || 200)); x.pause = x.pause == null || x.pause === '' ? 30 : Math.max(0, Math.min(3600, Math.round(+x.pause) || 0));
    x.hush = (Array.isArray(x.hush) ? x.hush : []).map(lightKey).filter(function (k, i, l) { return k && l.indexOf(k) === i; }); x.text = x.text !== false;
    x.turn = x.turn !== false; x.duck = x.duck == null || x.duck === '' ? 30 : Math.max(0, Math.min(100, Math.round(+x.duck) || 0));
    x.know = x.know !== false; x.said = numOr(x.said, 10, 0, 60);
    x.pctWork = Math.round(numOr(x.pctWork, 100, 0, 100)); x.pctRepair = Math.round(numOr(x.pctRepair, 60, 0, 100)); x.pctBroken = Math.round(numOr(x.pctBroken, 30, 0, 100));
    x.pctDrop = numOr(x.pctDrop, 5, 0, 100); x.pctMin = Math.round(numOr(x.pctMin, 5, 0, 100));
    x.room = x.room === 'say' || x.room === 'none' ? x.room : 'light'; x.roomSay = String(x.roomSay == null ? 'Ответ — на экране.' : x.roomSay); x.roomSec = Math.round(numOr(x.roomSec, 7, 1, 30));
    return x;
  }
  var ASSIST_ROOM = [['light', 'только лента: горит, как при речи, без звука'], ['say', 'звучит фраза'], ['none', 'ничего']];
  function assistRule(game) {
    var A = normAssist(game.assist), r;
    if (!A.on) return null;
    r = { id: 'assist', on: 'assist', emit: [], max: A.max, pause: A.pause, hush: A.hush, turn: A.turn, room: A.room, roomSay: A.roomSay, roomSec: A.roomSec };
    if (A.know) {
      var L = game.light && game.light.moments ? game.light : normLight(game.light), fix = {};
      L.systems.forEach(function (s) { if (lightKey(s.key) && String(s.fix || '').trim()) fix[lightKey(s.key)] = String(s.fix).trim().slice(0, 600); });
      r.know = { pct: [A.pctWork, A.pctRepair, A.pctBroken, A.pctDrop, A.pctMin], said: A.said * 60000, ch: (game.chapters || []).map(function (c) { return String(c.name || '').slice(0, 80); }), fix: fix,
        tasks: (game.tasks || []).filter(function (t) { return assistTask(game, t); }).map(tn).map(function (t) { var o = lightTask(game, t); o.id = t.id; o.name = t.title.slice(0, 120); o.text = taskStep(t.text); return o; }) };
    }
    return r;
  }
  /* С4-2: что ассистенту можно знать об игре прямо сейчас — только это и уходит «Свету» ({t: 'know'}; docs/06, 2е). r — assistRule, lr —
     lightRule. То же считает центр (SgAsk.java, know) — менять в обоих местах, сверяет tests/ask-test.mjs. Сломана с какого времени — orcsys. */
  function assistKnow(r, lr, st, now) {
    st = st || {};
    var K = r && r.know, c = st.chapter, n = (c && c.n) || 1, out = {}, sum = 0, cnt = 0, al = st.alarm, cy = st.termcycle, at = st.orcsys || {};
    if (!K) return null;
    function closed(l) { var k = 0; l.forEach(function (x) { var v = st[x]; if (v && (v.st === 'done' || v.st === 'drop')) k++; }); return l.length ? k / l.length : 1; }
    if (c) { out.ch = n; out.chapter = K.ch[n - 1] || ''; }
    if (cy && num(cy.v) > 0) out.cycle = num(cy.v);
    if (al && al.on === true) out.alarm = { title: String(al.title || '').slice(0, 120), at: num(al.at) };
    var G = lightNow(lr, st, now).gauges;
    out.sys = (lr ? lr.sys : []).filter(function (s) { return G[s.id]; }).map(function (s) {
      var g = G[s.id], o = { id: s.id, name: s.name, s: g.s, u: !!g.u };
      if (g.s === 'closed') return o;
      o.pct = g.s === 'work' ? K.pct[0] : g.s === 'repair' ? K.pct[1] : Math.max(Math.min(K.pct[4], K.pct[2]), Math.floor(K.pct[2] - K.pct[3] * Math.max(0, now - (num(at[s.id]) || now)) / 600000));
      sum += o.pct; cnt++;
      if (g.s !== 'work' && K.fix[s.id]) o.fix = K.fix[s.id];
      return o;
    });
    if (cnt) out.ship = Math.floor(sum / cnt + 0.5);
    out.tasks = !c ? [] : K.tasks.filter(function (t) { return n >= t.a && n <= t.b && ((st[t.o] && st[t.o].late) || ((!t.need || st[t.o]) && t.p.every(function (l) { return closed(l) > 0; }))) && closed(t.d) < 1; })
      .map(function (t) { return { id: t.id, name: t.name, text: t.text }; });
    out.said = ((st.termsaid && Array.isArray(st.termsaid.list)) ? st.termsaid.list : []).filter(function (x) { return x && x.t && num(x.at) > now - K.said && num(x.at) <= now + 5000; }).slice(-5).map(function (x) { return { text: String(x.t).slice(0, 400), at: num(x.at) }; });
    return out;
  }
  /* С4-2: вопрос игрока — о своём задании? Тогда отвечает его телефон, а не «Свет». Названа другая должность или система — нет. */
  function assistOwn(game, acc, text) {
    var t = ' ' + voiceNorm(text) + ' ', stem = function (w) { return w.length > 4 ? w.slice(0, -1) : w; };
    if ((game.accounts || []).some(function (a) { return a.id !== acc && voiceNorm(a.name || '').split(' ').some(function (w) { return w.length > 2 && t.indexOf(' ' + stem(w)) >= 0; }); })) return false;
    if (/ делать (с|со|если|когда|при|чтобы|из) /.test(t) || / (почин|ремонт|отремонт|слом)/.test(t)) return false;
    return / (что|чего) (же |бы |мне |нам |сейчас |теперь |дальше |тут |там |ли |нужно |надо |требуется |от меня |я |должен |должна )*(делать|сделать|требуется|должен|должна|поделать) /.test(t) ||
      / что (мне |от меня |я )(сейчас |теперь |дальше )*(нужно|надо|требуется|должен|должна|делать) /.test(t) || / (чем|куда) (же |бы |мне |сейчас |теперь |дальше )*(заняться|идти|пойти|сходить) /.test(t) ||
      / (мое|мои|мое|моего|моем|моих|какое|какие|есть|напомни|напомните|покажи|дай|дайте|скажи|следующее|текущее|новое|личное|личные) ([а-я]+ ){0,3}(задани|поручени)/.test(t) || / (задани|поручени)[а-я]* (для меня|мне|у меня|мое|мои) /.test(t) || / (у меня|мне) ([а-я]+ ){0,2}(задани|поручени|дел[ао]? )/.test(t);
  }
  function assistOpen(game, chapter) { var A = game && game.assist; return !!(A && A.on && (+chapter || 0) >= (A.from || 0)); }
  function lightNow(r, st, now) {
    var out = { chapter: '', on: [], scene: '', gauges: {} };
    st = st || {};
    if (!r) return out;
    function put(k) { if (k && out.on.indexOf(k) < 0) out.on.push(k); }
    function yes(l) { return l.every(function (w) { return centerTest(st[w.k] === undefined || st[w.k] === null ? w.i : st[w.k], w.op, w.v); }); }
    function closed(l) { var c = 0; l.forEach(function (k) { var v = st[k]; if (v && (v.st === 'done' || v.st === 'drop')) c++; }); return l.length ? c / l.length : 1; }
    var c = st.chapter || null, n = (c && c.n) || 1, iv = st.inter, al = st.alarm, tr = st.trip, ca = st.cascade, run = !!(ca && ca.on === true && !ca.end), inter = !!(c && iv && iv.n === n && st['interdone:' + n] !== true);
    var fin = !!(st.final && st.final.st !== 'wait');   // «ожидание решения» — ещё не финал (П-182)
    out.chapter = fin && r.fin ? r.fin : !c ? r.pro || r.base[0] || '' : inter && r.inter ? r.inter : r.base[n - 1] || 'ch' + n;
    r.when.forEach(function (m) { if ((!m.ch.length || m.ch.indexOf(n) >= 0) && yes(m.a)) put(m.key); });
    if (al && al.on === true) put(r.al[al.id] !== undefined ? r.al[al.id] : r.alarm);
    if (run) put(r.casc);
    if (tr && tr.st === 'on') put(r.trip);
    if (c && !fin && !inter && st['daydone:' + n] === true && r.pause.indexOf(n) >= 0) put(r.eve);
    Object.keys(st).sort().forEach(function (k) { var v = st[k]; if (k.indexOf('light:') === 0 && v && (!v.until || v.until > now)) put(lightKey(k.slice(6))); });
    var sc = st.lightscene; out.scene = sc ? lightKey(sc.key) : '';
    var all = 0, good = 0;
    r.sys.forEach(function (s) {
      var g = null, v = s.k ? (st[s.k] === undefined || st[s.k] === null ? s.i : st[s.k]) : null;
      if (run && s.row && Array.isArray(ca.bad)) { var bad = ca.bad.indexOf(s.row) >= 0; g = { s: bad ? 'broken' : 'work', u: bad }; }
      else if (s.k) {
        var x = v === true ? 2 : num(v);
        g = { s: x <= 0 ? 'closed' : x < 2 ? 'broken' : 'work', u: false };
        if (g.s === 'broken' && s.u.length && yes(s.u)) g.u = true;
        if (g.s === 'work' && c && s.t.some(function (t) { return n >= t.a && n <= t.b && ((st[t.o] && st[t.o].late) || ((!t.need || st[t.o]) && t.p.every(function (l) { return closed(l) > 0; }))) && closed(t.d) < 1; })) g.s = 'repair';
      }
      if (!g) return;
      g.name = s.name; out.gauges[s.id] = g; all++; if (g.s === 'work' || g.s === 'repair') good++;
    });
    var T = r.total, v2 = -1;
    if (T && T.by === 'systems') { if (all) v2 = 100 * good / all; }
    else if (T && T.by === 'var') v2 = 100 * num(st[T.k] === undefined || st[T.k] === null ? T.i : st[T.k]) / T.max;
    else if (T && T.by === 'tasks') { var q = T.t.filter(function (t) { return n >= t.a && n <= t.b; }); if (q.length) v2 = 100 * q.reduce(function (a, t) { return a + closed(t.d); }, 0) / q.length; }
    if (T && v2 >= 0) out.gauges[T.id] = { v: Math.max(0, Math.min(100, Math.floor(v2 + 0.5))) };
    return out;
  }
  /* сравнение, как у центра (SgCenter.test): числа — числами, остальное — текстом */
  function centerTest(v, op, w) {
    function n(x) { if (typeof x === 'number') return x; if (typeof x !== 'string' || !/^\s*[-+]?(\d+([.,]\d*)?|[.,]\d+)\s*$/.test(x)) return null; return Number(x.trim().replace(',', '.')); }
    var x = n(v), y = n(w);
    if (x !== null && y !== null) return op === '>' ? x > y : op === '>=' ? x >= y : op === '<' ? x < y : op === '<=' ? x <= y : op === '!=' ? x !== y : x === y;
    var a = v == null ? '' : String(v).trim().toLowerCase(), b = w == null ? '' : String(w).trim().toLowerCase();
    return op === '!=' ? a !== b : op === '=' || !op ? a === b : false;
  }
  /* П67 (К13; 06, 367, 884): речь по кускам — src/player/speech.js; sec — сколько звучит кусок (самый длинный), spread — разнос, с */
  function normSpeech(x) {
    x = x && typeof x === 'object' ? x : {};
    x.id = x.id || uid('sp'); x.name = String(x.name || 'Речь'); x.files = Array.isArray(x.files) ? x.files.filter(Boolean) : [];
    x.sec = +x.sec > 0 ? +x.sec : 5; x.spread = x.spread == null || x.spread === '' ? 2 : Math.max(0, +x.spread || 0);
    return x;
  }
  /* одинаковый на всех телефонах «случайный» порядок: зерно — время начала */
  function seeded(n) { var a = (Math.floor(+n || 1) % 2147483646) + 1; return function () { a = a * 16807 % 2147483647; return (a - 1) / 2147483646; }; }
  function speechPlan(game, x, at, st) {
    var rnd = seeded(at), who = shuffle(game.accounts.filter(function (a) { return !a.tester && !(st || {})['auto:' + a.id]; }).map(function (a) { return a.id; }).sort(), rnd), t = +at + 2000;
    if (!who.length) return [];
    return x.files.map(function (f, i) { var q = { i: i, file: f, acc: who[i % who.length], at: Math.round(t) }; t += (x.sec + rnd() * x.spread) * 1000; return q; });
  }
  /* П67 (888): журнал игры — текст для мастера и данные для разбора. all — {персонаж: [{t, c, k, i, x}]} */
  function gameLog(game, all, st, d) {
    var ch0 = {}, L = [game.title || 'СИГНАЛЫ', ''], old = {}, keeps = (d && d.keeps) || {};
    // ЦУ-3: d — выгрузка центра: телефон не ответил — его журнал из копии у центра (keep.js); общий ход игры — события, правила, действия мастера
    all = Object.assign({}, all);
    game.accounts.forEach(function (a) { var k = keeps[a.id], jr = k && k.data && k.data.jr; if (!all[a.id] && Array.isArray(jr) && jr.length) { all[a.id] = jr; old[a.id] = +k.at || 0; } });
    Object.keys(all).forEach(function (a) { all[a].forEach(function (e) { if (!ch0[e.c] || e.t < ch0[e.c]) ch0[e.c] = e.t; }); });
    function nm(e) { if (e.i === 'assist') return '«' + ((game.assist || {}).name || 'ассистент') + '»'; var b = byId(game.blocks, e.i) || byId(game.tasks || [], e.i) || byId(game.res || [], e.i) || byId(game.games || [], e.i) || byId(game.rooms || [], e.i); return b ? '«' + (b.title || b.name || e.i) + '»' : e.i || ''; }
    function hm(ms) { var m = Math.max(0, Math.round(ms / 60000)); return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }
    // начало глав знает центр; всё до начала главы 1 — «До начала» (пролог)
    var at1 = +(((d && d.evs) || {})['@1'] || {}).at || 0;
    Object.keys((d && d.evs) || {}).forEach(function (k) { if (k.charAt(0) === '@' && +d.evs[k].at) ch0[+k.slice(1)] = +d.evs[k].at; });
    var cs = Object.keys(ch0).map(Number).sort(function (x, y) { return x - y; });
    function chOf(t) { var c = 0; cs.forEach(function (x) { if (ch0[x] <= t + 5000) c = x; }); return c; }
    if (d) L = L.concat(gameCourse(game, st, d, chOf, function (t, c) { return c ? hm(t - ch0[c]) : '—'; }), ['']);
    game.accounts.forEach(function (a) {
      var l = all[a.id];
      if (a.tester && !l) return;
      L.push('=== ' + (a.name || a.id) + (!l ? ' — телефон не ответил' : old[a.id] ? ' — телефон не ответил, запись центра' + (chOf(old[a.id]) ? ' до ' + hm(old[a.id] - ch0[chOf(old[a.id])]) + ' главы ' + chOf(old[a.id]) : '') : '') + ' ===');
      var c = 0, open = {}, read = {};
      (l || []).forEach(function (e) {
        var pro = at1 && e.c === 1 && e.t < at1 - 5000, cc = pro ? -1 : e.c;
        if (cc !== c) { c = cc; L.push(pro ? 'До начала' : 'Глава ' + c); }
        if (e.k === 'глава') return;
        var ex = '';
        if (e.k === 'открыл') open[e.i] = e.t;
        if (e.k === 'прочёл') { read[e.i] = 1; if (open[e.i]) ex = ' (' + Math.max(1, Math.round((e.t - open[e.i]) / 60000)) + ' мин)'; }
        L.push('  ' + (pro ? '—' : hm(e.t - ch0[e.c])) + '  ' + e.k + ' ' + nm(e) + ex + (e.x != null ? ' — ' + e.x : ''));
      });
      var left = Object.keys(open).filter(function (id) { var b = byId(game.blocks, id); return b && b.story && !read[id]; });
      if (left.length) L.push('  Открыл, но не дочитал: ' + left.map(function (id) { return nm({ i: id }); }).join(', '));
      L.push('');
    });
    var seen = {};
    Object.keys(all).forEach(function (a) { all[a].forEach(function (e) { if (e.i) seen[e.i] = 1; }); });
    var miss = game.blocks.filter(function (b) { return b.story && !seen[b.id]; }).map(function (b) { return '«' + b.title + '»'; }), tm = (game.tasks || []).filter(function (t) { return !Object.keys(all).some(function (a) { return all[a].some(function (e) { return e.k === 'выполнил' && e.i === t.id; }); }); }).map(function (t) { return '«' + t.title + '»'; });
    L.push('=== Чего не увидел никто ===', '  Файлы: ' + (miss.join(', ') || 'всё открыто'), '  Задания не выполнены: ' + (tm.join(', ') || 'все выполнены'));
    return { text: L.join('\r\n'), data: { v: 1, title: game.title || '', chapters: ch0, accounts: game.accounts.map(function (a) { return { id: a.id, name: a.name }; }), events: all, state: st || {} } };
  }
  /* ЦУ-3: общий ход игры по часам глав: события (из журнала центра), правила по часам и по переменным, что делал мастер */
  function gameCourse(game, st, d, chOf, clock) {
    var F = flow(game, st, { ev: d.evs || {}, fired: d.fired || {} }, 0), out = [], items = [], c = -1;
    (d.log || []).forEach(function (m) { if (m && m.kind === 'event' && m.body && m.body.name && m.body.name !== 'speech-piece') items.push({ t: +m.at || 0, s: F.name('ev', m.body.name) + (m.body.hand ? ' (вручную)' : '') }); });
    (game.rules || []).forEach(function (r) { var t = +(d.fired || {})[r.id] || 0; if (t && r.on !== 'event' && r.on !== 'every' && F.seen(r)) items.push({ t: t, s: F.name('rule', r.id) }); });
    (d.acts || []).forEach(function (a) { if (a && a.n) items.push({ t: +a.at || 0, s: 'МАСТЕР' + (a.by && /^Ноутбук/.test(a.by.name || '') ? ' (ноутбук)' : '') + ': ' + a.n }); });
    out.push('=== Ход игры ===');
    items.sort(function (x, y) { return x.t - y.t; }).forEach(function (x, i) {
      var p = items[i - 1], n = chOf(x.t);
      if (p && p.s === x.s && x.t - p.t < 60000) return;
      if (n !== c) { c = n; out.push(n > 0 ? 'Глава ' + n : 'До начала'); }
      out.push('  ' + clock(x.t, n) + '  ' + x.s.charAt(0).toUpperCase() + x.s.slice(1));
    });
    if (!items.length) out.push('  Событий у центра нет.');
    return out;
  }
  /* П66 (К12-в; 06, 412, 799): Рекреация — src/player/rest.js */
  function normRest(r) {
    r = r && typeof r === 'object' ? r : {};
    function n(k, d, lo) { r[k] = r[k] == null || r[k] === '' || !isFinite(+r[k]) ? d : Math.max(lo, +r[k]); }
    r.on = !!r.on; r.name = String(r.name || 'РЕКРЕАЦИЯ'); n('min', 10, 0.1); n('perCh', 2, 1); n('gapMin', 60, 0);
    ['code', 'text', 'startText', 'earlyText', 'enoughText'].forEach(function (k) { r[k] = String(r[k] || ''); });
    r.music = (Array.isArray(r.music) ? r.music : []).map(function (m) { m = m && typeof m === 'object' ? m : {}; m.id = m.id || uid('rm'); ['code', 'file', 'title'].forEach(function (k) { m[k] = String(m[k] || ''); }); return m; });
    return r;
  }
  /* психотест — src/player/psy.js; ответ: short — у ведущего, long — у опрашиваемого, par — «шкала: очки» через запятую */
  function normPsy(t) {
    t = t && typeof t === 'object' ? t : {};
    t.id = t.id || uid('ps'); t.title = String(t.title || 'Тест'); t.by = String(t.by || ''); t.who = Array.isArray(t.who) ? t.who : []; t.ch = Math.max(1, parseInt(t.ch, 10) || 1);
    t.flashSec = +t.flashSec > 0 ? +t.flashSec : 3; t.result = String(t.result || ''); t.doneActions = Array.isArray(t.doneActions) ? t.doneActions : [];
    t.steps = (Array.isArray(t.steps) ? t.steps : []).map(function (q) {
      q = q && typeof q === 'object' ? q : {}; ['q', 'pic', 'flash'].forEach(function (k) { q[k] = String(q[k] || ''); });
      q.a = (Array.isArray(q.a) ? q.a : []).slice(0, 2); while (q.a.length < 2) q.a.push({});
      q.a = q.a.map(function (a) { a = a && typeof a === 'object' ? a : {}; ['short', 'long', 'par'].forEach(function (k) { a[k] = String(a[k] || ''); }); a.stop = !!a.stop; return a; });
      return q;
    });
    return t;
  }
  function psyPars(s) { return wordList(s).map(function (x) { var i = x.lastIndexOf(':'); return { name: (i < 0 ? x : x.slice(0, i)).trim(), v: i < 0 ? 1 : +x.slice(i + 1) || 0 }; }).filter(function (x) { return x.name; }); }
  /* шкалы: набрано из возможного, % */
  function psyScore(t, picks) {
    var sum = {}, max = {}, out = [];
    t.steps.forEach(function (q, i) {
      var best = {};
      q.a.forEach(function (a, j) { psyPars(a.par).forEach(function (p) { best[p.name] = Math.max(best[p.name] || 0, p.v); if (picks[i] === j) sum[p.name] = (sum[p.name] || 0) + p.v; }); });
      Object.keys(best).forEach(function (k) { max[k] = (max[k] || 0) + best[k]; });
    });
    Object.keys(max).forEach(function (k) { if (max[k] > 0) out.push({ name: k, pct: Math.max(0, Math.min(100, Math.round(100 * (sum[k] || 0) / max[k]))) }); });
    return out;
  }
  /* П68 (К12-г; 06, 695, 734–742, 803, 836, 870): планшеты — src/player/tablet.js.
     game.tablets: fixers — кто чинит: way 'solder' (инструмент с перегревом coolMin мин) | 'act' (скан кода «действием») | 'talk'
     («допрос»: talkN разных фраз phrases за talkSec с, между ними talkGap с, не вышло — снова через againSec с; sounds — «реакции»),
     n — сколько планшетов может починить (0 — сколько угодно); autoMin — сам чинится через столько минут после последнего файла.
     block.tablet: fix — кто может починить этот (пусто — любой из fixers); steps — что раскрывает текст: {file | task, min} — прочтённый
     файл, выполненное задание, min — засчитать в эту минуту главы и так; пусто — сюжетные файлы владельца той же главы выше по
     списку; at — минута главы, раньше которой целиком не откроется (и к которой чинится сам); fixActions — после ремонта. */
  var TABLET_WAYS = [['solder', 'инструментом (потом перегрев)'], ['act', 'действием (скан кода)'], ['talk', '«допросом» — фразы вслух']];
  function normTablets(t) {
    t = t && typeof t === 'object' ? t : {};
    t.coolMin = numOr(t.coolMin, 10, 0, 1440); t.autoMin = numOr(t.autoMin, 10, 0, 1440);
    t.talkN = Math.round(numOr(t.talkN, 3, 1, 50)); t.talkSec = numOr(t.talkSec, 120, 5, 3600); t.talkGap = numOr(t.talkGap, 10, 0, 600); t.againSec = numOr(t.againSec, 60, 0, 3600);
    t.phrases = String(t.phrases || '');
    t.sounds = (Array.isArray(t.sounds) ? t.sounds : []).filter(function (f) { return typeof f === 'string' && f; });
    t.fixers = (Array.isArray(t.fixers) ? t.fixers : []).filter(function (f) { return f && typeof f === 'object'; }).map(function (f) {
      f.acc = String(f.acc || ''); f.way = TABLET_WAYS.some(function (w) { return w[0] === f.way; }) ? f.way : 'act'; f.n = Math.round(numOr(f.n, 0, 0, 99)); return f;
    });
    return t;
  }
  function normTablet(t) {
    if (!t || typeof t !== 'object' || t.on === false) return null;
    t.on = true;
    t.fix = Array.isArray(t.fix) ? t.fix : [];
    t.steps = (Array.isArray(t.steps) ? t.steps : []).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { file: String(x.file || ''), task: x.file ? '' : String(x.task || ''), min: Math.max(0, +x.min || 0) }; });
    t.at = Math.max(0, +t.at || 0);
    t.fixActions = Array.isArray(t.fixActions) ? t.fixActions : [];
    return t;
  }
  function tabletKey(acc, id) { return 'tablet:' + acc + ':' + id; }
  function tabletCode(acc, id) { return norm('SGTAB:' + acc + ':' + id); }
  /* чей планшет показан кодом: {acc, b} */
  function tabletByCode(game, raw) {
    var k = norm(raw), r = null;
    if (k.indexOf('SGTAB:') !== 0) return null;
    game.blocks.forEach(function (b) { if (b.tablet && !r) game.accounts.forEach(function (a) { if (!r && tabletCode(a.id, b.id) === k) r = { acc: a.id, b: b }; }); });
    return r;
  }
  /* сколько планшетов починил персонаж (st — состояние центра) */
  function tabletUsed(st, acc) { return Object.keys(st || {}).filter(function (k) { return k.indexOf('tablet:') === 0 && st[k] && st[k].by === acc; }).length; }
  /* кто может починить планшет владельца: [{acc, way, n, left}]; left — сколько ещё может (-1 — сколько угодно) */
  function tabletFixers(game, b, owner, st) {
    var t = game.tablets || normTablets(null), only = (b.tablet && b.tablet.fix) || [];
    return t.fixers.filter(function (f) { return f.acc && f.acc !== owner && (!only.length || only.indexOf(f.acc) >= 0) && byId(game.accounts, f.acc); })
      .map(function (f) { return { acc: f.acc, way: f.way, n: f.n, left: f.n ? Math.max(0, f.n - tabletUsed(st, f.acc)) : -1 }; });
  }
  function tabletSteps(game, b, acc) {
    var own = ((b.tablet && b.tablet.steps) || []).filter(function (x) { return x.file ? x.file !== b.id && byId(game.blocks, x.file) : byId(game.tasks || [], x.task); });
    if (own.length) return own;
    var ch = fileChapter(game, b);
    return game.blocks.slice(0, Math.max(0, game.blocks.indexOf(b))).filter(function (x) {
      return x.story && !x.mOf && !x.tablet && !x.opt && x.chapter !== 0 && fileOwn(game, x, acc) && fileChapter(game, x) === ch;
    }).map(function (x) { return { file: x.id, task: '', min: 0 }; });
  }
  /* Сколько раскрыто: o — {read: {блок: время}, st — состояние центра, min — минута главы, past — глава прошла}.
     share — доля букв (после ремонта): от 10 до 70 %, целиком — только full: файлы прочитаны все, задания — выполнены или их время вышло. */
  var TAB_MIN = 0.1, TAB_MAX = 0.7;
  function tabletStat(game, b, acc, o) {
    var t = b.tablet, l = tabletSteps(game, b, acc), done = 0, files = 0, tasks = 0, last = 0, due = !t.at || o.min >= t.at;
    l.forEach(function (x) {
      var stub = x.min > 0 && o.min >= x.min, late = t.at > 0 && due, ok;
      if (x.file) { ok = !!o.read[x.file]; if (ok) last = Math.max(last, +o.read[x.file] || 0); else files++; }
      else { ok = taskDoneFor(game, x.task, o.st || {}, acc) || stub || late; if (!ok) tasks++; }
      if (ok || stub) done++;
    });
    var p = l.length ? done / l.length : t.at ? Math.min(1, o.min / t.at) : 1;
    return { total: l.length, done: done, files: files, tasks: tasks, last: last, due: due, share: Math.round((TAB_MIN + (TAB_MAX - TAB_MIN) * p) * 100) / 100, full: !!o.past || (!files && !tasks && due) };
  }
  /* Текст планшета: раскрытые буквы — сначала первые в словах, потом случайные; чем больше доля, тем больше букв, раскрытые не прячутся;
     остальные — меняющиеся 0 и 1 и сбойные знаки (tick — номер кадра). */
  function tabletText(text, share, seed, tick) {
    var ch = String(text || '').split(''), L = /[0-9A-Za-z\u00c0-\u024f\u0400-\u04ff]/, r = rng(seed), first = [], rest = [];
    ch.forEach(function (c, i) { if (L.test(c)) (i && L.test(ch[i - 1]) ? rest : first).push([r(), i]); });
    function by(a, b) { return a[0] - b[0]; }
    var order = first.sort(by).concat(rest.sort(by)), n = Math.round(order.length * share), g = rng(seed + ':' + (tick || 0));
    order.slice(n).forEach(function (x) { var q = g(); ch[x[1]] = q < 0.46 ? '0' : q < 0.92 ? '1' : GARB[Math.floor((q - 0.92) / 0.08 * GARB.length) % GARB.length]; });
    return ch.join('');
  }
  /* П65 (К12-б; 06, 546, 591, 621–623): кража — src/player/theft.js. Числа — по главам: «1, 3» — в главе 1 и дальше; минуты */
  function normTheft(t) {
    t = t && typeof t === 'object' ? t : {};
    t.on = !!t.on; t.boss = String(t.boss || ''); t.noTexts = String(t.noTexts || '');
    t.detectMin = nums(t.detectMin, [1, 3]); t.falseMin = nums(t.falseMin, [3, 5]); t.blockMin = nums(t.blockMin, [6, 10]); t.usedMin = nums(t.usedMin, [10, 15]); t.noiseMin = nums(t.noiseMin, [0.5, 2]);
    t.moreMin = +t.moreMin > 0 ? +t.moreMin : 3; t.shameCh = Math.max(1, parseInt(t.shameCh, 10) || 2);
    t.except = t.except && typeof t.except === 'object' && !Array.isArray(t.except) ? t.except : {};
    return t;
  }
  /* багаж: находки по порядку — первая, которая подходит персонажу и главе; n — сколько всего отдаст коробка */
  function normBag(b) {
    b = b && typeof b === 'object' ? b : {};
    b.id = b.id || uid('bg'); b.name = String(b.name || 'Багаж'); ['code', 'owner', 'text'].forEach(function (k) { b[k] = String(b[k] || ''); });
    b.ch = Math.max(1, parseInt(b.ch, 10) || 1); b.n = Math.max(0, b.n == null || b.n === '' ? 4 : parseInt(b.n, 10) || 0);
    b.items = (Array.isArray(b.items) ? b.items : []).map(function (x) { x = x && typeof x === 'object' ? x : {}; x.id = x.id || uid('bi'); x.who = Array.isArray(x.who) ? x.who : []; x.ch = Math.max(1, parseInt(x.ch, 10) || 1); x.text = String(x.text || ''); x.actions = Array.isArray(x.actions) ? x.actions : []; return x; });
    return b;
  }
  /* экспедиция — src/player/trip.js */
  function normTrip(t) {
    t = t && typeof t === 'object' ? t : {};
    t.id = t.id || uid('tr'); t.name = String(t.name || 'Экспедиция'); ['code', 'text', 'wrongText', 'line'].forEach(function (k) { t[k] = String(t[k] || ''); });
    t.who = Array.isArray(t.who) ? t.who : [];
    ['startActions', 'wrongActions', 'doneActions'].forEach(function (k) { t[k] = Array.isArray(t[k]) ? t[k] : []; });
    t.points = (Array.isArray(t.points) ? t.points : []).map(function (p) { p = p && typeof p === 'object' ? p : {}; p.id = p.id || uid('tp'); ['code', 'title', 'text'].forEach(function (k) { p[k] = String(p[k] || ''); }); p.who = Array.isArray(p.who) ? p.who : []; p.need = Math.max(1, parseInt(p.need, 10) || 1); p.opt = !!p.opt; p.actions = Array.isArray(p.actions) ? p.actions : []; return p; });
    return t;
  }
  /* П64 (К12-а; 06, 187, 418, 863): потасовка, выстрел и сцена — ход в src/player/duel.js. goneImg — заставка, *Audio — записи жертвы;
     fallInfo, fallSynth — блоки, которые остаются у остальных; doseLeft — сколько доз остаётся на всех (-1 — не трогать) */
  function normDuel(d) {
    d = d && typeof d === 'object' ? d : {};
    function n(k, def, lo) { d[k] = d[k] == null || d[k] === '' || !isFinite(+d[k]) ? def : Math.max(lo, +d[k]); }
    d.on = !!d.on; d.scene = d.scene !== false;
    n('pickSec', 5, 1); n('restSec', 15, 1); n('lives', 2, 1); n('maxDraw', 10, 1); n('minPick', 2, 1); n('fallMin', 13, 0); n('goneSec', 60, 0); n('deadMin', 4, 0); n('backSec', 60, 0); n('doseLeft', 5, -1);
    ['cheat', 'goneImg', 'fallAudio', 'deadAudio', 'fallInfo', 'fallSynth', 'backColor'].forEach(function (k) { d[k] = String(d[k] || ''); });
    d.fallBy = d.fallBy && typeof d.fallBy === 'object' && !Array.isArray(d.fallBy) ? d.fallBy : {};   // В3 (245, 679): своя запись у каждого — {персонаж: файл}
    return d;
  }
  function shuffle(l, rnd) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor((rnd || Math.random)() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  function duelPairs(list) { var l = shuffle(list), p = []; while (l.length > 1) p.push([l.pop(), l.pop()]); return { pairs: p, free: l[0] || '' }; }
  var BEATS = { r: 's', s: 'p', p: 'r' };
  /* ход пары y: ca, cb — выборы; o: {cheat, final, lives, maxDraw}. В финале части 1 и 3 (по счёту проигранных) мошенник проигрывает */
  function duelTurn(y, ca, cb, o) {
    var r = Object.assign({}, y), part = y.la + y.lb;
    if (o.final && (part === 0 || part === 2)) { if (o.cheat === y.a) ca = BEATS[cb]; else if (o.cheat === y.b) cb = BEATS[ca]; }
    var w = ca === cb ? '-' : BEATS[ca] === cb ? y.a : y.b;
    r.res = { ca: ca, cb: cb, w: w }; r.t = y.t + 1;
    if (w === '-') { r.dr = y.dr + 1; if (r.dr > o.maxDraw) r.win = '-'; }
    else { r.dr = 0; if (w === y.a) r.lb++; else r.la++; if (r.la >= o.lives) r.win = y.b; else if (r.lb >= o.lives) r.win = y.a; }
    return r;
  }
  /* 187: отметил себя — в себя; отметил мошенника — в него; иначе — случайно */
  function duelVictim(list, by, cheat, rnd) { return list.indexOf(by) >= 0 ? by : cheat && list.indexOf(cheat) >= 0 ? cheat : list[Math.floor((rnd == null ? Math.random() : rnd) * list.length)]; }
  /* 863: после сцены на всех — total доз: сначала сохраняются вещества не из шкафчика, потом — из него; не хватает — остаток в шкафчике.
     По одной на персонажа, тем, у кого нет зависимости от этого вещества; жертве — нет. Вещество с отметкой keep не трогается. */
  function doseReset(game, vals, total, victim, rnd) {
    var acts = [], left = total, accs = shuffle(game.accounts.filter(function (a) { return !a.tester && a.id !== victim; }).map(function (a) { return a.id; }), rnd), main = game.cabinet && game.cabinet.on ? game.cabinet.res : '', busy = {};
    function cnt(r, id) { return Math.max(0, Math.floor(+varValue(game, vals, r.var, id) || 0)); }
    var list = (game.res || []).filter(function (r) { return !r.keep && r.var; }).sort(function (a, b) { return (a.id === main ? 1 : 0) - (b.id === main ? 1 : 0); });
    list.forEach(function (r) {
      var have = game.accounts.reduce(function (s, a) { return s + cnt(r, a.id); }, 0), n = Math.min(have, left), who = {};
      left -= n;
      var ok = accs.filter(function (id) { return !(game.deps || []).some(function (d) { return d.acc === id && d.res.indexOf(r.id) >= 0; }); });
      if (!ok.length) ok = accs;
      for (var i = 0; i < n && ok.length; i++) { ok.sort(function (a, b) { return (busy[a] || 0) - (busy[b] || 0); }); var id = ok[0]; busy[id] = (busy[id] || 0) + 1; who[id] = (who[id] || 0) + 1; }
      game.accounts.forEach(function (a) { if (cnt(r, a.id) !== (who[a.id] || 0)) acts.push({ type: 'term', name: r.var, op: '=', value: who[a.id] || 0, accs: [a.id] }); });
    });
    if (main && game.cabinet.var) acts.push({ type: 'term', name: game.cabinet.var, op: '=', value: Math.max(0, left) });
    return acts;
  }
  function normBox(b) { b = b && typeof b === 'object' ? b : {}; b.id = b.id || uid('bx'); b.name = String(b.name || 'Ящик'); b.code = String(b.code || ''); b.text = String(b.text || ''); b.var = String(b.var || ''); b.res = String(b.res || ''); return b; }
  function normCabinet(c) {
    c = c && typeof c === 'object' ? c : {};
    c.on = !!c.on; c.name = String(c.name || 'Шкафчик');
    ['code', 'res', 'var', 'medic', 'text', 'stealGame'].forEach(function (k) { c[k] = String(c[k] || ''); });
    c.breakActions = Array.isArray(c.breakActions) ? c.breakActions : [];
    return c;
  }
  function cabinetOf(game, code) { var c = game.cabinet; return c && c.on && c.code && norm(c.code) === norm(code) ? c : null; }
  function boxOf(game, code) { var k = norm(code); return k ? (game.boxes || []).filter(function (b) { return b.code && norm(b.code) === k; })[0] || null : null; }
  /* ---------- П57 (К5; 06, 347, 411, 423, 621, 864, 874): отсеки ----------
     game.rooms: {id, name, code — QR отсека (физический и на терминале), status — с начала игры, byCh {глава: статус} — не раньше
     этой главы, unknownText, lockedText, text — что видно, если у отсека нет своих кодов, owner — чья каюта, breakActions — «да» на
     «Проникнуть?»}. Статус у центра: room:<id> = {st, at, ch}; действие «Отсек». Коды с room — QR отсека и точек интереса в нём:
     roomSt — при каком статусе действует ('' — открыт и лучше; из подходящих берётся с самым высоким; locked, unknown — пока
     закрыт: например, ремонт двери). sheet: N — красный лист: до главы N к ответу — «данные повреждены»; скан пишет центру
     sheet:<id кода> = {at, ch, st: 'bad' | 'true'}. trap — ловушка: использовали, не осмотрев этот QR в этой главе, — trapText и
     trapActions вместо ответа (один раз); trapAny — любым прибором, и «осмотреть» (В1; 864 — глава 3); trapWho — для кого. */
  var ROOM_ST = [['unknown', 'неизвестен'], ['locked', 'заблокирован'], ['open', 'открыт'], ['better', 'улучшен'], ['truth', 'правда']];
  function roomRank(st) { for (var i = 0; i < ROOM_ST.length; i++) if (ROOM_ST[i][0] === st) return i; return 2; }
  function normRoom(r) {
    r = r && typeof r === 'object' ? r : {};
    r.id = r.id || uid('rm');
    r.name = String(r.name || 'Отсек'); r.code = String(r.code || '');
    r.status = ROOM_ST.some(function (x) { return x[0] === r.status; }) ? r.status : 'open';
    r.byCh = r.byCh && typeof r.byCh === 'object' && !Array.isArray(r.byCh) ? r.byCh : {};
    ['unknownText', 'lockedText', 'text', 'owner', 'note'].forEach(function (k) { r[k] = String(r[k] || ''); });
    r.breakActions = Array.isArray(r.breakActions) ? r.breakActions : [];
    return r;
  }
  /* статус отсека: у центра (room:<id>) или из пакета; byCh — если его глава позже, чем решение центра */
  function roomStatus(room, st, chapter) {
    var v = (st || {})['room:' + room.id], cur = (v && v.st) || room.status || 'open', at = v ? +v.ch || (st.chapter && +v.at >= +st.chapter.at ? +st.chapter.n : 1) : 0, best = 0, by = room.byCh || {};
    Object.keys(by).forEach(function (k) { if (by[k] && +k > at && +k > best && +k <= (chapter || 1)) best = +k; });
    return best ? by[best] : cur;
  }
  function roomMap(game, st, chapter) { var o = {}; (game.rooms || []).forEach(function (r) { o[r.id] = roomStatus(r, st, chapter); }); return o; }
  function roomOfCode(game, code) {
    var c = norm(code);
    return (game.rooms || []).filter(function (r) { return r.code && norm(r.code) === c; })[0] ||
      byId(game.rooms || [], ((game.codes || []).filter(function (k) { return k.room && k.code && norm(k.code) === c; })[0] || {}).room) || null;
  }
  /* действует ли код отсека при статусе cur; -1 — нет, иначе — насколько подходит (выше — важнее) */
  function roomFit(code, cur) {
    if (!code.room) return 0;
    var want = roomRank(code.roomSt || 'open'), now = roomRank(cur);
    return now < 2 ? (code.roomSt && want === now ? 0 : -1) : want >= 2 && want <= now ? want : -1;
  }
  /* П55 (К4-б, К4-в; 06, 177, 184, 415 (3), 864; Т82-2 а): предмет ИНВ (прибор, apps[]): desc — описание по «?»; voice — голосовая
     команда без имени (говорят «<имя персонажа> <команда>»: accounts[].call, пусто — имя); gone — израсходован (uses) — пропадает
     из ИНВ; key — ключевой: передать нельзя; give — можно передать: скан бейджа получателя → «Отдать?»; price {var, n} — просит
     взамен n личной переменной (дозы) получателя: у него есть — обмен, нет — даром. Название QR для игрока — codes[].qrName:
     чужой QR у прибора — «только для: …». Три основных — game.tools {look, use, spec: {desc, voice}}. */
  function normItem(a) {
    a.desc = String(a.desc || ''); a.voice = String(a.voice || '').trim();
    a.gone = !!a.gone; a.key = !!a.key; a.give = !!a.give && !a.key;
    var p = a.price && typeof a.price === 'object' ? a.price : {};
    a.price = { var: String(p.var || ''), n: Math.max(1, Math.round(+p.n) || 1) };
    return a;
  }
  function baseInfo(game, id) { var x = ((game && game.tools) || {})[id] || {}; return { desc: String(x.desc || ''), voice: String(x.voice || '').trim() }; }
  /* названия QR, на которые у прибора есть ответ для этого персонажа в этой главе */
  function fitFor(game, app, state) {
    var out = [];
    (game.codes || []).forEach(function (c) {
      var q = String(c.qrName || '').trim();
      if (c.app !== app || !q || out.indexOf(q) >= 0 || (state.chapter || 1) < (c.chapter || 1)) return;
      if (pickVariant(c, state) || allowed(c.who, state.account)) out.push(q);
    });
    return out;
  }
  /* П56 (К4-г; 06, 175, 251): имена в конструкторе — СК-<номер персонажа>-<глава>-<название> у приборов (0 — общий), К-<глава>-<название> у QR */
  function toolTag(game, a) {
    var w = (a.who || []).length === 1 ? byId(game.accounts || [], a.who[0]) : null;
    return 'СК-' + ((w && w.num) || '0') + '-' + (a.chapter || 1) + '-' + String(a.name || '?').toLowerCase().replace(/\s+/g, '_');
  }
  function qrTag(c) { return 'К-' + (c.chapter || 1) + '-' + String(c.qrName || c.note || c.code || '?').toLowerCase().replace(/\s+/g, '_'); }
  /* все QR пакета, на которые отвечают приборы и основные предметы: [{code, tag, items: [код]}] */
  function qrTable(game) {
    var by = {}, out = [];
    (game.codes || []).forEach(function (c) {
      if (!c.app || !c.code) return;
      var k = norm(c.code);
      if (!by[k]) out.push(by[k] = { code: c.code, tag: qrTag(c), items: [] });
      by[k].items.push(c);
      if (c.qrName) by[k].tag = qrTag(c);
    });
    return out;
  }
  /* голосовая команда предмета: «<имя> <команда>» */
  /* П73 (06, 541 (10)): фраза, которая снимает сбой; {роль} — имя персонажа */
  function glitchSay(g, acc) { return voiceNorm(String(g.say || '').replace(/\{роль\}/gi, (acc && (acc.call || acc.name0 || acc.name)) || '')); }
  function toolPhrase(game, acc, voice) { voice = String(voice || '').trim(); return voice && acc ? voiceNorm((acc.call || acc.name0 || acc.name || '') + ' ' + voice) : ''; }
  /* ---------- П54 (К7; 06, 199, 206, 244, 351, 859, 868, 887, 933, 938): ход главы ----------
     Глава: limit — минут до конца дня (0 — без предела): центр сам пишет daylimit:<глава> = {at} и daydone:<глава> = true (мастер
     — «Перемотать к пределу»); невыполненное закрывается, как в конце главы (кроме того, что открылось после). pause — день
     завершён (daydone: предел, все нажали или мастер) → пауза до следующей главы: плашка (texts.pauseLine), серый вид, окно
     endTitle / endText; таймеры «от начала главы» и «каждые N минут» у центра стоят. inter — интерлюдия после главы: начинает
     мастер (inter = {n, at}): экран, темы (общие topics и свои who[персонаж]), через btnMin мин — кнопка (interready:<персонаж>
     = {n, at}); нажали все (кроме авторежима) или прошло autoMin мин — interdone:<глава> = true (правило «интерлюдия окончена»),
     dark — экран чёрный до новой главы. screen — экран главы на весь телефон (white, black, red, blue или свой цвет; '' —
     окно, как раньше), sub — вторая строка. wipe — в начале этой главы стереть переписку и системные события. reboot — в начале
     предложить цвет на 60 с (не выбрал — цвет главы). */
  var SCREENS = [['', 'окно, как обычно'], ['white', 'белый'], ['black', 'чёрный'], ['red', 'красный'], ['blue', 'синий']];
  var SCREEN_HEX = { white: '#f4f4f0', black: '#000000', red: '#b3121d', blue: '#0d2a6b' };
  function normInter(x) {
    x = x && typeof x === 'object' ? x : {};
    function mins(v, d) { v = +v; return isFinite(v) && v >= 0 ? v : d; }
    var who = {};
    Object.keys(x.who && typeof x.who === 'object' ? x.who : {}).forEach(function (k) { if (Array.isArray(x.who[k])) who[k] = x.who[k].map(String).filter(function (s) { return s.trim(); }); });
    return { on: !!x.on, title: String(x.title || ''), sub: String(x.sub || ''), screen: x.screen == null ? 'black' : String(x.screen),
      topics: (Array.isArray(x.topics) ? x.topics : []).map(String).filter(function (s) { return s.trim(); }), who: who,
      btnMin: mins(x.btnMin == null || x.btnMin === '' ? 10 : x.btnMin, 10), autoMin: mins(x.autoMin == null || x.autoMin === '' ? 25 : x.autoMin, 25), dark: x.dark == null || !!x.dark };
  }
  function normFlow(c, i, n) {
    c.limit = Math.max(0, +c.limit || 0);
    c.pause = c.pause == null ? i < n - 1 : !!c.pause;
    c.endTitle = String(c.endTitle || ''); c.endText = String(c.endText || '');
    c.screen = String(c.screen || ''); c.sub = String(c.sub || '');
    c.wipe = c.wipe == null ? i > 0 : !!c.wipe;
    c.reboot = !!c.reboot;
    c.light = lightKey(c.light);   // С3-2: момент света (пусто — ch и номер)
    c.inter = normInter(c.inter);
    return c;
  }
  /* глава n с умолчаниями (пакет без normalize — 14, ошибка 24) */
  function chapterFlow(game, n) {
    var l = (game && game.chapters) || [], c = l[(n || 1) - 1];
    return c ? normFlow(Object.assign({}, c), n - 1, l.length) : normFlow({ pause: false, wipe: false }, 0, 1);
  }
  function screenColor(v) {
    var bg = SCREEN_HEX[v] || hexOk(v);
    if (!bg) return null;
    var c = rgbOf(bg);
    return { bg: bg, text: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 110 || v === 'red' ? '#000000' : '#ffffff' };   // 687: на белом и красном — чёрный
  }
  function dayPaused(game, st, n) { return !!(st && st['daydone:' + (n || 1)]) && chapterFlow(game, n).pause; }
  function interNow(st, n) { var v = (st || {}).inter; return v && v.n === (n || 1) && !(st || {})['interdone:' + v.n] ? v : null; }
  function interDark(game, st, n) { return !!(st || {})['interdone:' + (n || 1)] && chapterFlow(game, n).inter.dark; }
  function interTopics(game, n, acc) { var x = chapterFlow(game, n).inter; return (x.who[acc] || []).concat(x.topics); }
  function interWaiting(game, st, n) {
    return accIds(game).filter(function (id) { var v = (st || {})['interready:' + id]; return !taskAuto(st, id) && !(v && v.n === (n || 1)); });
  }
  /* невыполненное на пределе главы: как в конце главы, но открывшееся после предела (вечернее) не трогать */
  function taskLimitKeys(game, st, chapter) {
    var ch = chapter || 1, l = (st || {})['daylimit:' + ch], end, out = {};
    if (!l) return out;
    end = taskEndKeys(game, st, ch + 1);
    (game.tasks || []).forEach(function (t) {
      var o = st['taskopen:' + t.id];
      if (o ? +o.at > +l.at : tn(t).opt && !taskIsOpen(game, t, st, '')) return;   // «необязательное», которое не открылось, — может прийти вечером
      Object.keys(end).forEach(function (k) { if (k === 'task:' + t.id || k.indexOf('task:' + t.id + '@') === 0) out[k] = end[k]; });
    });
    return out;
  }
  /* имена по главам: рабочая копия игры — a.name меняется на месте (исходное — a.name0) */
  function applyNames(game, n) {
    (game.accounts || []).forEach(function (a) {
      var o = a.names || {}, best = 0;
      if (a.name0 == null && !Object.keys(o).length) return;
      if (a.name0 == null) a.name0 = a.name;
      Object.keys(o).forEach(function (k) { if (+k > best && +k <= (n || 1) && String(o[k]).trim()) best = +k; });
      a.name = best ? String(o[best]).trim() : a.name0;
    });
  }
  /* авторежим: предлагать после ask мин неподвижности телефона (933), включать самому — после self мин (868); 0 — нет */
  function awayCfg(game) {
    var x = (game && game.away) || {};
    function m(v, d) { v = v === '' || v == null ? d : +v; return isFinite(v) && v >= 0 ? v : d; }
    return { ask: m(x.ask, 15), self: m(x.self, 20) };
  }
  function normTask(t) {
    t.id = t.id || uid('t');
    t.title = String(t.title || 'Задание');
    t.text = String(t.text || '');
    t.reward = String(t.reward || '');
    t.note = String(t.note || '');
    t.chapter = Math.max(1, parseInt(t.chapter, 10) || 1);
    t.who = Array.isArray(t.who) ? t.who : [];
    t.mode = TASK_MODES.some(function (x) { return x[0] === t.mode; }) ? t.mode : 'one';
    t.view = TASK_VIEWS.some(function (x) { return x[0] === t.view; }) ? t.view : 'open';
    t.after = Array.isArray(t.after) ? t.after.filter(function (x) { return typeof x === 'string' && x; }) : [];
    t.open = t.open === 'min' ? 'manual' : TASK_OPEN.some(function (x) { return x[0] === t.open; }) ? t.open : '';
    t.openEvent = String(t.openEvent || '');
    t.openMin = Math.max(0, +t.openMin || 0);
    t.doneEvent = String(t.doneEvent || '');
    t.actions = Array.isArray(t.actions) ? t.actions : [];
    t.asgBy = t.asgBy === 'master' ? 'master' : '';
    t.picks = Math.max(1, Math.min(8, parseInt(t.picks, 10) || 1));
    t.infKind = TASK_INF.some(function (x) { return x[0] === t.infKind; }) ? t.infKind : 'task';
    // П49 (Т80-1 а, Т81-21 б): «при перекосе — только нижним» — у любого вида: «одному» — кандидаты только из «нижних»,
    // «вместе» и «каждому» — задание видят только «нижние» из «Кто» (снимок нижних — taskskew:<id>, пишет первый телефон в сети)
    t.low = !!t.low;
    // П49 (Т81-8 в; 06, 924): действия при получении задания — выполняет телефон исполнителя один раз, когда задание пришло
    // ему в «Текущие» (выдать прибор-сканер «Дебаты», открыть файл и т. п.)
    t.getActions = Array.isArray(t.getActions) ? t.getActions : [];
    // П50 (К6-в; 06, 817 (3), 920; Т79-3 а): в конце главы невыполненное — self «само» (выполнено, с наградой: есть сюжетный
    // итог) или drop «снимается» (без награды: идеологические, мини-события, тайники, чужие каюты)
    t.endMode = t.endMode === 'drop' ? 'drop' : 'self';
    // П51 (Т83-16 а), П52 (06, 938): «необязательно» — пока не открылось, не держит «конец дня»; открылось — держит
    t.opt = !!t.opt;
    // П59 (К9; 06, 928; Т83-22 а): осмотр — прибор examApp, бейджи examWho (пусто — все персонажи); отсканированы все — выполнено
    normPerf(t);   // П60 (К8)
    t.examApp = String(t.examApp || '');
    t.examWho = Array.isArray(t.examWho) ? t.examWho : [];
    // П52 (Т84-18 б, Т85-14 б): «действует до главы» N — не выполнено к концу своей главы: продолжается с того же места до конца
    // главы N (0 или не больше своей — как обычное)
    t.till = Math.max(0, parseInt(t.till, 10) || 0);
    // П51 (К6-г; 06, 537, 620, 927): особое (идеологическое) задание — награды по game.ideo
    t.ideo = !!t.ideo;
    t.orc = t.orc === 'all' || t.orc === 'secret' ? t.orc : '';   // С4-2: что о нём можно ассистенту (SG.assistTask, SG.taskSecret)
    return t;
  }
  /* С4-2: о тайном задании ассистент и на телефон исполнителю не говорит, как оно называется: отмечено «тайное», а без отметки —
     «тёмное» и то, у которого закрыт сам текст */
  function taskSecret(t) { t = tn(t); return t.orc === 'secret' || (!t.orc && (t.perf === 'dark' || t.view === 'closed' || t.view === 'hideTask')); }
  /* С4-2: можно ли вслух, всем: только отмеченное «можно всем», и только общее — не на одного, не тайное, не особое, с открытым текстом */
  function assistTask(game, t) { t = tn(t); return t.orc === 'all' && !t.ideo && t.perf !== 'dark' && (t.view === 'open' || t.view === 'hideReward') && taskCands(game, t).length > 1; }
  /* С чего начать — первое предложение задания, где что-то велят («Возьмите…»), и следующее, если коротко; нет такого — первое */
  function taskStep(text, max) {
    var l = (String(text || '').replace(/[*_~`#>]/g, '').replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*[»")]*\s*/g) || []).map(function (x) { return x.trim(); }).filter(Boolean), i = 0, out;
    l.some(function (x, k) { if (!/(^|[\s«(])[а-яё]{2,}(йте|ите|ьте)(сь)?(?![а-яё])/i.test(x)) return false; i = k; return true; });
    out = l[i] || '';
    if (l[i + 1] && (out + ' ' + l[i + 1]).length <= (max || 160)) out += ' ' + l[i + 1];
    return out.length > 300 ? out.slice(0, 299).replace(/\s+\S*$/, '') + '…' : out;
  }
  /* П51 (К6-г; 06, 537, 620, 927; Т83-23 б): особые (идеологические) задания — tasks[].ideo.
     П52 (Т85-2 б, Т85-15 а): награда — у самого задания (его действия; у действия rnd — «случайное одно из отмеченных»);
     thanks — «Благодарность», одна на игру: {on, task, chapter, title, text}: task — задание, за которое она даётся (особо
     важное; выполнено в любой главе); не выбрано — первому, кто выполнил особое задание главы chapter, а если в ней никто —
     следующей (Т84-18 б).
     first / restText / rest — прежние награды по счёту персонажа (П51): в старом пакете действуют, в новом не нужны. */
  function normIdeo(x) {
    x = x && typeof x === 'object' ? x : {};
    var th = x.thanks && typeof x.thanks === 'object' ? x.thanks : {};
    return {
      first: (Array.isArray(x.first) ? x.first : []).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
        return { id: r.id || uid('if'), who: Array.isArray(r.who) ? r.who : [], text: String(r.text || ''), actions: Array.isArray(r.actions) ? r.actions : [] };
      }),
      restText: String(x.restText || ''), rest: Array.isArray(x.rest) ? x.rest : [],
      thanks: { on: !!th.on, task: String(th.task || ''), chapter: Math.max(1, parseInt(th.chapter, 10) || 1), title: String(th.title || ''), text: String(th.text || '') }
    };
  }
  var TASK_END = [['self', 'само — выполнено, с наградой (есть сюжетный итог)'], ['drop', 'снимается — без награды (нет сюжетного итога)']];
  /* П47 (14, ошибка 24): задание из пакета без SG.normalize (Twine, «+ Добавить», проверки) — читать через копию с умолчаниями */
  function tn(t) { return t && Array.isArray(t.who) && Array.isArray(t.after) && Array.isArray(t.actions) && t.mode && t.view && t.chapter && t.picks && t.infKind && t.endMode ? t : normTask(Object.assign({}, t)); }
  function taskKey(id, acc) { return 'task:' + id + (acc ? '@' + acc : ''); }
  function taskCands(game, t) {
    t = tn(t);
    var ids = accIds(game);
    return t.who.length ? t.who.filter(function (id) { return ids.indexOf(id) >= 0; }) : ids;
  }
  /* П52: последняя глава задания («действует до главы») и живёт ли оно в этой главе */
  function taskLast(t) { return Math.max(t.chapter, +t.till || 0); }
  function taskIn(t, chapter) { return (chapter || 1) >= t.chapter && (chapter || 1) <= taskLast(t); }
  function isDone(v) { return !!(v && v.st === 'done'); }
  /* П50 (К6-в): снято в конце главы (drop) — закрыто, но не выполнено: игроку не видно, для «после заданий» — как выполнено */
  function isGone(v) { return !!(v && v.st === 'drop'); }
  function isClosed(v) { return isDone(v) || isGone(v); }
  /* выполнено ли задание (для «после заданий»): у each — у этого персонажа, если он среди «кто», иначе — у кого-нибудь */
  function taskDoneFor(game, id, st, accId) {
    var t = byId(game.tasks || [], id);
    if (!t) return true;
    t = tn(t);
    if (t.mode !== 'each') return isClosed(st[taskKey(id)]);
    if (accId && allowed(t.who, accId)) return isClosed(st[taskKey(id, accId)]);
    var pre = taskKey(id) + '@';
    return Object.keys(st).some(function (k) { return k.indexOf(pre) === 0 && isClosed(st[k]); });
  }
  function taskIsOpen(game, t, st, accId) {
    t = tn(t);
    var o = st['taskopen:' + t.id];
    if (o && o.late) return true;   // «не позже» — открыто, что бы ни было
    if (t.open && !o) return false;
    return t.after.every(function (id) { return id === t.id || taskDoneFor(game, id, st, accId); });
  }
  /* исполнители задания one: назначенные (П48: picks — несколько), или все кандидаты, если их не больше picks; [] — ждёт назначения */
  function taskAssignees(game, t, st) {
    t = tn(t);
    if (t.mode !== 'one') return [];
    var v = (st || {})['taskasg:' + t.id];
    if (v && Array.isArray(v.accs) && v.accs.length) return v.accs.slice();
    if (v && v.acc) return [v.acc];
    var c = taskCands(game, t), low = t.low ? taskLowList(game, t, st, t.chapter) : null;
    if (low) c = c.filter(function (id) { return low.indexOf(id) >= 0; });
    return c.length && c.length <= t.picks ? c : [];
  }
  /* исполнитель задания one (первый назначенный); '' — ждёт назначения */
  function taskAssignee(game, t, st) { return taskAssignees(game, t, st)[0] || ''; }
  /* что видит персонаж: '' — не видит; now — «Текущие»; wait — «Ждут назначения»; done — «Выполненное» */
  function taskStatus(game, t, accId, st, chapter) {
    st = st || {};
    t = tn(t);
    if (!accId || !allowed(t.who, accId)) return '';
    var d = st[taskKey(t.id, t.mode === 'each' ? accId : '')];
    var A = taskAssignees(game, t, st);
    if (isDone(d)) { var by1 = A.length ? A : d.acc ? [d.acc] : []; return t.mode === 'one' && by1.length && by1.indexOf(accId) < 0 ? '' : 'done'; }
    if (isGone(d)) return '';
    if (!taskIn(t, chapter) || !taskIsOpen(game, t, st, accId)) return '';
    var low = taskLowList(game, t, st, chapter);
    if (t.mode === 'one') return !A.length ? (low && low.indexOf(accId) < 0 || taskRefused(st, t, accId) || dayEnded(st, accId, chapter) ? '' : 'wait') :
      A.indexOf(accId) >= 0 ? (taskOffered(game, t, st, accId) ? 'offer' : 'now') : '';
    if (low && low.indexOf(accId) < 0) return '';
    return 'now';
  }
  /* кто выдаёт награду, если выполнено не с телефона исполнителя (пульт, правило): назначенный / первый кандидат / свой у each */
  function taskRewarder(game, t, st, key) {
    t = tn(t);
    if (t.mode === 'each') return key.split('@')[1] || '';
    var v = st[key];
    if (v && v.acc) return v.acc;
    return taskAssignee(game, t, st) || taskCands(game, t)[0] || '';
  }
  /* П52 (Т85-6 а): действия награды: без пометки rnd — все, из отмеченных rnd — одно случайное; co — только «всем участникам» */
  function taskReward(t, co, rnd) {
    var acts = (t.actions || []).filter(function (a) { return a && (!co || a.co) && !isShare(t, a); });
    var pool = acts.filter(function (a) { return a.rnd; }), one = pool.length ? pool[Math.min(pool.length - 1, Math.floor((rnd == null ? Math.random() : rnd) * pool.length))] : null;
    return acts.filter(function (a) { return !a.rnd || a === one; });
  }
  /* П53 (06, 944, 946 (1); Т87-8 а): действия награды, которые делят между участниками, — раздачу считает один телефон (выдающий
     награду) и пишет центру taskshare:<ключ задания> = {at, acts: {персонаж: [номера действий]}}:
     cmp 'min' — одному, у кого меньше личной переменной cmpVar (поровну — исполнителю), 'max' — остальным;
     rnd + co — «случайное» всем участникам: каждому одно, без повторов (участников больше, чем действий, — по второму кругу).
     Участники: исполнитель, остальные назначенные или «вместе», напарник (taskmate:<id> — чей бейдж отсканирован прибором,
     который выдало это задание: 922, 924). У «каждому своё» участник один — делить нечего. */
  function isShare(t, a) { return !!a && t.mode !== 'each' && (a.cmp === 'min' || a.cmp === 'max' || !!(a.rnd && a.co)); }
  function taskPeople(game, t, st, key) {
    t = tn(t);
    var v = (st || {})[key] || {}, mate = (st || {})['taskmate:' + t.id], l = [v.acc || taskRewarder(game, t, st, key)].concat(taskParts(game, t, st), mate && mate.acc ? [mate.acc] : []);
    return l.filter(function (id, i) { return id && l.indexOf(id) === i && accIds(game).indexOf(id) >= 0; });
  }
  function taskShare(game, t, st, key, vars, rand) {
    t = tn(t);
    var A = t.actions || [], out = {}, any = false, P = taskPeople(game, t, st, key), pool = [], deck = [];
    if (!P.length) return null;
    function give(acc, i) { (out[acc] = out[acc] || []).push(i); any = true; }
    A.forEach(function (a, i) {
      if (!isShare(t, a)) return;
      if (a.cmp !== 'min' && a.cmp !== 'max') { pool.push(i); return; }
      var low = P[0];
      P.forEach(function (id) { if (num(varValue(game, vars || {}, a.cmpVar, id)) < num(varValue(game, vars || {}, a.cmpVar, low))) low = id; });
      if (a.cmp === 'min') give(low, i); else P.forEach(function (id) { if (id !== low) give(id, i); });
    });
    if (pool.length) P.forEach(function (id) {
      if (!deck.length) deck = pool.slice();
      give(id, deck.splice(Math.min(deck.length - 1, Math.floor((rand || Math.random)() * deck.length)), 1)[0]);
    });
    return any ? out : null;
  }
  /* показ: текст и награда скрыты серой плашкой до назначения / выполнения (352, 417) */
  function taskShown(t, status) {
    t = tn(t);
    var asg = status === 'now' || status === 'done';
    return { text: !((t.view === 'hideTask' || t.view === 'closed') && !asg), reward: !((t.view === 'hideReward' || t.view === 'closed') && status !== 'done') };
  }
  /* П48 (Т78-4 в): участники задания — «вместе»: все кандидаты; «одному» с несколькими назначенными — назначенные */
  function taskParts(game, t, st) {
    t = tn(t);
    if (t.mode === 'team') { var low = taskLowList(game, t, st, t.chapter); return taskCands(game, t).filter(function (id) { return !low || low.indexOf(id) >= 0; }); }
    return t.mode === 'one' ? taskAssignees(game, t, st) : [];
  }
  /* П48: общее задание (влияние и запрос назначающему): «одному», не только мастер, кандидатов больше, чем назначить */
  function taskShared(game, t) { t = tn(t); return t.mode === 'one' && t.asgBy !== 'master' && taskCands(game, t).length > t.picks; }
  /* П48 (348, 349, 595, 599; Т72-33 а, Т72-34 а): влияние за главу — из назначений (taskasg) общих заданий главы.
     → { pts: {acc: очки}, top: [ids], bottom: [ids], total, share (доля верхних, %), skew } */
  function taskInfluence(game, st, chapter) {
    var cfg = infCfg(game), pts = {}, boss = game.taskBoss || '';
    st = st || {};
    accIds(game).forEach(function (id) { pts[id] = 0; });
    (game.tasks || []).map(tn).forEach(function (t) {
      if (t.chapter !== (chapter || 1) || !taskShared(game, t)) return;
      var v = st['taskasg:' + t.id];
      if (!v) return;
      var n = cfg[t.infKind] != null ? cfg[t.infKind] : 1;
      (Array.isArray(v.accs) && v.accs.length ? v.accs : v.acc ? [v.acc] : []).forEach(function (id) { if (id in pts) pts[id] += n; });
    });
    var th = st.thanks;   // П51 (Т72-33 а): «Благодарность» — в главе, за которую дана
    if (th && th.acc in pts && (+th.ch || ideoCfg(game).thanks.chapter) === (chapter || 1)) pts[th.acc] += cfg.thanks;   // П52: ch — глава, когда получил
    var side = accIds(game).filter(function (id) { return id !== boss; });
    var ord = side.slice().sort(function (a, b) { return pts[b] - pts[a] || side.indexOf(a) - side.indexOf(b); });
    var top = ord.filter(function (id) { return pts[id] > 0; }).slice(0, cfg.top);
    var bottom = side.filter(function (id) { return top.indexOf(id) < 0; });
    var total = side.reduce(function (s, id) { return s + pts[id]; }, 0);
    var tsum = top.reduce(function (s, id) { return s + pts[id]; }, 0);
    var share = total ? Math.round(tsum * 100 / total) : 0;
    return { pts: pts, top: top, bottom: bottom, total: total, share: share, skew: total >= cfg.min && share > cfg.share && bottom.length > 0 };
  }
  function ideoCfg(game) { return normIdeo(game && game.ideo); }
  /* награда за первое особое задание этого персонажа: своя строка, иначе — общая (пустое «Кто») */
  function ideoFirst(game, acc) {
    var l = ideoCfg(game).first;
    return l.filter(function (r) { return r.who.indexOf(acc) >= 0; })[0] || l.filter(function (r) { return !r.who.length; })[0] || null;
  }
  /* кому положена награда за выполненное особое задание: участники; каждому своё — владельцу ключа */
  function ideoWho(game, t, st, key) {
    t = tn(t);
    if (t.mode === 'each') return [key.split('@')[1] || ''];
    var v = st[key] || {}, l = taskParts(game, t, st);
    return v.acc && l.indexOf(v.acc) < 0 ? l.concat([v.acc]) : l;
  }
  /* «Благодарность» (927): кто сам выполнил задание thanks.task (П52, Т85-15 а); задание не выбрано — первый, кто сам выполнил
     особое задание главы N, никто — следующих глав (Т84-18 б). Заглушка, конец главы и авторежим — не в счёт; null — ещё
     никто или выключено */
  function thanksWinner(game, st) {
    var th = ideoCfg(game).thanks, best = null;
    if (!th.on) return null;
    st = st || {};
    (game.tasks || []).map(tn).forEach(function (t) {
      if (th.task ? t.id !== th.task : !t.ideo || t.chapter < th.chapter) return;
      taskKeysOf(game, t, st, true).forEach(function (o) {
        var v = st[o.key];
        if (!isDone(v) || v.by === 'stub' || v.by === 'end' || v.by === 'day' || v.by === 'auto') return;
        var acc = v.acc || o.acc || taskAssignee(game, t, st);
        if (acc && !taskAuto(st, acc) && (!best || (+v.at || 0) < best.at)) best = { acc: acc, task: t.id, title: t.title, at: +v.at || 0 };
      });
    });
    return best;
  }
  /* П49 (Т80-1 а, Т81-21 б): «при перекосе — только нижним». Снимок taskskew:<id> = {on, low: [ids], at} — какие «нижние»
     были, когда задание открылось (пишет первый телефон в сети); пока снимка нет — по нынешнему влиянию главы задания.
     → список «нижних» из «Кто» (сужать) или null (перекоса нет, галочки нет или нижних среди «Кто» нет — не сужать) */
  function taskLowList(game, t, st, chapter) {
    t = tn(t);
    if (!t.low) return null;
    var snap = (st || {})['taskskew:' + t.id], low;
    if (snap && typeof snap === 'object') { if (!snap.on) return null; low = Array.isArray(snap.low) ? snap.low : []; }
    else { var inf = taskInfluence(game, st, chapter || t.chapter); if (!inf.skew) return null; low = inf.bottom; }
    var c = taskCands(game, t).filter(function (id) { return low.indexOf(id) >= 0; });
    return c.length ? c : null;
  }
  /* П49 (Т80-1 а, Т81-20 б): признак перекоса для правил центра — skew (да / нет) и skew@<персонаж> ('low' / 'top' / '');
     телефоны пишут центру, когда значение изменилось (правило срабатывает, когда условие стало верным) */
  function taskSkewKeys(game, st, chapter) {
    var inf = taskInfluence(game, st, chapter), o = { skew: inf.skew };
    accIds(game).forEach(function (id) { o['skew@' + id] = !inf.skew ? '' : inf.top.indexOf(id) >= 0 ? 'top' : inf.bottom.indexOf(id) >= 0 ? 'low' : ''; });
    return o;
  }
  /* П49 (Т80-3 б): «в сети» — телефон персонажа давал знать о себе (here:<персонаж> = время центра) не больше 60 с назад */
  var HERE_MS = 60000;
  function taskOnline(st, acc, now) { var v = (st || {})['here:' + acc]; return typeof v === 'number' && now - v <= HERE_MS; }
  /* сколько у персонажа текущих заданий главы (595: кандидаты — сначала менее занятые и кому меньше читать) — П50 (Т82-10):
     плюс оставшееся чтение сюжетных файлов (busy:<персонаж> = минут, пишет его телефон) в заданиях: read мин = одно задание */
  function taskLoad(game, st, chapter, acc) {
    var n = (game.tasks || []).filter(function (t) { var k = taskStatus(game, t, acc, st, chapter); return k === 'now' || k === 'offer'; }).length;
    var b = +((st || {})['busy:' + acc]) || 0;
    return n + (b > 0 ? b / infCfg(game).read : 0);
  }
  /* ---------- П50 (К6-в; 06, 350, 530, 600, 604, 634, 748, 817 (3), 861, 919…921; Т72-37…40 а, Т72-44 б; Т79-1…4 а) ----------
     «Все дела сделаны»: телефон персонажа пишет idle:<персонаж> = {ch, at}, когда у него idle мин нет заданий и непрочитанных
     сюжетных файлов. После этого общее задание главы, которое ему дали назначающий или система (taskasg by boss / auto,
     время назначения не раньше idle), приходит с выбором «принять / отказаться» (статус offer): принял — taskans:<id>@<персонаж>
     = {ok: true, at}; отказался — его телефон передаёт задание другому (система, без него: taskasg.no — отказавшиеся), без
     последствий (634). Авторежим (604; Т72-44 б — игрокам не видно): auto:<персонаж> = true (пульт) — его задания выполняются
     сразу, как назначены (пишет любой телефон в сети), в выборе кандидатов его нет. Заглушки: «не позже» открыло задание
     (taskopen late) — незакрытые задания из его «после» (и их «после») выполняются заглушкой (by stub, как обычное — 600, 921);
     в конце главы (мастер перешёл к следующей — Т79-4 а) невыполненное прошлой главы — «само» или «снимается» (endMode; 920).
     П51 (06, 930; Т83-4 а, Т83-7 в, Т83-8, Т83-16 а): условие одно. Персонаж свободен, когда закрыты ВСЕ его задания главы
     (dayTasks: личные, «вместе» и «каждому», где он участник, общие — только назначенные ему; и те, что ещё не открылись) и
     прочитаны ВСЕ его сюжетные файлы (dayFiles: и ещё не пришедшие файлы главы); «необязательно» (opt) не держит. Свободен idle
     мин (не было в главе ничего — сразу) — idle:<персонаж>, окно «все дела сделаны» и строка «конец дня» вместе. Пока не нажал —
     общие задания с выбором; нет ответа wait мин — отказ (пишет любой телефон в сети); нажал (dayend:<персонаж> = {ch, at}) —
     общие ему не приходят. Отказались все — запрос назначающему заново, уже без выбора (taskasg.again); все кандидаты
     завершили день — задание снимается (drop, by none). Нажали все (кроме авторежима) — daydone:<глава> = true. */
  function taskAuto(st, acc) { return !!((st || {})['auto:' + acc]); }
  function taskRefused(st, t, acc) { var v = (st || {})['taskasg:' + t.id]; return !!(v && Array.isArray(v.no) && v.no.indexOf(acc) >= 0); }
  function taskOffered(game, t, st, acc) {
    t = tn(t); st = st || {};
    if (t.mode !== 'one' || !taskShared(game, t)) return false;
    var v = st['taskasg:' + t.id], idle = st['idle:' + acc], ans = st['taskans:' + t.id + '@' + acc];
    if (v && (v.again || (Array.isArray(v.yes) && v.yes.indexOf(acc) >= 0))) return false;   // П51: повторный запрос — без выбора; принял раньше
    if (!v || (v.by !== 'boss' && v.by !== 'auto') || !idle || !taskIn(t, idle.ch) || !(+v.at >= +idle.at)) return false;
    return !(ans && ans.ok && +ans.at >= +v.at);
  }
  /* ключи задания и кому они: each — у каждого кандидата свой, иначе — один (исполнитель или первый по выбору системы) */
  function taskKeysOf(game, t, st, noAcc) {
    t = tn(t);
    if (t.mode === 'each') return taskCands(game, t).map(function (id) { return { key: taskKey(t.id, id), acc: id }; });
    if (noAcc) return [{ key: taskKey(t.id), acc: '' }];
    var a = taskAssignee(game, t, st) || (t.mode === 'one' ? (taskChoice(game, t, st, t.chapter, false, null)[0] || '') : '') || taskCands(game, t)[0] || '';
    return [{ key: taskKey(t.id), acc: a }];
  }
  /* незакрытые ключи задания (исполнителя считает только для них — выбор системы дорог) */
  function taskOpenKeys(game, t, st) {
    var ks = taskKeysOf(game, t, st, true).filter(function (o) { return !isClosed(st[o.key]); });
    return ks.length && tn(t).mode !== 'each' ? taskKeysOf(game, t, st) : ks;
  }
  /* заглушка «после» при «не позже» (921): { ключ: значение } — что записать (at — пишущий телефон) */
  function taskStubKeys(game, st) {
    st = st || {};
    var T = (game.tasks || []).map(tn), out = {}, seen = {};
    function openKeys(x) { return taskOpenKeys(game, x, st); }
    function close(id) {
      if (seen[id]) return;
      seen[id] = 1;
      var x = byId(T, id);
      if (!x) return;
      openKeys(x).forEach(function (o) { out[o.key] = { st: 'done', acc: o.acc, by: 'stub' }; });
      x.after.forEach(close);
    }
    T.forEach(function (t) { var o = st['taskopen:' + t.id]; if (o && o.late) t.after.forEach(function (id) { if (id !== t.id) close(id); }); });
    return out;
  }
  /* конец главы (920; Т79-3 а, 4 а): мастер перешёл к главе chapter — невыполненное главы chapter − 1 закрывается */
  function taskEndKeys(game, st, chapter) {
    st = st || {};
    var out = {};
    (game.tasks || []).map(tn).forEach(function (t) {
      if (taskLast(t) !== (chapter || 1) - 1) return;   // П52: «действует до главы» — закрывается после неё
      taskOpenKeys(game, t, st).forEach(function (o) {
        out[o.key] = t.endMode === 'drop' ? { st: 'drop', acc: o.acc, by: 'end' } : { st: 'done', acc: o.acc, by: 'end' };
      });
    });
    return out;
  }
  /* П53 (06, 947 (1)): мастер завершил день за персонажа — его незакрытые задания закрываются сразу, как в конце главы (self / drop),
     и не открывшиеся тоже: чужие «после» открываются. Общее дело («вместе», назначено нескольким) — когда завершены или в
     авторежиме все участники. Задание, которое продолжается в следующей главе, и общее без ответа «принять» — не трогаются
     (общее уйдёт другому: taskOffered + dayForced). День уже завершён у всех — больше не закрывать (вечерние события) */
  function dayForced(st, acc, chapter) { var v = (st || {})['dayend:' + acc]; return !!(v && v.ch === (chapter || 1) && v.by === 'master'); }
  function taskDayKeys(game, st, chapter) {
    st = st || {};
    var out = {}, ch = chapter || 1;
    if (st['daydone:' + ch]) return out;
    accIds(game).filter(function (id) { return dayForced(st, id, ch); }).forEach(function (id) {
      (game.tasks || []).map(tn).forEach(function (t) {
        var key = taskKey(t.id, t.mode === 'each' ? id : '');
        if (!taskIn(t, ch) || taskLast(t) !== ch || isClosed(st[key]) || !taskMine(game, t, st, id) || taskOffered(game, t, st, id)) return;
        var P = t.mode === 'each' ? [id] : taskParts(game, t, st);
        if (!P.every(function (p) { return dayEnded(st, p, ch) || taskAuto(st, p); })) return;
        out[key] = t.endMode === 'drop' ? { st: 'drop', acc: id, by: 'day' } : { st: 'done', acc: id, by: 'day' };
      });
    });
    return out;
  }
  /* П53 (06, 946 (3)): «Задание → снять» (правило, код) — ключ taskdrop:<id> = {at, accs?}; незакрытое снимается без награды
     (выполненное не трогается) */
  function taskDropKeys(game, st) {
    st = st || {};
    var out = {};
    (game.tasks || []).map(tn).forEach(function (t) {
      var d = st['taskdrop:' + t.id];
      if (!d) return;
      taskKeysOf(game, t, st, true).forEach(function (o) {
        if (isClosed(st[o.key]) || (o.acc && Array.isArray(d.accs) && d.accs.length && d.accs.indexOf(o.acc) < 0)) return;
        out[o.key] = { st: 'drop', acc: o.acc, by: 'event' };
      });
    });
    return out;
  }
  /* авторежим (604): задания вышедшего — выполнены, как только они у него («вместе» — если все участники в авторежиме) */
  function taskAutoKeys(game, st, chapter) {
    st = st || {};
    var out = {};
    accIds(game).filter(function (id) { return taskAuto(st, id); }).forEach(function (id) {
      (game.tasks || []).map(tn).forEach(function (t) {
        var k = taskStatus(game, t, id, st, chapter);
        if (k !== 'now' && k !== 'offer') return;
        if (t.mode === 'team' && !taskParts(game, t, st).every(function (p) { return taskAuto(st, p); })) return;
        out[taskKey(t.id, t.mode === 'each' ? id : '')] = { st: 'done', acc: id, by: 'auto' };
      });
    });
    return out;
  }
  /* В4 (604 — «другие не ждут»): что даёт само выполнение задания, кроме награды, — чтобы авторежим не оставлял сюжет ждать запасного
     срока: событие задания; иначе — действия кода, мини-игры или условие правила, которые его закрывают. Несколько разных
     (выбор игрока) или «каждому своё» — пусто: решать за вышедшего нечего. */
  function taskEffects(game, t, acc) {
    t = tn(t);
    if (t.mode === 'each') return [];
    if (t.doneEvent) return [{ type: 'event', name: t.doneEvent }];
    function fin(a) { return a && a.type === 'task' && a.op === 'done' && a.task === t.id; }
    function flat(l, d) {
      return (l || []).reduce(function (o, a) { var m = a && a.type === 'game' && d < 3 ? byId(game.games || [], a.game) : null; return o.concat(m ? flat(m.okActions, d + 1) : a ? [a] : []); }, []);
    }
    function one(list) {   // все пути закрыть задание дают одно и то же — оно; разное — пусто
      var u = {};
      list.forEach(function (l) { u[JSON.stringify(l)] = l; });
      var k = Object.keys(u);
      return k.length === 1 ? u[k[0]] : [];
    }
    function rest(acts, opens) { return acts.filter(function (a) { return !fin(a); }).concat((opens || []).length ? [{ type: 'open', blocks: opens.slice(), to: 'self' }] : []); }
    var by = [];
    (game.codes || []).forEach(function (c) {
      if ((c.who || []).length && c.who.indexOf(acc) < 0) return;
      [c].concat(c.variants || []).forEach(function (v) { var l = flat(v.actions, 0); if (l.some(fin)) by.push(rest(l, v.opens)); });
    });
    if (by.length) return one(by);
    (game.games || []).forEach(function (m) { var l = flat(m.okActions, 0); if (l.some(fin)) by.push(rest(l)); });
    if (by.length) return one(by);
    (game.rules || []).forEach(function (r) {
      if (!(r.actions || []).some(fin)) return;
      var sv = r.on === 'var' && !r.acc && (r.op === '>=' || r.op === '=' || !r.op) ? sharedVar(game, r.var) : null;
      if (sv && !sv.personal) by.push([{ type: 'term', name: sv.name, op: '=', value: r.value }]);
      else if (r.on === 'event' && r.event) by.push([{ type: 'event', name: r.event }]);
    });
    return one(by);
  }
  /* ---------- П51 (06, 930; Т83-4 а, Т83-16 а, Т83-У7, У8, У25): что держит «конец дня» персонажа ---------- */
  function dayEnded(st, acc, chapter) { var v = (st || {})['dayend:' + acc]; return !!(v && v.ch === (chapter || 1)); }
  /* завязано ли задание на персонажа: личное (кандидатов не больше, чем назначить), «вместе», «каждому»; общее — назначенное ему */
  function taskMine(game, t, st, acc) {
    t = tn(t);
    if (!acc || !allowed(t.who, acc)) return false;
    var open = taskIsOpen(game, t, st, acc);
    if (t.mode === 'one') {
      if (taskCands(game, t).length <= t.picks || st['taskasg:' + t.id] || (t.low && open)) return taskAssignees(game, t, st).indexOf(acc) >= 0;
      return false;
    }
    var low = t.low && (open || st['taskskew:' + t.id]) ? taskLowList(game, t, st, t.chapter) : null;
    return !low || low.indexOf(acc) >= 0;
  }
  /* незакрытые задания главы, которые держат «конец дня» (и ещё не открывшиеся); «необязательное» — только открывшееся (П52, 938);
     П53 (06, 946 (2)): которое продолжится в следующей главе — держит только в последней своей */
  function dayTasks(game, st, chapter, acc) {
    st = st || {};
    return (game.tasks || []).map(tn).filter(function (t) {
      return taskIn(t, chapter) && taskLast(t) === (chapter || 1) && (!t.opt || taskIsOpen(game, t, st, acc)) && !isClosed(st[taskKey(t.id, t.mode === 'each' ? acc : '')]) && taskMine(game, t, st, acc);
    });
  }
  /* сюжетный файл — чей и какой главы: «М» — по своей паре; искажённый — с главы, где читается */
  function fileOwn(game, b, acc) { var p = mPair(game, b); return allowed((b.who || []).length ? b.who : (p && p.who) || [], acc); }
  function fileChapter(game, b) {
    var p = mPair(game, b), c = b.chapter === 0 ? 0 : +b.chapter || 1;
    c = Math.max(c, +b.garble || 0);
    return p ? Math.max(c, +p.chapter || 0, +p.garble || 0) : c;
  }
  /* непрочитанные сюжетные файлы, которые держат «конец дня»: уже открытые (и «необязательные» — П52, 938) и ещё не пришедшие
     файлы этой главы */
  function dayFiles(game, state, read) {
    var ch = state.chapter || 1, vis = {};
    visibleBlocks(game, state).forEach(function (b) { vis[b.id] = 1; });
    return (game.blocks || []).filter(function (b) {
      if (!b.story || b.chapter === 0 || (read || {})[b.id]) return false;
      return !!vis[b.id] || (!b.opt && fileOwn(game, b, state.account) && fileChapter(game, b) === ch);
    });
  }
  /* было ли у персонажа в главе хоть что-то (нет — «конец дня» сразу, Т83-У7) */
  function dayHas(game, st, chapter, acc) {
    var ch = chapter || 1;
    return (game.tasks || []).map(tn).some(function (t) { return taskIn(t, ch) && taskMine(game, t, st || {}, acc); }) ||
      (game.blocks || []).some(function (b) { return b.story && b.chapter !== 0 && fileOwn(game, b, acc) && fileChapter(game, b) === ch; });
  }
  /* кандидаты, которым общее задание ещё можно дать (не завершили день; noRef — и не отказались) */
  function taskAvail(game, t, st, chapter, noRef) {
    t = tn(t);
    var strict = taskLowList(game, t, st, chapter);
    return taskCands(game, t).filter(function (id) {
      return (!strict || strict.indexOf(id) >= 0) && !dayEnded(st, id, chapter) && !(noRef && taskRefused(st, t, id));
    });
  }
  /* общее задание открыто, никому не назначено, а все кандидаты завершили день — снимается без награды (Т83-8 б) */
  function taskNoneKeys(game, st, chapter) {
    st = st || {};
    var out = {};
    (game.tasks || []).map(tn).forEach(function (t) {
      if (taskLast(t) !== (chapter || 1) || !taskShared(game, t) || isClosed(st[taskKey(t.id)]) || taskAssignees(game, t, st).length || !taskIsOpen(game, t, st, '')) return;
      if (!taskAvail(game, t, st, chapter).length) out[taskKey(t.id)] = { st: 'drop', acc: '', by: 'none' };
    });
    return out;
  }
  /* отказ acc от задания (сам или вышло время): новое значение taskasg — другой по выбору системы; все отказались — again без
     исполнителя: запрос назначающему заново, без выбора (Т83-8 в) */
  function taskRefuse(game, t, st, chapter, acc, now) {
    t = tn(t);
    var v = st['taskasg:' + t.id] || {}, no = (Array.isArray(v.no) ? v.no : []).filter(function (id) { return id !== acc; }).concat([acc]);
    var rest = taskAssignees(game, t, st).filter(function (id) { return id !== acc; });
    var yes = rest.filter(function (id) { return !taskOffered(game, t, st, id); });
    var s2 = Object.assign({}, st);
    s2['taskasg:' + t.id] = Object.assign({}, v, { no: no });
    var pick = taskChoice(game, t, s2, chapter, false, now).filter(function (id) { return rest.indexOf(id) < 0; }).slice(0, Math.max(0, t.picks - rest.length));
    var accs = rest.concat(pick);
    if (!accs.length) return { at: now, by: 'auto', no: [], again: true };
    var nv = { at: now, by: 'auto', no: no, acc: accs[0] };
    if (accs.length > 1) nv.accs = accs;
    if (yes.length) nv.yes = yes;
    return nv;
  }
  /* кто ещё не нажал «конец дня» (авторежим — как нажал) */
  function dayWaiting(game, st, chapter) {
    st = st || {};
    return accIds(game).filter(function (id) { var v = st['dayend:' + id]; return !taskAuto(st, id) && !(v && v.ch === (chapter || 1)); });
  }
  /* П48: запрос назначающему — задания главы, которые ждут его выбора */
  function taskRequests(game, st, chapter) {
    if (!game.taskBoss) return [];
    st = st || {};
    return (game.tasks || []).map(tn).filter(function (t) {
      return taskIn(t, chapter) && taskShared(game, t) && !isClosed(st[taskKey(t.id)]) && !taskAssignees(game, t, st).length &&
        taskIsOpen(game, t, st, '') && taskAvail(game, t, st, chapter, true).length > 0;
    });
  }
  /* П48 (348, 595; Т72-32 а): кандидаты для выбора — при перекосе только «нижние» (если их хватает); порядок: для окна
     (forBoss) — сначала менее занятые, потом с меньшим влиянием; для системы — П51 (Т83-1 в; меняет Т72-32 а): без перекоса —
     так же, при перекосе — сначала с меньшим влиянием. Завершившие день и отказавшиеся — не кандидаты */
  function taskChoice(game, t, st, chapter, forBoss, now) {
    t = tn(t);
    var c = taskAvail(game, t, st, chapter, true), inf = taskInfluence(game, st, chapter);
    // П50 (604): авторежим — нет среди кандидатов (если есть кто-то ещё); В4: раньше перекоса — иначе «нижним» оставался один вышедший
    var live = c.filter(function (id) { return !taskAuto(st, id); });
    if (live.length) c = live;
    if (inf.skew) { var low = c.filter(function (id) { return inf.bottom.indexOf(id) >= 0; }); if (low.length >= t.picks) c = low; }
    // галочка «только нижним» (П49) и отказавшиеся — в taskAvail
    var load = {}, on = {};
    c.forEach(function (id) { load[id] = taskLoad(game, st, chapter, id); on[id] = now == null || taskOnline(st, id, now) ? 0 : 1; });
    var base = c.slice();
    // П49 (Т80-3 б): система выбирает сначала тех, кто в сети; окну назначающего — все (не в сети — с пометкой, в конце)
    return c.sort(function (a, b) {
      var x = forBoss || !inf.skew ? on[a] - on[b] || load[a] - load[b] || inf.pts[a] - inf.pts[b] : on[a] - on[b] || inf.pts[a] - inf.pts[b] || load[a] - load[b];
      return x || base.indexOf(a) - base.indexOf(b);
    });
  }

  function normCode(c) {
    c.id = c.id || uid('k');
    c.code = String(c.code == null ? '' : c.code);
    c.app = c.app || '';
    c.note = c.note || '';
    c.who = Array.isArray(c.who) ? c.who : [];
    c.opens = Array.isArray(c.opens) ? c.opens : [];
    c.answer = c.answer || '';
    c.answers = Array.isArray(c.answers) ? c.answers : [];
    c.order = c.order || 'seq';
    c.count = c.count || 'acc';
    c.denied = c.denied || '';
    c.deniedOpens = Array.isArray(c.deniedOpens) ? c.deniedOpens : [];
    c.deniedAsWrong = !!c.deniedAsWrong;
    c.chapter = c.chapter || 1;
    c.comment = c.comment || '';
    c.where = c.where || '';
    c.limit = +c.limit || 0;
    c.perAcc = !!c.perAcc;
    c.showLeft = !!c.showLeft;
    c.emptyText = c.emptyText || '';
    c.mineText = c.mineText || '';
    c.sign = +c.sign || 0;
    c.signWindow = +c.signWindow || 60;
    c.variants = Array.isArray(c.variants) ? c.variants : [];
    c.variants.forEach(function (v) {
      v.id = v.id || uid('w');
      v.who = Array.isArray(v.who) ? v.who : [];
      v.chapter = v.chapter || 1;
      v.answer = v.answer || '';
      v.answers = Array.isArray(v.answers) ? v.answers : [];
      v.order = v.order || 'seq';
      v.opens = Array.isArray(v.opens) ? v.opens : [];
    });
    c.actions = Array.isArray(c.actions) ? c.actions : [];
    c.voice = typeof c.voice === 'string' ? c.voice : '';          // фраза голосом (П-58); код можно оставить пустым — только голосом
    c.funcTitle = typeof c.funcTitle === 'string' ? c.funcTitle.trim() : '';   // П39 (06, 178, 243): название в «Функциях» настроек; пусто — не показывать
    c.voiceMax = Math.max(0, +c.voiceMax || 0);                     // сколько телефонов срабатывает: 0 — все услышавшие
    c.voiceEvery = Math.max(0, +c.voiceEvery || 0);                 // секунд паузы после срабатывания (у всех)
    c.voiceScreen = !!c.voiceScreen;                                 // П26 (06, 154): только при включённом экране в приложении (по умолчанию — и в фоне)
    c.term = !!c.term;                                              // фраза «для терминала» (П-60): слышит любой телефон с голосом, молча передаёт терминалу
    // П14 (Т4-5 А): «когда» — код срабатывает, только если верны все условия по общим переменным; иначе «нет доступа» и whenText
    c.when = (Array.isArray(c.when) ? c.when : []).filter(function (w) { return w && w.var; }).map(function (w) {
      // П20: win — «за N минут»; acc — чья личная ('' — своя, id — чужая, Т12-3 А)
      return { var: String(w.var).replace(/^\$/, ''), op: w.op || '>=', value: w.value == null ? '' : String(w.value),
        win: Math.max(0, Math.min(WIN_MAX, +w.win || 0)), acc: typeof w.acc === 'string' ? w.acc : '' };
    });
    c.whenText = c.whenText || '';
    // П15 (Т6-7 Б): условие не выполнено — '' «нет доступа» / 'wrong' как неверный код / 'inactive' «код пока не активен»
    c.whenMode = c.whenMode === 'wrong' || c.whenMode === 'inactive' ? c.whenMode : '';
    // П20 (Т9-4, Т11-4 А, Т15): «После ввода» — '' по умолчанию (окно; только скрытый прибор или программа — сразу),
    // 'window' — показать окно ответа, 'now' — сразу открыть то, что открыл код (первое по порядку), без окна
    c.after = c.after === 'window' || c.after === 'now' ? c.after : '';
    // П31 (06, 170): кнопки — несколько вариантов действий на выбор после скана; у кнопки шаги по порядку
    c.buttons = (Array.isArray(c.buttons) ? c.buttons : []).map(normBtn);
    return c;
  }

  function normWhenList(a) {
    return (Array.isArray(a) ? a : []).filter(function (w) { return w && w.var; }).map(function (w) {
      return { var: String(w.var).replace(/^\$/, ''), op: w.op || '>=', value: w.value == null ? '' : String(w.value),
        win: Math.max(0, Math.min(WIN_MAX, +w.win || 0)), acc: typeof w.acc === 'string' ? w.acc : '' };
    });
  }
  /* П31 (06, 170): кнопка кода {id, label, steps: [{id, who, chapter, when, afterMin, game, level, text, opens, actions, doneText, notify}]}.
     Шаг открывается, когда пройден прошлый (и прошло afterMin минут с его прохождения), подходит «кому», глава и «когда»;
     действует последний открывшийся. Шаг с мини-игрой пройден после успеха, без игры — после нажатия. */
  function normBtnStep(x) {
    x = Object.assign({ who: [], chapter: 1, when: [], afterMin: 0, game: '', level: 1, text: '', opens: [], actions: [], doneText: '', notify: '' }, x || {});
    x.id = x.id || uid('bs');
    x.who = Array.isArray(x.who) ? x.who : [];
    x.chapter = Math.max(1, +x.chapter || 1);
    x.when = normWhenList(x.when);
    x.afterMin = Math.max(0, Math.min(1440, Math.round((+x.afterMin || 0) * 100) / 100));   // минуты (в проверках — доли)
    x.game = String(x.game || '');
    x.level = Math.max(1, Math.min(3, +x.level || 1));
    ['text', 'doneText', 'notify'].forEach(function (k) { x[k] = String(x[k] == null ? '' : x[k]); });
    x.opens = Array.isArray(x.opens) ? x.opens : [];
    x.actions = Array.isArray(x.actions) ? x.actions : [];
    return x;
  }
  function normBtn(b) {
    b = Object.assign({ label: '', steps: [] }, b || {});
    b.id = b.id || uid('bt');
    b.label = String(b.label || '');
    b.steps = (Array.isArray(b.steps) ? b.steps : []).map(normBtnStep);
    if (!b.steps.length) b.steps.push(normBtnStep({}));
    return b;
  }
  /* Какой шаг кнопки действует у персонажа acc. rec = запись телефона {done: {шаг: когда пройден}}; st = {chapter, vars}.
     {i, step} (i = -1 — кнопки не видно), wait — когда откроется следующий шаг по времени (0 — не ждём). */
  function btnNow(game, b, acc, st, rec, now) {
    var done = (rec && rec.done) || {}, cur = -1, wait = 0;
    st = st || {};
    for (var i = 0; i < b.steps.length; i++) {
      var s = b.steps[i];
      if (i > 0) {
        var pd = done[b.steps[i - 1].id];
        if (!pd) break;
        if (s.afterMin && now < pd + s.afterMin * 60000) { wait = pd + s.afterMin * 60000; break; }
      }
      if (s.who.length && s.who.indexOf(acc) < 0) break;
      if ((+st.chapter || 1) < s.chapter) break;
      if (!whenOk(game, s, st.vars || {}, acc)) break;
      cur = i;
    }
    return { i: cur, step: cur >= 0 ? b.steps[cur] : null, wait: wait };
  }

  /* П20 (основа 4): содержимое события (уведомления) — картинка, mp3, в бегущую строку, когда уходит, архив. */
  function normEvent(n) {
    n.img = typeof n.img === 'string' ? n.img : '';            // картинка из медиа пакета (Т18-4 А)
    n.video = typeof n.video === 'string' ? n.video : '';      // П25 (06, 152): видео mp4 из медиа пакета (в окне события; по нажатию — на весь экран)
    n.mp3 = typeof n.mp3 === 'string' ? n.mp3 : '';            // звук: при приходе — короткий сигнал, mp3 — по нажатию (Т21-5 А)
    n.playNow = !!n.playNow;                                    // «играть сразу» — mp3 при приходе (общие объявления)
    n.ticker = !!n.ticker;                                      // в бегущую строку (вместо окна)
    n.open = n.open !== false;                                  // нажатие на строку открывает событие целиком (Т21-1 А)
    n.repeat = Math.max(0, Math.min(99, Math.round(+n.repeat || 0)));   // проходов строки; 0 — пока не уберут (Т18-3 А)
    n.leaveMin = Math.max(0, +n.leaveMin || 0);                 // уходит из строки через N мин
    n.leaveOpen = !!n.leaveOpen;                                // … после открытия
    n.leaveChapter = !!n.leaveChapter;                          // … в конце главы (первое сработавшее; без настроек — вытесняется новыми, Т21-7 А)
    n.save = n.save !== false;                                  // открытое — в «Данных» (Т21-8 А); галочка «не сохранять» — save: false
    n.folder = typeof n.folder === 'string' ? n.folder : '';    // своя папка ('' — «События»)
    n.cycle = !!n.cycle;                                        // П45 (Т67-3 а): «объявление цикла» — в НОВОСТЯХ первым, прежнее скрывается
    n.revOf = typeof n.revOf === 'string' ? n.revOf.trim() : '';   // П45 (Т67-4 б): «редакция того же» — id прежней новости (блока или события)
    return n;
  }
  var EVENT_KEYS = ['img', 'video', 'mp3', 'playNow', 'ticker', 'open', 'repeat', 'leaveMin', 'leaveOpen', 'leaveChapter', 'save', 'folder', 'cycle', 'revOf'];

  /* Папки: раздел блока — путь через «/», например «Процедуры/Медицина». */
  function folderPath(section) {
    return String(section || '').split('/').map(function (x) { return x.replace(/\s+/g, ' ').trim(); })
      .filter(function (x) { return x; });
  }
  function folderKey(section) { return folderPath(section).join('/'); }

  /* Что лежит на уровне path (массив имён) среди блоков list — в порядке первого появления:
     [{folder: имя, path: [...], blocks: [все блоки внутри, включая вложенные]} | {block: b}] */
  function folderLevel(list, path) {
    var out = [];
    var byName = {};
    var depth = path.length;
    list.forEach(function (b) {
      var p = folderPath(b.section);
      for (var i = 0; i < depth; i++) if (p[i] !== path[i]) return;
      if (p.length === depth) { out.push({ block: b }); return; }
      var name = p[depth];
      if (!byName[name]) {
        byName[name] = { folder: name, path: path.concat([name]), blocks: [] };
        out.push(byName[name]);
      }
      byName[name].blocks.push(b);
    });
    return out;
  }

  /* Все папки (с родительскими) в порядке дерева: родитель, затем его дети по первому появлению. */
  function folderList(blocks) {
    var order = [];
    blocks.forEach(function (b) {
      var p = folderPath(b.section);
      for (var i = 1; i <= p.length; i++) {
        var k = p.slice(0, i).join('/');
        if (order.indexOf(k) < 0) order.push(k);
      }
    });
    var out = [];
    (function walk(prefix) {
      order.forEach(function (k) {
        var parent = k.lastIndexOf('/') < 0 ? '' : k.slice(0, k.lastIndexOf('/'));
        if (parent === prefix) { out.push(k); walk(k); }
      });
    })('');
    return out;
  }

  /* Код игры сравнивается без пробелов и регистра. */
  function norm(code) {
    return String(code || '').replace(/\s+/g, '').toUpperCase();
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- П14 (Т4-6 Б): шапка и меню приложения ----------
     game.header: title / sub — строки шапки (пусто — имя и профессия; {{имя}} — общая переменная, {name} {prof} {chapter});
     chapter — показывать главу справа; items — показатели (общая переменная: подпись или без, числом или квадратиками);
     infoTitle и info — окно по нажатию на шапку (разделы: заголовок, текст, кому, с главы).
     П19: size — 'compact' / 'normal' / 'large' (высота шкал и подписей), maxItems — в шапке не больше N показателей.
     game.menu: [{tab, label, hidden}] — порядок, названия и скрытые вкладки нижнего меню (пусто — как было). */
  var MENU_TABS = [['data', 'ФАЙЛЫ'], ['code', 'КОД'], ['scan', 'СКАНЕР'], ['chat', 'СВЯЗЬ'], ['apps', 'ПРИБОРЫ'], ['photo', 'КАМЕРА'], ['notes', 'ЗАМЕТКИ'], ['spy', 'ПЕРЕХВАТ'], ['hack', 'ВЗЛОМ']];
  /* П37 (К3; Т44-2 в — П-115; 06, 532): нижнее меню — 5 вкладок, внутри — разделы (прежние вкладки П14 стали разделами;
     game.menu задаёт их названия, порядок внутри вкладки, «с главы», «кому», скрытие). ЗДН — свой раздел tasks.
     Перехват и взлом — из настроек временной вкладкой (П39, ниже). SSTV на телефоне нет (П-45). */
  // П44 (К3-г (4); Т44-2 в): в ДОК + НОВОСТИ, АГИТАЦИЯ, ВИДЕО
  /* П46 (К4-а; 06, 832, 834, 835; Т69 — П-132): ИНВ — не разделы, а список предметов (плеер: invItems): три основных →
     радио → остальные по порядку появления → «Настройка». Из разделов осталась только КАМЕРА (экран снимка — предмет
     «Камера», 835); СКАНЕР — кнопкой «СКАНИРОВАТЬ QR» во вкладке КОД (Т69-2 а); ПРИБОРЫ — каждый прибор отдельным предметом. */
  var MENU_GROUPS = [['dok', 'ДОК', ['data', 'notes', 's1', 'news', 'agit', 'video', 's10', 's5', 's6', 's7', 's8', 's9']], ['zdn', 'ЗДН', ['tasks']], ['svz', 'СВЗ', ['chat']],
    ['inv', 'ИНВ', ['photo', 'sstv']], ['kod', 'КОД', ['code']]];   // sstv — скрыт (П-45), числится за ИНВ, как прежде
  /* П46 (06, 177; Т69-1 а): три основных предмета ИНВ — встроенные сканеры («прибор» кода — их id). Код с таким прибором
     срабатывает только у него; код без прибора — у любого из трёх (как прежде вкладкой «СКАНЕР»), кроме мастерских,
     настроек и глав (они — только во вкладке КОД). */
  var BASE_TOOLS = [{ id: 'look', name: 'ОСМОТРЕТЬ' }, { id: 'use', name: 'ИСПОЛЬЗОВАТЬ' }, { id: 'spec', name: 'ОСОБОЕ' }];
  function baseTool(id) { return BASE_TOOLS.filter(function (t) { return t.id === id; })[0] || null; }
  // прибор кода: свой прибор пакета или основной предмет
  function toolOf(game, id) { return id ? byId((game && game.apps) || [], id) || baseTool(id) : null; }
  /* П39 (К3-б2; Т44-2 в — П-115, Т56-6 б): ПЕРЕХВАТ и ВЗЛОМ — не разделы ИНВ: открываются кнопкой из настроек (и кодом)
     временной вкладкой справа, уход — вкладка пропадает. */
  var MENU_PROGS = ['spy', 'hack'];
  function menuGroupOf(tab) {
    if (MENU_PROGS.indexOf(tab) >= 0) return tab;   // П39: своя временная вкладка
    var g = MENU_GROUPS.filter(function (x) { return x[2].indexOf(tab) >= 0; })[0];
    return g ? g[0] : 'dok';
  }
  /* Пиксельные иконки по умолчанию (06, 532): 9×9, «1» — пиксель цветом приложения. Свои — game.menuIcons[вкладка]
     (строки из 0 и 1, квадрат 5…16; конструктор — в Twine). */
  var MENU_ICONS = {
    dok: ['011111100', '010000110', '010000111', '010111101', '010000001', '010111101', '010000001', '010111101', '011111111'],
    zdn: ['000000000', '000000001', '000000011', '000000110', '100001100', '110011000', '011110000', '001100000', '000000000'],
    svz: ['111000000', '111000000', '110000000', '110000000', '111000000', '011100000', '001110111', '000111111', '000011111'],
    inv: ['001111100', '010000010', '111111111', '100000001', '100111001', '100101001', '100000001', '100000001', '111111111'],
    kod: ['111011101', '111011101', '000000000', '111011101', '111011101', '000000000', '111011101', '111011101', '000000000']
  };
  function iconRows(rows) {
    if (!Array.isArray(rows) || rows.length < 5 || rows.length > 16) return null;
    var n = rows.length;
    for (var i = 0; i < n; i++) if (typeof rows[i] !== 'string' || rows[i].length !== n || /[^01]/.test(rows[i])) return null;
    return rows.slice();
  }
  /* П39 (К3-б; П-121, Т57-5 а): иконки разделов на экране-меню вкладки — тоже 9×9, свои у каждого раздела, тот же
     game.menuIcons (ключ — раздел: data, notes…; конструктор — Twine). */
  var SEC_ICONS = {
    data: ['111110000', '100011000', '100011100', '101000100', '100000100', '101110100', '100000100', '101110100', '111111100'],
    notes: ['000000110', '000001111', '000011110', '000111100', '001111000', '011110000', '011100000', '110000000', '111111111'],
    tasks: MENU_ICONS.zdn, chat: MENU_ICONS.svz, code: MENU_ICONS.kod,
    scan: ['111000111', '100000001', '100000001', '000000000', '011111110', '000000000', '100000001', '100000001', '111000111'],
    apps: ['001111100', '010000010', '100010001', '100010001', '100100001', '101000101', '100000001', '010000010', '001111100'],
    photo: ['000000000', '001110000', '111111111', '100000001', '100111001', '101000101', '100111001', '100000001', '111111111'],
    spy: ['100000001', '010000010', '001000100', '000111000', '000111000', '000010000', '000010000', '000111000', '001111100'],
    hack: ['001111100', '010000010', '010000010', '111111111', '110000011', '110010011', '110010011', '110000011', '111111111'],
    sstv: ['000010000', '001000100', '010010010', '100111001', '000111000', '000010000', '000010000', '000111000', '001111100'],
    news: ['111111110', '100000110', '101110101', '100000101', '101110101', '100000101', '101110101', '100000101', '111111111'],
    s1: ['001111100', '010000010', '100010001', '100000001', '100110001', '100010001', '010010010', '001111100', '000000000'],
    s5: ['111111111', '100000001', '111111111', '010000010', '010111010', '010000010', '010000010', '010000010', '011111110'],
    s6: ['011111110', '010000010', '010111010', '010101010', '010111010', '010000010', '011111010', '010000010', '011111110'],
    s7: ['100000001', '010000010', '001000100', '000101000', '000010000', '000111000', '000010000', '000010000', '001111100'],
    s8: ['001110000', '010001000', '100000100', '100000100', '100000100', '010001000', '001111100', '000000110', '000000011'],
    s9: ['000010000', '000110000', '000110100', '001101100', '011001110', '110010011', '110111011', '011111110', '001111100'],
    s10: ['011111110', '100000001', '101010101', '100000001', '011111110', '000110000', '000100000', '001000000', '000000000'],
    agit: ['000000011', '000001111', '111111111', '111111111', '111111111', '000001111', '010000011', '010000000', '010000000'],
    video: ['111111111', '100000001', '101000001', '101100001', '101110001', '101100001', '101000001', '100000001', '111111111'],
    // П46 (К4-а; 06, 177, 533, 834): иконки предметов ИНВ — глаз, ладонь, вопрос, шестерёнка «Настройки», планшет (836)
    look: ['000000000', '000000000', '001111100', '010000010', '100111001', '100111001', '010000010', '001111100', '000000000'],
    use: ['000101000', '010101000', '010101010', '010101010', '011111110', '011111110', '001111110', '001111100', '000111100'],
    solder: ['000000011', '000000111', '000001110', '000111100', '000111000', '001100000', '011000000', '110000000', '100010100'],   // П68: инструмент ремонта
    spec: ['001111100', '011000110', '000000110', '000001100', '000011000', '000110000', '000000000', '000110000', '000110000'],
    cfg: ['000010000', '010111010', '001111100', '111000111', '011010110', '111000111', '001111100', '010111010', '000010000'],
    res: ['000111000', '001000100', '001000100', '001000100', '001111100', '001111100', '001111100', '001111100', '000111000'],   // П58: доза
    tab: ['011111110', '010000010', '010101010', '010000010', '010111010', '010000010', '010111010', '010000010', '011111110']
  };
  /* П44 (К3-г (4); Т44-2 в — П-115, Т56-4 → П-120, 06, 198): разделы ДОК «Новости», «Агитация», «Видео» — блоки данных
     (и события) из папки верхнего уровня с таким названием (без учёта регистра); «Видео» — каталог вспышек
     (game.story.videoFolder, по умолчанию «Видео»). Внутри раздела — подпапки как в ФАЙЛАХ («Агитация/Реклама»,
     «Агитация/Агитплакаты»). В ФАЙЛАХ эти папки не показываются. */
  /* П70 (06, 860, 889, 899, 901; контракт — twine2/05, 30, 41): разделы ДОК — те же десять и в том же порядке, что на терминале, и ЛИЧНОЕ
     (раздел data: копия своих сюжетных файлов и всё, что не попало в разделы). game.story.docSecs === false — прежние папки
     (НОВОСТИ, АГИТАЦИЯ, ВИДЕО). У блока: docSec — номер 1…10 (0 — по умолчанию), showName — имя для всех; названия — story.docSecNames. */
  var DOC_NAMES = ['Земуслуги', 'Новости', 'Плакаты', 'Видео', 'Архив', 'Записи экипажа', 'Световолновая связь', 'Найденное', 'Раздел 9', 'Реклама'];
  var DOC_TABS = ['s1', 'news', 'agit', 'video', 's5', 's6', 's7', 's8', 's9', 's10'], DOC_ORDER = [1, 2, 3, 4, 10, 5, 6, 7, 8, 9];
  function docSecs(game) { return !!game && !(game.story && game.story.docSecs === false); }
  function docSecNames(game) { var own = (game && game.story && game.story.docSecNames) || []; return DOC_NAMES.map(function (d, i) { return String(own[i] == null ? '' : own[i]).trim() || d; }); }
  function docSecNum(game, b) {
    if (!b) return 0;
    var n = +b.docSec;
    if (n === Math.round(n) && n >= 1 && n <= DOC_NAMES.length) return n;
    if (b.cycle) return 2;
    if (b.story) return b.mOf || /[МM]$/.test(String(b.title || '').trim()) ? 6 : /-[БB]\d/.test(String(b.title || '')) ? 7 : 5;
    // не сюжетный — по папке с названием раздела; прежние папки: «Агитация» — Плакаты («Агитация/Реклама» — Реклама), каталог видео
    var names = docSecNames(game).map(function (x) { return x.toLowerCase(); }), path = folderPath(b.section).map(function (x) { return x.toLowerCase(); }), r = 0;
    path.forEach(function (p) { var i = names.indexOf(p); if (i >= 0) r = i + 1; });
    if (!r && path[0] === 'агитация') r = 3;
    if (!r && path[0] && path[0] === String((game && game.story && game.story.videoFolder) || 'Видео').toLowerCase()) r = 4;
    return r;
  }
  /* Дата в мире игры, дней: из начала имени («−1 год 1 месяц.», «+7 лет.»), нет — из кода («…-1010» — годы, месяцы, недели, дни), нет — null. */
  function worldDays(name, title) {
    var m = /^\s*([−–+-])\s*((?:\d+\s*[а-яё]+\.?\s*)+)/i.exec(String(name || '')), d = 0, re = /(\d+)\s*([а-яё]+)/gi, u;
    if (m) {
      while ((u = re.exec(m[2]))) { var w = u[2].toLowerCase(); d += +u[1] * (/^(год|лет)/.test(w) ? 365 : /^месяц/.test(w) ? 30 : /^недел/.test(w) ? 7 : /^(дн|ден)/.test(w) ? 1 : 0); }
      return m[1] === '+' ? d : -d;
    }
    var c = /-(\d)(\d)(\d)(\d)\s*[МM]?\s*$/.exec(String(title || ''));
    return c ? -(+c[1] * 365 + +c[2] * 30 + +c[3] * 7 + +c[4]) : null;
  }
  /* по дате в мире игры, без даты — в конце, по времени прихода (at(b)) */
  function docSort(list, at) {
    return list.map(function (b, i) { var d = worldDays(b.showName, b.title0 || b.title); return { b: b, i: i, d: d == null ? Infinity : d, t: at(b) || 0 }; })
      .sort(function (x, y) { return x.d === y.d ? x.t - y.t || x.i - y.i : x.d < y.d ? -1 : 1; }).map(function (x) { return x.b; });
  }
  /* Общие файлы, которых у персонажа своих нет: раскрытые другими (reveal:…). Сюжетный — под именем для всех, без «Прочтено» и без
     отметки «новое»; не сюжетный (плакат с бумаги) — сам блок. mine — видимые свои блоки. */
  function sharedBlocks(game, state, st, mine) {
    var have = {}, out = [];
    (mine || []).forEach(function (b) { have[b.id] = 1; });
    Object.keys(st || {}).forEach(function (k) {
      var v = /^reveal:/.test(k) ? st[k] : null, id = v && String(v.id || k.split(':').slice(2).join(':')), b = id && byId(game.blocks, id);
      if (!b || have[id] || (b.garble && (state.chapter || 1) < b.garble)) return;
      have[id] = 1;
      if (!b.story) { out.push(Object.assign({}, b, { who: [], shared: true, at: +v.at || 0 })); return; }
      out.push({ id: 'sh-' + id, title: String(b.showName || '').trim() || b.title, title0: b.title, showName: b.showName || '', section: '', docSec: docSecNum(game, b), who: [], chapter: 1, event: true, shared: true, at: +v.at || 0,
        items: (b.audio ? [{ type: 'audio', file: b.audio, title: 'ЗАПИСЬ' }] : []).concat(b.items || [], b.flash ? [{ type: 'video', file: b.flash }] : []) });
    });
    return out;
  }
  /* Плакат или лозунг, отсканированный с бумаги (545, 620, 901): не сюжетный блок «Плакатов» и «Рекламы», ещё не открытый всем. */
  function posterPub(game, b, st) {
    var n = docSecNum(game, b);
    return !!b && !b.story && !b.hidden && !b.event && (n === 3 || n === 10) && b.pub !== 'no' && !(b.start && !(b.who || []).length) &&
      !Object.keys(st || {}).some(function (k) { return /^reveal:/.test(k) && st[k] && k.split(':').slice(2).join(':') === b.id; });
  }
  function docSecOf(game, b) {
    if (game && game.intro) return docSecNum(game, b) === 1 ? 's1' : '';   // П71: в ознакомительной — «ЗАГРУЗ» и раздел 1
    if (docSecs(game)) return DOC_TABS[docSecNum(game, b) - 1] || '';
    if (b && b.cycle) return 'news';   // П45 (Т67-3 а): «объявление цикла» — всегда в НОВОСТЯХ, где бы ни лежало
    var top = String(folderPath(b && b.section)[0] || '').toLowerCase();
    if (!top) return '';
    var vf = String((game && game.story && game.story.videoFolder) || 'Видео').toLowerCase();
    return top === 'новости' ? 'news' : top === 'агитация' ? 'agit' : top === vf ? 'video' : '';
  }
  function menuIcon(game, g) { return iconRows(((game && game.menuIcons) || {})[g]) || MENU_ICONS[g] || SEC_ICONS[g] || null; }
  /* П16 (Т6-8 Б): нажатие на часть шапки — auto (по месту: имя — досье, глава — окно главы, показатель — сведения о нём),
     info (общая сводка), text (своё окно), block (блок данных), none (ничего). */
  var TAP_KINDS = [['auto', 'по месту (досье / глава / сведения о показателе)'], ['info', 'общая сводка'], ['text', 'своё окно (заголовок и текст)'], ['block', 'блок данных'], ['none', 'ничего']];
  function normTap(t) {
    t = Object.assign({ kind: 'auto', title: '', text: '', block: '' }, t || {});
    if (!TAP_KINDS.some(function (k) { return k[0] === t.kind; })) t.kind = 'auto';
    return { kind: t.kind, title: String(t.title || ''), text: String(t.text || ''), block: String(t.block || '') };
  }
  function normHeader(g) {
    var h = g.header = Object.assign({ title: '', sub: '', chapter: true, infoTitle: '', items: [], info: [], chapters: [], taps: {} }, g.header || {});
    h.chapter = h.chapter !== false;
    // П19 (замечание 5): размер шапки и «не больше N показателей» (0 — все; остальные — в окне по нажатию)
    h.size = ['compact', 'large'].indexOf(h.size) >= 0 ? h.size : 'normal';
    h.maxItems = Math.max(0, Math.min(50, Math.round(+h.maxItems || 0)));
    // П16 (Т6-8 Б): что открывается по нажатию на имя и на главу (у показателя — своё, it.tap)
    h.taps = { who: normTap((h.taps || {}).who), chapter: normTap((h.taps || {}).chapter) };
    h.items = (Array.isArray(h.items) ? h.items : []).map(function (it) {
      it = Object.assign({ var: '', label: '', show: 'num', max: 0, chapter: 1, who: [], unit: '', low: '', lowColor: '', look: 'cell', fit: false, over: false }, it || {});
      it.id = it.id || uid('h');
      it.var = String(it.var || '').replace(/^\$/, '');
      it.show = it.show === 'cells' ? 'cells' : 'num';
      it.max = Math.max(0, Math.min(CELLS_MAX, +it.max || 0));
      it.chapter = +it.chapter || 1;
      it.who = Array.isArray(it.who) ? it.who : [];
      // П15: Т6-4 Б — ниже порога тревожным цветом и мигают; шкала — квадратики или черточки, по ширине экрана, перегрузка
      it.low = limNum(it.low);
      it.lowColor = hexOk(it.lowColor) || '';
      it.look = it.look === 'bar' ? 'bar' : 'cell';
      it.fit = !!it.fit;
      it.over = !!it.over;
      it.win = Math.max(0, Math.min(WIN_MAX, +it.win || 0));   // П20 (Т13-5 А): показатель «за N мин» — сумма прибавлений за N минут
      it.tap = normTap(it.tap);
      // П16: слои перезаполнения — 1-й (значения 1…max), 2-й (max+1…2·max)…; предел переменной — max × число слоёв
      it.layers = (Array.isArray(it.layers) ? it.layers : []).slice(0, LAYERS_MAX).map(function (l) {
        l = Object.assign({ fx: 'fill', color: '' }, l || {});
        return { fx: LAYER_FX.some(function (f) { return f[0] === l.fx; }) ? l.fx : 'fill', color: hexOk(l.color) || '' };
      });
      return it;
    });
    // П15 (Т6-3 Б): у главы свои строки шапки и заголовок сводки — с главы N (пусто — как в общей шапке)
    h.chapters = (Array.isArray(h.chapters) ? h.chapters : []).map(function (c) {
      c = Object.assign({ chapter: 1, title: '', sub: '', infoTitle: '', about: '' }, c || {});
      c.id = c.id || uid('hc');
      c.chapter = +c.chapter || 1;
      return c;
    });
    h.info = (Array.isArray(h.info) ? h.info : []).map(function (s) {
      s = Object.assign({ title: '', text: '', chapter: 1, who: [] }, s || {});
      s.id = s.id || uid('i');
      s.chapter = +s.chapter || 1;
      s.who = Array.isArray(s.who) ? s.who : [];
      return s;
    });
    var seen = {};
    g.menu = (Array.isArray(g.menu) ? g.menu : []).filter(function (m) {
      if (!m || seen[m.tab] || !MENU_TABS.some(function (t) { return t[0] === m.tab; })) return false;
      return (seen[m.tab] = true);
    }).map(function (m) {
      // П15 (Т6-5 Б): вкладка — с главы и кому
      return { tab: m.tab, label: String(m.label || ''), hidden: !!m.hidden, chapter: +m.chapter || 1, who: Array.isArray(m.who) ? m.who : [] };
    });
    // П37: свои иконки нижнего меню — только правильные квадраты из 0 и 1, остальное — по умолчанию
    var mi = g.menuIcons && typeof g.menuIcons === 'object' && !Array.isArray(g.menuIcons) ? g.menuIcons : {};
    g.menuIcons = {};
    MENU_GROUPS.forEach(function (x) { var r = iconRows(mi[x[0]]); if (r) g.menuIcons[x[0]] = r; });
    Object.keys(SEC_ICONS).forEach(function (k) { var r = iconRows(mi[k]); if (r) g.menuIcons[k] = r; });   // П39: иконки разделов
    Object.keys(mi).forEach(function (k) { var r = /^(app|tab)-./.test(k) && iconRows(mi[k]); if (r) g.menuIcons[k] = r; });   // Сверка-1 (Т71-3; twine2/05, 40): своя иконка прибора — app-<id>
  }
  /* ---------- П25 (06, 140, 146): шпионаж текстом — программа «ПЕРЕХВАТ» ----------
     game.spy: name — название вкладки; mode — как выбирается жертва: code (по «коду прослушки»), list (из списка), random (случайно),
     fake (подменный: шпион выбирает из списка, слышит того, кто задан у жертвы в spyFake, или случайного); list — кого можно
     слушать (пусто — всех, кроме себя); maxMin / coolMin — сеанс N минут, потом «ПЕРЕГРЕВ» на M минут; heatActions — действия при
     перегреве (себе); partial — показывать недоговорённое; glitch — у жертвы буквы интерфейса понемногу превращаются в 0 и 1
     (с glitchFrom секунд, растёт на glitchGrow % в минуту до glitchMax %); проверка линии у жертвы: код checkCode и строка
     в настройках (checkSettings); прервать — код breakCode или встряхнуть breakShakes раз с промежутком не больше breakGap с;
     cutCoolMin — сколько минут программа шпиона заблокирована после того, как жертва прервала. */
  var SPY_MODES = [['code', 'по коду прослушки (добыть в игре)'], ['list', 'из списка'], ['random', 'случайно'], ['fake', 'подменный (выбирает из списка, слышит другого)'], ['wave', 'ловля волны (шкала, как у взлома)']];
  /* П26 (06, 153): звук шпионажа — 8 кГц, μ-закон (G.711, 1 байт на отсчёт), base64 в живом потоке центра. */
  function ulawEnc(f) {   // f — числа от -1 до 1 → Uint8Array
    var out = new Uint8Array(f.length);
    for (var i = 0; i < f.length; i++) {
      var s = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767))), sign = s < 0 ? 0x80 : 0;
      if (sign) s = -s;
      if (s > 32635) s = 32635;
      s += 0x84;
      var e = 7;
      for (var m = 0x4000; (s & m) === 0 && e > 0; e--, m >>= 1) { /* старший бит */ }
      out[i] = ~(sign | (e << 4) | ((s >> (e + 3)) & 0x0f)) & 0xff;
    }
    return out;
  }
  function ulawDec(u) {   // Uint8Array → Float32Array (-1…1)
    var out = new Float32Array(u.length);
    for (var i = 0; i < u.length; i++) {
      var x = ~u[i] & 0xff, e = (x >> 4) & 7, s = ((((x & 0x0f) << 3) + 0x84) << e) - 0x84;
      out[i] = (x & 0x80 ? -s : s) / 32768;
    }
    return out;
  }
  function b64enc(u) { var s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function b64dec(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  var SPY_FX = [['bits', 'буквы → 0 и 1'], ['typo', '«не те буквы» на клавиатуре'], ['vibe', 'периодическая вибрация'], ['ripple', 'рябь экрана'], ['glitch', 'сбой из «Сбоев и состояний»']];
  /* П28 (06, 166 — Т40-3…Т40-7): виды перехвата по персонажам.
     account.spyKinds = {text, sound, video} — с какой главы вид открыт у этого шпиона (0 — закрыт; открывает действие «Вид перехвата»);
     account.spyCam — камера у вида «видео»: both (обе, ⇄; сначала game.spy.videoCam) / front / back;
     account.spyCodes — у цели ещё коды со своим сочетанием: [{code, text, sound, video, comment}].
     Старый пакет (spyKinds нет): из общих настроек — что слышит шпион (sound: text / sound / both), видео — у videoWho (пусто — у всех). */
  var SPY_KINDS = [['text', 'текст'], ['sound', 'звук'], ['video', 'видео']];
  function normSpyKinds(g) {
    var sp = g.spy;
    (g.accounts || []).forEach(function (a) {
      if (!a.spyKinds || typeof a.spyKinds !== 'object') {
        a.spyKinds = { text: sp.sound !== 'sound' ? 1 : 0, sound: sp.sound !== 'text' ? 1 : 0, video: sp.video && (!sp.videoWho || sp.videoWho === a.id) ? 1 : 0 };
      }
      SPY_KINDS.forEach(function (k) { var v = Math.round(+a.spyKinds[k[0]] || 0); a.spyKinds[k[0]] = v > 0 ? Math.min(99, v) : 0; });
      a.spyCam = ['front', 'back'].indexOf(a.spyCam) >= 0 ? a.spyCam : 'both';
      a.spyCodes = (Array.isArray(a.spyCodes) ? a.spyCodes : []).filter(function (c) { return c && String(c.code || '').trim(); }).map(function (c) {
        return { code: String(c.code).trim(), text: !!c.text, sound: !!c.sound, video: !!c.video, comment: String(c.comment || '') };
      });
    });
  }
  /* Какие виды открыты у шпиона сейчас: «с главы» или действием (состояние центра spyk:<id>:<вид> = {on, text, at}; on: false — закрыт). */
  function spyKindsOf(game, acc, chapter, st) {
    var out = {};
    if (!acc) return out;
    if (!acc.spyKinds) normSpyKinds(game);
    st = st || {};
    SPY_KINDS.forEach(function (k) {
      var v = st['spyk:' + acc.id + ':' + k[0]];
      if (v && v.on === false) out[k[0]] = false;
      else if (v && v.on) out[k[0]] = true;
      else { var f = acc.spyKinds[k[0]]; out[k[0]] = f > 0 && (chapter || 1) >= f; }
    });
    return out;
  }
  function spyKindsText(k) {
    var l = SPY_KINDS.filter(function (x) { return k && k[x[0]]; }).map(function (x) { return x[1].toUpperCase(); });
    return l.length ? l.join(' + ') : 'НЕТ КАНАЛОВ';
  }
  function normSpy(g) {
    // П28 (06, 166 — Т40-5): по умолчанию со старта — ловля волны (шкала радио); код цели — в отдельном окне. dv 2: в старом пакете «по коду» → ловля
    var sdv = g.spy ? +g.spy.dv || 0 : 2;
    var x = g.spy = Object.assign({ name: 'ПЕРЕХВАТ', mode: 'wave', list: [], maxMin: 3, coolMin: 5, heatActions: [], partial: true,
      glitch: true, glitchFrom: 15, glitchGrow: 5, glitchMax: 40, checkCode: '', checkSettings: true, breakCode: '', breakShakes: 3, breakGap: 5, cutCoolMin: 1,
      slider: false, sliderSpeed: 15, sliderBand: 30, sliderSilent: 5, sliderZero: 'cut' }, g.spy || {});
    // П25 (06, 151): ползунок во время шпионажа — вне коридора текст в помехах, до нуля — обрыв / сбой у шпиона / жертва замечает
    x.slider = !!x.slider;
    x.sliderSpeed = n(x.sliderSpeed, 15, 1, 200); x.sliderBand = n(x.sliderBand, 30, 4, 80); x.sliderSilent = n(x.sliderSilent, 5, 0, 100);
    x.sliderZero = ['cut', 'glitch', 'expose'].indexOf(x.sliderZero) >= 0 ? x.sliderZero : 'cut';
    x.sliderSide = x.sliderSide === 'left' ? 'left' : 'right';   // П27: с какой стороны полоса ползунка
    // П27 (06, 150, 157): сбои при долгом шпионаже (текст, звук, камера) — по умолчанию включены: дольше failA с — failPA %
    // каждые failEvery с, дольше failB с — failPB %; сбой — помехи failNoise с, потом обрыв
    x.fail = x.fail !== false;
    x.failA = n(x.failA, 10, 0, 3600); x.failPA = n(x.failPA, 5, 0, 100);
    x.failB = Math.max(x.failA, n(x.failB, 60, 0, 3600)); x.failPB = n(x.failPB, 40, 0, 100);
    x.failEvery = n(x.failEvery, 5, 1, 600); x.failNoise = n(x.failNoise, 3, 0, 60);
    // П28 (06, 161 — Т39-2 Б): после обрыва от сбоя программа заблокирована failCoolMin минут (0 — без блока)
    x.failCoolMin = n(x.failCoolMin, 1, 0, 120);
    // П28 (06, 162): ползунок, установленный игроком (отпустил палец), стоит случайные sliderHoldMin–sliderHoldMax с, потом снова падает
    x.sliderHoldMin = n(x.sliderHoldMin, 5, 0, 120); x.sliderHoldMax = Math.max(x.sliderHoldMin, n(x.sliderHoldMax, 15, 0, 120));
    // П28 (06, 161 — Т39-3 А): 0/1 у жертвы прослушки мигают, как при взломе: буква — 0/1 на bitsOnMin–bitsOnMax с, потом возвращается
    x.bitsOnMin = n(x.bitsOnMin, 2, 0.5, 120); x.bitsOnMax = Math.max(x.bitsOnMin, n(x.bitsOnMax, 8, 0.5, 120));
    x.name = String(x.name || 'ПЕРЕХВАТ');
    x.fakeEvery = Math.round(n(x.fakeEvery, 0, 0, 100)); x.fakeCh = Math.round(n(x.fakeCh, 2, 1, 20));   // П61
    if (!SPY_MODES.some(function (m) { return m[0] === x.mode; })) x.mode = 'wave';
    if (sdv < 2 && x.mode === 'code') x.mode = 'wave';
    x.dv = 2;
    x.list = Array.isArray(x.list) ? x.list : [];
    function n(v, d, lo, hi) { v = +v; return isFinite(v) && v >= lo ? Math.min(hi, v) : d; }
    x.maxMin = n(x.maxMin, 3, 0, 120);
    x.coolMin = n(x.coolMin, 5, 0, 120);
    x.heatActions = Array.isArray(x.heatActions) ? x.heatActions : [];
    x.partial = x.partial !== false;
    x.glitch = x.glitch !== false;
    x.glitchFrom = n(x.glitchFrom, 15, 0, 3600);
    x.glitchGrow = n(x.glitchGrow, 5, 0, 1000);
    x.glitchMax = n(x.glitchMax, 40, 0, 100);
    // П26 (06, 155): вид глитча у жертвы — список эффектов, у каждого сила (%, с которой начинается) и рост (% в минуту).
    // bits — буквы → 0 и 1; typo — «не те буквы»; vibe — периодическая вибрация; ripple — рябь экрана; glitch — сбой из «Сбоев и состояний»
    // (сила — вероятность за 10 с, что он начнётся; кончается вместе с прослушкой). Старый пакет: glitch → [0/1, сила 1, рост glitchGrow].
    if (!Array.isArray(x.fx)) x.fx = x.glitch ? [{ kind: 'bits', power: 1, grow: x.glitchGrow }] : [];
    x.fx = x.fx.filter(function (f) { return f && SPY_FX.some(function (k) { return k[0] === f.kind; }); }).map(function (f) {
      return { kind: f.kind, power: n(f.power, 1, 0, 100), grow: n(f.grow, 5, 0, 1000), glitch: String(f.glitch || '') };
    });
    x.glitch = x.fx.length > 0;
    // П26 (06, 150, 153): что слышит шпион — текст, звук (8 кГц через центр) или оба; задержка звука 1–60 с
    x.sound = ['text', 'sound', 'both'].indexOf(x.sound) >= 0 ? x.sound : 'text';
    x.soundDelay = n(x.soundDelay, 2, 1, 60);
    // П26 (06, 156): видео-шпионаж — камера жертвы (видео, пока её приложение на экране; иначе фото раз в 1 с через службу)
    x.video = !!x.video;
    x.videoCam = x.videoCam === 'back' ? 'back' : 'front';
    x.videoWho = typeof x.videoWho === 'string' ? x.videoWho : '';   // П27 (06, 159): камера жертвы — только у этого шпиона (пусто — у любого)
    x.checkCode = String(x.checkCode || '').trim();
    x.checkSettings = x.checkSettings !== false;
    x.breakCode = String(x.breakCode || '').trim();
    x.breakShakes = Math.round(n(x.breakShakes, 3, 0, 10));
    x.breakGap = n(x.breakGap, 5, 1, 60);
    x.cutCoolMin = n(x.cutCoolMin, 1, 0, 120);
  }
  /* ---------- П25 (06, 142, 147): мини-игры (М7) ----------
     game.games: [{id, kind: 'voice2' («два выбора голосом»), name, title, pairs: [{q, ok, no}] — вопрос (по желанию), верный и неверный
     вариант; stages — этапов; random — пары случайно (иначе по порядку); stageSec / totalSec — время на этап / на всю игру (0 — без
     ограничения); maxErr — ошибок до провала; buttonsAfter — через N с на этапе можно нажать вариант (0 — только голос);
     repeat: any / once / pause (pauseMin); okActions / errActions / failActions; okText / failText}] */
  /* П25 (06, 152): события своих звуков; если звук не задан — встроенный (у msg — как note, scan — без звука, win — ok, lose — err).
     П38 (Т49-6 б — П-114): ещё remind — окно-напоминание о непрочитанном сюжетном файле (не задан — как note) и read — «Прочтено»
     (не задан — как ok). */
  var SOUND_EVENTS = [['note', 'уведомление'], ['msg', 'сообщение в чате'], ['ok', 'код принят'], ['err', 'код отклонён / ошибка'], ['scan', 'QR отсканирован'],
    ['glitch', 'сбой'], ['win', 'мини-игра: успех'], ['lose', 'мини-игра: провал'], ['remind', 'напоминание о непрочитанном файле'], ['read', 'Прочтено'],
    ['censor', 'фильтр цензуры сработал'], ['task', 'новое задание'], ['ask', 'запрос: назначить исполнителя']];   // П48 (Т78-8 б): task — окно «новое задание»; ask — окно запроса назначающему
  /* Свой звук для события: персонажа (с наибольшей главой ≤ текущей) важнее общего. */
  function soundFor(game, ev, acc, chapter) { var x = soundEntry(game, ev, acc, chapter); return x ? x.file : ''; }
  /* П41: сама запись своего звука (loud, quiet) или null; громкий ли — soundLoud. */
  function soundLoud(x) { return !!x && (x.loud === true || (x.loud !== false && x.ev === 'lose')); }
  function soundEntry(game, ev, acc, chapter) {
    var best = null, score = -1;
    (game.soundSet || []).forEach(function (x) {
      if (x.ev !== ev || !x.file || (chapter || 1) < x.chapter) return;
      if (x.who.length && x.who.indexOf(acc) < 0) return;
      var sc = (x.who.length ? 1000 : 0) + x.chapter;
      if (sc > score) { score = sc; best = x; }
    });
    return best;
  }
  var GAME_REPEAT = [['any', 'без ограничений'], ['once', 'один раз'], ['pause', 'снова — через паузу']];
  /* П25 (06, 151): виды мини-игр (конструктор М7) */
  var GAME_KINDS = [['voice2', 'два выбора голосом'], ['quiz', 'вопрос и четыре варианта (нажать верный)'], ['slider', 'ползунок (держать в коридоре)'], ['code', 'код под таймером (запомнить и ввести)'], ['wires', 'провода (схема — у напарника)'],
    ['circle', 'круг (остановить стрелку в зоне)'], ['qr', 'камера на QR (загрузка, пока камера видит QR)'], ['qr2', 'камеры на QR вдвоём и больше (цвет — вариант — выбор)'], ['qrall', 'камеры на QR вместе (каждый держит свой)']];
  function gameCo(x) { return !!x && (x.kind === 'qr2' || x.kind === 'qrall'); }
  /* П29 (06, 164, 167): «удерживай камеру на QR». Вид 'qr' — загрузка этапа идёт, пока камера видит QR; 'qr2' — у каждого участника
     свой QR, у ведущего «НУЖНЫЙ ВАРИАНТ» на цветном фоне и серые варианты, у отвечающего — те же варианты в цветах; роли — по кругу
     парами; qrHold — у других видов «держать камеру на QR во время игры». Проверка раз в qrEvery с; срыв — помехи, игра стоит
     (qrTime: 'stop' — и время этапа стоит, 'run' — время идёт); нет QR дольше qrLost с — провал; всего без QR за игру больше qrLostMax с (0 — без предела) — провал (против «паузы»
     срывом); joinSec — ждать, пока все наведут камеры; qrList — какие QR годятся (пусто — любой); qrBy — свой QR у участника
     {аккаунт: текст}; coopOpts — вариантов (2–4, уровень +1). */
  function gameQr(x) { return !!x && (x.kind === 'qr' || gameCo(x) || !!x.qrHold); }
  function qrNorm(t) { return String(t == null ? '' : t).trim().replace(/^SG:/i, '').toUpperCase(); }
  function qrFits(x, acc, text) {
    var t = qrNorm(text);
    if (!t) return false;
    var own = x.qrBy && x.qrBy[acc];
    if (own) return qrNorm(own) === t;
    return !x.qrList.length || x.qrList.some(function (q) { return qrNorm(q) === t; });
  }
  /* П69 (Т45-3 б — П-115; Т54-11, 12): вид 'circle' — по кругу бежит стрелка, на круге зона. Попал — стрелка разворачивается, зона меньше и
     в новом месте; мимо — на этап назад; мимо на нулевом — ошибка (errActions, maxErr; 0 — без предела), зона больше. stages — этапов
     после нулевого, но не больше 3 / 4 / 5 в главах 1 / 2 / 3. zone — градусы, zoneCut / zoneUp — %, turnSec — оборот, с. ease — после полных
     провалов подряд легче: 1 — стрелка медленнее, 2 — зона в полкруга и не уменьшается, 3 — весь круг. */
  function circleStages(x, chapter) { return Math.min(x.stages, Math.max(1, +chapter || 1) + 2); }
  function circleRing(x, o) {
    var k = 1 + 0.25 * ((o.level || 1) - 1), f = x.ease ? o.fails || 0 : 0;
    var z = Math.min(300, x.zone * Math.pow(1 + x.zoneUp / 100, o.grow || 0) / k) * Math.pow(1 - x.zoneCut / 100, o.stage || 0);
    return { zone: f >= 3 ? 360 : f === 2 ? 180 : Math.max(10, Math.min(300, z)), turn: x.turnSec / k * (f ? 1.5 : 1) };
  }
  function normGame(x) {
    x = Object.assign({ kind: 'voice2', name: 'Мини-игра', title: '', pairs: [], stages: 3, random: true, stageSec: 20, totalSec: 0, maxErr: 3, buttonsAfter: 0,
      repeat: 'any', pauseMin: 5, okActions: [], errActions: [], failActions: [], okText: '', failText: '' }, x || {});
    x.id = x.id || uid('mg');
    if (!GAME_KINDS.some(function (k) { return k[0] === x.kind; })) x.kind = 'voice2';
    // ползунок: скорость падения (единиц шкалы из 100 в секунду), ширина коридора, держать в коридоре (с), «тихие падения» (% в секунду)
    x.speed = n(x.speed, 25, 1, 200); x.band = n(x.band, 20, 4, 80); x.holdSec = n(x.holdSec, 5, 1, 120); x.silent = n(x.silent, 10, 0, 100);
    // код: цифр, показ (с), +цифр на этап; провода: проводов, перерезать, напарники (кому схема)
    x.digits = n(x.digits, 4, 1, 12); x.showSec = n(x.showSec, 3, 1, 30); x.grow = n(x.grow, 1, 0, 4);
    x.wires = n(x.wires, 5, 2, 8); x.cuts = Math.min(x.wires, n(x.cuts, 3, 1, 8)); x.partners = Array.isArray(x.partners) ? x.partners : [];
    // круг (П69)
    x.zone = numOr(x.zone, 90, 10, 300); x.zoneCut = numOr(x.zoneCut, 30, 0, 90); x.zoneUp = numOr(x.zoneUp, 30, 0, 200); x.turnSec = numOr(x.turnSec, 2, 0.5, 20);
    x.ease = x.ease !== false;
    x.failFrom = x.failFrom === 'stage' ? 'stage' : 'zero';   // провал: снова «с нуля» или с этапа
    // П29: камера на QR
    x.qrHold = !!x.qrHold;
    x.qrEvery = n(x.qrEvery, 2, 1, 30); x.qrLost = n(x.qrLost, 10, 2, 600); x.qrLostMax = n(x.qrLostMax, 30, 0, 3600); x.joinSec = n(x.joinSec, 60, 5, 600);
    x.qrList = (Array.isArray(x.qrList) ? x.qrList : []).map(function (q) { return String(q == null ? '' : q).trim(); }).filter(Boolean);
    var qb = {};
    if (x.qrBy && typeof x.qrBy === 'object') Object.keys(x.qrBy).forEach(function (k) { var v = String(x.qrBy[k] == null ? '' : x.qrBy[k]).trim(); if (v) qb[k] = v; });
    x.qrBy = qb;
    x.coopOpts = n(x.coopOpts, 2, 2, 4);
    x.crewColor = /^#[0-9a-f]{6}$/i.test(x.crewColor || '') ? x.crewColor : '';   // П73: 'qrall' — цвет группы
    x.qrTime = x.qrTime === 'run' ? 'run' : 'stop';
    // П30 (06, 165, 168): развилки — этап выбора исхода после этапа after (after >= stages — после успеха); watch — другие видят ход игры
    x.watch = !!x.watch;
    x.forks = (Array.isArray(x.forks) ? x.forks : []).map(normFork);
    x.name = String(x.name || 'Мини-игра');
    x.title = String(x.title || '');
    x.pairs = (Array.isArray(x.pairs) ? x.pairs : []).map(function (p) { p = p || {}; return { q: String(p.q || ''), ok: String(p.ok || ''), no: String(p.no || ''), no2: String(p.no2 || ''), no3: String(p.no3 || '') }; });   // no2, no3 — П72: ещё неверные у вида 'quiz'
    function n(v, d, lo, hi) { v = +v; return isFinite(v) && v >= lo ? Math.min(hi, Math.round(v)) : d; }
    x.stages = n(x.stages, 3, 1, 50);
    x.random = x.random !== false;
    x.stageSec = n(x.stageSec, 20, 0, 3600);
    x.totalSec = n(x.totalSec, 0, 0, 36000);
    x.maxErr = n(x.maxErr, 3, x.kind === 'circle' ? 0 : 1, 50);
    x.buttonsAfter = n(x.buttonsAfter, 0, 0, 3600);
    if (!GAME_REPEAT.some(function (r) { return r[0] === x.repeat; })) x.repeat = 'any';
    x.pauseMin = n(x.pauseMin, 5, 0, 1440);
    ['okActions', 'errActions', 'failActions'].forEach(function (k) { x[k] = Array.isArray(x[k]) ? x[k] : []; });
    x.okText = String(x.okText || '');
    x.failText = String(x.failText || '');
    return x;
  }
  /* П30 (06, 165, 168; П-106): развилка мини-игры. after — после какого этапа (>= этапов — после успеха); sec — время на выбор (0 — ждать);
     by — вдвоём и больше: 'lead' (выбирает ведущий) или 'each' (каждый сам себе, тайно); watchText — что видят другие во время выбора;
     var — общая или личная переменная, куда записать выбор (значение исхода или его название). Исход: name (кнопка), hint (последствия —
     видит только выбравший), voice (фраза у «двух выборов голосом»), who / chapter / when (кому доступен), otherText (что видят другие),
     okText / okActions, failText / failActions (пусто — общие игры). */
  function normFork(f) {
    f = Object.assign({ after: 99, title: '', text: '', sec: 0, by: 'lead', watchText: '', var: '', branches: [] }, f || {});
    f.id = f.id || uid('fk');
    f.after = Math.max(1, Math.round(+f.after || 99));
    f.sec = Math.max(0, Math.min(3600, Math.round(+f.sec || 0)));
    f.by = f.by === 'each' ? 'each' : 'lead';
    ['title', 'text', 'watchText'].forEach(function (k) { f[k] = String(f[k] || ''); });
    f.var = String(f.var || '').replace(/^\$/, '').trim();
    f.branches = (Array.isArray(f.branches) ? f.branches : []).map(function (b) {
      b = Object.assign({ name: '', hint: '', voice: '', value: '', who: [], chapter: 1, when: [], otherText: '', okText: '', okActions: [], failText: '', failActions: [] }, b || {});
      b.id = b.id || uid('br');
      ['name', 'hint', 'voice', 'value', 'otherText', 'okText', 'failText'].forEach(function (k) { b[k] = String(b[k] == null ? '' : b[k]); });
      b.who = Array.isArray(b.who) ? b.who : [];
      b.chapter = Math.max(1, +b.chapter || 1);
      b.when = (Array.isArray(b.when) ? b.when : []).filter(function (w) { return w && w.var; }).map(function (w) {
        return { var: String(w.var).replace(/^\$/, ''), op: w.op || '>=', value: w.value == null ? '' : String(w.value),
          win: Math.max(0, Math.min(WIN_MAX, +w.win || 0)), acc: typeof w.acc === 'string' ? w.acc : '' };
      });
      b.okActions = Array.isArray(b.okActions) ? b.okActions : [];
      b.failActions = Array.isArray(b.failActions) ? b.failActions : [];
      return b;
    });
    return f;
  }
  /* П30: доступен ли исход развилки персонажу acc (кому, с главы, «когда»). st = {chapter, vars}. */
  function forkCan(game, b, acc, st) {
    st = st || {};
    if (b.who.length && b.who.indexOf(acc) < 0) return false;
    if ((+st.chapter || 1) < b.chapter) return false;
    return whenOk(game, b, st.vars || {}, acc);
  }
  /* Можно ли играть сейчас (повтор): {ok, why, left} по записи телефона rec = {n, last, won}. */
  function gameCan(x, rec, now) {
    rec = rec || {};
    if (!rec.n) return { ok: true };
    if (x.repeat === 'once') return { ok: false, why: 'once' };
    if (x.repeat === 'pause' && rec.last && now - rec.last < x.pauseMin * 60000) return { ok: false, why: 'pause', left: x.pauseMin * 60000 - (now - rec.last) };
    return { ok: true };
  }
  /* ---------- П25 (06, 141, 148): взлом — ловля волны и чтение экрана жертвы ----------
     game.wave — шкала: channels (каналов на шкале), real (из них настоящих), trap (волн-ловушек; остальное — помехи), holdSec
     (сколько держать, чтобы поймать; 0 — без поимки: «ПОДКЛЮЧИТЬ» на канале), tol (ширина канала, единиц шкалы из 100),
     trapSec (дольше на ловушке — сбой trapGlitch). Каналы раскладываются по шкале случайно при каждом взломе.
     game.hack — программа «ВЗЛОМ»: name, mode (как у шпиона, по умолчанию wave), list, maxMin / coolMin, okActions (при
     подключении, себе); strip (высота полосы, строк), spyMono (у шпиона монохром), look — как полоса выглядит у жертвы
     (noise / glitch / tint / mono), power / powerGrow (% и % в минуту); from–to — через сколько секунд у жертвы начинаются
     сбои (случайно), bits / bitsGrow / bitsMax — буквы → 0/1 (П27: каждая — на bitsOnMin–bitsOnMax с, потом возвращается), typo — «не те буквы»; защита — shakes (встряхнуть N раз,
     промежуток gap с) и / или defendCode (код или фраза голосом); result — off / block / beep (писк у шпиона) / blockbeep
     (блок и писк у beepN случайных телефонов, открытых и в руках), blockMin. */
  var HACK_RESULT = [['blockbeep', 'блок шпиона и писк у нескольких случайных телефонов в руках'], ['block', 'отключить и заблокировать'], ['beep', 'отключить, телефон шпиона пищит (выдаёт его)'], ['off', 'только отключить']];
  var HACK_LOOK = [['noise', 'белый шум'], ['glitch', 'глитчи'], ['tint', 'другой оттенок'], ['mono', 'потеря цвета (монохром)']];
  function normHack(g) {
    function n(v, d, lo, hi) { v = +v; return isFinite(v) && v >= lo && v !== '' ? Math.min(hi, v) : d; }
    var w = g.wave = Object.assign({ channels: 6, real: 3, trap: 1, holdSec: 3, tol: 2.5, trapSec: 6, trapGlitch: '' }, g.wave || {});
    w.channels = Math.round(n(w.channels, 6, 1, 20));
    w.real = Math.round(n(w.real, 3, 0, w.channels));
    w.trap = Math.round(n(w.trap, 1, 0, w.channels - w.real));
    w.holdSec = n(w.holdSec, 3, 0, 60);
    w.tol = n(w.tol, 2.5, 0.5, 20);
    w.trapSec = n(w.trapSec, 6, 1, 120);
    w.trapGlitch = String(w.trapGlitch || '');
    // П26 (06, 150, 153): звук шкалы (шум, музыка, сигналы персонажей) и mp3 из «Медиа» с отметкой «для шкалы» — каналы-музыка
    w.sound = w.sound !== false;
    w.musicCh = w.musicCh && typeof w.musicCh === 'object' ? w.musicCh : {};   // П61 (429): запись — только в главе N (0 — везде)
    w.music = Array.isArray(w.music) ? w.music.filter(function (x) { return typeof x === 'string' && x; }) : [];
    // П27 (замечания автора к пробе П25): у жертвы в начале незаметнее, сбои позже и медленнее; 0/1 мигают — буква побыла
    // изменённой bitsOnMin–bitsOnMax с и вернулась. dv — версия значений по умолчанию: в старом пакете (нет dv) прежние
    // значения по умолчанию (30 / 10 / 5–20 / 5) заменяются новыми; значения, которые автор менял, не трогаются.
    // П28 (06, 161 — Т39-5 А): перегрев взлома по умолчанию через 5 мин (было 3) — dv 3; в пакете dv < 3 прежнее 3 → 5.
    var dv = g.hack ? +g.hack.dv || 0 : 3, old = g.hack && dv < 2;
    var x = g.hack = Object.assign({ name: 'ВЗЛОМ', mode: 'wave', list: [], maxMin: 5, coolMin: 5, okActions: [], strip: 2, spyMono: true, look: 'noise', power: 5, powerGrow: 8,
      from: 30, to: 90, bits: true, bitsGrow: 3, bitsMax: 30, bitsOnMin: 2, bitsOnMax: 8, typo: false, shakes: 3, gap: 5, defendCode: '', result: 'blockbeep', blockMin: 1, beepN: 3 }, g.hack || {});
    if (old) {
      if (+x.power === 30) x.power = 5;
      if (+x.powerGrow === 10) x.powerGrow = 8;
      if (+x.from === 5 && +x.to === 20) { x.from = 30; x.to = 90; }
      if (+x.bitsGrow === 5) x.bitsGrow = 3;
    }
    if (dv < 3 && +x.maxMin === 3) x.maxMin = 5;
    x.dv = 3;
    x.name = String(x.name || 'ВЗЛОМ');
    if (!SPY_MODES.some(function (m) { return m[0] === x.mode && m[0] !== 'fake'; })) x.mode = 'wave';
    x.list = Array.isArray(x.list) ? x.list : [];
    x.maxMin = n(x.maxMin, 5, 0, 120); x.coolMin = n(x.coolMin, 5, 0, 120);
    x.okActions = Array.isArray(x.okActions) ? x.okActions : [];
    x.strip = n(x.strip, 2, 1, 10); x.spyMono = x.spyMono !== false;
    if (!HACK_LOOK.some(function (m) { return m[0] === x.look; })) x.look = 'noise';
    x.power = n(x.power, 5, 0, 100); x.powerGrow = n(x.powerGrow, 8, 0, 1000);
    x.from = n(x.from, 30, 0, 3600); x.to = Math.max(x.from, n(x.to, 90, 0, 3600));
    x.bits = x.bits !== false; x.bitsGrow = n(x.bitsGrow, 3, 0, 1000); x.bitsMax = n(x.bitsMax, 30, 0, 100); x.typo = !!x.typo;
    x.bitsOnMin = n(x.bitsOnMin, 2, 0.5, 120); x.bitsOnMax = Math.max(x.bitsOnMin, n(x.bitsOnMax, 8, 0.5, 120));
    x.shakes = Math.round(n(x.shakes, 3, 0, 10)); x.gap = n(x.gap, 5, 1, 60);
    // П62 (06, 895, 913): полоса у жертвы проявляется не сразу — через случайные stripFrom–stripTo с; писк — beepSec с (878);
    // turn (430 (6), 515) — первое прерывание взломщика: пищат другие, со второго — и он сам; fwSec — заслонка (431, 878)
    x.stripFrom = n(x.stripFrom, 180, 0, 3600); x.stripTo = Math.max(x.stripFrom, n(x.stripTo, 300, 0, 3600));
    x.beepSec = n(x.beepSec, 1, 0.5, 10); x.turn = x.turn !== false; x.fwSec = n(x.fwSec, 20, 1, 300);
    x.defendCode = String(x.defendCode || '').trim();
    if (!HACK_RESULT.some(function (m) { return m[0] === x.result; })) x.result = 'blockbeep';
    x.blockMin = n(x.blockMin, 1, 0, 120); x.beepN = Math.round(n(x.beepN, 3, 0, 20));
  }
  /* П63 (К11; 06, 879, 896, 914): горячая линия — src/player/line.js */
  function normLine(l) {
    l = l && typeof l === 'object' ? l : {};
    l.on = !!l.on; l.ch = Math.max(1, parseInt(l.ch, 10) || 2); l.secs = Math.max(5, +l.secs || 60);
    ['code', 'title', 'ask', 'triggers', 'okText', 'noText', 'denyText'].forEach(function (k) { l[k] = String(l[k] || ''); });
    l.useCensor = l.useCensor !== false; l.denyWho = Array.isArray(l.denyWho) ? l.denyWho : []; l.okActions = Array.isArray(l.okActions) ? l.okActions : [];
    return l;
  }
  function resolveOwn(game, code) { var c = norm(code); return (game.codes || []).some(function (x) { return norm(x.code) === c; }); }
  function lineHit(game, text) {
    return String(text || '').split('\n').concat([String(text || '').replace(/\n/g, ' ')]).some(function (t) {
      var w = voiceNorm(t).split(' ');
      return rowsOf(game.line.triggers).some(function (r) { return seqAt(w, voiceNorm(r).split(' ').filter(Boolean), 0) >= 0; }) || (game.line.useCensor && !!censorFind(game.censor, t));
    });
  }
  /* П63 (06, 432, 680, 829 (4), 880): чужие записи на радио телефона — game.air: {on, ch — с какой главы, n — сколько на шкале, sec — сколько
     слушать, чтобы запись считалась начатой}. Файл — сюжетный, с записью и отметкой air; владелец прочитал (центр: air:<персонаж> = [id]);
     фильтр снят и у него, и у меня; не на терминале (reveal:, pub 'now'); моего такого файла нет. */
  function normAir(a) { a = a && typeof a === 'object' ? a : {}; a.on = !!a.on; a.ch = Math.max(1, parseInt(a.ch, 10) || 2); a.n = Math.max(1, parseInt(a.n, 10) || 3); a.sec = Math.max(1, +a.sec || 15); return a; }
  function airFree(game, st, acc) { var v = st['censor:' + acc], all = st['censor:all']; return !(game.censor && game.censor.on) || !!(all && all.off) || !!(v && v.off); }
  function airPool(game, st, acc, chapter, mine) {
    var out = [], pre = preFiles(game), shown = {};
    if (!game.air.on || (chapter || 1) < game.air.ch || !airFree(game, st, acc)) return out;
    Object.keys(st).forEach(function (k) { if (/^reveal:/.test(k) && st[k]) shown[k.split(':').slice(2).join(':')] = 1; });
    game.accounts.forEach(function (a) {
      var l = st['air:' + a.id];
      if (a.id === acc || !Array.isArray(l) || !airFree(game, st, a.id)) return;
      l.forEach(function (id) {
        var b = byId(game.blocks, id);
        if (b && b.air && b.audio && !pre[b.audio] && b.pub !== 'now' && !shown[id] && (mine || []).indexOf(id) < 0 && !out.some(function (x) { return x.id === id; })) out.push({ id: id, file: b.audio });
      });
    });
    return out;
  }
  /* П61 (К10; 06, 403, 513, 894): временный инструмент — game.temp: {on, name, ch, who ([] — все, у кого нет своих программ), kindMin,
     real — сколько персонажей на шкале, noise — сколько ложных каналов, except: {персонаж: [кого не ловит]}, noticeMin, noticeText} */
  var TEMP_KINDS = ['hack', 'text', 'av'];
  function normTemp(t) {
    t = t && typeof t === 'object' ? t : {};
    function n(v, d, lo) { return v == null || v === '' || !isFinite(+v) ? d : Math.max(lo, +v); }
    t.on = !!t.on; t.name = String(t.name || 'НЕИЗВЕСТНОЕ УСТРОЙСТВО'); t.ch = Math.max(1, parseInt(t.ch, 10) || 2);
    t.who = Array.isArray(t.who) ? t.who : []; t.kindMin = n(t.kindMin, 60, 1); t.real = Math.round(n(t.real, 5, 1)); t.noise = Math.round(n(t.noise, 1, 0));
    t.except = t.except && typeof t.except === 'object' && !Array.isArray(t.except) ? t.except : {};
    t.noticeMin = n(t.noticeMin, 10, 0); t.noticeText = String(t.noticeText || '');
    return t;
  }
  function tempWho(game) {
    var l = game.temp.who, s = l.length ? null : moduleOwners(game, 'spy').who, h = l.length ? null : moduleOwners(game, 'hack').who;
    return game.accounts.filter(function (a) { return !a.tester && (l.length ? l.indexOf(a.id) >= 0 : !s[a.id] && !h[a.id]); }).map(function (a) { return a.id; });
  }
  /* вид в эту минуту главы: сдвиг — по месту персонажа в списке */
  function tempKind(game, acc, min) { var i = Math.max(0, tempWho(game).indexOf(acc)); return TEMP_KINDS[(Math.floor(Math.max(0, min) / game.temp.kindMin) + i) % 3]; }
  function tempTargets(game, acc) { var x = game.temp.except[acc] || []; return game.accounts.filter(function (a) { return a.id !== acc && !a.tester && x.indexOf(a.id) < 0; }).map(function (a) { return a.id; }); }
  function tempOn(game) { return !!(game.temp && game.temp.on); }
  /* В2: функция бывает не в списке персонажа, а выдаётся по ходу игры — действием «Функция» (код, правило, задание): {any — есть ли
     она в пакете вообще, who: {персонаж: 1} — у кого (у «себе» — по «кому» самого кода, правила или задания; неясно — не указан)} */
  function moduleOwners(game, id) {
    var out = { any: false, who: {} };
    (game.accounts || []).forEach(function (a) { if ((a.modules || []).indexOf(id) >= 0) { out.any = true; out.who[a.id] = 1; } });
    function walk(x, who) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, who); }); return; }
      if (x.type === 'module' && x.module === id && (x.on || 'on') === 'on') {
        out.any = true;
        (Array.isArray(x.accs) && x.accs.length ? x.accs : Array.isArray(x.to) ? (x.to.length ? x.to : accIds(game)) : x.to === 'self' || x.to == null ? who || [] : []).forEach(function (k) { out.who[k] = 1; });
        return;
      }
      var w = Array.isArray(x.who) && x.who.length ? x.who : who;
      Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k], w); });
    }
    ['codes', 'rules', 'tasks', 'apps', 'games', 'votes', 'rooms', 'blocks', 'psy', 'trips', 'bags', 'res', 'chapters', 'line', 'cabinet'].forEach(function (k) { walk(game[k], null); });
    return out;
  }
  function hackInGame(game) { return tempOn(game) || moduleOwners(game, 'hack').any; }
  /* Подпись канала телефона на шкале: своя частота из пакета или постоянная по id. */
  function freqOf(acc) {
    if (!acc) return '';
    if (acc.hackFreq) return acc.hackFreq;
    var h = 0, s = String(acc.id);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 900;
    return 'К-' + (100 + h);
  }
  /* Кого шпион может слушать (П25): режим list / random / fake — список (пусто — все, кроме себя). */
  function spyTargets(game, self, list) {
    var l = list || game.spy.list || [];
    return game.accounts.filter(function (a) { return a.id !== self && (!l.length || l.indexOf(a.id) >= 0); });
  }
  /* Кого на самом деле слышно (П25): в режиме fake — подмена у жертвы (spyFake) или случайный другой. */
  function spySource(game, target, self, rnd, chapter) {
    if (!target) return target;
    // П61 (06, 404 (3), 602 (1)): в части сеансов с главы fakeCh слышно не того, кого выбрал
    var part = game.spy.mode !== 'fake' && game.spy.fakeEvery > 0 && (chapter || 1) >= game.spy.fakeCh && (rnd == null ? Math.random() : rnd) * game.spy.fakeEvery < 1;
    if (game.spy.mode !== 'fake' && !part) return target;
    if (part) rnd = null;
    var t = byId(game.accounts, target) || {};
    if (t.spyFake && t.spyFake !== 'random' && byId(game.accounts, t.spyFake)) return t.spyFake;
    var o = game.accounts.filter(function (a) { return a.id !== self && a.id !== target; });
    return o.length ? o[Math.floor((rnd == null ? Math.random() : rnd) * o.length)].id : target;
  }
  /* П25: кто из персонажей может стать жертвой (у кого-то в пакете есть «Перехват»): телефону жертвы нужен микрофон в фоне. */
  function spyInGame(game) { return tempOn(game) || moduleOwners(game, 'spy').any; }
  var LAYERS_MAX = 20;
  /* П16: эффекты слоёв шкалы: обычный (цвет интерфейса), свой цвет, сбой, свечение растёт, мигание. */
  var LAYER_FX = [['fill', 'обычный цвет'], ['color', 'свой цвет'], ['glitch', 'деления сбоят'], ['glow', 'растёт свечение'], ['blink', 'мигают']];
  var CELLS_MAX = 200;
  function limNum(v) {
    if (v === '' || v == null) return '';
    var n = Number(String(v).trim().replace(',', '.'));
    return isFinite(n) ? n : '';
  }
  /* Вкладка нижнего меню скрыта персонажу: «Скрыть» у всех, до главы или не «кому» (П15). */
  function menuOff(game, state, tab) {
    var m = (game.menu || []).filter(function (x) { return x.tab === tab; })[0];
    if (!m) return false;
    return !!m.hidden || (state.chapter || 1) < (m.chapter || 1) || !allowed(m.who || [], state.account);
  }
  /* Предел общей переменной (П15): {min, max} или null. */
  function limitOf(game, name, acc) {
    name = String(name || '').replace(/^\$/, '');
    var l = (game.limits || []).filter(function (l) { return l.var === name && (l.min !== '' || l.max !== ''); })[0] || null;
    // П20 (Т20-2 Б): у личной переменной свой максимум у персонажа (maxBy) — и для предела, и для шкалы
    var mb = acc ? maxOf(sharedVar(game, name), acc, 0) : 0;
    if (l && mb && l.max !== '') l = { var: l.var, min: l.min, max: mb };
    var lm = layerMax(game, name, acc);
    if (lm === null) return l;
    if (!l) return { var: name, min: '', max: lm, layers: true };
    return { var: name, min: l.min, max: l.max === '' ? lm : Math.min(l.max, lm), layers: l.max === '' || lm < l.max };
  }
  /* П16: предел по слоям шкалы — деления × число слоёв (у нескольких шкал одной переменной — наибольший); нет слоёв — null. */
  function layerMax(game, name, acc) {
    var m = null, sv = acc ? sharedVar(game, name) : null;
    ((game.header || {}).items || []).forEach(function (it) {
      if (it.var !== name || it.show !== 'cells' || !it.max || !(it.layers || []).length || it.win) return;
      var x = maxOf(sv, acc, it.max) * it.layers.length;
      if (m === null || x > m) m = x;
    });
    return m;
  }
  /* Все переменные с пределом (из «Пределов» и из слоёв шкалы). */
  function limitedVars(game) {
    var out = [];
    (game.limits || []).forEach(function (l) { if (out.indexOf(l.var) < 0) out.push(l.var); });
    ((game.header || {}).items || []).forEach(function (it) { if (it.var && (it.layers || []).length && out.indexOf(it.var) < 0) out.push(it.var); });
    return out;
  }
  /* Значение в пределах; side — 'max' / 'min', если упёрлось (для телефона без связи — как считает центр). */
  function clampVar(game, name, v, acc) {
    var l = limitOf(game, name, acc);
    if (!l || typeof v !== 'number') return { value: v, side: '' };
    if (l.max !== '' && v > l.max) return { value: l.max, side: 'max' };
    if (l.min !== '' && v < l.min) return { value: l.min, side: 'min' };
    return { value: v, side: '' };
  }
  /* Нижнее меню по порядку: [{tab, label, hidden}] — все вкладки, заданные в game.menu — первыми. */
  function menuTabs(game) {
    var out = (game.menu || []).map(function (m) { return { tab: m.tab, label: m.label, hidden: !!m.hidden, chapter: m.chapter || 1, who: (m.who || []).slice() }; });
    MENU_TABS.forEach(function (t) { if (!out.some(function (m) { return m.tab === t[0]; })) out.push({ tab: t[0], label: '', hidden: false, chapter: 1, who: [] }); });
    out.forEach(function (m) { var d = MENU_TABS.filter(function (t) { return t[0] === m.tab; })[0]; m.def = m.tab === 'spy' && game.spy ? game.spy.name || d[1] : m.tab === 'hack' && game.hack ? game.hack.name || d[1] : d[1]; m.text = m.label || d[1]; });
    return out;
  }
  /* Что видно в шапке персонажу: показатели и разделы окна (кому, с главы). */
  function headerFor(game, state) {
    var h = game.header || {}, a = byId(game.accounts, state.account) || {}, n = state.chapter || 1;
    function vis(x) { return n >= (x.chapter || 1) && allowed(x.who || [], state.account); }
    var ch = game.chapters[n - 1];
    function fill(t) {
      return fillVars(String(t || ''), game, state.vars, state.account).replace(/\{name\}/g, a.name || '').replace(/\{prof\}/g, a.profession || '').replace(/\{chapter\}/g, ch ? ch.name : '');
    }
    var vals = sharedValues(game, state.vars, state.account);
    var items = (h.items || []).filter(vis).filter(function (it) { return sharedVar(game, it.var); }).map(function (it) {
      // П20: личная — своё значение и свой максимум (maxBy); «за N мин» — сумма прибавлений за окно (считает центр)
      var sv = sharedVar(game, it.var), v = it.win ? winValue(game, state.vars, it.var, state.account, it.win) : vals[it.var];
      var mx = it.win ? it.max : Math.min(CELLS_MAX, maxOf(sv, state.account, it.max)), cells = it.show === 'cells' ? cellsOf(v, mx) : null;
      var nv = Number(String(v == null ? '' : v).replace(',', '.'));
      var num = cells && mx && typeof v !== 'boolean' && isFinite(nv);
      // П16: перегрузка — сбоит столько делений, на сколько превышено; слои — у каждого деления свой слой (-1 — погасло)
      var ly = num && (it.layers || []).length ? layerCells(nv, mx, it.layers) : null;
      var overN = !ly && it.over && num && nv > mx ? Math.min(mx, Math.round(nv - mx)) : 0;
      if (ly) cells = ly.cells.map(function (k) { return k >= 0; });
      return { id: it.id, var: it.var, label: it.label, show: it.show, max: mx, unit: it.unit || '', value: v, name: sv.label || it.var, win: it.win || 0, personal: !!sv.personal,
        cells: cells, look: it.look || 'cell', fit: !!it.fit, overN: overN, layer: ly ? ly.layer : 0, layerOf: ly ? ly.cells : null,
        layers: ly ? it.layers : null, glow: ly ? ly.glow : 0, tap: tapFill(it.tap), limit: it.win ? null : limitOf(game, it.var, state.account), low0: it.low,
        over: overN > 0,
        low: it.low !== '' && it.low != null && typeof v !== 'boolean' && isFinite(nv) && v !== '' && v != null && nv < it.low,
        lowColor: it.lowColor || '',
        text: v === true ? 'да' : v === false ? 'нет' : v == null ? '' : String(v) + (mx && it.show === 'num' ? '/' + mx : '') + (it.unit ? ' ' + it.unit : '') };
    });
    // П15 (Т6-3 Б): строки главы (последняя «с главы» не позже нынешней); пустое поле — из общей шапки
    var hc = (h.chapters || []).filter(function (c) { return (c.chapter || 1) <= n; }).sort(function (x, y) { return x.chapter - y.chapter; });
    var own = {};
    hc.forEach(function (c) { ['title', 'sub', 'infoTitle', 'about'].forEach(function (k) { if (c[k]) own[k] = c[k]; }); });
    function tapFill(t) { t = t || normTap(); return { kind: t.kind, title: fill(t.title), text: fill(t.text), block: t.block }; }
    var taps = h.taps || {};
    var tt = own.title || h.title, st = own.sub || h.sub, it2 = own.infoTitle || h.infoTitle;
    // П19 (замечание 5): в шапке — не больше N показателей (0 — все), остальные — в окне по нажатию; размер шапки
    var maxN = Math.max(0, Math.round(+h.maxItems || 0)), shown = maxN ? items.slice(0, maxN) : items;
    return { size: ['compact', 'large'].indexOf(h.size) >= 0 ? h.size : 'normal', allItems: items, more: items.length - shown.length,
      title: fill(tt) || a.name || '—', sub: st === '-' ? '' : tt || st ? fill(st) : (a.profession || ''),   // П19: «-» — без второй строки
      chapter: h.chapter !== false ? (ch ? ch.name : '') : '',
      items: shown, infoTitle: fill(it2) || 'СВОДКА', about: fill(own.about), chapterName: ch ? ch.name : '',
      taps: { who: tapFill(taps.who), chapter: tapFill(taps.chapter) }, profile: (a.items || []).length > 0,
      info: (h.info || []).filter(vis).map(function (s) { return { title: fill(s.title), text: fill(s.text) }; }) };
  }
  /* П16: слои шкалы. Значение v при делениях max: слой L = ⌈v/max⌉−1 (не больше последнего), в нём заполнено c делений;
     остальные — полностью в предыдущем слое (у первого — погасшие). glow — доля заполнения слоя (для «свечение растёт»). */
  function layerCells(v, max, layers) {
    var n = layers.length, total = max * n;
    v = Math.max(0, Math.min(total, Math.round(v)));
    var L = v <= 0 ? 0 : Math.min(n - 1, Math.ceil(v / max) - 1), c = v - L * max, out = [];
    for (var i = 0; i < max; i++) out.push(i < c ? L : L - 1);
    return { cells: out, layer: L, glow: c / max };
  }
  /* Квадратики: [true, true, false…] — горящие по значению (да/нет — один квадратик); max 0 — по значению, не больше 10. */
  function cellsOf(v, max) {
    if (v === true || v === false) return [v];
    var n = Number(String(v == null ? '' : v).replace(',', '.'));
    if (!isFinite(n)) n = 0;
    var m = Math.min(CELLS_MAX, max || Math.max(1, Math.min(10, Math.ceil(n))));
    var out = [];
    for (var i = 0; i < m; i++) out.push(i < Math.round(n));
    return out;
  }

  function allowed(who, accountId) {
    return !who.length || who.indexOf(accountId) >= 0;
  }

  /* Блоки, которые видит аккаунт: свои по правам, глава наступила, открыт с начала или кодом.
     Блоки, переданные другим игроком (state.received), видны всегда. */
  function visibleBlocks(game, state, withTablets) {
    var acc = state.account;
    var unlocked = state.unlocked || [];
    var got = state.received || [];
    function own(b, noGift) {
      if (!noGift && got.indexOf(b.id) >= 0) return true;
      if (!allowed(b.who, acc)) return false;
      if ((state.chapter || 1) < b.chapter) return false;
      return b.start || unlocked.indexOf(b.id) >= 0;
    }
    return game.blocks.filter(function (b) {
      // П32 (06, 74, 198): файл «М» — только владельцу и только вместе со своей парой (переданная пара его не открывает)
      var p = mPair(game, b);
      // П46 (06, 836): искажённый сюжетный файл (и его «М») — ещё не в «Документах»: он в ИНВ планшетом (tabletBlocks)
      if (!withTablets && tabletOf(state, p || b)) return false;
      if (p) return own(p, true) && allowed((b.who || []).length ? b.who : p.who || [], acc);
      return own(b);
    });
  }
  /* П46 (06, 836): сюжетный файл с искажениями (garble — до главы N; ремонт — tablet, П68) хранится в ИНВ планшетом:
     в «Документы», в «РАСКРЫТИЕ» и на терминал — только после полной расшифровки. */
  /* П68 (06, 695, 870): файл с tablet — в планшете, пока телефон владельца не записал его восстановленным (state.tabOpen) */
  function tabletOf(state, b) {
    if (!b) return false;
    return !!(b.story && b.garble && (state.chapter || 1) < b.garble) || !!(b.tablet && !(state.tabOpen || {})[b.id]);
  }
  function tabletBlocks(game, state) {
    return visibleBlocks(game, state, true).filter(function (b) { return tabletOf(state, b); });
  }

  /* П32 (06, 74, 198): пара файла «М» — блок mOf; нет — null. П34 (06, 646; Т49-10 а): только по полю, без угадывания по названию —
     «…М» без mOf — обычный файл. */
  function mPair(game, b) {
    if (!b || !b.mOf) return null;
    var x = byId(game.blocks, b.mOf);
    return x && x !== b ? x : null;
  }
  /* Можно ли передать блок по QR: сюжетный файл и файл «М» — нельзя (06, 198). */
  function canShare(game, b) { return !!(b && b.share && !b.story && !b.tablet && !mPair(game, b)); }

  /* Что делает введённый или отсканированный код.
     app — прибор ('' — вкладки «Код» и «Сканер»). Возвращает {kind, ...}:
     master, settings, net, gift, login, chapter, early, wrong, code (дальше — codeNeeds / codeOutcome). */
  function resolveCode(game, state, input, app) {
    app = app || '';
    var raw = String(input || '').trim();
    var c = norm(raw);
    if (!c) return { kind: 'wrong' };
    if (/^SGNET:/i.test(raw)) return { kind: 'net', url: raw.replace(/^SGNET:/i, '').trim() };
    if (/^SGB:/i.test(raw)) {
      var bid = raw.split(':')[1];
      var gb = byId(game.blocks, bid);
      return canShare(game, gb) ? { kind: 'gift', block: gb } : { kind: 'wrong' };
    }
    if (!app) {
      if (game.masterCode && norm(game.masterCode) === c) return { kind: 'master' };
      // П40 (06, 791): код настроек один у всех (0000), в прологе и всех главах; свои коды и settingsCodeTo (П39) не действуют
      if (game.settingsCode && norm(game.settingsCode) === c && state.account && settingsCodeOn(game, state)) return { kind: 'settings' };
    }
    if (!state.account) {
      for (var i = 0; i < game.accounts.length; i++) {
        if (game.accounts[i].login && norm(game.accounts[i].login) === c) {
          return { kind: 'login', account: game.accounts[i] };
        }
      }
      return { kind: 'wrong' };
    }
    if (!app) {
      for (var n = 0; n < game.chapters.length; n++) {
        if (game.chapters[n].code && norm(game.chapters[n].code) === c) {
          return { kind: 'chapter', index: n + 1, chapter: game.chapters[n] };
        }
      }
    }
    // П25 (06, 146): проверка линии, прервать прослушку, «код прослушки» жертвы (только у кого есть «Перехват»)
    if (!app && game.spy) {
      if (game.spy.checkCode && norm(game.spy.checkCode) === c) return { kind: 'spycheck' };
      if (game.spy.breakCode && norm(game.spy.breakCode) === c) return { kind: 'spybreak' };
      if (game.hack && game.hack.defendCode && norm(game.hack.defendCode) === c) return { kind: 'hackdef' };
      var me = byId(game.accounts, state.account);
      if (me && (me.modules.indexOf('spy') >= 0 || (state.mods || {}).spy === 'on')) {   // В2: и выданный по ходу игры
        for (var q = 0; q < game.accounts.length; q++) {
          var ta = game.accounts[q];
          if (ta.id !== me.id && ta.spyCode && norm(ta.spyCode) === c) return { kind: 'spy', target: ta };
          // П28 (Т40-5 А): ещё коды цели со своим сочетанием видов
          for (var qq = 0; ta.id !== me.id && qq < (ta.spyCodes || []).length; qq++) {
            var xc = ta.spyCodes[qq];
            if (norm(xc.code) === c) return { kind: 'spy', target: ta, use: { text: xc.text, sound: xc.sound, video: xc.video } };
          }
        }
      }
    }
    // П46 (06, 177): у основного предмета — сначала коды с ним, потом коды без прибора; П55 (06, 864): не настроен — как «осмотреть».
    // В1: и у прочих приборов — тоже: «осмотреть» отвечает и кодом без прибора, значит, и они (раньше — «только для…»)
    var apps = baseTool(app) ? [app, '', 'look'] : app ? [app, 'look', ''] : [app];
    // П57 (К5; 06, 411, 874): QR отсека или точки в нём — по статусу
    var room = (game.rooms || []).length ? roomOfCode(game, raw) : null, rst = room ? (state.rooms || {})[room.id] || roomStatus(room, null, state.chapter) : '', fit = {};
    if (room) {
      apps.forEach(function (ap) {
        var top = -1;
        game.codes.forEach(function (k) { if (k.room === room.id && (k.app || '') === ap && norm(k.code) === c) top = Math.max(top, roomFit(k, rst)); });
        fit[ap] = top;
      });
      if (room.owner && norm(room.code) === c && room.owner !== state.account && (app === 'use' || app === 'spec') && roomRank(rst) >= 2) return { kind: 'cabin', room: room, how: app };
      if (roomRank(rst) < 2 && apps.every(function (ap) { return fit[ap] < 0; })) return { kind: 'room', room: room, st: rst };
    }
    var miss = false;   // Р5: один код — разные ответы по условиям: «как неверный» пропускает к следующему такому же коду
    for (var k = 0; k < game.codes.length * apps.length; k++) {
      var code = game.codes[k % game.codes.length], ap = apps[Math.floor(k / game.codes.length)];
      if ((code.app || '') !== ap || !code.code || norm(code.code) !== c) continue;
      if (room && code.room === room.id && roomFit(code, rst) !== fit[ap]) continue;
      if ((state.chapter || 1) < code.chapter) return { kind: 'early', code: code };
      var v = pickVariant(code, state);
      var ok = !!v || allowed(code.who, state.account);
      if (!ok && code.deniedAsWrong) return { kind: 'wrong' };
      if (ok && code.whenMode === 'wrong' && !whenOk(game, code, state.vars, state.account)) { miss = true; continue; }
      if (ok && !whenOk(game, code, state.vars, state.account)) return { kind: 'code', code: code, ok: false, cond: false, variant: v };
      return { kind: 'code', code: code, ok: ok, variant: v };
    }
    if (miss) return { kind: 'wrong' };
    if (room && norm(room.code) === c) return { kind: 'room', room: room, st: rst };   // открыт, а ответа нет: описание отсека (В1, 864: любым прибором)
    // П49 (Т81-12 а, 13 а): бейдж персонажа — без своего кода у прибора показывается карточка сотрудника (не вход)
    var ba = badgeAcc(game, raw);
    if (ba) return { kind: 'badge', account: ba };
    return { kind: 'wrong' };
  }

  /* П39 (06, 617) → П40 (06, 791): общий код настроек действует всегда; settingsCodeTo из пакета не читается. */
  function settingsCodeOn() { return true; }
  /* П39 (06, 178, 243): «Функции» в настройках — доступные персонажу пароли и голосовые команды: коды с названием
     funcTitle, которые ему уже доступны (глава, «кому» или особый ответ, «когда»). [{title, code, voice}] */
  function funcsFor(game, state) {
    if (!state || !state.account) return [];
    return game.codes.filter(function (c) {
      if (!c.funcTitle || (state.chapter || 1) < c.chapter) return false;
      if (!pickVariant(c, state) && !allowed(c.who, state.account)) return false;
      return whenOk(game, c, state.vars || {}, state.account);
    }).map(function (c) { return { title: c.funcTitle, code: c.code || '', voice: c.voice || '' }; });
  }

  /* В1 (06, 864; глава 3): ловушка, которая срабатывает от любого прибора, — код с trapAny на этом QR, доступный персонажу */
  function trapOf(game, state, raw) {
    var c = norm(raw);
    return c ? game.codes.filter(function (k) {
      return k.trap && k.trapAny && norm(k.code) === c && (state.chapter || 1) >= k.chapter && (pickVariant(k, state) || allowed(k.who, state.account)) && whenOk(game, k, state.vars || {}, state.account);
    })[0] || null : null;
  }

  /* Особый ответ персонажу: подходящий по «кому» и главе; конкретный персонаж важнее «всем», поздняя глава — ранней. */
  function pickVariant(code, state) {
    var best = null, score = -1;
    (code.variants || []).forEach(function (v) {
      if (!allowed(v.who, state.account)) return;
      if ((state.chapter || 1) < (v.chapter || 1)) return;
      var sc = (v.who.length ? 1000 : 0) + (v.chapter || 1);
      if (sc > score) { score = sc; best = v; }
    });
    return best;
  }

  /* Нужен ли центр: ограничение, «одна в руки», общий счёт, подписи. null — считать на телефоне. */
  function codeNeeds(r) {
    var c = r.code;
    if (!r.ok) return null;
    if (c.sign > 1) return { key: 'sign:' + c.id, sign: c.sign, window: c.signWindow };
    if (c.limit > 0 || c.perAcc || c.count === 'all') return { key: 'code:' + c.id, limit: c.limit, per: c.perAcc };
    return null;
  }

  /* Итог кода. n — номер выдачи (общий или этого персонажа), claim — ответ центра (если нужен).
     Возвращает {kind: open|denied|already|empty|mine|wait|offline, title, text, blocks, fresh, actions, left}. */
  function codeOutcome(game, state, r, n, claim) {
    var c = r.code, T = game.texts;
    var unlocked = state.unlocked || [];
    function pick(ids) {
      return ids.map(function (id) { return byId(game.blocks, id); })
        .filter(function (b) { return b && allowed(b.who, state.account); });
    }
    if (r.cond === false) return { kind: 'denied', title: c.whenMode === 'inactive' ? T.inactive : T.denied, text: c.whenText || whenWhy(game, c, state.vars, state.account), blocks: [], fresh: [], actions: [] };
    if (!r.ok) {
      var db = pick(c.deniedOpens);
      return { kind: 'denied', title: T.denied, text: c.denied, blocks: db, fresh: db.filter(function (b) { return unlocked.indexOf(b.id) < 0; }), actions: [] };
    }
    if (claim && !claim.ok) {
      if (claim.reason === 'wait') return { kind: 'wait', title: T.sign, text: 'Подписей: ' + claim.have + ' из ' + claim.need + '. Второй персонаж должен ввести тот же код.', blocks: [], fresh: [], actions: [] };
      if (claim.reason === 'offline') return { kind: 'offline', title: T.offline, text: '', blocks: [], fresh: [], actions: [] };
      if (claim.reason === 'mine') return { kind: 'mine', title: T.mine, text: c.mineText, blocks: [], fresh: [], actions: [] };
      return { kind: 'empty', title: T.empty, text: c.emptyText, blocks: [], fresh: [], actions: [] };
    }
    var src = r.variant || c;
    var texts = [src.answer].concat(src.answers || []);
    var text;
    if (texts.length === 1) text = texts[0];
    else if (src.order === 'random') text = texts[Math.floor(Math.random() * texts.length)];
    else text = texts[Math.max(0, Math.min(texts.length - 1, (n || 1) - 1))];
    var blocks = pick(src.opens);
    var fresh = blocks.filter(function (b) { return unlocked.indexOf(b.id) < 0; });
    var left = claim && c.limit > 0 && c.showLeft ? claim.left : null;
    var again = texts.length === 1 && blocks.length && !fresh.length && !c.actions.length && !c.limit && !c.perAcc && !blocks.some(function (b) { return b.hidden; });
    return { kind: again ? 'already' : 'open', title: again ? T.already : (claim && claim.signers ? T.signed : T.opened),
      text: text, blocks: blocks, fresh: fresh, actions: c.actions, left: left };
  }

  /* ---------- функции приложения по аккаунтам (Г1, Г2) ---------- */
  /* 'on' | 'hidden' | 'denied' | 'broken'. mods — включено/выключено кодами на этом телефоне. */
  function moduleState(game, acc, chapter, mods, id) {
    if (!acc) return 'hidden';
    if (RETIRED[id]) return 'hidden';
    var off = acc.modState[id] || 'hidden';
    var rt = mods && mods[id];
    if (rt === 'on') return 'on';
    if (rt === 'broken' || rt === 'denied' || rt === 'hidden') return rt;
    if (acc.modules.indexOf(id) < 0) return off;
    if ((chapter || 1) < (acc.modChapter[id] || 1)) return off;
    return 'on';
  }

  /* Приборы, доступные аккаунту: с начала (и с главы) или открытые кодом (opened). */
  /* inv — П55: {gone: {id: 1} — отдал, got: {id: 1} — получил от другого (виден, что бы ни было в «кому» и «с главы»)} */
  function appsFor(game, accId, chapter, opened, inv) {
    opened = opened || [];
    inv = inv || {};
    return game.apps.filter(function (a) {
      if ((inv.gone || {})[a.id]) return false;
      if ((inv.got || {})[a.id]) return !(a.till > 0 && (chapter || 1) > a.till);
      if (!allowed(a.who, accId)) return false;
      if (a.till > 0 && (chapter || 1) > a.till) return false;   // П54 (199): «ненужный» прибор — до конца главы till
      if (opened.indexOf(a.id) >= 0) return true;
      return a.start && (chapter || 1) >= a.chapter;
    });
  }

  /* ---------- действия (у кодов, правил, на пульте мастера) ---------- */
  var ACTIONS = {
    open: 'Открыть блоки', notify: 'Уведомление', alarm: 'Аварийный режим', dep: 'Зависимость', censor: 'Фильтр цензуры', lock: 'Блокировка приложений', final: 'Финал: ожидание и личное «после»', letterback: 'Письма вернулись', duel: 'Потасовка', speech: 'Речь с телефонов', topline: 'Строка вверху экрана', temp: 'Временный перехват', glitch: 'Сбой / состояние', fix: 'Убрать сбой',
    ask: 'Запрос «подтвердить / отклонить»', room: 'Отсек (открыть, закрыть, улучшить)', module: 'Функция приложения', app: 'Открыть прибор', chapter: 'Глава для всех', term: 'Переменная терминала',
    event: 'Событие (для правил и терминала)', countdown: 'Обратный отсчёт', vote: 'Голосование', color: 'Цвет интерфейса',
    torch: 'Вспышка (фонарик)', beep: 'Короткий сигнал', light: 'Свет (лента)', game: 'Мини-игра', spykind: 'Вид перехвата (шпионаж)', task: 'Задание (выполнено / открыть / снять)'
  };
  /* П16 (основа 2): события телефона — условие правила «на телефоне» (выполняет сам телефон). seconds — «дольше N с». */
  var PHONE_SENSORS = [['shake', 'встряхнули'], ['facedown', 'положили экраном вниз'], ['faceup', 'перевернули экраном вверх'], ['flip', 'перевернули (вниз или вверх)'],
    ['locked', 'экран заблокирован дольше N с (срабатывает при разблокировке)'], ['unlocked', 'экран не блокировали дольше N с'],
    ['away', 'экран включён, но игрок не в приложении дольше N с (свернул, смотрит другое)'], ['photo', 'сделан снимок камерой'], ['scan', 'отсканирован QR'],
    ['hands', 'взяли в руки (разблокирован и в руках; «дольше N с» — держат дольше N с)']];   // П25 (06, 149)
  // П17 (Т8-6 Б): когда работает правило «на самом телефоне»
  var PHONE_SCREEN = [['', 'всегда'], ['on', 'только при включённом экране'], ['off', 'только при выключенном экране']];
  /* П17: что выполняет служба Android (и в фоне): правила «на телефоне» этого персонажа в этой главе, кроме снимка и QR.
     net — готовые сообщения центру; local — что сделать на этом телефоне (вспышку, сигнал и шторку служба делает сама,
     остальное — приложение по событию t:'phone'). seconds — с, every — мс. */
  function phoneConfig(game, state) {
    var out = { rules: [] };
    if (!state || !state.account) return out;
    (game.rules || []).forEach(function (r) {
      if (r.on !== 'phone' || r.sensor === 'photo' || r.sensor === 'scan') return;
      if (r.who && r.who.length && r.who.indexOf(state.account) < 0) return;
      if (r.chapters && r.chapters.length && r.chapters.indexOf(state.chapter || 1) < 0) return;
      var x = expandActions(game, r.actions, { self: state.account, now: '{{now}}' });
      out.rules.push({ id: r.id, sensor: r.sensor, seconds: r.seconds || 0, every: (r.every || 0) * 1000, screen: r.screen || '', net: wireMessages(x.net), local: x.local });
    });
    // П25 (06, 149): служба следит, в руках ли телефон, если это где-то нужно (адресат «в руках», взлом)
    out.thr = game.handsThr || 0.08;   // П26
    out.hands = hackInGame(game) || (awayCfg(game).ask > 0 && (game.tasks || []).length > 0) || JSON.stringify(game.rules.concat(game.codes)).indexOf('"to":"hands"') >= 0 || (game.rules || []).some(function (r) { return r.sensor === 'hands'; });
    return out;
  }

  /* Разворачивает действия в сообщения протокола (docs/06_NETWORK.md).
     ctx: {self: id аккаунта или null (правила центра), now: время центра или '{{now}}'}.
     Возвращает {local: [действия для этого телефона], net: [сообщения центру]}. */
  function expandActions(game, actions, ctx) {
    var out = { local: [], net: [] };
    var now = ctx.now;
    function plus(ms) { return typeof now === 'number' ? now + ms : '{{now+' + ms + '}}'; }
    function targets(a) {
      // 'self' — тот, кто ввёл код (в правилах центра — все); [] — все; иначе — список аккаунтов
      if (a.to === 'hit') return ctx.hit ? ['acc:' + ctx.hit] : ctx.self ? 'self' : ['all'];
      if (a.to === 'master') return ['role:master'];   // Р5 (796, 811): уведомление — мастеру на пульт
      if (a.to === 'hands') return ['all'];   // П25 (06, 149): «тем, у кого телефон в руках» — решает сам телефон (body.hands)   // П20 (Т12-5 А): «тому, у кого сработало»
      if (a.to === 'self' || a.to == null) return ctx.self ? 'self' : ['all'];
      if (!a.to.length) return ['all'];
      return a.to.map(function (id) { return 'acc:' + id; });
    }
    function route(a, kind, body) {
      var to = targets(a);
      if (a.to === 'hands') body = Object.assign({}, body, { hands: true });
      if (to === 'self') out.local.push({ kind: kind, body: body });
      else out.net.push({ t: 'msg', to: to, kind: kind, body: body });
    }
    actions.forEach(function (a) {
      if (a.type === 'open') route(a, 'open', { blocks: a.blocks || [], title: a.title || '' });
      else if (a.type === 'notify') {
        var n = byId(game.notices, a.notice) || {};
        // П20 (основа 4): содержимое события идёт вместе с уведомлением; у действия можно перебить «в строку» (a.ticker)
        var nb = { title: a.title || n.title || '', text: a.text || n.text || '' };
        if (n.id) { var ne = normEvent(Object.assign({}, n)); EVENT_KEYS.forEach(function (k) { nb[k] = ne[k]; }); nb.ev = n.id; }
        if (a.ticker === true || a.ticker === false) nb.ticker = a.ticker;
        if (a.repeat != null && a.repeat !== '') nb.repeat = Math.max(0, +a.repeat || 0);
        if (a.to === 'master') { out.net.push({ t: 'msg', to: ['role:master'], kind: 'extra', body: { note: true, name: nb.title, text: nb.text } }); return; }
        if (a.dep || n.dep) nb.dep = true;   // П32 (06, 185): уведомление зависимости — молчит при первом чтении сюжетного файла
        route(a, 'notify', nb);
      } else if (a.type === 'unticker') { route(a, 'unticker', { ev: a.notice || '' });   // П20 (Т21-7 А): убрать событие из строки (пусто — все)
      } else if (a.type === 'glitch') route(a, 'glitch', { id: a.glitch });
      else if (a.type === 'fix') { if ((a.to == null || a.to === 'self') && ctx.self) out.local.push({ kind: 'fix', body: { id: a.glitch || '' } }); else route(a, 'fix', { id: a.glitch || '' }); }
      else if (a.type === 'module') route(a, 'module', { id: a.module, on: a.on || 'on' });
      else if (a.type === 'room') {
        // П57 (К5; 874): статус отсека — всем; открылся — уведомление всем один раз (id сообщения не повторяется у центра)
        var rm = byId(game.rooms || [], a.room), rs = a.st || 'open';
        if (rm) {
          out.net.push({ t: 'set', key: 'room:' + rm.id, value: { st: rs, at: now, ch: ctx.chapter || 0 }, local: true });
          if (roomRank(rs) >= 2 && !a.quiet && !(ctx.rooms && roomRank(ctx.rooms[rm.id]) >= 2)) out.net.push({ t: 'msg', id: 'room:' + rm.id + ':' + rs, to: ['all'], kind: 'notify', body: { title: (game.texts || {}).roomOpen || DEFAULT_TEXTS.roomOpen, text: rm.name } });
        }
      }
      else if (a.type === 'app') route(a, 'app', { id: a.app });
      else if (a.type === 'speech') out.net.push({ t: 'set', key: 'speech', value: a.on === false ? null : { id: a.speech || '', at: now }, local: true });   // П67
      else if (a.type === 'topline') out.net.push({ t: 'set', key: 'topline', value: a.text ? { text: a.text, until: +a.seconds > 0 ? plus(+a.seconds * 1000) : 0 } : null, local: true });
      else if (a.type === 'light') {   // С3-2: момент света; flash — короткое событие (sec пусто — сколько настроено в «Свете»), scene — показать именно это
        var lk = lightKey(a.key), ls = Math.max(0, Math.min(3600, +a.seconds || 0));
        if (a.op === 'auto') out.net.push({ t: 'set', key: 'lightscene', value: null, local: true });
        else if (lk && a.op === 'scene') out.net.push({ t: 'set', key: 'lightscene', value: { key: lk, at: now }, local: true });
        else if (lk) out.net.push({ t: 'set', key: 'light:' + lk, value: a.op === 'off' ? null : a.op === 'on' ? { at: now, until: 0 } : ls ? { at: now, until: plus(ls * 1000) } : { at: now, ev: true }, local: a.op === 'on' || a.op === 'off' });
      }
      else if (a.type === 'duel') out.net.push({ t: 'set', key: 'duelreq', value: { at: now, to: Array.isArray(a.to) ? a.to : [] }, local: true });   // П64
      else if (a.type === 'temp') {   // П61: открыть персонажам / больше не открывать никому
        if (a.op === 'stop') out.net.push({ t: 'set', key: 'temp:stop', value: { at: now }, local: true });
        else (a.to === 'self' || a.to == null ? (ctx.self ? [ctx.self] : tempWho(game)) : Array.isArray(a.to) && a.to.length ? a.to : tempWho(game)).forEach(function (id) { out.net.push({ t: 'set', key: 'temp:' + id, value: { at: now }, local: id === ctx.self }); });
      }
      else if (a.type === 'censor') {   // П60 (354, 405 (8)): общий ключ censor:all или censor:<персонаж>
        var ct = a.to === 'self' || a.to == null ? (ctx.self ? [ctx.self] : ['all']) : Array.isArray(a.to) && a.to.length ? a.to : ['all'];
        ct.forEach(function (id) { out.net.push({ t: 'set', key: 'censor:' + id, value: a.op === 'hold' ? { until: plus(Math.max(1, +a.sec || 60) * 1000), at: now } : { off: a.op !== 'on', at: now }, local: id === ctx.self || id === 'all' }); });
      }
      else if (a.type === 'lock') out.net.push({ t: 'set', key: 'lock', value: { on: a.on !== false, at: now }, local: true });   // П71 (867)
      else if (a.type === 'final') out.net.push({ t: 'set', key: 'final', value: a.st === 'off' ? null : { st: a.st === 'after' ? 'after' : 'wait', end: Math.max(0, Math.min(3, +a.end || 0)), at: now }, local: true });   // П72 (204)
      else if (a.type === 'letterback') out.net.push({ t: 'set', key: 'letterback', value: { at: now }, local: true });   // П72 (203)
      else if (a.type === 'dep') route(a, 'depset', { dep: a.dep || '', op: a.op || 'calm' });   // П59
      // П56 (К4-г; 06, 176): запрос персонажу — ответ уходит событием (терминалу и правилам)
      else if (a.type === 'ask') route(a, 'ask', { id: a.id || String(a.title || '') + '|' + String(a.text || ''), title: a.title || '', text: a.text || '', yes: a.yes || '', no: a.no || '', evYes: a.evYes || '', evNo: a.evNo || '' });
      else if (a.type === 'spykind') {
        // П28 (Т40-3 А, Т40-8 А): открыть / закрыть вид перехвата шпиону — состояние центра spyk:<id>:<вид> (видит пульт; действует со следующего подключения — Т40-9 Б)
        var sk = (a.accs || []).length ? a.accs : ctx.hit ? [ctx.hit] : ctx.self ? [ctx.self] : [];
        var kinds = SPY_KINDS.map(function (k) { return k[0]; }).filter(function (k) { return a[k]; });
        sk.forEach(function (id) { kinds.forEach(function (k) {
          out.net.push({ t: 'set', key: 'spyk:' + id + ':' + k, value: { on: a.on !== false, text: a.text || '', at: now }, local: id === ctx.self });
        }); });
      }
      else if (a.type === 'task') {
        // П47 (К6-а): «Задание → открыть» — общий ключ taskopen:<id>; «→ выполнено» — с телефона: проверяет и пишет сам телефон
        // (награду выдаёт он же); из правила центра / с пульта — ключ task:<id> (у each — у выбранных или у всех кандидатов),
        // награду выдаст телефон исполнителя (taskRewarder)
        var tk = byId(game.tasks || [], a.task);
        if (tk) tk = tn(tk);
        if (tk && a.op === 'open') out.net.push({ t: 'set', key: 'taskopen:' + tk.id, value: { at: now }, local: true });
        // П53 (06, 946 (3)): «→ снять» — общий ключ taskdrop:<id>: незакрытое снимет любой телефон в сети (выполненное останется)
        else if (tk && a.op === 'drop') out.net.push({ t: 'set', key: 'taskdrop:' + tk.id, value: (a.accs || []).length ? { at: now, accs: a.accs.slice() } : { at: now }, local: true });
        else if (tk && ctx.self) out.local.push({ kind: 'task', body: { id: tk.id } });
        else if (tk) (tk.mode === 'each' ? ((a.accs || []).length ? a.accs : taskCands(game, tk)) : ['']).forEach(function (id) {
          out.net.push({ t: 'set', key: taskKey(tk.id, id), value: { st: 'done', acc: id || (ctx.hit || ''), at: now, by: ctx.by || 'rule' } });
        });
      }
      else if (a.type === 'torch') route(a, 'torch', { n: Math.max(1, Math.min(20, +a.n || 3)) });   // П16: мигнуть вспышкой N раз
      else if (a.type === 'game') route(a, 'game', { id: a.game || '', level: Math.max(1, +a.level || 1) });   // П25 (06, 147): запустить мини-игру
      else if (a.type === 'beep') {   // П16: короткий сигнал; П41: loud — «громко, из динамика» (Т61-3 в), quiet — на ползунке «Тихий» (06, 828)
        var bp = { sound: a.sound || 'beep', vibrate: a.vibrate !== false };
        if (a.loud === true) bp.loud = true;
        if (a.quiet === true) bp.quiet = true;
        route(a, 'beep', bp);
      }
      else if (a.type === 'color') route(a, 'color', a.mode === 'set' ? { set: a.color || '' } : a.mode === 'any-on' ? { any: true } : a.mode === 'any-off' ? { any: false } : { offer: true });
      else if (a.type === 'alarm') {
        var al = byId(game.alarms, a.alarm) || {};
        var v = a.on === false ? { on: false, at: now } : { on: true, id: al.id || a.alarm, title: al.title || game.texts.alarm, text: al.text || '',
          red: al.red !== false, full: al.full !== false, siren: al.siren !== false, vibrate: al.vibrate !== false, torch: al.torch !== false, jam: al.jam !== false, sirenSec: al.sirenSec == null ? 10 : al.sirenSec, at: now };
        // П20 (Т20-3 А): «только этому телефону» (a.one) — авария у того, кто ввёл код (у кого сработало, у выбранных a.accs)
        if (a.one) {
          var ids1 = (a.accs || []).length ? a.accs : ctx.hit ? [ctx.hit] : ctx.self ? [ctx.self] : [];
          ids1.forEach(function (id) { out.net.push({ t: 'set', key: 'alarm@' + id, value: v, local: id === ctx.self }); });
        } else out.net.push({ t: 'set', key: 'alarm', value: v, local: true });
      } else if (a.type === 'chapter') out.net.push({ t: 'set', key: 'chapter', value: { n: +a.n || 1, at: now }, local: true });
      else if (a.type === 'term') {
        // П13 (Т4-3): общая переменная — состояние центра «var:имя» (видят телефоны и терминал); иначе — только терминалу
        var vn = String(a.name || '').replace(/^\$/, ''), sv = sharedVar(game, vn), add = a.op === 'add';
        var n = add ? Number(String(a.value).replace(',', '.')) || 0 : termValue(a.value);
        if (sv && sv.personal) {
          // П20 (Т12-4 А): личная — у того, кто ввёл код / чей телефон (self), у того, у кого сработало правило (hit),
          // у выбранных (a.accs; '*' — у всех), в правиле центра без выбора — у всех
          var ids = (a.accs || []).indexOf('*') >= 0 ? accIds(game) : (a.accs || []).length ? a.accs.slice() : ctx.hit ? [ctx.hit] : ctx.self ? [ctx.self] : accIds(game);
          ids.forEach(function (id) {
            var k = 'var:' + vn + '@' + id, cur2 = varValue(game, ctx.vars || {}, vn, id);
            out.net.push(add ? { t: 'set', key: k, add: n, base: num(initOf(sv, id)), value: clampVar(game, vn, num(cur2) + n, id).value } : { t: 'set', key: k, value: clampVar(game, vn, n, id).value });
          });
        } else if (sv) {
          var cur = ctx.vars && ctx.vars.hasOwnProperty(vn) ? ctx.vars[vn] : sv.value;
          out.net.push(add ? { t: 'set', key: 'var:' + vn, add: n, base: num(sv.value), value: clampVar(game, vn, num(cur) + n).value } : { t: 'set', key: 'var:' + vn, value: clampVar(game, vn, n).value });
        } else {
          var o = {};
          o[vn] = n;
          out.net.push({ t: 'msg', to: ['role:terminal'], kind: 'term', body: add ? { add: o } : { set: o } });
        }
      }
      else if (a.type === 'event') out.net.push({ t: 'msg', to: ['role:terminal'], kind: 'event', body: { name: a.name } });
      else if (a.type === 'countdown') {
        out.net.push({ t: 'set', key: 'countdown', local: true, value: a.on === false ? { on: false } :
          { on: true, title: a.title || '', until: plus((+a.seconds || 60) * 1000), at: now, line: !!a.line } });
      } else if (a.type === 'vote') {
        var vt = byId(game.votes, a.vote);
        if (vt) out.net = out.net.concat(voteMessages(vt, now));
      }
    });
    // П20: «{{личная}}» в сообщениях — того, кто ввёл код или у кого сработало правило
    var pa = ctx.hit || ctx.self;
    if ((game.shared || []).some(function (v) { return v.personal; })) out.net = out.net.map(function (m) { return m.t === 'msg' && m.body ? Object.assign({}, m, { body: pvBody(game, m.body, pa) }) : m; });
    return out;
  }

  function sharedVar(game, name) {
    name = String(name || '').replace(/^\$/, '');
    return (game.shared || []).filter(function (v) { return v.name === name; })[0] || null;
  }
  function num(v) { var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : 0; }

  /* ---------- П20: личные переменные «у каждого своя» и окно «за N минут» ----------
     Ключ центра личной — var:имя@id (id аккаунта); на телефоне state.vars['имя@id']. Окно — состояние центра
     win:имя[@id]:N (сумма прибавлений за N минут; центр считает, если окно есть в правиле, условии или шапке). */
  var WIN_MAX = 720;
  function pvKey(name, acc) { return acc ? name + '@' + acc : name; }
  function accIds(game) { return (game.accounts || []).map(function (a) { return a.id; }); }
  /* Персонаж по ссылке: id, номер сотрудника («#3» или «3»), имя или профессия (без регистра); нет — ''. */
  function accRef(game, ref) {
    ref = String(ref == null ? '' : ref).trim();
    if (!ref) return '';
    var l = ref.replace(/^#/, '').toLowerCase(), A = game.accounts || [];
    var a = A.filter(function (x) { return x.id === ref; })[0] || A.filter(function (x) { return x.num && String(x.num).toLowerCase() === l; })[0] ||
      A.filter(function (x) { return (x.name0 || '').toLowerCase() === l; })[0] ||
      A.filter(function (x) { return (x.name || '').toLowerCase() === l; })[0] || A.filter(function (x) { return (x.profession || '').toLowerCase() === l; })[0];
    return a ? a.id : '';
  }
  function initOf(v, acc) {
    if (v && v.personal && acc && v.byAcc && v.byAcc[acc] !== undefined && v.byAcc[acc] !== '' && v.byAcc[acc] !== null) return termValue(v.byAcc[acc]);
    return v ? v.value : undefined;
  }
  function maxOf(v, acc, def) { var m = v && v.personal && acc && v.maxBy ? +v.maxBy[acc] : 0; return m > 0 ? m : def; }
  /* Значение переменной: личная — у персонажа acc (нет — начальное этого персонажа), общая — общее. */
  function varValue(game, vals, name, acc) {
    var v = sharedVar(game, name);
    if (!v) return undefined;
    var k = v.personal ? pvKey(v.name, acc) : v.name;
    return vals && vals.hasOwnProperty(k) ? vals[k] : initOf(v, v.personal ? acc : '');
  }
  /* «За N минут»: сумма прибавлений (у личной — у персонажа acc); центр не прислал — 0. */
  function winValue(game, vals, name, acc, min) {
    var v = sharedVar(game, name), k = 'win:' + (v && v.personal ? pvKey(v.name, acc) : name) + ':' + min;
    return vals && vals.hasOwnProperty(k) ? vals[k] : 0;
  }
  /* Значения общих переменных (П13): из центра (vals — {имя: значение}), иначе начальные из пакета.
     П20: личная — своя (acc), и у каждого персонажа — «имя@id». */
  function sharedValues(game, vals, acc) {
    var out = {};
    (game.shared || []).forEach(function (v) {
      out[v.name] = varValue(game, vals, v.name, acc);
      if (v.personal) (game.accounts || []).forEach(function (a) { out[v.name + '@' + a.id] = varValue(game, vals, v.name, a.id); });
    });
    return out;
  }
  /* «{{имя}}» в тексте → значение общей переменной; да/нет — «да» / «нет»; неизвестное имя остаётся как есть.
     П20: личная — своя (acc); «{{имя@Инженер}}», «{{имя@#3}}» — у выбранного персонажа (Т12-3 А). */
  function fillVars(text, game, vals, acc) {
    if (!text || String(text).indexOf('{{') < 0 || !game || !(game.shared || []).length) return text;
    return String(text).replace(/\{\{\s*\$?([A-Za-z_][A-Za-z0-9_]*)(?:@([^{}]+?))?\s*\}\}/g, function (all, name, ref) {
      var sv = sharedVar(game, name);
      if (!sv) return all;
      var who = ref ? accRef(game, ref) : acc;
      if (ref && !who) return all;
      var x = varValue(game, vals, name, who);
      return x === true ? 'да' : x === false ? 'нет' : x == null ? '' : String(x);
    });
  }
  /* П20: в сообщениях центру «{{личная}}» — значение того, кто ввёл код или у кого сработало (центр подставит «имя@id»);
     «{{личная@ссылка}}» — у выбранного (id). Без персонажа — как есть (телефон подставит своё при показе). */
  function pvText(game, text, acc) {
    if (typeof text !== 'string' || text.indexOf('{{') < 0) return text;
    return text.replace(/\{\{\s*\$?([A-Za-z_][A-Za-z0-9_]*)(?:@([^{}]+?))?\s*\}\}/g, function (all, name, ref) {
      var sv = sharedVar(game, name);
      if (!sv || !sv.personal) return all;
      var who = ref ? accRef(game, ref) : acc;
      return who ? '{{' + name + '@' + who + '}}' : all;
    });
  }
  function pvBody(game, o, acc) {
    if (typeof o === 'string') return pvText(game, o, acc);
    if (Array.isArray(o)) return o.map(function (x) { return pvBody(game, x, acc); });
    if (o && typeof o === 'object') { var r = {}; Object.keys(o).forEach(function (k) { r[k] = pvBody(game, o[k], acc); }); return r; }
    return o;
  }

  /* Сравнение общей переменной с числом или текстом (как в центре, SgCenter.test): числа — числами,
     остальное — текстом без регистра и пробелов по краям (только = и !=); да/нет — «да»/«нет» (и true/false, 1/0). */
  function varTest(v, op, w) {
    op = op || '=';
    if (v === true || v === false) {
      var t = String(w == null ? '' : w).trim().toLowerCase();
      var yes = t === 'да' || t === 'true' || t === '1', no = t === 'нет' || t === 'false' || t === '0' || t === '';
      if (op === '=' ) return v ? yes : no;
      if (op === '!=') return v ? !yes : !no;
      v = v ? 1 : 0;
    }
    var x = Number(String(v == null ? '' : v).trim().replace(',', '.')), y = Number(String(w == null ? '' : w).trim().replace(',', '.'));
    var nx = v !== '' && v != null && isFinite(x), ny = w !== '' && w != null && isFinite(y);
    if (nx && ny) {
      if (op === '>') return x > y;
      if (op === '>=') return x >= y;
      if (op === '<') return x < y;
      if (op === '<=') return x <= y;
      if (op === '!=') return x !== y;
      return x === y;
    }
    var a = String(v == null ? '' : v).trim().toLowerCase(), b = String(w == null ? '' : w).trim().toLowerCase();
    if (op === '!=') return a !== b;
    if (op === '=') return a === b;
    return false;
  }
  /* Условия кода «когда» (Т4-5): все верны? vals — значения центра ({имя: значение}). */
  function whenOk(game, code, vals, acc) {
    if (!code.when || !code.when.length) return true;
    return code.when.every(function (w) { return varTest(whenValue(game, w, vals, acc), w.op, w.value); });
  }
  /* П20: значение для условия «когда»: своя или чужая (w.acc) личная, «за N мин» (w.win). */
  function whenValue(game, w, vals, acc) {
    var who = w.acc ? accRef(game, w.acc) || w.acc : acc;
    return w.win ? winValue(game, vals, w.var, who, w.win) : varValue(game, vals, w.var, who);
  }
  /* Почему «когда» не выполнено (ответ по умолчанию, П15): «Энергия: нужно не меньше 8, сейчас 5». */
  function whenWhy(game, code, vals, acc) {
    var bad = (code.when || []).filter(function (w) { return !varTest(whenValue(game, w, vals, acc), w.op, w.value); });
    return bad.map(function (w) {
      var sv = sharedVar(game, w.var), x = whenValue(game, w, vals, acc), op = WHEN_OPS.filter(function (o) { return o[0] === (w.op || '='); })[0];
      var show = function (y) { return y === true ? 'да' : y === false ? 'нет' : y == null || y === '' ? '—' : String(y); };
      return (sv && sv.label || w.var) + (w.win ? ' за ' + w.win + ' мин' : '') + ': нужно ' + (op ? op[1] : w.op) + ' ' + (w.value === '' ? '—' : w.value) + ', сейчас ' + show(x);
    }).join('\n');
  }
  var WHEN_OPS = [['>=', 'не меньше'], ['<=', 'не больше'], ['>', 'больше'], ['<', 'меньше'], ['=', 'равно'], ['!=', 'не равно']];

  /* Значение для переменной терминала: число — числом, да/нет — true/false, остальное — текстом. */
  function termValue(v) {
    if (typeof v !== 'string') return v;
    var t = v.trim();
    if (/^-?\d+(\.\d+)?$/.test(t.replace(',', '.'))) return Number(t.replace(',', '.'));
    if (/^(true|да|вкл)$/i.test(t)) return true;
    if (/^(false|нет|выкл)$/i.test(t)) return false;
    return v;
  }

  function voteMessages(v, now) {
    var id = v.id + '-' + (typeof now === 'number' ? now : '{{now}}');
    var until = typeof now === 'number' ? now + v.seconds * 1000 : '{{now+' + v.seconds * 1000 + '}}';
    var body = { on: true, id: id, title: v.title || v.name, options: v.options.slice(), until: until, to: v.to.slice(), term: v.term || '', win: !!v.win, quiet: !!v.quiet };   // П67 (885): win — окно сразу, quiet — итог только на терминале
    var closed = Object.assign({}, body, { on: false });
    return [{ t: 'set', key: 'vote', value: body },
      { t: 'set', key: 'vote', value: closed, delay: v.seconds * 1000 },
      { t: 'msg', to: ['role:terminal', 'role:master'], kind: 'vote-close', body: { id: id, term: v.term || '', options: v.options.slice() }, delay: v.seconds * 1000 + 300 }];
  }

  /* Правила для центра: события терминала, таймеры от начала главы, повторы (В6, Е3). */
  function centerRules(game) {
    var list = [], watched = {};
    function emit(actions, hit) {
      var x = expandActions(game, actions, { self: null, now: '{{now}}', hit: hit || null });
      return x.net.map(function (m) { var o = Object.assign({}, m); delete o.local; return o; });
    }
    function delayAll(items, ms) { return items.map(function (m) { var o = Object.assign({}, m); o.delay = (o.delay || 0) + ms; return o; }); }
    game.rules.forEach(function (r) {
      if (!r.actions.length) return;
      if (r.on === 'event' && r.event) list.push({ id: r.id, on: 'event', event: r.event, chapters: r.chapters, emit: emit(r.actions) });
      else if (r.on === 'chapter') list.push({ id: r.id, on: 'state', key: 'chapter', n: r.chapter, emit: delayAll(emit(r.actions), r.minutes * 60000) });
      else if (r.on === 'every' && r.minutes > 0) list.push({ id: r.id, on: 'every', every: r.minutes * 60000, chapters: r.chapters, emit: emit(r.actions) });
      else if (r.on === 'var' && r.var) {
        // П13 (Т4-3): общая переменная — когда условие станет верным (было ложным)
        // П20: личная — правило у каждого персонажа своё (или только у r.acc), действия «тому, у кого сработало» — ему;
        // «за N мин» — условие по сумме прибавлений за окно (снова — когда стало неверным и опять верным, Т13-4 А)
        var sv = sharedVar(game, r.var);
        pvAccs(sv, r.acc).forEach(function (id) {
          var part = id ? r.var + '@' + id : r.var;
          if (r.win) watch(part, r.win);
          list.push({ id: id ? r.id + '@' + id : r.id, on: 'state', key: r.win ? 'win:' + part + ':' + r.win : 'var:' + part, test: { op: r.op || '=', value: termValue(r.value) },
            init: r.win ? 0 : sv ? initOf(sv, id) : null, chapters: r.chapters, emit: emit(r.actions, id) });
        });
      }
      else if (r.on === 'skew') {
        // П49: признак пишут телефоны (SG.taskSkewKeys) — центр срабатывает, когда условие стало верным
        if (!r.side) list.push({ id: r.id, on: 'state', key: 'skew', test: { op: '=', value: true }, init: false, chapters: r.chapters, emit: emit(r.actions) });
        else (r.acc ? [r.acc] : accIds(game)).forEach(function (id) {
          list.push({ id: r.id + '@' + id, on: 'state', key: 'skew@' + id, test: { op: '=', value: r.side }, init: '', chapters: r.chapters, emit: emit(r.actions, id) });
        });
      }
      // П50 (К6-в; 748, 861): «день завершён» — телефоны пишут daydone:<глава> = true, когда нажали все (или мастер — за всех)
      else if (r.on === 'dayend') (game.chapters || []).forEach(function (c, i) {
        list.push({ id: r.id + '@' + (i + 1), on: 'state', key: 'daydone:' + (i + 1), test: { op: '=', value: true }, init: false, chapters: r.chapters, emit: emit(r.actions) });
      });
      // П54 (К7; 859): интерлюдия окончена — нажали все или вышло время
      else if (r.on === 'interend') (game.chapters || []).forEach(function (c, i) {
        list.push({ id: r.id + '@' + (i + 1), on: 'state', key: 'interdone:' + (i + 1), test: { op: '=', value: true }, init: false, chapters: r.chapters, emit: delayAll(emit(r.actions), (+r.minutes || 0) * 60000) });
      });
      else if (r.on === 'limit' && r.var) pvAccs(sharedVar(game, r.var), r.acc).forEach(function (id) {
        list.push({ id: id ? r.id + '@' + id : r.id, on: 'limit', key: 'var:' + r.var + (id ? '@' + id : ''), side: r.side || 'max', chapters: r.chapters, emit: emit(r.actions, id) });
      });
    });
    // П15: пределы общих переменных — центр не даёт выйти за них (и сообщает правилам «упёрлась в предел»); П20: у личной — у каждого свой
    limitedVars(game).forEach(function (name) {
      pvAccs(sharedVar(game, name), '').forEach(function (id) {
        var l = limitOf(game, name, id);
        if (!l || (l.min === '' && l.max === '')) return;
        var o = { id: 'lim-' + l.var + (id ? '@' + id : ''), on: 'bounds', key: 'var:' + l.var + (id ? '@' + id : ''), emit: [] };
        if (l.min !== '') o.min = l.min;
        if (l.max !== '') o.max = l.max;
        list.push(o);
      });
    });
    // П16 (Т7-2): начальные значения общих переменных — центру, чтобы «{{имя}}» в уведомлении было числом и до первой записи
    (game.shared || []).forEach(function (v) {
      pvAccs(v, '').forEach(function (id) {
        var x = initOf(v, id);
        if (x !== undefined && x !== null && x !== '') list.push({ id: 'init-' + v.name + (id ? '@' + id : ''), on: 'init', key: 'var:' + v.name + (id ? '@' + id : ''), value: termValue(x), emit: [] });
      });
    });
    // П20: окна «за N мин» из шапки и условий «когда» — центр считает и шлёт win:…; личные — персонажи (номер для терминала)
    ((game.header || {}).items || []).forEach(function (it) { if (it.win && sharedVar(game, it.var)) pvAccs(sharedVar(game, it.var), '').forEach(function (id) { watch(it.var + (id ? '@' + id : ''), it.win); }); });
    (game.codes || []).forEach(function (c) { (c.when || []).forEach(function (w) { if (w.win && sharedVar(game, w.var)) pvAccs(sharedVar(game, w.var), w.acc).forEach(function (id) { watch(w.var + (id ? '@' + id : ''), w.win); }); }); });
    // П23 (Т32-1 А): и окна из условий терминала (sgPersonalWin) — их кладёт в пакет «Опубликовать пакет» Twine
    (game.termWins || []).forEach(function (w) { if (sharedVar(game, w.var)) pvAccs(sharedVar(game, w.var), w.acc).forEach(function (id) { watch(w.var + (id ? '@' + id : ''), w.min); }); });
    Object.keys(watched).forEach(function (k) { list.push(watched[k]); });
    if ((game.shared || []).some(function (v) { return v.personal; })) {
      list.push({ id: 'accs', on: 'accs', list: (game.accounts || []).map(function (a) { return { id: a.id, num: a.num || '', name: a.name || '' }; }),
        vars: (game.shared || []).filter(function (v) { return v.personal; }).map(function (v) { return v.name; }), emit: [] });
    }
    function pvAccs(sv, only) { return sv && sv.personal ? (only ? [only] : accIds(game)) : ['']; }
    function watch(part, min) { var k = part + ':' + min; if (!watched[k]) watched[k] = { id: 'win-' + k, on: 'win', key: 'var:' + part, min: min, emit: [] }; }
    // П54 (К7; 859, 938): предел главы — день кончается сам; на паузе таймеры главы у центра стоят
    var pausedCh = [];
    (game.chapters || []).forEach(function (c, i) {
      var f = chapterFlow(game, i + 1);
      if (f.pause) pausedCh.push(i + 1);
      if (f.limit > 0) list.push({ id: 'chl-' + (i + 1), on: 'state', key: 'chapter', n: i + 1,
        emit: delayAll([{ t: 'set', key: 'daylimit:' + (i + 1), value: { at: '{{now}}' } }, { t: 'set', key: 'daydone:' + (i + 1), value: true }], f.limit * 60000) });
    });
    if (pausedCh.length) list.push({ id: 'pause', on: 'pause', list: pausedCh, emit: [] });
    // П47 (К6-а): задания — открыть по событию / через N мин от начала главы; выполнено по событию
    (game.tasks || []).map(tn).forEach(function (t) {
      var ok = { t: 'set', key: 'taskopen:' + t.id, value: { at: '{{now}}' } }, chs = [];
      for (var c = t.chapter; c <= taskLast(t); c++) chs.push(c);   // П52: и главы, до которой действует
      if (t.open === 'event' && t.openEvent) list.push({ id: 'tko-' + t.id, on: 'event', event: t.openEvent, chapters: chs, emit: [ok] });
      if (t.openMin > 0) list.push({ id: 'tkm-' + t.id, on: 'state', key: 'chapter', n: t.chapter,
        emit: delayAll([{ t: 'set', key: 'taskopen:' + t.id, value: { at: '{{now}}', late: true } }], t.openMin * 60000) });
      if (t.doneEvent) list.push({ id: 'tkd-' + t.id, on: 'event', event: t.doneEvent, chapters: chs, emit: emit([{ type: 'task', task: t.id }]) });
    });
    // П51 (Т83-16 а): сюжетный файл «не позже» — откроется сам у тех, кому виден (уже открыт — телефон ничего не покажет)
    (game.blocks || []).forEach(function (b) {
      if (b.story && b.openMin > 0 && b.chapter !== 0 && !b.start) list.push({ id: 'bkm-' + b.id, on: 'state', key: 'chapter', n: b.chapter || 1,
        emit: delayAll(emit([{ type: 'open', blocks: [b.id], to: b.who || [] }]), b.openMin * 60000) });
    });
    game.notices.forEach(function (n) {
      if (!n.chapter) return;
      list.push({ id: 'n-' + n.id, on: 'state', key: 'chapter', n: n.chapter,
        emit: delayAll(emit([{ type: 'notify', notice: n.id, to: n.to }]), n.minutes * 60000) });
    });
    // С3-2: свет — центр сам считает, что сообщить программе «Свет»
    var lr = lightRule(game);
    if (lr) list.push(lr);
    var ar = assistRule(game);
    if (ar) list.push(ar);   // С3-5
    game.votes.forEach(function (v) {
      if (v.every > 0) list.push({ id: 'v-' + v.id, on: 'every', every: v.every * 60000, chapters: v.chapters, emit: voteMessages(v, '{{now}}') });
    });
    return list;
  }

  /* ---------- помехи (В3) и искажённый текст до главы (М6) ---------- */
  function rng(seed) {
    var x = 0;
    for (var i = 0; i < String(seed).length; i++) x = (x * 31 + String(seed).charCodeAt(i)) | 0;
    return function () { x = (x * 1103515245 + 12345) | 0; return ((x >>> 8) & 0xffff) / 65536; };
  }
  var JAM = '#%&@$*?!░▒▓█<>/\\|=+~';
  function jam(text, level, seed) {
    if (!level) return text;
    var p = [0, 0.12, 0.35, 0.7][Math.min(3, level)];
    var r = rng(seed);
    return String(text).split('').map(function (ch) {
      if (/\s/.test(ch)) return r() < p / 3 ? '_' : ch;
      return r() < p ? JAM[Math.floor(r() * JAM.length)] : ch;
    }).join('');
  }
  var GARB = 'ΔΣΞΨΩλψ∆∑∂∫≈≠⌁⌇⍉⍜⎍⏃⏚⟟⟒⊥⊤⊢⊣';
  function garble(text, seed) {
    var r = rng(seed);
    return String(text).replace(/[^\s#*_~\-]/g, function (ch) { return r() < 0.8 ? GARB[Math.floor(r() * GARB.length)] : ch; });
  }

  /* Все коды пакета одной таблицей: мастер, входы, главы, коды игры. */
  /* П49: код бейджа по умолчанию — «ID-» и 5 знаков из id персонажа (одинаково на всех телефонах и в редакторе) */
  function badgeOf(id) {
    var x = 7, A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    String(id || '').split('').forEach(function (ch) { x = (x * 31 + ch.charCodeAt(0)) >>> 0; });
    for (var i = 0; i < 5; i++) { x = (x * 1103515245 + 12345) >>> 0; out += A[(x >>> 11) % A.length]; }
    return 'ID-' + out;
  }
  function badgeAcc(game, code) {
    var c = norm(code);
    return c ? (game.accounts || []).filter(function (a) { return norm(a.badge || badgeOf(a.id)) === c; })[0] || null : null;
  }
  function allCodes(game) {
    var out = [];
    out.push({ key: 'm', kind: 'master', code: game.masterCode, label: 'МАСТЕР', group: 'Мастер', obj: game,
      comment: 'masterComment', where: null });
    game.accounts.forEach(function (a) {
      out.push({ key: 'a' + a.id, kind: 'login', code: a.login, label: 'вход: ' + (a.name || '?'), group: 'Входы в аккаунты', obj: a,
        codeKey: 'login', comment: 'comment', where: 'where' });
    });
    // П49: личные QR бейджей (печать — вкладка «QR-коды»)
    game.accounts.forEach(function (a) {
      out.push({ key: 'b' + a.id, kind: 'badge', code: a.badge || badgeOf(a.id), label: 'бейдж: ' + (a.name || '?'), group: 'Бейджи персонажей', obj: a,
        codeKey: 'badge', comment: 'badgeComment', where: null });
    });
    game.chapters.forEach(function (c, i) {
      if (!i) return;
      out.push({ key: 'c' + c.id, kind: 'chapter', code: c.code, label: 'переход: ' + c.name, group: 'Главы', obj: c, chapter: i + 1,
        codeKey: 'code', comment: 'comment', where: 'where' });
    });
    game.codes.forEach(function (c) {
      var app = toolOf(game, c.app);
      out.push({ key: 'k' + c.id, kind: 'code', code: c.code, label: c.note || '', group: app ? 'Прибор «' + app.name + '»' : 'Коды', obj: c, chapter: c.chapter,
        codeKey: 'code', comment: 'comment', where: 'where', app: c.app || '' });
    });
    if (game.cabinet && game.cabinet.on && game.cabinet.code) out.push({ key: 'cab', kind: 'cabinet', code: game.cabinet.code, label: game.cabinet.name, group: 'Отсеки', obj: game.cabinet, codeKey: 'code', comment: 'comment', where: 'where' });   // П58
    if (game.rest && game.rest.on) {   // П66
      if (game.rest.code) out.push({ key: 'rest', kind: 'rest', code: game.rest.code, label: game.rest.name, group: 'Сцены', obj: game.rest, codeKey: 'code', comment: 'comment', where: 'where' });
      game.rest.music.forEach(function (m) { if (m.code) out.push({ key: 'm' + m.id, kind: 'rest', code: m.code, label: game.rest.name + ': ' + (m.title || m.file || '?'), group: 'Сцены', obj: m, codeKey: 'code', comment: 'comment', where: 'where' }); });
    }
    (game.bags || []).forEach(function (b) { if (b.code) out.push({ key: 'g' + b.id, kind: 'bag', code: b.code, label: b.name, group: 'Сцены', obj: b, codeKey: 'code', comment: 'comment', where: 'where' }); });   // П65
    (game.trips || []).forEach(function (b) { if (b.code) out.push({ key: 't' + b.id, kind: 'trip', code: b.code, label: b.name, group: 'Сцены', obj: b, codeKey: 'code', comment: 'comment', where: 'where' }); });
    (game.boxes || []).forEach(function (b) { if (b.code) out.push({ key: 'x' + b.id, kind: 'box', code: b.code, label: b.name, group: 'Отсеки', obj: b, codeKey: 'code', comment: 'comment', where: 'where' }); });
    (game.rooms || []).forEach(function (r) {   // П57
      if (r.code) out.push({ key: 'r' + r.id, kind: 'room', code: r.code, label: r.name, group: 'Отсеки', obj: r, codeKey: 'code', comment: 'comment', where: 'where' });
    });
    // П25: шпионаж текстом — коды прослушки, проверка линии, прервать
    if (game.spy && spyInGame(game)) {
      game.accounts.forEach(function (a) {
        if (a.spyCode) out.push({ key: 'y' + a.id, kind: 'spy', code: a.spyCode, label: 'прослушка: ' + (a.name || '?'), group: 'Шпионаж', obj: a, codeKey: 'spyCode', comment: 'spyComment', where: 'spyWhere' });
        (a.spyCodes || []).forEach(function (xc, i) {
          out.push({ key: 'y' + a.id + '-' + i, kind: 'spy', code: xc.code, label: 'прослушка: ' + (a.name || '?') + ' (' + spyKindsText(xc).toLowerCase() + ')', group: 'Шпионаж', obj: xc, codeKey: 'code', comment: 'comment', where: null });
        });
      });
      if (game.spy.checkCode) out.push({ key: 'yc', kind: 'spy', code: game.spy.checkCode, label: 'проверка линии', group: 'Шпионаж', obj: game.spy, codeKey: 'checkCode', comment: 'checkComment', where: null });
      if (game.spy.breakCode) out.push({ key: 'yb', kind: 'spy', code: game.spy.breakCode, label: 'прервать прослушку', group: 'Шпионаж', obj: game.spy, codeKey: 'breakCode', comment: 'breakComment', where: null });
    }
    out[0].codeKey = 'masterCode';
    out.splice(1, 0, { key: 's', kind: 'settings', code: game.settingsCode, label: 'настройки игрока', group: 'Мастер', obj: game,
      codeKey: 'settingsCode', comment: 'settingsComment', where: null });
    // П69: QR систем каскада (тот же QR у обычного кода — одна наклейка, второй раз не печатать)
    ((game.cascade && game.cascade.rows) || []).forEach(function (r) {
      if (r.code && !out.some(function (x) { return norm(x.code) === norm(r.code); })) out.push({ key: 'q' + r.id, kind: 'cascade', code: r.code, label: r.name, group: 'Сцены', obj: r, codeKey: 'code', comment: 'comment', where: 'where' });
    });
    return out;
  }

  /* Проблемы пакета — для редактора. Возвращает [{level: 'error'|'warn', text}] */
  /* П75: чем в пакете открыть файл, выдать предмет, выполнить задание — {app, block, task}: {id: 1}. Действия — у чего угодно (код,
     правило, задание, прочитанный файл, мини-игра, сбой, экспедиция…), поэтому обход всего пакета, а не список мест. Ещё: файл — «не
     позже», сцена потасовки, нажатие в шапке; задание — событие, осмотр, «как выполняется» (perf); предмет — на нём только ловушки «любым
     прибором» (выдавать его не надо). Сам себя никто не открывает: код прибора — этот прибор, «после прочтения» — этот файл, награда —
     своё задание. «Задание → открыть» и «→ снять» — не выполнение. */
  function packWays(game) {
    var w = { app: {}, block: {}, task: {} };
    function put(kind, id, own) { if (id && !(own && own[kind] === id)) w[kind][id] = 1; }
    function walk(x, own) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, own); }); return; }
      [x.opens, x.deniedOpens, x.type === 'open' ? x.blocks : null].forEach(function (l) { if (Array.isArray(l)) l.forEach(function (id) { put('block', id, own); }); });
      if (x.kind === 'block') put('block', x.block, own);
      if (x.type === 'app') put('app', x.app, own);
      if (x.type === 'task' && x.op !== 'open' && x.op !== 'drop') put('task', x.task, own);
      Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k], own); });
    }
    Object.keys(game).forEach(function (k) {
      (Array.isArray(game[k]) ? game[k] : [game[k]]).forEach(function (o) {
        if (!o || typeof o !== 'object') return;
        walk(o, k === 'codes' ? (o.app && !(o.trap && o.trapAny) ? { app: o.app } : null) : k === 'blocks' ? { block: o.id } : k === 'tasks' ? { task: o.id } : null);
      });
    });
    var onApp = {};
    (game.codes || []).forEach(function (c) { if (c.app) (onApp[c.app] = onApp[c.app] || []).push(c); });
    Object.keys(onApp).forEach(function (id) { if (onApp[id].every(function (c) { return c.trap && c.trapAny; })) w.app[id] = 1; });
    (game.blocks || []).forEach(function (b) { if (b.story && b.openMin > 0 && b.chapter !== 0) w.block[b.id] = 1; });
    var d = game.duel;
    if (d && d.on && d.scene) [d.fallInfo, d.fallSynth].forEach(function (id) { put('block', id); });
    (game.tasks || []).forEach(function (t) { if (t && (t.doneEvent || t.examApp || t.perf)) w.task[t.id] = 1; });
    return w;
  }
  /* ---------- ЦУ-3: ход главы для мастера — «Ход» и «почему не происходит» (src/player/flow.js) ----------
     Новых правил игры здесь нет: только читает пакет (задания, правила, termPlan — что терминал шлёт сам, см. claude/27) и то, что
     уже есть у центра: состояние st, info = {ev: {событие: {at, n}}, fired: {правило: когда}, at — с какого времени центр их записывает}.
     flowIndex(game) — чем в пакете даётся каждое событие, общая переменная, «открыть» и «выполнить» задания, файл: {k — что это, id}.
     flow(game, st, info, now) → { past, live, soon, wait: ход главы списками; why(k, id): разбор одного; give(acc): что дать без дела;
     find(текст); name(k, id) }. k: task, file, ev (событие), rule, var, code, game, psy, trip, casc, plan (строка termPlan), x (прочее). */
  var flowMemo = { g: null, ix: null };
  function flowIndex(game) {
    if (flowMemo.g === game && flowMemo.ix) return flowMemo.ix;
    var ix = { ev: {}, vr: {}, open: {}, done: {}, file: {} }, K = { tasks: 'task', rules: 'rule', blocks: 'block', codes: 'code', games: 'game', psy: 'psy', trips: 'trip' };
    function put(m, id, o) { if (!id) return; var l = m[id] || (m[id] = []); if (!l.some(function (x) { return x.k === o.k && x.id === o.id; })) l.push(o); }
    function walk(x, own) {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, own); }); return; }
      if (x.type === 'event') put(ix.ev, x.name, own);
      else if (x.type === 'term') put(ix.vr, String(x.name || '').replace(/^\$/, ''), Object.assign({ add: x.op === 'add' ? num(x.value) : null, set: x.op === 'add' ? null : x.value }, own));
      else if (x.type === 'task') { if (x.op !== 'drop') put(x.op === 'open' ? ix.open : ix.done, x.task, own); }
      [x.opens, x.type === 'open' ? x.blocks : null].forEach(function (l) { if (Array.isArray(l)) l.forEach(function (id) { if (!(own.k === 'block' && own.id === id)) put(ix.file, id, own); }); });
      if (x.kind === 'block') put(ix.file, x.block, own);
      Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k], own); });
    }
    Object.keys(game).forEach(function (k) {
      if (/^(termPlan|accounts|shared|cascade)$/.test(k)) return;
      (Array.isArray(game[k]) ? game[k] : [game[k]]).forEach(function (o, i) {
        if (o && typeof o === 'object') walk(o, { k: K[k] || 'x', id: K[k] ? o.id : k + ':' + (o.id || i), t: K[k] ? '' : o.name || o.title || k, who: o.owner ? [o.owner] : Array.isArray(o.who) && k !== 'rules' ? o.who : [] });
      });
    });
    ((game.cascade || {}).rows || []).forEach(function (r) { put(ix.ev, cascadeEvent(r), { k: 'casc', id: r.id, t: r.name }); });
    (game.termPlan || []).forEach(function (r, i) { if (r.event) put(ix.ev, r.event, { k: 'plan', id: i }); });
    flowMemo = { g: game, ix: ix };
    return ix;
  }
  /* с какого времени задание у персонажа: глава началась, открылось событием, закрыто последнее «после», назначено (ЦУ-1; было в over.js) */
  function taskSince(game, t, st, acc) {
    t = tn(t);
    var c = st.chapter || {}, at = t.chapter === c.n ? +c.at || 0 : 0;
    function closed(v) { return isClosed(v) ? +v.at || 0 : 0; }
    [st['taskopen:' + t.id], st['taskasg:' + t.id]].forEach(function (v) { if (v) at = Math.max(at, +v.at || 0); });
    t.after.forEach(function (id) { at = Math.max(at, closed(st[taskKey(id)]), closed(st[taskKey(id, acc)])); });
    return at;
  }
  function flow(game, st, info, now) {
    st = st || {}; info = info || {};
    var ix = flowIndex(game), T = (game.tasks || []).map(tn), C = st.chapter || {}, n = C.n || 1, c0 = +C.at || 0, FI = info.fired || {}, EV = info.ev || {}, plan = game.termPlan || [];
    var day = !!st['daydone:' + n], hold = dayPaused(game, st, n), off = st.auto === false, vals = {}, HIDE = /^(term|event|fix|censor)$/, LAG = 20000;   // LAG: центр говорит о сработавшем раз в полсекунды, связь бывает медленной
    Object.keys(st).forEach(function (k) { if (k.indexOf('var:') === 0) vals[k.slice(4)] = st[k]; });
    function acc(id) { var a = byId(game.accounts, id); return a ? a.name : id || '?'; }
    var all8 = (game.accounts || []).filter(function (a) { return !a.tester; }).map(function (a) { return a.id; });
    function accs(l) {
      if (!l || !l.length || l.length >= all8.length) return 'все';
      var no = all8.filter(function (id) { return l.indexOf(id) < 0; });
      return no.length <= 2 && l.length > 4 ? 'все, кроме: ' + no.map(acc).join(', ') : l.map(acc).join(', ');
    }
    function hm(t) { var m = Math.max(0, Math.floor((t - c0) / 60000)); return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }   // часы главы
    function was(t) { return !t ? '' : t >= c0 - 999 ? ' в ' + hm(t) : ' до начала этой главы'; }
    function dur(ms) { var m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + m % 60 + ' мин' : ''); }
    function when(t) { return hm(t) + ' (через ' + dur(t - now) + ')'; }
    function q(s) { s = String(s || ''); return s.indexOf('«') >= 0 ? s : '«' + s + '»'; }   // свои кавычки внутри — без внешних
    function memo(t) { return String(t.note || '').replace(/\s*Черновик агента.*$/, '').slice(0, 90); }   // комментарий мастеру
    function bare(s) { return String(s || '').replace(/^\s*(глава|пролог|интерлюдия|финал)[^:—«]{0,10}[:—]\s*/i, '').replace(/\s+$/, ''); }
    function chWord(l) { return l.filter(function (x) { return x > n; }).length ? 'в главе ' + Math.min.apply(null, l.filter(function (x) { return x > n; })) : 'в прошлых главах'; }

    /* ---------- названия ---------- */
    /* событие — словами: сцена терминала, задание, правило (если названо по-человечески), то, что его даёт; иначе — как есть */
    var labels = {}, byRule = {};   // byRule: названо сценой или правилом — это уже «что придёт», а не условие
    function evLabel(e) {
      if (labels[e]) return labels[e];
      labels[e] = e;   // круг: событие A от B, B от A
      var p = plan.filter(function (r) { return r.after === e && r.title && !r.min; })[0], t = T.filter(function (x) { return x.doneEvent === e; })[0], x, y;
      if (p) { byRule[e] = 1; return (labels[e] = p.title); }
      if (t) return (labels[e] = 'выполнено ' + q(t.title) + (t.who.length === 1 ? ' (' + acc(t.who[0]) + ')' : ''));
      x = (game.rules || []).filter(function (r) { return r.on === 'event' && r.event === e && bare(r.name) && bare(r.name).toLowerCase().indexOf(e.toLowerCase()) !== 0; }).sort(function (a, b) { return seen(b) - seen(a); })[0];
      if (x && seen(x)) { byRule[e] = 1; return (labels[e] = bare(x.name)); }
      y = (ix.ev[e] || []).filter(function (o) { return !/^(plan|x)$/.test(o.k); }).sort(function (a, b) { return (a.k === 'rule' ? 1 : 0) - (b.k === 'rule' ? 1 : 0); })[0];
      if (y) return (labels[e] = y.k === 'rule' ? name('rule', y.id) : { game: 'мини-игра ', psy: 'психотест ', block: 'прочли ', code: 'код ', task: 'выполнено ', trip: 'экспедиция ', casc: 'каскад: починили ' }[y.k] + q(y.k === 'casc' ? y.t : name(y.k, y.id)));
      x = x || (game.rules || []).filter(function (r) { return r.on === 'event' && r.event === e && r.name; })[0];
      return x ? (labels[e] = bare(x.name)) : e;
    }
    function name(k, id) {
      var o = k === 'task' ? byId(T, id) : k === 'file' || k === 'block' ? byId(game.blocks, id) : k === 'rule' ? byId(game.rules || [], id) : k === 'code' ? byId(game.codes, id) : k === 'game' ? byId(game.games || [], id) : k === 'psy' ? byId(game.psy || [], id) : k === 'trip' ? byId(game.trips || [], id) : null;
      if (k === 'ev') return evLabel(id);
      if (k === 'var') { var v = sharedVar(game, id); return (v && v.label) || id; }
      if (k === 'plan') return 'терминал: ' + evLabel((plan[id] || {}).event);
      if (!o) return String(id);
      return k === 'rule' ? bare(o.name) || id : k === 'code' ? bare(o.note) || o.qrName || o.id : k === 'game' ? o.name || o.title || o.id : o.title || o.name || o.id;
    }
    /* видно ли игрокам, что даёт правило (не только служебные переменные и события); minor — только сбой или сигнал: ловушки, пугалки */
    function minor(r) { return r.on === 'var' && !(r.actions || []).some(function (a) { return !HIDE.test(a.type) && !/^(glitch|alarm|beep|torch)$/.test(a.type); }); }
    function seen(r) { return (r.actions || []).some(function (a) { return !HIDE.test(a.type) && !(a.type === 'alarm' && a.on === false); }) ? 1 : 0; }
    function effect(a) {
      var o;
      if (a.type === 'open') return (a.blocks || []).length ? (a.blocks.length > 1 ? 'файлы ' : 'файл ') + a.blocks.slice(0, 3).map(function (id) { return q(name('file', id)); }).join(', ') + (a.blocks.length > 3 ? ' и ещё ' + (a.blocks.length - 3) : '') + (Array.isArray(a.to) && a.to.length ? ' — ' + accs(a.to) : '') : '';
      if (a.type === 'notify') { o = byId(game.notices, a.notice) || {}; return 'уведомление ' + q(a.title || o.title || a.text || o.text) + (Array.isArray(a.to) && a.to.length ? ' — ' + accs(a.to) : ''); }
      if (a.type === 'task') return (a.op === 'open' ? 'задание ' : a.op === 'drop' ? 'снимет задание ' : 'засчитает задание ') + q(name('task', a.task));
      if (a.type === 'room') { o = byId(game.rooms || [], a.room); return 'отсек ' + q(o ? o.name : a.room); }
      if (a.type === 'alarm') { if (a.on === false) return 'снимет аварию'; o = byId(game.alarms, a.alarm); return 'авария ' + q(o ? o.title || o.name : ''); }
      if (a.type === 'glitch') { o = byId(game.glitches || [], a.glitch); return 'сбой ' + q(o ? o.name : ''); }
      if (a.type === 'app') { o = toolOf(game, a.app); return 'прибор ' + q(o ? o.name : a.app); }
      if (a.type === 'event') return 'событие: ' + q(evLabel(a.name));
      if (a.type === 'light') { var lk = lightKeys(game).filter(function (x) { return x[0] === a.key; })[0]; return a.op === 'auto' ? 'свет — по ходу игры' : (a.op === 'off' ? 'уберёт свет ' : 'свет ') + q(lk ? lk[1] : a.key); }
      if (a.type === 'term') return name('var', String(a.name).replace(/^\$/, '')) + (a.op === 'add' ? ' ' + (num(a.value) < 0 ? '−' : '+') + Math.abs(num(a.value)) : ' = ' + a.value);
      return ACTIONS[a.type] || a.type;
    }
    function effects(l, all) { var o = {}; return (l || []).filter(function (a) { return all || !HIDE.test(a.type); }).map(effect).filter(function (t) { if (!t || o[t]) return false; o[t] = 1; return true; }); }

    /* ---------- что уже было ---------- */
    function evAt(e) { return EV[e] ? +EV[e].at || 0 : 0; }
    function firedAt(id) { var m = +FI[id] || 0; Object.keys(FI).forEach(function (k) { if (k.indexOf(id + '@') === 0) m = Math.max(m, +FI[k] || 0); }); return m; }
    function varNow(r) { return sharedVar(game, r.var) ? varValue(game, vals, r.var, r.acc || '') : vals[r.var]; }
    function testInit(r) { var v = sharedVar(game, r.var); return varTest(v ? initOf(v, r.acc || '') : null, r.op, r.value); }   // верно с самого начала — центр ждёт, пока станет неверным и снова верным
    function testNow(r) {
      if (r.win) return false;
      var v = sharedVar(game, r.var);
      return (v && v.personal ? (r.acc ? [r.acc] : accIds(game)) : ['']).some(function (id) { return varTest(varValue(game, vals, r.var, id), r.op, r.value); });
    }
    /* правило: done — сработало (at), time — по часам (at), late — срок или условие было, а не сработало, wait, next / past — не в этой главе */
    function ruleSt(r) {
      var f = firedAt(r.id), chs = r.on === 'chapter' ? [r.chapter] : r.chapters || [], here = !chs.length || chs.indexOf(n) >= 0, due, e;
      if (!here) return { s: chs.some(function (x) { return x > n; }) ? 'next' : 'past', at: f, chs: chs };
      if (f && (f >= c0 || !chs.length)) return { s: 'done', at: f };
      if (r.on === 'chapter') {
        if (!c0) return { s: 'wait', at: 0 };
        due = c0 + (+r.minutes || 0) * 60000;
        if (due > now - LAG) return { s: 'time', at: due };
        return { s: hold || off || (info.at && due > +info.at) ? 'late' : 'done', at: due };
      }
      e = r.on === 'event' ? evAt(r.event) : 0;
      if (e && (e >= c0 || !chs.length)) return { s: e < now - LAG && info.at && e > +info.at ? 'late' : 'done', at: e };
      if (r.on === 'var' && testNow(r) && !testInit(r)) return { s: 'late', at: 0 };
      return { s: 'wait', at: 0 };
    }
    /* строка termPlan: терминал шлёт событие через min минут после after (или от начала главы) */
    function planSt(r) {
      var a = r.after ? evAt(r.after) : c0, got = r.event ? evAt(r.event) : 0;
      if (r.ch !== n) return { s: r.ch > n ? 'next' : 'past', chs: [r.ch] };
      if (got && got >= c0) return { s: 'done', at: got };
      if (!a || a < c0) return { s: 'wait' };
      a += r.min * 60000;
      return { s: a > now ? 'time' : 'late', at: a };
    }

    /* ---------- задания ---------- */
    function taskSt(t) {
      var cands = taskCands(game, t), A = taskAssignees(game, t, st), key = st[taskKey(t.id)];
      var dn = t.mode === 'each' ? cands.filter(function (id) { return isClosed(st[taskKey(t.id, id)]); }) : isClosed(key) ? [key.acc || A[0] || ''] : [];
      var all = t.mode === 'each' ? cands.length && dn.length === cands.length : dn.length;
      if (all) return { s: 'done', at: t.mode === 'each' ? Math.max.apply(null, dn.map(function (id) { return +st[taskKey(t.id, id)].at || 0; })) : +key.at || 0, who: dn, drop: t.mode === 'each' ? dn.every(function (id) { return isGone(st[taskKey(t.id, id)]); }) : isGone(key), by: t.mode === 'each' ? '' : key.by };
      if (!taskIn(t, n)) return { s: t.chapter > n ? 'next' : 'past', chs: [t.chapter] };
      var who = cands.filter(function (id) { var x = taskStatus(game, t, id, st, n); return x === 'now' || x === 'offer'; });
      if (who.length) return { s: 'now', who: who, at: Math.min.apply(null, who.map(function (id) { return taskSince(game, t, st, id); })), offer: who.every(function (id) { return taskStatus(game, t, id, st, n) === 'offer'; }), dn: dn.length, of: cands.length };
      if (taskIsOpen(game, t, st, '')) return { s: 'asg', who: cands, at: taskSince(game, t, st, '') };
      return { s: 'wait', who: cands, late: t.openMin > 0 && c0 && t.chapter === n ? c0 + t.openMin * 60000 : 0 };
    }
    /* строка «кто держит»: что даёт событие, переменную, файл — и в каком это состоянии. go: now — делают, act — ждёт игроков, time, late, wait, done */
    function src(o, depth) {
      var x, r, s;
      if (o.k === 'task') {
        x = byId(T, o.id); s = taskSt(x);
        return { k: 'task', id: o.id, go: s.s === 'asg' ? 'act' : s.s === 'next' || s.s === 'past' ? 'no' : s.s, at: s.at, t: 'задание ' + q(x.title) + ' — ' + (s.s === 'done' ? 'выполнено' + was(s.at) : s.s === 'now' ? accs(s.who) + ', ' + (s.offer ? 'решает' : 'идёт ' + dur(now - s.at)) : s.s === 'asg' ? 'ждёт назначения' : s.s === 'wait' ? 'ещё не открыто' : chWord(s.chs)) };
      }
      if (o.k === 'rule') {
        r = byId(game.rules || [], o.id); s = ruleSt(r);
        return { k: 'rule', id: o.id, go: s.s === 'next' || s.s === 'past' ? 'no' : s.s, at: s.at, t: q(bare(r.name) || r.id) + ' — ' + ({ done: 'было' + was(s.at), time: 'по часам: ' + when(s.at), late: 'должно было случиться' + (s.at ? ' в ' + hm(s.at) : ''), next: chWord(s.chs || []), past: chWord(s.chs || []) }[s.s] || need(r)) };
      }
      if (o.k === 'plan') {
        r = plan[o.id]; s = planSt(r);
        return { k: r.after ? 'ev' : '', id: r.after, go: s.s === 'next' || s.s === 'past' ? 'no' : s.s === 'late' ? 'act' : s.s, at: s.at, t: 'терминал' + (s.s === 'done' ? ' — было' + was(s.at) : s.s === 'time' ? ' сам: ' + when(s.at) : s.s === 'late' ? ' сам: обычно к ' + hm(s.at) + ', ждём ' + dur(now - s.at) : ' сам' + (r.min ? ' через ' + dur(r.min * 60000) : '') + ' после ' + q(evLabel(r.after)) + (s.s === 'wait' ? '' : ' ' + chWord(s.chs))) };
      }
      if (o.k === 'psy') { x = byId(game.psy, o.id); s = st['psydone:' + o.id]; return { k: '', go: s ? 'done' : 'act', at: s && s.at, t: 'психотест ' + q(x.title) + (s ? ' — проведён' : ' — проводит ' + acc(x.by)) }; }
      if (o.k === 'trip') { x = byId(game.trips, o.id); return { k: '', go: st['tripdone:' + o.id] ? 'done' : 'act', t: 'экспедиция ' + q(x.name) + (st['tripdone:' + o.id] ? ' — пройдена' : '') }; }
      if (o.k === 'code') { x = byId(game.codes, o.id); return { k: '', go: (x.chapter || 1) > n ? 'no' : 'act', t: 'код ' + q(name('code', o.id)) + ((x.chapter || 1) > n ? ' — с главы ' + x.chapter : ' — сканируют: ' + accs(x.who)) }; }
      if (o.k === 'game') return { k: '', go: 'act', t: 'мини-игра ' + q(name('game', o.id)) };
      if (o.k === 'block') { x = byId(game.blocks, o.id); return { k: 'file', id: o.id, go: x.chapter > n ? 'no' : 'act', t: 'прочтут файл ' + q(x.title) + ' — ' + accs(x.who) }; }
      if (o.k === 'casc') return { k: '', go: 'act', t: 'каскад: починят ' + q(o.t) };
      x = { bags: 'багаж ', boxes: 'ящик ', glitches: 'починят сбой ', notices: 'уведомление ', rooms: 'отсек ', deps: 'зависимость ', apps: 'прибор ', votes: 'голосование ', speeches: 'речь ', duel: 'потасовка', scene: 'сцена', cabinet: 'шкафчик ', rest: 'рекреация' }[String(o.id).split(':')[0]];
      return { k: '', go: 'act', t: x ? x + (/ $/.test(x) ? q(o.t) : '') : o.t || o.id };
    }
    /* чего ждёт правило — коротко */
    function need(r) {
      if (r.on === 'event') return 'ждёт события: ' + q(evLabel(r.event));
      if (r.on === 'chapter') return 'через ' + dur(r.minutes * 60000) + ' от начала главы';
      if (r.on === 'var') return 'ждёт: ' + name('var', r.var) + (r.acc ? ' (' + acc(r.acc) + ')' : '') + '; ' + count(r);
      return { interend: 'ждёт конца интерлюдии', dayend: 'ждёт конца дня', every: 'повторяется каждые ' + r.minutes + ' мин', limit: 'ждёт предела переменной', phone: 'ждёт действия на самом телефоне', skew: 'ждёт перекоса влияния', chapter: '' }[r.on] || 'ждёт своего условия';
    }
    function count(r) { return 'нужно ' + ({ '=': '', '!=': 'не ' }[r.op] == null ? r.op.replace('>=', '≥').replace('<=', '≤') + ' ' : { '=': '', '!=': 'не ' }[r.op]) + r.value + ', сейчас ' + String(varNow(r) == null ? '—' : varNow(r)); }
    /* кто даёт событие или переменную — самое близкое сверху */
    var ORD = { late: 0, now: 1, act: 2, time: 3, wait: 4, no: 6, done: 5 };
    function givers(k, id, only) {
      var l = (k === 'ev' ? ix.ev : k === 'var' ? ix.vr : k === 'file' ? ix.file : k === 'open' ? ix.open : ix.done)[id] || [];
      if (k === 'ev' && !l.length) l = T.filter(function (t) { return t.doneEvent === id; }).map(function (t) { return { k: 'task', id: t.id }; });   // присылает терминал, когда сделают это задание
      if (only) { var own = l.filter(function (o) { return !(o.who || []).length || o.who.indexOf(only) >= 0; }); if (own.length) l = own; }   // личная переменная: чужая вещь её не даст
      l = l.map(function (o) { return src(o); });
      return l.filter(function (x, i) { return !l.some(function (y, j) { return j < i && y.t === x.t; }); }).sort(function (x, y) { return ORD[x.go] - ORD[y.go] || (x.at || 0) - (y.at || 0); });
    }
    /* корень: на чём всё держится прямо сейчас — {d: сколько шагов, x: строка src} */
    function root(k, id, path, only) {
      path = path || [];
      if (path.length > 7 || path.indexOf(k + id) >= 0) return null;
      var p2 = path.concat([k + id]), l = givers(k, id, only).filter(function (x) { return x.go !== 'no' && x.go !== 'done'; }), best = null;
      if (k === 'ev' && !l.length) return { d: 0, x: { k: 'ev', id: id, go: 'act', t: 'терминал или мастер: ' + q(evLabel(id)) } };
      l.forEach(function (x) {
        var y = x.go !== 'wait' ? { d: 0, x: x } : null, r, t;
        if (!y && x.k === 'rule') { r = byId(game.rules, x.id); y = r.on === 'event' ? root('ev', r.event, p2) : r.on === 'var' ? root('var', r.var, p2, r.acc) : { d: 0, x: x }; }
        else if (!y && x.k === 'ev') y = root('ev', x.id, p2);
        else if (!y && x.k === 'task') y = taskRoot(byId(T, x.id), p2);
        if (!y) return;
        if (x.go === 'wait') y = { d: y.d + 1, x: y.x };
        if (!best || y.d < best.d || (y.d === best.d && ORD[y.x.go] < ORD[best.x.go])) best = y;
      });
      return best;
    }
    function taskRoot(t, path) {
      var a = t.after.filter(function (id) { return id !== t.id && !taskDoneFor(game, id, st, ''); })[0];
      if (a) { var x = src({ k: 'task', id: a }); if (x.go !== 'wait' || path.length > 7 || path.indexOf('t' + a) >= 0) return { d: 0, x: x }; x = taskRoot(byId(T, a), path.concat(['t' + a])); return x && { d: x.d + 1, x: x.x }; }
      if (t.openEvent) return root('ev', t.openEvent, path);
      return { d: 0, x: { k: 'task', id: t.id, go: 'act', t: 'открывает мастер: ' + q(t.title) } };
    }

    /* ---------- что ждёт события или переменной ---------- */
    function users(e) {
      return { rules: (game.rules || []).filter(function (r) { return r.on === 'event' && r.event === e && (!(r.chapters || []).length || r.chapters.indexOf(n) >= 0); }),
        open: T.filter(function (t) { return t.openEvent === e && taskIn(t, n); }), done: T.filter(function (t) { return t.doneEvent === e && taskIn(t, n); }),
        plan: plan.filter(function (r) { return r.ch === n && r.after === e; }) };
    }
    function givesOf(e) {   // что случится, когда событие придёт, — видимое игрокам
      var u = users(e), out = [];
      u.plan.forEach(function (r) { if (r.title && out.indexOf(r.title) < 0 && r.min < 3) out.push(r.title); });
      u.rules.forEach(function (r) { out = out.concat(effects(r.actions)); });
      if (u.open.length) out.push((u.open.length > 1 ? 'задания ' : 'задание ') + u.open.slice(0, 4).map(function (t) { return q(t.title); }).join(', ') + (u.open.length > 4 ? ' и ещё ' + (u.open.length - 4) : ''));
      return out.filter(function (x, i) { return out.indexOf(x) === i; });
    }
    function hidden(e) { return users(e).rules.reduce(function (l, r) { return l.concat(effects((r.actions || []).filter(function (a) { return HIDE.test(a.type); }), true)); }, []); }

    /* ---------- списки: случилось, идёт, скоро, ждёт ---------- */
    function lists() {
      var past = [], live = [], soon = [], wait = [], late = [], hand = [];
      if (c0) past.push({ at: c0, t: 'Глава началась', k: '' });
      Object.keys(EV).forEach(function (e) {
        if (evAt(e) < c0 || !c0) return;
        var u = users(e), g = givesOf(e);
        if (!u.rules.length && !u.open.length && !u.plan.length) return;
        past.push({ at: evAt(e), k: 'ev', id: e, t: cap(evLabel(e)), sub: g, tech: !g.length, tk: u.done.map(function (t) { return t.id; }) });
      });
      T.forEach(function (t) {
        if (!taskIn(t, n)) return;
        var s = taskSt(t);
        if (s.s === 'done') { if (s.at >= c0) past.push({ at: s.at, k: 'task', id: t.id, t: (s.drop ? 'Снято ' : 'Выполнено ') + q(t.title), sub: s.drop || !s.who.filter(Boolean).length ? [] : [accs(s.who.filter(Boolean))] }); }
        else if (s.s === 'now') live.push({ at: s.at, k: 'task', id: t.id, t: t.title, sub: [accs(s.who) + (t.mode === 'each' ? ' · выполнили ' + s.dn + ' из ' + s.of : '') + (s.offer ? ' · решает, брать ли' : '')], opt: !!t.opt });
        else if (s.s === 'asg') live.push({ at: s.at, k: 'task', id: t.id, t: t.title, sub: ['ждёт назначения'], warn: true, opt: !!t.opt });
      });
      plan.forEach(function (r) {
        if (r.ch !== n || !c0) return;
        var a = (r.after ? evAt(r.after) : c0), at = a + r.min * 60000;
        if (!a || a < c0) return;
        if (r.title && r.takes > 0) {
          if (at <= now && now < at + r.takes * 60000 && !day) live.push({ at: at, until: at + r.takes * 60000, k: r.after ? 'ev' : '', id: r.after, t: r.title, sub: [(r.who || []).length ? accs(r.who) : 'все у терминала'], scene: true });
          else if (at > now) soon.push({ at: at, k: r.after ? 'ev' : '', id: r.after, t: r.title, sub: (r.who || []).length ? [accs(r.who)] : [], scene: true });
          else if (!r.after) past.push({ at: at, k: '', t: r.title, sub: [] });
        } else if (r.event && at > now && !(evAt(r.event) >= c0)) { var g = givesOf(r.event); soon.push({ at: at, k: 'ev', id: r.event, t: cap(evLabel(r.event)), sub: g, tech: !g.length }); }
      });
      (game.rules || []).forEach(function (r) {
        if (!(r.actions || []).length) return;
        var s = ruleSt(r), tech = !seen(r), g = effects(r.actions);
        if (r.on === 'chapter' && r.chapter === n) {
          if (s.s === 'time') soon.push({ at: s.at, k: 'rule', id: r.id, t: cap(bare(r.name)), sub: g, tech: tech });
          else if (s.s === 'done') past.push({ at: s.at, k: 'rule', id: r.id, t: cap(bare(r.name)), sub: g, tech: tech });
        } else if (r.on !== 'event' && s.s === 'done' && s.at >= c0) past.push({ at: s.at, k: 'rule', id: r.id, t: cap(bare(r.name)), sub: g, tech: tech });
        if (s.s === 'late' && !hold && !off) late.push({ at: s.at, k: 'rule', id: r.id, t: cap(bare(r.name)), sub: g, tech: tech });
      });
      // «не позже»: открывается само — близкие по часам
      T.forEach(function (t) { var s = taskIn(t, n) ? taskSt(t) : {}; if (s.s === 'wait' && s.late && s.late > now && s.late - now < 600000) soon.push({ at: s.late, k: 'task', id: t.id, t: 'Откроется само: ' + q(t.title), sub: [] }); });
      (game.blocks || []).forEach(function (b) { if (b.story && b.openMin > 0 && b.chapter === n && !b.start && c0) { var at = c0 + b.openMin * 60000; if (at > now && at - now < 600000) soon.push({ at: at, k: 'file', id: b.id, t: 'Откроется само: ' + q(b.title), sub: [accs(b.who)] }); } });
      var lim = chapterFlow(game, n).limit;
      if (lim && c0 && !day && c0 + lim * 60000 > now) soon.push({ at: c0 + lim * 60000, k: '', t: 'Предел главы: день закончится сам', sub: [] });
      // ждёт условия — по событиям и по переменным
      var used = {};
      function useEv(e) { if (e) used[e] = 1; }
      (game.rules || []).forEach(function (r) { if (r.on === 'event' && (r.actions || []).length && (!(r.chapters || []).length || r.chapters.indexOf(n) >= 0)) useEv(r.event); });
      T.forEach(function (t) { if (taskIn(t, n) && t.openEvent && taskSt(t).s === 'wait') useEv(t.openEvent); });
      plan.forEach(function (r) { if (r.ch === n && r.after) useEv(r.after); });
      Object.keys(used).forEach(function (e) {
        if (evAt(e) && evAt(e) >= c0) return;
        var g = givesOf(e), src0 = givers('ev', e), inCh = src0.filter(function (x) { return x.go !== 'no'; });
        if (src0.length && !inCh.length) return;   // придёт в другой главе
        var u1 = users(e), cap1 = u1.open.concat(u1.done).map(function (t) { return taskSt(t).late || 0; }).filter(function (x) { return x > now; }).sort(function (x, y) { return x - y; })[0] || 0;
        var o1 = { k: 'ev', id: e, t: cap(evLabel(e)), gives: g, tech: !g.length, by: cap1 };
        if (!byRule[e] && g.length) { o1.t = cap(g[0]); o1.gives = g.slice(1); }   // заголовок — что придёт; условие — строками ниже
        if (!src0.length && !u1.open.length && !u1.done.length && !u1.plan.length && !u1.rules.some(function (r) { return (r.chapters || []).length; })) o1.tech = true;   // присылает только мастер, не из этой главы (пролог)
        o1.gives = o1.gives.filter(function (x) { return x.toLowerCase() !== o1.t.toLowerCase(); });
        add(o1, root('ev', e), inCh.length ? inCh : [{ k: '', go: 'act', t: 'терминал — ' + evLabel(e) }]);
      });
      (game.rules || []).forEach(function (r) {
        if (r.on !== 'var' || !(r.actions || []).length || ruleSt(r).s !== 'wait') return;
        var g = effects(r.actions), ev = (r.actions || []).filter(function (a) { return a.type === 'event'; });
        ev.forEach(function (a) { g = g.concat(givesOf(a.name)); });
        var l = givers('var', r.var, r.acc);
        if (l.length && !l.some(function (x) { return x.go !== 'no'; })) return;
        add({ k: 'rule', id: r.id, t: cap(bare(r.name)), gives: g, tech: !g.length || minor(r), by: 0, need: need(r), cnt: /[<>]/.test(r.op) && num(r.value) > 1 ? count(r) : '' }, root('var', r.var, [], r.acc), l.filter(function (x) { return x.go !== 'no' && x.go !== 'done'; }));
      });
      T.forEach(function (t) {   // ждёт заданий «после» или мастера
        if (!taskIn(t, n) || t.openEvent) return;
        var s = taskSt(t); if (s.s !== 'wait') return;
        var a = t.after.filter(function (id) { return id !== t.id && !taskDoneFor(game, id, st, ''); }), op = ix.open[t.id] || [];
        if (!a.length && !op.length) {   // открывает мастер — или часы («не позже» без условия)
          if (s.late > now) { if (s.late - now >= 600000) soon.push({ at: s.late, k: 'task', id: t.id, t: 'Задание ' + q(t.title), sub: [accs(taskCands(game, t))] }); } else hand.push({ k: 'task', id: t.id, t: t.title, sub: [accs(taskCands(game, t)), memo(t)].filter(Boolean), all: !t.who.length });
          return;
        }
        add({ k: 'task', id: t.id, t: 'Задание ' + q(t.title), gives: [], by: s.late > now ? s.late : 0, opt: !!t.opt }, a.length ? taskRoot(t, []) : null, a.length ? a.map(function (id) { return src({ k: 'task', id: id }); }) : givers('open', t.id));
      });
      function add(o, r, l) {
        o.hold = l.slice(0, 3); o.more = Math.max(0, l.length - 3);
        o.d = r ? r.d : l.length ? 0 : 9; o.go = l.length ? ORD[l[0].go] : 9; o.root = r && r.d > 0 ? r.x : null;
        wait.push(o);
      }
      function by(x, y) { return x.at - y.at; }
      function merge(l) {
        var out = [];
        l.sort(by).forEach(function (x) {
          var y = out.filter(function (o) { return Math.abs(o.at - x.at) < 90000 && (o.t.toLowerCase() === x.t.toLowerCase() || (o.k === 'task' && (x.tk || []).indexOf(o.id) >= 0) || (x.k === 'task' && (o.tk || []).indexOf(x.id) >= 0)); })[0];
          x.sub = (x.sub || []).filter(function (t) { return t && t !== x.t; });
          if (!y) { out.push(x); return; }
          y.sub = y.sub.concat(x.sub.filter(function (t) { return y.sub.indexOf(t) < 0; }));
          y.sub = y.sub.filter(function (t) { return !y.sub.some(function (z) { return z !== t && z.slice(-t.length - 2) === '— ' + t; }); });   // «файл … — ВИП; ВИП»
          y.tech = y.tech && x.tech;
          if (x.k === 'task') y.t = x.t;
          if (y.k !== 'ev' && x.k === 'ev') { y.k = x.k; y.id = x.id; }
        });
        return out;
      }
      wait.sort(function (x, y) { return x.d - y.d || x.go - y.go || (x.by || 9e15) - (y.by || 9e15) || (x.t < y.t ? -1 : 1); });
      return { n: n, at: c0, hold: hold, off: off, day: day, past: merge(past), live: live.sort(function (x, y) { return (y.scene ? 1 : 0) - (x.scene ? 1 : 0) || (y.warn ? 1 : 0) - (x.warn ? 1 : 0) || (x.opt ? 1 : 0) - (y.opt ? 1 : 0) || x.at - y.at; }), soon: merge(soon), wait: wait, hand: hand.sort(function (x, y) { return (x.all ? 1 : 0) - (y.all ? 1 : 0); }), late: late.sort(by) };
    }
    function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

    /* ---------- «почему не происходит» ----------
       {t: название, s: состояние, line: одной строкой, why: [строки src — чего не хватает], then: [что даст], hid: [служебное], acts: [что можно сделать вручную]} */
    function why(k, id) {
      var o = { k: k, id: id, t: name(k, id), s: '', line: '', why: [], then: [], hid: [], acts: [] }, x, s, e;
      function note(t) { o.why.push({ k: '', go: 'wait', t: t }); }
      if (off) note('Автоматика выключена: правила и часы главы ждут, пока её не включат.');
      if (hold) note('День завершён, часы главы стоят: назначенное на время придёт с новой главой или не придёт вовсе.');
      if (k === 'task') {
        x = byId(T, id); if (!x) return o;
        s = taskSt(x); o.s = s.s; o.then = effects(x.actions); if (x.doneEvent) o.then = o.then.concat(givesOf(x.doneEvent));
        if (s.s === 'done') { o.line = s.drop ? 'Снято' + was(s.at) + '.' : 'Выполнено' + was(s.at) + (s.who[0] ? ': ' + accs(s.who) : '') + '.'; return o; }
        if (s.s === 'next' || s.s === 'past') { o.line = s.s === 'next' ? 'Это задание главы ' + x.chapter + '.' : 'Задание прошлой главы.'; return o; }
        if (s.s === 'now') { o.line = (s.offer ? 'Предложено: ' : 'Идёт ' + dur(now - s.at) + ': ') + accs(s.who) + (x.mode === 'each' ? ' (выполнили ' + s.dn + ' из ' + s.of + ')' : '') + '.'; o.why = o.why.concat(x.doneEvent ? givers('ev', x.doneEvent) : [], givers('done', x.id)).filter(function (y, i, l) { return !(y.k === 'task' && y.id === x.id) && !l.some(function (z, j) { return j < i && z.t === y.t; }); }); if (!o.why.length) note(x.doneEvent ? 'Засчитает терминал, когда игроки сделают это у него.' : 'Отмечает выполненным сам игрок.'); }
        else if (s.s === 'asg') o.line = 'Открыто, но никому не назначено. Могут: ' + accs(s.who) + '.';
        else {
          o.line = 'Ещё не открыто. Кому: ' + accs(s.who) + '.';
          e = x.after.filter(function (a) { return a !== x.id && !taskDoneFor(game, a, st, ''); });
          e.forEach(function (a) { o.why.push(src({ k: 'task', id: a })); });
          if (x.open && !st['taskopen:' + x.id]) {
            if (x.openEvent) { o.why.push({ k: 'ev', id: x.openEvent, go: evAt(x.openEvent) >= c0 && evAt(x.openEvent) ? 'late' : 'wait', t: evAt(x.openEvent) ? 'событие: ' + q(evLabel(x.openEvent)) + ' — уже было' + was(evAt(x.openEvent)) + ', а задание не открылось' : 'ждёт события: ' + q(evLabel(x.openEvent)) }); if (!evAt(x.openEvent)) o.why = o.why.concat(givers('ev', x.openEvent)); }
            o.why = o.why.concat(givers('open', x.id));
            if (!x.openEvent && !(ix.open[x.id] || []).length) note('Открывает мастер вручную.');
          }
          if (s.late) o.why.push({ k: '', go: 'time', at: s.late, t: s.late > now ? 'само — не позже ' + when(s.late) : 'должно было открыться само в ' + hm(s.late) });
          o.acts.push({ op: 'open', t: 'Открыть сейчас', warn: e.length ? 'Задания, которых оно ждёт, засчитаются выполненными без награды: ' + e.map(function (a) { return q(name('task', a)); }).join(', ') + '.' : '' });
        }
        if (s.s === 'asg' || (s.s === 'now' && x.mode === 'one' && taskCands(game, x).length > x.picks)) o.acts.push({ op: 'assign', t: s.s === 'asg' ? 'Назначить' : 'Переназначить', who: taskCands(game, x) });
        o.acts.push({ op: 'done', t: 'Засчитать выполненным' }, { op: 'drop', t: 'Снять' });
      } else if (k === 'ev') {
        s = users(id); o.then = givesOf(id); s.done.forEach(function (t) { if (taskSt(t).s !== 'done') o.then.unshift('засчитает задание ' + q(t.title)); }); o.hid = hidden(id);
        o.s = evAt(id) && evAt(id) >= c0 ? 'done' : 'wait';
        o.line = evAt(id) ? 'Было' + was(evAt(id)) + (EV[id].n > 1 ? ', всего раз: ' + EV[id].n : '') + '.' : 'Ещё не было.';
        if (o.s !== 'done') { o.why = o.why.concat(givers('ev', id)); if (!(ix.ev[id] || []).length) note('Приходит с терминала: его присылает экран, до которого там ещё не дошли, или кнопка мастера.'); }
        o.acts.push({ op: 'event', t: o.s === 'done' ? 'Прислать ещё раз' : 'Прислать событие сейчас', warn: o.s === 'done' ? 'Событие уже было: всё, что от него зависит, сработает ещё раз.' : 'Придёт потом и само — сработает ещё раз.' });
      } else if (k === 'rule') {
        x = byId(game.rules || [], id); if (!x) return o;
        s = ruleSt(x); o.s = s.s; o.then = effects(x.actions); (x.actions || []).forEach(function (a) { if (a.type === 'event') o.then = o.then.concat(givesOf(a.name)); }); o.hid = effects((x.actions || []).filter(function (a) { return HIDE.test(a.type); }), true);
        o.line = s.s === 'done' ? 'Сработало' + was(s.at) + '.' : s.s === 'time' ? 'По часам главы: ' + when(s.at) + '.' : s.s === 'late' ? (off || hold ? 'Время пришло, но часы стоят.' : x.on === 'var' ? 'Условие верно, а правило не сработало: условие выполнилось до начала главы или при выключенной автоматике.' : 'Должно было сработать' + (s.at ? ' в ' + hm(s.at) : '') + ', но центр его не выполнил.') : s.s === 'next' ? 'Сработает ' + chWord(s.chs) + '.' : s.s === 'past' ? 'Правило прошлой главы.' : cap(need(x)) + '.';
        if (s.s === 'wait') o.why = o.why.concat(x.on === 'event' ? givers('ev', x.event) : x.on === 'var' ? givers('var', x.var, x.acc) : []);
        if (!x.on.match(/^(phone|every|limit)$/) && (x.actions || []).length) o.acts.push({ op: 'fire', t: s.s === 'done' ? 'Повторить' : 'Сделать сейчас', warn: s.s === 'done' ? 'Уже сработало: повторится ещё раз.' : x.on === 'chapter' ? 'По часам второй раз не придёт.' : 'Выполнится условие потом — сработает ещё раз.' });
      } else if (k === 'var') {
        o.line = 'Сейчас: ' + String(varValue(game, vals, id, '') == null ? '—' : varValue(game, vals, id, '')) + '.'; o.why = o.why.concat(givers('var', id));
      } else if (k === 'file') {
        x = byId(game.blocks, id); if (!x) return o;
        var pr = mPair(game, x), l = givers('file', id).concat(pr ? givers('file', pr.id) : []), got = l.filter(function (y) { return y.go === 'done' && y.k === 'rule'; })[0], at = c0 && x.story && x.openMin > 0 && x.chapter === n ? c0 + x.openMin * 60000 : 0;
        o.who = (x.who || []).length ? x.who.slice() : pr && (pr.who || []).length ? pr.who.slice() : accIds(game);
        o.then = effects(x.readActions); o.read = true; o.hid = effects((x.readActions || []).filter(function (a) { return HIDE.test(a.type); }), true);
        (x.readActions || []).forEach(function (a) { if (a.type === 'event') o.then = o.then.concat(givesOf(a.name)); });
        o.s = x.chapter > n ? 'next' : x.start || got || (at && at <= now) ? 'done' : 'wait';
        o.line = x.chapter > n ? 'Файл главы ' + x.chapter + '.' : x.start ? 'Есть с начала главы' + (x.chapter < n ? ' ' + x.chapter : '') + '.' : got || (at && at <= now) ? 'Открыт центром' + was(got && got.at || at) + '.' : 'Центр его ещё не открывал.';
        o.line += ' Кому: ' + accs(o.who) + '.';
        if (o.s !== 'next') {
          if (o.s === 'wait') o.why = o.why.concat(l);
          if (at > now && o.s === 'wait') o.why.push({ k: '', go: 'time', at: at, t: 'само — не позже ' + when(at) });
          if (x.tablet && x.tablet.on) o.why.push({ k: '', go: 'act', t: 'в инфопланшете: файл появится, когда планшет починят' });
          if (!o.why.length && o.s === 'wait') note(x.story ? 'В пакете его ничто не открывает.' : 'Приходит от другого экрана или с терминала.');
          o.acts.push({ op: 'file', t: 'Открыть сейчас', who: o.who });
        }
      }
      if (o.s === 'wait') o.root = whyRoot(k, id);
      return o;
    }

    function whyRoot(k, id) { var x = k === 'task' ? byId(T, id) : k === 'rule' ? byId(game.rules || [], id) : null, r = k === 'ev' ? root('ev', id) : k === 'file' ? root('file', id) : k === 'task' && x ? taskRoot(x, []) : k === 'rule' && x ? (x.on === 'event' ? root('ev', x.event) : x.on === 'var' ? root('var', x.var, [], x.acc) : null) : null; return r && r.d > 0 ? r.x : null; }

    /* ---------- кому нечего делать: что можно дать прямо сейчас (новых дел не придумывает — только то, что есть в главе) ---------- */
    function give(id) {
      var out = [];
      T.forEach(function (t) {
        if (!taskIn(t, n) || taskCands(game, t).indexOf(id) < 0) return;
        var s = taskSt(t);
        if (s.s === 'asg') { if (taskStatus(game, t, id, st, n) === 'wait' || t.asgBy === 'master') out.push({ o: 0, op: 'assign', k: 'task', id: t.id, t: t.title, sub: 'ждёт назначения ' + dur(now - s.at), act: 'Назначить' }); }
        else if (s.s === 'wait' && !t.after.some(function (a) { return a !== t.id && !taskDoneFor(game, a, st, ''); })) {
          var hand = !t.openEvent && !(ix.open[t.id] || []).length;
          if (s.late > now) hand = false;   // откроют часы
          out.push({ o: hand ? (t.who.length ? 1 : 5) : 2, at: s.late || 9e15, op: 'opento', k: 'task', id: t.id, t: t.title, sub: hand ? 'открывает мастер' + (memo(t) ? ' · ' + memo(t) : '') : 'само — ' + (s.late > now ? 'не позже ' + when(s.late) : 'когда придёт условие') + (t.openEvent ? '; ждёт: ' + evLabel(t.openEvent) : ''), act: hand ? 'Открыть' : 'Открыть раньше' });
        }
      });
      (game.rules || []).forEach(function (r) {
        if (r.on !== 'chapter' || r.chapter !== n || ruleSt(r).s !== 'time') return;
        (r.actions || []).forEach(function (a) { if (a.type === 'open') (a.blocks || []).forEach(function (f) { file(f, c0 + r.minutes * 60000, Array.isArray(a.to) && a.to.length ? a.to : null); }); });
      });
      (game.blocks || []).forEach(function (b) { if (b.story && b.openMin > 0 && b.chapter === n && !b.start && c0) file(b.id, c0 + b.openMin * 60000, null); });
      function file(f, at, to) {
        var b = byId(game.blocks, f), l;
        if (!b || at <= now || (to && to.indexOf(id) < 0) || ((b.who || []).length && b.who.indexOf(id) < 0) || (!(b.who || []).length && !to) || out.some(function (y) { return y.k === 'file' && y.id === f; })) return;
        l = givers('file', f); if (l.some(function (y) { return y.go === 'done'; })) return;
        out.push({ o: 3, at: at, op: 'file', k: 'file', id: f, t: b.title, sub: 'файл; сам — ' + when(at), act: 'Открыть раньше' });
      }
      T.forEach(function (t) { var s = taskIn(t, n) ? taskSt(t) : {}; if (s.s === 'now' && !t.opt && s.who.indexOf(id) < 0 && s.who.length < 3 && now - s.at > 1200000) out.push({ o: 4, at: s.at, op: 'help', k: 'task', id: t.id, t: t.title, sub: 'помочь: ' + accs(s.who) + ', идёт ' + dur(now - s.at), act: 'Написать' }); });
      return out.sort(function (x, y) { return x.o - y.o || (x.at || 0) - (y.at || 0); });
    }

    /* поиск по названию: сначала эта глава */
    function find(text) {
      var w = String(text || '').trim().toLowerCase(), out = [];
      if (w.length < 2) return out;
      function hit(k, id, t, ch) { var i = String(t || '').toLowerCase().indexOf(w), j = String(id).toLowerCase().indexOf(w); if (i >= 0 || j >= 0) out.push({ k: k, id: id, t: t || id, ch: ch, o: (ch && ch !== n ? 10 : 0) + (i === 0 ? 0 : i > 0 ? 1 : 2) }); }
      T.forEach(function (t) { hit('task', t.id, t.title, taskIn(t, n) ? n : t.chapter); });
      (game.blocks || []).forEach(function (b) { if (b.chapter > 0) hit('file', b.id, b.title, b.chapter); });
      var evs = {}; Object.keys(ix.ev).concat((game.rules || []).map(function (r) { return r.on === 'event' ? r.event : ''; }), T.map(function (t) { return t.openEvent; }), plan.map(function (r) { return r.after; })).forEach(function (e) { if (e) evs[e] = 1; });
      Object.keys(evs).forEach(function (e) { hit('ev', e, evLabel(e), 0); });
      (game.rules || []).forEach(function (r) { hit('rule', r.id, bare(r.name), r.on === 'chapter' ? r.chapter : (r.chapters || [])[0] || 0); });
      return out.sort(function (x, y) { return x.o - y.o; });
    }
    return { n: n, lists: lists, why: why, give: give, find: find, name: name, seen: seen, hm: hm, dur: dur, gives: givesOf };
  }
  function problems(game, files) {
    var out = [];
    var seen = {};
    function err(t) { out.push({ level: 'error', text: t }); }
    function warn(t) { out.push({ level: 'warn', text: t }); }
    // П26: музыка шкалы — файлы есть в «Медиа»
    if (game.wave && files) (game.wave.music || []).forEach(function (m) { if (!files[m]) warn('Шкала «ловля волны»: файла «' + m + '» нет в «Медиа».'); });
    /* cond — у кода есть условие и «как неверный»: такие же коды с условиями — не повтор (сработает подходящий) */
    function claim(code, what, app, cond) {
      var c = (app ? app + '|' : '') + norm(code);
      if (!norm(code)) return;
      if (cond && (!seen[c] || seen[c] === true)) { seen[c] = true; return; }
      if (seen[c] === true) { seen[c] = what; return; }
      if (seen[c]) err('Код «' + code + '» повторяется: ' + seen[c] + ' и ' + what);
      else seen[c] = what;
    }
    if (!norm(game.masterCode)) err('Не задан мастерский код');
    else if (norm(game.masterCode).length < 6) warn('Мастерский код короче 6 знаков: игроки могут подобрать его случайно');
    claim(game.masterCode, 'мастерский код');
    claim(game.settingsCode, 'код настроек игрока');
    // П40 (06, 791): свои коды настроек и «до главы N» (П39) не действуют — подсказка, если остались в пакете
    if (game.settingsCodeTo || game.accounts.some(function (a) { return norm(a.settingsCode); }))
      warn('Свои коды настроек персонажей и «общий код до главы N» больше не действуют: код настроек один у всех, во всех главах («Код настроек игрока»).');
    game.chapters.forEach(function (c, i) {
      if (i > 0 && !norm(c.code)) warn('У главы «' + c.name + '» нет кода перехода');
      claim(c.code, 'переход в «' + c.name + '»');
    });
    if (!game.accounts.length) warn('Нет ни одного аккаунта');
    game.accounts.forEach(function (a) { claim(a.badge || badgeOf(a.id), 'бейдж «' + (a.name || '?') + '»'); });
    game.accounts.forEach(function (a) {
      if (!norm(a.login)) err('У аккаунта «' + (a.name || '?') + '» нет кода входа');
      claim(a.login, 'вход «' + (a.name || '?') + '»');
    });
    var voiceSeen = {};
    game.codes.forEach(function (c) {
      var label = c.note || c.code || (c.voice ? '«' + c.voice + '»' : '?');
      var vn = voiceNorm(c.voice);
      if (vn && voiceSeen[vn]) warn('Фраза голосом «' + c.voice + '» повторяется: срабатывает первый код из подходящих персонажу');
      if (vn) voiceSeen[vn] = 1;
      var app = toolOf(game, c.app);
      if (c.app && !app) err('Код «' + label + '»: прибор удалён');
      if (!norm(c.code) && !voiceNorm(c.voice)) err('Пустой код в списке кодов' + (c.note ? ' («' + c.note + '»)' : ''));
      if (c.voice && c.app) warn('Код «' + label + '»: фраза голосом у прибора не срабатывает');
      claim(c.code, 'код «' + label + '»' + (app ? ' (прибор «' + app.name + '»)' : ''), (c.app || '') + (c.room && c.roomSt ? '|' + c.roomSt : ''), (c.when || []).length > 0 && c.whenMode === 'wrong');
      (c.buttons || []).forEach(function (b, bi) {
        var bl = 'Код «' + label + '», кнопка ' + (b.label ? '«' + b.label + '»' : bi + 1);
        if (!b.label) warn(bl + ': без подписи');
        b.steps.forEach(function (s, si) {
          var sl = bl + (b.steps.length > 1 ? ', шаг ' + (si + 1) : '');
          if (s.game && !byId(game.games || [], s.game)) err(sl + ': мини-игра удалена');
          if (!s.game && !s.text && !s.opens.length && !s.actions.length) warn(sl + ': ничего не делает');
          s.opens.forEach(function (id) { if (!byId(game.blocks, id)) err(sl + ': открывает удалённый блок'); });
          if (s.chapter > game.chapters.length) err(sl + ': глава ' + s.chapter + ' не существует');
        });
      });
      if (!c.opens.length && !c.answer && !c.actions.length && !c.variants.length && !c.term && !(c.buttons || []).length) warn('Код «' + label + '» ничего не открывает, без ответа и действий');
      c.opens.concat(c.deniedOpens).forEach(function (id) {
        if (!byId(game.blocks, id)) err('Код «' + label + '» открывает удалённый блок');
      });
      if (c.chapter > game.chapters.length) err('Код «' + label + '»: глава ' + c.chapter + ' не существует');
    });
    var ways = packWays(game);   // П75
    // П13 (Т4-3): общие переменные
    var sharedSeen = {};
    (game.shared || []).forEach(function (v) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(v.name)) err('Общая переменная «' + v.name + '»: имя — латиница, цифры и «_»');
      if (sharedSeen[v.name]) err('Общая переменная «' + v.name + '» повторяется');
      sharedSeen[v.name] = 1;
    });
    ((game.header || {}).items || []).forEach(function (it, i) {
      if (!sharedVar(game, it.var)) err('Шапка, показатель ' + (i + 1) + (it.label ? ' «' + it.label + '»' : '') + ': общей переменной «' + (it.var || '') + '» нет');
      if (it.tap && it.tap.kind === 'block' && !byId(game.blocks, it.tap.block)) err('Шапка, показатель ' + (i + 1) + ': по нажатию открывается блок, которого нет');
    });
    var hidAll = game.menu && game.menu.length && MENU_TABS.every(function (t) { return game.menu.some(function (m) { return m.tab === t[0] && m.hidden; }); });
    if (hidAll) err('Меню: скрыты все вкладки');
    game.codes.forEach(function (c) {
      (c.when || []).forEach(function (w) {
        if (!sharedVar(game, w.var)) err('Код «' + (c.note || c.code || c.voice || '?') + '»: в условии «когда» общей переменной «' + w.var + '» нет');
      });
    });
    (game.limits || []).forEach(function (l) {
      if (!sharedVar(game, l.var)) err('Предел общей переменной «' + l.var + '»: такой общей переменной нет');
      else if (l.min !== '' && l.max !== '' && l.min > l.max) err('Предел общей переменной «' + l.var + '»: наименьшее больше наибольшего');
    });
    game.rules.forEach(function (r) {
      if (r.on === 'limit' && !sharedVar(game, r.var)) err('Правило «' + (r.name || r.var || '?') + '»: общей переменной «' + (r.var || '') + '» нет');
      else if (r.on === 'limit' && !limitOf(game, r.var)) warn('Правило «' + (r.name || r.var || '?') + '»: у переменной «' + r.var + '» нет предела — правило не сработает');
      if (r.on === 'var' && !sharedVar(game, r.var)) err('Правило «' + (r.name || r.var || '?') + '»: общей переменной «' + (r.var || '') + '» нет');
      if (r.on === 'phone' && !r.actions.length) warn('Правило «' + (r.name || '?') + '» (на телефоне): нет действий');
      // П20: «у этого персонажа» — персонаж должен быть; «тому, у кого сработало» — только у правила по личной
      if ((r.on === 'var' || r.on === 'limit') && r.acc && !byId(game.accounts, r.acc)) err('Правило «' + (r.name || r.var || '?') + '»: персонажа нет');
      // П49: перекос влияния считают телефоны, только когда есть назначающий заданий
      if (r.on === 'skew' && !game.taskBoss) warn('Правило «' + (r.name || '?') + '» (перекос влияния): в «Задания» не выбран назначающий — влияние не считается, правило не сработает');
      if (r.on === 'skew' && r.acc && !byId(game.accounts, r.acc)) err('Правило «' + (r.name || '?') + '»: персонажа нет');
      var pv = ((r.on === 'var' || r.on === 'limit') && sharedVar(game, r.var) && sharedVar(game, r.var).personal) || (r.on === 'skew' && r.side);
      if (!pv && (r.actions || []).some(function (a) { return a.to === 'hit'; })) warn('Правило «' + (r.name || '?') + '»: «тому, у кого сработало» — только у правила по личной переменной; здесь — всем');
    });
    // П20 (основа 4): картинка и звук события — из медиа пакета
    (game.notices || []).forEach(function (n) {
      ['img', 'mp3'].forEach(function (k) { if (n[k] && files && !files[n[k]]) warn('Уведомление «' + (n.name || n.title || '?') + '»: файла «' + n[k] + '» нет в медиа'); });
    });
    ((game.ticker || {}).ads || []).forEach(function (id) { if (!byId(game.notices, id)) warn('Бегущая строка: в рекламе уведомления «' + id + '» нет'); });
    // П23 (Т32-1 А): окна «за N мин» из условий терминала (их пишет Twine)
    (game.termWins || []).forEach(function (w) {
      var sv = sharedVar(game, w.var);
      if (!sv) warn('Окно терминала «$' + w.var + ' за ' + w.min + ' мин»: нет такой общей переменной');
      else if (w.acc && !byId(game.accounts, w.acc)) warn('Окно терминала «$' + w.var + ' за ' + w.min + ' мин»: нет персонажа «' + w.acc + '»');
    });
    function varsIn(text, owner) {
      String(text || '').replace(/\{\{\s*\$?([A-Za-z_][A-Za-z0-9_]*)(?:@([^{}]+?))?\s*\}\}/g, function (all, n, ref) {
        if (!sharedVar(game, n)) warn(owner + ': {{' + n + '}} — нет такой общей переменной («Общее» → «Общие переменные»)');
        else if (ref && !accRef(game, ref)) warn(owner + ': {{' + n + '@' + ref + '}} — нет такого персонажа (имя, номер «#N» или id)');
        return all;
      });
    }
    game.blocks.forEach(function (b) { b.items.forEach(function (it) { if (it.type === 'text') varsIn(it.text, 'Блок «' + (b.title || '?') + '»'); }); });
    game.codes.forEach(function (c) {
      var label = c.note || c.code || c.voice || '?';
      [c.answer, c.whenText].concat(c.answers || [], (c.variants || []).map(function (v) { return v.answer; })).forEach(function (t) { varsIn(t, 'Код «' + label + '»'); });
    });
    var hh = game.header || {};
    [hh.title, hh.sub, hh.infoTitle].forEach(function (t) { varsIn(t, 'Шапка'); });
    (hh.chapters || []).forEach(function (c) { [c.title, c.sub, c.infoTitle].forEach(function (t) { varsIn(t, 'Шапка главы ' + c.chapter); }); });
    (hh.info || []).forEach(function (s) { varsIn((s.title || '') + ' ' + (s.text || ''), 'Шапка, раздел «' + (s.title || '?') + '»'); });
    game.notices.forEach(function (n) { varsIn((n.title || '') + ' ' + (n.text || ''), 'Уведомление «' + (n.name || n.title || '?') + '»'); });
    game.notices.forEach(function (n) { if (n.revOf && (n.revOf === n.id || (!byId(game.blocks, n.revOf) && !byId(game.notices, n.revOf)))) err('Уведомление «' + (n.name || n.title || '?') + '»: «редакция того же» — нет блока или события ' + n.revOf); });
    game.blocks.forEach(function (b) {
      var name = b.title || '(без названия)';
      if (!b.title) warn('Блок без названия');
      if (b.chapter > game.chapters.length) err('Блок «' + name + '»: глава ' + b.chapter + ' не существует');
      var mp = mPair(game, b);
      if (!b.start && !b.share && !mp && !ways.block[b.id]) warn('Блок «' + name + '» закрыт, но ни один код его не открывает — и ни задание, ни правило, ни другой файл, ни срок «не позже».');
      // П32: сюжетный файл
      if (b.mOf && !mp) err('Файл «' + name + '»: пары для «М» нет (блок удалён)');
      [['audio', 'запись'], ['flash', 'вспышка (видео)']].forEach(function (f) { if (b[f[0]] && files && !files[b[f[0]]]) err('Файл «' + name + '», ' + f[1] + ': нет файла ' + b[f[0]]); });
      if (b.story && b.share) warn('Сюжетный файл «' + name + '»: передать по QR нельзя — «Передавать» не действует');
      // П45 (Т67-4 б): «редакция того же» — ссылка на блок или событие; на себя — нельзя
      if (b.revOf && (b.revOf === b.id || (!byId(game.blocks, b.revOf) && !byId(game.notices || [], b.revOf)))) err('Блок «' + name + '»: «редакция того же» — нет блока или события ' + b.revOf);
      if ((b.audio || b.flash || (b.readActions || []).length) && !b.story) warn('Блок «' + name + '»: запись, вспышка и «после прочтения» работают только у сюжетного файла');
      (b.readActions || []).forEach(function (a) { if (a.type === 'open') (a.blocks || []).forEach(function (id) { if (!byId(game.blocks, id)) err('Файл «' + name + '», после «Прочтено»: открывает удалённый блок'); }); });
    });
    // П38 (Т51-5): общие записи голосового напоминания приложение не играет — только напомнить раздать их главам (Twine)
    var gv = storyVoices(game.story).length;
    if (gv) warn('Сюжетные файлы: общие записи голосового напоминания (' + gv + ') приложение не играет — голос только из записей главы; раздайте их главам в Twine («Раздать главам»)');
    // П35 (Т50-5 б): и записи у глав
    game.chapters.forEach(function (c, n) {
      storyVoices(c).forEach(function (f, i) { if (files && !files[f]) err('Глава «' + (c.name || n + 1) + '», голосовое напоминание' + (i ? ' (запись ' + (i + 1) + ')' : '') + ': нет файла ' + f); });
    });
    function checkItems(items, owner) {
      items.forEach(function (it) {
        if ((it.type === 'image' || it.type === 'audio') && it.file && files && !files[it.file]) {
          err(owner + ': нет файла ' + it.file);
        }
        if ((it.type === 'image' || it.type === 'audio') && !it.file) warn(owner + ': не выбран файл');
      });
    }
    game.apps.forEach(function (a) {
      if (!a.start && !ways.app[a.id]) warn('Прибор «' + a.name + '» закрыт, но ни один код его не открывает — и ни задание, ни правило, ни прочитанный файл не выдаёт.');
    });
    game.accounts.forEach(function (a) { checkItems(a.items, 'Аккаунт «' + (a.name || '?') + '»'); });
    game.blocks.forEach(function (b) { checkItems(b.items, 'Блок «' + (b.title || '?') + '»'); });
    // П25: мини-игры
    (game.games || []).forEach(function (x) {
      var pr = (x.pairs || []).filter(function (p) { return p.ok && p.no; });
      if (gameQr(x) && !(x.qrList || []).length && !Object.keys(x.qrBy || {}).length) warn('Мини-игра «' + x.name + '» (камера на QR): годится любой QR — лучше указать свои');
      if (x.kind === 'qrall' && Object.keys(x.qrBy || {}).length && (x.partners || []).some(function (a) { return !(x.qrBy || {})[a]; })) warn('Мини-игра «' + x.name + '»: свой QR указан не у всех участников');
      if (gameCo(x) && !(x.partners || []).length) err('Мини-игра «' + x.name + '» (вдвоём и больше): не отмечен ни один участник');
      // П30: развилки
      (x.forks || []).forEach(function (f, i) {   // П33: игры из Twine и проверок — без normalize (14, ошибка 24)
        var fn = 'Мини-игра «' + x.name + '», развилка ' + (i + 1);
        if ((f.branches || []).length < 2) warn(fn + ': меньше двух исходов — выбора не будет');
        (f.branches || []).forEach(function (b, j) { if (!String(b.name || '').trim()) err(fn + ', исход ' + (j + 1) + ': нет названия (кнопки)'); });
        if (f.var && !sharedVar(game, f.var)) warn(fn + ': переменной «' + f.var + '» нет в общих — выбор получит только терминал');
        if (f.by === 'each' && !gameCo(x)) warn(fn + ': «каждый сам себе» действует только вдвоём и больше');
      });
      if (x.kind === 'quiz') {   // П72 (06, 615)
        var qz = (x.pairs || []).filter(function (p) { return p.q && p.ok && p.no; });
        if (!qz.length) err('Мини-игра «' + x.name + '»: нет ни одного вопроса с верным и неверным ответом');
        else if (qz.length < x.stages) warn('Мини-игра «' + x.name + '»: этапов ' + x.stages + ', а вопросов ' + qz.length + ' — вопросы будут повторяться');
        (x.pairs || []).forEach(function (p, i) {
          var a = [p.ok, p.no, p.no2, p.no3].filter(Boolean).map(function (t) { return t.trim().toUpperCase(); });
          if (a.some(function (t, j) { return a.indexOf(t) !== j; })) err('Мини-игра «' + x.name + '», вопрос ' + (i + 1) + ': одинаковые ответы');
          else if (p.q && a.length < 4) warn('Мини-игра «' + x.name + '», вопрос ' + (i + 1) + ': ответов ' + a.length + ', а не четыре');
        });
      }
      if (x.kind !== 'voice2') { if (x.kind === 'wires' && !(x.partners || []).length) warn('Мини-игра «' + x.name + '» (провода): нет напарника — схема будет на том же экране'); return; }
      if (!pr.length) err('Мини-игра «' + x.name + '»: нет ни одной пары вариантов');
      else if (pr.length < x.stages) warn('Мини-игра «' + x.name + '»: этапов ' + x.stages + ', а пар ' + pr.length + ' — пары будут повторяться');
      (x.pairs || []).forEach(function (p, i) {
        if ((p.ok || p.no) && !(p.ok && p.no)) warn('Мини-игра «' + x.name + '», пара ' + (i + 1) + ': нужны оба варианта');
        if (p.ok && p.no && voiceNorm(p.ok) === voiceNorm(p.no)) err('Мини-игра «' + x.name + '», пара ' + (i + 1) + ': варианты одинаковые');
        [p.ok, p.no].forEach(function (t) { if (t && !voiceNorm(t)) warn('Мини-игра «' + x.name + '»: вариант «' + t + '» нельзя сказать (нет слов)'); });
      });
      if (!x.stageSec && !x.totalSec && !x.buttonsAfter) warn('Мини-игра «' + x.name + '»: без времени и без кнопок — если телефон не расслышит, игра не кончится');
    });
    // П25: взлом
    if (hackInGame(game)) {
      if (!game.hack) normHack(game);
      if (game.hack.defendCode) claim(game.hack.defendCode, 'защита от взлома');
      if (!game.hack.shakes && !game.hack.defendCode) warn('Взлом: жертва не может защититься (нет ни встряхиваний, ни кода)');
      if (game.wave.real === 0 && game.hack.mode === 'wave') err('Взлом: на шкале нет настоящих каналов');
    }
    // П25: шпионаж текстом
    if (spyInGame(game)) {
      if (!game.spy) normSpy(game);
      var sp = game.spy;
      game.accounts.forEach(function (a) {
        if (a.spyCode) claim(a.spyCode, 'код прослушки «' + (a.name || '?') + '»');
        (a.spyCodes || []).forEach(function (xc) {
          claim(xc.code, 'код прослушки «' + (a.name || '?') + '» (' + spyKindsText(xc).toLowerCase() + ')');
          if (!xc.text && !xc.sound && !xc.video) warn('Шпионаж: у кода прослушки «' + xc.code + '» не отмечен ни один вид — подключиться можно, но ничего не будет');
        });
      });
      if (sp.checkCode) claim(sp.checkCode, 'проверка линии (шпионаж)');
      if (sp.breakCode) claim(sp.breakCode, 'прервать прослушку (шпионаж)');
      var spOwn = moduleOwners(game, 'spy').who;
      game.accounts.forEach(function (a) {
        if (spOwn[a.id] && !SPY_KINDS.some(function (k) { return (a.spyKinds || {})[k[0]]; }) &&
          JSON.stringify(game.codes.concat(game.rules)).indexOf('"spykind"') < 0) warn('Шпионаж: у «' + (a.name || '?') + '» нет ни одного вида перехвата и нет действия «Вид перехвата» — слушать нечем');
      });
      if (sp.mode === 'code' && !game.accounts.some(function (a) { return a.spyCode; })) warn('Шпионаж: режим «по коду», но ни у одного персонажа нет кода прослушки — слушать некого');
      if (!sp.breakCode && !sp.breakShakes) warn('Шпионаж: жертва не может прервать прослушку (нет ни кода, ни встряхиваний)');
      if (!sp.checkCode && !sp.checkSettings) warn('Шпионаж: жертве негде проверить линию (нет кода и строки в настройках)');
    }
    taskProblems(game, err, warn);
    // П66 (К12-в)
    if (game.rest && game.rest.on && (!game.rest.code || !game.rest.music.some(function (m) { return m.code; }))) err('Рекреация: нужны QR помещения и хотя бы один QR музыки.');
    (game.psy || []).forEach(function (t) {
      if (!byId(game.accounts, t.by)) err('Тест «' + t.title + '»: не выбран ведущий.');
      t.steps.forEach(function (q, i) { if (!q.q || !q.a[0].short || !q.a[1].short) err('Тест «' + t.title + '», вопрос ' + (i + 1) + ': нужны фраза и два коротких ответа.'); });
      if (!t.steps.length) warn('Тест «' + t.title + '»: нет вопросов.');
    });
    // П70: предмет на бейдж другого
    if (game.flowers && game.flowers.app && !byId(game.apps || [], game.flowers.app)) err('«Предмет на бейдж другого»: предмет удалён.');
    if (game.flowers && game.flowers.music && files && !files[game.flowers.music]) err('«Предмет на бейдж другого»: нет файла ' + game.flowers.music);
    // П74: камеры телефонов на терминале
    if (game.tcam && game.tcam.on !== false) (game.tcam.who || []).forEach(function (id) { if (!byId(game.accounts || [], id)) err('«Камеры телефонов на терминале»: персонаж удалён.'); });
    // П72: финал
    var fa = (game.final || {}).after || {}, fu = JSON.stringify(game.codes.concat(game.rules, game.tasks || [], game.games || []));
    Object.keys(fa).forEach(function (id) { if (accIds(game).indexOf(id) < 0) err('Финал: личное «после» у удалённого персонажа.'); });
    if (fu.indexOf('"type":"final"') >= 0 && fu.indexOf('"st":"after"') >= 0) (game.accounts || []).forEach(function (a) { if (!a.tester && !finalText(game, a.id, 0) && ![1, 2, 3].every(function (n) { return finalText(game, a.id, n); })) warn('Финал: у «' + (a.name || '?') + '» нет личного «после» — экран просто закроется.'); });
    if (fu.indexOf('"type":"letterback"') >= 0 && !(game.tasks || []).some(function (t) { return t.perf === 'letter'; })) warn('«Письма вернулись»: в игре нет задания «письмо».');
    // С3-2: свет
    var LT = game.light && game.light.moments ? game.light : normLight(game.light);
    if (LT.on) {
      var lSeen = {}, lVar = function (nm, list) { list.forEach(function (w) { var v = sharedVar(game, w.var); if (!v) err(nm + ': в условии нет такой общей переменной («' + (w.var || 'не выбрана') + '»).'); else if (v.personal) err(nm + ': переменная «' + w.var + '» — у каждого своя, а свет один на всех.'); }); };
      LIGHT_SRC.forEach(function (s) { if (LT[s[0]] && !lightKey(LT[s[0]])) err('Свет, «' + s[1] + '»: в ключе «' + LT[s[0]] + '» лишние знаки.'); });
      LT.moments.forEach(function (m) { var nm = 'Свет, момент «' + (m.name || m.key || '?') + '»'; if (!lightKey(m.key)) err(nm + (m.key ? ': в ключе лишние знаки.' : ': нет ключа.')); lVar(nm, m.when); });
      LT.systems.forEach(function (s) {
        var nm = 'Свет, система «' + (s.name || s.key) + '»', v = s.v && sharedVar(game, s.v);
        if (!lightKey(s.key)) err(nm + ': в ключе лишние знаки.');
        if (lSeen[s.key]) err(nm + ': такой ключ уже есть у другой системы.');
        lSeen[s.key] = 1;
        if (s.v && !v) err(nm + ': общая переменная «' + s.v + '» удалена.'); else if (v && v.personal) err(nm + ': переменная «' + s.v + '» — у каждого своя.');
        if (!s.v && !s.row) warn(nm + ': не выбраны ни переменная, ни строка каскада — на ленте её не будет.');
        if (s.row && !((game.cascade || {}).rows || []).some(function (r) { return r.name === s.row; })) err(nm + ': в каскаде нет строки «' + s.row + '».');
        s.tasks.forEach(function (id) { if (!byId(game.tasks || [], id)) err(nm + ': в связанных — удалённое задание.'); });
        lVar(nm, s.urgent);
      });
      if (LT.total.by === 'var') lVar('Свет, общий прогресс', [{ var: LT.total.v }]);
      if (LT.total.by && lSeen[LT.total.key]) err('Свет, общий прогресс: такой ключ уже есть у системы.');
    }
    // С3-5: ассистент
    var AS = normAssist(game.assist), aKeys = lightKeys(game).map(function (k) { return k[0]; });
    if (AS.on) {
      if (!AS.name.trim()) err('Ассистент: нет имени.');
      if (AS.from > (game.chapters || []).length) warn('Ассистент: открывается с главы ' + AS.from + ', а глав ' + (game.chapters || []).length + '.');
      AS.hush.forEach(function (k) { if (aKeys.indexOf(k) < 0) err('Ассистент, «Молчит, пока на ленте…»: нет такого момента света («' + k + '»).'); });
      if (AS.know) {
        if (!LT.on) warn('Ассистент: свет выключен — о системах корабля он знать не будет.');
        var fixCodes = allCodes(game).map(function (x) { return voiceNorm(x.code || ''); }).filter(function (x) { return x.length > 2; });
        (LT.on ? LT.systems : []).forEach(function (s) {
          if (!String(s.fix || '').trim()) return;
          var w = ' ' + voiceNorm(s.fix) + ' ';
          if (fixCodes.some(function (x) { return w.indexOf(' ' + x + ' ') >= 0; })) err('Свет, система «' + (s.name || s.key) + '», «Как чинить»: в тексте — код из игры. Ассистент скажет его на всю комнату.');
        });
        (game.tasks || []).forEach(function (t) { if (t.orc === 'all' && !assistTask(game, t)) err('Задание «' + (t.title || '?') + '»: «Ассистенту можно всем» не сработает — ' + (tn(t).ideo ? 'оно особое' : tn(t).perf === 'dark' ? 'оно тайное' : taskCands(game, t).length < 2 ? 'оно на одного персонажа' : 'его текст закрыт до назначения') + '.'); });
      }
      if (AS.room === 'say' && !AS.roomSay.trim()) err('Ассистент: о личном задании должна звучать фраза, а её нет.');
      if (AS.hush.length && !LT.on) warn('Ассистент: свет выключен — сцен, на которых он молчит, центр не увидит.');
    }
    var lActs = JSON.stringify(game.codes.concat(game.rules, game.tasks || [], game.games || [], game.trips || [], game.bags || [])).match(/\{[^{}]*"type":"light"[^{}]*\}/g) || [], lKnown = lightKeys(game).map(function (k) { return k[0]; });
    lActs.forEach(function (t) {
      var a; try { a = JSON.parse(t); } catch (e) { return; }
      if (a.op === 'auto') return;
      if (!a.key) err('Действие «Свет (лента)»: не выбран момент.'); else if (lKnown.indexOf(a.key) < 0) warn('Действие «Свет (лента)»: момента «' + a.key + '» нет на вкладке «Свет» — убедитесь, что он есть в программе «Свет».');
      if (!LT.on) warn('Действие «Свет (лента)» ничего не сделает: в «Сеть и события» → «Свет» центр выключен.');
    });
    // П69: каскад поломок
    var csc = game.cascade || normCascade(null), csSeen = {};
    if (csc.rows.length) {
      if (!csc.who.length) warn('Каскад поломок: не выбрано, кто чинит, — чинить сможет любой, крики — у того, кто починил.');
      csc.who.forEach(function (id) { if (!byId(game.accounts, id)) err('Каскад поломок: в «кто чинит» — удалённый персонаж.'); });
      if (csc.game && (byId(game.games || [], csc.game) || {}).kind !== 'circle') err('Каскад поломок: выбранная мини-игра удалена или это не «круг».');
      csc.rows.forEach(function (r, i) {
        var nm = 'Каскад поломок, система «' + (r.name || i + 1) + '»', ev = cascadeEvent(r).toUpperCase(), cd = norm(r.code);
        if (!cd) err(nm + ': нет QR.');
        if (!ev) err(nm + ': нет ни названия, ни события ремонта.');
        if (cd && csSeen['c' + cd]) err(nm + ': такой QR уже есть у другой системы.');
        if (ev && csSeen['e' + ev]) err(nm + ': такое событие уже есть у другой системы.');
        csSeen['c' + cd] = csSeen['e' + ev] = true;
      });
      if (!csc.miss.trim()) warn('Каскад поломок: нет события «внеочередная поломка» — промах на нулевом этапе ничего не сломает.');
      if (!csc.screams.length) warn('Каскад поломок: нет записей крика — будет встроенный сигнал.');
      if (!csc.last) warn('Каскад поломок: нет записи последнего крика — будет встроенный сигнал.');
      csc.screams.concat(csc.last || []).forEach(function (f) { if (files && !files[f]) err('Каскад поломок: нет файла ' + f); });
    }
    // П68 (К12-г): планшеты
    var tbs = game.blocks.filter(function (b) { return b.tablet; }), tbc = game.tablets || normTablets(null), tbn = {};
    if (tbs.length) {
      if (!tbc.fixers.length) warn('Планшеты: не выбрано, кто их чинит, — починятся только сами («Сцены» → «Планшеты»).');
      tbc.fixers.forEach(function (f) {
        if (!byId(game.accounts, f.acc)) err('Планшеты: в списке «кто чинит» не выбран персонаж.');
        if (f.way === 'talk' && rowsOf(tbc.phrases).length < tbc.talkN) err('Планшеты: для «допроса» нужно не меньше ' + tbc.talkN + ' фраз, а есть ' + rowsOf(tbc.phrases).length + '.');
      });
      tbc.sounds.forEach(function (f) { if (files && !files[f]) err('Планшеты, «реакция»: нет файла ' + f); });
    }
    tbs.forEach(function (b) {
      var t = b.tablet, nm = 'Файл в планшете «' + (b.title || '?') + '»', own = b.who || [];
      if (!own.length) warn(nm + ': не выбран владелец — планшет найдёт каждый.');
      own.forEach(function (id) {
        tbn[id] = (tbn[id] || 0) + 1;
        if (tbc.fixers.length && !tabletFixers(game, b, id, {}).length) warn(nm + ': починить некому (свой чинить нельзя) — починится только сам.');
      });
      (t.steps || []).forEach(function (x) { if (x.file ? !byId(game.blocks, x.file) : !byId(game.tasks || [], x.task)) err(nm + ': среди «что раскрывает» — удалённый файл или задание.'); });
      if (!t.at && (t.steps || []).some(function (x) { return x.task && !x.min; })) warn(nm + ': ждёт задание, а время «и так» не задано — если задание не выполнят, файл откроется только в следующей главе.');
      if (!t.at && !tabletSteps(game, b, own[0] || '').length) warn(nm + ': перед ним нет файлов и время не задано — откроется целиком сразу после ремонта.');
      if (b.garble) warn(nm + ': отмечено и «искажён до главы» — до неё не откроется, хоть и починен.');
      if (!(b.items || []).some(function (it) { return it.type === 'text' && it.text; })) warn(nm + ': нет текста — в планшете будет пусто.');
    });
    Object.keys(tbn).forEach(function (id) { if (tbn[id] > 1) { var a = byId(game.accounts, id); warn('Планшеты: у «' + (a ? a.name : id) + '» их ' + tbn[id] + ' — задумано не больше одного.'); } });
    // П65 (К12-б)
    if (game.theft && game.theft.on && !byId(game.accounts, game.theft.boss)) warn('Кражи: не выбран капитан — снять блок с нарушителя сможет только пульт.');
    (game.bags || []).forEach(function (b) { if (!b.code) warn('Багаж «' + b.name + '»: нет QR.'); });
    (game.trips || []).forEach(function (t) {
      if (!t.code) err('Экспедиция «' + t.name + '»: нет QR входа.');
      if (!t.points.some(function (p) { return !p.opt; })) err('Экспедиция «' + t.name + '»: нет обязательных точек — кончится сразу.');
      t.points.forEach(function (p) { if (!p.code) err('Экспедиция «' + t.name + '»: у точки «' + (p.title || '?') + '» нет QR.'); });
    });
    // В3 (418, 863): сцена после выстрела
    if (game.duel && game.duel.on && game.duel.scene) {
      if (!byId(game.blocks, game.duel.fallInfo)) warn('Потасовка: у сцены не выбран блок сведений — остальным нечего открыть.');
      if (!(game.boxes || []).some(function (b) { return b.code && b.var && byId(game.res || [], b.res); })) warn('Потасовка: нет хранилища с QR, веществом и переменной — в сцене некуда отдавать дозы.');
    }
    // П63 (К11): горячая линия
    if (game.line && game.line.on) {
      if (!game.line.code) err('Горячая линия: нет номера.');
      else if (resolveOwn(game, game.line.code)) err('Горячая линия: номер совпадает с другим кодом.');
      if (!rowsOf(game.line.triggers).length && !(game.line.useCensor && game.censor.on)) err('Горячая линия: нет ни одного повода — дозвониться нельзя.');
    }
    // П60 (К8): фильтр и особые задания
    var cz = game.censor;
    if (cz && cz.on) {
      if (!censorWords(cz).length && !cz.curse) warn('Фильтр: включён, но списки пусты.');
      censorRows(cz.pairs).concat(censorRows(cz.keys), [{ t: 'мат', a: answers(cz.curseText) }]).forEach(function (r) { r.a.forEach(function (x) { var f = censorFind(cz, x); if (f) err('Фильтр: ответ «' + x + '» сам срабатывает («' + f.hit + '») — будет по кругу.'); }); });
      if (cz.curse && !answers(cz.curseText).length) warn('Фильтр: у грубых слов нет ответа — они не срабатывают.');
    }
    (game.tasks || []).forEach(function (t) {
      if (!t.perf) return;
      var nm = 'Задание «' + (t.title || '?') + '»';
      if (t.perf === 'visit') { if (!byId(game.rooms || [], t.perfSys)) err(nm + ': не выбран отсек.'); return; }
      if (t.perf === 'letter') { if (t.mode !== 'each' && (t.who || []).length !== 1) warn(nm + ' (письмо): не «каждому своё» — письмо отправит только один.'); return; }   // П72
      if (!rowsOf(t.perfText).length) err(nm + ': нет текста, который надо произнести.');
      if (t.perf === 'debate' && !rowsOf(t.perfText2).length) err(nm + ': нет фраз второго участника.');
      if (t.perf === 'route' && !rowsOf(t.perfSys).length) warn(nm + ': нет списка систем.');
      // П75: «незаметно от других телефонов» — фраза и должна быть запретной
      if (cz && cz.on && t.perf !== 'dark') rowsOf(t.perfText).concat(rowsOf(t.perfText2)).forEach(function (x) { var f = censorFind(cz, x); if (f) warn(nm + ': в тексте есть то, на что срабатывает фильтр у стоящих рядом: «' + f.hit + '».'); });
    });
    // П59 (К9): зависимости
    (game.deps || []).forEach(function (d) {
      var nm = 'Зависимость «' + d.name + '»';
      if (accIds(game).indexOf(d.acc) < 0) err(nm + ': не выбран персонаж.');
      if (!d.say && !d.any && !d.res.length) err(nm + ': нечем снять — выберите вещество или «высказаться».');
      d.res.forEach(function (id) { if (!byId(game.res || [], id)) err(nm + ': вещество не найдено (удалено?).'); });
      if (!depLines(d.lines1).length) warn(nm + ': нет ни одной фразы.');
      if (d.say && !depLines(d.says).length) warn(nm + ': нет фраз «что высказать».');
      [d.glitch2, d.glitch3].forEach(function (g) { if (g && !byId(game.glitches, g)) err(nm + ': сбой не найден (удалён?).'); });
    });
    // П58 (К9): вещества, шкафчик, ящики
    (game.res || []).forEach(function (r) {
      var v = sharedVar(game, r.var), nm = 'Вещество «' + (r.name || '?') + '»';
      if (!v || !v.personal) err(nm + ': «сколько у персонажа» — нужна личная переменная' + (r.var ? ' («' + r.var + '» — не личная)' : '') + '.');
    });
    if (game.cabinet && game.cabinet.on) {
      var cb = game.cabinet, cv = sharedVar(game, cb.var);
      if (!cb.code) warn('Шкафчик: нет QR.');
      if (!byId(game.res || [], cb.res)) err('Шкафчик: не выбрано вещество.');
      if (!cv || cv.personal) err('Шкафчик: «сколько внутри» — нужна общая (не личная) переменная.');
      if (accIds(game).indexOf(cb.medic) < 0) err('Шкафчик: не выбран медик — выдать никто не сможет.');
    }
    (game.boxes || []).forEach(function (b) { if (!b.code) warn('Ящик «' + (b.name || '?') + '»: нет QR.'); });
    // П57 (К5): отсеки
    var rq = {};
    (game.rooms || []).forEach(function (r) {
      var nm = 'Отсек «' + (r.name || '?') + '»', c = norm(r.code);
      if (!c) warn(nm + ': нет QR — открыть и осмотреть его можно только на терминале.');
      else if (rq[c]) err(nm + ': тот же QR, что у отсека «' + rq[c] + '».');
      else { rq[c] = r.name; if (game.codes.some(function (k) { return norm(k.code) === c && k.room !== r.id; })) warn(nm + ': его QR есть и у кода без этого отсека — код сработает при любом статусе.'); }
      if (r.owner && accIds(game).indexOf(r.owner) < 0) err(nm + ': хозяин — удалённый персонаж.');
      var opens = JSON.stringify([game.codes, game.rules, game.tasks, game.games, game.notices]).indexOf('"room":"' + r.id + '","st"') >= 0 || JSON.stringify([game.codes, game.rules, game.tasks, game.games]).indexOf('"type":"room"') >= 0;
      if (roomRank(r.status) < 2 && !Object.keys(r.byCh || {}).length && !opens) warn(nm + ': закрыт с начала, а открыть его нечем (действие «Отсек», статус по главе) — только с пульта или терминала.');
    });
    game.codes.forEach(function (k) {
      if (k.room && !byId(game.rooms || [], k.room)) err('Код «' + (k.code || '?') + '»: отсек удалён.');
      if (k.trap && !(k.trapActions || []).length && !k.trapText) warn('Код «' + (k.code || '?') + '»: ловушка без текста и действий.');
    });
    // П55 (К4-б, К4-в): предметы — цена, голосовые команды
    (game.apps || []).forEach(function (a) {
      var pv = a.price && a.price.var ? sharedVar(game, a.price.var) : null;
      if (a.give && a.price && a.price.var && (!pv || !pv.personal)) err('Предмет «' + (a.name || '?') + '»: цена — «' + a.price.var + '» не личная переменная.');
      if (a.gone && !(a.uses > 0)) warn('Предмет «' + (a.name || '?') + '»: «пропадает, когда израсходован», а число раз не задано — не пропадёт.');
      if (a.voice && !voiceNorm(a.voice)) warn('Предмет «' + (a.name || '?') + '»: голосовую команду «' + a.voice + '» нельзя сказать (нет слов).');
    });
    (game.accounts || []).forEach(function (ac) {
      var seen = {};
      BASE_TOOLS.map(function (t) { return { name: t.name, voice: baseInfo(game, t.id).voice }; }).concat((game.apps || []).filter(function (a) { return allowed(a.who || [], ac.id); })).forEach(function (x) {
        var p = toolPhrase(game, ac, x.voice);
        if (!p) return;
        if (seen[p]) warn('Персонаж «' + (ac.name || '?') + '»: у предметов «' + seen[p] + '» и «' + x.name + '» одна голосовая команда.');
        seen[p] = x.name;
      });
    });
    dayProblems(game, err, warn);
    return out;
  }
  /* П51 (06, 930, 931; Т83-14 б, Т83-16 а; К6-г): что может держать «конец дня» вечно; номера; эфир; особые задания */
  function dayProblems(game, err, warn) {
    var T = (game.tasks || []).map(tn), ideo = ideoCfg(game);
    if (T.length) {
      T.forEach(function (t) {
        if (t.opt || t.openMin > 0 || taskShared(game, t) || (t.mode === 'one' && taskCands(game, t).length > t.picks)) return;
        if (t.open || t.after.length) err('Задание «' + t.title + '»: личное и открывается не с начала главы, а «не позже» не задано — может не открыться и держать «конец дня». Поставьте «не позже» или «необязательно».');
      });
      (game.blocks || []).forEach(function (b) {
        if (!b.story || b.opt || b.start || b.openMin > 0 || b.chapter === 0 || mPair(game, b)) return;
        err('Файл «' + (b.title || '?') + '»: открывается не сразу, а «не позже» не задано — может не прийти и держать «конец дня». Поставьте «не позже» или «необязательно».');
      });
      (game.accounts || []).forEach(function (a) { if (!a.num) warn('Персонаж «' + (a.name || '?') + '» без номера: в строке «кого ждём» вместо номера будет «?».'); });
    }
    var pre = preFiles(game), rad = game.radio || {};
    (rad.tx || []).concat(rad.jams || []).forEach(function (t) {
      if (pre[t.file]) err('Радио: «' + (t.name || t.file) + '» — запись файла «' + pre[t.file] + '», выданного до игры: в эфир она не попадёт. Уберите её из передач.');
    });
    var its = T.filter(function (t) { return t.ideo; }), th = ideo.thanks;
    // П54 (К7): предел главы и «не позже»; интерлюдия
    (game.chapters || []).forEach(function (c, i) {
      var f = chapterFlow(game, i + 1), nm = 'Глава «' + (c.name || i + 1) + '»';
      if (f.limit > 0) {
        T.forEach(function (t) { if (t.chapter === i + 1 && t.openMin > f.limit) err(nm + ': «не позже» у задания «' + t.title + '» (' + t.openMin + ' мин) — после предела главы (' + f.limit + ' мин).'); });
        (game.blocks || []).forEach(function (b) { if (b.story && (b.chapter || 1) === i + 1 && b.openMin > f.limit) err(nm + ': «не позже» у файла «' + (b.title || '?') + '» — после предела главы.'); });
      }
      if (f.inter.on && !f.pause) warn(nm + ': интерлюдия есть, а паузы после дня нет — начинать её придётся сразу после «день завершён».');
      if (f.inter.on && f.inter.autoMin > 0 && f.inter.autoMin < f.inter.btnMin) warn(nm + ', интерлюдия: сама кончается (' + f.inter.autoMin + ' мин) раньше, чем появится кнопка (' + f.inter.btnMin + ' мин).');
      if (f.inter.on && !accIds(game).some(function (id) { return interTopics(game, i + 1, id).length; })) warn(nm + ', интерлюдия: нет ни одной темы для разговора.');
    });
    // П52 (Т85-2 б): награда — у самого задания; прежние награды по счёту — предупреждение
    its.forEach(function (t) { if (!t.actions.length && t.id !== th.task) warn('Особое задание «' + t.title + '»: награды нет (действия награды у задания пусты).'); });
    if (ideo.first.length || ideo.rest.length || ideo.restText) warn('Особые задания: заданы прежние награды «за первое / за следующее» — они выдаются сверх наград самих заданий. Перенесите их в награды заданий и удалите.');
    // П53 (06, 944): «у кого меньше / остальным» — нужна личная переменная
    T.forEach(function (t) {
      t.actions.forEach(function (a) {
        if (!a || !a.cmp) return;
        var v = sharedVar(game, a.cmpVar);
        if (!v || !v.personal) err('Задание «' + t.title + '», награда: «у кого меньше / остальным» — нужна личная переменная' + (a.cmpVar ? ' («' + a.cmpVar + '» — не личная)' : '') + '.');
        else if (t.mode === 'each') warn('Задание «' + t.title + '», награда: «у кого меньше / остальным» у задания «каждому своё» не действует — действие получит каждый.');
      });
    });
    T.forEach(function (t) { if (t.till > (game.chapters || []).length) warn('Задание «' + t.title + '»: действует до главы ' + t.till + ', а её нет.'); });
    if (th.on) {
      if (th.task) { if (!byId(T, th.task)) err('«Благодарность»: выбрано удалённое задание — её никто не получит.'); }
      else if (th.chapter > (game.chapters || []).length) err('«Благодарность»: главы ' + th.chapter + ' нет.');
      else if (!its.some(function (t) { return t.chapter >= th.chapter; })) err('«Благодарность»: с главы ' + th.chapter + ' нет особых заданий — её никто не получит.');
      else warn('«Благодарность»: не выбрано задание — достанется первому, кто выполнит любое особое.');
      if (!th.text.trim()) warn('«Благодарность»: нет текста.');
    }
  }
  /* П47 (К6-а): задания — ссылки «после», круг, открытие без события, выполнение без способа */
  function taskProblems(game, err, warn) {
    var T = (game.tasks || []).map(tn), ways = packWays(game);
    T.forEach(function (t) {
      var nm = '«' + t.title + '»';
      t.after.forEach(function (id) { if (!byId(T, id)) err('Задание ' + nm + ': в «после заданий» — удалённое задание.'); });
      if (t.open === 'event' && !t.openEvent) err('Задание ' + nm + ': открывается по событию, но событие не указано.');
      if (t.who.length && !taskCands(game, t).length) err('Задание ' + nm + ': в «Кто» нет ни одного персонажа пакета.');
      // П48 (Т79-2 а): «не позже» раньше, чем у задания из «после» той же главы — оно закроется заглушкой раньше своей страховки
      if (t.openMin > 0) t.after.forEach(function (id) {
        var x = byId(T, id);
        if (x && x.chapter === t.chapter && x.openMin > t.openMin) warn('Задание ' + nm + ': «не позже» (' + t.openMin + ' мин) раньше, чем у задания из «после» «' + x.title + '» (' + x.openMin + ' мин) — то закроется раньше своего срока.');
      });
      if (t.mode === 'one' && t.picks > 1 && taskCands(game, t).length && taskCands(game, t).length < t.picks) warn('Задание ' + nm + ': назначить ' + t.picks + ', а кандидатов ' + taskCands(game, t).length + '.');
      if (!ways.task[t.id]) warn('Задание ' + nm + ': его нечем выполнить (нет действия «Задание → выполнено» у кода, правила, мини-игры, нет события и «Как выполняется») — только с пульта.');
      var seen = {}, stack = [t.id];
      while (stack.length) {
        var x = byId(T, stack.pop());
        if (!x) continue;
        for (var i = 0; i < x.after.length; i++) {
          if (x.after[i] === t.id) { err('Задание ' + nm + ': круг в «после заданий» — оно ждёт само себя.'); stack = []; break; }
          if (!seen[x.after[i]]) { seen[x.after[i]] = 1; stack.push(x.after[i]); }
        }
      }
    });
    // П48 (Т79-6 а): действие «Задание» ведёт на удалённое задание (коды, правила, мини-игры, приборы, награды заданий)
    var where = [['codes', function (c) { return 'код «' + (c.code || c.note || '?') + '»'; }], ['rules', function (r) { return 'правило «' + (r.name || r.id || '?') + '»'; }],
      ['games', function (x) { return 'мини-игра «' + (x.name || '?') + '»'; }], ['apps', function (a) { return 'прибор «' + (a.name || '?') + '»'; }],
      ['tasks', function (x) { return 'награда задания «' + (x.title || '?') + '»'; }]];
    var bad = {};
    function walk(o, label) {
      if (Array.isArray(o)) { o.forEach(function (x) { walk(x, label); }); return; }
      if (!o || typeof o !== 'object') return;
      if (o.type === 'task' && o.task && !byId(T, o.task)) bad[label] = 1;
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k], label); });
    }
    if (T.length || JSON.stringify([game.codes, game.rules, game.games, game.apps]).indexOf('"type":"task"') >= 0)
      where.forEach(function (w) { (game[w[0]] || []).forEach(function (x) { walk(x, w[1](x)); }); });
    Object.keys(bad).forEach(function (l) { err('Действие «Задание» ведёт на удалённое задание: ' + l + '.'); });
    if (game.taskBoss && accIds(game).indexOf(game.taskBoss) < 0) err('Задания: назначающий — удалённый персонаж.');
  }

  /* Простая разметка текста: # заголовок, **жирный**, _курсив_, ~~зачёркнутый~~, переводы строк. */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function markup(text) {
    var lines = String(text || '').split(/\r?\n/);
    var html = [];
    var para = [];
    function inline(s) {
      return esc(s)
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/~~(.+?)~~/g, '<s>$1</s>')
        .replace(/(^|[\s(])_(.+?)_(?=$|[\s.,!?:;)])/g, '$1<i>$2</i>');
    }
    function flush() {
      if (para.length) html.push('<p>' + para.map(inline).join('<br>') + '</p>');
      para = [];
    }
    lines.forEach(function (l) {
      var m = /^(#{1,2})\s+(.*)$/.exec(l);
      if (m) { flush(); html.push('<h' + (m[1].length + 2) + '>' + inline(m[2]) + '</h' + (m[1].length + 2) + '>'); }
      else if (/^\s*$/.test(l)) flush();
      else if (/^-{3,}\s*$/.test(l)) { flush(); html.push('<hr>'); }
      else para.push(l);
    });
    flush();
    return html.join('');
  }

  /* Полупрозрачные оттенки цветов главы — переменными (--text-30 и т. п.), а не color-mix():
     старый WebView (Android 7–9 без обновлений) color-mix не знает, и фон кнопок пропадал. */
  var MIX = { text: [8, 15, 30, 40, 60], dim: [40, 50], accent: [45] };
  function rgba(hex, pc) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return hex;
    var x = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
    var n = parseInt(x, 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + (pc / 100) + ')';
  }
  /* ---------- цвета персонажей (П-50) ---------- */
  function hexOk(h) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || '').trim());
    if (!m) return '';
    return '#' + (m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1]).toLowerCase();
  }
  function rgbOf(h) { var n = parseInt((hexOk(h) || '#33ff66').slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function hexOf(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  /* Цвет по id палитры или прямо '#rrggbb' (мастер с пульта); '' — нет. */
  function paletteColor(game, id) {
    if (!id) return '';
    if (/^#/.test(id)) return hexOk(id);
    var p = byId(game.palette || [], id);
    return p ? p.color : '';
  }
  /* Тема главы с основным цветом персонажа: текст — цвет, остальное выводится из него. */
  function colorTheme(theme, hex) {
    var t = Object.assign({}, DEFAULT_THEME, theme || {});
    hex = hexOk(hex);
    if (!hex) return t;
    var c = rgbOf(hex);
    t.text = hex;
    t.dim = hexOf(c.map(function (v) { return v * 0.55; }));
    t.accent = hexOf(c.map(function (v) { return v + (255 - v) * 0.6; }));
    t.bg = hexOf(c.map(function (v) { return 3 + v * 0.02; }));
    t.panel = hexOf(c.map(function (v) { return 4 + v * 0.065; }));
    return t;
  }
  function colorCfg(acc, n) { return (acc && acc.colors && acc.colors[String(n || 1)]) || {}; }
  /* Цвета, которые можно выбрать в главе n. */
  function allowedColors(game, n) {
    var ch = game.chapters[(n || 1) - 1] || {};
    var list = ch.colors && ch.colors.length ? ch.colors : null;
    return game.palette.filter(function (p) { return !list || list.indexOf(p.id) >= 0; });
  }
  /* Действующий цвет персонажа в главе n: выбор игрока или мастера (если разрешён в главе и не сброшен), иначе цвет по умолчанию; '' — как у главы.
     my: {color, colorCh, colorBy} из состояния телефона. */
  function effColor(game, acc, n, my) {
    n = n || 1;
    var ch = game.chapters[n - 1] || {};
    my = my || {};
    if (ch.force) return ch.force;
    var pick = my.color;
    if (pick && my.colorBy !== 'master') {
      if (ch.colorReset && (my.colorCh || 1) < n) pick = '';
      else if (!/^#/.test(pick) && allowedColors(game, n).every(function (p) { return p.id !== pick; })) pick = '';
    }
    if (pick && my.colorBy === 'master' && ch.colorReset && (my.colorCh || 1) < n) pick = '';
    return pick || colorCfg(acc, n).def || '';
  }
  /* Меняет ли персонаж цвет в любое время (кнопка ◐): по главам в «Аккаунтах»; мастер включает и выключает на время главы. */
  function anyColor(game, acc, n, my) {
    my = my || {};
    if (my.colorAny && my.colorAny.ch === (n || 1)) return !!my.colorAny.v;
    return !!colorCfg(acc, n).any && !(game.chapters[(n || 1) - 1] || {}).force;
  }
  function themeFor(game, acc, n, my) {
    var ch = game.chapters[(n || 1) - 1] || game.chapters[0];
    return colorTheme(ch.theme, paletteColor(game, effColor(game, acc, n, my)));
  }
  /* Каким цветом сообщения персонажа видят другие: закреплённый в главе — всегда; иначе — его цвет, если в главе включено «цветом отправителя». */
  function sendColor(game, acc, n, my) {
    var cfg = colorCfg(acc, n);
    if (cfg.pin) return paletteColor(game, cfg.pin);
    var ch = game.chapters[(n || 1) - 1] || {};
    if (!ch.senderColor) return '';
    return paletteColor(game, effColor(game, acc, n, my)) || colorTheme(ch.theme).text;
  }

  function themeCss(theme) {
    var t = Object.assign({}, DEFAULT_THEME, theme || {});
    var mix = '';
    Object.keys(MIX).forEach(function (k) { MIX[k].forEach(function (pc) { mix += '--' + k + '-' + pc + ':' + rgba(t[k], pc) + ';'; }); });
    return ':root{--bg:' + t.bg + ';--panel:' + t.panel + ';--text:' + t.text + ';--dim:' + t.dim +
      ';--accent:' + t.accent + ';--warn:' + t.warn + ';--font:' + (FONTS[t.font] || FONTS.mono) + ';' + mix + '}';
  }

  /* Чтение и запись пакета (нужен JSZip). */
  function readPack(data) {
    return root.JSZip.loadAsync(data).then(function (zip) {
      var entry = zip.file('game.json');
      if (!entry) throw new Error('В пакете нет game.json');
      return entry.async('string').then(function (text) {
        var game = normalize(JSON.parse(text));
        var files = {};
        var jobs = [];
        zip.folder('media').forEach(function (path, file) {
          if (file.dir) return;
          jobs.push(file.async('blob').then(function (b) { files[path] = b; }));
        });
        return Promise.all(jobs).then(function () { return { game: game, files: files }; });
      });
    });
  }

  function radioNorm(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.views)) return null;
    function num(x, d, lo, hi) { x = +x; return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; }
    var views = r.views.filter(function (v) { return v && typeof v === 'object' && v.name; }).map(function (v, i) {
      return { name: String(v.name), level: Math.max(1, Math.floor(+v.level || i + 1)), type: String(v.type || 'fixed'), noise: String(v.noise || ''),
        noiseVolume: num(v.noiseVolume, 60, 0, 100), noiseRanges: v.noiseRanges == null ? '88-108' : String(v.noiseRanges),
        jamsMin: Math.round(num(v.jamsMin, 4, 0, 50)), jamsMax: Math.round(num(v.jamsMax, 5, 0, 50)), incoming: v.incoming == null ? 'ВХОДЯЩАЯ ПЕРЕДАЧА' : String(v.incoming) };
    });
    if (!views.length) return null;
    function track(t) {
      var o = { id: String(t.id), name: String(t.name || ''), file: String(t.file || ''), gain: num(t.gain, 100, 0, 100), width: num(t.width, 1, 0.1, 20) };
      if (t.view != null) o.view = String(t.view);
      if (t.text != null) o.text = String(t.text);
      if (t.only) o.only = true;
      return o;
    }
    function list(l) { return (Array.isArray(l) ? l : []).filter(function (t) { return t && typeof t === 'object' && t.id && t.file; }).map(track); }
    return { views: views, tx: list(r.tx), jams: list(r.jams) };
  }

  /* П51 (06, 931): записи сюжетных файлов, выданных до игры (глава 0; и их «М»), — в эфир радио не попадают */
  function preFiles(game) {
    var o = {};
    ((game && game.blocks) || []).forEach(function (b) {
      var p = mPair(game, b);
      if (!b.story || !(b.chapter === 0 || (p && p.chapter === 0))) return;
      if (b.audio) o[b.audio] = b.title || '?';
      if (b.flash) o[b.flash] = b.title || '?';
      (b.items || []).forEach(function (it) { if (it && it.file) o[it.file] = b.title || '?'; });
    });
    return o;
  }

  /* П71 (06, 345, 867; Т72-20…24): ознакомительный пакет персонажа — новый объект игры, в котором только: он сам (без пароля и функций), его
     сюжетные файлы, выданные до игры (глава 0, с «М»), общие статьи раздела 1, открытые с начала, и «Общие правила». Кодов, правил
     событий, чужих файлов и мастерского кода нет. Медиа — writePack(…, true): только нужные. */
  function introPack(game, accId) {
    var a = byId(game.accounts, accId);
    if (!a) return null;
    function own(b) { return (b.who || []).indexOf(accId) >= 0; }
    var pre = {}, blocks = [];
    game.blocks.forEach(function (b) { if (b.story && !b.mOf && b.chapter === 0 && own(b)) pre[b.id] = 1; });
    game.blocks.forEach(function (b) {
      var p = mPair(game, b), mine = !!(pre[b.id] || (p && pre[p.id]));
      var com = !b.story && !b.hidden && docSecNum(game, b) === 1 && b.start && b.chapter <= 1 && (!(b.who || []).length || own(b));
      if (!mine && !com) return;
      blocks.push({ id: b.id, title: b.title, section: '', docSec: com ? 1 : 0, showName: b.showName || '', story: mine, mOf: b.mOf || '', who: [], chapter: mine ? 0 : 1, start: true, pub: 'no', audio: b.audio || '', flash: b.flash || '',
        items: clone(b.items || []) });
    });
    if (String(game.rulesText || '').trim()) blocks.push({ id: 'intro-rules', title: 'Правила', section: '', who: [], chapter: 1, start: true, items: [{ type: 'text', text: game.rulesText }] });
    return normalize({ title: game.title, version: game.version, intro: { acc: accId }, firstRun: false, sounds: game.sounds, masterCode: uid('x') + uid('y'), settingsCode: uid('z'),
      texts: clone(game.texts || {}), chapters: [clone(Object.assign({}, game.chapters[0], { message: '', actions: [] }))], menuIcons: clone(game.menuIcons || {}), protect: clone(game.protect || {}), colors: clone(game.colors || null) || undefined,
      story: { docSecs: true, docSecNames: clone((game.story && game.story.docSecNames) || []) },
      accounts: [{ id: a.id, name: a.name, profession: a.profession, num: a.num, color: a.color, items: clone(a.items || []), login: '', modules: [] }], blocks: blocks });
  }

  function usedFiles(game) {
    var used = {};
    game.accounts.concat(game.blocks).forEach(function (o) {
      o.items.forEach(function (it) { if (it.file) used[it.file] = true; });
    });
    // П32: запись и вспышка сюжетного файла, голосовое напоминание; события (картинка, видео, звук)
    game.blocks.forEach(function (b) { if (b.audio) used[b.audio] = true; if (b.flash) used[b.flash] = true; });
    storyVoices(game.story).forEach(function (f) { used[f] = true; });   // П34: все записи голосового напоминания (П38: общие не играют, но файлы держим до «Раздать главам»)
    (game.chapters || []).forEach(function (c) { storyVoices(c).forEach(function (f) { used[f] = true; }); });   // П35: и у глав
    (game.notices || []).forEach(function (n) { ['img', 'video', 'mp3'].forEach(function (k) { if (n[k]) used[n[k]] = true; }); });
    // П43: голос проверки звука, образец «Текста», радио телефона
    (game.soundCheck || []).forEach(function (f) { if (f) used[f] = true; });
    if (game.textSample) used[game.textSample] = true;
    game.accounts.forEach(function (a) { if (a.firewallImg) used[a.firewallImg] = true; });   // П62
    (game.deps || []).forEach(function (d) { [d.whisper].concat(d.voices || []).forEach(function (f) { if (f) used[f] = true; }); });   // П59
    (game.speeches || []).forEach(function (x) { x.files.forEach(function (f) { used[f] = true; }); });   // П67
    if (game.rest) game.rest.music.forEach(function (m) { if (m.file) used[m.file] = true; });   // П66
    (game.psy || []).forEach(function (t) { t.steps.forEach(function (q) { if (q.pic) used[q.pic] = true; if (q.flash) used[q.flash] = true; }); });
    if (game.tablets) (game.tablets.sounds || []).forEach(function (f) { used[f] = true; });   // П68
    if (game.flowers && game.flowers.music) used[game.flowers.music] = true;   // П70
    if (game.cascade) (game.cascade.screams || []).concat(game.cascade.last || []).forEach(function (f) { used[f] = true; });   // П69
    if (game.duel) ['goneImg', 'fallAudio', 'deadAudio'].forEach(function (k) { if (game.duel[k]) used[game.duel[k]] = true; });   // П64
    if (game.duel) Object.keys(game.duel.fallBy || {}).forEach(function (a) { if (game.duel.fallBy[a]) used[game.duel.fallBy[a]] = true; });
    var r = game.radio;
    if (r) { (r.views || []).forEach(function (v) { if (v.noise) used[v.noise] = true; }); (r.tx || []).concat(r.jams || []).forEach(function (t) { if (t.file) used[t.file] = true; }); }
    return used;
  }

  function writePack(game, files, onlyUsed) {
    var zip = new root.JSZip();
    zip.file('game.json', JSON.stringify(game, null, 1));
    var used = usedFiles(game);
    Object.keys(files).forEach(function (name) {
      if (onlyUsed && !used[name]) return;
      zip.file('media/' + name, files[name], { compression: 'STORE' });
    });
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/zip' });
  }

  /* Функции приложения, которые включаются аккаунту (вкладки сверх «Данные», «Код», «Сканер»). */
  /* ---------- голос (П-58) ---------- */
  function voiceNorm(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9\[\] ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var DIGIT_WORDS = { 'ноль': '0', 'нуль': '0', 'один': '1', 'одна': '1', 'два': '2', 'две': '2', 'три': '3', 'четыре': '4', 'пять': '5',
    'шесть': '6', 'семь': '7', 'восемь': '8', 'девять': '9' };
  /* Сообщения центру — так же, как их шлёт doActions плеера (таймеры для отложенных). */
  function wireMessages(net) {
    return net.map(function (m) {
      var o = clone(m);
      var delay = o.delay;
      delete o.delay; delete o.local;
      return delay ? { t: 'timer', id: '', delay: delay, emit: [o] } : o;
    });
  }
  /* Что слушает телефон этого персонажа сейчас: фразы кодов, доступных ему в этой главе.
     net — готовые сообщения центру (служба шлёт их сама, даже с погашенным экраном); null — код с ограничениями
     или подписями, его целиком выполняет приложение. every — мс. */
  function voiceConfig(game, state) {
    var out = { phrases: [], digits: game.voice.digits !== false, minConf: game.voice.minConf, sens: game.voice.sens };
    if (!state.account) return out;
    game.codes.forEach(function (c) {
      var text = voiceNorm(c.voice);
      if (!text || c.app) return;
      if ((state.chapter || 1) < c.chapter) return;
      var v = pickVariant(c, state);
      var mineToo = !!v || allowed(c.who, state.account);
      if (!mineToo && !c.term) return;
      var r = { kind: 'code', code: c, ok: true, variant: v };
      // с условием «когда» код целиком решает приложение (служба условий не знает)
      var net = !mineToo ? [] : codeNeeds(r) || (c.when && c.when.length) ? null : wireMessages(expandActions(game, c.actions, { self: state.account, now: '{{now}}' }).net);
      if (c.term && net) net = [termCodeMsg(game, c, state.account, true)].concat(net);
      // фраза для терминала — по умолчанию у одного телефона (кто первый спросил центр), чтобы терминал не получил её дважды
      out.phrases.push({ id: c.id, text: text, max: c.voiceMax || (c.term ? 1 : 0), every: (c.voiceEvery || 0) * 1000, net: net, term: c.term, mine: mineToo, scr: !!c.voiceScreen });
    });
    // П25: «код прослушки» словами — голосом у шпиона (цифрами — как обычный набранный код)
    var me = byId(game.accounts, state.account);
    if (me && (me.modules.indexOf('spy') >= 0 || (state.mods || {}).spy === 'on')) game.accounts.forEach(function (a) {
      var t = voiceNorm(a.spyCode);
      if (a.id !== me.id && t && /[а-яa-z]/.test(t)) out.phrases.push({ id: 'spy:' + a.id, text: t, max: 0, every: 0, net: [], mine: true });
    });
    // П25 (06, 148): защита от взлома фразой — у всех, если в пакете есть «Взлом»
    if (game.hack && game.hack.defendCode && hackInGame(game)) { var dt = voiceNorm(game.hack.defendCode); if (dt && /[а-яa-z]/.test(dt)) out.phrases.push({ id: 'hackdef', text: dt, max: 0, every: 0, net: [], mine: true }); }
    out.spyable = spyInGame(game);
    out.vidable = out.spyable && !!game.spy && !!game.spy.video;   // П26 (06, 156): камера жертвы — служба с типом «камера»
    out.vidCam = game.spy && game.spy.videoCam === 'back' ? 'back' : 'front';
    return out;
  }
  /* Подсказки к словам фразы (П9, ответ 12А): слова, которых модель не знает (список с телефона — game.voice.unknown),
     латиница, цифры, сокращения без гласных. → [{word, why}] */
  function voiceWordHints(game, text) {
    var unk = {};
    String((game.voice && game.voice.unknown) || '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).forEach(function (w) { if (w) unk[w] = 1; });
    var out = [];
    String(text || '').split(/\s+/).forEach(function (raw) {
      var w = voiceNorm(raw);
      if (!w) return;
      if (unk[w]) out.push({ word: w, why: 'модель этого слова не знает — замените синонимом или другой формой (проверьте снова на телефоне)' });
      else if (/[a-z]/.test(w)) out.push({ word: w, why: 'латиница: модель русская — напишите по-русски, как слышится' });
      else if (/\d/.test(w)) out.push({ word: w, why: 'цифры в фразе: напишите словами («два», «сорок»); одни цифры распознаются и без фразы' });
      else if (w.length >= 3 && !/[аеиоуыэюя]/.test(w)) out.push({ word: w, why: 'похоже на сокращение: напишите, как произносят («эс тэ эл»), или замените словом' });
    });
    return out;
  }

  /* Сообщение терминалу «на телефоне ввели код / услышана фраза» (сессия П9, условие «пришло с телефона»). */
  function termCodeMsg(game, c, accId, voice) {
    var a = byId(game.accounts, accId) || {};
    return { t: 'msg', to: ['role:terminal'], kind: 'code', body: { code: String(c.code || ''), phrase: voiceNorm(c.voice), label: c.label || '',
      acc: accId || '', num: a.num || '', voice: !!voice } };
  }
  /* Разбор услышанного текста (в браузере — проба голоса; на телефоне то же делает служба на Java):
     {code: id} — фраза (длинная важнее короткой), {digits: '123'} — одни цифры, null — ничего. */
  function voiceMatch(cfg, text) {
    var w = voiceNorm(text).split(' ').filter(function (x) { return x; });
    if (!w.length) return null;
    var list = cfg.phrases.slice().sort(function (a, b) { return b.text.split(' ').length - a.text.split(' ').length; });
    for (var i = 0; i < list.length; i++) {
      var p = list[i].text.split(' ');
      for (var k = 0; k + p.length <= w.length; k++) {
        if (p.every(function (x, j) { return w[k + j] === x; })) return { code: list[i].id, phrase: list[i] };
      }
    }
    if (cfg.digits && w.every(function (x) { return DIGIT_WORDS[x]; })) return { digits: w.map(function (x) { return DIGIT_WORDS[x]; }).join('') };
    return null;
  }

  var MODULES = [
    { id: 'chat', name: 'Связь', tab: 'СВЯЗЬ', hint: 'вкладка «СВЯЗЬ»: личные сообщения, общий канал, сообщения системы (нужна сеть)' },
    { id: 'anon', name: 'Анонимная отправка', sub: 'chat', hint: 'в «СВЯЗИ» кнопка «?»: получатель видит не имя, а «неизвестный» (мастер видит, кто писал)' },
    { id: 'delay', name: 'Отложенная отправка', sub: 'chat', hint: 'в «СВЯЗИ» кнопка «⏱»: сообщение уйдёт через 1–60 минут (мастер может удалить)' },
    // П-45: приём SSTV на телефонах убран (ненадёжен на разных телефонах). Старые пакеты открываются, функция не показывается.
    { id: 'sstv', name: 'Приём сигналов', tab: 'СИГНАЛ', retired: true, hint: 'убрано (П-45)' },
    { id: 'photo', name: 'Камера-улика', tab: 'КАМЕРА', hint: 'вкладка «КАМЕРА» (снимки, галерея, своя и фронтальная камера) и кнопка ▣ в «СВЯЗИ»: снимок сразу в чат' },
    { id: 'notes', name: 'Заметки', tab: 'ЗАМЕТКИ', hint: 'вкладка «ЗАМЕТКИ»: свои записи игрока на телефоне' },
    { id: 'spy', name: 'Перехват (шпионаж)', tab: 'ПЕРЕХВАТ', hint: 'П25: вкладка программы шпиона — речь другого телефона приходит текстом; настройка — «Сеть и события» → «Шпионаж»' },
    { id: 'hack', name: 'Взлом (чтение экрана)', tab: 'ВЗЛОМ', hint: 'П25: вкладка программы взлома — ловля волны, экран жертвы размыт, читается полосой; настройка — «Сеть и события» → «Взлом»' },
    // П40 (06, 179, 248): голосовой ввод — речь в текст, «нажми и говори»; это не голосовые сообщения
    { id: 'dictate', name: 'Голосовой ввод', hint: 'кнопка 🎤 в «СВЯЗИ» и «ЗАМЕТКАХ»: нажал и держишь — говоришь, отпустил — надиктованное текстом сразу уходит в чат (с пометкой «голос») или в заметку; до отправки текст не виден. В браузере — проба: сказанное набирают' },
    { id: 'voice', name: 'Голос', hint: 'микрофон слушает ключевые фразы (у кодов) и цифры; режим — в карточке «Голос»; 🎙 в шапке' }
  ];
  var RETIRED = {};
  MODULES.forEach(function (m) { if (m.retired) RETIRED[m.id] = true; });
  var MOD_OFF = [['hidden', 'скрыта'], ['denied', '«НЕТ ДОСТУПА»'], ['broken', '«ПОВРЕЖДЕНО», чинится кодом']];

  root.SG = {
    MODULES: MODULES,
    SPY_MODES: SPY_MODES, SPY_FX: SPY_FX, ulawEnc: ulawEnc, ulawDec: ulawDec, b64enc: b64enc, b64dec: b64dec, normSpy: normSpy, normSpyKinds: normSpyKinds, SPY_KINDS: SPY_KINDS, spyKindsOf: spyKindsOf, spyKindsText: spyKindsText, normHack: normHack, HACK_RESULT: HACK_RESULT, HACK_LOOK: HACK_LOOK, hackInGame: hackInGame, freqOf: freqOf, GAME_REPEAT: GAME_REPEAT, GAME_KINDS: GAME_KINDS, SOUND_EVENTS: SOUND_EVENTS, soundFor: soundFor, soundEntry: soundEntry, soundLoud: soundLoud, normGame: normGame, normFork: normFork, forkCan: forkCan, gameCan: gameCan, gameQr: gameQr, qrFits: qrFits, qrNorm: qrNorm, spyTargets: spyTargets, spySource: spySource, spyInGame: spyInGame, moduleOwners: moduleOwners,
    MODULES_ON: MODULES.filter(function (m) { return !m.retired; }),
    DEFAULT_CHAT: DEFAULT_CHAT,
    DEFAULT_VOICE: DEFAULT_VOICE,
    VOICE_MODES: VOICE_MODES,
    voiceNorm: voiceNorm,
    voiceConfig: voiceConfig,
    voiceMatch: voiceMatch,
    MOD_OFF: MOD_OFF,
    ACTIONS: ACTIONS,
    TASK_MODES: TASK_MODES, TASK_VIEWS: TASK_VIEWS, TASK_OPEN: TASK_OPEN, normTask: normTask, taskNorm: tn, taskKey: taskKey, taskCands: taskCands,
    taskStatus: taskStatus, taskAssignee: taskAssignee, taskAssignees: taskAssignees, taskParts: taskParts, taskShared: taskShared,
    taskInfluence: taskInfluence, taskLowList: taskLowList, taskSkewKeys: taskSkewKeys, taskOnline: taskOnline, HERE_MS: HERE_MS, taskLoad: taskLoad, taskRequests: taskRequests, taskChoice: taskChoice, TASK_INF: TASK_INF,
    TASK_END: TASK_END, taskOffered: taskOffered, taskRefused: taskRefused, taskAuto: taskAuto, taskEffects: taskEffects, taskKeysOf: taskKeysOf, taskStubKeys: taskStubKeys,
    taskEndKeys: taskEndKeys, taskAutoKeys: taskAutoKeys, dayTasks: dayTasks, dayFiles: dayFiles, dayHas: dayHas, SCREENS: SCREENS, chapterFlow: chapterFlow, screenColor: screenColor, dayPaused: dayPaused, interNow: interNow, interDark: interDark, interTopics: interTopics,
    interWaiting: interWaiting, taskLimitKeys: taskLimitKeys, applyNames: applyNames, awayCfg: awayCfg, normInter: normInter, dayEnded: dayEnded, dayForced: dayForced, dayWaiting: dayWaiting, taskDayKeys: taskDayKeys, taskDropKeys: taskDropKeys, taskShare: taskShare, taskPeople: taskPeople, isShare: isShare,
    taskMine: taskMine, taskIn: taskIn, taskLast: taskLast, taskReward: taskReward, taskAvail: taskAvail, taskNoneKeys: taskNoneKeys, taskRefuse: taskRefuse, normIdeo: normIdeo, ideoCfg: ideoCfg, ideoFirst: ideoFirst, ideoWho: ideoWho,
    thanksWinner: thanksWinner, preFiles: preFiles, isTaskClosed: isClosed, infCfg: infCfg, taskRewarder: taskRewarder, taskShown: taskShown, taskIsOpen: taskIsOpen,
    normCode: normCode,
    normBtn: normBtn,
    normBtnStep: normBtnStep,
    btnNow: btnNow,
    pickVariant: pickVariant,
    codeNeeds: codeNeeds,
    codeOutcome: codeOutcome,
    moduleState: moduleState,
    appsFor: appsFor,
    expandActions: expandActions,
    termValue: termValue,
    sharedVar: sharedVar,
    normEvent: normEvent, EVENT_KEYS: EVENT_KEYS, accRef: accRef, varValue: varValue, winValue: winValue, initOf: initOf, maxOf: maxOf, accIds: accIds, pvKey: pvKey, whenValue: whenValue, WIN_MAX: WIN_MAX,
    MENU_TABS: MENU_TABS,
    MENU_GROUPS: MENU_GROUPS, DOC_NAMES: DOC_NAMES, DOC_TABS: DOC_TABS, DOC_ORDER: DOC_ORDER, docSecs: docSecs, docSecNames: docSecNames, docSecNum: docSecNum, worldDays: worldDays, docSort: docSort, sharedBlocks: sharedBlocks, posterPub: posterPub,
    normAssist: normAssist, assistRule: assistRule, assistOpen: assistOpen, assistKnow: assistKnow, assistOwn: assistOwn, assistTask: assistTask, taskSecret: taskSecret, taskStep: taskStep, ASSIST_ROOM: ASSIST_ROOM, packWays: packWays, flow: flow, flowIndex: flowIndex, taskSince: taskSince, BASE_TOOLS: BASE_TOOLS, baseTool: baseTool, baseInfo: baseInfo, normItem: normItem, fitFor: fitFor, glitchSay: glitchSay, gameCo: gameCo, normSpeech: normSpeech, normFinal: normFinal, normTcam: normTcam, finalText: finalText, speechPlan: speechPlan, gameLog: gameLog, normRest: normRest, normPsy: normPsy, psyScore: psyScore, normTheft: normTheft, introPack: introPack, normFlowers: normFlowers, termBusy: termBusy, normCascade: normCascade, normLight: normLight, lightKey: lightKey, lightKeys: lightKeys, lightRule: lightRule, lightNow: lightNow, LIGHT_SRC: LIGHT_SRC, LIGHT_NAMES: LIGHT_NAMES, LIGHT_ST: LIGHT_ST, cascadeRow: cascadeRow, cascadeEvent: cascadeEvent, cascadeLevel: cascadeLevel, cascadeVol: cascadeVol, circleStages: circleStages, circleRing: circleRing, normTablets: normTablets, normTablet: normTablet, TABLET_WAYS: TABLET_WAYS, tabletKey: tabletKey, tabletCode: tabletCode, tabletByCode: tabletByCode, tabletUsed: tabletUsed, tabletFixers: tabletFixers, tabletSteps: tabletSteps, tabletStat: tabletStat, tabletText: tabletText, tabletOf: tabletOf, normBag: normBag, normTrip: normTrip, normDuel: normDuel, duelPairs: duelPairs, duelTurn: duelTurn, duelVictim: duelVictim, doseReset: doseReset, normLine: normLine, lineHit: lineHit, normAir: normAir, airPool: airPool, normTemp: normTemp, tempWho: tempWho, tempKind: tempKind, tempTargets: tempTargets, normCensor: normCensor, censorFind: censorFind, censorWords: censorWords, sayMatch: sayMatch, sayOk: sayOk, TASK_PERF: TASK_PERF, rowsOf: rowsOf, normDep: normDep, depLines: depLines, depWords: depWords, normRes: normRes, normBox: normBox, normCabinet: normCabinet, cabinetOf: cabinetOf, boxOf: boxOf, ROOM_ST: ROOM_ST, roomRank: roomRank, normRoom: normRoom, roomStatus: roomStatus, roomMap: roomMap, roomOfCode: roomOfCode, toolPhrase: toolPhrase, toolTag: toolTag, qrTag: qrTag, qrTable: qrTable, toolOf: toolOf, tabletOf: tabletOf, tabletBlocks: tabletBlocks,
    MENU_ICONS: MENU_ICONS,
    menuGroupOf: menuGroupOf,
    menuIcon: menuIcon, SEC_ICONS: SEC_ICONS, docSecOf: docSecOf, MENU_PROGS: MENU_PROGS, funcsFor: funcsFor, settingsCodeOn: settingsCodeOn,
    normHeader: normHeader,
    menuTabs: menuTabs,
    headerFor: headerFor,
    cellsOf: cellsOf,
    varTest: varTest,
    whenOk: whenOk,
    whenWhy: whenWhy,
    menuOff: menuOff,
    limitOf: limitOf,
    clampVar: clampVar,
    CELLS_MAX: CELLS_MAX,
    LAYER_FX: LAYER_FX,
    PHONE_SENSORS: PHONE_SENSORS,
    PHONE_SCREEN: PHONE_SCREEN,
    phoneConfig: phoneConfig,
    TAP_KINDS: TAP_KINDS,
    normTap: normTap,
    LAYERS_MAX: LAYERS_MAX,
    layerCells: layerCells,
    layerMax: layerMax,
    WHEN_OPS: WHEN_OPS,
    sharedValues: sharedValues,
    fillVars: fillVars,
    termCodeMsg: termCodeMsg,
    voiceWordHints: voiceWordHints,
    voteMessages: voteMessages,
    centerRules: centerRules,
    jam: jam,
    garble: garble,
    rng: rng,
    FORMAT: FORMAT,
    DEFAULT_THEME: DEFAULT_THEME,
    DEFAULT_PALETTE: DEFAULT_PALETTE,
    hexOk: hexOk,
    rgbOf: rgbOf,
    paletteColor: paletteColor,
    colorTheme: colorTheme,
    colorCfg: colorCfg,
    allowedColors: allowedColors,
    effColor: effColor,
    themeFor: themeFor,
    sendColor: sendColor,
    anyColor: anyColor,
    DEFAULT_TEXTS: DEFAULT_TEXTS,
    FONTS: FONTS,
    uid: uid,
    clone: clone,
    newGame: newGame,
    normalize: normalize,
    norm: norm,
    byId: byId,
    allowed: allowed,
    folderPath: folderPath,
    folderKey: folderKey,
    folderLevel: folderLevel,
    folderList: folderList,
    allCodes: allCodes, trapOf: trapOf, badgeOf: badgeOf, badgeAcc: badgeAcc,
    visibleBlocks: visibleBlocks,
    mPair: mPair,
    storyVoices: storyVoices,
    storyVoicesAt: storyVoicesAt,
    storyEveryText: storyEveryText,
    canShare: canShare,
    STORY_VARS: STORY_VARS,
    DEFAULT_STORY: DEFAULT_STORY,
    resolveCode: resolveCode,
    problems: problems,
    esc: esc,
    markup: markup,
    themeCss: themeCss,
    readPack: readPack,
    writePack: writePack,
    usedFiles: usedFiles
  };
})(typeof window !== 'undefined' ? window : globalThis);
