package ru.signaly.net;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** П49 (06, 923; Т81-14…19 а): «вызов» — короткое по времени событие, которое нельзя пропустить с телефоном в кармане.
 *  Телефон вибрирует без остановки (без звука), пока игрок не откроет приложение, но не дольше срока события.
 *  Что зовёт (состояние центра, его видит служба и с погашенным экраном):
 *  - call:<персонаж>:<источник> = {on, at, until, title, text} — запрос назначающему (К6-б; пишут телефоны в сети);
 *  - vote = {on, id, until, to, title} — голосование с таймером, пока этот персонаж не проголосовал (v:<id>:<персонаж>).
 *  В1 (06, 351, 929): персонаж в авторежиме (auto:) или отдыхает в Рекреации (relax:) — не звонит; отдых кончился раньше срока —
 *  зазвонит (wakeAt — когда проверить снова).
 *  В2 (06, 876; Т81-14 а): у вызова может быть from — «звонить с этого времени» (запрос «Лозунга дня»: ставится заранее, пока
 *  приложение открыто; until 0 — пока не откроют). До срока не звонит и открытием приложения не снимается.
 *  Открыл приложение — вызовы, что звонили, сняты (acked), повторно не звонят. Логика без Android — проверка CallCheck. */
public final class SgCalls {
  /** Что показывать и до какого времени звонить. */
  public static final class Ring {
    public final String key, title, text;
    public final long until;
    Ring(String key, String title, String text, long until) { this.key = key; this.title = title; this.text = text; this.until = until; }
  }

  final Map<String, Map<String, Object>> calls = new LinkedHashMap<>();
  final Set<String> voted = new HashSet<>();
  final Set<String> acked = new HashSet<>();
  Map<String, Object> vote;
  String acc;
  boolean auto;
  long restUntil;
  String voteTitle = "ГОЛОСОВАНИЕ";

  public synchronized void account(String a) {
    if (a == null ? acc == null : a.equals(acc)) return;
    acc = a;
    calls.clear();
    voted.clear();
    acked.clear();
    auto = false;
    restUntil = 0;
  }

  public synchronized void voteTitle(String t) { if (t != null && !t.isEmpty()) voteTitle = t; }

  /** Изменение состояния центра: true — могло поменять, звонить ли. */
  public synchronized boolean state(String key, Object value) {
    if (key == null) return false;
    if ("vote".equals(key)) { vote = SgJson.m(value); return true; }
    if (acc == null) return false;
    if (key.startsWith("v:") && key.endsWith(":" + acc)) { voted.add(key.substring(2, key.length() - acc.length() - 1)); return true; }
    if (key.equals("auto:" + acc)) {
      Map<String, Object> v = SgJson.m(value);
      auto = v != null || Boolean.TRUE.equals(value);
      return true;
    }
    if (key.equals("relax:" + acc)) { restUntil = SgJson.l(SgJson.m(value), "until", 0); return true; }
    if (key.startsWith("call:" + acc + ":")) {
      Map<String, Object> v = SgJson.m(value);
      if (v == null) calls.remove(key); else calls.put(key, v);
      return true;
    }
    return false;
  }

  /** Всё состояние (welcome). */
  public synchronized void welcome(Map<String, Object> st) {
    calls.clear();
    voted.clear();
    vote = null;
    auto = false;
    restUntil = 0;
    if (st == null) return;
    for (Map.Entry<String, Object> e : st.entrySet()) state(e.getKey(), e.getValue());
  }

  /** Приложение открыли — всё, что звонит сейчас, снято. */
  public synchronized void opened(long now) {
    Ring r;
    while ((r = pick(now)) != null) acked.add(r.key);
  }

  /** Что звонит сейчас (null — ничего). now — время центра. */
  public synchronized Ring ringing(long now) { return auto || now < restUntil ? null : pick(now); }

  /** Молчит из-за отдыха, а вызов ещё в силе — когда проверить снова (0 — незачем). */
  public synchronized long wakeAt(long now) {
    if (auto) return 0;
    if (now < restUntil && pick(now) != null) return restUntil;
    long next = 0;
    for (Map.Entry<String, Map<String, Object>> e : calls.entrySet()) {
      long from = SgJson.l(e.getValue(), "from", 0);
      if (from > now && SgJson.b(e.getValue(), "on") && !acked.contains(e.getKey()) && (next == 0 || from < next)) next = from;
    }
    return next;
  }

  Ring pick(long now) {
    for (Map.Entry<String, Map<String, Object>> e : calls.entrySet()) {
      Map<String, Object> v = e.getValue();
      long until = SgJson.l(v, "until", 0);
      if (!SgJson.b(v, "on") || acked.contains(e.getKey()) || (until > 0 && now >= until) || SgJson.l(v, "from", 0) > now) continue;
      String t = SgJson.s(v, "title");
      return new Ring(e.getKey(), t == null || t.isEmpty() ? "СИГНАЛЫ" : t, SgJson.s(v, "text") == null ? "" : SgJson.s(v, "text"), until);
    }
    if (vote != null && SgJson.b(vote, "on") && acc != null) {
      String id = SgJson.s(vote, "id");
      long until = SgJson.l(vote, "until", 0);
      List<Object> to = SgJson.a(vote.get("to"));
      boolean mine = to.isEmpty() || to.contains(acc);
      String key = "vote:" + id;
      if (id != null && mine && !voted.contains(id) && !acked.contains(key) && (until <= 0 || now < until))
        return new Ring(key, voteTitle, SgJson.s(vote, "title") == null ? "" : SgJson.s(vote, "title"), until);
    }
    return null;
  }

  /** Для проверок: снять всё. */
  public synchronized void clear() { calls.clear(); voted.clear(); acked.clear(); vote = null; auto = false; restUntil = 0; }
}
