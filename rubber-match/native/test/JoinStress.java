package com.rubbermatch.game;

import java.net.DatagramSocket;
import java.net.Socket;
import java.util.Map;
import java.util.TreeMap;

/** Joins a room again and again while the host is talking to everyone, thousands of times a second. Every join has to work. */
public class JoinStress {
    static LanHub hub() { return new LanHub(new LanHub.Sink() { public void open(int id) { } public void close(int id) { } public void msg(int from, String d) { } public void found(String ip, int port, String info) { } }, new LanHub.Binder() { public void bind(DatagramSocket s) { } public void bind(Socket s) { } }); }
    public static void main(String[] a) throws Exception {
        final LanHub host = hub(); int port = host.host("{}"), n = a.length > 0 ? Integer.parseInt(a[0]) : 400, bad = 0; Map<String, Integer> why = new TreeMap<>();
        Thread t = new Thread(new Runnable() { public void run() { while (true) { host.send(-1, "{\"t\":\"here\"}", false); java.util.concurrent.locks.LockSupport.parkNanos(20000); } } }); t.setDaemon(true); t.start();
        for (int i = 0; i < n; i++) { LanHub g = hub(); int id = 0; try { id = g.join("127.0.0.1", port); } catch (Exception e) { bad++; why.merge(String.valueOf(e.getMessage()), 1, Integer::sum); } g.stop(); if (id > 0) host.kick(id); Thread.sleep(3); }
        System.out.println((bad == 0 ? "ok: " : "FAILED: ") + (n - bad) + " of " + n + " joins worked " + why); System.exit(bad == 0 ? 0 : 1);
    }
}
