# SHIOKAZE (潮風) — Google Play Store Upload Guide

Google Play Store requires a **signed `.aab` (Android App Bundle)** uploaded through **your own Google Play Console account**.

## 1. Account Setup (One-Time)
1. Open [Google Play Console](https://play.google.com/console/) and sign in with your Google account.
2. Complete developer registration (**\$25 one-time fee**) and ID verification.

## 2. Files Prepared For You
- **Test APK (phone install):** `apk-output/app-debug.apk`
- **Play Store Bundle (unsigned `.aab`):** `shiokaze-playstore-release-aab` artifact from GitHub Actions (`android/app/build/outputs/bundle/release/app-release.aab`)
- **Full Capacitor Project ZIP:** `shiokaze-apk-project.zip`

> **Important:** Before uploading `app-release.aab` to Play Console, **sign it** with your private upload keystore (keep the keystore file safe forever — never commit it to a public GitHub repo!).

## 3. Sign the `.aab` (Free via Android Studio or `keytool` + `jarsigner`)
### Option A — Easiest (Android Studio)
1. Unzip `shiokaze-apk-project.zip`, run:
   ```bash
   npm init -y && npm install @capacitor/core @capacitor/cli @capacitor/android
   mkdir -p www && cp -r index.html manifest.json sw.js vendor styles src assets www/
   npx cap add android && npx cap sync android
   npx cap open android
   ```
2. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle**.
3. Create a new `.jks` keystore, choose **release**, and save the signed `.aab`.

### Option B — Command Line (`keytool` + `jarsigner`)
```bash
keytool -genkey -v -keystore shiokaze-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias shiokaze
jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 -keystore shiokaze-upload.jks app-release.aab shiokaze
```

## 4. Upload to Play Console Checklist
1. **Create App:** Name `SHIOKAZE — Coastal Open World`, Game, Free.
2. **Store Listing Assets:**
   - App Icon: `512 × 512 px` PNG
   - Feature Graphic: `1024 × 500 px` PNG/JPG (you can use `assets/loading_poster.jpg` resized!)
   - Screenshots: At least 2–4 mobile screenshots (9:16 or 16:9)
3. **Privacy Policy URL:** Required by Play Console (since the game is **100% offline** with zero tracking/ads/data collection, a simple GitHub Pages privacy policy stating "This app runs 100% offline and collects no personal data" works).
4. **App Content Forms:** Data safety ("No data collected"), Content rating (IARC — Everyone), Target audience, Ads ("No ads").
5. **Release:** Upload your **signed `.aab`** under **Testing → Internal testing** (or **Closed testing** — new personal accounts require 12+ testers for 14 days before Production!).
