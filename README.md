# Bniiine — Android App

North African merge game (Marrakech → Tunis kitchen empire), packaged for Android via
[Capacitor](https://capacitorjs.com). This repository is **Android-only** — everything
the APK needs lives under `android/`.

## Layout

```
Bniiine-app/
├── ASSETS.md                             Prompt catalog for every hand-drawn asset
├── android/
│   ├── capacitor.config.json             App id, splash, status bar, orientation
│   ├── package.json                      Capacitor plugins (haptics, splash, status-bar,
│   │                                     screen-orientation, app, keep-awake)
│   ├── AndroidManifest.overrides.xml     Reference manifest patch
│   ├── README.md                         Full local-build instructions
│   └── www/                              Web app packaged into the APK
│       ├── index.html                    Game shell + native.css/native.js
│       ├── styles.css                    Base styles
│       ├── game.js                       Merge engine, orders, XP, recipes
│       ├── native.css                    Phone-only overrides (safe area, layout, HUD)
│       ├── native.js                     Capacitor bridge (haptics, splash, back, wake)
│       ├── manifest.webmanifest
│       └── assets/                       All PNG/WebP art (95 files)
└── .github/workflows/
    └── build-android.yml                 Cloud APK build (GitHub Actions)
```

## Get an APK

**Cloud build (no local Android SDK required)**

1. Open the **Actions** tab on the repo
2. Pick **Build Android APK**
3. Click **Run workflow** → **Run workflow**
4. Wait ~2 minutes
5. Download the `bniine-debug-apk` artifact from the finished run — it's a `.zip`
   containing `app-debug.apk`
6. Extract the zip, sideload the `.apk`

The workflow also runs automatically on any push touching `android/**`.

**Local build**

See [`android/README.md`](android/README.md) for the full local build path
(npm install → `npx cap add android` → Gradle debug/release, with a signing config
for Play Store submission).

## What the native wrapper adds

- **Haptics** — `navigator.vibrate` is upgraded to native `Haptics.impact`
  (Light / Medium / Heavy), with `NotificationType.Success` on level-ups and legendaries.
- **Splash + status bar** — native splash on a `#2B1810` backdrop, status bar themed
  to match, portrait locked.
- **Hardware Back** — closes the top-most modal first, then the tutorial, then
  double-tap-to-exit with a toast.
- **Keep awake** — screen won't sleep mid-merge; released when the app is backgrounded.
