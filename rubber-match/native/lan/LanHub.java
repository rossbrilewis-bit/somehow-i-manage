package com.rubbermatch.game;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.Charset;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * Links phones on the same WiFi: one hosts, the rest join. Plain Java with no Android classes, so it can be tested on a desktop.
 * TCP carries lobby and result messages (one per line). UDP carries what each player pressed, falling back to TCP where UDP is blocked.
 * A host announces itself by broadcast and also answers searches, so either direction getting through is enough.
 */
public class LanHub {
    public interface Sink { void open(int id); void close(int id); void msg(int from, String data); void found(String ip, int port, String info); }
    /** Lets Android pin a socket to WiFi when mobile data is the default connection. */
    public interface Binder { void bind(DatagramSocket s) throws IOException; void bind(Socket s) throws IOException; }

    static final Charset UTF8 = Charset.forName("UTF-8");
    static final int PORT = 47960, FIND_PORT = 47961, MAX_LINE = 65536, MAX_GUESTS = 7, TOKEN = 8;
    static final String HERE = "RMAT!", WHO = "RMAT?";

    private final Sink sink;
    private final Binder binder;
    private volatile Session now;
    private volatile Finder finder;

    public LanHub(Sink sink, Binder binder) { this.sink = sink; this.binder = binder; }

    private static final class Peer {
        final int id; final Socket sock; final String token; final LinkedBlockingQueue<String> out = new LinkedBlockingQueue<>(2000);
        volatile InetSocketAddress udp; volatile boolean dead;
        Peer(int id, Socket s, String token) { this.id = id; this.sock = s; this.token = token; }
    }
    private static final class Out { final byte[] b; final InetSocketAddress to; Out(byte[] b, InetSocketAddress to) { this.b = b; this.to = to; } }

    private final class Session {
        volatile boolean live = true; boolean hosting; ServerSocket server; DatagramSocket udp, findSock; volatile String info = "";
        final Map<Integer, Peer> peers = new ConcurrentHashMap<>(); final LinkedBlockingQueue<Out> udpOut = new LinkedBlockingQueue<>(400); int nextId = 1; int port;

        void end() {
            live = false; quiet(server); quiet(udp); quiet(findSock);
            for (Peer p : peers.values()) { p.dead = true; quiet(p.sock); }
            peers.clear();
        }
        void drop(Peer p) {
            if (p.dead) return; p.dead = true; quiet(p.sock); peers.remove(p.id); p.out.offer("");
            if (live) sink.close(p.id);
        }
        void run(final Peer p) {
            thread("lan-write", new Runnable() { public void run() {
                try {
                    OutputStream o = p.sock.getOutputStream();
                    while (!p.dead) { String s = p.out.take(); if (p.dead) break; o.write((s + "\n").getBytes(UTF8)); o.flush(); }
                } catch (Exception e) { drop(p); }
            } });
            thread("lan-read", new Runnable() { public void run() {
                try { InputStream in = new BufferedInputStream(p.sock.getInputStream()); String s; while (!p.dead && (s = line(in)) != null) if (!s.isEmpty()) sink.msg(p.id, s); }
                catch (IOException e) { /* closed below */ }
                drop(p);
            } });
        }
        void startUdp() {
            thread("lan-udp-in", new Runnable() { public void run() {
                byte[] buf = new byte[4096];
                while (live) try {
                    DatagramPacket d = new DatagramPacket(buf, buf.length); udp.receive(d); if (d.getLength() < TOKEN) continue;
                    String s = new String(buf, 0, d.getLength(), UTF8), token = s.substring(0, TOKEN), body = s.substring(TOKEN);
                    for (Peer p : peers.values()) if (p.token.equals(token)) { p.udp = new InetSocketAddress(d.getAddress(), d.getPort()); if (!body.isEmpty()) sink.msg(p.id, body); break; }
                } catch (IOException e) { if (!live) return; nap(20); } catch (RuntimeException e) { /* junk packet */ }
            } });
            thread("lan-udp-out", new Runnable() { public void run() {
                while (live) try { Out o = udpOut.take(); udp.send(new DatagramPacket(o.b, o.b.length, o.to)); } catch (InterruptedException e) { return; } catch (IOException e) { if (!live) return; }
            } });
        }
    }

    /** Open a room. Returns the port guests should use. */
    public synchronized int host(String info) throws IOException {
        stop(); final Session s = new Session(); s.hosting = true; s.info = info;
        try { s.server = new ServerSocket(); s.server.setReuseAddress(true); s.server.bind(new InetSocketAddress(PORT)); } catch (IOException e) { quiet(s.server); s.server = new ServerSocket(0); }
        s.port = s.server.getLocalPort();
        try { s.udp = new DatagramSocket(s.port); } catch (IOException e) { s.udp = new DatagramSocket(); }
        try { binder.bind(s.udp); } catch (IOException e) { /* default route */ }
        now = s; s.startUdp();
        thread("lan-accept", new Runnable() { public void run() {
            while (s.live) try {
                Socket c = s.server.accept(); c.setTcpNoDelay(true);
                if (s.peers.size() >= MAX_GUESTS) { quiet(c); continue; }
                // The welcome goes in first: once the guest is in peers, anything said to everyone is queued for them too.
                Peer p = new Peer(s.nextId++, c, token()); p.out.offer("#" + p.id + " " + p.token + " " + s.udp.getLocalPort()); s.peers.put(p.id, p); sink.open(p.id); s.run(p);
            } catch (IOException e) { if (!s.live) return; nap(50); }
        } });
        thread("lan-announce", new Runnable() { public void run() {
            while (s.live) { shout(HERE + s.port + " " + s.info); nap(1000); }
        } });
        thread("lan-answer", new Runnable() { public void run() {
            try {
                s.findSock = listener(); byte[] buf = new byte[2048];
                while (s.live) { DatagramPacket d = new DatagramPacket(buf, buf.length); s.findSock.receive(d); if (new String(buf, 0, d.getLength(), UTF8).startsWith(WHO)) { byte[] b = (HERE + s.port + " " + s.info).getBytes(UTF8); try { s.findSock.send(new DatagramPacket(b, b.length, d.getAddress(), d.getPort())); } catch (IOException e) { /* they will ask again */ } } }
            } catch (IOException e) { /* announcing still works */ }
        } });
        return s.port;
    }
    public void setInfo(String info) { Session s = now; if (s != null) s.info = info; }

    /** Join a room. Blocks until connected or fails. Returns the id the host gave us. */
    /** How long to wait for a host, in milliseconds. It was 4 seconds once, and a slow phone that is still loading can take longer than that to answer. */
    static final int PATIENCE = 10000;
    private volatile Socket trying;
    public int join(String ip, int port) throws IOException { stop(); return enter(ip, port); }
    private synchronized int enter(String ip, int port) throws IOException {
        Session s = new Session(); Socket c = new Socket(); trying = c;
        try {
            try { binder.bind(c); } catch (IOException e) { /* default route */ }
            InetAddress host = InetAddress.getByName(ip); c.connect(new InetSocketAddress(host, port), PATIENCE); c.setTcpNoDelay(true); c.setSoTimeout(PATIENCE);
            String hi = line(c.getInputStream()); if (hi == null || !hi.startsWith("#")) throw new IOException("The room is full");
            c.setSoTimeout(0); trying = null; String[] w = hi.substring(1).split(" "); final int id = Integer.parseInt(w[0]);
            s.udp = new DatagramSocket(); try { binder.bind(s.udp); } catch (IOException e) { /* default route */ }
            final Peer p = new Peer(0, c, w[1]); final InetSocketAddress to = new InetSocketAddress(host, Integer.parseInt(w[2])); s.peers.put(0, p); now = s; s.startUdp(); s.run(p);
            final Session f = s; final byte[] hello = p.token.getBytes(UTF8);
            thread("lan-hello", new Runnable() { public void run() { while (f.live && !p.dead) { f.udpOut.offer(new Out(hello, to)); nap(p.udp == null ? 200 : 1000); } } });
            return id;
        } catch (IOException | RuntimeException e) { trying = null; quiet(c); s.end(); if (now == s) now = null; throw e instanceof IOException ? (IOException) e : new IOException("Bad reply from host"); }
    }

    /** to: a guest's id, 0 for the host, -1 for everyone. fast: may be lost, for positions. */
    public void send(int to, String data, boolean fast) {
        Session s = now; if (s == null) return;
        for (Peer p : s.peers.values()) if (to == -1 || p.id == to) {
            InetSocketAddress u = p.udp;
            if (fast && u != null) s.udpOut.offer(new Out((p.token + data).getBytes(UTF8), u));
            else if (fast && p.out.size() > 6) continue; // a slow link: skip stale positions
            else if (!p.out.offer(data)) s.drop(p);
        }
    }
    public void kick(int id) { Session s = now; if (s == null) return; Peer p = s.peers.get(id); if (p != null) s.drop(p); }
    public void stop() { Socket t = trying; if (t != null) quiet(t); /* joining holds the lock while it waits, so end that first */ synchronized (this) { Session s = now; now = null; if (s != null) s.end(); } }

    private final class Finder { volatile boolean live = true; DatagramSocket in, ask; }
    public synchronized void scan() {
        stopScan(); final Finder f = new Finder(); finder = f;
        thread("lan-scan", new Runnable() { public void run() { try { f.in = listener(); hear(f, f.in); } catch (IOException e) { /* asking still works */ } } });
        thread("lan-ask", new Runnable() { public void run() {
            try { f.ask = new DatagramSocket(); f.ask.setBroadcast(true); try { binder.bind(f.ask); } catch (IOException e) { /* default route */ } } catch (IOException e) { return; }
            thread("lan-replies", new Runnable() { public void run() { hear(f, f.ask); } });
            byte[] b = WHO.getBytes(UTF8);
            while (f.live) { for (InetAddress a : broadcasts()) try { f.ask.send(new DatagramPacket(b, b.length, a, FIND_PORT)); } catch (IOException e) { /* try the next one */ } nap(1500); }
        } });
    }
    public synchronized void stopScan() { Finder f = finder; finder = null; if (f != null) { f.live = false; quiet(f.in); quiet(f.ask); } }
    private void hear(Finder f, DatagramSocket d) {
        byte[] buf = new byte[2048];
        while (f.live) try {
            DatagramPacket p = new DatagramPacket(buf, buf.length); d.receive(p); String s = new String(buf, 0, p.getLength(), UTF8);
            if (!s.startsWith(HERE)) continue; int sp = s.indexOf(' '); if (sp < 0) continue;
            sink.found(p.getAddress().getHostAddress(), Integer.parseInt(s.substring(HERE.length(), sp)), s.substring(sp + 1));
        } catch (IOException e) { if (!f.live) return; nap(50); } catch (RuntimeException e) { /* junk packet */ }
    }

    private void shout(String text) {
        byte[] b = text.getBytes(UTF8);
        for (int pinned = 0; pinned < 2; pinned++) { DatagramSocket d = null; try { d = new DatagramSocket(); d.setBroadcast(true); if (pinned == 1) binder.bind(d); for (InetAddress a : broadcasts()) try { d.send(new DatagramPacket(b, b.length, a, FIND_PORT)); } catch (IOException e) { /* next */ } } catch (IOException e) { /* next */ } finally { quiet(d); } }
    }
    private static DatagramSocket listener() throws IOException { DatagramSocket d = new DatagramSocket(null); d.setReuseAddress(true); d.setBroadcast(true); d.bind(new InetSocketAddress(FIND_PORT)); return d; }
    private static List<InterfaceAddress> locals() {
        List<InterfaceAddress> l = new ArrayList<>();
        try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { String k = n.getName(); if (!n.isUp() || n.isLoopback() || k.startsWith("rmnet") || k.startsWith("ccmni") || k.startsWith("tun") || k.startsWith("ppp") || k.startsWith("dummy")) continue; for (InterfaceAddress a : n.getInterfaceAddresses()) if (a != null && a.getAddress() instanceof Inet4Address) { if (k.startsWith("wlan") || k.startsWith("ap") || k.startsWith("swlan")) l.add(0, a); else l.add(a); } } } catch (Exception e) { /* none */ }
        return l;
    }
    private static List<InetAddress> broadcasts() {
        List<InetAddress> l = new ArrayList<>(); for (InterfaceAddress a : locals()) if (a.getBroadcast() != null && !l.contains(a.getBroadcast())) l.add(a.getBroadcast());
        try { l.add(InetAddress.getByAddress(new byte[] { -1, -1, -1, -1 })); } catch (IOException e) { /* never */ } return l;
    }
    /** This phone's address on the WiFi, or empty. */
    public static String address() { List<InterfaceAddress> l = locals(); for (InterfaceAddress a : l) if (a.getAddress().isSiteLocalAddress()) return a.getAddress().getHostAddress(); return l.isEmpty() ? "" : l.get(0).getAddress().getHostAddress(); }

    private static String line(InputStream in) throws IOException { ByteArrayOutputStream b = new ByteArrayOutputStream(); for (int c; (c = in.read()) >= 0;) { if (c == '\n') return new String(b.toByteArray(), UTF8); if (b.size() > MAX_LINE) throw new IOException("Line too long"); b.write(c); } return null; }
    private static String token() { SecureRandom r = new SecureRandom(); StringBuilder s = new StringBuilder(); for (int i = 0; i < TOKEN; i++) s.append("abcdefghijkmnpqrstuvwxyz23456789".charAt(r.nextInt(32))); return s.toString(); }
    private static void nap(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { /* carry on */ } }
    private static void quiet(java.io.Closeable c) { if (c != null) try { c.close(); } catch (IOException e) { /* closing */ } }
    private static void thread(String name, Runnable r) { Thread t = new Thread(r, name); t.setDaemon(true); t.start(); }
}
