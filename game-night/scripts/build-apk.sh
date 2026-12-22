#!/usr/bin/env bash
# Builds GameNight.apk. Needs Node, Java 21 and an Android SDK (ANDROID_HOME).
# Signing: set KEYSTORE_FILE and KEYSTORE_PASSWORD (alias "sim") to sign a release build.
# Use the same key every time, or phones will refuse to update over the old version.
set -euo pipefail
cd "$(dirname "$0")/.."
npm i --no-save --no-audit --no-fund @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7 @capacitor/app@^7
rm -rf android
npx cap add android
node scripts/android-patch.mjs
cd android
if [ -n "${KEYSTORE_FILE:-}" ]; then
  ./gradlew --no-daemon assembleRelease; cp app/build/outputs/apk/release/app-release.apk ../GameNight.apk
else
  ./gradlew --no-daemon assembleDebug; cp app/build/outputs/apk/debug/app-debug.apk ../GameNight.apk
fi
