// Run after `npx cap add android` in CI. Sets the app version from the build number and,
// when signing secrets are present, signs release builds with the same key every time,
// so each new APK installs over the old one and the saves on the phone are kept.
import fs from 'node:fs';

const gradle = 'android/app/build.gradle';
let s = fs.readFileSync(gradle, 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const code = Number(process.env.BUILD_NUMBER || 1);

const must = (re, rep, what) => {
  if (!re.test(s)) { console.error(`android-patch: could not find ${what} in ${gradle}`); process.exit(1); }
  s = s.replace(re, rep);
};
must(/versionCode\s+\d+/, `versionCode ${code}`, 'versionCode');
must(/versionName\s+"[^"]*"/, `versionName "${pkg.version}.${code}"`, 'versionName');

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

// Portrait only: the game is laid out for a phone held upright.
const manifest = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(manifest, 'utf8');
if (!m.includes('screenOrientation')) m = m.replace(/<activity\b/, '<activity android:screenOrientation="portrait"');
fs.writeFileSync(manifest, m);
fs.writeFileSync(gradle, s);
console.log(`android-patch: versionCode ${code}, signing ${process.env.KEYSTORE_FILE ? 'release key' : 'debug key'}`);
