package ru.signaly.net;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import static ru.signaly.net.SgJson.a;
import static ru.signaly.net.SgJson.b;
import static ru.signaly.net.SgJson.l;
import static ru.signaly.net.SgJson.m;
import static ru.signaly.net.SgJson.map;
import static ru.signaly.net.SgJson.s;

/** С3-2: дверь центра для программы «Свет» (ws://центр:порт/light; обмен — docs/06, 2д, и DOOR.md в signaly-light).
 *  Центр говорит, что происходит (глава, что поверх неё, системы, общий прогресс), а чем светить, решает «Свет».
 *  Что сообщать — правило {on: 'light'} из пакета (SG.lightRule); считает now() — то же, что SG.lightNow в logic.js.
 *  Ключ один у центра и у всех ноутбуков; по этой двери он не ходит — только подпись случайного числа. Игрокам не передаётся:
 *  ни в общем состоянии, ни в копии для запасного центра его нет (после подъёма копии ключ возвращает пульт — light.js).
 *  Всё здесь вызывается под замком центра. */
final class SgLight {
  static final int V = 1, MAX = 12;
  static final long HELLO = 5000;

  final SgCenter c;
  String key = "";
  /** Мастер убрал ключ сам — пульт не должен вернуть прежний. */
  boolean off;
  long rev = 1;
  Map<String, Object> cur = blank();
  final Map<SgWs.Conn, Map<String, Object>> wait = new LinkedHashMap<>(), live = new LinkedHashMap<>();
  Map<String, Object> bad;
  boolean tell;
  long sayUntil;
  /** С3-7: до какого времени говорит ассистент (ключ asay — терминал ждёт и делает тише музыку), кто из ноутбуков говорит; до какого — терминал (termsay). */
  long asay, busy;
  SgWs.Conn talker;
  /** С3-5: вопросы игроков ассистенту. */
  final SgAsk ask = new SgAsk(this);

  SgLight(SgCenter c) { this.c = c; }

  static Map<String, Object> blank() { return map("chapter", "", "on", new ArrayList<>(), "scene", "", "gauges", new LinkedHashMap<String, Object>()); }
  static boolean mine(SgWs.Conn x) { return x.path.equals("/light") || x.path.startsWith("/light?"); }
  static String clean(String k) { return k == null ? "" : k.replaceAll("[^0-9A-Za-z]", "").toUpperCase(java.util.Locale.ROOT); }
  static boolean okKey(String k) { return k != null && k.matches("[\\wа-яА-ЯёЁ.:\\-]{1,40}"); }

  static String newKey() {
    String al = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    StringBuilder q = new StringBuilder();
    for (int i = 0; i < 12; i++) q.append(al.charAt(SgWs.RND.nextInt(al.length())));
    return q.toString();
  }
  static String pretty(String k) { return k.replaceAll("(.{4})(?=.)", "$1-"); }

  static String hex(byte[] d) { StringBuilder q = new StringBuilder(); for (byte x : d) q.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16)); return q.toString(); }
  static String sign(String key, String who, String n1, String n2) {
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(clean(key).getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
      return hex(mac.doFinal((who + ":" + n1 + ":" + n2).getBytes(StandardCharsets.UTF_8)));
    } catch (java.security.GeneralSecurityException e) { throw new RuntimeException(e); }
  }

  /* ---------- соединения ---------- */
  void open(SgWs.Conn x) {
    if (c.stale || key.length() < 8 || wait.size() + live.size() >= MAX) { if (!c.stale) knock(x, key.length() < 8 ? "nokey" : "many", ""); x.close(); return; }
    wait.put(x, map("at", SgCenter.now()));
  }

  void close(SgWs.Conn x) {
    Map<String, Object> w = wait.remove(x);
    if (w != null && s(w, "name") != null) knock(x, "key", s(w, "name"));   // представился, а до подписи не дошло: ключ другой
    if (live.remove(x) != null) { tell = ask.tell = true; if (x == talker) { talker = null; say(null, false, 0); } hush(); }
  }

  /** Стучится, а войти не может: пульту — кто и почему. «Свет» пробует раз в 2 с — повторять то же самое не надо. */
  void knock(SgWs.Conn x, String why, String name) {
    String ip = ip(x);
    boolean same = bad != null && why.equals(s(bad, "why")) && ip.equals(s(bad, "ip"));
    if (!same || SgCenter.now() - l(bad, "at", 0) > 20000) tell = true;
    bad = map("why", why, "ip", ip, "name", name, "at", SgCenter.now());
  }
  static String ip(SgWs.Conn x) { return x.remote.replaceAll("^.*/", "").replaceAll(":\\d+$", ""); }

  void text(SgWs.Conn x, Map<String, Object> o) {
    String t = s(o, "t");
    Map<String, Object> w = wait.get(x);
    if (w != null) {
      String n = o.get("n") instanceof String ? s(o, "n") : "";
      if ("hi".equals(t) && s(w, "n") == null && n.length() >= 8 && n.length() <= 200) {
        byte[] r = new byte[12];
        SgWs.RND.nextBytes(r);
        w.put("n", n); w.put("b", hex(r)); w.put("id", cut(o.get("id"), 60)); w.put("name", cut(o.get("name"), 40).isEmpty() ? "ноутбук" : cut(o.get("name"), 40));
        x.send(SgJson.str(map("t", "hi", "v", (long) V, "name", "Центр игры", "n", w.get("b"), "sig", sign(key, "center", n, s(w, "b")))));
        return;
      }
      String sig = o.get("sig") instanceof String ? s(o, "sig") : "";
      if (!"in".equals(t) || s(w, "n") == null || !MessageDigest.isEqual(sig.getBytes(StandardCharsets.UTF_8), sign(key, "light", s(w, "b"), s(w, "n")).getBytes(StandardCharsets.UTF_8))) { x.close(); return; }
      wait.remove(x);
      for (SgWs.Conn y : new ArrayList<>(live.keySet())) if (s(w, "id").equals(s(live.get(y), "id"))) { live.remove(y); y.close(); }   // тот же ноутбук — прежняя связь уже мертва
      live.put(x, map("id", w.get("id"), "name", w.get("name"), "ip", ip(x), "at", SgCenter.now()));
      bad = null;
      ask.tell = true;
      sync();
      x.send("{\"t\":\"ok\"}");
      full(x);
      if (busy > SgCenter.now()) x.send(busyMsg());
      if (ask.known != null) x.send(SgJson.str(ask.knowMsg()));
      tell = true;
      return;
    }
    Map<String, Object> q = live.get(x);
    if (q == null) { x.close(); return; }
    if ("again".equals(t)) full(x);
    else if ("now".equals(t)) {
      q.put("mine", b(o, "mine")); q.put("owner", cut(o.get("owner"), 40)); q.put("who", cut(o.get("who"), 12)); q.put("key", cut(o.get("key"), 40)); q.put("alarm", cut(o.get("alarm"), 12)); q.put("bri", l(o, "bri", 100));
      List<Object> un = new ArrayList<>();
      for (Object k : a(o.get("unknown"))) if (un.size() < 12) un.add(cut(k, 40));
      q.put("unknown", un);
      if (obj(o.get("desk")) != null) q.put("desk", map("on", b(m(o.get("desk")), "on"), "able", b(m(o.get("desk")), "able")));
      ask.tell = true;
      tell = true;
    } else if ("ask".equals(t)) ask.from(o);
    else if ("say".equals(t)) say(x, b(o, "on"), l(o, "max", l(o, "sec", 15) * 1000));   // max — мс (Свет-26), sec — как было в П-181
  }
  static String cut(Object v, int n) { String t = v == null ? "" : String.valueOf(v).replaceAll("[\\x00-\\x1f<>]", " ").trim(); return t.length() > n ? t.substring(0, n) : t; }

  /** Ассистент говорит из колонок: фильтр цензуры на телефонах молчит, пока он не кончит (30, раздел 4). Говорит дольше — «Свет» повторяет
   *  сообщение; оборвалась связь или программа упала — срок выйдет сам. Выключенный мастером фильтр не трогаем. */
  void say(SgWs.Conn x, boolean on, long ms) {
    long t = SgCenter.now();
    if (on) talker = x; else if (x == null || x == talker) talker = null; else return;   // договорил не тот, кто говорит сейчас
    long end = on ? t + Math.max(1000, Math.min(60000, ms)) : 0;
    if (on ? Math.abs(end - asay) >= 1000 : asay > 0) { asay = end; c.set(null, "asay", on ? map("until", end, "at", t) : null); }
    Map<String, Object> was = m(c.state.get("censor:all"));
    long held = l(was, "until", 0);
    if (b(was, "off") || (held > t && held != sayUntil && held > t + 60000)) return;   // выключен или «не слушать» поставил мастер, и надолго
    if (!on && (sayUntil <= t || held != sayUntil)) return;
    long till = on ? t + Math.max(1000, Math.min(60000, ms)) + 1500 : t + 1500;
    if (on && held > t && held == sayUntil && Math.abs(till - held) < 1000) return;   // повтор раз в две секунды: срок тот же — телефоны не будим
    if (on && held > till && held != sayUntil) { sayUntil = 0; return; }   // мастер дал молчать дольше
    sayUntil = till;
    c.set(null, "censor:all", map("until", sayUntil, "at", t));
  }
  void hush() { if (live.isEmpty() && (sayUntil > SgCenter.now() + 1500 || asay > 0)) say(null, false, 0); }

  /** С3-7: терминал говорит вслух (ключ termsay {until}) — ноутбуку с ассистентом: не начинать, пока он не кончит. */
  String busyMsg() { return SgJson.str(map("t", "busy", "ms", Math.max(0, busy - SgCenter.now()))); }
  void terminal() {
    Map<String, Object> r = ask.rule();
    long u = r == null || Boolean.FALSE.equals(r.get("turn")) ? 0 : l(obj(c.state.get("termsay")), "until", 0), t = SgCenter.now();
    if (u == busy || u <= t && busy <= t) return;
    busy = u;
    String v = busyMsg();
    for (SgWs.Conn x : new ArrayList<>(live.keySet())) x.send(v);
  }
  /** Ноутбуки, на которых ассистент включён и может отвечать. Прежний «Свет» об этом не говорит — через полторы секунды считаем, что может. */
  List<SgWs.Conn> desks() {
    List<SgWs.Conn> r = new ArrayList<>();
    for (Map.Entry<SgWs.Conn, Map<String, Object>> e : live.entrySet()) { Map<String, Object> q = obj(e.getValue().get("desk")); if (q == null ? SgCenter.now() - l(e.getValue(), "at", 0) > 1500 : b(q, "on") && b(q, "able")) r.add(e.getKey()); }
    return r;
  }
  /** Почему отвечать некому, хотя «Свет» на связи: off — ассистент выключен, able — нет моделей или ассистента «Для игры». */
  String deskWhy() {
    if (live.isEmpty() || !desks().isEmpty()) return "";
    String why = "off";
    for (Map<String, Object> e : live.values()) { if (obj(e.get("desk")) == null) return ""; if (b(obj(e.get("desk")), "on")) why = "able"; }
    return why;
  }

  void full(SgWs.Conn x) {
    Map<String, Object> o = map("t", "state", "rev", rev);
    o.putAll(cur);
    x.send(SgJson.str(o));
  }
  void all(Map<String, Object> o) { String t = SgJson.str(o); for (SgWs.Conn x : new ArrayList<>(live.keySet())) x.send(t); }

  /* ---------- что происходит → «Свету» только изменившееся ---------- */
  void sync() {
    terminal();
    Map<String, Object> w = now(rule(), c.state, SgCenter.now()), o = new LinkedHashMap<>(), on = new LinkedHashMap<>(), g = new LinkedHashMap<>();
    if (!s(w, "chapter").equals(s(cur, "chapter"))) o.put("chapter", w.get("chapter"));
    if (!s(w, "scene").equals(s(cur, "scene"))) o.put("scene", w.get("scene"));
    List<Object> p = a(cur.get("on")), q = a(w.get("on"));
    for (Object k : q) if (!p.contains(k)) on.put(String.valueOf(k), true);
    for (Object k : p) if (!q.contains(k)) on.put(String.valueOf(k), false);
    if (!on.isEmpty()) o.put("on", on);
    Map<String, Object> ga = m(cur.get("gauges")), gb = m(w.get("gauges"));
    for (String k : gb.keySet()) if (!SgCenter.same(ga.get(k), gb.get(k))) g.put(k, gb.get(k));
    for (String k : ga.keySet()) if (!gb.containsKey(k)) g.put(k, null);
    if (!g.isEmpty()) o.put("gauges", g);
    if (o.isEmpty()) return;
    cur = w;
    Map<String, Object> msg = map("t", "set", "rev", ++rev);
    msg.putAll(o);
    all(msg);
    tell = true;
  }
  void event(String k, long sec) {
    if (!okKey(k)) return;
    Map<String, Object> o = map("t", "event", "rev", ++rev, "key", k);
    if (sec > 0) o.put("sec", sec);
    all(o);
  }
  /** Раз в полсекунды: вышедшие сроки, не назвавшиеся, пульту — что изменилось. */
  void tick() {
    long t = SgCenter.now();
    for (String k : new ArrayList<>(c.state.keySet())) if (k.startsWith("light:") && l(m(c.state.get(k)), "until", 0) > 0 && l(m(c.state.get(k)), "until", 0) <= t) c.set(null, k, null);
    for (SgWs.Conn x : new ArrayList<>(wait.keySet())) if (t - l(wait.get(x), "at", 0) > HELLO) x.close();
    if (c.stale && wait.size() + live.size() > 0) drop();
    if (asay > 0 && asay <= t) say(null, false, 0);   // программа упала на полуслове
    ask.tick();
    if (!tell) return;
    tell = false;
    String v = SgJson.str(view());
    for (SgWs.Conn x : c.conns) if ("master".equals(s(m(x.tag), "role"))) x.send(v);
  }
  void drop() { for (Map<SgWs.Conn, Map<String, Object>> l2 : java.util.Arrays.asList(wait, live)) for (SgWs.Conn x : new ArrayList<>(l2.keySet())) { l2.remove(x); x.close(); } tell = true; }

  Map<String, Object> view() {
    Map<String, Object> v = map("t", "light", "key", key.length() >= 8, "list", new ArrayList<Object>(live.values()), "now", cur, "bad", bad, "on", rule() != null);
    if (off) v.put("off", true);
    return v;
  }

  /** Пульт: key — поставить ('' — убрать), gen — придумать, show — показать. Ключ видит только тот, кто спросил. */
  void admin(SgWs.Conn x, Map<String, Object> o) {
    if (o.containsKey("key") || b(o, "gen")) {
      String k = b(o, "gen") ? newKey() : clean(s(o, "key"));
      if (!k.isEmpty() && (k.length() < 8 || k.length() > 40)) { if (x != null) x.send(SgJson.str(map("t", "light", "err", "short"))); return; }
      off = k.isEmpty();
      if (!k.equals(key)) { key = k; bad = null; drop(); c.dirty = true; }
      tell = true;
    }
    if (x == null) return;
    Map<String, Object> v = view();
    v.put("secret", pretty(key));
    x.send(SgJson.str(v));
  }

  Map<String, Object> rule() {
    for (Object x : a(c.rules.get("list"))) { Map<String, Object> r = m(x); if (r != null && "light".equals(s(r, "on"))) return r; }
    return null;
  }

  /* ---------- то же, что SG.lightNow (src/common/logic.js) ---------- */
  static boolean yes(Map<String, Object> st, List<Object> l2) {
    for (Object x : l2) { Map<String, Object> w = m(x); Object v = st.get(s(w, "k")); if (!SgCenter.test(v == null ? w.get("i") : v, s(w, "op"), w.get("v"))) return false; }
    return true;
  }
  static double closed(Map<String, Object> st, List<Object> l2) {
    if (l2.isEmpty()) return 1;
    int n = 0;
    for (Object k : l2) { Map<String, Object> v = st.get(String.valueOf(k)) instanceof Map ? m(st.get(String.valueOf(k))) : null; if (v != null && ("done".equals(v.get("st")) || "drop".equals(v.get("st")))) n++; }
    return (double) n / l2.size();
  }
  /** Задание (SG.lightTask) открыто и не закончено. */
  static boolean taskOpen(Map<String, Object> st, Map<String, Object> t, long n) {
    Object o = st.get(str(t, "o"));
    if (n < l(t, "a", 1) || n > l(t, "b", 1) || closed(st, a(t.get("d"))) >= 1) return false;
    if (obj(o) != null && truthy(m(o).get("late"))) return true;
    if (b(t, "need") && !truthy(o)) return false;
    for (Object z : a(t.get("p"))) if (closed(st, a(z)) <= 0) return false;
    return true;
  }
  static double num(Object v) { Double d = SgCenter.num(v); return d == null || d.isNaN() || d.isInfinite() ? 0 : d; }
  static boolean truthy(Object v) { return !(v == null || Boolean.FALSE.equals(v) || "".equals(v) || v instanceof Number && ((Number) v).doubleValue() == 0); }
  static Map<String, Object> obj(Object v) { return v instanceof Map ? m(v) : null; }
  static String str(Map<String, Object> o, String k) { return o != null && o.get(k) instanceof String ? s(o, k) : ""; }
  static void put(List<Object> l2, String k) { if (k != null && !k.isEmpty() && !l2.contains(k)) l2.add(k); }

  static Map<String, Object> now(Map<String, Object> r, Map<String, Object> st, long now) {
    Map<String, Object> out = blank(), gs = m(out.get("gauges"));
    List<Object> on = a(out.get("on"));
    if (r == null) return out;
    Map<String, Object> ch = obj(st.get("chapter")), iv = obj(st.get("inter")), al = obj(st.get("alarm")), tr = obj(st.get("trip")), ca = obj(st.get("cascade"));
    long n = ch == null ? 1 : Math.max(1, l(ch, "n", 1));
    List<Object> base = a(r.get("base"));
    boolean run = ca != null && Boolean.TRUE.equals(ca.get("on")) && !truthy(ca.get("end")), fin = truthy(st.get("final")) && !(obj(st.get("final")) != null && "wait".equals(obj(st.get("final")).get("st")));   // «ожидание решения» — ещё не финал (П-182)
    boolean inter = ch != null && iv != null && l(iv, "n", 0) == n && !Boolean.TRUE.equals(st.get("interdone:" + n));
    String first = base.isEmpty() ? "" : String.valueOf(base.get(0));
    out.put("chapter", fin && !str(r, "fin").isEmpty() ? str(r, "fin") : ch == null ? (str(r, "pro").isEmpty() ? first : str(r, "pro")) : inter && !str(r, "inter").isEmpty() ? str(r, "inter")
      : n <= base.size() ? String.valueOf(base.get((int) n - 1)) : "ch" + n);
    for (Object x : a(r.get("when"))) { Map<String, Object> w = m(x); if (has(a(w.get("ch")), n) && yes(st, a(w.get("a")))) put(on, s(w, "key")); }
    if (al != null && Boolean.TRUE.equals(al.get("on"))) { Map<String, Object> own = m(r.get("al")); String id = String.valueOf(al.get("id")); put(on, own != null && own.containsKey(id) ? str(own, id) : str(r, "alarm")); }
    if (run) put(on, str(r, "casc"));
    if (tr != null && "on".equals(tr.get("st"))) put(on, str(r, "trip"));
    boolean pause = false;
    for (Object x : a(r.get("pause"))) if (x instanceof Number && ((Number) x).longValue() == n) pause = true;
    if (ch != null && !fin && !inter && pause && Boolean.TRUE.equals(st.get("daydone:" + n))) put(on, str(r, "eve"));
    for (String k : new TreeSet<>(st.keySet())) {
      if (!k.startsWith("light:") || obj(st.get(k)) == null) continue;
      long u = l(m(st.get(k)), "until", 0);
      if ((u <= 0 || u > now) && okKey(k.substring(6))) put(on, k.substring(6));
    }
    Map<String, Object> sc = obj(st.get("lightscene"));
    out.put("scene", okKey(str(sc, "key")) ? str(sc, "key") : "");
    int all = 0, good = 0;
    for (Object x : a(r.get("sys"))) {
      Map<String, Object> q = m(x);
      String g, k = str(q, "k"), row = str(q, "row");
      boolean u = false;
      if (run && !row.isEmpty() && ca.get("bad") instanceof List) { u = a(ca.get("bad")).contains(row); g = u ? "broken" : "work"; }
      else if (!k.isEmpty()) {
        Object v = st.get(k) == null ? q.get("i") : st.get(k);
        double d = Boolean.TRUE.equals(v) ? 2 : num(v);
        g = d <= 0 ? "closed" : d < 2 ? "broken" : "work";
        if (g.equals("broken") && !a(q.get("u")).isEmpty() && yes(st, a(q.get("u")))) u = true;
        if (g.equals("work") && ch != null) for (Object y : a(q.get("t"))) {
          Map<String, Object> t = m(y);
          if (taskOpen(st, t, n)) { g = "repair"; break; }
        }
      } else continue;
      gs.put(s(q, "id"), map("s", g, "u", u, "name", q.get("name")));
      all++;
      if (g.equals("work") || g.equals("repair")) good++;
    }
    Map<String, Object> T = m(r.get("total"));
    double v = -1;
    if (T != null && "systems".equals(s(T, "by"))) { if (all > 0) v = 100.0 * good / all; }
    else if (T != null && "var".equals(s(T, "by"))) { Object x = st.get(str(T, "k")); v = 100 * num(x == null ? T.get("i") : x) / num(T.get("max")); }
    else if (T != null && "tasks".equals(s(T, "by"))) {
      double sum = 0;
      int cnt = 0;
      for (Object x : a(T.get("t"))) { Map<String, Object> t = m(x); if (n >= l(t, "a", 1) && n <= l(t, "b", 1)) { cnt++; sum += closed(st, a(t.get("d"))); } }
      if (cnt > 0) v = 100 * sum / cnt;
    }
    if (T != null && v >= 0) gs.put(s(T, "id"), map("v", Math.max(0, Math.min(100, (long) Math.floor(v + 0.5)))));
    return out;
  }
  static boolean has(List<Object> ch, long n) { if (ch.isEmpty()) return true; for (Object x : ch) if (x instanceof Number && ((Number) x).longValue() == n) return true; return false; }
}
