/* СИГНАЛЫ — В4: телефон сломался — игрок входит тем же кодом на другом и продолжает с того же места.
   Файлы, открытые кодами, «Прочтено», приборы, заметки и отметки «награда уже выдана» живут только на телефоне. Поэтому телефон
   раз в 30 с (если что-то изменилось) кладёт их копию на центр: {t:'keep', data} — без переписки и снимков (переписку повторяет
   журнал центра, снимки велики). Центр хранит последнюю копию каждого персонажа и никому её не рассылает; вошёл тем же
   персонажем другой телефон — получает её перед welcome. Берёт её только телефон, где этот персонаж ещё ничего не делал. */
(function () {
  'use strict';
  var P = window.SGP, Net = window.SGNet, SKIP = ['chat', 'chatSeen', 'photos'], last = '';
  function on() { return !!(P.game && P.state && !P.state.masterDev && !P.preview && !P.game.intro && P.acc()); }
  function blank(m) { return !m.unlocked.length && !m.received.length && !Object.keys(m.storyRead).length && !m.apps.length; }
  function pack() {
    var m = P.mine(), o = {};
    Object.keys(m).forEach(function (k) { if (SKIP.indexOf(k) < 0) o[k] = m[k]; });
    return o;
  }
  P.keepSend = function () {
    if (!on() || !Net.up || blank(P.mine())) return false;
    var o = pack(), s = P.state.account + JSON.stringify(o);
    if (s === last || s.length > 400000) return false;
    last = s;
    Net.send({ t: 'keep', seq: Net.seq, data: o });
    return true;
  };
  setInterval(P.keepSend, window.SG_KEEP_MS || 30000);
  Net.on('welcome', function () { last = ''; });
  Net.on('keep', function (o) {
    if (!on() || !o || o.acc !== P.state.account || !o.data || !blank(P.mine())) return;
    var was = P.mine();
    P.state.byAccount[P.state.account] = Object.assign({}, o.data, { chat: was.chat, chatSeen: was.chatSeen, photos: was.photos });
    P.mine();
    if (Net.epoch && o.epoch === Net.epoch && o.seq < Net.seq) Net.seq = o.seq;   // пропущенное этим персонажем центр повторит с этого места
    P.save();
    P.applyTheme();
    P.route();
  });
})();
