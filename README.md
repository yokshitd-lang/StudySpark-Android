# StudySpark v3.6.0

100% offline-first Android student focus timer built with zero external dependencies and **zero `INTERNET` permission**.

## Highlights
- **Transparent Glass UI & Background Wallpapers (v3.6):** See-through glassmorphic styling across cards, **Start Focus** button, mode tabs, subject chips, telemetry bars, bottom nav, sidebar, inputs, and modals — paired with **7 built-in zero-network wallpapers** (`Off`, `Crimson Circuit`, `Midnight Nebula`, `Emerald Mist`, `Sunset Drift`, `Cyber Grid`, `Frosted Aurora`), **custom gallery photo upload** (persisted offline via IndexedDB with auto-resizing, zero storage permissions needed), and live **Glass Opacity**, **Glass Blur**, and **Wallpaper Dim** sliders. Eco Battery Saver preserves RGBA transparency while skipping GPU blur.
- **Background Live Timer & Notification Controls (v3.5):** Runs a low-overhead Android foreground service (`StudyTimerService`, `specialUse`) so your focus countdown keeps running even when you leave or close the app — with an ongoing notification showing live countdown, progress bar, blocked-app count, and **Pause/Resume**, **+5m**, and **Stop** actions (toggleable via Settings → *Background timer notification*).
- **Distraction App Blocker (v3.5):** Pick distracting apps from your installed launchable apps or 1-tap popular presets (`Instagram`, `YouTube`, `TikTok`, `Reddit`, `Snapchat`, `X / Twitter`, `WhatsApp`, `Discord`). During active Focus laps, opening a blocked app triggers an instant AMOLED Pit-Wall lock shield (`WindowManager` overlay / `AppBlockActivity` with live countdown & daily blocked counter).
- **Focus Timer & Supercar HUD:** Pomodoro, Deep 50, Sprint 15, Exam 120, Flowmodoro, Custom modes, 5m Quick Start, Driver XP & 8 Ranks, Super License modal, Strict Focus Shield, Nitro Boost, Rev animations, and live speedometer.
- **Pit-Wall Quick Settings Tile & Sport-Chrono Dial:** Single morphing Quick Settings tile (`Idle`, `Live`, `Final 60s Sprint`, `Pit Stop`, `Paused`) with a long-press pure-Java `Canvas` **Sport-Chrono Dial** featuring a red **Porsche 911** handle, precision red pointer arrow, 60 ticks, 1-minute snapping, and `−1m / +1m` controls.
- **6 Matching Pit-Wall Home Screen Widgets:** Focus & Daily Goal, Supercar Telemetry, Exam Countdown Radar, Music Studio Deck, Habits & Hydration, and Zen Focus (AMOLED `#050506` + `#141418` + `#F4F4F5` + `#EF4444`).
- **Offline Study Hub:** Tasks (recurring + sort), SM-2 Flashcards (Quiz Mode, Bulk Import, TTS Read & Hands-Free **🎙️ Auto** Voice Review), Exam Countdowns with readiness %, Timetable Planner with **Smart Exam Plan Generator**, 18-formula Offline Vault, and Notes with `.txt` export.
- **Music Studio (Offline Web Audio):** 15 procedural synth tracks, 7 soundscape presets, saved custom mixes, 3-band EQ, 2.6 s stereo reverb, tape delay, limiter, binaural/isochronic brainwave bus, 3-mode visualizer (`Bars`/`Wave`/`Orb`), **IndexedDB-persisted** local audio import, and Android media notification controls.
- **Analytics & Eco Battery Saver:** Check-in habits, water tracker, charts, `.json` / `.csv` / `.md` export, **Auto/On/Off Eco Battery Saver** (follows Android `PowerManager.isPowerSaveMode()`, cuts blurs, idle FPS, wake locks & background JS CPU), 9 themes, and Blue-Light tint filter.

## Building the APK (Offline SDK)
Requires Android SDK (`platforms/android-34` and `build-tools/35.0.0`) and JDK (`javac`/`keytool`):
```bash
./build-apk.sh
```
Outputs signed `StudySpark-v3.6-debug.apk`.

## Permissions
- `android.permission.VIBRATE` — tactile haptics
- `android.permission.POST_NOTIFICATIONS` — live timer controls, alerts, reminders, and media playback controls
- `android.permission.FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_SPECIAL_USE` — keeps the user-started focus countdown & optional blocker alive after leaving the app
- `android.permission.PACKAGE_USAGE_STATS` *(optional, user-granted)* — detects when a blocked app is opened during a focus lap
- `android.permission.SYSTEM_ALERT_WINDOW` *(optional, user-granted)* — draws the instant lock shield over blocked apps
- **No `INTERNET` permission** — all data stays locally on your device.
