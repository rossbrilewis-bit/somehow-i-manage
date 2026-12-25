// Run after `npx cap add android`. Turns the stock project into a full-screen upright game, and sets version and signing.
import fs from 'node:fs';
const die = m => { console.error('android-patch: ' + m); process.exit(1); }, gradle = 'android/app/build.gradle', man = 'android/app/src/main/AndroidManifest.xml', pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')), code = Number(process.env.BUILD_NUMBER || 1), signed = !!process.env.KEYSTORE_FILE;
let s = fs.readFileSync(gradle, 'utf8'); const must = (re, to, what) => { if (!re.test(s)) die(`could not find ${what}`); s = s.replace(re, to); };
must(/versionCode\s+\d+/, `versionCode ${code}`, 'versionCode'); must(/versionName\s+"[^"]*"/, `versionName "${pkg.version}.${code}"`, 'versionName');
if (signed) { must(/(\n\s*)buildTypes\s*\{/, `$1signingConfigs {\n        release {\n            storeFile file(System.getenv("KEYSTORE_FILE"))\n            storeType "pkcs12"\n            storePassword System.getenv("KEYSTORE_PASSWORD")\n            keyAlias "sim"\n            keyPassword System.getenv("KEYSTORE_PASSWORD")\n        }\n    }$1buildTypes {`, 'buildTypes'); must(/(buildTypes\s*\{\s*release\s*\{)/, `$1\n            signingConfig signingConfigs.release`, 'release build type'); }
fs.writeFileSync(gradle, s);

let m = fs.readFileSync(man, 'utf8');
if (!m.includes('screenOrientation')) m = m.replace(/<activity\b/, '<activity android:screenOrientation="portrait"');
// Without these, a display or font setting changing would restart the game mid-battle.
m = m.replace(/android:configChanges="([^"]*)"/, (_, v) => `android:configChanges="${[...new Set([...v.split('|'), 'density', 'fontScale', 'layoutDirection', 'touchscreen', 'colorMode', 'fontWeightAdjustment'])].join('|')}"`); if (!m.includes('fontWeightAdjustment')) die('could not find configChanges');
// AndroidX fetches an emoji font from Play services at launch. The game has no use for it, and the link means Android kills the game whenever Play services restarts.
if (!m.includes('EmojiCompatInitializer')) { if (!m.includes('xmlns:tools')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" '); m = m.replace('</application>', `    <provider android:name="androidx.startup.InitializationProvider" android:authorities="\${applicationId}.androidx-startup" android:exported="false" tools:node="merge">
            <meta-data android:name="androidx.emoji2.text.EmojiCompatInitializer" tools:node="remove" />
        </provider>
    </application>`); }
if (!m.includes('appCategory')) m = m.replace(/<application\b/, '<application android:appCategory="game" android:hardwareAccelerated="true"');
if (!m.includes('permission.VIBRATE')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n    <uses-feature android:glEsVersion="0x00030000" android:required="true" />\n</manifest>');
fs.writeFileSync(man, m);

const dir = `android/app/src/main/java/${JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).appId.replaceAll('.', '/')}`, act = `${dir}/MainActivity.java`; if (!fs.existsSync(act)) die('MainActivity.java not found');
fs.writeFileSync(act, `package com.firstfire.game;

import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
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
        hideBars();
    }

    private boolean attached;

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        attached = true;
    }

    // Capacitor closes the page when its window goes. If Android restarts the activity before it ever had a window,
    // the page would live on unseen, so close it here.
    @Override
    public void onDestroy() {
        super.onDestroy();
        if (!attached && getBridge() != null) getBridge().getWebView().destroy();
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
// The little white flame Android shows beside "The stores are full".
fs.mkdirSync('android/app/src/main/res/drawable', { recursive: true }); fs.writeFileSync('android/app/src/main/res/drawable/ic_stat_fire.xml', `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M12.5,1.5c0.5,4 5.5,6 5.5,12a6.5,6.5 0,0 1,-13 0.5c0,-3 1.5,-4.5 2.500,-7 1,0.800 1.700,1.800 2,3 1.800,-2 3,-4.500 3,-8.500z" />
</vector>
`);
console.log(`android-patch: versionCode ${code}, ${signed ? 'release key' : 'debug key'}`);
