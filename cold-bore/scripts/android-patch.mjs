// Run after `npx cap add android`. Turns the stock project into a landscape, full-screen game and sets version and signing.
import fs from 'node:fs';
const die = m => { console.error('android-patch: ' + m); process.exit(1); }, gradle = 'android/app/build.gradle', man = 'android/app/src/main/AndroidManifest.xml', pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')), code = Number(process.env.BUILD_NUMBER || 1), signed = !!process.env.KEYSTORE_FILE;
let s = fs.readFileSync(gradle, 'utf8'); const must = (re, to, what) => { if (!re.test(s)) die(`could not find ${what}`); s = s.replace(re, to); };
must(/versionCode\s+\d+/, `versionCode ${code}`, 'versionCode'); must(/versionName\s+"[^"]*"/, `versionName "${pkg.version}.${code}"`, 'versionName');
if (signed) { must(/(\n\s*)buildTypes\s*\{/, `$1signingConfigs {\n        release {\n            storeFile file(System.getenv("KEYSTORE_FILE"))\n            storeType "pkcs12"\n            storePassword System.getenv("KEYSTORE_PASSWORD")\n            keyAlias "sim"\n            keyPassword System.getenv("KEYSTORE_PASSWORD")\n        }\n    }$1buildTypes {`, 'buildTypes'); must(/(buildTypes\s*\{\s*release\s*\{)/, `$1\n            signingConfig signingConfigs.release`, 'release build type'); }
fs.writeFileSync(gradle, s);

let m = fs.readFileSync(man, 'utf8');
if (!m.includes('screenOrientation')) m = m.replace(/<activity\b/, '<activity android:screenOrientation="sensorLandscape"');
if (!m.includes('appCategory')) m = m.replace(/<application\b/, '<application android:appCategory="game" android:hardwareAccelerated="true" android:largeHeap="true"');
if (!m.includes('permission.VIBRATE')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n    <uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />\n    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />\n    <uses-feature android:glEsVersion="0x00030000" android:required="true" />\n</manifest>');
// the stock manifest already asks for INTERNET; asking twice is a build warning
if ((m.match(/permission\.INTERNET"/g) ?? []).length > 1) m = m.replace(/\s*<uses-permission android:name="android\.permission\.INTERNET"\s*\/>/, '');
fs.writeFileSync(man, m);

const dir = `android/app/src/main/java/${JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).appId.replaceAll('.', '/')}`, act = `${dir}/MainActivity.java`; if (!fs.existsSync(act)) die('MainActivity.java not found');
for (const f of ['Lan.java', 'LanPlugin.java']) fs.copyFileSync(`android-src/${f}`, `${dir}/${f}`);
fs.writeFileSync(act, `package com.coldbore.game;

import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(LanPlugin.class);
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        // Ask for the fastest refresh rate the screen offers at its current resolution.
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode now = d.getMode(), best = now;
        for (Display.Mode q : d.getSupportedModes())
            if (q.getPhysicalWidth() == now.getPhysicalWidth() && q.getPhysicalHeight() == now.getPhysicalHeight() && q.getRefreshRate() > best.getRefreshRate()) best = q;
        p.preferredDisplayModeId = best.getModeId();
        getWindow().setAttributes(p);
        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        getBridge().getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
        getBridge().getWebView().getSettings().setTextZoom(100);
        // The game decides what Back does; from the title screen it leaves the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("(function(){if(document.querySelector('.page.home'))return 1;dispatchEvent(new Event('cb-back'));return 0})()", r -> { if ("1".equals(r)) moveTaskToBack(true); });
            }
        });
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
}
`);
console.log(`android-patch: versionCode ${code}, ${signed ? 'release key' : 'debug key'}`);
