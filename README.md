# Bniiine — Android App

North African merge game (Marrakech → Tunis kitchen empire), packaged for Android via
[Capacitor](https://capacitorjs.com). Same game engine as the web build, wrapped in a
native shell with haptics, splash, status-bar theming, portrait lock, wake-lock, and
hardware-back handling.

## Layout

```
Bniiine-app/
├── index.html                    Shared web game shell
├── styles.css                    Shared web styles
├── game.js                       Shared game logic (merge chains, orders, XP, etc.)
├── manifest.webmanifest          PWA manifest
├── assets/                       All hand-drawn PNG/WebP art (mirrored into android/www/assets)
├── ASSETS.md                     Prompt catalog for every asset
├── android/                      Capacitor Android build
│   ├── capacitor.config.json     App id, splash, status bar, orientation
│   ├── package.json              Capacitor plugins (haptics, splash, status-bar,
│   │                             screen-orientation, app, keep-awake)
│   ├── AndroidManifest.overrides.xml   Reference manifest patch
│   ├── README.md                 Full local-build instructions
│   └── www/                      Web app packaged into the APK
│       ├── index.html            Shared shell + native.css/native.js
│       ├── styles.css
│       ├── game.js
│       ├── native.css            Phone-only tuning (safe area, touch targets, portrait stack)
│       ├── native.js             Capacitor bridge (haptics, splash, back button, wake lock)
│       ├── manifest.webmanifest
│       └── assets/               All game art
└── .github/workflows/
    └── build-android.yml         Cloud APK build (GitHub Actions)
```

## Build the APK (no local Android SDK required)

1. Open the **Actions** tab on the GitHub repo
2. Pick **Build Android APK**
3. Click **Run workflow** → **Run workflow**
4. Wait ~5 minutes
5. Download the `bniine-debug-apk` artifact from the finished run — it's a `.zip`
   holding `app-debug.apk`
6. Sideload the `.apk` onto your phone

The workflow also runs automatically on any push that touches `android/**`, `assets/**`,
or the shared web files (`index.html`, `styles.css`, `game.js`, `manifest.webmanifest`).

## Build locally

See [`android/README.md`](android/README.md) for the full local build path (npm install,
`npx cap add android`, Gradle debug/release, signing config for Play Store submission).

## What the native wrapper adds

- **Haptics** — `navigator.vibrate` is upgraded to native `Haptics.impact`
  (Light / Medium / Heavy) with `NotificationType.Success` on level-ups and legendaries.
- **Splash + status bar** — native splash on a `#2B1810` backdrop, status bar themed to
  match, portrait locked.
- **Hardware Back** — closes any open modal first, then the tutorial, then
  double-tap-to-exit with a toast.
- **Keep awake** — screen won't sleep mid-merge; released when the app is backgrounded.
