package com.coldbore.game;

import java.util.function.BooleanSupplier;

/** Real sockets on this computer.  npm run test:lan */
public class LanTest {
    static void need(boolean ok, String what) { if (!ok) { System.out.println("FAIL " + what); System.exit(1); } System.out.println("ok   " + what); }
    static String got = "";
    static String until(Lan l, String part) throws Exception { got = ""; for (int i = 0; i < 300; i++) { got += l.poll() + "\n"; if (got.contains(part)) return got; Thread.sleep(10); } return got; }

    public static void main(String[] a) throws Exception {
        Lan h = new Lan(), g = new Lan(), k = new Lan();
        g.scan(); h.host("{\"n\":\"Ana\"}");
        String f = until(g, "found"); boolean heard = f.contains("Ana"); System.out.println((heard ? "ok   " : "note ") + "heard the announcement: " + heard + ", own address " + h.address());
        g.join("127.0.0.1"); need(until(g, "open 0").contains("open 0"), "guest connects by address"); need(until(h, "open 1").contains("open 1"), "host sees guest 1");
        k.join("127.0.0.1:" + Lan.PORT); need(until(h, "open 2").contains("open 2"), "host sees guest 2");
        g.send(0, "[\"hi\",\"Zoë – ünï\"]", true); need(until(h, "Zoë").contains("data 1 [\"hi\",\"Zoë – ünï\"]"), "text arrives whole, accents too");
        for (int i = 0; i < 3000; i++) h.send(-1, "[" + i + "]", true); String s = until(g, "[2999]"); int last = -1, n = 0; for (String l : s.split("\n")) if (l.startsWith("data 0 [")) { int v = Integer.parseInt(l.substring(8, l.length() - 1)); if (v != last + 1) need(false, "order at " + v); last = v; n++; } need(n == 3000, "3000 messages in order"); need(until(k, "[2999]").contains("[2999]"), "second guest gets them too");
        char[] big = new char[200000]; java.util.Arrays.fill(big, 'x'); h.send(1, new String(big), true); need(until(g, "xxx").length() > 200000, "a large message survives");
        for (int i = 0; i < 20000; i++) h.send(1, "s" + i, false); need(until(g, "s19999").contains("s19999"), "newest position always arrives");
        long t = System.nanoTime(); for (int i = 0; i < 200; i++) { g.send(0, "p" + i, true); while (!h.poll().contains("p" + i)) Thread.onSpinWait(); h.send(1, "q" + i, true); while (!g.poll().contains("q" + i)) Thread.onSpinWait(); } System.out.printf("ok   round trip %.2f ms%n", (System.nanoTime() - t) / 2e8);
        k.close(); need(until(h, "shut 2").contains("shut 2"), "host notices a guest leaving"); h.send(-1, "bye", true); Thread.sleep(50); h.close(); String e = until(g, "shut 0"); need(e.contains("bye") && e.contains("shut 0"), "goodbye arrives before the door shuts");
        g.join("127.0.0.1:1"); need(until(g, "fail").contains("fail"), "a wrong address says so"); g.join("rubbish:x"); need(until(g, "fail").contains("fail"), "nonsense address says so"); h.host("x"); need(!h.address().isEmpty(), "can host again"); g.join("127.0.0.1"); need(until(g, "open 0").contains("open 0"), "and be joined again"); g.close(); h.close(); System.out.println("lan ok");
    }
}
