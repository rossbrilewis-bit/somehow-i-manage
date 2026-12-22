// Run after `npx cap add android`: version, signing, permissions and the app icon.
import fs from 'node:fs';
const gradle = 'android/app/build.gradle', code = Number(process.env.BUILD_NUMBER || 1);
let s = fs.readFileSync(gradle, 'utf8');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const must = (re, rep, what) => { if (!re.test(s)) { console.error(`android-patch: no ${what} in ${gradle}`); process.exit(1); } s = s.replace(re, rep); };
must(/versionCode\s+\d+/, `versionCode ${code}`, 'versionCode');
must(/versionName\s+"[^"]*"/, `versionName "${version}.${code}"`, 'versionName');
if (process.env.KEYSTORE_FILE) {
  must(/(\n\s*)buildTypes\s*\{/, `$1signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_FILE"))
            storeType "pkcs12"
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias "sim"
            keyPassword System.getenv("KEYSTORE_PASSWORD")
        }
    }$1buildTypes {`, 'buildTypes');
  must(/(buildTypes\s*\{\s*release\s*\{)/, `$1\n            signingConfig signingConfigs.release`, 'release build type');
}
fs.writeFileSync(gradle, s);

const res = 'android/app/src/main/res', manifest = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(manifest, 'utf8');
// Buzz on a right answer. Upright only: the forehead game turns its own words sideways.
if (!m.includes('permission.VIBRATE')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
if (!m.includes('screenOrientation')) m = m.replace(/<activity\b/, '<activity android:screenOrientation="portrait"');
fs.writeFileSync(manifest, m);
// One vector icon for every density.
for (const d of fs.readdirSync(res)) if (d.startsWith('mipmap')) for (const f of fs.readdirSync(`${res}/${d}`)) fs.rmSync(`${res}/${d}/${f}`);
const v = (body) => `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="1024" android:viewportHeight="1024">${body}</vector>\n`;
const pth = (d, c, x = '') => `<path android:pathData="${d}" android:fillColor="${c}"${x}/>`;
const dot = (x, y) => pth(`M${x - 27} ${y}a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z`, '#16211c');
const art = pth('M512 212 L772 362 L772 662 L512 812 L252 662 L252 362Z', '#2f6b52', ' android:strokeColor="#f3e3bd" android:strokeWidth="30" android:strokeLineJoin="round"') +
  pth('M512 318 L688 460 L688 656 L336 656 L336 460Z', '#fdf6e6') + pth('M300 486 L512 312 L724 486 L696 520 L512 370 L328 520Z', '#c4412d') +
  [[430,530],[594,530],[512,566],[430,602],[594,602]].map((p) => dot(...p)).join('');
fs.writeFileSync(`${res}/drawable/gn_foreground.xml`, v(art));
fs.writeFileSync(`${res}/drawable/gn_legacy.xml`, v(pth('M0 0H1024V1024H0Z', '#153226') + art));
fs.writeFileSync(`${res}/values/gn_colors.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="gn_background">#153226</color></resources>\n');
fs.mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true }); fs.mkdirSync(`${res}/mipmap-anydpi`, { recursive: true });
for (const n of ['ic_launcher', 'ic_launcher_round']) {
  fs.writeFileSync(`${res}/mipmap-anydpi-v26/${n}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/gn_background"/><foreground android:drawable="@drawable/gn_foreground"/></adaptive-icon>\n');
  fs.writeFileSync(`${res}/mipmap-anydpi/${n}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android"><item android:drawable="@drawable/gn_legacy"/></layer-list>\n');
}
// Plain splash in the app's green, in place of the Capacitor logo.
for (const d of fs.readdirSync(res)) if (d.startsWith('drawable') && fs.existsSync(`${res}/${d}/splash.png`)) fs.rmSync(`${res}/${d}/splash.png`);
fs.writeFileSync(`${res}/drawable/splash.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#153226"/></shape>\n');
console.log(`android-patch: version ${version}.${code}, ${process.env.KEYSTORE_FILE ? 'release key' : 'debug key'}`);
