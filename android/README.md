# Snowbound Valley — Android Studio Project

This folder is a complete, ready-to-open **Android Studio (Kotlin)** project containing the full compiled **Snowbound Valley** 3D game inside `app/src/main/assets/www/`.

## How to Open & Run on Your Phone
1. Open **Android Studio**.
2. Click **Open** and select this **`android`** folder (the one containing `settings.gradle.kts`).
3. Wait for **Gradle Sync** to finish (first time downloads Android dependencies).
4. Connect your Android phone with **USB Debugging** enabled (or pick an emulator with GPU acceleration).
5. Click the green **Run (▶)** button!

## What's Included
- Fullscreen **landscape** immersive mode (`sensorLandscape`)
- **Offline ES-module loading** via `androidx.webkit.WebViewAssetLoader` (no internet required to play!)
- **Hardware-accelerated WebGL2** rendering
- **Multi-touch controls** (virtual analog joystick, Drift, Boost, Q/E blade angle, Horn, Reset)
- Persistent **`localStorage` saves** across app restarts
- **Web Audio API** sound effects and winter music loop
- Android **Back button** pauses the game cleanly
- Custom **adaptive launcher icon** (mountain & red snowplow)

## Updating the Android Assets After Editing `src/`
From the root folder of the repo:
```bash
npm run build
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r dist/* android/app/src/main/assets/www/
```
(Or run `./sync-android.sh` on Mac/Linux, or `sync-android.bat` on Windows.)

## Building a Shareable APK
In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
The APK is saved in `android/app/build/outputs/apk/debug/app-debug.apk`.
