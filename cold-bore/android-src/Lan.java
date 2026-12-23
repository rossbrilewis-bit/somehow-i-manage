package com.coldbore.game;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Same-network play: finds games by broadcast and carries short text messages over TCP.
 * Plain Java with no Android classes, so it can be tested on any computer.
 */
public class Lan {
    static final int PORT = 47810, FIND = 47811, MAX = 1 << 20;

    private final StringBuilder in = new StringBuilder();
    private final Map<Integer, Peer> peers = new ConcurrentHashMap<>();
    private volatile Session now = null;

    /** Everything belonging to one round of hosting, scanning or visiting. Closing it stops its threads. */
    private static class Session {
        volatile boolean over = false;
        volatile String info = "";
        volatile int ids = 0;
        ServerSocket server;
        DatagramSocket udp;
    }

    private static class Line {
        final byte[] b;
        final boolean keep;
        Line(byte[] b, boolean keep) { this.b = b; this.keep = keep; }
    }

    private class Peer {
        final int id;
        final Socket s;
        final Session of;
        final ArrayDeque<Line> out = new ArrayDeque<>();
        boolean gone = false;

        Peer(int id, Socket s, Session of) { this.id = id; this.s = s; this.of = of; }

        void send(byte[] b, boolean keep) {
            synchronized (out) {
                if (gone) return;
                // A newer position report makes an unsent older one worthless.
                if (!keep) for (Iterator<Line> i = out.iterator(); i.hasNext(); ) if (!i.next().keep) i.remove();
                if (out.size() > 4000) { out.clear(); gone = true; }
                out.add(new Line(b, keep));
                out.notifyAll();
            }
        }

        void write() {
            try (DataOutputStream o = new DataOutputStream(new BufferedOutputStream(s.getOutputStream(), 16384))) {
                while (true) {
                    Line l;
                    synchronized (out) {
                        while (out.isEmpty() && !gone) out.wait();
                        if (out.isEmpty() || (gone && out.size() > 200)) return;
                        l = out.poll();
                    }
                    o.writeInt(l.b.length);
                    o.write(l.b);
                    boolean more;
                    synchronized (out) { more = !out.isEmpty(); }
                    if (!more) o.flush();
                }
            } catch (IOException | InterruptedException e) {
                // the reader reports the loss
            } finally {
                shut(s);
            }
        }

        void read() {
            try {
                DataInputStream d = new DataInputStream(new BufferedInputStream(s.getInputStream(), 16384));
                while (true) {
                    int n = d.readInt();
                    if (n < 0 || n > MAX) break;
                    byte[] b = new byte[n];
                    d.readFully(b);
                    if (of == now) note("data", id, new String(b, StandardCharsets.UTF_8));
                }
            } catch (IOException e) {
                // closed
            } finally {
                stop();
                if (peers.remove(id, this) && of == now) note("shut", id, "");
            }
        }

        /** Lets waiting messages out, then ends. */
        void stop() { synchronized (out) { gone = true; out.notifyAll(); } }
    }

    private static void shut(java.io.Closeable c) { try { if (c != null) c.close(); } catch (IOException e) { /* already closed */ } }

    private static void run(Runnable r, String name) { Thread t = new Thread(r, "lan-" + name); t.setDaemon(true); t.start(); }

    private void note(String kind, int id, String s) {
        synchronized (in) {
            if (in.length() > 4 * MAX) return;
            if (in.length() > 0) in.append('\n');
            in.append(kind).append(' ').append(id).append(' ').append(s.replace('\n', ' '));
        }
    }

    /** All news since the last call, one item per line: kind, peer number, text. */
    public String poll() { synchronized (in) { String s = in.toString(); in.setLength(0); return s; } }

    public synchronized void close() {
        Session s = now;
        now = null;
        if (s != null) { s.over = true; shut(s.server); if (s.udp != null) s.udp.close(); }
        for (Peer p : peers.values()) p.stop();
        peers.clear();
        poll();
    }

    /** Open the door and announce the game once a second. */
    public synchronized void host(String info) {
        close();
        final Session s = new Session();
        s.info = info;
        now = s;
        try {
            ServerSocket v = new ServerSocket();
            v.setReuseAddress(true);
            try { v.bind(new InetSocketAddress(PORT)); } catch (IOException e) { v = new ServerSocket(0); }
            s.server = v;
        } catch (IOException e) { note("fail", 0, "host"); return; }
        run(() -> {
            while (!s.over) try { Socket c = s.server.accept(); meet(c, ++s.ids, s); } catch (IOException e) { if (s.over || s.server.isClosed()) return; }
        }, "door");
        run(() -> {
            try (DatagramSocket u = new DatagramSocket()) {
                u.setBroadcast(true);
                while (!s.over) {
                    byte[] b = (s.server.getLocalPort() + " " + s.info).getBytes(StandardCharsets.UTF_8);
                    for (InetAddress a : shouts()) try { u.send(new DatagramPacket(b, b.length, a, FIND)); } catch (IOException e) { /* that network is down */ }
                    Thread.sleep(1000);
                }
            } catch (IOException | InterruptedException e) { /* friends can still type the address */ }
        }, "shout");
    }

    public void info(String s) { Session q = now; if (q != null) q.info = s; }

    /** Listen for games being announced. */
    public synchronized void scan() {
        close();
        final Session s = new Session();
        now = s;
        try {
            DatagramSocket u = new DatagramSocket(null);
            u.setReuseAddress(true);
            u.setBroadcast(true);
            u.bind(new InetSocketAddress(FIND));
            s.udp = u;
        } catch (IOException e) { return; }
        run(() -> {
            byte[] b = new byte[2048];
            while (!s.over) try {
                DatagramPacket p = new DatagramPacket(b, b.length);
                s.udp.receive(p);
                String t = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                int i = t.indexOf(' ');
                if (i > 0 && s == now) note("found", 0, p.getAddress().getHostAddress() + ":" + Integer.parseInt(t.substring(0, i)) + t.substring(i));
            } catch (IOException | NumberFormatException e) { if (s.over) return; }
        }, "listen");
    }

    public synchronized void join(String address) {
        close();
        final Session s = new Session();
        now = s;
        String a = address.trim();
        int c = a.lastIndexOf(':'), port = PORT;
        try { if (c > 0) port = Integer.parseInt(a.substring(c + 1)); } catch (NumberFormatException e) { note("fail", 0, "address"); return; }
        final String h = c > 0 ? a.substring(0, c) : a;
        final int q = port;
        run(() -> {
            Socket k = new Socket();
            try { k.connect(new InetSocketAddress(h, q), 6000); } catch (IOException | IllegalArgumentException e) { shut(k); if (s == now) note("fail", 0, "connect"); return; }
            meet(k, 0, s);
        }, "join");
    }

    private void meet(Socket k, int id, Session s) {
        if (s != now) { shut(k); return; }
        try { k.setTcpNoDelay(true); k.setTrafficClass(0x10); } catch (IOException e) { /* only a hint */ }
        Peer p = new Peer(id, k, s);
        peers.put(id, p);
        note("open", id, "");
        run(p::write, "out" + id);
        run(p::read, "in" + id);
    }

    /** id -1 sends to everyone. Messages with keep = false may be dropped in favour of newer ones. */
    public void send(int id, String s, boolean keep) {
        byte[] b = s.getBytes(StandardCharsets.UTF_8);
        if (id < 0) for (Peer p : peers.values()) p.send(b, keep);
        else { Peer p = peers.get(id); if (p != null) p.send(b, keep); }
    }

    public void drop(int id) { Peer p = peers.remove(id); if (p != null) p.stop(); }

    /** This phone's own address on Wi-Fi or its hotspot, for typing in by hand. */
    public String address() {
        String best = "";
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                    String w = n.getName();
                    if (best.isEmpty() || w.startsWith("wlan") || w.startsWith("ap") || w.startsWith("swlan")) best = a.getHostAddress();
                }
            }
        } catch (IOException e) { /* no network */ }
        Session s = now;
        if (!best.isEmpty() && s != null && s.server != null && s.server.getLocalPort() != PORT) best += ":" + s.server.getLocalPort();
        return best.isEmpty() ? "not on Wi-Fi" : best;
    }

    private static List<InetAddress> shouts() {
        List<InetAddress> l = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) l.add(a.getBroadcast());
            }
            l.add(InetAddress.getByName("255.255.255.255"));
        } catch (IOException e) { /* no network */ }
        return l;
    }
}
