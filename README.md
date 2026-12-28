# StudySpark v3.4.0

100% offline-first Android student focus timer built with zero external dependencies and **zero `INTERNET` permission** (only `VIBRATE` and `POST_NOTIFICATIONS`).

## Highlights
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
Outputs signed `StudySpark-v3.4-debug.apk`.

## Permissions
- `android.permission.VIBRATE` — tactile haptics
- `android.permission.POST_NOTIFICATIONS` — timer alerts, reminders, and media playback controls
- **No `INTERNET` permission** — all data stays locally on your device.
