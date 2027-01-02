package ru.signaly.net;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static ru.signaly.net.SgJson.a;
import static ru.signaly.net.SgJson.b;
import static ru.signaly.net.SgJson.l;
import static ru.signaly.net.SgJson.m;
import static ru.signaly.net.SgJson.map;
import static ru.signaly.net.SgJson.s;

/** С3-5: вопросы с телефонов игроков ассистенту программы «Свет» (docs/06, 2е). Отвечает ноутбук — голосом из колонок; центр держит
 *  очередь, пока «Свет» не на связи или идёт сцена, на которой ассистент молчит, и говорит телефону и пульту, что с вопросом.
 *  Вопрос: {id, acc, name, text, at, st, kind, say, sid — под каким id ушёл «Свету», sent — когда}. st: hold — ждёт у центра; wait, think,
 *  ready, say — у «Света»; done, late, drop, fail — кончился. Живёт только в памяти центра: в копии и выгрузку не попадает. */
final class SgAsk {
  static final int KEEP = 40, AHEAD = 3;   // С3-7: у «Света» — не больше трёх сразу (отвечает, думает, ждёт), остальные ждут здесь: там вопрос старше полутора минут уже не нужен
  static final long OLD = 15 * 60000, LOST = 20000;
  final SgLight d;
  final List<Map<String, Object>> list = new ArrayList<>();
  boolean was, tell;
  long n;
  /** С4-2: что ассистенту сейчас можно знать об игре (know) — последнее отправленное «Свету», когда; когда просили засветить ленту. */
  Map<String, Object> known;
  long knownAt, glowAt;

  SgAsk(SgLight d) { this.d = d; }

  Map<String, Object> rule() {
    for (Object x : a(d.c.rules.get("list"))) { Map<String, Object> r = m(x); if (r != null && "assist".equals(s(r, "on"))) return r; }
    return null;
  }
  static boolean open(Map<String, Object> q) { return "hold".equals(s(q, "st")) || sent(q); }
  static boolean sent(Map<String, Object> q) { String t = s(q, "st"); return "wait".equals(t) || "think".equals(t) || "ready".equals(t) || "say".equals(t); }

  /** Идёт сцена, на которой ассистент молчит. */
  boolean quiet() {
    Map<String, Object> r = rule();
    if (r == null) return true;
    List<Object> h = a(r.get("hush")), on = a(d.cur.get("on"));
    String sc = s(d.cur, "scene"), ch = s(d.cur, "chapter");
    for (Object k : h) if (on.contains(k) || k.equals(sc) || k.equals(ch)) return true;
    return false;
  }

  /** С телефона: {t:'asst', id, text}; без text — «что с моими вопросами». */
  void ask(SgWs.Conn x, Map<String, Object> me, Map<String, Object> o) {
    String acc = s(me, "acc"), id = SgLight.cut(o.get("id"), 40);
    Map<String, Object> r = rule();
    if (acc == null || !"phone".equals(s(me, "role"))) return;
    if (o.get("text") == null) { x.send(mine(acc, "")); return; }
    String text = SgLight.cut(o.get("text"), (int) Math.max(20, Math.min(400, r == null ? 200 : l(r, "max", 200))));
    if (r == null) { x.send(mine(acc, "off")); return; }
    if (text.isEmpty() || id.isEmpty()) return;
    long t = SgCenter.now(), last = 0;
    boolean busy = false;
    for (Map<String, Object> q : list) if (acc.equals(s(q, "acc"))) {
      if (id.equals(s(q, "id"))) { x.send(mine(acc, "")); return; }   // повтор после обрыва
      if (open(q)) busy = true;
      last = Math.max(last, l(q, "at", 0));
    }
    if (busy) { x.send(mine(acc, "busy")); return; }
    if (t - last < l(r, "pause", 0) * 1000) { x.send(mine(acc, "soon")); return; }
    String name = s(me, "name");
    add(map("id", id, "acc", acc, "name", name == null ? acc : name, "text", text, "at", t, "st", "hold"));
    tick();
  }
  void add(Map<String, Object> q) {
    list.add(q);
    while (list.size() > KEEP) list.remove(0);
    changed(q);
  }

  /** С4-2: игрок спросил о своём задании — ответил его телефон, буквами, ему одному. Здесь — запись пульту и ему самому; «Свету» —
   *  только знак: засветить ленту (light), сказать общую фразу (say) или ничего (none). Ни вопроса, ни ответа по двери не уходит. */
  void own(SgWs.Conn x, Map<String, Object> me, Map<String, Object> o) {
    String acc = s(me, "acc"), id = SgLight.cut(o.get("id"), 40), text = SgLight.cut(o.get("text"), 400);
    Map<String, Object> r = rule();
    if (acc == null || !"phone".equals(s(me, "role")) || r == null || id.isEmpty() || text.isEmpty()) return;
    for (Map<String, Object> q : list) if (id.equals(s(q, "id"))) { x.send(mine(acc, "")); return; }   // повтор после обрыва
    String name = s(me, "name");
    add(map("id", id, "acc", acc, "name", name == null ? acc : name, "text", text, "at", SgCenter.now(), "st", "done", "kind", "own", "say", SgLight.cut(o.get("say"), 600)));
    glow(r);
  }
  String room(Map<String, Object> r) {
    Map<String, Object> v = SgLight.obj(d.c.state.get("asroom"));
    String h = v == null ? "" : String.valueOf(v.get("how"));
    if ("light".equals(h) || "say".equals(h) || "none".equals(h)) return h;
    return s(r, "room") == null ? "light" : s(r, "room");
  }
  void glow(Map<String, Object> r) {
    long t = SgCenter.now(), sec = Math.max(1, Math.min(30, l(r, "roomSec", 7)));
    String how = room(r), say = SgLight.cut(r.get("roomSay"), 300);
    if ("none".equals(how) || quiet() || d.live.isEmpty() || t - glowAt < (sec + 2) * 1000) return;   // спросили разом — одного раза хватит
    if ("say".equals(how) && (say.isEmpty() || d.desks().isEmpty())) return;
    glowAt = t;
    if ("say".equals(how)) send(d.desks(), map("t", "own", "how", "say", "text", say));
    else d.all(map("t", "own", "how", "light", "sec", sec));
  }

  /* ---------- С4-2: что ассистент знает об игре — то же, что SG.assistKnow (src/common/logic.js) ---------- */
  static Map<String, Object> know(Map<String, Object> r, Map<String, Object> lr, Map<String, Object> st, Map<String, Object> cur, long now) {
    Map<String, Object> K = r == null ? null : SgLight.obj(r.get("know")), out = new LinkedHashMap<>();
    if (K == null) return null;
    Map<String, Object> ch = SgLight.obj(st.get("chapter")), cy = SgLight.obj(st.get("termcycle")), al = SgLight.obj(st.get("alarm")), at = SgLight.obj(st.get("orcsys")), ts = SgLight.obj(st.get("termsaid")), G = m(cur.get("gauges")), fix = SgLight.obj(K.get("fix"));
    long n = ch == null ? 1 : Math.max(1, l(ch, "n", 1));
    List<Object> names = a(K.get("ch")), pct = a(K.get("pct")), sys = new ArrayList<>(), tasks = new ArrayList<>(), said = new ArrayList<>();
    if (ch != null) { out.put("ch", n); out.put("chapter", n <= names.size() ? names.get((int) n - 1) : ""); }
    if (cy != null && SgLight.num(cy.get("v")) > 0) out.put("cycle", (long) SgLight.num(cy.get("v")));
    if (al != null && Boolean.TRUE.equals(al.get("on"))) out.put("alarm", map("title", cut(al.get("title"), 120), "at", (long) SgLight.num(al.get("at"))));
    double sum = 0;
    int cnt = 0;
    if (lr != null) for (Object x : a(lr.get("sys"))) {
      Map<String, Object> y = m(x), g = SgLight.obj(G.get(s(y, "id")));
      if (g == null) continue;
      String id = s(y, "id"), v = s(g, "s");
      Map<String, Object> o = map("id", id, "name", y.get("name"), "s", v, "u", b(g, "u"));
      sys.add(o);
      if ("closed".equals(v)) continue;
      double p;
      if ("work".equals(v)) p = SgLight.num(pct.get(0));
      else if ("repair".equals(v)) p = SgLight.num(pct.get(1));
      else {
        double since = at == null ? 0 : SgLight.num(at.get(id)), broken = SgLight.num(pct.get(2));
        p = Math.max(Math.min(SgLight.num(pct.get(4)), broken), Math.floor(broken - SgLight.num(pct.get(3)) * Math.max(0, now - (since == 0 ? now : since)) / 600000));
      }
      o.put("pct", (long) p);
      sum += p; cnt++;
      if (!"work".equals(v) && fix != null && fix.get(id) != null) o.put("fix", fix.get(id));
    }
    out.put("sys", sys);
    if (cnt > 0) out.put("ship", (long) Math.floor(sum / cnt + 0.5));
    if (ch != null) for (Object x : a(K.get("tasks"))) { Map<String, Object> t = m(x); if (SgLight.taskOpen(st, t, n)) tasks.add(map("id", t.get("id"), "name", t.get("name"), "text", t.get("text"))); }
    out.put("tasks", tasks);
    List<Object> sl = ts == null || !(ts.get("list") instanceof List) ? new ArrayList<>() : a(ts.get("list"));
    for (Object x : sl) { Map<String, Object> q = SgLight.obj(x); if (q == null || !SgLight.truthy(q.get("t"))) continue; double w = SgLight.num(q.get("at")); if (w > now - l(K, "said", 600000) && w <= now + 5000) said.add(map("text", cut(q.get("t"), 400), "at", (long) w)); }
    out.put("said", said.size() > 5 ? new ArrayList<>(said.subList(said.size() - 5, said.size())) : said);
    return out;
  }
  static String cut(Object v, int n) { String t = v == null ? "" : String.valueOf(v); return t.length() > n ? t.substring(0, n) : t; }

  /** С какого времени система сломана — в общее состояние: переживёт перезапуск центра, проценты не прыгнут. */
  void broken() {
    Map<String, Object> was = SgLight.obj(d.c.state.get("orcsys")), is = new LinkedHashMap<>(), G = m(d.cur.get("gauges"));
    for (String k : G.keySet()) if ("broken".equals(s(m(G.get(k)), "s"))) is.put(k, was != null && was.get(k) != null ? was.get(k) : (Object) SgCenter.now());
    if (is.isEmpty() ? was != null && !was.isEmpty() : was == null || !was.keySet().equals(is.keySet())) d.c.set(null, "orcsys", is.isEmpty() ? null : is);
  }
  /** «Свету» — только когда что-то изменилось, не чаще раза в секунду. */
  void knowTick() {
    Map<String, Object> r = rule();
    long t = SgCenter.now();
    if (r == null || r.get("know") == null) { if (known != null) { known = null; tell = true; d.all(map("t", "know", "off", true)); } return; }
    broken();
    if (t - knownAt < 1000) return;
    Map<String, Object> k = know(r, d.rule(), d.c.state, d.cur, t);
    if (SgCenter.same(k, known)) return;
    known = k; knownAt = t; tell = true;
    d.all(knowMsg());
  }
  Map<String, Object> knowMsg() { Map<String, Object> o = map("t", "know", "now", SgCenter.now()); o.putAll(known); return o; }

  /** «Свет»: что с вопросом. Свой id — с микрофона ноутбука: пульту видно и его. */
  void from(Map<String, Object> o) {
    String id = SgLight.cut(o.get("id"), 60), st = SgLight.cut(o.get("st"), 10);
    if (id.isEmpty() || st.isEmpty()) return;
    Map<String, Object> q = null;
    for (Map<String, Object> x : list) if (id.equals(s(x, "sid"))) q = x;
    if (q == null) {
      for (Map<String, Object> x : list) if (x.get("old") != null && a(x.get("old")).contains(id)) {   // отозванный — перед сценой или когда связь пропала
        if (!"done".equals(st) || !open(x)) return;   // «снят» — уже не о нём; а «отвечено» — правда: ответ прозвучал, пока связи не было
        if (sent(x)) send(d.desks(), map("t", "drop", "id", x.get("sid")));
        x.put("sid", id); x.remove("line"); q = x;
        break;
      }
    }
    if (q == null) {
      if (b(o, "again")) return;   // рассказ о прежних вопросах после обрыва: центр начал с чистого листа
      q = map("id", "l:" + id, "acc", "", "name", SgLight.cut(o.get("from"), 40), "text", SgLight.cut(o.get("text"), 400), "at", SgCenter.now(), "st", st, "sid", id);
      add(q);
    }
    if (!open(q) && !"done".equals(st) && !"say".equals(st)) return;
    if ("late".equals(st) && !s(q, "acc").isEmpty() && SgCenter.now() - l(q, "at", 0) < OLD) { back(q); return; }   // не дождался там — спросим ещё раз
    q.put("st", st); q.put("sent", SgCenter.now());
    if (s(q, "text").isEmpty() && !SgLight.cut(o.get("text"), 400).isEmpty()) q.put("text", SgLight.cut(o.get("text"), 400));   // с микрофона: слова приходят не в первом сообщении
    if (!SgLight.cut(o.get("kind"), 10).isEmpty()) q.put("kind", SgLight.cut(o.get("kind"), 10));
    if (!SgLight.cut(o.get("say"), 600).isEmpty()) q.put("say", SgLight.cut(o.get("say"), 600));
    if (!SgLight.cut(o.get("why"), 120).isEmpty()) q.put("why", SgLight.cut(o.get("why"), 120));
    changed(q);
  }

  /** Вернуть вопрос в очередь центра: началась сцена или «Свет» пропал. Прежний id «Свет» второй раз не примет — дальше пойдёт новый. */
  void back(Map<String, Object> q) {
    List<Object> old = new ArrayList<>(a(q.get("old")));
    if (q.get("sid") != null) old.add(q.get("sid"));
    q.put("old", old); q.remove("sid"); q.put("st", "hold");
    changed(q);
  }

  /** Раз в полсекунды и после каждого вопроса. */
  void tick() {
    knowTick();
    List<SgWs.Conn> desks = d.desks();
    boolean quiet = quiet(), live = !desks.isEmpty();
    long t = SgCenter.now();
    if (quiet && !was && rule() != null) {
      boolean any = d.sayUntil > t + 1500 || d.asay > t;
      for (Map<String, Object> q : new ArrayList<>(list)) if (sent(q)) { any = true; if (s(q, "acc").isEmpty()) { q.put("st", "drop"); changed(q); } else back(q); }
      if (any) d.all(map("t", "hush"));
    }
    was = quiet;
    int at = 0;
    for (Map<String, Object> q : list) if (sent(q)) at++;
    for (Map<String, Object> q : new ArrayList<>(list)) {
      if (sent(q) && (!live || t - l(q, "sent", t) > ("wait".equals(s(q, "st")) ? 6 : 3) * LOST)) { at--; if (s(q, "acc").isEmpty()) { q.put("st", "drop"); changed(q); } else back(q); }
      if (!"hold".equals(s(q, "st"))) continue;
      if (t - l(q, "at", t) > OLD) { q.put("st", "late"); changed(q); continue; }
      boolean line = !quiet && live && at >= AHEAD;
      if (line != b(q, "line")) { if (line) q.put("line", true); else q.remove("line"); changed(q); }
      if (quiet || !live || line) continue;
      at++;
      q.put("sid", s(q, "id") + (a(q.get("old")).isEmpty() ? "" : "." + a(q.get("old")).size())); q.put("st", "wait"); q.put("sent", t);
      send(desks, map("t", "ask", "id", q.get("sid"), "from", q.get("name"), "text", q.get("text")));
      changed(q);
    }
    if (!tell) return;
    tell = false;
    String v = SgJson.str(view());
    for (SgWs.Conn x : d.c.conns) if ("master".equals(s(m(x.tag), "role"))) x.send(v);
  }

  static void send(List<SgWs.Conn> to, Map<String, Object> o) { String t = SgJson.str(o); for (SgWs.Conn x : to) x.send(t); }

  /** Пульт: seen — «подошли, всё в порядке» и «не отвечать» (видно всем пультам); reply — ответить голосом ассистента (id — на какой вопрос), drop — снять, hush — замолчать сейчас же. */
  void admin(Map<String, Object> o) {
    Map<String, Object> q = null;
    for (Map<String, Object> x : list) if (s(x, "id").equals(s(o, "id"))) q = x;
    String text = SgLight.cut(o.get("text"), 600);
    String room = String.valueOf(o.get("room"));
    if ("light".equals(room) || "say".equals(room) || "none".equals(room)) { d.c.set(null, "asroom", map("how", room, "at", SgCenter.now())); tell = true; }
    else if (b(o, "seen")) { if (q != null && !b(q, "seen")) { q.put("seen", true); changed(q); } }
    else if (b(o, "hush")) d.all(map("t", "hush"));
    else if (b(o, "drop")) { if (q != null && open(q)) { if (sent(q)) { send(d.desks(), map("t", "drop", "id", q.get("sid"))); back(q); } q.remove("line"); q.put("st", "drop"); changed(q); } }
    else if (!text.isEmpty()) {
      send(d.desks(), map("t", "reply", "id", q == null || q.get("sid") == null ? "" : q.get("sid"), "text", text));
      if (q != null) { q.put("st", "done"); q.put("kind", "say"); q.put("say", text); q.put("by", "master"); q.put("seen", true); changed(q); }   // «Свет» не на связи — ответ хотя бы на телефоне
    }
    tick();
  }

  void clear() { if (list.isEmpty()) return; for (Map<String, Object> q : list) if (sent(q)) { d.all(map("t", "hush")); break; } list.clear(); tell = true; for (SgWs.Conn x : d.c.conns) if (s(m(x.tag), "acc") != null && "phone".equals(s(m(x.tag), "role"))) x.send(mine(s(m(x.tag), "acc"), "")); }

  void changed(Map<String, Object> q) {
    tell = true;
    String acc = s(q, "acc");
    if (acc.isEmpty()) return;
    String v = mine(acc, "");
    for (SgWs.Conn x : d.c.conns) if ("phone".equals(s(m(x.tag), "role")) && acc.equals(s(m(x.tag), "acc"))) x.send(v);
  }
  static Map<String, Object> pub(Map<String, Object> q) {
    Map<String, Object> r = new LinkedHashMap<>(q);
    r.remove("sid"); r.remove("old"); r.remove("sent");
    return r;
  }
  String mine(String acc, String err) {
    List<Object> r = new ArrayList<>();
    for (Map<String, Object> q : list) if (acc.equals(s(q, "acc"))) r.add(pub(q));
    Map<String, Object> o = map("t", "asst", "list", r.size() > 8 ? new ArrayList<>(r.subList(r.size() - 8, r.size())) : r);
    if (!err.isEmpty()) o.put("err", err);
    return SgJson.str(o);
  }
  Map<String, Object> view() {
    List<Object> r = new ArrayList<>();
    for (Map<String, Object> q : list) r.add(pub(q));
    return map("t", "asks", "list", r, "on", rule() != null, "quiet", rule() != null && quiet(), "live", (long) d.live.size(), "why", d.deskWhy(), "know", known, "room", rule() == null ? "" : room(rule()));
  }
}
