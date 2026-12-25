package ru.signaly.terminal;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.RouteInfo;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;

import java.io.File;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import ru.signaly.net.SgCalls;
import ru.signaly.net.SgCenter;
import ru.signaly.net.SgJson;
import ru.signaly.net.SgLink;
import ru.signaly.net.SgReplica;
import ru.signaly.net.SgSeen;
import ru.signaly.net.SgVoiceCore;

/** СИГНАЛЫ: служба связи. Держит соединение с центром (и сам центр, если он на этом телефоне)
 *  с погашенным экраном, показывает уведомления в шторке, включает аварийный режим (сирена громче
 *  беззвучного режима — поток будильника, вибрация, фонарик). Состояние — статическое (Core),
 *  служба нужна, чтобы Android не усыплял приложение. */
public class SgNetService extends Service {
  static final String CH_LINK = "sg-link", CH_NOTE = "sg-note", CH_ALARM = "sg-alarm", CH_CALL = "sg-call";
  static final int ID_FG = 7100, ID_ALARM = 7101, ID_CALL = 7102;
  static int noteId = 7200;

  interface Sink {
    void onText(long idx, String text);
    void onStatus(boolean up, String info);
    void onScr(String text);   // ЦУ-2: копия экрана — просьба пульта или ответ ему
  }

  /* ---------- общее состояние ---------- */
  static Context app;
  static SgLink link;
  static SgCenter center;
  /** П17 (Т8-1 А): копия состояния центра на этом телефоне — запасной центр (файл replica.json). */
  static SgReplica replica;
  /** П19: буфер для страницы — номер и доставка под одним замком (порядок не путается между потоками). */
  static final ru.signaly.net.SgInbox inbox = new ru.signaly.net.SgInbox(600);
  static volatile boolean foreground = true;
  static volatile boolean autoMe;   // П54 (06, 351): за этого персонажа играет авторежим — ни шторки, ни сирены
  static volatile Sink sink;
  static { inbox.sink = (idx, text) -> { Sink s = sink; if (s != null) s.onText(idx, text); }; }
  static volatile boolean linkUp;
  static volatile String linkInfo = "";
  static String myAcc;
  /** П23 (П-81): свой номер сотрудника из hello — адрес «num:N». */
  static String myNum;
  /** Что служба уже показала в шторке: повтор старых сообщений после переподключения не всплывает снова. */
  static SgSeen seen;
  /** Время центра − время телефона (из welcome и pong): голос подставляет время центра в действия. */
  static volatile long centerOffset;
  static SgNetService instance;
  static final Handler main = new Handler(Looper.getMainLooper());

  static synchronized void init(Context c) {
    if (app != null) return;
    app = c.getApplicationContext();
    NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
    if (Build.VERSION.SDK_INT >= 26 && nm != null) {
      NotificationChannel a = new NotificationChannel(CH_LINK, "Связь с центром", NotificationManager.IMPORTANCE_LOW);
      a.setShowBadge(false);
      nm.createNotificationChannel(a);
      NotificationChannel b = new NotificationChannel(CH_NOTE, "Сообщения игры", NotificationManager.IMPORTANCE_HIGH);
      b.enableVibration(true);
      nm.createNotificationChannel(b);
      NotificationChannel c2 = new NotificationChannel(CH_ALARM, "Аварийный режим", NotificationManager.IMPORTANCE_HIGH);
      c2.setSound(null, null);
      c2.enableVibration(false);
      nm.createNotificationChannel(c2);
      // П49 (06, 923): «вызов» — окно как входящий звонок; вибрацию ведёт служба сама (звука нет — Т81-15 а)
      NotificationChannel c3 = new NotificationChannel(CH_CALL, "Вызов", NotificationManager.IMPORTANCE_HIGH);
      c3.setSound(null, null);
      c3.enableVibration(false);
      c3.setBypassDnd(true);
      nm.createNotificationChannel(c3);
    }
    SharedPreferences sp = prefs();
    seen = new SgSeen(sp.getString("seen-epoch", null), sp.getLong("seen-seq", 0),
      (ep, sq) -> prefs().edit().putString("seen-epoch", ep).putLong("seen-seq", sq).apply());
    SgVoice.init(app);
    replica = new SgReplica(new File(app.getFilesDir(), "replica.json"));
    replica.autoSave();
    SgPhone.init(app);
    SgCam.init(app);   // П26 (06, 156)
  }

  static SharedPreferences prefs() { return app.getSharedPreferences("sg-net", Context.MODE_PRIVATE); }

  /* ---------- связь ---------- */
  static synchronized void connect(String url, String hello) {
    prefs().edit().putString("url", url).putString("hello", hello).apply();
    readAcc(hello);
    if (link == null) {
      link = new SgLink(new SgLink.Listener() {
        public void onText(String text) { received(text); }
        public void onStatus(boolean up, String info) {
          linkUp = up;
          if (up) linkFails = 0; else linkFails++;
          linkInfo = info;
          Sink s = sink;
          if (s != null) s.onStatus(up, info);
          refreshForeground();
        }
      });
      link.prep = SgNetService::prepSocket;
      link.alt = SgNetService::gatewayUrl;
      link.finder = SgNetService::findList;
      link.replica = replica;
      link.repWant = () -> center == null;   // телефон сам центр — копия не нужна
      watchWifi();
    }
    link.start(url, hello);
    ensureService();
    main.removeCallbacks(statTick);
    main.postDelayed(statTick, 4000);
  }

  /* ---------- П26 (06, 156): камера жертвы — раз в секунду, пока есть сеансы с камерой ---------- */
  static final Runnable camTick = new Runnable() {
    @Override public void run() {
      main.removeCallbacks(this);
      SgVoiceCore c = SgVoice.core;
      boolean any = c != null && !c.spyVideo().isEmpty();
      try { SgCam.tick(); } catch (RuntimeException ignored) { /* камера */ }
      if (any || SgCam.open || SgCam.opening) main.postDelayed(this, 1000);
    }
  };
  static void camKick() { main.removeCallbacks(camTick); main.post(camTick); }

  /* ---------- П16: пульт «ТЕЛЕФОНЫ» — раз в минуту заряд, голос, версия приложения (служба шлёт и в фоне) ---------- */
  static final Runnable statTick = SgNetService::sendStat;
  static void sendStat() {
    main.removeCallbacks(statTick);
    if (link == null || app == null) return;
    try {
      Map<String, Object> bat = null;
      android.os.BatteryManager bm = (android.os.BatteryManager) app.getSystemService(Context.BATTERY_SERVICE);
      if (bm != null) bat = SgJson.map("l", (long) bm.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY), "c", bm.isCharging());
      String apk = "";
      try { apk = app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName; } catch (Exception ignored) { /* нет */ }
      Map<String, Object> v = SgJson.map("mode", SgVoice.mode, "on", SgVoice.listening, "err", SgVoice.errText, "free", SgVoice.core != null && SgVoice.core.free);
      if (SgVoice.core != null && SgVoice.core.heardAt > 0) { v.put("last", SgVoice.core.lastText); v.put("what", SgVoice.core.lastWhat); v.put("at", SgVoice.core.heardAt); }
      Map<String, Object> st = SgJson.map("t", "stat", "bat", bat, "voice", v, "apk", apk);
      if (SgPhone.core != null && SgPhone.core.needsMotion()) st.put("hands", SgPhone.core.handsStat(SgPhone.core.now()));   // П26 (Т37-6 А)
      if (link.connected()) send(SgJson.str(st));
    } catch (RuntimeException ignored) { /* не страшно */ }
    main.postDelayed(statTick, 60000);
  }

  /* ---------- сеть Wi-Fi напрямую ----------
     Если Wi-Fi без интернета, Android шлёт всё через мобильные данные; VPN забирает и адреса 192.168…
     Привязываем сокет к сети Wi-Fi, в подсети которой лежит адрес центра. VPN, не разрешающий обход,
     привязку запрещает — тогда остаётся путь по умолчанию, а на экране — совет выключить VPN. */
  static volatile String bindNote = "";
  static volatile int linkFails;

  static void prepSocket(Socket s, String host) {
    String note = "";
    try {
      InetAddress t = InetAddress.getByName(host);
      if (t.isLoopbackAddress() || Build.VERSION.SDK_INT < 23) { bindNote = "local"; return; }
      Network n = wifiFor(t);
      if (n == null) note = "nowifi";
      else {
        try { n.bindSocket(s); note = "wifi"; } catch (Exception e) { note = "blocked"; }
      }
    } catch (Exception e) { note = "?"; }
    bindNote = note;
  }

  /** Запасной адрес центра — шлюз сети Wi-Fi (П-38: центр — телефон мастера с точкой доступа,
   *  после перезапуска точки её адрес может смениться, а шлюзом она остаётся). */
  static String gatewayUrl(String url) {
    try {
      String host = SgLink.hostOf(url);
      if (host == null) return null;
      InetAddress h = InetAddress.getByName(host);
      if (h.isLoopbackAddress()) return null;
      int port = SgCenter.PORT;
      int col = url.lastIndexOf(':');
      if (col > 5) try { port = Integer.parseInt(url.substring(col + 1).replaceAll("/.*", "")); } catch (NumberFormatException ignored) { /* по умолчанию */ }
      ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
      if (cm == null) return null;
      for (Network n : cm.getAllNetworks()) {
        NetworkCapabilities nc = cm.getNetworkCapabilities(n);
        if (nc == null || nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN) || !nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue;
        LinkProperties lp = cm.getLinkProperties(n);
        if (lp == null) continue;
        for (RouteInfo r : lp.getRoutes()) {
          InetAddress g = r.getGateway();
          if (r.isDefaultRoute() && g instanceof Inet4Address && !g.isAnyLocalAddress()) return "ws://" + g.getHostAddress() + ":" + port;
        }
      }
    } catch (Exception ignored) { /* нет сети */ }
    return null;
  }

  /** П-62: где искать центр без адреса. Первым — шлюз каждой сети Wi-Fi (центр — телефон мастера с точкой
   *  доступа, он же шлюз), затем вся подсеть /24 этих сетей, затем адреса по умолчанию (SgLink.subnetUrls). */
  static List<String> findList() {
    List<String> out = new ArrayList<>();
    int port = SgCenter.PORT;
    try {
      ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
      if (cm != null) {
        List<String> nets = new ArrayList<>();
        for (Network n : cm.getAllNetworks()) {
          NetworkCapabilities nc = cm.getNetworkCapabilities(n);
          if (nc == null || nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN) || !nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue;
          LinkProperties lp = cm.getLinkProperties(n);
          if (lp == null) continue;
          for (RouteInfo r : lp.getRoutes()) {
            InetAddress g = r.getGateway();
            if (r.isDefaultRoute() && g instanceof Inet4Address && !g.isAnyLocalAddress()) out.add("ws://" + g.getHostAddress() + ":" + port);
          }
          for (LinkAddress la : lp.getLinkAddresses()) {
            InetAddress a = la.getAddress();
            if (!(a instanceof Inet4Address)) continue;
            byte[] b = a.getAddress();
            String pre = (b[0] & 255) + "." + (b[1] & 255) + "." + (b[2] & 255) + ".";
            int me = b[3] & 255;
            for (int i = 1; i < 255; i++) if (i != me) nets.add("ws://" + pre + i + ":" + port);
          }
        }
        out.addAll(nets);
      }
    } catch (Exception ignored) { /* нет сети */ }
    out.addAll(SgLink.subnetUrls(port));
    return out;
  }

  /** Сеть Wi-Fi появилась или пропала — переподключиться сразу (П-38: точку доступа выключили и включили). */
  static boolean watching;
  static void watchWifi() {
    if (watching || Build.VERSION.SDK_INT < 24) return;
    try {
      ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
      if (cm == null) return;
      cm.registerNetworkCallback(new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(),
        new ConnectivityManager.NetworkCallback() {
          @Override public void onAvailable(Network n) { main.postDelayed(() -> kick(true), 1500); }
          @Override public void onLost(Network n) { kick(true); }
        });
      watching = true;
    } catch (Exception ignored) { /* нет разрешения */ }
  }

  static void kick(boolean drop) {
    SgLink l = link;
    if (l == null) return;
    try {
      String host = SgLink.hostOf(l.cur != null ? l.cur : l.url());
      if (host != null && !SgLink.AUTO.equals(host) && InetAddress.getByName(host).isLoopbackAddress()) drop = false;   // центр на этом телефоне
    } catch (Exception ignored) { /* имя не разобрать */ }
    final boolean d = drop;
    new Thread(() -> l.kick(d), "sg-kick").start();
  }

  /** Сеть Wi-Fi (не VPN), в подсети которой лежит адрес. */
  static Network wifiFor(InetAddress t) {
    ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
    if (cm == null) return null;
    for (Network n : cm.getAllNetworks()) {
      NetworkCapabilities nc = cm.getNetworkCapabilities(n);
      if (nc == null || nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN) || !nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue;
      LinkProperties lp = cm.getLinkProperties(n);
      if (lp == null) continue;
      for (LinkAddress la : lp.getLinkAddresses()) {
        if (la.getAddress() instanceof Inet4Address && SgLink.sameNet(la.getAddress(), t, la.getPrefixLength())) return n;
      }
    }
    return null;
  }

  /** Включён ли VPN на телефоне. */
  static boolean vpnOn() {
    try {
      ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
      if (cm == null) return false;
      for (Network n : cm.getAllNetworks()) {
        NetworkCapabilities nc = cm.getNetworkCapabilities(n);
        if (nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return true;
      }
    } catch (Exception ignored) { /* нет доступа */ }
    return false;
  }

  /** Есть ли подключение к Wi-Fi. */
  static boolean wifiOn() {
    try {
      ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
      if (cm == null) return false;
      for (Network n : cm.getAllNetworks()) {
        NetworkCapabilities nc = cm.getNetworkCapabilities(n);
        if (nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return true;
      }
    } catch (Exception ignored) { /* нет доступа */ }
    return false;
  }

  static void readAcc(String hello) {
    try {
      Map<String, Object> h = SgJson.obj(hello);
      myAcc = SgJson.s(h, "acc");
      calls.account(myAcc);
      String n = SgJson.s(h, "num");
      myNum = n == null || n.isEmpty() ? null : n;
    } catch (RuntimeException e) { myAcc = null; myNum = null; }
  }

  static synchronized void setHello(String hello) {
    prefs().edit().putString("hello", hello).apply();
    readAcc(hello);
    if (link != null) link.setHello(hello);
  }

  static synchronized void disconnect() {
    prefs().edit().remove("url").apply();
    if (link != null) link.stop();
    link = null;
    linkUp = false;
    stopIfIdle();
  }

  /** Отправка в сокет — не в главном потоке: Android запрещает там сеть (NetworkOnMainThreadException).
   *  П18: приложение падало при разблокировке и встряхивании — правила телефона (SgPhone) и «stat» шли из главного потока. */
  static final java.util.concurrent.ExecutorService sender = java.util.concurrent.Executors.newSingleThreadExecutor();
  static void send(String text) {
    SgLink l = link;
    if (l == null) return;
    if (Looper.myLooper() == Looper.getMainLooper()) sender.execute(() -> l.send(text));
    else l.send(text);
  }

  static void received(String text) {
    // П17: пачки копии разбирает SgLink (SgReplica) — странице они не нужны и не должны вытеснять сообщения из буфера
    if (text.startsWith("{\"t\":\"rep\"")) return;
    // ЦУ-2: копии экранов — мимо буфера (не вытеснять игру); приложение свёрнуто или экран погашен — пульту сразу «погашен»
    if (SgLink.scr(text)) {
      Sink s = sink;
      if (foreground && s != null) s.onScr(text);
      else { String off = SgLink.scrOff(text); if (off != null) send(off); }
      return;
    }
    inbox.add(text);
    try { react(SgJson.obj(text)); } catch (RuntimeException ignored) { /* не JSON */ }
  }

  static List<String> drain(long from, long[] next) {
    return inbox.drain(from, next);
  }

  /** П13: общие переменные из состояния центра («var:имя») — для «{{имя}}» в уведомлениях шторки. */
  static final Map<String, Object> vars = new java.util.concurrent.ConcurrentHashMap<>();

  /** Что служба делает сама, даже когда приложение спит: шторка и авария. */
  static void react(Map<String, Object> o) {
    String t = SgJson.s(o, "t");
    if ("welcome".equals(t) || "pong".equals(t)) {
      long now = SgJson.l(o, "now", 0);
      if (now > 0) centerOffset = now - System.currentTimeMillis();
    }
    if ("claimed".equals(t) && SgVoice.core != null && SgVoice.core.claimed(o)) return;   // ответ на фразу голосом
    if (seen != null && !seen.fresh(o)) return;   // это сообщение служба уже показывала (повтор после переподключения)
    if ("msg".equals(t)) {
      if (!toMe(SgJson.a(o.get("to")))) return;
      Map<String, Object> body = SgJson.m(o.get("body"));
      Map<String, Object> from = SgJson.m(o.get("from"));
      String kind = SgJson.s(o, "kind");
      if (autoMe) return;
      if (SgJson.b(body, "hands") && !SgPhone.inHands()) return;   // П25 (06, 149): «тем, у кого в руках»
      if ("notify".equals(kind)) {
        note(SgCenter.fillVars(SgJson.s(body, "title"), vars), SgCenter.fillVars(SgJson.s(body, "text"), vars));
      } else if ("chat".equals(kind) && !foreground) {
        if (myAcc != null && myAcc.equals(SgJson.s(from, "acc"))) return;
        String who = SgJson.s(from, "name");
        Map<String, Object> as = body == null ? null : SgJson.m(body.get("as"));
        if (SgJson.b(body, "sys") || ("master".equals(SgJson.s(from, "role")) && as == null)) who = "СИСТЕМА";
        else if (as != null && "master".equals(SgJson.s(from, "role"))) who = SgJson.s(as, "name");
        if (SgJson.b(from, "anon") || SgJson.b(body, "anon")) who = null;
        note("СВЯЗЬ" + (who != null ? ": " + who : ""), SgJson.b(body, "photo") ? "[снимок]" : SgJson.s(body, "text"));
      } else if (("open".equals(kind) || "signed".equals(kind)) && !foreground) {
        note("НОВЫЕ ДАННЫЕ", SgJson.s(body, "title"));
      }
    } else if ("state".equals(t)) {
      if (calls.state(SgJson.s(o, "key"), o.get("value"))) callUpdate();   // П49 (923): вызов
      if (myAcc != null && ("auto:" + myAcc).equals(SgJson.s(o, "key"))) { autoMe = isAuto(o.get("value")); alarmPick(); }
      if ("alarm".equals(SgJson.s(o, "key"))) { alarmAll = SgJson.m(o.get("value")); alarmPick(); }
      // П20 (Т20-3 А): авария одному телефону — состояние центра «alarm@<персонаж>»; своя перебивает общую
      if (myAcc != null && ("alarm@" + myAcc).equals(SgJson.s(o, "key"))) { alarmMine = SgJson.m(o.get("value")); alarmPick(); }
      if ("probe".equals(SgJson.s(o, "key"))) SgVoice.probe(SgJson.m(o.get("value")));   // П16: проба голоса с пульта
      String k = SgJson.s(o, "key");
      if (k != null && k.startsWith("spy:") && myAcc != null) { SgVoice.spy(myAcc, k, SgJson.m(o.get("value")), null); camKick(); }   // П25: шпионаж текстом; П26: и камера
      if (k != null && k.startsWith("var:")) { if (o.get("value") == null) vars.remove(k); else vars.put(k, o.get("value")); }
    } else if ("welcome".equals(t)) {
      Map<String, Object> st = SgJson.m(o.get("state"));
      vars.clear();
      if (st != null) for (Map.Entry<String, Object> e : st.entrySet()) if (e.getKey().startsWith("var:")) vars.put(e.getKey(), e.getValue());
      autoMe = st != null && myAcc != null && isAuto(st.get("auto:" + myAcc));
      alarmAll = st == null ? null : SgJson.m(st.get("alarm"));
      alarmMine = st == null || myAcc == null ? null : SgJson.m(st.get("alarm@" + myAcc));
      alarmPick();
      calls.welcome(st);   // П49 (923)
      callUpdate();
      SgVoice.probe(st == null ? null : SgJson.m(st.get("probe")));
      if (myAcc != null) { SgVoice.spy(myAcc, null, null, st == null ? new java.util.HashMap<String, Object>() : st); camKick(); }   // П25; П26 — камера
      main.postDelayed(SgNetService::sendStat, 1500);
    }
  }

  static boolean isAuto(Object v) { return v != null && !Boolean.FALSE.equals(v); }

  static boolean toMe(List<Object> to) {
    for (Object x : to) {
      String s = String.valueOf(x);
      if (s.equals("all") || (myAcc != null && s.equals("acc:" + myAcc))) return true;
      if (myNum != null && s.equals("num:" + myNum)) return true;
    }
    return false;
  }

  static void note(String title, String text) {
    if (app == null) return;
    Intent i = new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
    PendingIntent pi = PendingIntent.getActivity(app, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    Notification n = new NotificationCompat.Builder(app, CH_NOTE)
      .setSmallIcon(R.drawable.ic_stat_sg)
      .setContentTitle(title == null ? "СИГНАЛЫ" : title)
      .setContentText(text == null ? "" : text)
      .setStyle(new NotificationCompat.BigTextStyle().bigText(text == null ? "" : text))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setAutoCancel(true)
      .setContentIntent(pi)
      .build();
    try {
      NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) nm.notify(noteId++, n);
    } catch (SecurityException ignored) { /* нет разрешения на уведомления */ }
  }

  /* ---------- центр на этом телефоне ---------- */
  static synchronized String startCenter() {
    if (center != null) return null;
    try {
      SgCenter c = new SgCenter(new File(app.getFilesDir(), "center.json"));
      c.listener = online -> refreshForeground();
      c.staleListener = g -> main.post(() -> onStale(g));
      c.start(SgCenter.PORT);
      center = c;
      prefs().edit().putBoolean("center", true).apply();
      ensureService();
      return null;
    } catch (Exception e) {
      return String.valueOf(e.getMessage());
    }
  }

  /** П17: этот центр уступил — игру ведёт центр, поднятый из копии на другом телефоне. */
  static void onStale(long gen) {
    stopCenter();
    note("ЦЕНТР УСТУПИЛ", "Игру уже ведёт другой центр (поднят из копии на другом телефоне). Этот телефон подключится к нему сам.");
    SgLink l = link;
    if (l != null) l.kick(true);
  }

  /** П17: «Поднять центр отсюда» — центр на этом телефоне из копии (или из файла data). null — получилось, иначе причина. */
  static synchronized String takeover(String data) {
    if (center != null) return "центр уже работает на этом телефоне";
    SgLink l = link;
    if (l != null && l.connected() && data == null) return "этот телефон на связи с центром — второй центр поднимать нельзя";
    try {
      Map<String, Object> snap = data != null ? SgJson.obj(data) : replica == null ? null : replica.snapshot();
      if (snap == null || SgJson.s(snap, "epoch") == null) return "на этом телефоне нет копии игры";
      Map<String, Object> d = SgCenter.forTakeover(snap);
      if (l != null && l.gen >= SgJson.l(d, "gen", 0)) d.put("gen", l.gen + 1);
      SgCenter.writeFile(new File(app.getFilesDir(), "center.json"), d);
    } catch (Exception e) { return "копия не читается: " + e.getMessage(); }
    return startCenter();
  }

  /** П17: сохранить текст в «Загрузки» (выгрузка состояния). Возвращает, куда записано. */
  static String saveFile(String name, String text) throws java.io.IOException {
    byte[] b = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
    if (Build.VERSION.SDK_INT >= 29) {
      android.content.ContentValues cv = new android.content.ContentValues();
      cv.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
      cv.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json");
      cv.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS);
      android.net.Uri uri = app.getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
      if (uri == null) throw new java.io.IOException("нет доступа к «Загрузкам»");
      try (java.io.OutputStream o = app.getContentResolver().openOutputStream(uri)) {
        if (o == null) throw new java.io.IOException("нет доступа к «Загрузкам»");
        o.write(b);
      }
      return "Загрузки/" + name;
    }
    File dir = app.getExternalFilesDir(null);
    if (dir == null) dir = app.getFilesDir();
    File f = new File(dir, name);
    try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(b); }
    return f.getAbsolutePath();
  }

  static synchronized void stopCenter() {
    prefs().edit().putBoolean("center", false).apply();
    if (center != null) center.stop();
    center = null;
    stopIfIdle();
  }

  static List<String> addresses() {
    List<String> wifi = new ArrayList<>(), other = new ArrayList<>();
    try {
      for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        if (!ni.isUp() || ni.isLoopback()) continue;
        String name = ni.getName();
        for (InetAddress a : Collections.list(ni.getInetAddresses())) {
          if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
          String ip = a.getHostAddress();
          if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("softap")) wifi.add(ip);
          else if (!name.startsWith("rmnet") && !name.startsWith("ccmni") && !name.startsWith("tun")) other.add(ip);
        }
      }
    } catch (Exception ignored) { /* нет сети */ }
    wifi.addAll(other);
    return wifi;
  }

  /* ---------- П49 (06, 923; Т81-14…19 а): «вызов» ----------
     Короткое по времени событие (запрос назначающему, голосование): телефон вибрирует без остановки и без звука, окно на
     весь экран как входящий звонок, пока игрок не откроет приложение, но не дольше срока события; вибрация — как у
     будильника (идёт и при «Не беспокоить», если Android пускает будильники). Что звонит — SgCalls (проверка CallCheck). */
  static final SgCalls calls = new SgCalls();
  static String callKey;
  static final Runnable callTick = SgNetService::callUpdate;

  static long centerNow() { return System.currentTimeMillis() + centerOffset; }

  static void callUpdate() {
    if (app == null) return;
    main.post(() -> {
      main.removeCallbacks(callTick);
      SgCalls.Ring r = calls.ringing(centerNow());
      if (r != null && foreground) { calls.opened(centerNow()); r = calls.ringing(centerNow()); }
      if (r == null) {
        if (callKey != null) callOff();
        long wake = calls.wakeAt(centerNow());   // В1 (929): отдых кончится — проверить снова
        if (wake > 0) main.postDelayed(callTick, Math.max(500, Math.min(60000, wake - centerNow() + 100)));
        return;
      }
      if (!r.key.equals(callKey)) callOn(r);
      long left = r.until > 0 ? r.until - centerNow() : 5000;
      main.postDelayed(callTick, Math.max(500, Math.min(5000, left + 50)));
    });
  }

  /** Приложение открыли (handleOnResume) — всё, что звонило, снято. */
  static void callOpened() {
    calls.opened(centerNow());
    callUpdate();
  }

  static void callOn(SgCalls.Ring r) {
    callOff();
    callKey = r.key;
    Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
    long[] pat = { 0, 900, 500, 900, 1400 };
    if (v != null && alarmKey == null) {   // под аварией — её вибрация
      if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pat, 0),
        new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
      else v.vibrate(pat, 0);
    }
    Intent i = new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("sg-call", true);
    PendingIntent pi = PendingIntent.getActivity(app, 3, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    NotificationCompat.Builder b = new NotificationCompat.Builder(app, CH_CALL)
      .setSmallIcon(R.drawable.ic_stat_sg)
      .setContentTitle(r.title)
      .setContentText(r.text)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setOngoing(true)
      .setContentIntent(pi)
      .setFullScreenIntent(pi, true);
    try {
      NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) nm.notify(ID_CALL, b.build());
    } catch (SecurityException ignored) { /* нет разрешения */ }
  }

  static void callOff() {
    callKey = null;
    if (alarmKey == null) {   // аварийный режим ведёт свою вибрацию
      Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
      if (v != null) v.cancel();
    }
    NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm != null) nm.cancel(ID_CALL);
  }

  /* ---------- аварийный режим ---------- */
  static AudioTrack siren;
  static long sirenSec = 10;   // П67 (06, 192): сирена на телефоне — столько секунд (0 — пока авария)
  static int savedVolume = -1;
  static boolean torchOn, torchRun;
  static String torchId;
  static String alarmKey;
  static Map<String, Object> alarmAll, alarmMine;
  static void alarmPick() { alarmState(autoMe ? null : alarmMine != null && SgJson.b(alarmMine, "on") ? alarmMine : alarmAll); }

  static void alarmState(Map<String, Object> v) {
    boolean on = v != null && SgJson.b(v, "on");
    String key = on ? SgJson.s(v, "id") + ":" + SgJson.s(v, "at") : null;
    if (on && key.equals(alarmKey)) return;
    if (!on && alarmKey == null) return;
    alarmKey = key;
    sirenSec = on && v.containsKey("sirenSec") ? SgJson.l(v, "sirenSec", 10) : 10;
    if (on) main.post(() -> alarmOn(!v.containsKey("siren") || SgJson.b(v, "siren"), !v.containsKey("vibrate") || SgJson.b(v, "vibrate"),
      !v.containsKey("torch") || SgJson.b(v, "torch"), SgJson.s(v, "title"), SgJson.s(v, "text"), !v.containsKey("full") || SgJson.b(v, "full")));
    else main.post(SgNetService::alarmOff);
  }

  static void alarmOn(boolean snd, boolean vib, boolean torch, String title, String text, boolean full) {
    alarmOff();
    loudOff();
    if (snd) startSiren();
    if (vib) {
      Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
      long[] pat = { 0, 700, 300, 700, 300 };
      if (v != null) {
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pat, 0));
        else v.vibrate(pat, 0);
      }
    }
    if (torch) startTorch();
    Intent i = new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("sg-alarm", true);
    PendingIntent pi = PendingIntent.getActivity(app, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    NotificationCompat.Builder b = new NotificationCompat.Builder(app, CH_ALARM)
      .setSmallIcon(R.drawable.ic_stat_sg)
      .setContentTitle(title == null || title.isEmpty() ? "АВАРИЙНЫЙ РЕЖИМ" : title)
      .setContentText(text == null ? "" : text)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setOngoing(true)
      .setContentIntent(pi);
    if (full) b.setFullScreenIntent(pi, true);
    try {
      NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) nm.notify(ID_ALARM, b.build());
    } catch (SecurityException ignored) { /* нет разрешения */ }
  }

  static void alarmOff() {
    if (siren != null) {
      try { siren.stop(); } catch (IllegalStateException ignored) { /* уже */ }
      siren.release();
      siren = null;
    }
    if (savedVolume >= 0) {
      AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
      try { if (am != null) am.setStreamVolume(AudioManager.STREAM_ALARM, savedVolume, 0); } catch (SecurityException ignored) { /* режим «не беспокоить» */ }
      savedVolume = -1;
    }
    Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
    if (v != null) v.cancel();
    torchRun = false;
    setTorch(false);
    NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm != null) nm.cancel(ID_ALARM);
    if (callKey != null) { callKey = null; callUpdate(); }   // П49: вызов шёл под аварией — его вибрация снова
  }

  static void startSiren() {
    int rate = 22050;
    int frames = rate * 2;
    short[] pcm = new short[frames];
    double ph = 0;
    for (int k = 0; k < frames; k++) {
      double x = (double) k / frames;               // 0…1 за 2 секунды: вверх и вниз
      double f = 650 + 750 * (x < 0.5 ? x * 2 : (1 - x) * 2);
      ph += 2 * Math.PI * f / rate;
      double s = Math.sin(ph) + 0.3 * Math.sin(3 * ph);
      pcm[k] = (short) (s / 1.3 * 30000);
    }
    AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
    if (am != null) {
      try {
        savedVolume = am.getStreamVolume(AudioManager.STREAM_ALARM);
        am.setStreamVolume(AudioManager.STREAM_ALARM, am.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0);
      } catch (SecurityException e) { savedVolume = -1; }
    }
    AudioTrack tr = new AudioTrack(
      new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      new AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
      frames * 2, AudioTrack.MODE_STATIC, AudioManager.AUDIO_SESSION_ID_GENERATE);
    tr.write(pcm, 0, frames);
    tr.setLoopPoints(0, frames, -1);
    toSpeaker(am, tr);
    tr.play();
    siren = tr;
    if (sirenSec > 0) main.postDelayed(() -> { if (siren == tr) try { tr.pause(); } catch (IllegalStateException ignored) { /* уже */ } }, sirenSec * 1000);
  }

  /** П40 (06, 540 (2)): громкие сигналы — из динамика телефона, а не в наушники (если Android позволяет выбрать устройство). */
  static void toSpeaker(AudioManager am, AudioTrack tr) {
    if (am == null) return;
    try {
      for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { tr.setPreferredDevice(d); return; }
      }
    } catch (RuntimeException ignored) { /* как получится */ }
  }

  /** В2 (06, 880): есть ли наушник — провод, USB, Bluetooth: любой выход, кроме встроенных и служебных. Узнать нельзя — считаем, что есть. */
  static boolean headset() {
    AudioManager am = app == null ? null : (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
    if (am == null) return true;
    try {
      for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
        int t = d.getType();
        // 1 разговорный динамик, 2 динамик, 14 и 16 радио, 17 ТВ, 18 телефония, 20 сеть, 24 динамик (безопасный), 25 запись экрана
        if (t != 0 && t != 1 && t != 2 && t != 14 && t != 16 && t != 17 && t != 18 && t != 20 && t != 24 && t != 25) return true;
      }
      return false;
    } catch (RuntimeException e) { return true; }
  }

  static AudioTrack loudTr;
  static int loudSaved = -1;
  static final Runnable loudEnd = SgNetService::loudOff;
  /** П40 (06, 540 (2)): короткий громкий сигнал (провал взлома) — на максимуме громкости тревог, из динамика. */
  static void loud(String kind) { loud(kind, null, 22050); }
  /** П41 (Т61-3 в): свой звук (pcm, 16 бит моно) — так же громко и из динамика; без него — встроенный сигнал. */
  static void loud(String kind, short[] own, int ownRate) {
    if (app == null) return;
    if (siren != null) return;   // идёт авария — и так громко
    boolean has = own != null && own.length > 0 && ownRate >= 8000 && ownRate <= 48000;
    int rate = has ? ownRate : 22050;
    int frames = has ? own.length : rate * 45 / 100;
    short[] pcm = has ? own : new short[frames];
    double ph = 0;
    for (int k = 0; !has && k < frames; k++) {
      double x = (double) k / frames;
      double f = 360 - 120 * x;                        // вниз, как «ошибка», но громко
      ph += 2 * Math.PI * f / rate;
      double s = (ph / Math.PI % 2) - 1;                // пила
      double env = x < 0.05 ? x / 0.05 : x > 0.85 ? (1 - x) / 0.15 : 1;
      pcm[k] = (short) (s * env * 28000);
    }
    AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
    if (am != null && loudSaved < 0) {
      try {
        loudSaved = am.getStreamVolume(AudioManager.STREAM_ALARM);
        am.setStreamVolume(AudioManager.STREAM_ALARM, am.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0);
      } catch (SecurityException e) { loudSaved = -1; }
    }
    if (loudTr != null) { try { loudTr.stop(); } catch (IllegalStateException ignored) { /* уже */ } loudTr.release(); loudTr = null; }
    try {
      AudioTrack tr = new AudioTrack(
        new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
        new AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
        frames * 2, AudioTrack.MODE_STATIC, AudioManager.AUDIO_SESSION_ID_GENERATE);
      tr.write(pcm, 0, frames);
      toSpeaker(am, tr);
      tr.play();
      loudTr = tr;
    } catch (RuntimeException ignored) { /* без звука */ }
    main.removeCallbacks(loudEnd);
    main.postDelayed(loudEnd, Math.max(1500, (long) frames * 1000 / rate + 500));   // серия сигналов идёт раз в 0,5 с — громкость вернуть после последнего
  }
  static void loudOff() {
    if (loudTr != null) { try { loudTr.stop(); } catch (IllegalStateException ignored) { /* уже */ } loudTr.release(); loudTr = null; }
    if (loudSaved >= 0 && app != null) {
      AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
      try { if (am != null && siren == null) am.setStreamVolume(AudioManager.STREAM_ALARM, loudSaved, 0); } catch (SecurityException ignored) { /* «не беспокоить» */ }
      loudSaved = -1;
    }
  }

  /** П16: действие «Вспышка» — фонарик мигает count раз (если не идёт авария со своим миганием). */
  static void flash(int count) {
    if (torchRun || app == null) return;
    if (torchId == null) {
      try {
        CameraManager cm = (CameraManager) app.getSystemService(Context.CAMERA_SERVICE);
        if (cm == null) return;
        for (String id : cm.getCameraIdList()) {
          Boolean fl = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
          if (Boolean.TRUE.equals(fl)) { torchId = id; break; }
        }
      } catch (Exception e) { return; }
      if (torchId == null) return;
    }
    final int n = Math.max(1, Math.min(20, count)) * 2;
    for (int k = 0; k < n; k++) {
      final boolean on = k % 2 == 0;
      main.postDelayed(() -> { if (!torchRun) setTorch(on); }, k * 180L);
    }
    main.postDelayed(() -> { if (!torchRun) setTorch(false); }, n * 180L + 50);
  }

  static void startTorch() {
    try {
      CameraManager cm = (CameraManager) app.getSystemService(Context.CAMERA_SERVICE);
      if (cm == null) return;
      for (String id : cm.getCameraIdList()) {
        Boolean fl = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
        if (Boolean.TRUE.equals(fl)) { torchId = id; break; }
      }
    } catch (Exception e) { return; }
    if (torchId == null) return;
    torchRun = true;
    blink();
  }

  static void blink() {
    if (!torchRun) return;
    setTorch(!torchOn);
    main.postDelayed(SgNetService::blink, torchOn ? 250 : 450);
  }

  static void setTorch(boolean on) {
    if (torchId == null) return;
    try {
      CameraManager cm = (CameraManager) app.getSystemService(Context.CAMERA_SERVICE);
      if (cm != null) cm.setTorchMode(torchId, on);
      torchOn = on;
    } catch (Exception ignored) { /* камера занята сканером */ }
  }

  /* ---------- сама служба ---------- */
  static void ensureService() {
    if (instance != null) { refreshForeground(); return; }
    Intent i = new Intent(app, SgNetService.class);
    try {
      if (Build.VERSION.SDK_INT >= 26) app.startForegroundService(i);
      else app.startService(i);
    } catch (Exception ignored) { /* Android не дал запустить из фона */ }
  }

  static synchronized void stopIfIdle() {
    if (link == null && center == null && !SgVoice.active() && !SgPhone.active() && instance != null) instance.stopSelf();
  }

  static Notification fgNotification() {
    Intent i = new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
    PendingIntent pi = PendingIntent.getActivity(app, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    String text;
    if (center != null) text = "Центр сети: " + center.online() + " подключено";
    else if (link == null) text = "Работает";
    else text = linkUp ? "Связь с центром есть" : "Нет связи с центром — переподключение";
    // П9, ответ 13Б: о фоновом голосе в шторке не пишем (игроки не знают, что микрофон слушает)
    return new NotificationCompat.Builder(app, CH_LINK)
      .setSmallIcon(R.drawable.ic_stat_sg)
      .setContentTitle("СИГНАЛЫ")
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(pi)
      .build();
  }

  /** Служба на переднем плане. Голос в фоне (П-58) — ещё и тип «микрофон»: Android даёт его, только пока приложение
   *  на экране (иначе SecurityException — тогда без микрофона, голос попросит открыть приложение). */
  static void startFg(Service s) {
    Notification n = fgNotification();
    int t = 0;
    if (Build.VERSION.SDK_INT >= 34) t |= ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
    if (SgVoice.background() && Build.VERSION.SDK_INT >= 30) t |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
    // П26 (06, 156): видео-шпионаж — тип «камера» (Android даёт его, пока приложение на экране; потом камера работает и в фоне)
    boolean cam = Build.VERSION.SDK_INT >= 30 && SgVoice.core != null && SgVoice.core.vidable
      && androidx.core.content.ContextCompat.checkSelfPermission(app, android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    try {
      if (Build.VERSION.SDK_INT >= 29 && t != 0) {
        try { s.startForeground(ID_FG, n, cam ? t | ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA : t); }
        catch (RuntimeException ce) { if (!cam) throw ce; s.startForeground(ID_FG, n, t); }   // камеру не дали — без неё
      }
      else s.startForeground(ID_FG, n);
    } catch (RuntimeException e) {
      SgVoice.errText = "микрофон в фоне не разрешён: откройте приложение";
      if (Build.VERSION.SDK_INT >= 34) s.startForeground(ID_FG, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
      else s.startForeground(ID_FG, n);
    }
  }

  /** Режим голоса сменился — перезапросить тип службы (вызывается, пока приложение на экране). */
  static void voiceForeground() {
    main.post(() -> {
      SgNetService s = instance;
      if (s != null) startFg(s);
      else if (SgVoice.active()) ensureService();
    });
  }

  static void refreshForeground() {
    SgNetService s = instance;
    if (s == null || app == null) return;
    try {
      NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) nm.notify(ID_FG, fgNotification());
    } catch (SecurityException ignored) { /* нет разрешения */ }
  }

  PowerManager.WakeLock wake;
  WifiManager.WifiLock wifi;

  @Override public void onCreate() {
    super.onCreate();
    init(this);
    instance = this;
  }

  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    startFg(this);
    if (wake == null) {
      PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
      if (pm != null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "signaly:net"); wake.acquire(); }
      WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
      if (wm != null) {
        wifi = wm.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "signaly:wifi");
        wifi.acquire();
      }
    }
    // перезапуск после того, как Android выгрузил приложение: поднимаем связь и центр из настроек
    if (intent == null) {
      SharedPreferences p = prefs();
      if (p.getBoolean("center", false) && center == null) startCenter();
      String url = p.getString("url", null);
      if (url != null && link == null) connect(url, p.getString("hello", "{\"t\":\"hello\"}"));
    }
    if (link == null && center == null && !SgVoice.active() && !SgPhone.active()) stopSelf();
    return START_STICKY;
  }

  @Override public void onDestroy() {
    if (replica != null) replica.save();
    if (wake != null && wake.isHeld()) wake.release();
    if (wifi != null && wifi.isHeld()) wifi.release();
    wake = null;
    wifi = null;
    instance = null;
    super.onDestroy();
  }

  @Override public IBinder onBind(Intent intent) { return null; }
}
