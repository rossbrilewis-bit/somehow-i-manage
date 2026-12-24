package com.rubbermatch.game;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.net.DatagramSocket;
import java.net.Socket;

/** Hands LanHub to the game, and keeps the WiFi radio awake while a room or a search is open. */
@CapacitorPlugin(name = "Lan")
public class LanPlugin extends Plugin implements LanHub.Sink, LanHub.Binder {
    private LanHub hub;
    private volatile boolean inRoom, scanning;
    private WifiManager.MulticastLock multi;
    private WifiManager.WifiLock fast;

    @Override
    public void load() {
        hub = new LanHub(this, this);
        WifiManager w = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (w == null) return;
        multi = w.createMulticastLock("rubbermatch"); multi.setReferenceCounted(false);
        fast = w.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "rubbermatch"); fast.setReferenceCounted(false);
    }
    private void awake(boolean on) {
        try { if (multi != null) { if (on) multi.acquire(); else multi.release(); } if (fast != null) { if (on) fast.acquire(); else fast.release(); } } catch (RuntimeException e) { /* works without, just less smoothly */ }
    }
    private Network wifi() {
        ConnectivityManager c = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE); if (c == null) return null;
        for (Network n : c.getAllNetworks()) { NetworkCapabilities k = c.getNetworkCapabilities(n); if (k != null && k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return n; }
        return null;
    }
    @Override public void bind(DatagramSocket s) throws IOException { Network n = wifi(); if (n != null) n.bindSocket(s); }
    @Override public void bind(Socket s) throws IOException { Network n = wifi(); if (n != null) n.bindSocket(s); }

    @PluginMethod
    public void address(PluginCall c) { JSObject o = new JSObject(); o.put("ip", LanHub.address()); c.resolve(o); }
    @PluginMethod
    public void host(final PluginCall c) {
        run(c, () -> { inRoom = true; awake(true); int port = hub.host(c.getString("info", "")); JSObject o = new JSObject(); o.put("ip", LanHub.address()); o.put("port", port); c.resolve(o); });
    }
    @PluginMethod
    public void setInfo(PluginCall c) { hub.setInfo(c.getString("info", "")); c.resolve(); }
    @PluginMethod
    public void join(final PluginCall c) {
        run(c, () -> { inRoom = true; awake(true); int id = hub.join(c.getString("ip", ""), c.getInt("port", LanHub.PORT)); JSObject o = new JSObject(); o.put("id", id); c.resolve(o); });
    }
    @PluginMethod
    public void scan(PluginCall c) { scanning = true; awake(true); hub.scan(); c.resolve(); }
    @PluginMethod
    public void stopScan(PluginCall c) { hub.stopScan(); scanning = false; if (!inRoom) awake(false); c.resolve(); }
    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void send(PluginCall c) { hub.send(c.getInt("to", -1), c.getString("data", ""), Boolean.TRUE.equals(c.getBoolean("fast", false))); }
    @PluginMethod
    public void kick(PluginCall c) { hub.kick(c.getInt("id", -9)); c.resolve(); }
    @PluginMethod
    public void stop(PluginCall c) { hub.stop(); inRoom = false; if (!scanning) awake(false); c.resolve(); }

    private interface Job { void run() throws IOException; }
    private void run(final PluginCall c, final Job j) { new Thread(() -> { try { j.run(); } catch (IOException | RuntimeException e) { c.reject(e.getMessage() == null ? "No connection" : e.getMessage()); } }, "lan-job").start(); }

    @Override public void open(int id) { JSObject o = new JSObject(); o.put("id", id); notifyListeners("open", o); }
    @Override public void close(int id) { JSObject o = new JSObject(); o.put("id", id); notifyListeners("close", o); }
    @Override public void msg(int from, String data) { JSObject o = new JSObject(); o.put("from", from); o.put("data", data); notifyListeners("msg", o); }
    @Override public void found(String ip, int port, String info) { JSObject o = new JSObject(); o.put("ip", ip); o.put("port", port); o.put("info", info); notifyListeners("found", o); }

    @Override
    protected void handleOnDestroy() { hub.stop(); hub.stopScan(); awake(false); }
}
