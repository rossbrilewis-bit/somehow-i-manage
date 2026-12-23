# Somehow I Manage

An offline football management game for Android phones and Apple Silicon Macs. It covers the top divisions of every nation, the continental and international tournaments, and careers with no end.

The whole game builds to one HTML file, `dist/index.html`. The Android and Mac apps are thin shells around that same file, so all three play the same.

**[Download all my games](https://github.com/rossbrilewis-bit/somehow-i-manage/releases/tag/games)** · [Browse them by folder](games)

## Play it

| Where | How |
|---|---|
| **Android** | Download `SomehowIManage.apk` from the repository's **Releases › latest** page on your phone and open it. Allow "install unknown apps" for your browser or Files app when Android asks. |
| **Mac (M1/M2/M3)** | Download `SomehowIManage-mac-arm64.zip` from Releases, unzip it and drag **Somehow I Manage** into Applications. The app is not notarised, so on first launch macOS blocks it. Open **System Settings › Privacy & Security** and click **Open Anyway**. You only do this once. |
| **Any browser** | Open `SomehowIManage.html` in Chrome, Edge or Safari. If GitHub Pages is switched on, the Pages URL can be installed as an app ("Add to Home screen" or "Install app") and works offline. |

## Saves

- Saves live on the device, in the app's own storage. They autosave every week of game time and whenever the app goes into the background.
- Each career has its own save slot, so you can run several teams at once.
- **Moving saves between versions or devices:** go to *More › Settings & saves › Export*, then copy the code or download the file. In the new version, choose *Import save* on the start screen. Exported saves are versioned, and newer builds of the game upgrade them on import.
- Android builds signed with the project's release key install over the old version and keep your saves. Back up an export before you uninstall anything.

## Building

```bash
npm ci
npm run build        # type-check, then dist/index.html
npm run dev          # local dev server
```

### Automatic builds (GitHub Actions)

`.github/workflows/build.yml` runs on every push to `main`. It:

1. builds the web version;
2. builds the Android APK (Capacitor 7 on Ubuntu);
3. builds the Mac app (Electron on an Apple Silicon runner, ad-hoc signed);
4. replaces the **latest** release with all three files.

Optional repository settings:

- **Android signing (recommended).** Add two repository secrets: `ANDROID_KEYSTORE_B64` (the keystore as base64) and `ANDROID_KEYSTORE_PASSWORD`. Without them the APK is debug-signed with a new key each build, so you would have to uninstall before every update and would lose your saves unless you exported them first.
- **GitHub Pages.** Go to *Settings › Pages › Source* and choose **GitHub Actions** to get an installable web version. On a free plan this needs a public repository.

## Layout

```
src/engine/   game simulation: world, comps, match engine, economy, players, transfers, saves
src/ui/       Preact interface (screens/, components, store)
public/       PWA manifest, offline service worker, icons
assets/       source icon (also used for the Android and Mac app icons)
electron/     Mac desktop shell and electron-builder config
scripts/      CI helper that versions and signs the Android build
```
