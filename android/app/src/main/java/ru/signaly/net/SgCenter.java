package ru.signaly.net;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static ru.signaly.net.SgJson.a;
import static ru.signaly.net.SgJson.b;
import static ru.signaly.net.SgJson.l;
import static ru.signaly.net.SgJson.m;
import static ru.signaly.net.SgJson.map;
import static ru.signaly.net.SgJson.s;

/** СИГНАЛЫ: центр сети. Ничего не знает о пакете игры: пересылает сообщения, хранит общее состояние,
 *  считает «сколько раз взяли» (ограниченные коды, две подписи), выполняет правила и таймеры.
 *  Протокол — docs/06_NETWORK.md. Работает и на Android (служба), и в обычной Java (проверки). */
public class SgCenter implements SgWs.Handler {
  public static final int PORT = 8790;
  static final int LOG_MAX = 4000;

  public interface Listener { void onPeers(int online); }
  /** П17: центр узнал, что игру уже ведёт другой центр (поднятый из копии: номер поколения больше). */
  public interface StaleListener { void onStale(long gen); }
  public StaleListener staleListener;

  final Object lock = new Object();
  final File file;
  SgWs.Server server;
  volatile boolean running;
  Thread ticker;
  public Listener listener;

  String epoch;
  long seq;
  static final long SEQ_GAP = 1000;
  Map<String, Object> state = new LinkedHashMap<>();
  List<Object> log = new ArrayList<>();
  Map<String, Object> claims = new LinkedHashMap<>();
  Map<String, Object> rules = map("ver", 0L, "list", new ArrayList<>());
  Map<String, Object> timers = new LinkedHashMap<>();
  /** Отложенные сообщения (П-43): id → сообщение с from и at. Мастер видит список и может удалить. */
  Map<String, Object> later = new LinkedHashMap<>();
  final Map<String, LinkedHashMap<String, Long>> signs = new HashMap<>();
  /** П13 (Т4-3): правила «общая переменная» срабатывают, когда условие становится верным — прошлое значение условия. */
  final Map<String, Boolean> truths = new HashMap<>();
  final LinkedHashMap<String, Long> ids = new LinkedHashMap<>();
  /** В4: подтверждение отправленного. Телефон и терминал метят msg, set, timer, unclaim: cs — их запуск, cn — номер по порядку;
   *  здесь «устройство/cs» → последний принятый cn (повтор после разрыва второй раз не выполняется). Подтверждает центр
   *  ({t:'got', cs, cn}) после записи файла: центр упал — неподтверждённое отправитель повторит. Хранится в файле центра. */
  Map<String, Object> taken = new LinkedHashMap<>();
  final Map<SgWs.Conn, Map<String, Long>> gots = new LinkedHashMap<>();
  /** ЦУ-3: ход игры — для пульта мастера («Ход», «почему не происходит»): какие события были (имя → {at — последний раз, n — сколько})
   *  и какие правила сработали (id → когда последний раз). Сообщения старше LOG_MAX центр забывает, а это — нет. Хранится в файле центра;
   *  flowAt — с какого времени правила записываются (файл старой сборки: о прежних не известно). Мастерам: в welcome (flow) и по ходу — {t:'flow', fired}. */
  Map<String, Object> evs = new LinkedHashMap<>(), fired = new LinkedHashMap<>();
  long flowAt = now();
  final Map<String, Object> firedNew = new LinkedHashMap<>();
  /** В4: персонаж → {dev, at, seq, data}: последняя копия данных с его телефона (keep.js) — для другого телефона, если этот сломался. */
  Map<String, Object> keeps = new LinkedHashMap<>();
  /** В4: последние удачные выдачи: номер запроса → [ключ, персонаж] — отменить, если ответ до телефона не дошёл. */
  final LinkedHashMap<String, String[]> grants = new LinkedHashMap<>();
  final Map<String, Map<String, Object>> peers = new LinkedHashMap<>();
  final List<SgWs.Conn> conns = new ArrayList<>();
  boolean dirty;
  long savedAt;
  long timerN;
  /** П17 (Т8-1 А): запасной центр. gen — поколение центра: «Поднять центр отсюда» даёт +1. Телефон, видевший
   *  центр поколения больше, говорит об этом в hello — старый центр (вернулся после разряда) уступает: stale. */
  long gen;
  volatile boolean stale;
  /** Версии частей копии: счёт выдач, правила, таймеры, отложенные — телефонам с копией шлётся только изменённое. */
  long cv, rv, tv, lv;
  /** Что ещё не дошло до копии на телефоне: сообщения, которые телефон не получил целиком, и версии частей. */
  static final class Rep { long upto, cv = -1, rv = -1, tv = -1, lv = -1; final List<Map<String, Object>> pending = new ArrayList<>(); }
  final Map<SgWs.Conn, Rep> reps = new LinkedHashMap<>();
  long repAt;
  /** Сколько данных за раз в одной пачке копии (фото в чате бывают крупными). */
  static final int REP_BYTES = 400 * 1024;

  /** С3-2: дверь /light — программа «Свет» (SgLight). */
  final SgLight light = new SgLight(this);

  public SgCenter(File file) {
    this.file = file;
    load();
    if (epoch == null) epoch = newEpoch();
  }

  static String newEpoch() { return Long.toString(System.currentTimeMillis(), 36) + Integer.toString(SgWs.RND.nextInt(1296), 36); }

  public void start(int port) throws IOException {
    server = new SgWs.Server(this);
    server.statusPage = "SIGNALY CENTER OK\n";
    server.start(port);
    synchronized (lock) { light.sync(); }
    running = true;
    ticker = new Thread(this::tickLoop, "sg-center-tick");
    ticker.setDaemon(true);
    ticker.start();
  }

  public int port() { return server == null ? 0 : server.port(); }

  public void stop() {
    running = false;
    synchronized (lock) { save(); if (!dirty) flushGots(); }   // В4: принятое — подтвердить до закрытия
    if (server != null) server.stop();
    synchronized (lock) { save(); }
  }

  public int online() { synchronized (lock) { return conns.size(); } }

  /* ---------- соединения ---------- */
  @Override public void onOpen(SgWs.Conn c) {
    synchronized (lock) { if (SgLight.mine(c)) light.open(c); else conns.add(c); }
  }

  @Override public void onClose(SgWs.Conn c) {
    synchronized (lock) {
      if (SgLight.mine(c)) { light.close(c); return; }
      conns.remove(c);
      reps.remove(c);
      gots.remove(c);
      Map<String, Object> p = m(c.tag);
      if (p != null) {
        boolean other = false;
        for (SgWs.Conn x : conns) { Map<String, Object> q = m(x.tag); if (q != null && s(q, "dev").equals(s(p, "dev"))) other = true; }
        Map<String, Object> info = peers.get(s(p, "dev"));
        if (info != null && !other) { info.put("online", false); info.put("last", now()); }
        sendPeers();
      }
    }
    if (listener != null) listener.onPeers(online());
  }

  @Override public void onText(SgWs.Conn c, String text) {
    Map<String, Object> o;
    try { o = SgJson.obj(text); } catch (RuntimeException e) { return; }
    synchronized (lock) {
      try { if (SgLight.mine(c)) light.text(c, o); else handle(c, o); } catch (RuntimeException e) { e.printStackTrace(); }
    }
  }

  static long now() { return System.currentTimeMillis(); }

  void handle(SgWs.Conn c, Map<String, Object> o) {
    String t = s(o, "t");
    if (t == null) return;
    Map<String, Object> me = m(c.tag);
    switch (t) {
      case "hello": hello(c, o); break;
      case "ping": c.send(SgJson.str(map("t", "pong", "id", o.get("id"), "now", now()))); break;
      default:
        if (me == null) return;   // сначала hello
        { Map<String, Object> pi = m(peers.get(s(me, "dev"))); if (pi != null) pi.put("last", now()); }   // П16: время последней связи
        if (s(o, "cs") != null && !take(c, s(me, "dev"), s(o, "cs"), l(o, "cn", 0))) {   // В4: уже выполнено
          // В5: своё повторное значение приславший уже показал у себя; если после него ключ записал кто-то другой — вернуть ему нынешнее
          if ("set".equals(t) && s(o, "key") != null && o.get("add") == null && !same(state.get(s(o, "key")), o.get("value"))) c.send(SgJson.str(map("t", "state", "key", s(o, "key"), "value", state.get(s(o, "key")), "by", "center")));
          return;
        }
        // ЦУ-1: действие с пульта ({act}) — второй пульт сделал то же почти в тот же миг или связь пропадала и оно опоздало: не выполнять
        if (m(o.get("act")) != null && "master".equals(s(me, "role")) && !act(c, me, o, m(o.get("act")))) return;
        switch (t) {
          case "msg": msg(c, me, o); break;
          case "asst": light.ask.ask(c, me, o); break;   // С3-5
          case "asown": light.ask.own(c, me, o); break;   // С4-2
          case "set": setIn(me, o); break;
          case "claim": claim(c, me, o); break;
          case "unclaim": unclaim(s(o, "id")); break;
          case "keep":
            if (me.get("acc") instanceof String && m(o.get("data")) != null) {
              keeps.put(s(me, "acc"), map("dev", me.get("dev"), "at", now(), "seq", l(o, "seq", 0), "data", o.get("data")));
              dirty = true;
            }
            break;
          case "rules": if ("master".equals(s(me, "role"))) rulesSet(o); break;
          case "timer": timer(o); break;
          case "stat": stat(me, o); break;
          case "live": live(me, o); break;
          case "scr": scr(c, me, o); break;
          case "admin": if ("master".equals(s(me, "role"))) admin(c, o); break;
          default: break;
        }
    }
  }

  /* ---------- ЦУ-1: два пульта сразу ----------
   * Пульт метит всё, что ушло от одного нажатия: act = {id — нажатие, k — что именно делается (без времени и случайных номеров),
   * n — подпись для людей, at — часы центра в миг нажатия, ttl — через сколько мс без связи действие уже не нужно (ноутбук)}.
   * Центр: то же k с другого пульта за ACT_SAME мс — не выполняется, нажавшему — {t:'acted', dup}; просрочено — {t:'acted', late};
   * иначе — всем пультам {t:'acted', id, n, at, by} (один раз на нажатие) и в acts (последние 300 — новому пульту в welcome). */
  static final long ACT_SAME = 4000;
  List<Object> acts = new ArrayList<>();
  final List<Map<String, Object>> actK = new ArrayList<>();   // что делали последнюю минуту: k, slot (ключ set), id, dev, at, n, by
  String actTold = "";                                        // о каком нажатии уже сказали «сделано» или «просрочено»

  boolean act(SgWs.Conn c, Map<String, Object> me, Map<String, Object> o, Map<String, Object> am) {
    long t = now(), at = Math.min(t, l(am, "at", t)), ttl = l(am, "ttl", 0);
    String id = String.valueOf(am.get("id")), k = s(am, "k"), dev = s(me, "dev");
    actK.removeIf(x -> t - l(x, "seen", 0) > 60000);
    if (ttl > 0 && t - at > ttl) { actNo(c, o, id, am, map("late", true)); return false; }
    if (k != null) for (Map<String, Object> x : actK)
      if (k.equals(s(x, "k")) && !String.valueOf(dev).equals(s(x, "dev")) && at - l(x, "at", 0) < ACT_SAME) { actNo(c, o, id, am, map("dup", true, "by", x.get("by"), "was", x.get("n"))); return false; }
    Map<String, Object> by = map("dev", dev, "name", me.get("name"), "acc", me.get("acc"));
    String slot = "set".equals(s(o, "t")) ? s(o, "key") : null;
    if (slot != null) actK.removeIf(x -> slot.equals(s(x, "slot")));   // ключ записали заново — прежнее с ним уже не «то же»
    actK.add(map("k", k, "slot", slot, "id", id, "dev", dev, "at", at, "seen", t, "n", am.get("n"), "by", by));
    for (int i = acts.size() - 1; i >= 0 && i >= acts.size() - 20; i--) if (id.equals(s(m(acts.get(i)), "id"))) return true;   // то же нажатие, следующий кадр
    Map<String, Object> a = map("id", id, "n", am.get("n"), "at", t, "by", by);
    acts.add(a);
    while (acts.size() > 300) acts.remove(0);
    dirty = true;
    Map<String, Object> out = map("t", "acted");
    out.putAll(a);
    String txt = SgJson.str(out);
    for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(txt);
    return true;
  }

  void actNo(SgWs.Conn c, Map<String, Object> o, String id, Map<String, Object> am, Map<String, Object> why) {
    if ("set".equals(s(o, "t")) && s(o, "key") != null) c.send(SgJson.str(map("t", "state", "key", s(o, "key"), "value", state.get(s(o, "key")), "by", "center")));
    if (id.equals(actTold)) return;
    actTold = id;
    Map<String, Object> out = map("t", "acted", "id", id, "n", am.get("n"), "at", now());
    out.putAll(why);
    c.send(SgJson.str(out));
  }

  static boolean same(Object a, Object b) { return a == null || b == null ? a == b : SgJson.str(map("v", a)).equals(SgJson.str(map("v", b))); }

  /** В4: true — новое; false — уже принято (повтор). Подтверждение уйдёт после записи (flushGots). */
  boolean take(SgWs.Conn c, String dev, String cs, long cn) {
    String k = dev + "/" + cs;
    long was = l(taken, k, 0);
    Map<String, Long> g = gots.get(c);
    if (g == null) gots.put(c, g = new LinkedHashMap<>());
    g.put(cs, Math.max(was, cn));
    if (cn <= was) return false;
    taken.remove(k);
    taken.put(k, cn);   // последние — в конце; старые запуски забываются
    while (taken.size() > 300) taken.remove(taken.keySet().iterator().next());
    return true;
  }

  void flushGots() {
    for (Map.Entry<SgWs.Conn, Map<String, Long>> e : gots.entrySet())
      for (Map.Entry<String, Long> g : e.getValue().entrySet()) e.getKey().send(SgJson.str(map("t", "got", "cs", g.getKey(), "cn", g.getValue())));
    gots.clear();
  }

  void hello(SgWs.Conn c, Map<String, Object> o) {
    String dev = s(o, "dev");
    if (dev == null || dev.isEmpty()) dev = "?" + c.remote;
    // П17: этот телефон (или терминал) видел центр новее — игру ведёт он, этот центр уступает
    if (!stale && epoch.equals(s(o, "epoch")) && l(o, "gen", 0) > gen) becomeStale(l(o, "gen", 0));
    if (stale) { c.send(SgJson.str(map("t", "stale", "gen", gen))); c.close(); return; }
    Object acc = o.get("acc");
    // П-39: один персонаж — один телефон. Второй телефон с тем же аккаунтом центр не пускает, пока первый в сети.
    if (acc instanceof String) {
      for (SgWs.Conn x : conns) {
        if (x == c || !x.isOpen()) continue;
        Map<String, Object> q = m(x.tag);
        if (q != null && acc.equals(q.get("acc")) && !dev.equals(s(q, "dev"))) {
          c.send(SgJson.str(map("t", "busy", "acc", acc, "name", o.get("name"))));
          acc = null;
          break;
        }
      }
    }
    Map<String, Object> p = map("dev", dev, "acc", acc, "role", s(o, "role") == null ? "phone" : s(o, "role"),
      "name", acc == null && o.get("acc") != null ? null : o.get("name"), "ver", o.get("ver"));
    // номер сотрудника терминала (П9): адрес num:<номер>
    Object num = o.get("num");
    if (acc != null && num != null && !String.valueOf(num).isEmpty()) p.put("num", String.valueOf(num));
    c.tag = p;
    Map<String, Object> info = new LinkedHashMap<>(p);
    info.put("online", true);
    info.put("last", now());
    info.put("ip", c.remote);
    // П16: пульт «ТЕЛЕФОНЫ» — версия пакета и режим голоса из hello; заряд и услышанное — из stat (сохраняются)
    Map<String, Object> was = m(peers.get(dev));
    if (was != null) for (String k : new String[] { "bat", "voice", "heard", "apk", "ui" }) if (was.containsKey(k)) info.put(k, was.get(k));
    if (o.get("pack") != null) info.put("pack", o.get("pack"));
    if (o.get("vmode") != null) info.put("vmode", o.get("vmode"));
    peers.put(dev, info);
    boolean same = epoch.equals(s(o, "epoch"));
    long since = same ? Math.min(l(o, "since", 0), seq) : 0;
    Map<String, Object> w = map("t", "welcome", "epoch", epoch, "seq", seq, "now", now(), "state", state,
      "rulesVer", rules.get("ver"), "gen", gen, "rel", 1L);
    if ("master".equals(s(p, "role"))) { w.put("peers", peerList()); w.put("later", laterList()); w.put("acts", acts); w.put("scr", 1L); w.put("flow", map("ev", evs, "fired", fired, "at", flowAt)); w.put("light", light.view()); w.put("asks", light.ask.view()); }
    // В4: персонаж вошёл на другом телефоне — сначала копия с прежнего (до welcome: пока ничего не началось), пропущенное — с её места
    Map<String, Object> kp = acc instanceof String ? m(keeps.get(acc)) : null;
    if (kp != null && !dev.equals(s(kp, "dev"))) {
      c.send(SgJson.str(map("t", "keep", "acc", acc, "at", kp.get("at"), "epoch", epoch, "seq", kp.get("seq"), "data", kp.get("data"))));
      since = Math.min(since, l(kp, "seq", 0));
    }
    c.send(SgJson.str(w));
    // пропущенные сообщения: 400 последних, а «открыть файл», «функция», «прибор» — все (без них дальше не сыграть)
    List<Object> miss = new ArrayList<>();
    for (Object x : log) {
      Map<String, Object> mm = m(x);
      if (l(mm, "seq", 0) > since && routes(p, a(mm.get("to")))) miss.add(mm);
    }
    int from = Math.max(0, miss.size() - 400);
    java.util.Set<Long> got = new java.util.HashSet<>();
    for (int k = 0; k < miss.size(); k++) {
      Map<String, Object> mm = m(miss.get(k));
      if (k < from && !MUST.contains(String.valueOf(mm.get("kind")))) continue;
      String full = SgJson.str(mm), v = view(mm, p, full);
      c.send(v);
      if (v.equals(full)) got.add(l(mm, "seq", 0));
    }
    // П17: копия состояния на телефоне — что из журнала до неё ещё не дошло
    Map<String, Object> rp = m(o.get("rep"));
    if (rp != null) {
      Rep r = new Rep();
      if (epoch.equals(s(rp, "epoch"))) { r.upto = l(rp, "upto", 0); r.cv = l(rp, "cv", -1); r.rv = l(rp, "rv", -1); r.tv = l(rp, "tv", -1); r.lv = l(rp, "lv", -1); }
      for (Object x : log) { Map<String, Object> mm = m(x); long sq = l(mm, "seq", 0); if (sq > r.upto && !got.contains(sq)) r.pending.add(mm); }
      reps.put(c, r);
      flushRep(c, r);
    } else reps.remove(c);
    sendPeers();
    if (listener != null) listener.onPeers(conns.size());
  }

  static final java.util.Set<String> MUST = new java.util.HashSet<>(java.util.Arrays.asList("open", "module", "app"));

  /** П16: {t:'stat', bat, voice, apk, pack, heard} от телефона — на пульт «ТЕЛЕФОНЫ»; услышанное — мастеру строкой «heard». */
  void stat(Map<String, Object> me, Map<String, Object> o) {
    Map<String, Object> pi = m(peers.get(s(me, "dev")));
    if (pi == null) return;
    for (String k : new String[] { "bat", "voice", "apk", "pack", "vmode", "hands" }) if (o.get(k) != null) pi.put(k, o.get(k));   // П26: hands — «в руках / лежит»
    // ЦУ-1: что на экране, непрочитанное и сбои — только пультам и только это (весь список телефонов на каждое касание не нужен)
    if (o.get("ui") != null) {
      pi.put("ui", o.get("ui"));
      String txt = SgJson.str(map("t", "ui", "dev", me.get("dev"), "ui", o.get("ui")));
      for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(txt);
      if (o.size() == 2) return;
    }
    Map<String, Object> hd = m(o.get("heard"));
    if (hd != null) {
      pi.put("heard", hd);
      Map<String, Object> h = map("t", "heard", "dev", me.get("dev"), "acc", me.get("acc"), "name", me.get("name"), "at", now());
      h.putAll(hd);
      String txt = SgJson.str(h);
      for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(txt);
      return;
    }
    sendPeers();
  }

  /** П25: живой поток (шпионаж текстом, позже звук и снимки) — {t:'live', to:[acc:…], body}: только тем, кто сейчас в сети
   *  и указан по адресу (all — все телефоны персонажей; мастер — только если указан role:master); в журнал не пишется, после переподключения не повторяется. */
  void live(Map<String, Object> me, Map<String, Object> o) {
    List<Object> to = a(o.get("to"));
    if (to.isEmpty()) return;
    String txt = SgJson.str(map("t", "live", "from", map("dev", me.get("dev"), "acc", me.get("acc"), "name", me.get("name")), "to", to, "body", o.get("body"), "at", now()));
    for (SgWs.Conn x : conns) {
      Map<String, Object> p = m(x.tag);
      if (p == null || !x.isOpen() || s(p, "dev").equals(s(me, "dev"))) continue;
      boolean hit = false;
      for (Object y : to) {
        String t = String.valueOf(y);
        if ((p.get("acc") != null && t.equals("acc:" + p.get("acc"))) || t.equals("role:" + s(p, "role")) || t.equals("dev:" + s(p, "dev"))) hit = true;
        if (t.equals("all") && p.get("acc") != null) hit = true;   // П25: «всем персонажам» (кто в руках — решает сам телефон)
      }
      if (hit) x.send(txt);
    }
  }

  /** ЦУ-2: экран телефона на пульте. Просьба {t:'scr', to: телефон, id, have} — только от мастера и только телефону; ответ
   *  {t:'scr', to: пульт, id, h, f | same | off} — только мастеру. Не хранится, в журнал и в копию центра не пишется. Получатель не
   *  успевает принять прежнее (очередь больше SCR_LAG) — копия пропускается: сообщения игры важнее. */
  static final long SCR_LAG = 64 * 1024;
  void scr(SgWs.Conn c, Map<String, Object> me, Map<String, Object> o) {
    boolean ask = "master".equals(s(me, "role"));
    String to = s(o, "to");
    if (to == null) return;
    for (SgWs.Conn x : conns) {
      Map<String, Object> p = m(x.tag);
      if (p == null || !x.isOpen() || !to.equals(s(p, "dev")) || !(ask ? "phone" : "master").equals(s(p, "role"))) continue;
      boolean lag = x.waiting() > SCR_LAG;
      if (ask) {
        if (lag) c.send(SgJson.str(map("t", "scr", "dev", to, "id", o.get("id"), "lag", 1L)));
        else x.send(SgJson.str(map("t", "scr", "by", me.get("dev"), "ask", o.get("id"), "have", o.get("have"), "at", now())));
      } else if (!lag) {
        Map<String, Object> r = map("t", "scr", "dev", me.get("dev"), "id", o.get("id"));
        for (String k : new String[] { "h", "f", "same", "off" }) if (o.get(k) != null) r.put(k, o.get(k));
        x.send(SgJson.str(r));
      }
      return;
    }
  }

  List<Object> peerList() {
    return new ArrayList<>(peers.values());
  }

  void sendPeers() {
    String txt = SgJson.str(map("t", "peers", "peers", peerList()));
    for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(txt);
  }

  /** Кому доставлять: мастер видит всё; остальным — по адресам to. */
  static boolean routes(Map<String, Object> p, List<Object> to) {
    if (p == null) return false;
    String role = s(p, "role"), acc = s(p, "acc"), dev = s(p, "dev"), num = s(p, "num");
    if ("master".equals(role)) return true;
    for (Object x : to) {
      String t = String.valueOf(x);
      if (t.equals("all")) return true;
      if (acc != null && t.equals("acc:" + acc)) return true;
      if (t.equals("role:" + role)) return true;
      if (t.equals("dev:" + dev)) return true;
      if (num != null && t.equals("num:" + num)) return true;
    }
    return false;
  }

  /** Что видит получатель. Анонимное сообщение (П-42): не мастер не получает отправителя. */
  static String view(Map<String, Object> mm, Map<String, Object> p, String full) {
    if (full == null) full = SgJson.str(mm);
    Map<String, Object> body = m(mm.get("body"));
    if (body == null || !Boolean.TRUE.equals(body.get("anon")) || "master".equals(s(p, "role"))) return full;
    Map<String, Object> f = m(mm.get("from"));
    if (p != null && f != null && s(p, "dev") != null && s(p, "dev").equals(s(f, "dev"))) return full;   // свой
    Map<String, Object> v = new LinkedHashMap<>(mm);
    v.put("from", map("role", "phone", "anon", true));
    return SgJson.str(v);
  }

  List<Object> laterList() { return new ArrayList<>(later.values()); }

  void sendLater() {
    String txt = SgJson.str(map("t", "later", "list", laterList()));
    for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(txt);
  }

  /* ---------- сообщения ---------- */
  void msg(SgWs.Conn c, Map<String, Object> from, Map<String, Object> o) {
    String id = s(o, "id");
    if (id != null && ids.containsKey(id)) {
      if (c != null) c.send(SgJson.str(map("t", "ack", "id", id, "seq", ids.get(id), "dup", true)));
      return;
    }
    Map<String, Object> body0 = m(o.get("body"));
    Map<String, Object> real = from != null && from.containsKey("later") ? m(from.get("from")) : from;
    if (real != null && body0 != null && !"master".equals(s(real, "role"))) body0.remove("as");   // «от имени» — только мастер
    // отложенная отправка: центр держит сообщение до времени at (часы центра)
    long at = l(o, "at", 0);
    if (c != null && id != null && at > now() + 500) {
      if (!later.containsKey(id)) {
        later.put(id, map("id", id, "at", at, "from", map("dev", from.get("dev"), "acc", from.get("acc"), "role", from.get("role"), "name", from.get("name")),
          "to", o.get("to"), "kind", o.get("kind"), "body", o.get("body")));
        dirty = true;
        lv++;
        sendLater();
      }
      c.send(SgJson.str(map("t", "ack", "id", id, "later", true, "at", l(m(later.get(id)), "at", at))));
      return;
    }
    // П16 (Т7-2): «{{имя}}» общей переменной в уведомлении — значение центра на момент отправки
    // (шторка телефона иначе могла показать «Теперь {{power}}», если служба ещё не знала значения)
    if (body0 != null && "notify".equals(s(o, "kind"))) {
      for (String f : new String[] { "title", "text" }) {
        Object v = body0.get(f);
        if (v instanceof String && ((String) v).contains("{{")) body0.put(f, fillVars((String) v, withInit()));
      }
    }
    Map<String, Object> mm = new LinkedHashMap<>();
    mm.put("t", "msg");
    mm.put("seq", ++seq);
    mm.put("at", now());
    mm.put("id", id);
    mm.put("from", from == null ? map("role", "center") : from.containsKey("later") ? m(from.get("from")) :
      map("dev", from.get("dev"), "acc", from.get("acc"), "role", from.get("role"), "name", from.get("name")));
    // номер сотрудника терминала (П9): терминал узнаёт, с чьего телефона пришло
    if (from != null && !from.containsKey("later") && from.get("num") != null) m(mm.get("from")).put("num", from.get("num"));
    List<Object> to = a(o.get("to"));
    if (to.isEmpty()) to.add("all");
    mm.put("to", to);
    mm.put("kind", o.get("kind"));
    mm.put("body", o.get("body"));
    if (id != null) { ids.put(id, seq); while (ids.size() > 8000) { Iterator<String> it = ids.keySet().iterator(); it.next(); it.remove(); } }
    log.add(mm);
    while (log.size() > LOG_MAX) log.remove(0);
    dirty = true;
    String txt = SgJson.str(mm);
    for (SgWs.Conn x : conns) {
      boolean full = false;
      if (routes(m(x.tag), to)) { String v = view(mm, m(x.tag), txt); x.send(v); full = v == txt; }
      Rep r = reps.get(x);
      if (r != null && !full) r.pending.add(mm);
    }
    if (c != null && id != null) c.send(SgJson.str(map("t", "ack", "id", id, "seq", seq)));
    if (from != null && from.containsKey("later")) {
      // отложенное сообщение доставлено — сказать отправителю (его телефон мог не быть среди адресатов)
      String dev = s(m(mm.get("from")), "dev");
      String ack = SgJson.str(map("t", "ack", "id", id, "seq", seq));
      for (SgWs.Conn x : conns) if (dev != null && dev.equals(s(m(x.tag), "dev"))) x.send(ack);
    }
    if ("event".equals(s(mm, "kind"))) {
      Map<String, Object> body = m(mm.get("body"));
      evSeen(s(body, "name"), l(mm, "at", 0));
      fireRules("event", s(body, "name"), null);
    }
  }

  void evSeen(String name, long at) {
    if (name == null || name.isEmpty()) return;
    evs.put(name, map("at", at, "n", l(m(evs.get(name)), "n", 0) + 1));
    while (evs.size() > 2000) { Iterator<String> it = evs.keySet().iterator(); it.next(); it.remove(); }
  }

  void ruleFired(String id) {
    if (id == null) return;
    fired.put(id, now());
    firedNew.put(id, now());
  }

  void set(Map<String, Object> from, String key, Object value) {
    if (key == null) return;
    // П15: предел общей переменной (правило on:'bounds' из пакета) — значение не выходит за min/max
    String side = null;
    if (value instanceof Number && key.startsWith("var:")) {
      for (Object x : a(rules.get("list"))) {
        Map<String, Object> r = m(x);
        if (r == null || !"bounds".equals(s(r, "on")) || !key.equals(s(r, "key"))) continue;
        double v = ((Number) value).doubleValue();
        if (r.get("max") instanceof Number && v > ((Number) r.get("max")).doubleValue()) { value = r.get("max"); side = "max"; }
        else if (r.get("min") instanceof Number && v < ((Number) r.get("min")).doubleValue()) { value = r.get("min"); side = "min"; }
      }
    }
    // П54 (К7; 859): новая глава (или эта же заново) — таймеры «от начала главы» прежней снимаются
    if ("chapter".equals(key) && value != null && !SgJson.str(value).equals(SgJson.str(state.get(key)))) {
      if (timers.values().removeIf(x -> m(x) != null && m(x).containsKey("ch"))) tv++;
      evSeen("@" + l(m(value), "n", 1), Math.min(now(), l(m(value), "at", now())));   // ЦУ-3: когда глава началась — для журнала игры (в состоянии — только нынешняя)
    }
    if (key.startsWith("light:") && b(m(value), "ev")) { light.event(key.substring(6), l(m(value), "sec", 0)); return; }   // С3-2: короткое событие света — не состояние
    if (value == null) state.remove(key);
    else state.put(key, value);
    dirty = true;
    String txt = SgJson.str(map("t", "state", "key", key, "value", value, "by", from == null ? "center" : from.get("dev")));
    for (SgWs.Conn x : conns) x.send(txt);
    light.sync();
    fireRules("state", key, value);
    if (side != null) fireRules("limit", key, side);
  }

  /* ---------- П20: личные переменные и окно «за N минут» ---------- */
  /** История прибавлений: ключ var:… → [[время, прибавка], …] (для окон «за N мин»; хранится в файле центра). */
  Map<String, Object> hist = new LinkedHashMap<>();
  /** Окна из правил {on:'win', key, min}: ключ var:… → минуты. */
  final Map<String, List<Double>> wins = new LinkedHashMap<>();
  long winAt;

  /** {t:'set'} от телефона, терминала или правила: «@#N» в ключе — персонаж по номеру сотрудника (терминал, Т14-1 А);
   *  прибавка (add > 0) записывается в историю окна; потом — обычный set и пересчёт окон этого ключа. */
  void setIn(Map<String, Object> from, Map<String, Object> o) {
    String key = s(o, "key");
    if (key == null) return;
    int at = key.indexOf("@#");
    if (at > 0) {
      String id = accByNum(key.substring(at + 2));
      if (id == null) return;
      key = key.substring(0, at + 1) + id;
      o = new LinkedHashMap<>(o);
      o.put("key", key);
    }
    Object v = setValue(o);
    Object add = o.get("add");
    if (add instanceof Number && ((Number) add).doubleValue() > 0 && key.startsWith("var:")) {
      List<Object> h = a(hist.get(key));
      if (!hist.containsKey(key)) hist.put(key, h);
      h.add(new ArrayList<Object>(java.util.Arrays.asList(now(), add)));
      if (h.size() > 2000) h.subList(0, h.size() - 2000).clear();
    }
    set(from, key, v);
    if (wins.containsKey(key)) winUpdate(key, now());
  }

  /** Номер сотрудника → id персонажа (из правила {on:'accs'}, его центр кладёт в состояние «accs»). */
  String accByNum(String num) {
    for (Object x : a(state.get("accs"))) {
      Map<String, Object> q = m(x);
      if (q != null && num.equals(String.valueOf(q.get("num"))) && s(q, "id") != null) return s(q, "id");
    }
    return null;
  }

  /** Пересчитать окна ключа var:… — сумма прибавлений за N минут; изменилось — состояние win:<имя>:<N> (рассылка и правила). */
  void winUpdate(String key, long t) {
    List<Double> ms = wins.get(key);
    if (ms == null) return;
    List<Object> h = a(hist.get(key));
    double keep = 0;
    for (Double mn : ms) keep = Math.max(keep, mn);
    while (!h.isEmpty() && li(m0(h.get(0)), 0) < t - (long) (keep * 60000)) h.remove(0);
    for (Double mn : ms) {
      double sum = 0;
      for (Object x : h) { List<Object> e = a(x); if (e.size() > 1 && li(e, 0) >= t - (long) (mn * 60000) && e.get(1) instanceof Number) sum += ((Number) e.get(1)).doubleValue(); }
      Object val = sum == Math.rint(sum) ? (Object) (long) sum : (Object) sum;
      String wk = "win:" + key.substring(4) + ":" + (mn == Math.rint(mn) ? Long.toString(mn.longValue()) : Double.toString(mn));
      Object was = state.get(wk);
      if (was == null && sum == 0) continue;
      if (was instanceof Number && ((Number) was).doubleValue() == sum) continue;
      set(null, wk, val);
    }
  }
  static List<Object> m0(Object x) { return a(x); }
  static long li(List<Object> e, int i) { return e.size() > i && e.get(i) instanceof Number ? ((Number) e.get(i)).longValue() : 0; }

  void winsFromRules() {
    wins.clear();
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r == null || !"win".equals(s(r, "on")) || s(r, "key") == null || !(r.get("min") instanceof Number)) continue;
      double mn = ((Number) r.get("min")).doubleValue();
      if (mn <= 0) continue;
      List<Double> ms = wins.get(s(r, "key"));
      if (ms == null) wins.put(s(r, "key"), ms = new ArrayList<>());
      if (!ms.contains(mn)) ms.add(mn);
    }
  }

  /** П13 (Т4-3): {t:'set', key, add: N, base} — прибавить к числу (нет значения — к base или 0); иначе value. */
  Object setValue(Map<String, Object> o) {
    Object add = o.get("add");
    if (!(add instanceof Number)) return o.get("value");
    Object cur = state.get(s(o, "key"));
    if (!(cur instanceof Number)) cur = initOf(s(o, "key"));   // П20: ещё не записана — начальное из пакета (правило init; у личной — своё у персонажа)
    double base = cur instanceof Number ? ((Number) cur).doubleValue() : o.get("base") instanceof Number ? ((Number) o.get("base")).doubleValue() : 0;
    double v = base + ((Number) add).doubleValue();
    if (v == Math.rint(v) && Math.abs(v) < 1e15) return (long) v;
    return v;
  }

  static final java.util.regex.Pattern VAR = java.util.regex.Pattern.compile("\\{\\{\\s*\\$?([A-Za-z_][A-Za-z0-9_]*(?:@[A-Za-z0-9_\\-]+)?)\\s*\\}\\}");

  /** П13: «{{имя}}» → значение «var:имя» из состояния центра (да/нет — «да»/«нет»); нет значения — как есть. */
  public static String fillVars(String text, Map<String, Object> st) {
    if (text == null || !text.contains("{{") || st == null) return text;
    java.util.regex.Matcher mt = VAR.matcher(text);
    StringBuffer b = new StringBuffer();
    while (mt.find()) {
      Object v = st.get("var:" + mt.group(1));
      String r = v == null ? mt.group(0) : Boolean.TRUE.equals(v) ? "да" : Boolean.FALSE.equals(v) ? "нет"
        : v instanceof Double && ((Double) v) == Math.rint((Double) v) ? Long.toString(((Double) v).longValue()) : String.valueOf(v);
      mt.appendReplacement(b, java.util.regex.Matcher.quoteReplacement(r));
    }
    mt.appendTail(b);
    return b.toString();
  }

  Object initOf(String key) {
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r != null && "init".equals(s(r, "on")) && key != null && key.equals(s(r, "key"))) return r.get("value");
    }
    return null;
  }

  /** П16: состояние центра + начальные значения общих переменных из правил {on:'init', key, value} (ещё никто не записал). */
  Map<String, Object> withInit() {
    Map<String, Object> st = new LinkedHashMap<>(state);
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r != null && "init".equals(s(r, "on")) && s(r, "key") != null && !st.containsKey(s(r, "key")) && r.get("value") != null) st.put(s(r, "key"), r.get("value"));
    }
    return st;
  }

  /** Сравнение для правил «общая переменная»: числа — числами, остальное — как текст (=, !=). */
  static boolean test(Object v, String op, Object w) {
    if (op == null) op = "=";
    Double x = num(v), y = num(w);
    if (x != null && y != null) {
      switch (op) {
        case ">": return x > y;
        case ">=": return x >= y;
        case "<": return x < y;
        case "<=": return x <= y;
        case "!=": return x.doubleValue() != y.doubleValue();
        default: return x.doubleValue() == y.doubleValue();
      }
    }
    String a = v == null ? "" : String.valueOf(v).trim().toLowerCase(), b = w == null ? "" : String.valueOf(w).trim().toLowerCase();
    if ("!=".equals(op)) return !a.equals(b);
    if ("=".equals(op)) return a.equals(b);
    return false;
  }

  static Double num(Object v) {
    if (v instanceof Number) return ((Number) v).doubleValue();
    if (v instanceof String) { try { return Double.parseDouble(((String) v).trim().replace(',', '.')); } catch (NumberFormatException e) { return null; } }
    return null;
  }

  boolean ruleTrue(Map<String, Object> r) {
    Map<String, Object> tst = m(r.get("test"));
    Object v = state.containsKey(s(r, "key")) ? state.get(s(r, "key")) : r.get("init");
    return tst != null && test(v, s(tst, "op"), tst.get("value"));
  }

  /** Прошлое значение условий «общая переменная» — по нынешнему состоянию (без срабатывания). */
  void truthsReset() {
    truths.clear();
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r != null && "state".equals(s(r, "on")) && r.get("test") != null) truths.put(s(r, "id"), ruleTrue(r));
    }
  }

  /* ---------- «сколько раз взяли» ---------- */
  void claim(SgWs.Conn c, Map<String, Object> me, Map<String, Object> o) {
    String key = s(o, "key");
    String acc = s(o, "acc") != null ? s(o, "acc") : s(me, "acc");
    if (key == null || acc == null) return;
    Map<String, Object> r = map("t", "claimed", "id", o.get("id"), "key", key);
    if (b(o, "voice")) { voice(c, o, key, r); return; }
    long need = l(o, "sign", 0);
    if (need > 1) {
      // две (и больше) подписи: разные персонажи за window секунд
      long win = Math.max(5, l(o, "window", 60)) * 1000;
      LinkedHashMap<String, Long> sg = signs.get(key);
      if (sg == null) { sg = new LinkedHashMap<>(); signs.put(key, sg); }
      long t = now();
      Iterator<Map.Entry<String, Long>> it = sg.entrySet().iterator();
      while (it.hasNext()) if (t - it.next().getValue() > win) it.remove();
      sg.put(acc, t);
      r.put("have", (long) sg.size());
      r.put("need", need);
      if (sg.size() >= need) {
        List<Object> who = new ArrayList<>(sg.keySet());
        signs.remove(key);
        r.put("ok", true);
        r.put("signers", who);
        List<Object> to = new ArrayList<>();
        for (Object w : who) if (!acc.equals(w)) to.add("acc:" + w);
        if (!to.isEmpty()) msg(null, null, map("to", to, "kind", "signed", "body", map("key", key, "signers", who)));
      } else {
        r.put("ok", false);
        r.put("reason", "wait");
      }
      c.send(SgJson.str(r));
      return;
    }
    Map<String, Object> rec = m(claims.get(key));
    if (rec == null) { rec = map("n", 0L, "by", new LinkedHashMap<String, Object>()); claims.put(key, rec); }
    Map<String, Object> by = m(rec.get("by"));
    long n = l(rec, "n", 0), mine = l(by, acc, 0), limit = l(o, "limit", 0);
    boolean per = b(o, "per");
    if (per && mine > 0) { r.put("ok", false); r.put("reason", "mine"); r.put("n", n); r.put("mine", mine); }
    else if (limit > 0 && n >= limit) { r.put("ok", false); r.put("reason", "empty"); r.put("n", n); r.put("mine", mine); }
    else {
      n++;
      mine++;
      rec.put("n", n);
      by.put(acc, mine);
      dirty = true;
      cv++;
      r.put("ok", true);
      r.put("n", n);
      r.put("mine", mine);
      r.put("left", limit > 0 ? limit - n : -1L);
      if (s(o, "id") != null) { grants.put(s(o, "id"), new String[] { key, acc }); while (grants.size() > 500) grants.remove(grants.keySet().iterator().next()); }
      set(null, "claim:" + key, map("n", n, "limit", limit));
    }
    c.send(SgJson.str(r));
  }

  /** В4: телефон не дождался ответа (связь пропала) и показал «нет связи» — выданное ему вернуть. */
  void unclaim(String id) {
    String[] g = id == null ? null : grants.remove(id);
    Map<String, Object> rec = g == null ? null : m(claims.get(g[0]));
    if (rec == null) return;
    Map<String, Object> by = m(rec.get("by")), was = m(state.get("claim:" + g[0]));
    long n = Math.max(0, l(rec, "n", 0) - 1), mine = l(by, g[1], 0) - 1;
    rec.put("n", n);
    if (mine > 0) by.put(g[1], mine); else by.remove(g[1]);
    cv++;
    dirty = true;
    set(null, "claim:" + g[0], n == 0 ? null : map("n", n, "limit", l(was, "limit", 0)));
  }

  /* ---------- голосовые фразы (П-58) ----------
     Одно срабатывание — запросы за VOICE_SPAN мс от первого: не больше max телефонов (0 — все расслышавшие).
     После срабатывания every мс фраза молчит у всех. Кто первым спросил — у того и сработало. */
  static final long VOICE_SPAN = 3000;
  final Map<String, long[]> voices = new LinkedHashMap<>();

  void voice(SgWs.Conn c, Map<String, Object> o, String key, Map<String, Object> r) {
    long max = l(o, "max", 0), every = l(o, "every", 0), t = now();
    long[] v = voices.get(key);
    if (v != null && t - v[0] < VOICE_SPAN && (max <= 0 || v[1] < max)) { v[1]++; r.put("ok", true); }
    else if (v != null && t - v[0] < VOICE_SPAN) { r.put("ok", false); r.put("reason", "busy"); }
    else if (v != null && t - v[0] < every) { r.put("ok", false); r.put("reason", "cool"); }
    else { voices.put(key, new long[] { t, 1 }); r.put("ok", true); }
    c.send(SgJson.str(r));
  }

  /* ---------- правила и таймеры ---------- */
  void rulesSet(Map<String, Object> o) {
    rules = map("ver", o.get("ver"), "list", a(o.get("list")));
    // повторяющиеся правила — таймеры «rule:…»
    timers.keySet().removeIf(k -> k.startsWith("rule:"));
    rv++;
    tv++;
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r != null && "every".equals(s(r, "on")) && l(r, "every", 0) >= 5000) {
        timers.put("rule:" + s(r, "id"), map("id", "rule:" + s(r, "id"), "at", now() + l(r, "every", 0), "every", r.get("every"),
          "emit", r.get("emit"), "chapters", r.get("chapters"), "auto", true));
      }
    }
    // П20: окна «за N мин» и персонажи (номер → id) для терминала
    winsFromRules();
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r != null && "accs".equals(s(r, "on")) && !SgJson.str(r.get("list")).equals(SgJson.str(state.get("accs")))) set(null, "accs", r.get("list"));
    }
    truthsReset();
    light.sync();
    light.tell = true;
    light.ask.tell = true;
    dirty = true;
  }

  boolean autoOff() { return Boolean.FALSE.equals(state.get("auto")); }

  /** П54 (К7; 859): пауза после конца дня — глава с паузой (правило {on:'pause', list}) и daydone:<глава> = true. */
  boolean paused() {
    long n = chapterNow();
    if (!Boolean.TRUE.equals(state.get("daydone:" + n))) return false;
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r == null || !"pause".equals(s(r, "on"))) continue;
      for (Object y : a(r.get("list"))) if (y instanceof Number && ((Number) y).longValue() == n) return true;
    }
    return false;
  }

  long chapterNow() { return l(m(state.get("chapter")), "n", 1); }

  boolean inChapters(Object chapters) {
    List<Object> ch = a(chapters);
    if (ch.isEmpty()) return true;
    long n = chapterNow();
    for (Object x : ch) if (x instanceof Number && ((Number) x).longValue() == n) return true;
    return false;
  }

  void fireRules(String on, String key, Object value) {
    if (autoOff()) return;
    for (Object x : a(rules.get("list"))) {
      Map<String, Object> r = m(x);
      if (r == null || !on.equals(s(r, "on"))) continue;
      if ("state".equals(on) && r.get("test") != null) {
        // общая переменная (П13): только когда условие стало верным (было ложным)
        if (!key.equals(s(r, "key"))) continue;
        boolean now = ruleTrue(r), was = Boolean.TRUE.equals(truths.get(s(r, "id")));
        truths.put(s(r, "id"), now);
        if (now && !was && inChapters(r.get("chapters"))) emit(a(r.get("emit")), 0, s(r, "id"));
        continue;
      }
      if (!inChapters(r.get("chapters"))) continue;
      if ("event".equals(on)) {
        if (key == null || !key.equals(s(r, "event"))) continue;
      } else if ("limit".equals(on)) {
        // П15: «упёрлась в предел» — side max / min / any
        if (!key.equals(s(r, "key"))) continue;
        String sd = s(r, "side");
        if (sd != null && !"any".equals(sd) && !sd.equals(value)) continue;
      } else {
        if (!key.equals(s(r, "key"))) continue;
        if (r.containsKey("n") && l(m(value), "n", -1) != l(r, "n", -2)) continue;
        if ("chapter".equals(key) && r.containsKey("n")) { emit(a(r.get("emit")), l(r, "n", 0), s(r, "id")); continue; }   // П54: отложенное — по часам главы
      }
      emit(a(r.get("emit")), 0, s(r, "id"));
    }
  }

  void timer(Map<String, Object> o) {
    String id = s(o, "id");
    if (id == null) return;
    tv++;
    if (b(o, "cancel")) { timers.remove(id); dirty = true; return; }
    long at = o.containsKey("at") ? l(o, "at", 0) : now() + l(o, "delay", 0);
    timers.put(id, map("id", id, "at", at, "every", o.get("every"), "emit", o.get("emit")));
    dirty = true;
  }

  void emit(List<Object> items) { emit(items, 0, null); }

  /** ch > 0 — отложенное сообщение «по часам главы ch»: на паузе ждёт, со сменой главы снимается (П54, К7).
   *  rid — чьё это (id правила; ЦУ-3): сработало — ruleFired, отложенное — в срок. */
  void emit(List<Object> items, long ch, String rid) {
    long t = now();
    boolean told = false;
    for (Object x : items) {
      Map<String, Object> it = m(SgJson.copy(x));
      if (it == null) continue;
      long delay = l(it, "delay", 0);
      if (delay <= 0) fill(it, t);   // П54: у отложенного {{now}} — время, когда сработает, а не когда поставлено
      if (delay > 0) {
        it.remove("delay");
        List<Object> one = new ArrayList<>();
        one.add(it);
        String id = "d" + (++timerN) + "-" + t;
        Map<String, Object> tm = map("id", id, "at", t + delay, "emit", one);
        if (ch > 0) tm.put("ch", ch);
        if (rid != null) tm.put("rid", rid);
        timers.put(id, tm);
        tv++;
        continue;
      }
      if (!told) { told = true; ruleFired(rid); }
      String k = s(it, "t");
      if ("msg".equals(k)) msg(null, null, it);
      else if ("set".equals(k)) setIn(null, it);
    }
    dirty = true;
  }

  /** Подстановки в шаблонах: {{now}}, {{now+N}} — время центра (мс). */
  @SuppressWarnings("unchecked")
  static void fill(Map<String, Object> m, long t) {
    for (Map.Entry<String, Object> e : m.entrySet()) {
      Object v = e.getValue();
      if (v instanceof String && ((String) v).contains("{{")) e.setValue(sub((String) v, t)); else if (v instanceof Map) fill((Map<String, Object>) v, t);
      else if (v instanceof List) {
        List<Object> l = (List<Object>) v;
        for (int k = 0; k < l.size(); k++) {
          Object y = l.get(k);
          if (y instanceof Map) fill((Map<String, Object>) y, t);
          else if (y instanceof String) l.set(k, sub((String) y, t));
        }
      }
    }
  }

  static final java.util.regex.Pattern NOW = java.util.regex.Pattern.compile("\\{\\{now(?:\\+(\\d+))?\\}\\}");

  /** «{{now}}» → время центра, «{{now+60000}}» → через минуту. Шаблон целиком → число. */
  static Object sub(String v, long t) {
    java.util.regex.Matcher mt = NOW.matcher(v);
    if (mt.matches()) return t + (mt.group(1) == null ? 0 : Long.parseLong(mt.group(1)));
    StringBuffer b = new StringBuffer();
    mt.reset();
    while (mt.find()) mt.appendReplacement(b, Long.toString(t + (mt.group(1) == null ? 0 : Long.parseLong(mt.group(1)))));
    mt.appendTail(b);
    return b.toString();
  }

  void admin(SgWs.Conn c, Map<String, Object> o) {
    String op = s(o, "op");
    if ("dump".equals(op)) {
      // П17: выгрузка состояния в файл (пульт мастера)
      if (c != null) c.send(SgJson.str(map("t", "dump", "id", o.get("id"), "data", fitDump(noKey(snapshot()), b(o, "light") ? 0 : SgWs.MAX_FRAME / 2))));
      return;
    }
    if ("light".equals(op)) { light.admin(c, o); return; }   // С3-2
    if ("assist".equals(op)) { light.ask.admin(o); return; }   // С3-5
    if ("restore".equals(op)) { restore(m(o.get("data"))); return; }
    if ("fire".equals(op)) {
      // ЦУ-3: «Сделать сейчас» — правило срабатывает по слову мастера: всё сразу, без отложенного; его таймеры снимаются (второй раз не придёт)
      String id = s(o, "id");
      for (Object x : a(rules.get("list"))) {
        Map<String, Object> r = m(x);
        if (r == null || id == null || !id.equals(s(r, "id")) || a(r.get("emit")).isEmpty()) continue;
        if (timers.values().removeIf(y -> m(y) != null && id.equals(s(m(y), "rid")))) tv++;
        List<Object> items = new ArrayList<>();
        for (Object y : a(r.get("emit"))) { Map<String, Object> it = m(SgJson.copy(y)); if (it != null) { it.remove("delay"); items.add(it); } }
        emit(items, 0, id);
        return;
      }
      if (c != null) c.send(SgJson.str(map("t", "flow", "miss", id)));
      return;
    }
    if ("chapterEnd".equals(op)) {
      // П54 (859): «Перемотать к пределу» — всё отложенное по часам этой главы срабатывает сейчас, по порядку времени
      long n = chapterNow();
      List<Map<String, Object>> due = new ArrayList<>();
      for (Object x : timers.values()) { Map<String, Object> tm = m(x); if (tm != null && l(tm, "ch", 0) == n) due.add(tm); }
      due.sort((p, q) -> Long.compare(l(p, "at", 0), l(q, "at", 0)));
      for (Map<String, Object> tm : due) { timers.remove(s(tm, "id")); tv++; }
      for (Map<String, Object> tm : due) emit(a(tm.get("emit")), 0, s(tm, "rid"));
      dirty = true;
      return;
    }
    if ("reset".equals(op)) {
      epoch = newEpoch();
      seq = 0;
      log.clear();
      state.clear();
      claims.clear();
      keeps.clear();
      evs.clear(); fired.clear(); firedNew.clear(); flowAt = now();
      if (acts.size() > 1) acts.subList(0, acts.size() - 1).clear();   // остаётся сам сброс
      voices.clear();
      truthsReset();
      signs.clear();
      ids.clear();
      timers.keySet().removeIf(k -> !k.startsWith("rule:"));
      later.clear();
      cv++; tv++; lv++;
      for (Rep r : reps.values()) { r.pending.clear(); r.upto = 0; }
      dirty = true;
      sendLater();
      light.sync();
      light.ask.clear();
      for (SgWs.Conn x : conns) x.send(SgJson.str(map("t", "reset", "epoch", epoch)));
    } else if ("drop".equals(op)) {
      // мастер удаляет отложенное сообщение (П-43)
      Map<String, Object> it = m(later.remove(s(o, "id")));
      if (it != null) {
        dirty = true;
        lv++;
        String dev = s(m(it.get("from")), "dev");
        String txt = SgJson.str(map("t", "dropped", "id", s(o, "id")));
        for (SgWs.Conn x : conns) { Map<String, Object> q = m(x.tag); if (q != null && (dev != null && dev.equals(s(q, "dev")) || "master".equals(s(q, "role")))) x.send(txt); }
        sendLater();
      }
    } else if ("unclaim".equals(op)) {
      claims.remove(s(o, "key"));
      cv++;
      set(null, "claim:" + s(o, "key"), null);
    }
  }

  void tickLoop() {
    while (running) {
      try { Thread.sleep(500); } catch (InterruptedException e) { return; }
      synchronized (lock) {
        try {
          long t = now();
          List<Map<String, Object>> due = new ArrayList<>();
          boolean hold = paused() || autoOff();   // П54: на паузе часы главы стоят; ЦУ-3: и пока автоматика выключена — придёт, когда включат
          for (Object x : new ArrayList<>(timers.values())) {
            Map<String, Object> tm = m(x);
            if (tm != null && l(tm, "at", 0) <= t && !(tm.containsKey("ch") && hold)) due.add(tm);
          }
          due.sort((p, q) -> Long.compare(l(p, "at", 0), l(q, "at", 0)));   // ЦУ-3: накопилось за выключенную автоматику — по порядку времени
          for (Object x : new ArrayList<>(later.values())) {
            Map<String, Object> it = m(x);
            if (it == null || l(it, "at", 0) > t) continue;
            later.remove(s(it, "id"));
            lv++;
            Map<String, Object> f = map("later", true, "from", it.get("from"));
            msg(null, f, map("id", it.get("id"), "to", it.get("to"), "kind", it.get("kind"), "body", it.get("body")));
            sendLater();
          }
          for (Map<String, Object> tm : due) {
            long every = l(tm, "every", 0);
            if (every >= 1000) {
              long at = l(tm, "at", t);
              while (at <= t) at += every;
              tm.put("at", at);
            } else { timers.remove(s(tm, "id")); tv++; }
            if (b(tm, "auto") && (autoOff() || hold || !inChapters(tm.get("chapters")))) continue;
            if (tm.containsKey("ch") && l(tm, "ch", 0) != chapterNow()) continue;
            emit(a(tm.get("emit")), 0, s(tm, "rid"));
          }
          if (!firedNew.isEmpty()) {
            String fl = SgJson.str(map("t", "flow", "fired", firedNew));
            firedNew.clear();
            for (SgWs.Conn x : conns) if ("master".equals(s(m(x.tag), "role"))) x.send(fl);
          }
          if (t - winAt >= 1000 && !wins.isEmpty()) { winAt = t; for (String k : new ArrayList<>(wins.keySet())) winUpdate(k, t); }   // П20: окна остывают
          light.tick();
          if (!dirty && !gots.isEmpty()) flushGots();
          if (t - repAt >= 2000) { repAt = t; for (Map.Entry<SgWs.Conn, Rep> e : new ArrayList<>(reps.entrySet())) flushRep(e.getKey(), e.getValue()); }
        } catch (RuntimeException e) { e.printStackTrace(); }
      }
      saveSoft();
    }
  }

  /** В4: сколько ждать между записями: не чаще раза в 2 с и не больше ~5 % времени (со снимками в переписке файл — десятки МБ). */
  long saveGap = 2000;

  /** Запись по ходу игры: под замком — только текст, файл — уже без него (телефоны в это время не ждут). */
  void saveSoft() {
    String txt;
    Map<SgWs.Conn, Map<String, Long>> acks;
    long t0, n;
    synchronized (lock) {
      t0 = now();
      if (!dirty || t0 - savedAt <= saveGap) return;
      if (file == null) { save(); return; }
      txt = SgJson.str(snapshot());
      n = ++saveN;
      dirty = false;
      savedAt = t0;
      acks = new LinkedHashMap<>(gots);
      gots.clear();
    }
    boolean done = write(txt, n);
    synchronized (lock) {
      saveGap = Math.min(20000, Math.max(2000, (now() - t0) * 20));
      if (done) { Map<SgWs.Conn, Map<String, Long>> rest = new LinkedHashMap<>(gots); gots.clear(); gots.putAll(acks); flushGots(); gots.putAll(rest); }
      else { dirty = true; acks.forEach((c, m) -> { if (conns.contains(c)) gots.merge(c, m, (a, b) -> a); }); }
    }
  }

  final Object fileLock = new Object();
  long saveN, wroteN;
  /** n — номер записи: более старая поверх новой не ложится. */
  boolean write(String txt, long n) {
    synchronized (fileLock) {
      if (n < wroteN) return true;
      wroteN = n;
      File tmp = new File(file.getPath() + ".tmp");
      try (FileOutputStream f = new FileOutputStream(tmp)) { f.write(txt.getBytes(StandardCharsets.UTF_8)); }
      catch (IOException e) { e.printStackTrace(); return false; }
      if (!tmp.renameTo(file)) { file.delete(); return tmp.renameTo(file); }
      return true;
    }
  }

  /* ---------- сохранение (переживает перезапуск центра) ---------- */
  void save() {
    if (file == null) { dirty = false; return; }
    if (!write(SgJson.str(snapshot()), ++saveN)) return;
    dirty = false;
    savedAt = now();
  }

  void load() {
    if (file == null || !file.exists()) return;
    try (FileInputStream f = new FileInputStream(file)) {
      byte[] d = new byte[(int) file.length()];
      int off = 0;
      while (off < d.length) { int n = f.read(d, off, d.length - off); if (n < 0) break; off += n; }
      Map<String, Object> o = SgJson.obj(new String(d, StandardCharsets.UTF_8));
      epoch = s(o, "epoch");
      // Перед выключением центр мог не успеть записать последние сообщения, а телефоны их уже видели.
      // Новые номера начинаем с запасом: иначе они совпали бы с виденными, и телефон счёл бы новое сообщение старым.
      seq = l(o, "seq", 0) + SEQ_GAP;
      if (m(o.get("state")) != null) state = m(o.get("state"));
      log = a(o.get("log"));
      if (m(o.get("claims")) != null) claims = m(o.get("claims"));
      if (m(o.get("rules")) != null) rules = m(o.get("rules"));
      if (m(o.get("timers")) != null) timers = m(o.get("timers"));
      if (m(o.get("later")) != null) later = m(o.get("later"));
      gen = l(o, "gen", 0);
      if (m(o.get("hist")) != null) hist = m(o.get("hist"));
      if (m(o.get("taken")) != null) taken = m(o.get("taken"));
      if (m(o.get("keeps")) != null) keeps = m(o.get("keeps"));
      acts = a(o.get("acts"));
      flowLoad(o);
      if (m(o.get("light")) != null) { light.key = SgLight.clean(s(m(o.get("light")), "key")); light.off = b(m(o.get("light")), "off"); }
      winsFromRules();
      Map<String, Object> v = m(o.get("vers"));
      if (v != null) { cv = Math.max(0, l(v, "c", 0)); rv = Math.max(0, l(v, "r", 0)); tv = Math.max(0, l(v, "t", 0)); lv = Math.max(0, l(v, "l", 0)); }
      truthsReset();
      for (Object x : log) { Map<String, Object> mm = m(x); if (s(mm, "id") != null) ids.put(s(mm, "id"), l(mm, "seq", 0)); }
    } catch (Exception e) { e.printStackTrace(); }
  }

  /** Всё состояние — для файла центра, выгрузки и копии (формат один). */
  Map<String, Object> snapshot() {
    return map("epoch", epoch, "seq", seq, "gen", gen, "state", state, "log", log, "claims", claims, "rules", rules, "timers", timers, "later", later,
      "vers", map("c", cv, "r", rv, "t", tv, "l", lv), "hist", hist, "taken", taken, "keeps", keeps, "acts", acts, "evs", evs, "fired", fired, "flowAt", flowAt, "light", map("key", light.key, "off", light.off), "at", now());
  }
  /** С3-2: ключ двери света — только в файле центра: ни в выгрузке, ни в копии его нет. */
  static Map<String, Object> noKey(Map<String, Object> d) { d.remove("light"); return d; }

  /** ЦУ-3: события и сработавшие правила — из файла; файл старой сборки или копия с телефона их не знает: события — из журнала, правила — «с этого времени». */
  void flowLoad(Map<String, Object> d) {
    evs = m(d.get("evs")) != null ? m(d.get("evs")) : new LinkedHashMap<>();
    fired = m(d.get("fired")) != null ? m(d.get("fired")) : new LinkedHashMap<>();
    firedNew.clear();
    flowAt = l(d, "flowAt", now());
    if (evs.isEmpty()) for (Object x : log) { Map<String, Object> mm = m(x); if (mm != null && "event".equals(s(mm, "kind"))) evSeen(s(m(mm.get("body")), "name"), l(mm, "at", 0)); }
  }

  /** Выгрузка в один кадр WebSocket: не влезает — у самых старых сообщений снимок заменяется пометкой «photoCut». */
  static Map<String, Object> fitDump(Map<String, Object> d, int max) {
    long len = SgJson.str(d).length();
    if (len <= max) return d;
    Map<String, Object> out = new LinkedHashMap<>(d);
    List<Object> l2 = new ArrayList<>();
    for (Object x : a(d.get("log"))) l2.add(x);
    out.put("log", l2);
    long cut = 0;
    for (int k = 0; k < l2.size() && len > max; k++) {   // ЦУ-3: длина считается один раз, дальше — вычитанием (снимков бывают сотни)
      Map<String, Object> mm = m(l2.get(k));
      Map<String, Object> body = mm == null ? null : m(mm.get("body"));
      if (body == null || !(body.get("photo") instanceof String)) continue;
      Map<String, Object> b2 = new LinkedHashMap<>(body);
      len -= ((String) body.get("photo")).length() - 8;
      b2.remove("photo");
      b2.put("photoCut", true);
      Map<String, Object> m2 = new LinkedHashMap<>(mm);
      m2.put("body", b2);
      l2.set(k, m2);
      cut++;
    }
    out.put("photoCut", cut);
    return out;
  }

  public static Map<String, Object> fitDumpForTest(Map<String, Object> d, int max) { return fitDump(d, max); }

  /** П17: пачка копии телефону — недостающие сообщения (не больше REP_BYTES) и изменённые части; upto — копия полна до. */
  void flushRep(SgWs.Conn c, Rep r) {
    if (!c.isOpen()) { reps.remove(c); return; }
    Map<String, Object> o = map("t", "rep");
    boolean any = false;
    if (!r.pending.isEmpty()) {
      List<Object> out = new ArrayList<>();
      int bytes = 0;
      while (!r.pending.isEmpty() && (out.isEmpty() || bytes < REP_BYTES)) {
        Map<String, Object> mm = r.pending.remove(0);
        bytes += SgJson.str(mm).length();
        out.add(mm);
      }
      o.put("log", out);
      any = true;
    }
    if (r.cv < cv) { o.put("claims", claims); o.put("cv", cv); r.cv = cv; any = true; }
    if (r.rv < rv) { o.put("rules", rules); o.put("rv", rv); r.rv = rv; any = true; }
    if (r.tv < tv) { o.put("timers", timers); o.put("tv", tv); r.tv = tv; any = true; }
    if (r.lv < lv) { o.put("later", later); o.put("lv", lv); r.lv = lv; any = true; }
    if (r.pending.isEmpty() && r.upto < seq) { r.upto = seq; o.put("upto", seq); any = true; }
    if (!any) return;
    o.put("seq", seq);
    o.put("gen", gen);
    c.send(SgJson.str(o));
  }

  /** П17: другой центр новее — этот уступает: всем «stale», соединения закрыть, больше никого не пускать. */
  void becomeStale(long newer) {
    stale = true;
    String txt = SgJson.str(map("t", "stale", "gen", newer));
    for (SgWs.Conn x : new ArrayList<>(conns)) { x.send(txt); x.close(); }
    light.drop();   // «Свет» найдёт новый центр сам
    reps.clear();
    final StaleListener sl = staleListener;
    if (sl != null) { Thread t = new Thread(() -> sl.onStale(newer), "sg-stale"); t.setDaemon(true); t.start(); }
  }

  public boolean isStale() { return stale; }
  /** Для проверок: выключить, как будто телефон-центр сел (без записи файла). */
  public void kill() { running = false; if (server != null) server.stop(); }
  /** Для проверок и пульта: копия всего состояния. */
  @SuppressWarnings("unchecked")
  public Map<String, Object> snapshotCopy() { synchronized (lock) { return (Map<String, Object>) SgJson.copy(snapshot()); } }
  public long gen() { synchronized (lock) { return gen; } }

  /** П17: загрузка состояния из файла в работающий центр (пульт → «Загрузить состояние из файла»).
   *  Эпоха — из файла; поколение — больше обоих; номера сообщений — с запасом. Все переподключаются. */
  void restore(Map<String, Object> d) {
    if (d == null || s(d, "epoch") == null) return;
    long g = Math.max(gen, l(d, "gen", 0)) + 1;
    long sq = Math.max(seq, l(d, "seq", 0)) + SEQ_GAP;
    epoch = s(d, "epoch");
    state = m(d.get("state")) != null ? m(d.get("state")) : new LinkedHashMap<>();
    log = a(d.get("log"));
    claims = m(d.get("claims")) != null ? m(d.get("claims")) : new LinkedHashMap<>();
    if (m(d.get("rules")) != null) rules = m(d.get("rules"));
    timers = m(d.get("timers")) != null ? m(d.get("timers")) : new LinkedHashMap<>();
    later = m(d.get("later")) != null ? m(d.get("later")) : new LinkedHashMap<>();
    hist = m(d.get("hist")) != null ? m(d.get("hist")) : new LinkedHashMap<>();
    winsFromRules();
    keeps = m(d.get("keeps")) != null ? m(d.get("keeps")) : new LinkedHashMap<>();
    acts = a(d.get("acts"));
    flowLoad(d);
    advanceTimers(timers, now());
    seq = sq;
    gen = g;
    cv++; rv++; tv++; lv++;
    ids.clear();
    for (Object x : log) { Map<String, Object> mm = m(x); if (s(mm, "id") != null) ids.put(s(mm, "id"), l(mm, "seq", 0)); }
    signs.clear();
    voices.clear();
    truthsReset();
    light.sync();
    dirty = true;
    save();
    for (SgWs.Conn x : new ArrayList<>(conns)) x.close();   // переподключатся и получат новое состояние
  }

  /** Повторяющиеся таймеры, срок которых прошёл, пока центра не было: следующий срок — в будущем, без срабатывания. */
  static void advanceTimers(Map<String, Object> timers, long t) {
    for (Object x : timers.values()) {
      Map<String, Object> tm = m(x);
      if (tm == null) continue;
      long every = l(tm, "every", 0), at = l(tm, "at", 0);
      if (every >= 1000 && at <= t) { while (at <= t) at += every; tm.put("at", at); }
    }
  }

  /** П17: «Поднять центр отсюда» — файл центра из копии телефона: поколение +1, повторы — в будущее. */
  public static Map<String, Object> forTakeover(Map<String, Object> snap) {
    Map<String, Object> d = new LinkedHashMap<>(snap);
    d.put("gen", l(snap, "gen", 0) + 1);
    Map<String, Object> tm = m(d.get("timers"));
    if (tm != null) advanceTimers(tm, now());
    d.remove("upto");
    return d;
  }

  public static void writeFile(File f, Map<String, Object> d) throws IOException {
    File tmp = new File(f.getPath() + ".tmp");
    try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(SgJson.str(d).getBytes(StandardCharsets.UTF_8)); }
    if (!tmp.renameTo(f)) { f.delete(); if (!tmp.renameTo(f)) throw new IOException("не записать " + f); }
  }

  /** Запуск без Android (проверки): java -cp … ru.signaly.net.SgCenter [порт] [файл] [takeover <копия>]. */
  public static void main(String[] args) throws Exception {
    int port = args.length > 0 ? Integer.parseInt(args[0]) : PORT;
    if (args.length > 3 && "takeover".equals(args[2])) {
      SgReplica r = new SgReplica(new File(args[3]));
      writeFile(new File(args[1]), forTakeover(r.snapshot()));
    }
    SgCenter c = new SgCenter(args.length > 1 && !args[1].isEmpty() ? new File(args[1]) : null);
    c.start(port);
    c.staleListener = g -> System.out.println("STALE " + g);
    System.out.println("SIGNALY CENTER " + c.port() + " GEN " + c.gen);
    System.out.flush();
    while (true) Thread.sleep(60000);
  }
}
