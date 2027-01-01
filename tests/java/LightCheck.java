package ru.signaly.net;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** С3-2: расчёт света в центре — тот же, что SG.lightNow: случаи из файла [{r, st, now}] → ответы одной строкой JSON (light-test.mjs сверяет). */
public class LightCheck {
  public static void main(String[] a) throws Exception {
    List<Object> out = new ArrayList<>();
    for (Object x : SgJson.a(SgJson.obj(new String(Files.readAllBytes(Paths.get(a[0])), StandardCharsets.UTF_8)).get("cases"))) {
      Map<String, Object> c = SgJson.m(x);
      out.add(SgLight.now(SgJson.m(c.get("r")), SgJson.m(c.get("st")), SgJson.l(c, "now", 0)));
    }
    Files.write(Paths.get(a[1]), SgJson.str(SgJson.map("out", out)).getBytes(StandardCharsets.UTF_8));
  }
}
