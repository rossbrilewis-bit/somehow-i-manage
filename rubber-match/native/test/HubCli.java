package com.rubbermatch.game;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.DatagramSocket;
import java.net.Socket;

/** Drives LanHub from stdin and stdout (tab separated) so tests can join the real sockets to a browser. */
public class HubCli {
    static synchronized void out(String s) { System.out.println(s); System.out.flush(); }
    public static void main(String[] a) throws Exception {
        LanHub h = new LanHub(new LanHub.Sink() {
            public void open(int id) { out("open\t" + id); }
            public void close(int id) { out("close\t" + id); }
            public void msg(int from, String d) { out("msg\t" + from + "\t" + d); }
            public void found(String ip, int port, String info) { out("found\t" + ip + "\t" + port + "\t" + info); }
        }, new LanHub.Binder() { public void bind(DatagramSocket s) { } public void bind(Socket s) { } });
        BufferedReader r = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        for (String l; (l = r.readLine()) != null;) {
            String[] w = l.split("\t", 5); String id = w[1];
            try {
                switch (w[0]) {
                    case "address": out("ok\t" + id + "\t" + LanHub.address()); break;
                    case "host": out("ok\t" + id + "\t" + LanHub.address() + "\t" + h.host(w[2])); break;
                    case "join": out("ok\t" + id + "\t" + h.join(w[2], Integer.parseInt(w[3]))); break;
                    case "send": h.send(Integer.parseInt(w[2]), w[4], w[3].equals("1")); break;
                    case "setInfo": h.setInfo(w[2]); out("ok\t" + id); break;
                    case "scan": h.scan(); out("ok\t" + id); break;
                    case "stopScan": h.stopScan(); out("ok\t" + id); break;
                    case "kick": h.kick(Integer.parseInt(w[2])); out("ok\t" + id); break;
                    case "stop": h.stop(); out("ok\t" + id); break;
                }
            } catch (Exception e) { out("err\t" + id + "\t" + e.getMessage()); }
        }
    }
}
