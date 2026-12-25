package com.rubbermatch.game;

import java.net.DatagramSocket;
import java.net.ServerSocket;
import java.net.Socket;

/** A host that takes six seconds to answer, as a phone that is still loading can: joining must wait for it, and leaving must not have to. */
public class SlowHost {
    static LanHub hub() {
        return new LanHub(new LanHub.Sink() { public void open(int id) { } public void close(int id) { } public void msg(int from, String d) { } public void found(String ip, int port, String info) { } }, new LanHub.Binder() { public void bind(DatagramSocket s) { } public void bind(Socket s) { } });
    }
    public static void main(String[] a) throws Exception {
        final ServerSocket s = new ServerSocket(0); final DatagramSocket u = new DatagramSocket(); int bad = 0;
        Thread t = new Thread(() -> { try { while (true) { final Socket c = s.accept(); new Thread(() -> { try { Thread.sleep(6000); c.getOutputStream().write(("#3 abcdefgh " + u.getLocalPort() + "\n").getBytes("UTF-8")); c.getOutputStream().flush(); } catch (Exception e) { /* they left */ } }).start(); } } catch (Exception e) { /* over */ } }); t.setDaemon(true); t.start();
        final LanHub g = hub(), w = hub(); final long t0 = System.nanoTime(); final String[] end = { "still waiting" }; final long[] at = { 0 };
        Thread j = new Thread(() -> { try { w.join("127.0.0.1", s.getLocalPort()); end[0] = "joined"; } catch (Exception e) { end[0] = "gave up"; } at[0] = (System.nanoTime() - t0) / 1000000; }); j.start(); Thread.sleep(1000); w.stop(); long stopped = (System.nanoTime() - t0) / 1000000; j.join(3000);
        if (!end[0].equals("gave up") || stopped > 2000 || at[0] > 2000) bad++; System.out.println((bad == 0 ? "ok: " : "FAILED: ") + "leaving after 1 s ends a join that is waiting: " + end[0] + " at " + at[0] + " ms");
        String r; try { r = "joined as " + g.join("127.0.0.1", s.getLocalPort()); } catch (Exception e) { r = e.toString(); bad++; } System.out.println((r.startsWith("joined") ? "ok: " : "FAILED: ") + "a host that answers after 6 s: " + r);
        System.exit(bad == 0 ? 0 : 1);
    }
}
