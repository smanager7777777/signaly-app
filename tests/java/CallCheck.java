import java.util.Arrays;
import java.util.Map;

import ru.signaly.net.SgCalls;
import ru.signaly.net.SgJson;

/** П49 (06, 923; Т81-14…19 а): «вызов» — что звонит у службы Android. Запрос назначающему (call:<персонаж>:…) звонит до
 *  срока или пока не открыли приложение; чужой — не звонит; снятый (on: false) — не звонит; голосование — пока не
 *  проголосовал, только тем, кому оно; открыл приложение — снято и повторно не звонит. */
public class CallCheck {
  static int fails = 0;
  static void ok(boolean c, String what) { System.out.println((c ? "  ✓ " : "  ✗ ") + what); if (!c) fails++; }

  public static void main(String[] a) {
    SgCalls c = new SgCalls();
    c.account("aC");
    long t = 1_000_000;
    ok(c.ringing(t) == null, "вызов: пусто — не звонит");
    c.state("call:aB:task:x", SgJson.map("on", true, "at", t, "until", t + 180000, "title", "НАЗНАЧЬТЕ", "text", "чужое"));
    ok(c.ringing(t) == null, "вызов: чужой запрос — не звонит");
    c.state("call:aC:task:t1", SgJson.map("on", true, "at", t, "until", t + 180000, "title", "НАЗНАЧЬТЕ ИСПОЛНИТЕЛЯ", "text", "Осмотр"));
    SgCalls.Ring r = c.ringing(t + 1000);
    ok(r != null && "НАЗНАЧЬТЕ ИСПОЛНИТЕЛЯ".equals(r.title) && "Осмотр".equals(r.text) && r.until == t + 180000, "вызов: свой запрос — звонит, окно с названием задания");
    ok(c.ringing(t + 180000) == null, "вызов: после срока запроса (решает система) — не звонит");
    c.state("call:aC:task:t1", SgJson.map("on", false, "at", t));
    ok(c.ringing(t + 2000) == null, "вызов: назначено (on: false) — снят");
    c.state("call:aC:task:t2", SgJson.map("on", true, "at", t, "until", t + 180000, "text", "Второе"));
    ok(c.ringing(t + 3000) != null, "вызов: новый запрос — звонит");
    c.opened(t + 4000);
    ok(c.ringing(t + 5000) == null, "вызов: открыл приложение — снят и повторно не звонит");
    // голосование
    c.state("vote", SgJson.map("on", true, "id", "v1-1", "until", t + 60000, "to", Arrays.asList("aA"), "title", "КУДА"));
    ok(c.ringing(t + 6000) == null, "голосование: не мне — не звонит");
    c.state("vote", SgJson.map("on", true, "id", "v1-2", "until", t + 60000, "to", Arrays.asList(), "title", "КУДА"));
    r = c.ringing(t + 6000);
    ok(r != null && "ГОЛОСОВАНИЕ".equals(r.title) && "КУДА".equals(r.text), "голосование: всем — звонит, пока не проголосовал");
    c.state("v:v1-2:aB", 0L);
    ok(c.ringing(t + 6500) != null, "голосование: проголосовал другой — звонит дальше");
    c.state("v:v1-2:aC", 1L);
    ok(c.ringing(t + 7000) == null, "голосование: проголосовал — снят");
    c.state("vote", SgJson.map("on", true, "id", "v1-3", "until", t + 60000, "to", Arrays.asList(), "title", "ЕЩЁ"));
    ok(c.ringing(t + 61000) == null, "голосование: время вышло — не звонит");
    c.state("vote", SgJson.map("on", false, "id", "v1-3"));
    ok(c.ringing(t + 8000) == null, "голосование закрыто — не звонит");
    // В1 (06, 351, 929): авторежим и Рекреация — не звонит; отдых кончился раньше срока — звонит
    c.state("call:aC:task:t3", SgJson.map("on", true, "at", t, "until", t + 180000, "text", "Третье"));
    c.state("auto:aC", true);
    ok(c.ringing(t + 9000) == null && c.wakeAt(t + 9000) == 0, "авторежим — не звонит");
    c.state("auto:aC", false);
    ok(c.ringing(t + 9000) != null, "авторежим снят — звонит");
    c.state("auto:aC", SgJson.map("on", true, "at", t));
    ok(c.ringing(t + 9000) == null, "авторежим включился сам — не звонит");
    c.state("auto:aC", null);
    c.state("relax:aC", SgJson.map("until", t + 60000, "ch", 1));
    ok(c.ringing(t + 9000) == null && c.wakeAt(t + 9000) == t + 60000, "Рекреация — не звонит, проверить в конце отдыха");
    ok(c.ringing(t + 60000) != null && c.wakeAt(t + 60000) == 0, "отдых кончился раньше срока — звонит");
    c.state("relax:aB", SgJson.map("until", t + 200000));
    ok(c.ringing(t + 60000) != null, "отдыхает другой — звонит");
    // В2 (06, 876): вызов с отложенным началом — запрос, который придёт позже
    c.state("call:aC:task:t3", null);
    c.state("relax:aC", null);
    c.state("call:aC:slogan:s1", SgJson.map("on", true, "at", t, "from", t + 90000, "until", 0L, "title", "ЗАПРОС"));
    ok(c.ringing(t + 80000) == null && c.wakeAt(t + 80000) == t + 90000, "вызов на потом: до срока молчит, проверить в срок");
    c.opened(t + 80000);
    r = c.ringing(t + 90000);
    ok(r != null && "ЗАПРОС".equals(r.title) && r.until == 0, "вызов на потом: в срок звонит, открытие раньше его не сняло");
    c.state("relax:aC", SgJson.map("until", t + 100000));
    ok(c.ringing(t + 95000) == null && c.wakeAt(t + 95000) == t + 100000, "вызов на потом: в Рекреации молчит до конца отдыха");
    c.state("relax:aC", null);
    c.opened(t + 101000);
    ok(c.ringing(t + 102000) == null && c.wakeAt(t + 102000) == 0, "вызов на потом: открыл приложение — снят");
    c.state("call:aC:slogan:s1", null);
    // welcome — всё состояние сразу
    Map<String, Object> st = SgJson.map("call:aC:task:t9", SgJson.map("on", true, "at", t, "until", t + 9000, "text", "Девять"),
      "vote", SgJson.map("on", true, "id", "v2", "until", t + 9000));
    c.welcome(st);
    r = c.ringing(t + 100);
    ok(r != null && "call:aC:task:t9".equals(r.key), "welcome: запрос из состояния — звонит первым");
    c.account("aA");
    r = c.ringing(t + 100);
    ok(r != null && "vote:v2".equals(r.key), "другой персонаж на телефоне — чужой запрос не звонит, голосование всем — звонит");
    System.out.println(fails == 0 ? "CALL OK" : "CALL FAILED " + fails);
    System.exit(fails == 0 ? 0 : 1);
  }
}
