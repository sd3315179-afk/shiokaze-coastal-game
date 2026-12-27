# SHIOKAZE (潮風) — Offline Android APK Build Guide

This ZIP contains the complete offline 3D mobile game (`index.html`, `src/`, `styles/`, `vendor/three.min.js`, `manifest.json`, `sw.js`, `capacitor.config.json`, and `.github/workflows/build-apk.yml`).

> **Note:** Node.js and Android Studio are not installed on this PC, so this ZIP is pre-configured to compile a ready-to-install **`.apk`** automatically on GitHub's free cloud servers (zero PC load!) **or** locally on any PC with Node.js + Android Studio.

---

## Option 1 — Easiest (Zero PC Load via GitHub Actions Cloud Build)

1. Extract `shiokaze-apk-project.zip`.
2. Create a new repository on [GitHub](https://github.com/new) (e.g., `shiokaze-game`).
3. Upload all extracted files **including the hidden `.github/workflows/build-apk.yml` folder**.
4. Open the repository's **Actions** tab → **Build Offline Android APK** → click **Run workflow**.
5. Wait ~2–3 minutes. Under **Artifacts**, download **`shiokaze-offline-android-apk`** → unzip to get **`app-debug.apk`**.
6. Copy `app-debug.apk` to your Android phone and install!

---

## Option 2 — Local Build (PC with Node.js 20+ & Android Studio / Java 17)

```bash
mkdir -p www
cp -r index.html manifest.json sw.js vendor styles src www/
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## Included Features
- 100% offline 3D coastal open world (no external 3D model downloads)
- Fixed Sky Dome (camera-following `420m` dome, `far = 900m`, zero horizon clipping)
- Fixed Coastal Kei-Coupe driving (no enter/exit crash, live speedometer, smooth wall sliding, clean cabin seating)
- 3 Enterable Spaces: **Kissaten Nagisa** (touch-swirl pour-over coffee & toast), **Bunbougu Umibe** (3D postcard drag/flip & notebooks), **Minato Chaya** (matcha, melonpan, taiyaki & travel pass stamp)
- Working railway crossing & passing 2-car train
- Hilltop viewpoint with panoramic town map board & swaying harbour boats
- 12 grounded walking townspeople, gardener watering hydrangeas, roaming calico cat **Mikan**
- Camera Mode with pinch-to-zoom, filters, captions, Photo Album & export
- Settings: FOV, touch sensitivity, Steady Camera / Hands, Reduce Motion, **Low / Medium / High** quality with Dynamic Resolution Scaling (DRS)
- Built-in automated playtest suite (`?autotest=1`)
