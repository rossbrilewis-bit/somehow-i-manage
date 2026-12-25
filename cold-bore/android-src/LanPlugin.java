package com.coldbore.game;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.webkit.JavascriptInterface;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Hands Lan to the page as window.ColdLan. Runs before the page loads, which is when that has to happen. */
@CapacitorPlugin(name = "ColdLan")
public class LanPlugin extends Plugin {
    private final Lan lan = new Lan();
    private WifiManager.MulticastLock lock;

    @Override
    public void load() {
        // Many phones drop broadcast packets to save power unless this is held.
        try {
            WifiManager w = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            lock = w.createMulticastLock("coldbore");
            lock.setReferenceCounted(false);
        } catch (RuntimeException e) { lock = null; }
        getBridge().getWebView().addJavascriptInterface(new Page(), "ColdLan");
    }

    @Override
    protected void handleOnDestroy() { lan.close(); listen(false); }

    private void listen(boolean on) {
        try { if (lock != null) { if (on) lock.acquire(); else if (lock.isHeld()) lock.release(); } } catch (RuntimeException e) { /* finding games by address still works */ }
    }

    private class Page {
        @JavascriptInterface public void host(String info) { listen(false); lan.host(info); }
        @JavascriptInterface public void info(String s) { lan.info(s); }
        @JavascriptInterface public void scan() { listen(true); lan.scan(); }
        @JavascriptInterface public void join(String a) { listen(false); lan.join(a); }
        @JavascriptInterface public void send(int id, String s, boolean keep) { lan.send(id, s, keep); }
        @JavascriptInterface public void drop(int id) { lan.drop(id); }
        @JavascriptInterface public void close() { listen(false); lan.close(); }
        @JavascriptInterface public String poll() { return lan.poll(); }
        @JavascriptInterface public String address() { return lan.address(); }
    }
}
