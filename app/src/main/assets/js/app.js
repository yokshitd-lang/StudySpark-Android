(function () {
  'use strict';

  const APP_VERSION = '3.8.0';
  const APP_ICON_URI = (document.getElementById('appFavicon') && document.getElementById('appFavicon').getAttribute('href')) || '';

  try {
    if (APP_ICON_URI && !document.querySelector('link[rel="manifest"]')) {
      const manifestObj = {
        name: 'StudySpark — Offline Student Focus Timer',
        short_name: 'StudySpark',
        display: 'standalone',
        background_color: '#f6f6f3',
        theme_color: '#f6f6f3',
        icons: [{ src: APP_ICON_URI, sizes: '192x192', type: 'image/png', purpose: 'any maskable' }]
      };
      const manifestBlob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = URL.createObjectURL(manifestBlob);
      document.head.appendChild(manifestLink);
    }
  } catch (e) {}

  /* ---------- NATIVE ANDROID BRIDGE ---------- */
  const hasNative = () => !!(window.AndroidBridge && typeof window.AndroidBridge.isNativeApp === 'function');
  const nativeBridge = {
    isNative: hasNative,
    haptic(kind) {
      if (state && state.settings && state.settings.haptics === false) return;
      try {
        if (hasNative()) window.AndroidBridge.vibrate(kind || 'light');
        else if (navigator.vibrate) navigator.vibrate(kind === 'success' ? [35, 45, 70] : 12);
      } catch (e) {}
    },
    speak(text) {
      const clean = String(text || '').trim();
      if (!clean) return false;
      try {
        if (hasNative() && typeof window.AndroidBridge.speak === 'function') {
          if (window.AndroidBridge.speak(clean)) return true;
        }
      } catch (e) {}
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(clean);
          u.rate = 0.96;
          window.speechSynthesis.speak(u);
          return true;
        }
      } catch (e) {}
      return false;
    },
    stopSpeaking() {
      try {
        if (hasNative() && typeof window.AndroidBridge.stopSpeaking === 'function') window.AndroidBridge.stopSpeaking();
        else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      } catch (e) {}
    },
    updateMediaNotification(title, subtitle, isPlaying) {
      try {
        if (hasNative() && typeof window.AndroidBridge.updateMediaNotification === 'function') {
          window.AndroidBridge.updateMediaNotification(String(title || 'StudySpark Music Studio'), String(subtitle || 'Offline Focus Audio'), !!isPlaying);
        }
      } catch (e) {}
    },
    clearMediaNotification() {
      try {
        if (hasNative() && typeof window.AndroidBridge.clearMediaNotification === 'function') {
          window.AndroidBridge.clearMediaNotification();
        }
      } catch (e) {}
    },
    setThemeColors(bgHex, isLight) {
      try {
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', bgHex);
        if (hasNative()) window.AndroidBridge.setThemeColors(bgHex, !!isLight);
      } catch (e) {}
    },
    setKeepScreenOn(enabled) {
      try { if (hasNative()) window.AndroidBridge.setKeepScreenOn(!!enabled); } catch (e) {}
    },
    hasNotifPermission() {
      try {
        if (hasNative()) return !!window.AndroidBridge.hasNotificationPermission();
        if ('Notification' in window) return Notification.permission === 'granted';
      } catch (e) {}
      return false;
    },
    requestNotifPermission() {
      try {
        if (hasNative()) window.AndroidBridge.requestNotificationPermission();
        else if ('Notification' in window && Notification.permission === 'default') {
          Notification.requestPermission().then(() => updateNotifStatusUI()).catch(() => {});
        }
      } catch (e) {}
    },
    showNotification(title, body) {
      try {
        if (hasNative()) { window.AndroidBridge.showNotification(title, body); return true; }
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body, icon: APP_ICON_URI, tag: 'studyspark-alert' });
          return true;
        }
      } catch (e) {}
      return false;
    },
    scheduleTimerNotification(title, body, delayMs) {
      try { if (hasNative() && delayMs > 2000) window.AndroidBridge.scheduleTimerNotification(title, body, Math.round(delayMs)); } catch (e) {}
    },
    cancelTimerNotification() {
      try { if (hasNative()) window.AndroidBridge.cancelTimerNotification(); } catch (e) {}
    },
    syncDailyReminder() {
      try {
        if (!hasNative()) return;
        const enabled = !!(state.settings.dailyReminderEnabled);
        const parts = String(state.settings.dailyReminderTime || '19:00').split(':');
        window.AndroidBridge.scheduleDailyReminder(Number(parts[0]) || 19, Number(parts[1]) || 0, enabled);
      } catch (e) {}
    },
    scheduleInactivityReminder() {
      try { if (hasNative()) window.AndroidBridge.scheduleInactivityReminder(getActiveCar().name); } catch (e) {}
    },
    saveFile(filename, content, mimeType) {
      try {
        if (hasNative()) { window.AndroidBridge.saveBackupFile(filename, content, mimeType || 'application/json'); return true; }
      } catch (e) {}
      try {
        const blob = new Blob([content], { type: mimeType || 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
      } catch (e) { return false; }
    },
    shareText(title, text) {
      try {
        if (hasNative()) { window.AndroidBridge.shareText(title, text); return true; }
        if (navigator.share) { navigator.share({ title, text }).catch(() => {}); return true; }
      } catch (e) {}
      copyToClipboard(text);
      showToast('Copied to clipboard!');
      return false;
    },
    syncTimerState(running, phase, mode, remSec, totalSec, cycle, streak, todayMin) {
      try {
        if (hasNative() && typeof window.AndroidBridge.syncTimerState === 'function') {
          window.AndroidBridge.syncTimerState(!!running, String(phase || 'focus'), String(mode || 'pomodoro'), Math.max(0, Math.round(remSec || 0)), Math.max(60, Math.round(totalSec || 1500)), Math.max(0, cycle || 0), Math.max(0, streak || 0), Math.max(0, todayMin || 0));
        }
      } catch (e) {}
    },
    getQuickTimerState() {
      try {
        if (hasNative() && typeof window.AndroidBridge.getQuickTimerStateJson === 'function') {
          return JSON.parse(window.AndroidBridge.getQuickTimerStateJson());
        }
      } catch (e) {}
      return null;
    },
    openChronoDial() {
      try {
        if (hasNative() && typeof window.AndroidBridge.openChronoDial === 'function') {
          window.AndroidBridge.openChronoDial();
          return true;
        }
      } catch (e) {}
      return false;
    },
    requestAddQuickTile() {
      try {
        if (hasNative() && typeof window.AndroidBridge.requestAddQuickTile === 'function') {
          return String(window.AndroidBridge.requestAddQuickTile());
        }
      } catch (e) {}
      return 'web';
    },
    isSystemPowerSaveMode() {
      try {
        if (hasNative() && typeof window.AndroidBridge.isSystemPowerSaveMode === 'function') {
          return !!window.AndroidBridge.isSystemPowerSaveMode();
        }
      } catch (e) {}
      return false;
    },
    setAudioPlaying(playing) {
      try {
        if (hasNative() && typeof window.AndroidBridge.setAudioPlaying === 'function') {
          window.AndroidBridge.setAudioPlaying(!!playing);
        }
      } catch (e) {}
    },
    getAppBlockerStatus() {
      try {
        if (hasNative() && typeof window.AndroidBridge.getAppBlockerStatusJson === 'function') {
          return JSON.parse(window.AndroidBridge.getAppBlockerStatusJson());
        }
      } catch (e) {}
      return null;
    },
    getInstalledApps() {
      try {
        if (hasNative() && typeof window.AndroidBridge.getInstalledAppsJson === 'function') {
          const arr = JSON.parse(window.AndroidBridge.getInstalledAppsJson());
          return Array.isArray(arr) ? arr : [];
        }
      } catch (e) {}
      return null;
    },
    setBlockedPackages(pkgs) {
      try {
        if (hasNative() && typeof window.AndroidBridge.setBlockedPackagesCsv === 'function') {
          window.AndroidBridge.setBlockedPackagesCsv(Array.isArray(pkgs) ? pkgs.join(',') : '');
        }
      } catch (e) {}
    },
    setBlockerEnabled(enabled) {
      try {
        if (hasNative() && typeof window.AndroidBridge.setBlockerEnabled === 'function') {
          window.AndroidBridge.setBlockerEnabled(!!enabled);
        }
      } catch (e) {}
    },
    setLiveNotifEnabled(enabled) {
      try {
        if (hasNative() && typeof window.AndroidBridge.setLiveNotifEnabled === 'function') {
          window.AndroidBridge.setLiveNotifEnabled(!!enabled);
        }
      } catch (e) {}
    },
    openUsageAccessSettings() {
      try {
        if (hasNative() && typeof window.AndroidBridge.openUsageAccessSettings === 'function') {
          window.AndroidBridge.openUsageAccessSettings();
          return true;
        }
      } catch (e) {}
      return false;
    },
    openOverlaySettings() {
      try {
        if (hasNative() && typeof window.AndroidBridge.openOverlaySettings === 'function') {
          window.AndroidBridge.openOverlaySettings();
          return true;
        }
      } catch (e) {}
      return false;
    }
  };

  /* ---------- CONSTANTS & DATA CATALOGS ---------- */
  const STORAGE_KEY = 'studyspark_offline_v1';
  const IDB_NAME = 'StudySparkOfflineDB';
  const IDB_STORE = 'state';
  const CIRCUMFERENCE = 2 * Math.PI * 106;

  const THEME_META = {
    'minimal-light': { bg: '#f6f6f3', light: true },
    'daylight':      { bg: '#f4f3fa', light: true },
    'night-study':   { bg: '#07080d', light: false },
    'obsidian':      { bg: '#0c0c0e', light: false },
    'violet':        { bg: '#0f1016', light: false },
    'terracotta':    { bg: '#161110', light: false },
    'forest':        { bg: '#0c1410', light: false },
    'sunset':        { bg: '#160f1c', light: false },
    'cyber':         { bg: '#081113', light: false }
  };

  const DRIVER_RANKS = [
    { lv: 1, name: 'Rookie', minXp: 0 },
    { lv: 2, name: 'Street Racer', minXp: 300 },
    { lv: 3, name: 'Track Day', minXp: 800 },
    { lv: 4, name: 'GT3 Driver', minXp: 1600 },
    { lv: 5, name: 'Pro Racer', minXp: 2800 },
    { lv: 6, name: 'Endurance Legend', minXp: 4500 },
    { lv: 7, name: 'Apex Master', minXp: 7000 },
    { lv: 8, name: 'F1 Champion', minXp: 10000 }
  ];

  const PAINT_FINISHES = [
    { id: 'auto',   label: 'Subject', color: null },
    { id: 'red',    label: 'Guards Red', hex: '#e63222' },
    { id: 'black',  label: 'Stealth Black', hex: '#18181b', dark: true },
    { id: 'blue',   label: 'Miami Blue', hex: '#0ea5e9' },
    { id: 'green',  label: 'Acid Green', hex: '#22c55e' },
    { id: 'gold',   label: 'Solar Gold', hex: '#eab308' },
    { id: 'violet', label: 'Purple Haze', hex: '#8b5cf6' }
  ];

  const HEADLIGHT_TINTS = {
    white:  { s0: '#fffce0', s1: '#fff6b8', dot: '#fffde7' },
    blue:   { s0: '#e0f2fe', s1: '#38bdf8', dot: '#bae6fd' },
    yellow: { s0: '#fef08a', s1: '#f59e0b', dot: '#fde047' }
  };

  const P911_TRIMS = [
    { id: 'gt3rs',   label: 'GT3 RS Wing' },
    { id: 'carrera', label: 'Carrera Clean' },
    { id: 'turbos',  label: 'Turbo S Quad' },
    { id: 'track',   label: 'Track Spec Kit' }
  ];

  const GARAGE_CARS = [
    { id: 'porsche', name: 'Porsche 911', engine: 'Flat-6', redline: '9,000 RPM!', pitch: 1.0, redUri: 'assets/images/cars/porsche-911-red.png', blackUri: 'assets/images/cars/porsche-911-black.png' },
    { id: 'bmw', name: 'BMW M4 Comp', engine: 'Twin-Turbo I6', redline: '7,200 RPM!', pitch: 0.82, redUri: 'assets/images/cars/bmw-m4-red.png', blackUri: 'assets/images/cars/bmw-m4-black.png' },
    { id: 'lambo', name: 'Lamborghini Huracán', engine: 'V10', redline: '8,500 RPM!', pitch: 1.18, redUri: 'assets/images/cars/lambo-huracan-red.png', blackUri: 'assets/images/cars/lambo-huracan-black.png' },
    { id: 'ferrari', name: 'Ferrari 488 Pista', engine: 'Twin-Turbo V8', redline: '8,000 RPM!', pitch: 1.10, redUri: 'assets/images/cars/ferrari-488-red.png', blackUri: 'assets/images/cars/ferrari-488-black.png' }
  ];

  const QUOTES = [
    '"Discipline is choosing between what you want now and what you want most."',
    '"Small daily improvements over time lead to stunning exam results."',
    '"You do not need to see the whole staircase, just take the first 25 minutes."',
    '"Focus is a superpower in a distracted world. Guard your next block."',
    '"Consistency beats intensity. Keep the flame alive today."',
    '"One focused hour offline beats four distracted hours online."',
    '"Active recall turns reading into remembering."',
    '"Your future self is watching your next 25 minutes."'
  ];

  const BREAK_TIPS = [
    '20-20-20 Rule: Look at something 20 feet away for 20 seconds to relax eye strain.',
    'Drink a glass of water and roll your shoulders back 5 times.',
    'Stand up and stretch your wrists, neck, and lower back.',
    'Step away from screens briefly — let your memory consolidate what you studied.'
  ];

  const MOOD_META = {
    energized: { emoji: '⚡', label: 'Energized' },
    calm:      { emoji: '😌', label: 'Calm' },
    tired:     { emoji: '😴', label: 'Tired' },
    stressed:  { emoji: '😤', label: 'Stressed' }
  };

  const CHECKIN_ITEMS = [
    { id: 'stretched', icon: '🚶', label: 'Stretched' },
    { id: 'slept',     icon: '😴', label: '7h+ Sleep' },
    { id: 'revised',   icon: '🧠', label: 'Reviewed Cards' },
    { id: 'planned',   icon: '🗓️', label: 'Planned Day' }
  ];

  const BUILTIN_FORMULAS = [
    { id: 'f1', cat: 'Maths', title: 'Quadratic Formula', expr: 'x = (-b ± √(b² - 4ac)) / 2a', note: 'Roots of ax² + bx + c = 0' },
    { id: 'f2', cat: 'Maths', title: 'Pythagorean Theorem', expr: 'a² + b² = c²', note: 'Right-angle triangle sides' },
    { id: 'f3', cat: 'Maths', title: 'Arithmetic Progression Sum', expr: 'Sₙ = n/2 × [2a + (n-1)d]', note: 'Sum of first n terms' },
    { id: 'f4', cat: 'Maths', title: 'Compound Interest', expr: 'A = P(1 + r/n)^(nt)', note: 'Principal P, rate r, time t' },
    { id: 'f5', cat: 'Maths', title: 'Derivative Power Rule', expr: 'd/dx (xⁿ) = n · xⁿ⁻¹', note: 'Calculus differentiation' },
    { id: 'f6', cat: 'Physics', title: "Ohm's Law", expr: 'V = I × R', note: 'Voltage, current, resistance' },
    { id: 'f7', cat: 'Physics', title: "Newton's Second Law", expr: 'F = m × a', note: 'Force in Newtons (N)' },
    { id: 'f8', cat: 'Physics', title: 'Kinetic Energy', expr: 'KE = ½ m v²', note: 'Energy of motion (Joules)' },
    { id: 'f9', cat: 'Physics', title: 'Gravitational Potential Energy', expr: 'PE = m g h', note: 'g ≈ 9.81 m/s²' },
    { id: 'f10', cat: 'Physics', title: 'Equation of Motion', expr: 'v² = u² + 2as', note: 'Uniform acceleration' },
    { id: 'f11', cat: 'Physics', title: 'Lens / Mirror Formula', expr: '1/f = 1/v - 1/u', note: 'Focal length f (thin lens)' },
    { id: 'f12', cat: 'Chemistry', title: 'Ideal Gas Law', expr: 'PV = nRT', note: 'R = 8.314 J/(mol·K)' },
    { id: 'f13', cat: 'Chemistry', title: 'Molarity', expr: 'M = n / V(L)', note: 'Moles of solute per liter' },
    { id: 'f14', cat: 'Chemistry', title: 'pH Scale', expr: 'pH = -log₁₀[H⁺]', note: 'Neutral water = 7 at 25°C' },
    { id: 'f15', cat: 'Chemistry', title: 'Gibbs Free Energy', expr: 'ΔG = ΔH - TΔS', note: 'Spontaneous when ΔG < 0' },
    { id: 'f16', cat: 'Biology', title: 'Photosynthesis', expr: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', note: 'Driven by light & chlorophyll' },
    { id: 'f17', cat: 'Biology', title: 'Cellular Respiration', expr: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP', note: 'Occurs in mitochondria' },
    { id: 'f18', cat: 'CS', title: 'Binary Search Complexity', expr: 'T(n) = O(log n)', note: 'Requires sorted array' }
  ];

  const NOTE_TEMPLATES = {
    cornell: '=== CUES / QUESTIONS ===\n• Key question 1?\n• Key question 2?\n\n=== NOTES ===\n• Main idea:\n• Example:\n\n=== SUMMARY ===\n→ ',
    revision: '=== CHAPTER REVISION ===\n• Core definitions:\n• Must-memorize formulas:\n• Common traps:\n☐ Practice 5 questions\n',
    mistake: '=== MISTAKE LOG ===\n• Question / Topic:\n• What went wrong:\n• Correct approach:\n• Rule to remember:\n'
  };

  const SOUND_PRESETS = [
    { id: 'deep_exam', label: '🧠 Deep Exam', pl: 'gamma', mix: { master: 60, synth: 65, rain: 0, ocean: 0, fire: 0, typing: 0, brown: 45, vinyl: 0, binaural: 30, binauralMode: '40', reverb: 30, eqBass: 2, eqMid: 0, eqTreble: -2 } },
    { id: 'rain_lib',  label: '📚 Rainy Library', pl: 'rain', mix: { master: 70, synth: 75, rain: 55, ocean: 0, fire: 15, typing: 28, brown: 10, vinyl: 15, binaural: 0, binauralMode: '0', reverb: 50, eqBass: 3, eqMid: -1, eqTreble: -2 } },
    { id: 'night_drv', label: '🏎️ Midnight Drive', pl: 'highway', mix: { master: 68, synth: 85, rain: 20, ocean: 0, fire: 0, typing: 0, brown: 18, vinyl: 22, binaural: 12, binauralMode: '14', reverb: 40, eqBass: 4, eqMid: 0, eqTreble: 1 } },
    { id: 'morning',   label: '🌅 Morning Calm', pl: 'acoustic', mix: { master: 60, synth: 80, rain: 0, ocean: 40, fire: 0, typing: 0, brown: 5, vinyl: 0, binaural: 8, binauralMode: '10', reverb: 35, eqBass: 1, eqMid: 1, eqTreble: 1 } },
    { id: 'campfire',  label: '🔥 Cozy Study', pl: 'piano_felt', mix: { master: 66, synth: 80, rain: 15, ocean: 0, fire: 55, typing: 0, brown: 12, vinyl: 30, binaural: 0, binauralMode: '0', reverb: 55, eqBass: 3, eqMid: 0, eqTreble: -2 } },
    { id: 'pure40',    label: '⚡ Pure 40Hz', pl: 'gamma', mix: { master: 55, synth: 30, rain: 0, ocean: 0, fire: 0, typing: 0, brown: 0, vinyl: 0, binaural: 50, binauralMode: '40', reverb: 15, eqBass: 0, eqMid: 0, eqTreble: 0 } },
    { id: 'ambient_only', label: '🌧️ Rain Only', pl: 'rain', mix: { master: 72, synth: 0, rain: 68, ocean: 25, fire: 12, typing: 0, brown: 25, vinyl: 12, binaural: 0, binauralMode: '0', reverb: 20, eqBass: 2, eqMid: 0, eqTreble: -1 } }
  ];

  const PLAYLISTS = [
    { id: 'gamma_lofi', name: '40Hz Gamma Beats', desc: '40Hz gamma + warm Rhodes & swung beat', icon: '⚡', cat: 'waves', key: 'Am', voice: 'rhodes', bpm: 78, swing: 0.08, bass: true, beat: true, arp: true, binaural: 40, isochronic: true,
      chords: [[220.00, 261.63, 329.63, 392.00], [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 392.00], [261.63, 329.63, 392.00, 493.88]] },
    { id: 'gamma', name: '40Hz Gamma Focus', desc: 'Deep 40Hz binaural + evolving drone', icon: '🧠', cat: 'waves', key: 'D', voice: 'pad', bpm: 58, swing: 0, bass: true, beat: false, arp: false, binaural: 40, isochronic: true,
      chords: [[146.83, 220.00, 293.66, 369.99], [164.81, 246.94, 329.63, 415.30]] },
    { id: 'gamma_synth', name: '40Hz Gamma Pulse', desc: 'Synthwave arps + bass for math & code', icon: '🚀', cat: 'waves', key: 'Dm', voice: 'synth', bpm: 88, swing: 0, bass: true, beat: true, arp: true, binaural: 40, isochronic: true,
      chords: [[146.83, 220.00, 293.66, 349.23], [130.81, 196.00, 261.63, 329.63], [164.81, 246.94, 329.63, 392.00], [116.54, 174.61, 233.08, 293.66]] },
    { id: 'gamma_rain', name: '40Hz Gamma Rain', desc: '40Hz waves + Rhodes over soft night rain', icon: '🌧️', cat: 'waves', key: 'G', voice: 'rhodes', bpm: 54, swing: 0.04, bass: true, beat: false, arp: false, binaural: 40, isochronic: true, rainBoost: true,
      chords: [[196.00, 246.94, 293.66, 392.00], [174.61, 220.00, 261.63, 349.23], [164.81, 196.00, 246.94, 329.63]] },
    { id: 'piano_felt', name: 'Felt Piano Study', desc: 'Intimate soft piano arpeggios & reverb', icon: '🎹', cat: 'beats', key: 'C', voice: 'piano', bpm: 66, swing: 0.05, bass: false, beat: false, arp: true, binaural: 0,
      chords: [[261.63, 329.63, 392.00, 493.88], [220.00, 261.63, 329.63, 392.00], [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 349.23]] },
    { id: 'acoustic', name: 'Morning Acoustic', desc: 'Fingerpicked warm plucks & light shaker', icon: '🎸', cat: 'beats', key: 'G', voice: 'pluck', bpm: 82, swing: 0.06, bass: true, beat: true, softBeat: true, arp: true, binaural: 0,
      chords: [[196.00, 246.94, 293.66, 392.00], [146.83, 220.00, 293.66, 369.99], [164.81, 196.00, 246.94, 329.63], [130.81, 196.00, 261.63, 329.63]] },
    { id: 'lofi', name: 'Lo-Fi Study Beats', desc: 'Jazzy 7th Rhodes + swung kick/snare/hat', icon: '🎧', cat: 'beats', key: 'F', voice: 'rhodes', bpm: 74, swing: 0.11, bass: true, beat: true, arp: true, binaural: 0,
      chords: [[261.63, 329.63, 392.00, 493.88], [220.00, 261.63, 329.63, 392.00], [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 392.00]] },
    { id: 'highway', name: 'Night Highway', desc: 'Dreamy synthwave bass & midnight arps', icon: '🏎️', cat: 'beats', key: 'C', voice: 'synth', bpm: 92, swing: 0, bass: true, beat: true, arp: true, binaural: 14,
      chords: [[130.81, 196.00, 246.94, 293.66], [110.00, 164.81, 220.00, 261.63], [146.83, 220.00, 261.63, 329.63], [123.47, 196.00, 246.94, 293.66]] },
    { id: 'alpha', name: '10Hz Alpha Chill', desc: 'Calm flow & relaxed memory recall', icon: '🌊', cat: 'waves', key: 'G', voice: 'pad', bpm: 56, swing: 0, bass: true, beat: false, arp: false, binaural: 10,
      chords: [[196.00, 293.66, 392.00, 493.88], [220.00, 329.63, 440.00, 523.25]] },
    { id: 'space', name: 'Deep Space Drone', desc: 'Ultra-low detuned stereo pad for reading', icon: '🌌', cat: 'waves', key: 'Am', voice: 'pad', bpm: 36, swing: 0, bass: true, beat: false, arp: false, binaural: 6,
      chords: [[110.00, 164.81, 220.00, 261.63], [98.00, 146.83, 196.00, 246.94]] },
    { id: 'ocean', name: 'Ocean Waves', desc: 'Coastal surf swell + soft harmonic pads', icon: '🏖️', cat: 'nature', key: 'F', voice: 'pad', bpm: 46, swing: 0, bass: false, beat: false, arp: false, binaural: 0, oceanBoost: true,
      chords: [[174.61, 261.63, 329.63], [196.00, 293.66, 392.00]] },
    { id: 'forest', name: 'Forest Wind', desc: 'Pine breeze + sparse wind-chime plucks', icon: '🌲', cat: 'nature', key: 'Dm', voice: 'pluck', bpm: 44, swing: 0, bass: false, beat: false, arp: true, binaural: 8, oceanBoost: true,
      chords: [[146.83, 220.00, 293.66, 329.63], [174.61, 220.00, 261.63, 349.23]] },
    { id: 'rain', name: 'Midnight Library', desc: 'Steady rainfall + sparse felt piano', icon: '📚', cat: 'nature', key: 'Dm', voice: 'piano', bpm: 50, swing: 0.04, bass: false, beat: false, arp: true, binaural: 6, rainBoost: true,
      chords: [[146.83, 220.00, 293.66, 349.23], [130.81, 196.00, 246.94, 329.63]] },
    { id: 'cafe', name: 'Warm Hearth Synth', desc: 'Cozy lounge Rhodes + gentle vinyl glow', icon: '☕', cat: 'nature', key: 'G', voice: 'rhodes', bpm: 64, swing: 0.06, bass: true, beat: false, arp: false, binaural: 0,
      chords: [[246.94, 293.66, 369.99, 440.00], [196.00, 246.94, 293.66, 369.99]] },
    { id: 'zen', name: 'Zen Temple Bells', desc: 'FM singing bowls & shimmering reverb', icon: '🎋', cat: 'nature', key: 'C5', voice: 'bell', bpm: 48, swing: 0, bass: false, beat: false, arp: true, binaural: 8,
      chords: [[261.63, 293.66, 329.63, 392.00, 440.00]] }
  ];

  const DEFAULT_STATE = () => {
    const examDate = new Date();
    examDate.setDate(examDate.getDate() + 45);
    return {
      profileName: 'Racer',
      bonusXp: 0,
      cleanRuns: 0,
      quizCorrect: 0,
      theme: 'minimal-light',
      selectedCar: 'porsche',
      porscheTrim: 'gt3rs',
      carPaint: 'auto',
      driveMode: 'sport',
      circuit: 'MONZA',
      headlightTint: 'white',
      prevDayTheme: 'minimal-light',
      settings: {
        pomodoro: 25,
        shortBreak: 5,
        longBreak: 15,
        customFocus: 40,
        customBreak: 8,
        dailyGoal: 120,
        autoBreak: false,
        autoMusic: true,
        subjectTheme: true,
        keepScreenOn: true,
        batterySaver: 'auto',
        haptics: true,
        strictMode: false,
        blockedApps: [],
        blockerEnabled: true,
        liveNotifEnabled: true,
        glassEnabled: true,
        glassOpacity: 0,
        glassBlur: 0,
        wallpaperPreset: 'auto-car',
        wallpaperDim: 10,
        transparentResetV38: true,
        blueLight: 0,
        dailyReminderEnabled: false,
        dailyReminderTime: '19:00',
        chime: 'zen'
      },
      subjects: [
        { id: 'math', name: 'Maths', color: '#ff4d2e' },
        { id: 'physics', name: 'Physics', color: '#0ea5e9' },
        { id: 'chemistry', name: 'Chemistry', color: '#d97706' },
        { id: 'biology', name: 'Biology', color: '#16a34a' },
        { id: 'social', name: 'Social', color: '#8b5cf6' },
        { id: 'other', name: 'Other', color: '#18181b' }
      ],
      selectedSubjectId: 'math',
      activeTaskId: null,
      tasks: [
        { id: 't1', title: 'Solve 10 Quadratic Equations', subjectId: 'math', priority: 'high', est: 2, donePomos: 0, done: false, daily: false },
        { id: 't2', title: 'Revise Refraction & Lenses notes', subjectId: 'physics', priority: 'med', est: 2, donePomos: 0, done: false, daily: false },
        { id: 't3', title: 'Revise 10 formula cards', subjectId: 'chemistry', priority: 'low', est: 1, donePomos: 0, done: false, daily: true }
      ],
      exams: [
        {
          id: 'e1', name: 'Final Board Exams', subjectId: 'math', date: localDateKey(examDate), syllabusPct: 35,
          milestones: [
            { id: 'm1', text: 'Complete Algebra chapters', done: true },
            { id: 'm2', text: 'Solve 3 past papers', done: false }
          ]
        }
      ],
      flashcards: [
        { id: 'c1', subjectId: 'physics', q: "What is Ohm's Law formula?", a: 'V = I × R (Voltage = Current × Resistance)', box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 },
        { id: 'c2', subjectId: 'biology', q: 'What is the powerhouse of the cell?', a: 'Mitochondria — generates ATP through cellular respiration.', box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 },
        { id: 'c3', subjectId: 'math', q: 'Quadratic Formula for ax² + bx + c = 0', a: 'x = (-b ± √(b² - 4ac)) / 2a', box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 },
        { id: 'c4', subjectId: 'chemistry', q: 'Ideal Gas Law equation?', a: 'PV = nRT', box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 }
      ],
      planBlocks: [
        { id: 'p1', start: '16:00', end: '17:00', subjectId: 'math', title: 'Quadratic & Trigonometry practice', done: false },
        { id: 'p2', start: '17:30', end: '18:15', subjectId: 'physics', title: 'Optics numericals & ray diagrams', done: false }
      ],
      customFormulas: [],
      notes: {
        math: '• Quadratic formula: x = (-b ± √(b² - 4ac)) / 2a\n• Discriminant Δ = b² - 4ac'
      },
      checkins: {},
      lastHabitResetDate: localDateKey(new Date()),
      sessions: [],
      samplePreviewActive: false,
      streakFreezes: 1,
      lastSyncedAt: null,
      lastOpenedAt: Date.now(),
      lastInactivityNotifAt: 0,
      syncQueueCount: 0,
      timerSnapshot: null,
      customMixes: [],
      music: {
        playlistId: 'gamma_lofi',
        master: 65, synth: 80, rain: 25, ocean: 0, fire: 0, typing: 0, brown: 15, vinyl: 20, binaural: 10,
        binauralMode: 'auto', reverb: 35, tempo: 100, eqBass: 2, eqMid: 0, eqTreble: -1,
        vizMode: 'bars', shuffle: false, duckOnBreak: true, autoRotate: false
      }
    };
  };

  function localDateKey(dateObj) {
    const d = dateObj || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function normalizeState(parsed) {
    const def = DEFAULT_STATE();
    if (!parsed || typeof parsed !== 'object') return def;
    const m = Object.assign({}, def, parsed);
    m.settings = Object.assign({}, def.settings, parsed.settings || {});
    m.settings.blockedApps = Array.isArray(m.settings.blockedApps) ? m.settings.blockedApps.filter(Boolean) : [];
    m.settings.blockerEnabled = m.settings.blockerEnabled !== false;
    m.settings.liveNotifEnabled = m.settings.liveNotifEnabled !== false;
    m.settings.glassEnabled = m.settings.glassEnabled !== false;
    if (!m.settings.transparentResetV38) {
      m.settings.glassEnabled = true;
      m.settings.glassOpacity = 0;
      m.settings.glassBlur = 0;
      m.settings.wallpaperDim = 10;
      m.settings.transparentResetV38 = true;
    } else {
      m.settings.glassOpacity = Math.max(0, Math.min(100, Number(m.settings.glassOpacity ?? 0)));
      m.settings.glassBlur = Math.max(0, Math.min(24, Number(m.settings.glassBlur ?? 0)));
      m.settings.wallpaperDim = Math.max(0, Math.min(80, Number(m.settings.wallpaperDim ?? 10)));
    }
    m.settings.wallpaperPreset = typeof m.settings.wallpaperPreset === 'string' ? m.settings.wallpaperPreset : 'auto-car';
    m.music = Object.assign({}, def.music, parsed.music || {});
    m.customMixes = Array.isArray(parsed.customMixes) ? parsed.customMixes : [];
    m.notes = Object.assign({}, def.notes, parsed.notes || {});
    m.checkins = (parsed.checkins && typeof parsed.checkins === 'object') ? parsed.checkins : {};
    m.subjects = Array.isArray(parsed.subjects) && parsed.subjects.length ? parsed.subjects : def.subjects;
    if (!m.subjects.some(s => s.id === 'other')) m.subjects.push({ id: 'other', name: 'Other', color: '#18181b' });
    m.tasks = Array.isArray(parsed.tasks) ? parsed.tasks.map(t => Object.assign({ priority: 'med', est: 1, donePomos: 0, done: false, daily: false }, t)) : def.tasks;
    m.exams = Array.isArray(parsed.exams) ? parsed.exams.map(e => Object.assign({ subjectId: m.subjects[0].id, syllabusPct: 0, milestones: [] }, e)) : def.exams;
    m.flashcards = Array.isArray(parsed.flashcards) ? parsed.flashcards.map(c => Object.assign({ subjectId: m.subjects[0].id, box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 }, c)) : def.flashcards;
    m.planBlocks = Array.isArray(parsed.planBlocks) ? parsed.planBlocks : def.planBlocks;
    m.customFormulas = Array.isArray(parsed.customFormulas) ? parsed.customFormulas : [];
    m.sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
    if (!m.subjects.some(s => s.id === m.selectedSubjectId)) m.selectedSubjectId = m.subjects[0].id;
    // Daily recurring tasks auto-reset
    const today = localDateKey(new Date());
    if (m.lastHabitResetDate !== today) {
      m.tasks.forEach(t => { if (t.daily) { t.done = false; t.donePomos = 0; } });
      m.lastHabitResetDate = today;
    }
    return m;
  }

  /* ---------- RUNTIME STATE ---------- */
  let state = DEFAULT_STATE();
  let currentView = 'focus';
  let currentStudyTab = 'tasks';
  let taskFilter = 'all';
  let taskSort = 'priority';
  let cardMode = 'study'; // study | quiz
  let cardDeckFilter = 'all';
  let cardDueOnly = false;
  let cardSearch = '';
  let cardIdx = 0;
  let cardFlipped = false;
  let formulaCat = 'All';
  let formulaSearch = '';
  let notesSubjectId = 'math';
  let selectedMood = 'energized';
  let sessionDistractions = 0;
  let examMilestoneAlerted = { half: false, last15: false };
  let quiz = { score: 0, total: 0, streak: 0, answered: false, correctId: null };
  let quoteIdx = 0;
  let breakTipIdx = 0;
  let pendingModalSession = null;
  let selectedRating = 5;
  let isManualModal = false;
  let revving = false;
  let nitroActive = false;
  let leftWithUnsaved = false;
  let playlistCat = 'all';
  let localTracks = [];
  let activeLocalTrackId = null;
  let musicMuted = false;
  let vizPeaks = new Array(32).fill(0);

  let breath = { active: false, intervalId: null, step: 0, secLeft: 4 };
  let musicSleep = { mode: '0', endAtMs: null, intervalId: null };
  let timer = {
    mode: 'pomodoro', phase: 'focus', running: false,
    totalSeconds: 25 * 60, remainingSeconds: 25 * 60, elapsedSeconds: 0,
    cycleCount: 0, intervalId: null, lastTickMs: null
  };

  /* ---------- PERSISTENCE ---------- */
  function openIDB() {
    return new Promise((resolve, reject) => {
      try {
        if (!window.indexedDB) return reject(new Error('No IDB'));
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
  }

  function snapshotTimerState() {
    if (timer.elapsedSeconds > 0 || timer.running) {
      state.timerSnapshot = {
        mode: timer.mode, phase: timer.phase, running: timer.running,
        totalSeconds: timer.totalSeconds, remainingSeconds: timer.remainingSeconds,
        elapsedSeconds: timer.elapsedSeconds, cycleCount: timer.cycleCount,
        savedAtMs: Date.now()
      };
    } else state.timerSnapshot = null;
  }

  function saveState(queueChange) {
    if (queueChange) state.syncQueueCount = (state.syncQueueCount || 0) + 1;
    snapshotTimerState();
    const serialized = JSON.stringify(state);
    try { localStorage.setItem(STORAGE_KEY, serialized); } catch (e) {}
    openIDB().then(db => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, 'snapshot');
    }).catch(() => {});
  }

  function loadState(callback) {
    let loaded = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { state = normalizeState(JSON.parse(raw)); loaded = true; }
    } catch (e) {}
    openIDB().then(db => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('snapshot');
      req.onsuccess = () => {
        if (!loaded && req.result) {
          try { state = normalizeState(JSON.parse(req.result)); } catch (e) {}
        }
        callback();
      };
      req.onerror = () => callback();
    }).catch(() => callback());
  }

  /* ---------- XP & RANKS ---------- */
  function getTotalXp() {
    const mins = (state.sessions || []).reduce((a, s) => a + (s.minutes || 0), 0);
    return mins * 10 + (state.bonusXp || 0);
  }

  function getRankInfo(xp) {
    let cur = DRIVER_RANKS[0];
    let next = DRIVER_RANKS[1] || null;
    for (let i = 0; i < DRIVER_RANKS.length; i++) {
      if (xp >= DRIVER_RANKS[i].minXp) {
        cur = DRIVER_RANKS[i];
        next = DRIVER_RANKS[i + 1] || null;
      }
    }
    const pct = next ? Math.min(100, Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100)) : 100;
    return { cur, next, pct, xp };
  }

  function awardXp(pts, label) {
    const prevLv = getRankInfo(getTotalXp()).cur.lv;
    state.bonusXp = (state.bonusXp || 0) + pts;
    const after = getRankInfo(getTotalXp());
    if (after.cur.lv > prevLv) {
      launchConfetti();
      showToast(`🏆 LEVEL UP! Lv.${after.cur.lv} ${after.cur.name}!`);
      nativeBridge.haptic('success');
    } else if (label) {
      showToast(`+${pts} XP • ${label}`);
    }
  }

  /* ---------- TOAST & CONFETTI ---------- */
  let toastTimeout = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function launchConfetti() {
    if (isEcoMode()) return;
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#9b8cff', '#eab354', '#4ade80', '#38bdf8', '#fb7185', '#ff4d2e', '#2dd4bf'];
    const pieces = Array.from({ length: 78 }, () => ({
      x: canvas.width * 0.5 + (Math.random() - 0.5) * 150,
      y: canvas.height * 0.42,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 11 - 3,
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      life: 1
    }));
    let frame = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vrot; p.life -= 0.014;
        if (p.life > 0) {
          ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      });
      if (++frame < 85) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(step);
  }

  /* ---------- STUDIO-GRADE OFFLINE WEB AUDIO ENGINE ---------- */
  const audioEngine = {
    ctx: null, masterGain: null, musicBus: null, eqBass: null, eqMid: null, eqTreble: null,
    limiter: null, reverbNode: null, reverbSend: null, delayNode: null, delayFeedback: null, delaySend: null,
    analyser: null, playing: false, chordTimer: null, typingTimer: null, autoRotateTimer: null,
    stepIdx: 0, layers: {}, binauralNodes: null,
    localAudioEl: null, localMediaSource: null,

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master Bus -> Limiter -> Analyser -> Destination
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 18;
      this.limiter.ratio.value = 6;
      this.limiter.attack.value = 0.008;
      this.limiter.release.value = 0.22;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      // 3-Band EQ Bus
      this.eqBass = this.ctx.createBiquadFilter();
      this.eqBass.type = 'lowshelf';
      this.eqBass.frequency.value = 180;

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.value = 1200;
      this.eqMid.Q.value = 0.9;

      this.eqTreble = this.ctx.createBiquadFilter();
      this.eqTreble.type = 'highshelf';
      this.eqTreble.frequency.value = 5200;

      this.eqBass.connect(this.eqMid);
      this.eqMid.connect(this.eqTreble);
      this.eqTreble.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Music Bus (controlled independently from ambient layers + break ducking)
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.7;
      this.musicBus.connect(this.eqBass);

      // Procedural Stereo Reverb Convolver
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.35;
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(2.6, 2.4);
      this.musicBus.connect(this.reverbSend);
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.eqBass);

      // Subtle Tape Echo Delay (feeds into musicBus & reverb for lush depth)
      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 0.16;
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1900;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.28;
      this.delaySend.connect(this.delayNode);
      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.musicBus);

      this.setupAmbientLayers();
      this.applyFx();
    },

    createReverbImpulse(seconds, decay) {
      const rate = this.ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const buf = this.ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1 - i / len, decay);
          const white = (Math.random() * 2 - 1) * env;
          lp = lp * 0.62 + white * 0.38; // warm dark hall tail
          d[i] = lp * 0.72;
        }
      }
      return buf;
    },

    createNoiseBuffer(type) {
      const rate = this.ctx.sampleRate, length = rate * 2.5;
      const buf = this.ctx.createBuffer(1, length, rate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'brown') { data[i] = (lastOut + 0.02 * w) / 1.02; lastOut = data[i]; data[i] *= 3.2; }
        else if (type === 'vinyl') { data[i] = Math.random() > 0.9972 ? (Math.random() * 2 - 1) * 0.42 : w * 0.02; }
        else if (type === 'fire') { data[i] = Math.random() > 0.9984 ? (Math.random() * 2 - 1) * 0.92 : ((lastOut + 0.08 * w) / 1.08) * 0.62; lastOut = data[i]; }
        else { data[i] = (lastOut + 0.14 * w) / 1.14; lastOut = data[i]; }
      }
      return buf;
    },

    setupAmbientLayers() {
      const specs = [
        { key: 'rain', type: 'pink', freq: 1150, q: 0.65 },
        { key: 'brown', type: 'brown', freq: 240, q: 0.7 },
        { key: 'vinyl', type: 'vinyl', freq: 2500, q: 0.8 },
        { key: 'fire', type: 'fire', freq: 920, q: 0.9 },
        { key: 'ocean', type: 'pink', freq: 520, q: 1.1, wave: true }
      ];
      specs.forEach(s => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(s.type);
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = s.freq; filter.Q.value = s.q;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        src.connect(filter);
        if (s.wave) {
          const lfo = this.ctx.createOscillator(), d = this.ctx.createGain();
          lfo.type = 'sine'; lfo.frequency.value = 0.11; d.gain.value = 340;
          lfo.connect(d); d.connect(filter.frequency); lfo.start();
        }
        filter.connect(gain); gain.connect(this.eqBass); src.start();
        this.layers[s.key] = gain;
      });
    },

    ensureLocalAudioEl() {
      if (this.localAudioEl) return this.localAudioEl;
      const el = document.createElement('audio');
      el.loop = false;
      el.crossOrigin = 'anonymous';
      el.addEventListener('timeupdate', () => updateLocalTrackProgress());
      el.addEventListener('loadedmetadata', () => updateLocalTrackProgress());
      el.addEventListener('ended', () => {
        if (!localTracks.length) return;
        const idx = localTracks.findIndex(t => t.id === activeLocalTrackId);
        const nextIdx = state.music.shuffle && localTracks.length > 1
          ? (idx + 1 + Math.floor(Math.random() * (localTracks.length - 1))) % localTracks.length
          : (idx + 1) % localTracks.length;
        activeLocalTrackId = localTracks[nextIdx].id;
        this.start();
      });
      this.localAudioEl = el;
      try {
        this.localMediaSource = this.ctx.createMediaElementSource(el);
        this.localMediaSource.connect(this.musicBus);
      } catch (e) {}
      return el;
    },

    applyFx() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.eqBass) this.eqBass.gain.setTargetAtTime(Number(state.music.eqBass ?? 2), now, 0.06);
      if (this.eqMid) this.eqMid.gain.setTargetAtTime(Number(state.music.eqMid ?? 0), now, 0.06);
      if (this.eqTreble) this.eqTreble.gain.setTargetAtTime(Number(state.music.eqTreble ?? -1), now, 0.06);
      if (this.reverbSend) this.reverbSend.gain.setTargetAtTime((Number(state.music.reverb ?? 35) / 100) * 0.68, now, 0.08);
    },

    getEffectiveBinauralHz(pl) {
      const mode = state.music.binauralMode || 'auto';
      if (mode === 'auto') return (pl && pl.binaural) || 0;
      return Number(mode) || 0;
    },

    updateVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const pl = PLAYLISTS.find(p => p.id === state.music.playlistId) || PLAYLISTS[0];
      const rainBoost = pl.rainBoost ? 18 : 0, oceanBoost = pl.oceanBoost ? 28 : 0;
      const duckMult = (state.music.duckOnBreak !== false && timer.phase !== 'focus') ? 0.35 : 1.0;
      const masterTarget = (this.playing && !musicMuted) ? (state.music.master / 100) * 0.68 * duckMult : 0.0001;
      this.masterGain.gain.setTargetAtTime(masterTarget, now, this.playing ? 0.12 : 0.16);
      if (this.musicBus) {
        const synthLvl = ((state.music.synth ?? 80) / 100) * 0.92;
        this.musicBus.gain.setTargetAtTime(synthLvl, now, 0.08);
      }
      if (this.layers.rain) this.layers.rain.gain.setTargetAtTime((Math.min(100, (state.music.rain || 0) + rainBoost) / 100) * 0.36, now, 0.08);
      if (this.layers.ocean) this.layers.ocean.gain.setTargetAtTime((Math.min(100, (state.music.ocean || 0) + oceanBoost) / 100) * 0.42, now, 0.12);
      if (this.layers.fire) this.layers.fire.gain.setTargetAtTime(((state.music.fire || 0) / 100) * 0.44, now, 0.08);
      if (this.layers.brown) this.layers.brown.gain.setTargetAtTime(((state.music.brown || 0) / 100) * 0.42, now, 0.08);
      if (this.layers.vinyl) this.layers.vinyl.gain.setTargetAtTime(((state.music.vinyl || 0) / 100) * 0.34, now, 0.08);
      if (this.binauralNodes) {
        this.binauralNodes.gain.gain.setTargetAtTime(((state.music.binaural || 0) / 100) * 0.2, now, 0.1);
      }
      if (this.playing) this.syncTypingTimer();
      this.applyFx();
    },

    startBinaural(diffHz, useIsochronic) {
      this.stopBinaural();
      if (!this.ctx || !diffHz || diffHz <= 0) return;
      const baseFreq = diffHz >= 30 ? 200 : diffHz >= 10 ? 185 : 150;
      const oscL = this.ctx.createOscillator(), oscR = this.ctx.createOscillator();
      const merger = this.ctx.createChannelMerger(2), gain = this.ctx.createGain();
      oscL.type = 'sine'; oscR.type = 'sine';
      oscL.frequency.value = baseFreq; oscR.frequency.value = baseFreq + diffHz;
      gain.gain.value = ((state.music.binaural || 0) / 100) * 0.2;
      oscL.connect(merger, 0, 0); oscR.connect(merger, 0, 1);
      // Binaural bypasses EQ & reverb so L/R phase delta stays pure
      merger.connect(gain); gain.connect(this.masterGain);
      oscL.start(); oscR.start();
      let isoOsc = null, lfo = null;
      if (useIsochronic || diffHz >= 30) {
        isoOsc = this.ctx.createOscillator();
        const isoAmp = this.ctx.createGain();
        lfo = this.ctx.createOscillator();
        const lfoDepth = this.ctx.createGain();
        isoOsc.type = 'sine'; isoOsc.frequency.value = 240; isoAmp.gain.value = 0.032;
        lfo.type = 'sine'; lfo.frequency.value = diffHz; lfoDepth.gain.value = 0.028;
        lfo.connect(lfoDepth); lfoDepth.connect(isoAmp.gain);
        isoOsc.connect(isoAmp); isoAmp.connect(gain);
        isoOsc.start(); lfo.start();
      }
      this.binauralNodes = { oscL, oscR, isoOsc, lfo, gain };
    },

    stopBinaural() {
      if (!this.binauralNodes) return;
      try {
        this.binauralNodes.oscL.stop(); this.binauralNodes.oscR.stop();
        if (this.binauralNodes.isoOsc) this.binauralNodes.isoOsc.stop();
        if (this.binauralNodes.lfo) this.binauralNodes.lfo.stop();
      } catch (e) {}
      this.binauralNodes = null;
    },

    playKeyClick() {
      if (!this.ctx || !this.playing || !(state.music.typing > 0)) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1500 + Math.random() * 680, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.026);
      const vol = (state.music.typing / 100) * 0.095;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);
      osc.connect(g); g.connect(this.eqBass);
      osc.start(now); osc.stop(now + 0.038);
    },

    connectWithPan(node, panVal) {
      if (this.ctx.createStereoPanner && typeof panVal === 'number') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, panVal));
        node.connect(p);
        p.connect(this.musicBus);
      } else {
        node.connect(this.musicBus);
      }
    },

    playVoiceNote(freq, startAt, dur, voice, vel, pan) {
      const v = vel || 0.08;
      if (voice === 'rhodes') {
        const osc1 = this.ctx.createOscillator(), osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
        osc1.type = 'sine'; osc1.frequency.value = freq;
        osc2.type = 'triangle'; osc2.frequency.value = freq * 2.002;
        f.type = 'lowpass'; f.frequency.setValueAtTime(1350, startAt); f.frequency.exponentialRampToValueAtTime(520, startAt + dur);
        const og2 = this.ctx.createGain(); og2.gain.value = 0.16;
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(v, startAt + 0.025);
        g.gain.exponentialRampToValueAtTime(v * 0.35, startAt + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur + 0.18);
        osc1.connect(f); osc2.connect(og2); og2.connect(f); f.connect(g);
        this.connectWithPan(g, pan);
        osc1.start(startAt); osc2.start(startAt);
        osc1.stop(startAt + dur + 0.24); osc2.stop(startAt + dur + 0.24);
      } else if (voice === 'piano') {
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
        osc.type = 'triangle'; osc.frequency.value = freq;
        f.type = 'lowpass'; f.frequency.setValueAtTime(1600, startAt); f.frequency.exponentialRampToValueAtTime(340, startAt + dur);
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(v * 1.15, startAt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + Math.min(dur * 1.25, 3.2));
        osc.connect(f); f.connect(g);
        this.connectWithPan(g, pan);
        g.connect(this.delaySend);
        osc.start(startAt); osc.stop(startAt + 3.3);
      } else if (voice === 'pluck') {
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
        osc.type = 'sawtooth'; osc.frequency.value = freq;
        f.type = 'lowpass'; f.Q.value = 1.6;
        f.frequency.setValueAtTime(2100, startAt); f.frequency.exponentialRampToValueAtTime(380, startAt + 0.55);
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(v * 0.9, startAt + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + Math.min(dur, 1.35));
        osc.connect(f); f.connect(g);
        this.connectWithPan(g, pan);
        g.connect(this.delaySend);
        osc.start(startAt); osc.stop(startAt + 1.4);
      } else if (voice === 'bell') {
        // FM singing bell overtone
        const car = this.ctx.createOscillator(), mod = this.ctx.createOscillator(), mg = this.ctx.createGain(), g = this.ctx.createGain();
        car.type = 'sine'; car.frequency.value = freq;
        mod.type = 'sine'; mod.frequency.value = freq * 2.756;
        mg.gain.setValueAtTime(freq * 0.65, startAt); mg.gain.exponentialRampToValueAtTime(1, startAt + 1.2);
        g.gain.setValueAtTime(0.0001, startAt); g.gain.linearRampToValueAtTime(v * 0.95, startAt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + Math.max(2.4, dur));
        mod.connect(mg); mg.connect(car.frequency); car.connect(g);
        this.connectWithPan(g, pan);
        g.connect(this.delaySend);
        car.start(startAt); mod.start(startAt);
        car.stop(startAt + Math.max(2.5, dur + 0.1)); mod.stop(startAt + Math.max(2.5, dur + 0.1));
      } else if (voice === 'synth') {
        [-5, 5].forEach(det => {
          const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
          osc.type = 'sawtooth'; osc.frequency.value = freq; osc.detune.value = det;
          f.type = 'lowpass'; f.Q.value = 1.4;
          f.frequency.setValueAtTime(620, startAt); f.frequency.linearRampToValueAtTime(1350, startAt + dur * 0.35); f.frequency.exponentialRampToValueAtTime(420, startAt + dur);
          g.gain.setValueAtTime(0.0001, startAt); g.gain.linearRampToValueAtTime(v * 0.38, startAt + 0.06);
          g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur + 0.1);
          osc.connect(f); f.connect(g);
          this.connectWithPan(g, det < 0 ? -0.35 : 0.35);
          osc.start(startAt); osc.stop(startAt + dur + 0.15);
        });
      } else {
        // Lush evolving stereo pad
        [-6, 6].forEach(det => {
          const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
          osc.type = 'triangle'; osc.frequency.value = freq; osc.detune.value = det;
          f.type = 'lowpass'; f.frequency.value = 680;
          g.gain.setValueAtTime(0.0001, startAt);
          g.gain.linearRampToValueAtTime(v * 0.52, startAt + Math.min(0.65, dur * 0.3));
          g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur + 0.35);
          osc.connect(f); f.connect(g);
          this.connectWithPan(g, det < 0 ? -0.45 : 0.45);
          osc.start(startAt); osc.stop(startAt + dur + 0.45);
        });
      }
    },

    playChord(freqs, dur, voice) {
      if (!this.ctx || !this.playing) return;
      const now = this.ctx.currentTime;
      freqs.forEach((f, idx) => {
        const strum = voice === 'bell' ? idx * 0.32 : voice === 'pluck' ? idx * 0.045 : idx * 0.025;
        const pan = ((idx % 2 === 0 ? -1 : 1) * 0.28);
        this.playVoiceNote(f, now + strum, dur, voice, voice === 'pad' ? 0.068 : 0.06, pan);
      });
    },

    playSubBass(freq, dur) {
      if (!this.ctx || !this.playing) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = Math.max(45, freq / 2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g); g.connect(this.eqBass);
      osc.start(now); osc.stop(now + dur + 0.08);
    },

    playSoftKick(atTime, soft) {
      if (!this.ctx || !this.playing) return;
      const t = atTime || this.ctx.currentTime;
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(soft ? 92 : 118, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.14);
      g.gain.setValueAtTime(soft ? 0.11 : 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      osc.connect(g); g.connect(this.musicBus);
      osc.start(t); osc.stop(t + 0.22);
    },

    playBrushedSnare(atTime) {
      if (!this.ctx || !this.playing) return;
      const t = atTime || this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer('pink');
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1450; bp.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      src.connect(bp); bp.connect(g); g.connect(this.musicBus);
      src.start(t); src.stop(t + 0.16);
    },

    playHiHat(atTime, accent) {
      if (!this.ctx || !this.playing) return;
      const t = atTime || this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer('pink');
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(accent ? 0.042 : 0.022, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(hp); hp.connect(g); g.connect(this.musicBus);
      src.start(t); src.stop(t + 0.055);
    },

    start() {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.playing = true;
      if (this.chordTimer) { clearInterval(this.chordTimer); this.chordTimer = null; }
      if (this.typingTimer) { clearInterval(this.typingTimer); this.typingTimer = null; }
      if (this.autoRotateTimer) { clearInterval(this.autoRotateTimer); this.autoRotateTimer = null; }

      const pl = PLAYLISTS.find(p => p.id === state.music.playlistId) || PLAYLISTS[0];
      const brainHz = this.getEffectiveBinauralHz(pl);
      if (brainHz > 0) this.startBinaural(brainHz, !!pl.isochronic);
      else this.stopBinaural();

      // Local imported audio track vs procedural synth
      if (activeLocalTrackId) {
        const lt = localTracks.find(t => t.id === activeLocalTrackId);
        if (lt) {
          const el = this.ensureLocalAudioEl();
          if (el.src !== lt.url) el.src = lt.url;
          el.playbackRate = (Number(state.music.tempo || 100) / 100);
          el.play().catch(() => {});
          this.syncTypingTimer();
          nativeBridge.setAudioPlaying(true);
          nativeBridge.updateMediaNotification(lt.name, 'Local Audio • Offline', true);
          this.updateVolumes();
          renderMusicUI();
          scheduleRenderLoop();
          return;
        }
      } else if (this.localAudioEl) {
        this.localAudioEl.pause();
      }

      const tempoMult = Math.max(0.75, Math.min(1.25, (Number(state.music.tempo || 100) / 100)));
      const beatMs = Math.round((60 / (pl.bpm * tempoMult)) * 1000);
      this.stepIdx = 0;

      const tickStep = () => {
        if (!this.playing || activeLocalTrackId) return;
        const barStep = this.stepIdx % 8; // 8 eighth-notes per bar
        const chordIdx = Math.floor(this.stepIdx / 8) % pl.chords.length;
        const chord = pl.chords[chordIdx];
        const barDur = (beatMs * 4) / 1000;
        const swingOffset = (barStep % 2 === 1 && pl.swing) ? (beatMs / 1000) * pl.swing : 0;
        const now = this.ctx.currentTime + swingOffset;

        if (barStep === 0) {
          this.playChord(chord, barDur, pl.voice || 'rhodes');
          if (pl.bass) this.playSubBass(chord[0], barDur * 0.92);
        }
        if (pl.arp && (barStep === 2 || barStep === 4 || barStep === 5 || barStep === 7)) {
          if (Math.random() > 0.25) {
            const note = chord[barStep % chord.length] * (barStep === 7 ? 2 : 1);
            this.playVoiceNote(note, now, Math.min(1.4, barDur * 0.45), pl.voice === 'pad' ? 'piano' : (pl.voice || 'piano'), 0.036, (Math.random() - 0.5) * 0.7);
          }
        }
        if (pl.beat) {
          if (barStep === 0 || (barStep === 4 && !pl.softBeat) || (barStep === 5 && !pl.softBeat && Math.random() > 0.55)) {
            this.playSoftKick(now, !!pl.softBeat);
          }
          if ((barStep === 2 || barStep === 6) && !pl.softBeat) {
            this.playBrushedSnare(now);
          }
          if (barStep % 2 === 1 || pl.softBeat) {
            this.playHiHat(now, barStep === 3 || barStep === 7);
          }
        }
        this.stepIdx++;
      };

      tickStep();
      this.chordTimer = setInterval(tickStep, Math.round(beatMs / 2));
      this.syncTypingTimer();
      nativeBridge.setAudioPlaying(true);
      nativeBridge.updateMediaNotification(pl.name, (brainHz > 0 ? `${brainHz}Hz • ` : '') + 'Offline Music Studio', true);

      if (state.music.autoRotate) {
        this.autoRotateTimer = setInterval(() => {
          if (this.playing && !activeLocalTrackId) cycleMusicTrack(1, true);
        }, 4 * 60 * 1000);
      }

      this.updateVolumes();
      renderMusicUI();
      scheduleRenderLoop();
    },

    syncTypingTimer() {
      const wantTyping = this.playing && Number(state.music.typing || 0) > 0;
      if (wantTyping && !this.typingTimer) {
        this.typingTimer = setInterval(() => { if (Math.random() > 0.35) this.playKeyClick(); }, 185);
      } else if (!wantTyping && this.typingTimer) {
        clearInterval(this.typingTimer);
        this.typingTimer = null;
      }
    },

    stop() {
      this.playing = false;
      if (this.chordTimer) { clearInterval(this.chordTimer); this.chordTimer = null; }
      if (this.typingTimer) { clearInterval(this.typingTimer); this.typingTimer = null; }
      if (this.autoRotateTimer) { clearInterval(this.autoRotateTimer); this.autoRotateTimer = null; }
      if (this.localAudioEl) this.localAudioEl.pause();
      this.stopBinaural();
      this.updateVolumes();
      nativeBridge.setAudioPlaying(false);
      nativeBridge.clearMediaNotification();
      // Suspend Web Audio hardware mixer thread when silent to save battery
      setTimeout(() => {
        if (!this.playing && this.ctx && this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
          this.ctx.suspend().catch(() => {});
        }
      }, 220);
      renderMusicUI();
      if (typeof drawVisualizerOnce === 'function') drawVisualizerOnce();
    },

    toggle() {
      nativeBridge.haptic('light');
      if (this.playing) this.stop(); else this.start();
    },

    playChime() {
      const style = state.settings.chime;
      if (style === 'off') return;
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const now = this.ctx.currentTime;
      if (style === 'piano') {
        [261.63, 329.63, 392.00, 523.25].forEach((f, i) => {
          this.playVoiceNote(f, now + i * 0.09, 2.2, 'piano', 0.14, (i - 1.5) * 0.2);
        });
        return;
      }
      const notes = style === 'zen' ? [528, 792] : style === 'chime' ? [523.25, 659.25, 783.99] : [660, 880];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = style === 'pulse' ? 'triangle' : 'sine'; osc.frequency.value = freq;
        const t = now + i * 0.16;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (style === 'zen' ? 1.8 : 0.9));
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 1.9);
      });
    },

    playNitroWhoosh() {
      this.init(); if (!this.ctx) return; if (this.ctx.state === 'suspended') this.ctx.resume();
      const now = this.ctx.currentTime, src = this.ctx.createBufferSource(); src.buffer = this.createNoiseBuffer('pink');
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(340, now); bp.frequency.exponentialRampToValueAtTime(3400, now + 0.52); bp.frequency.exponentialRampToValueAtTime(420, now + 1.05);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.32, now + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      src.connect(bp); bp.connect(g); g.connect(this.ctx.destination); src.start(now); src.stop(now + 1.15);
    },

    playFlat6Rev(pitchMult) {
      const dm = state.driveMode === 'track' ? 1.12 : state.driveMode === 'eco' ? 0.88 : 1.0;
      const pm = (pitchMult || 1.0) * dm;
      this.init(); if (!this.ctx) return; if (this.ctx.state === 'suspended') this.ctx.resume();
      const now = this.ctx.currentTime, shaper = this.ctx.createWaveShaper(), curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = (i * 2) / 256 - 1; curve[i] = Math.tanh(x * 2.8); }
      shaper.curve = curve;
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(280, now); filter.frequency.exponentialRampToValueAtTime(2600, now + 0.44); filter.frequency.exponentialRampToValueAtTime(360, now + 1.25);
      const gain = this.ctx.createGain(); gain.gain.setValueAtTime(0.001, now); gain.gain.linearRampToValueAtTime(0.26, now + 0.09); gain.gain.linearRampToValueAtTime(0.22, now + 0.48); gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.32);
      shaper.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      [{ m: 1, t: 'sawtooth', g: 0.45 }, { m: 1.5, t: 'sawtooth', g: 0.32 }, { m: 2.005, t: 'triangle', g: 0.28 }, { m: 3.01, t: 'sine', g: 0.18 }].forEach(h => {
        const osc = this.ctx.createOscillator(), og = this.ctx.createGain();
        osc.type = h.t; og.gain.value = h.g;
        osc.frequency.setValueAtTime(64 * h.m * pm, now); osc.frequency.exponentialRampToValueAtTime(295 * h.m * pm, now + 0.44); osc.frequency.exponentialRampToValueAtTime(76 * h.m * pm, now + 1.26);
        osc.connect(og); og.connect(shaper); osc.start(now); osc.stop(now + 1.34);
      });
      [0.58, 0.74, 0.91].forEach(offset => {
        const popSrc = this.ctx.createBufferSource(); popSrc.buffer = this.createNoiseBuffer('pink');
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 720 + Math.random() * 480; bp.Q.value = 1.8;
        const pg = this.ctx.createGain(), t = now + offset;
        pg.gain.setValueAtTime(0.001, t); pg.gain.linearRampToValueAtTime(0.24, t + 0.012); pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        popSrc.connect(bp); bp.connect(pg); pg.connect(this.ctx.destination); popSrc.start(t); popSrc.stop(t + 0.11);
      });
    }
  };

  function cycleMusicTrack(dir, autoFromTimer) {
    if (localTracks.length && (activeLocalTrackId || playlistCat === 'local')) {
      const idx = Math.max(0, localTracks.findIndex(t => t.id === activeLocalTrackId));
      const next = state.music.shuffle && localTracks.length > 1
        ? (idx + 1 + Math.floor(Math.random() * (localTracks.length - 1))) % localTracks.length
        : (idx + dir + localTracks.length) % localTracks.length;
      activeLocalTrackId = localTracks[next].id;
      if (audioEngine.playing) audioEngine.start(); else renderMusicUI();
      return;
    }
    const idx = Math.max(0, PLAYLISTS.findIndex(p => p.id === state.music.playlistId));
    const nextIdx = state.music.shuffle && PLAYLISTS.length > 1
      ? (idx + 1 + Math.floor(Math.random() * (PLAYLISTS.length - 1))) % PLAYLISTS.length
      : (idx + dir + PLAYLISTS.length) % PLAYLISTS.length;
    state.music.playlistId = PLAYLISTS[nextIdx].id;
    activeLocalTrackId = null;
    saveState(false);
    if (audioEngine.playing) {
      audioEngine.start();
      if (autoFromTimer) showToast(`Auto-switched: ${PLAYLISTS[nextIdx].name}`);
    } else renderMusicUI();
  }

  function updateLocalTrackProgress() {
    const el = audioEngine.localAudioEl;
    const wrap = document.getElementById('localTrackProgressWrap');
    if (!wrap || !el || !activeLocalTrackId) { if (wrap) wrap.style.display = 'none'; return; }
    wrap.style.display = 'flex';
    const cur = el.currentTime || 0, dur = isFinite(el.duration) ? el.duration : 0;
    document.getElementById('localCurTime').textContent = formatMMSS(cur);
    document.getElementById('localDurTime').textContent = dur > 0 ? formatMMSS(dur) : '--:--';
    const sl = document.getElementById('localSeekSlider');
    if (sl && dur > 0 && document.activeElement !== sl) sl.value = String(Math.round((cur / dur) * 100));
  }

  /* ---------- SLEEP TIMER ---------- */
  function setMusicSleepMode(modeVal) {
    musicSleep.mode = String(modeVal || '0');
    if (musicSleep.intervalId) { clearInterval(musicSleep.intervalId); musicSleep.intervalId = null; }
    const remEl = document.getElementById('musicSleepRemaining');
    if (musicSleep.mode === '0' || musicSleep.mode === 'session') {
      musicSleep.endAtMs = null;
      if (remEl) remEl.textContent = musicSleep.mode === 'session' ? 'Ends w/ timer' : '';
      return;
    }
    musicSleep.endAtMs = Date.now() + (Number(musicSleep.mode) || 0) * 60 * 1000;
    const tick = () => {
      const leftMs = (musicSleep.endAtMs || 0) - Date.now();
      if (leftMs <= 0) {
        audioEngine.stop(); setMusicSleepMode('0');
        const sel = document.getElementById('musicSleepSelect'); if (sel) sel.value = '0';
        showToast('Music sleep timer finished.');
        return;
      }
      if (remEl) remEl.textContent = formatMMSS(Math.ceil(leftMs / 1000));
    };
    tick();
    musicSleep.intervalId = setInterval(tick, 1000);
  }

  /* ---------- 3-MODE VISUALIZER & SKY SCENE ---------- */
  const skyStars = Array.from({ length: 42 }, (_, i) => ({ x: ((i * 73) % 100) / 100, y: ((i * 37) % 62) / 100, r: 0.7 + (i % 3) * 0.55, phase: i * 0.9, speed: 0.015 + (i % 4) * 0.008 }));
  const skyClouds = [{ x: 0.14, y: 0.13, scale: 1.0, speed: 0.00018 }, { x: 0.68, y: 0.21, scale: 0.78, speed: 0.00012 }, { x: 0.40, y: 0.08, scale: 0.62, speed: 0.00015 }];
  let shootingStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 }, skyTick = 0;

  let renderRafId = null, lastRenderMs = 0, cachedAccent = '#ff4d2e', cachedGold = '#f59e0b';
  function refreshVizColors() {
    const cs = getComputedStyle(document.documentElement);
    cachedAccent = cs.getPropertyValue('--accent').trim() || '#ff4d2e';
    cachedGold = cs.getPropertyValue('--gold').trim() || '#f59e0b';
  }
  function isEcoMode() {
    const mode = (state && state.settings && state.settings.batterySaver) || 'auto';
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return nativeBridge.isSystemPowerSaveMode();
  }
  function updateSmartKeepScreenOn() {
    const want = !!(timer && timer.running) && (state.settings.keepScreenOn !== false) && !isEcoMode();
    nativeBridge.setKeepScreenOn(want);
  }
  function applyBatterySaverMode() {
    const eco = isEcoMode();
    document.body.classList.toggle('eco-mode', eco);
    const lbl = document.getElementById('ecoStatusLabel');
    if (lbl) {
      const m = (state.settings && state.settings.batterySaver) || 'auto';
      lbl.textContent = eco
        ? (m === 'auto' ? 'Active (Android Battery Saver ON)' : 'Active • Low CPU/GPU & 0 idle FPS')
        : 'Auto follows system • Cuts blurs & FPS';
    }
    updateSmartKeepScreenOn();
    if (eco) {
      stopRenderLoop();
      drawVisualizerOnce();
      if (currentView === 'focus') drawSkyScene();
    } else {
      scheduleRenderLoop();
    }
  }
  function stopRenderLoop() {
    if (renderRafId !== null) { cancelAnimationFrame(renderRafId); renderRafId = null; }
  }
  function needsContinuousRender() {
    if (document.hidden) return false;
    if (currentView === 'music' && audioEngine.playing) return true;
    if (currentView === 'focus' && timer.running && !isEcoMode()) return true;
    return false;
  }
  function scheduleRenderLoop() {
    if (!needsContinuousRender()) { stopRenderLoop(); return; }
    if (renderRafId !== null) return;
    lastRenderMs = 0;
    renderRafId = requestAnimationFrame(drawVisualizer);
  }
  function drawVisualizerOnce() {
    refreshVizColors();
    const canvas = document.getElementById('visualizerCanvas');
    if (!canvas || currentView !== 'music') return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height))) {
      canvas.width = Math.floor(rect.width); canvas.height = Math.floor(rect.height);
    }
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const accent = cachedAccent, gold = cachedGold;
    const vizMode = state.music.vizMode || 'bars';

    if (vizMode === 'wave') {
      const td = new Uint8Array(audioEngine.analyser ? audioEngine.analyser.fftSize : 128);
      if (audioEngine.analyser && audioEngine.playing) audioEngine.analyser.getByteTimeDomainData(td);
      else td.fill(128);
      ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.beginPath();
      const slice = w / (td.length - 1);
      for (let i = 0; i < td.length; i++) {
        const y = (td[i] / 255) * (h - 14) + 7;
        if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i * slice, y);
      }
      ctx.stroke();
    } else if (vizMode === 'orb') {
      let energy = audioEngine.playing ? 0.25 : 0.08;
      if (audioEngine.analyser && audioEngine.playing) {
        const fd = new Uint8Array(audioEngine.analyser.frequencyBinCount);
        audioEngine.analyser.getByteFrequencyData(fd);
        energy = (fd.slice(0, 12).reduce((a, b) => a + b, 0) / (12 * 255)) * 0.9 + 0.14;
      }
      const cx = w / 2, cy = h / 2, baseR = Math.min(w, h) * 0.18 + energy * Math.min(w, h) * 0.24;
      const grad = ctx.createRadialGradient(cx, cy, baseR * 0.15, cx, cy, baseR * 1.35);
      grad.addColorStop(0, gold); grad.addColorStop(0.55, accent); grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad; ctx.globalAlpha = audioEngine.playing ? 0.72 : 0.28;
      ctx.beginPath(); ctx.arc(cx, cy, baseR * 1.35, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2); ctx.stroke();
    } else {
      const bars = 32, gap = 3.5, barW = Math.max(2.5, (w - gap * (bars + 1)) / bars);
      let freqData = null;
      if (audioEngine.analyser && audioEngine.playing) {
        freqData = new Uint8Array(audioEngine.analyser.frequencyBinCount);
        audioEngine.analyser.getByteFrequencyData(freqData);
      }
      const g = ctx.createLinearGradient(0, h, 0, 8);
      g.addColorStop(0, accent); g.addColorStop(1, gold);
      for (let i = 0; i < bars; i++) {
        const norm = freqData ? (freqData[i % freqData.length] / 255) : (audioEngine.playing ? 0.28 : 0.07 + 0.03 * Math.sin(skyTick * 0.04 + i));
        const bh = Math.max(5, norm * (h - 20));
        vizPeaks[i] = Math.max(bh, (vizPeaks[i] || 0) - 0.85);
        const x = gap + i * (barW + gap), y = h - bh - 6;
        ctx.fillStyle = g; ctx.globalAlpha = audioEngine.playing ? (0.48 + norm * 0.52) : 0.28;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, barW, bh, 3); else ctx.rect(x, y, barW, bh);
        ctx.fill();
        ctx.fillStyle = gold; ctx.globalAlpha = audioEngine.playing ? 0.85 : 0.2;
        ctx.fillRect(x, Math.max(4, h - vizPeaks[i] - 9), barW, 2.2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawVisualizer(ts) {
    renderRafId = null;
    if (!needsContinuousRender()) return;
    const minInterval = isEcoMode() ? 84 : (currentView === 'focus' ? 120 : 50); // ~12fps Eco, ~8fps sky, ~20fps viz
    if (!lastRenderMs || (ts - lastRenderMs) >= minInterval) {
      lastRenderMs = ts || performance.now();
      if (currentView === 'music') drawVisualizerOnce();
      else if (currentView === 'focus') drawSkyScene();
    }
    renderRafId = requestAnimationFrame(drawVisualizer);
  }

  function drawSkyScene() {
    const canvas = document.getElementById('skySceneCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const w = Math.floor(rect.width), h = Math.floor(rect.height);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h); skyTick++;
    const isDark = !(state.theme === 'minimal-light' || state.theme === 'daylight');
    if (isDark) {
      const mx = w - 42, my = 40;
      const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 38);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.22)'); halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 38, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(254, 243, 199, 0.88)'; ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(mx + 4.5, my - 2.5, 8.8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      skyStars.forEach(st => {
        ctx.fillStyle = `rgba(241, 245, 255, ${(0.28 + 0.65 * (0.5 + 0.5 * Math.sin(skyTick * st.speed + st.phase))).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); ctx.fill();
      });
      if (!shootingStar.active && skyTick % 260 === 40) shootingStar = { active: true, x: w * (0.15 + Math.random() * 0.45), y: h * (0.06 + Math.random() * 0.14), vx: 3.4, vy: 1.5, life: 1 };
      if (shootingStar.active) {
        ctx.strokeStyle = `rgba(255, 251, 235, ${(shootingStar.life * 0.75).toFixed(2)})`; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(shootingStar.x, shootingStar.y); ctx.lineTo(shootingStar.x - shootingStar.vx * 8, shootingStar.y - shootingStar.vy * 8); ctx.stroke();
        shootingStar.x += shootingStar.vx; shootingStar.y += shootingStar.vy; shootingStar.life -= 0.032;
        if (shootingStar.life <= 0) shootingStar.active = false;
      }
    } else {
      const sx = w - 44, sy = 40;
      const sunGlow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 52);
      sunGlow.addColorStop(0, 'rgba(251, 191, 36, 0.34)'); sunGlow.addColorStop(0.55, 'rgba(251, 146, 60, 0.10)'); sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(sx, sy, 52, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(skyTick * 0.003); ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.72)'; ctx.beginPath(); ctx.arc(sx, sy, 9.5, 0, Math.PI * 2); ctx.fill();
      skyClouds.forEach(cl => {
        cl.x += cl.speed; if (cl.x > 1.15) cl.x = -0.18;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.13)';
        ctx.beginPath(); ctx.arc(cl.x * w, cl.y * h, 13 * cl.scale, 0, Math.PI * 2);
        ctx.arc(cl.x * w + 12 * cl.scale, cl.y * h - 4 * cl.scale, 15 * cl.scale, 0, Math.PI * 2);
        ctx.arc(cl.x * w + 26 * cl.scale, cl.y * h, 12 * cl.scale, 0, Math.PI * 2); ctx.fill();
      });
    }
  }

  /* ---------- BREATHING ASSISTANT ---------- */
  const BREATH_PHASES = [
    { label: 'Inhale Slowly', expand: true }, { label: 'Hold Gently', expand: true },
    { label: 'Exhale Slowly', expand: false }, { label: 'Hold Relaxed', expand: false }
  ];
  function stopBreathing() {
    breath.active = false;
    if (breath.intervalId) { clearInterval(breath.intervalId); breath.intervalId = null; }
    const orb = document.getElementById('breathOrb'), ph = document.getElementById('breathPhase'), sec = document.getElementById('breathSec'), btn = document.getElementById('breathToggleBtn');
    if (orb) orb.classList.remove('expand'); if (ph) ph.textContent = 'Box Breathing'; if (sec) sec.textContent = '4-4-4-4 calm reset'; if (btn) btn.textContent = 'Start';
  }
  function toggleBreathing() {
    if (breath.active) { stopBreathing(); return; }
    nativeBridge.haptic('light');
    breath.active = true; breath.step = 0; breath.secLeft = 4;
    const btn = document.getElementById('breathToggleBtn'); if (btn) btn.textContent = 'Stop';
    const render = () => {
      const info = BREATH_PHASES[breath.step];
      const orb = document.getElementById('breathOrb'), ph = document.getElementById('breathPhase'), sec = document.getElementById('breathSec');
      if (orb) orb.classList.toggle('expand', info.expand);
      if (ph) ph.textContent = info.label;
      if (sec) sec.textContent = `${breath.secLeft}s remaining`;
    };
    render();
    breath.intervalId = setInterval(() => {
      if (--breath.secLeft <= 0) { breath.step = (breath.step + 1) % 4; breath.secLeft = 4; }
      render();
    }, 1000);
  }

  /* ---------- TIMER ENGINE ---------- */
  function getModeDuration(mode, phase) {
    if (mode === 'deep') return phase === 'focus' ? 50 * 60 : 10 * 60;
    if (mode === 'sprint') return phase === 'focus' ? 15 * 60 : 3 * 60;
    if (mode === 'exam') return phase === 'focus' ? 120 * 60 : 15 * 60;
    if (mode === 'custom') return phase === 'focus' ? (state.settings.customFocus || 40) * 60 : (state.settings.customBreak || 8) * 60;
    if (mode === 'flow') return phase === 'focus' ? 0 : Math.max(5 * 60, Math.round(timer.elapsedSeconds / 5));
    if (phase === 'shortBreak') return state.settings.shortBreak * 60;
    if (phase === 'longBreak') return state.settings.longBreak * 60;
    return state.settings.pomodoro * 60;
  }

  function setTimerMode(mode, phase) {
    pauseTimer(false); stopBreathing();
    timer.mode = mode; timer.phase = phase || 'focus'; timer.elapsedSeconds = 0;
    timer.totalSeconds = getModeDuration(mode, timer.phase);
    timer.remainingSeconds = timer.totalSeconds;
    sessionDistractions = 0;
    examMilestoneAlerted = { half: false, last15: false };
    if (timer.phase !== 'focus') breakTipIdx = (breakTipIdx + 1) % BREAK_TIPS.length;
    nativeBridge.cancelTimerNotification();
    audioEngine.updateVolumes();
    saveState(false); renderTimerUI();
    pushNativeQuickState();
  }

  function adjustTimerMinutes(deltaMins) {
    if (timer.mode === 'flow' && timer.phase === 'focus') { showToast('Flowmodoro counts up automatically'); return; }
    const nextRem = Math.max(60, Math.min(240 * 60, timer.remainingSeconds + deltaMins * 60));
    const applied = nextRem - timer.remainingSeconds;
    timer.remainingSeconds = nextRem;
    timer.totalSeconds = Math.max(timer.remainingSeconds + timer.elapsedSeconds, timer.totalSeconds + applied);
    nativeBridge.haptic('light'); saveState(false); renderTimerUI();
    pushNativeQuickState();
    showToast(`${deltaMins > 0 ? '+' : ''}${deltaMins}m adjusted`);
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function startTimer() {
    if (timer.running) return;
    nativeBridge.haptic('medium');
    nativeBridge.cancelTimerNotification();
    nativeBridge.requestNotifPermission();
    timer.running = true; timer.lastTickMs = Date.now();
    updateSmartKeepScreenOn();
    if (state.settings.autoMusic && timer.phase === 'focus' && !audioEngine.playing) audioEngine.start();
    if (timer.intervalId) clearInterval(timer.intervalId);
    timer.intervalId = setInterval(syncTimerCatchUp, 1000);
    saveState(false); renderTimerUI();
    scheduleRenderLoop();
    pushNativeQuickState();
  }

  function pauseTimer(doSave) {
    timer.running = false;
    if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
    nativeBridge.cancelTimerNotification();
    updateSmartKeepScreenOn();
    if (doSave !== false) saveState(false);
    renderTimerUI();
    scheduleRenderLoop();
    if (doSave !== false) pushNativeQuickState();
  }

  function syncTimerCatchUp() {
    if (!timer.running || !timer.lastTickMs) return;
    const now = Date.now();
    const delta = Math.floor((now - timer.lastTickMs) / 1000);
    if (delta < 1) return;
    timer.lastTickMs += delta * 1000;
    if (timer.mode === 'flow' && timer.phase === 'focus') {
      timer.elapsedSeconds += delta;
    } else {
      timer.elapsedSeconds += delta;
      timer.remainingSeconds = Math.max(0, timer.remainingSeconds - delta);
      // Exam milestone alerts
      if (timer.mode === 'exam' && timer.phase === 'focus') {
        if (!examMilestoneAlerted.half && timer.elapsedSeconds >= timer.totalSeconds / 2) {
          examMilestoneAlerted.half = true; audioEngine.playChime(); showToast('Halfway through Mock Exam! Stay sharp.');
        }
        if (!examMilestoneAlerted.last15 && timer.remainingSeconds <= 15 * 60 && timer.remainingSeconds > 0) {
          examMilestoneAlerted.last15 = true; audioEngine.playChime(); showToast('15 minutes left — start final review!');
        }
      }
      if (timer.remainingSeconds <= 0) { completeCurrentPhase(); return; }
    }
    renderTimerUI();
  }

  function completeCurrentPhase() {
    pauseTimer(false); audioEngine.playChime(); nativeBridge.haptic('success');
    if (musicSleep.mode === 'session' && audioEngine.playing) {
      audioEngine.stop(); setMusicSleepMode('0');
      const sel = document.getElementById('musicSleepSelect'); if (sel) sel.value = '0';
    }
    if (timer.phase === 'focus') {
      const mins = timer.mode === 'flow' ? Math.max(1, Math.round(timer.elapsedSeconds / 60)) : Math.max(1, Math.round(timer.totalSeconds / 60));
      launchConfetti();
      openSessionModal(mins, false);
    } else {
      showToast('Break complete! Ready for next focus block.');
      setTimerMode(timer.mode, 'focus');
    }
  }

  function skipOrFinishPhase() {
    nativeBridge.haptic('light');
    if (timer.phase === 'focus') {
      const studiedMins = Math.round(timer.elapsedSeconds / 60);
      if (studiedMins >= 1) { pauseTimer(false); audioEngine.playChime(); openSessionModal(studiedMins, false); }
      else { setTimerMode(timer.mode, 'shortBreak'); showToast('Switched to break'); }
    } else {
      setTimerMode(timer.mode, 'focus'); showToast('Back to focus');
    }
  }

  /* ---------- STREAKS ---------- */
  function computeStreaks(sessions) {
    const daySet = new Set(sessions.map(s => s.date));
    const today = new Date();
    let current = 0, freezesUsed = 0;
    const maxFreezes = state.streakFreezes || 0;
    for (let i = 0; i < 365; i++) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const key = localDateKey(d);
      if (daySet.has(key)) current++;
      else if (i === 0) continue;
      else if (freezesUsed < maxFreezes && current > 0) freezesUsed++;
      else break;
    }
    const sorted = Array.from(daySet).sort();
    let best = 0, run = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (i === 0) run = 1;
      else {
        const diff = Math.round((new Date(sorted[i] + 'T00:00:00') - new Date(sorted[i - 1] + 'T00:00:00')) / 86400000);
        run = diff === 1 ? run + 1 : 1;
      }
      if (run > best) best = run;
    }
    return { current, best: Math.max(best, current) };
  }

  function toggleSampleWeekData() {
    if (state.samplePreviewActive) {
      state.sessions = state.sessions.filter(s => !s.isSample);
      state.samplePreviewActive = false;
      showToast('Removed sample preview data');
    } else {
      const today = new Date(), subs = state.subjects.map(s => s.id), sample = [];
      const pattern = [45, 75, 50, 95, 60, 110, 85, 40, 90, 65, 120, 75, 50, 90];
      const hours = [9, 15, 19, 21, 10, 16, 20, 8, 14, 18, 22, 11, 17, 19];
      const moods = ['energized', 'calm', 'energized', 'tired', 'calm', 'energized', 'stressed'];
      for (let i = 0; i < 14; i++) {
        const d = new Date(today); d.setDate(today.getDate() - i); d.setHours(hours[i % hours.length], 15, 0, 0);
        sample.push({
          id: 'sample_' + i, date: localDateKey(d), timestamp: d.getTime(),
          minutes: pattern[i % pattern.length], subjectId: subs[i % subs.length],
          rating: i % 3 === 0 ? 5 : i % 3 === 1 ? 4 : 5,
          mood: moods[i % moods.length], clean: i % 4 !== 3,
          note: 'Sample study block', isSample: true
        });
      }
      state.sessions = sample.concat(state.sessions);
      state.samplePreviewActive = true;
      showToast('Loaded 14-day sample preview');
    }
    saveState(false); renderAll();
  }

  /* ---------- STUDY HUB: TASKS ---------- */
  function getTaskCounts() {
    const tasks = state.tasks || [];
    return { total: tasks.length, active: tasks.filter(t => !t.done).length, done: tasks.filter(t => t.done).length };
  }

  function renderTasks() {
    const list = document.getElementById('taskList'); if (!list) return;
    const tasks = state.tasks || [], counts = getTaskCounts();
    document.getElementById('taskProgressText').textContent = `${counts.done} / ${counts.total} done`;
    document.getElementById('taskProgressBar').style.width = `${counts.total ? Math.round((counts.done / counts.total) * 100) : 0}%`;
    document.querySelectorAll('#taskFilterRow .filter-pill').forEach(p => p.classList.toggle('active', p.dataset.taskFilter === taskFilter));
    const filtered = tasks.filter(t => taskFilter === 'all' ? true : taskFilter === 'active' ? !t.done : !!t.done).sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (taskSort === 'subject') return String(a.subjectId).localeCompare(String(b.subjectId));
      if (taskSort === 'shortest') return (a.est || 1) - (b.est || 1);
      const po = { high: 0, med: 1, low: 2 };
      return (po[a.priority || 'med'] ?? 1) - (po[b.priority || 'med'] ?? 1);
    });
    list.innerHTML = '';
    if (!filtered.length) { list.innerHTML = `<div class="muted" style="text-align:center;padding:18px 8px;">No ${taskFilter === 'all' ? '' : taskFilter + ' '}tasks yet.</div>`; return; }
    filtered.forEach(t => {
      const sub = state.subjects.find(s => s.id === t.subjectId) || { name: 'Other', color: '#888' };
      const isPinned = state.activeTaskId === t.id;
      const item = document.createElement('div');
      item.className = 'task-item' + (t.done ? ' done' : '') + (isPinned ? ' active-focus' : '');
      item.innerHTML = `
        <button class="check-circle${t.done ? ' checked' : ''}" type="button" data-action="toggle" aria-label="Toggle task">
          ${t.done ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
        </button>
        <div class="task-body">
          <div class="task-text">${escapeHtml(t.title)}</div>
          <div class="task-meta">
            <span><span style="color:${sub.color}">●</span> ${escapeHtml(sub.name)}</span>
            <span class="priority-pill ${t.priority || 'med'}">${t.priority || 'med'}</span>
            <span>🍅 ${t.donePomos || 0}/${t.est || 1}</span>
            ${t.daily ? '<span>🔁 Daily</span>' : ''}
          </div>
        </div>
        <button class="btn btn-soft btn-xs" type="button" data-action="pin">${isPinned ? 'Pinned' : 'Focus'}</button>
        <button class="icon-btn" type="button" data-action="delete" style="width:28px;height:28px;" aria-label="Delete task">×</button>
      `;
      item.querySelector('[data-action="toggle"]').addEventListener('click', () => {
        const wasDone = t.done; t.done = !t.done;
        if (t.done && state.activeTaskId === t.id) state.activeTaskId = null;
        if (!wasDone && t.done) awardXp(40, 'Task done!');
        nativeBridge.haptic('light'); saveState(true); renderAll();
      });
      item.querySelector('[data-action="pin"]').addEventListener('click', () => {
        state.activeTaskId = t.id;
        if (t.subjectId && state.subjects.some(s => s.id === t.subjectId)) { state.selectedSubjectId = t.subjectId; applySubjectTheme(); }
        nativeBridge.haptic('medium'); saveState(false); renderAll(); switchView('focus');
        showToast(`Focused on: ${t.title}`);
      });
      item.querySelector('[data-action="delete"]').addEventListener('click', () => {
        state.tasks = state.tasks.filter(x => x.id !== t.id);
        if (state.activeTaskId === t.id) state.activeTaskId = null;
        saveState(true); renderAll();
      });
      list.appendChild(item);
    });
  }

  /* ---------- STUDY HUB: FLASHCARDS & QUIZ ---------- */
  function getFilteredCards() {
    const now = Date.now();
    return (state.flashcards || []).filter(c => {
      if (cardDeckFilter !== 'all' && c.subjectId !== cardDeckFilter) return false;
      if (cardDueOnly && (c.nextDueAt || 0) > now) return false;
      return true;
    });
  }
  function getDueCardsCount() {
    const now = Date.now();
    return (state.flashcards || []).filter(c => (c.nextDueAt || 0) <= now).length;
  }
  function flipFlashcard() {
    if (!getFilteredCards().length) return;
    cardFlipped = !cardFlipped; nativeBridge.haptic('light');
    document.getElementById('flashcardInner').classList.toggle('flipped', cardFlipped);
    document.getElementById('cardRateRow').style.display = cardFlipped ? 'grid' : 'none';
  }
  function rateFlashcard(quality) {
    const cards = getFilteredCards(); if (!cards.length) return;
    const card = cards[cardIdx % cards.length];
    const now = Date.now(), DAY = 86400000;
    card.reviews = (card.reviews || 0) + 1;
    if (quality <= 1) { card.box = 0; card.intervalDays = 0; card.nextDueAt = now; showToast('Marked for immediate review'); }
    else if (quality === 3) { card.box = Math.max(1, card.box || 0); card.intervalDays = 1; card.nextDueAt = now + DAY; awardXp(10, 'Reviewed'); }
    else if (quality === 4) { card.box = Math.min(5, (card.box || 0) + 1); card.intervalDays = card.box === 1 ? 2 : card.box === 2 ? 4 : card.box * 3; card.nextDueAt = now + card.intervalDays * DAY; awardXp(15, `Good • ${card.intervalDays}d`); }
    else { card.box = Math.min(5, (card.box || 0) + 2); card.intervalDays = Math.max(7, card.box * 4); card.nextDueAt = now + card.intervalDays * DAY; awardXp(20, `Easy • ${card.intervalDays}d`); }
    nativeBridge.haptic('light'); cardFlipped = false;
    cardIdx = (cardIdx + 1) % Math.max(1, getFilteredCards().length);
    saveState(true); renderAll();
  }

  function renderQuizQuestion() {
    const pool = cardDeckFilter === 'all' ? (state.flashcards || []) : (state.flashcards || []).filter(c => c.subjectId === cardDeckFilter);
    const qBox = document.getElementById('quizQuestionBox');
    const optsWrap = document.getElementById('quizOptionsWrap');
    const fb = document.getElementById('quizFeedbackText');
    document.getElementById('quizScoreBadge').textContent = `Score: ${quiz.score}/${quiz.total}`;
    document.getElementById('quizStreakBadge').textContent = `Streak: ${quiz.streak} 🔥`;
    if (fb) fb.textContent = '';
    if (pool.length < 2) {
      qBox.textContent = 'Add at least 2 flashcards in this deck to play Quiz Mode!';
      optsWrap.innerHTML = ''; return;
    }
    const target = pool[Math.floor(Math.random() * pool.length)];
    quiz.answered = false; quiz.correctId = target.id;
    const distractors = pool.filter(c => c.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 3);
    const choices = [target, ...distractors].sort(() => Math.random() - 0.5);
    qBox.textContent = target.q;
    optsWrap.innerHTML = '';
    choices.forEach(opt => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'quiz-opt-btn';
      btn.textContent = opt.a;
      btn.addEventListener('click', () => {
        if (quiz.answered) return;
        quiz.answered = true; quiz.total++;
        const ok = opt.id === quiz.correctId;
        if (ok) {
          btn.classList.add('correct'); quiz.score++; quiz.streak++;
          state.quizCorrect = (state.quizCorrect || 0) + 1;
          awardXp(15, 'Correct quiz!');
          if (fb) fb.textContent = '✅ Correct! +15 XP';
          nativeBridge.haptic('success');
        } else {
          btn.classList.add('wrong'); quiz.streak = 0;
          if (fb) fb.textContent = `❌ Answer: ${target.a}`;
          nativeBridge.haptic('medium');
          optsWrap.querySelectorAll('.quiz-opt-btn').forEach(b => { if (b.textContent === target.a) b.classList.add('correct'); });
        }
        document.getElementById('quizScoreBadge').textContent = `Score: ${quiz.score}/${quiz.total}`;
        document.getElementById('quizStreakBadge').textContent = `Streak: ${quiz.streak} 🔥`;
        saveState(true); renderSyncAndSettings();
      });
      optsWrap.appendChild(btn);
    });
  }

  function renderFlashcards() {
    const allCards = state.flashcards || [], filtered = getFilteredCards();
    const mastered = allCards.filter(c => (c.box || 0) >= 2).length;
    document.getElementById('cardMasteryText').textContent = `${mastered} / ${allCards.length} mastered • ${getDueCardsCount()} due`;
    document.getElementById('cardMasteryBar').style.width = `${allCards.length ? Math.round((mastered / allCards.length) * 100) : 0}%`;
    document.getElementById('cardDueOnlyBtn').textContent = `Due: ${cardDueOnly ? 'On' : 'Off'}`;

    document.getElementById('cardStudyPanel').style.display = cardMode === 'study' ? 'block' : 'none';
    document.getElementById('cardQuizPanel').style.display = cardMode === 'quiz' ? 'block' : 'none';
    document.getElementById('cardModeStudyBtn').className = cardMode === 'study' ? 'btn btn-primary btn-xs' : 'btn btn-soft btn-xs';
    document.getElementById('cardModeQuizBtn').className = cardMode === 'quiz' ? 'btn btn-primary btn-xs' : 'btn btn-soft btn-xs';

    if (cardIdx >= filtered.length) cardIdx = 0;
    document.getElementById('flashcardInner').classList.toggle('flipped', cardFlipped && filtered.length > 0);
    document.getElementById('cardRateRow').style.display = (cardFlipped && filtered.length > 0) ? 'grid' : 'none';

    if (!filtered.length) {
      document.getElementById('cardFrontSubject').textContent = 'Deck Empty';
      document.getElementById('cardBackSubject').textContent = 'Answer';
      document.getElementById('cardFrontStatus').textContent = cardDueOnly ? 'All Caught Up!' : 'Add Cards';
      document.getElementById('cardFrontStatus').className = 'status-chip mastered';
      document.getElementById('cardQuestionText').textContent = cardDueOnly ? '🎉 No flashcards due right now!' : 'No flashcards in this deck yet.';
      document.getElementById('cardAnswerText').textContent = '';
      document.getElementById('cardCounterText').textContent = '0 / 0';
    } else {
      const card = filtered[cardIdx];
      const sub = state.subjects.find(s => s.id === card.subjectId) || { name: 'General', color: '#888' };
      const isMastered = (card.box || 0) >= 2, isDue = (card.nextDueAt || 0) <= Date.now();
      document.getElementById('cardFrontSubject').textContent = `${sub.name} • Q`;
      document.getElementById('cardBackSubject').textContent = `${sub.name} • Answer`;
      document.getElementById('cardFrontStatus').textContent = isDue ? 'Due Now' : (isMastered ? 'Mastered' : `In ${card.intervalDays || 1}d`);
      document.getElementById('cardFrontStatus').className = 'status-chip' + (isMastered && !isDue ? ' mastered' : '');
      document.getElementById('cardQuestionText').textContent = card.q;
      document.getElementById('cardAnswerText').textContent = card.a;
      document.getElementById('cardCounterText').textContent = `${cardIdx + 1} / ${filtered.length}`;
    }

    const manage = document.getElementById('cardManageList');
    if (manage) {
      manage.innerHTML = '';
      const q = cardSearch.toLowerCase();
      const deckList = allCards.filter(c => (cardDeckFilter === 'all' || c.subjectId === cardDeckFilter) && (!q || c.q.toLowerCase().includes(q) || c.a.toLowerCase().includes(q)));
      if (!deckList.length) manage.innerHTML = '<div class="muted">No matching cards.</div>';
      deckList.forEach(c => {
        const sub = state.subjects.find(s => s.id === c.subjectId) || { name: 'General', color: '#888' };
        const row = document.createElement('div');
        row.className = 'task-item'; row.style.padding = '9px 11px';
        row.innerHTML = `
          <div class="task-body"><div class="task-text" style="font-size:0.82rem;">${escapeHtml(c.q)}</div>
          <div class="task-meta"><span><span style="color:${sub.color}">●</span> ${escapeHtml(sub.name)}</span><span>Box ${c.box || 0}/5</span></div></div>
          <button class="icon-btn" type="button" style="width:26px;height:26px;" aria-label="Delete flashcard">×</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          state.flashcards = state.flashcards.filter(x => x.id !== c.id);
          cardFlipped = false; saveState(true); renderAll();
        });
        manage.appendChild(row);
      });
    }
  }

  /* ---------- STUDY HUB: EXAMS, READINESS & MILESTONES ---------- */
  function getDaysUntil(dateStr) {
    if (!dateStr) return 0;
    const t = new Date(dateStr + 'T00:00:00'), n = new Date();
    return Math.ceil((t - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
  }
  function computeExamReadiness(ex) {
    const subMins = (state.sessions || []).filter(s => s.subjectId === ex.subjectId).reduce((a, b) => a + b.minutes, 0);
    const syl = ex.syllabusPct || 0;
    const studyBonus = Math.min(25, Math.round(subMins / 12));
    const ms = ex.milestones || [];
    const msBonus = ms.length ? Math.round((ms.filter(m => m.done).length / ms.length) * 15) : 0;
    return Math.min(100, Math.round(syl * 0.65 + studyBonus + msBonus));
  }
  function renderExams() {
    const list = document.getElementById('examList'), hero = document.getElementById('examHeroBanner');
    if (!list) return;
    const exams = (state.exams || []).slice().sort((a, b) => getDaysUntil(a.date) - getDaysUntil(b.date));
    const upcoming = exams.filter(e => getDaysUntil(e.date) >= 0);
    if (hero) {
      if (upcoming.length) {
        const next = upcoming[0], d = getDaysUntil(next.date);
        hero.style.display = 'flex';
        hero.innerHTML = `<div><div style="font-size:0.7rem;font-weight:700;text-transform:uppercase;color:var(--accent);">Next Exam • Readiness ${computeExamReadiness(next)}%</div><div style="font-size:0.95rem;font-weight:800;">${escapeHtml(next.name)}</div></div><div style="font-family:var(--font-mono);font-size:1.15rem;font-weight:800;color:var(--accent);">${d === 0 ? 'TODAY!' : d + 'd left'}</div>`;
      } else hero.style.display = 'none';
    }
    list.innerHTML = '';
    if (!exams.length) { list.innerHTML = '<div class="muted" style="text-align:center;padding:18px 8px;">No exams added yet.</div>'; return; }
    exams.forEach(ex => {
      if (!Array.isArray(ex.milestones)) ex.milestones = [];
      const days = getDaysUntil(ex.date), ready = computeExamReadiness(ex);
      const sub = state.subjects.find(s => s.id === ex.subjectId) || { name: 'General', color: '#888' };
      const urgency = days <= 7 ? 'urgency-high' : days <= 21 ? 'urgency-med' : 'urgency-low';
      const card = document.createElement('div'); card.className = 'exam-card';
      card.innerHTML = `
        <div class="exam-card-top">
          <div class="task-body">
            <div class="task-text">${escapeHtml(ex.name)}</div>
            <div class="task-meta">
              <span><span style="color:${sub.color}">●</span> ${escapeHtml(sub.name)}</span>
              <span>${escapeHtml(ex.date)}</span>
              <span class="readiness-chip">Ready ${ready}%</span>
            </div>
          </div>
          <div class="exam-days ${urgency}">${days < 0 ? 'Done' : days + 'd'}</div>
          <button class="icon-btn" type="button" data-del-exam style="width:28px;height:28px;" aria-label="Delete exam">×</button>
        </div>
        <div class="exam-syllabus-row">
          <span>Syllabus</span>
          <input type="range" min="0" max="100" step="5" value="${ex.syllabusPct || 0}">
          <span class="syl-val" style="font-family:var(--font-mono);font-weight:700;color:var(--text);width:34px;text-align:right;">${ex.syllabusPct || 0}%</span>
        </div>
        <div class="milestone-box">
          <div class="ms-list" style="display:flex;flex-direction:column;gap:4px;"></div>
          <div class="milestone-add-row">
            <input type="text" class="input ms-input" placeholder="+ Add milestone (e.g., Mock Test 1)" style="flex:1;padding:5px 8px;font-size:0.75rem;">
            <button type="button" class="btn btn-soft btn-xs ms-add-btn">Add</button>
          </div>
        </div>
      `;
      const sl = card.querySelector('input[type="range"]'), sv = card.querySelector('.syl-val');
      sl.addEventListener('input', () => {
        ex.syllabusPct = Number(sl.value); sv.textContent = ex.syllabusPct + '%';
        card.querySelector('.readiness-chip').textContent = `Ready ${computeExamReadiness(ex)}%`;
        saveState(true);
      });
      card.querySelector('[data-del-exam]').addEventListener('click', () => { state.exams = state.exams.filter(x => x.id !== ex.id); saveState(true); renderAll(); });
      const msList = card.querySelector('.ms-list');
      ex.milestones.forEach(m => {
        const mr = document.createElement('div');
        mr.className = 'milestone-item' + (m.done ? ' done' : '');
        mr.innerHTML = `<input type="checkbox" ${m.done ? 'checked' : ''}><span style="flex:1;">${escapeHtml(m.text)}</span><button type="button" class="subject-del-btn">×</button>`;
        mr.querySelector('input').addEventListener('change', (ev) => { m.done = ev.target.checked; saveState(true); renderExams(); });
        mr.querySelector('button').addEventListener('click', () => { ex.milestones = ex.milestones.filter(x => x.id !== m.id); saveState(true); renderExams(); });
        msList.appendChild(mr);
      });
      const msInp = card.querySelector('.ms-input');
      card.querySelector('.ms-add-btn').addEventListener('click', () => {
        const txt = msInp.value.trim(); if (!txt) return;
        ex.milestones.push({ id: 'ms_' + Date.now(), text: txt, done: false });
        msInp.value = ''; saveState(true); renderExams();
      });
      list.appendChild(card);
    });
  }

  /* ---------- STUDY HUB: DAILY TIMETABLE PLANNER ---------- */
  function renderPlan() {
    const list = document.getElementById('planList'); if (!list) return;
    const blocks = (state.planBlocks || []).slice().sort((a, b) => String(a.start).localeCompare(String(b.start)));
    document.getElementById('planSummaryLabel').textContent = `${blocks.filter(b => b.done).length}/${blocks.length} done`;
    list.innerHTML = '';
    if (!blocks.length) { list.innerHTML = '<div class="muted" style="text-align:center;padding:18px 8px;">No blocks scheduled yet. Build your day on the right!</div>'; return; }
    blocks.forEach(b => {
      const sub = state.subjects.find(s => s.id === b.subjectId) || { name: 'Study', color: '#888' };
      const [sh, sm] = String(b.start || '16:00').split(':').map(Number);
      const [eh, em] = String(b.end || '17:00').split(':').map(Number);
      const durMins = Math.max(5, Math.min(240, (eh * 60 + em) - (sh * 60 + sm) || 45));
      const row = document.createElement('div');
      row.className = 'task-item' + (b.done ? ' done' : '');
      row.innerHTML = `
        <button class="check-circle${b.done ? ' checked' : ''}" type="button" data-p="toggle">${b.done ? '✓' : ''}</button>
        <div class="task-body">
          <div class="task-text">${escapeHtml(b.title)}</div>
          <div class="task-meta">
            <span style="font-family:var(--font-mono);font-weight:700;color:var(--accent);">${escapeHtml(b.start)}–${escapeHtml(b.end)}</span>
            <span><span style="color:${sub.color}">●</span> ${escapeHtml(sub.name)} (${durMins}m)</span>
          </div>
        </div>
        <button class="btn btn-soft btn-xs" type="button" data-p="start">▶ Go</button>
        <button class="icon-btn" type="button" data-p="del" style="width:26px;height:26px;">×</button>
      `;
      row.querySelector('[data-p="toggle"]').addEventListener('click', () => { b.done = !b.done; if (b.done) awardXp(25, 'Block done'); saveState(true); renderPlan(); renderSyncAndSettings(); });
      row.querySelector('[data-p="start"]').addEventListener('click', () => {
        state.selectedSubjectId = sub.id; state.settings.customFocus = durMins;
        applySubjectTheme(); setTimerMode('custom', 'focus'); switchView('focus');
        showToast(`Loaded ${durMins}m ${sub.name} block`);
      });
      row.querySelector('[data-p="del"]').addEventListener('click', () => { state.planBlocks = state.planBlocks.filter(x => x.id !== b.id); saveState(true); renderPlan(); });
      list.appendChild(row);
    });
  }

  /* ---------- STUDY HUB: OFFLINE FORMULA VAULT ---------- */
  function renderFormulas() {
    const list = document.getElementById('formulaList'), catRow = document.getElementById('formulaCategoryRow');
    if (!list || !catRow) return;
    const all = (state.customFormulas || []).concat(BUILTIN_FORMULAS);
    const cats = ['All', 'Maths', 'Physics', 'Chemistry', 'Biology', 'CS'];
    catRow.innerHTML = cats.map(c => `<button type="button" class="filter-pill${formulaCat === c ? ' active' : ''}" data-fcat="${c}">${c}</button>`).join('');
    catRow.querySelectorAll('[data-fcat]').forEach(btn => btn.addEventListener('click', () => { formulaCat = btn.dataset.fcat; renderFormulas(); }));

    const q = formulaSearch.toLowerCase();
    const filtered = all.filter(f => (formulaCat === 'All' || f.cat === formulaCat) && (!q || f.title.toLowerCase().includes(q) || f.expr.toLowerCase().includes(q) || (f.note || '').toLowerCase().includes(q)));
    document.getElementById('formulaCountLabel').textContent = `${filtered.length} formulas`;
    list.innerHTML = '';
    if (!filtered.length) { list.innerHTML = '<div class="muted" style="text-align:center;padding:18px;">No matching formulas.</div>'; return; }
    filtered.forEach(f => {
      const card = document.createElement('div'); card.className = 'formula-card';
      card.innerHTML = `
        <div class="row-between">
          <div style="font-size:0.84rem;font-weight:700;">${escapeHtml(f.title)} <span class="muted" style="font-size:0.7rem;">(${escapeHtml(f.cat)})</span></div>
          <div class="row-gap" style="gap:4px;">
            <button type="button" class="btn btn-soft btn-xs" data-fa="copy">Copy</button>
            <button type="button" class="btn btn-soft btn-xs" data-fa="card">→ Card</button>
            ${f.custom ? '<button type="button" class="subject-del-btn" data-fa="del">×</button>' : ''}
          </div>
        </div>
        <div class="formula-expr">${escapeHtml(f.expr)}</div>
        ${f.note ? `<div class="muted" style="font-size:0.72rem;">${escapeHtml(f.note)}</div>` : ''}
      `;
      card.querySelector('[data-fa="copy"]').addEventListener('click', () => { copyToClipboard(`${f.title}: ${f.expr}`); showToast('Formula copied!'); });
      card.querySelector('[data-fa="card"]').addEventListener('click', () => {
        const sub = state.subjects.find(s => s.name.toLowerCase().startsWith(f.cat.toLowerCase().slice(0, 4))) || state.subjects[0];
        state.flashcards.unshift({ id: 'c_' + Date.now(), subjectId: sub.id, q: `Formula: ${f.title}?`, a: f.expr + (f.note ? ` (${f.note})` : ''), box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 });
        saveState(true); renderStudyBadges(); renderFlashcards();
        showToast('Saved to Flashcards!');
      });
      const del = card.querySelector('[data-fa="del"]');
      if (del) del.addEventListener('click', () => { state.customFormulas = state.customFormulas.filter(x => x.id !== f.id); saveState(true); renderFormulas(); });
      list.appendChild(card);
    });
  }

  /* ---------- STUDY HUB: NOTES ---------- */
  function renderNotes() {
    const row = document.getElementById('notesSubjectRow'), area = document.getElementById('subjectNoteArea'), meta = document.getElementById('notesMetaText');
    if (!row || !area) return;
    if (!state.subjects.some(s => s.id === notesSubjectId)) notesSubjectId = state.subjects[0].id;
    row.innerHTML = '';
    state.subjects.forEach(sub => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'subject-chip' + (sub.id === notesSubjectId ? ' active' : '');
      const hasNote = !!(state.notes && state.notes[sub.id] && state.notes[sub.id].trim());
      btn.innerHTML = `<span class="dot" style="background:${sub.color}"></span>${escapeHtml(sub.name)}${hasNote ? ' •' : ''}`;
      btn.addEventListener('click', () => { notesSubjectId = sub.id; renderNotes(); });
      row.appendChild(btn);
    });
    const txt = (state.notes && state.notes[notesSubjectId]) || '';
    if (document.activeElement !== area) area.value = txt;
    const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    if (meta) meta.textContent = `${words} word${words === 1 ? '' : 's'} • ${txt.length} chars`;
  }

  function renderStudyBadges() {
    const pending = getTaskCounts().active + getDueCardsCount();
    document.querySelectorAll('[data-study-badge]').forEach(el => {
      el.textContent = String(pending > 99 ? '99+' : pending);
      el.style.display = pending > 0 ? 'inline-flex' : 'none';
    });
    document.getElementById('tasksCountBadge').textContent = String(getTaskCounts().active);
    document.getElementById('cardsDueBadge').textContent = String(getDueCardsCount());
    document.getElementById('examsCountBadge').textContent = String((state.exams || []).filter(e => getDaysUntil(e.date) >= 0).length);
  }

  function renderStudyHub() {
    document.querySelectorAll('.study-subtab').forEach(b => b.classList.toggle('active', b.dataset.studyTab === currentStudyTab));
    document.querySelectorAll('.study-panel').forEach(p => p.classList.toggle('active', p.id === 'study-panel-' + currentStudyTab));
    renderStudyBadges(); renderTasks(); renderFlashcards(); renderExams(); renderPlan(); renderFormulas(); renderNotes();
  }

  /* ---------- RENDERING: FOCUS TIMER ---------- */
  function renderTimerUI() {
    document.querySelectorAll('.mode-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === timer.mode));
    const customBar = document.getElementById('customTimeBar');
    if (customBar) {
      customBar.classList.toggle('open', timer.mode === 'custom');
      const cf = document.getElementById('customFocusInput'), cb = document.getElementById('customBreakInput');
      if (cf && document.activeElement !== cf) cf.value = state.settings.customFocus || 40;
      if (cb && document.activeElement !== cb) cb.value = state.settings.customBreak || 8;
    }

    const badge = document.getElementById('phaseBadge'), isBreak = timer.phase !== 'focus';
    badge.className = 'phase-badge' + (isBreak ? ' break' : '');
    badge.textContent = timer.phase === 'focus'
      ? (timer.mode === 'flow' ? 'Flowmodoro' : timer.mode === 'exam' ? 'Mock Exam' : 'Focus Session')
      : (timer.phase === 'longBreak' ? 'Long Break' : 'Short Break');

    const bCard = document.getElementById('breathingCard'), bTip = document.getElementById('breakTipText');
    if (bCard) bCard.style.display = isBreak ? 'flex' : 'none';
    if (bTip && isBreak) bTip.textContent = BREAK_TIPS[breakTipIdx % BREAK_TIPS.length];

    const activeTask = state.tasks.find(t => t.id === state.activeTaskId);
    const taskBanner = document.getElementById('activeTaskBanner');
    if (taskBanner) {
      taskBanner.style.display = activeTask ? 'flex' : 'none';
      if (activeTask) {
        document.getElementById('activeTaskBannerTitle').textContent = activeTask.title;
        document.getElementById('activeTaskBannerMeta').textContent = `🍅 ${activeTask.donePomos || 0}/${activeTask.est || 1} pomos • Tap check when done`;
      }
    }

    // Shield pill
    const sBtn = document.getElementById('strictModeBtn'), sLbl = document.getElementById('strictModeLabel');
    if (sBtn && sLbl) {
      const on = !!state.settings.strictMode;
      sBtn.className = 'shield-pill' + (on ? (sessionDistractions > 0 ? ' warn' : ' on') : '');
      sLbl.textContent = on ? (sessionDistractions > 0 ? `Shield: ${sessionDistractions} drift` : 'Shield: Clean') : 'Shield: Off';
    }
    updateAppBlockerPillUI();

    document.querySelectorAll('.mood-chip').forEach(c => c.classList.toggle('active', c.dataset.mood === selectedMood));

    const displaySec = (timer.mode === 'flow' && timer.phase === 'focus') ? timer.elapsedSeconds : timer.remainingSeconds;
    document.getElementById('timeReadout').textContent = formatMMSS(displaySec);
    document.title = (timer.running ? formatMMSS(displaySec) + ' • ' : '') + 'StudySpark';

    const ring = document.getElementById('dialProgress');
    let progress = 0;
    if (timer.mode === 'flow' && timer.phase === 'focus') progress = (timer.elapsedSeconds % 3600) / 3600;
    else if (timer.totalSeconds > 0) progress = (timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds;
    const clamped = Math.min(1, Math.max(0, progress));
    const activeColor = isBreak ? 'var(--green)' : 'var(--accent)';
    ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - clamped));
    ring.style.stroke = activeColor; ring.style.opacity = clamped <= 0.001 ? '0' : '1';
    document.getElementById('dialPointer').setAttribute('transform', `rotate(${(clamped * 360).toFixed(2)} 130 130)`);
    document.getElementById('dialNeedle').querySelectorAll('line').forEach(el => el.setAttribute('stroke', activeColor));
    document.getElementById('dialNeedle').querySelectorAll('polygon').forEach(el => el.setAttribute('fill', activeColor));

    // Headlight tint & visibility
    const tint = HEADLIGHT_TINTS[state.headlightTint || 'white'] || HEADLIGHT_TINTS.white;
    document.getElementById('beamStop0').setAttribute('stop-color', tint.s0);
    document.getElementById('beamStop1').setAttribute('stop-color', tint.s1);
    document.getElementById('beamStop2').setAttribute('stop-color', tint.s1);
    document.getElementById('beamDotL').setAttribute('fill', tint.dot);
    document.getElementById('beamDotR').setAttribute('fill', tint.dot);

    const isNight = state.theme === 'night-study';
    document.getElementById('p911HeadlightBeams').setAttribute('opacity', (timer.running || isNight) ? '1' : '0');
    document.getElementById('p911TailHalo').setAttribute('opacity', isNight ? '0.95' : '0.55');
    document.getElementById('nightModeBtn').classList.toggle('active', isNight);
    document.getElementById('nightModeIcon').innerHTML = isNight
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
      : '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';

    renderPorscheGarage();
    document.getElementById('skyBackdrop').style.opacity = timer.running ? String(0.28 + progress * 0.35) : '0.24';
    document.getElementById('startPauseLabel').textContent = timer.running ? 'Pause' : (timer.elapsedSeconds > 0 ? 'Resume' : (isBreak ? 'Start Break' : 'Start Focus'));
    document.getElementById('playIcon').innerHTML = timer.running ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' : '<polygon points="6 4 20 12 6 20 6 4"/>';
    document.getElementById('activeTaskLabel').textContent = activeTask ? activeTask.title : (state.subjects.find(s => s.id === state.selectedSubjectId)?.name || 'General Study');

    const dotsWrap = document.getElementById('cycleDots'); dotsWrap.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const dot = document.createElement('span');
      dot.className = 'cycle-dot' + (i < (timer.cycleCount % 4) ? ' done' : (i === (timer.cycleCount % 4) ? ' current' : ''));
      dotsWrap.appendChild(dot);
    }
  }

  function renderSubjects() {
    const row = document.getElementById('subjectRow'); row.innerHTML = '';
    state.subjects.forEach(sub => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'subject-chip' + (sub.id === state.selectedSubjectId ? ' active' : '');
      btn.innerHTML = `<span class="dot" style="background:${sub.color}"></span>${escapeHtml(sub.name)}`;
      btn.addEventListener('click', () => { state.selectedSubjectId = sub.id; nativeBridge.haptic('light'); saveState(false); applySubjectTheme(); renderSubjects(); renderTimerUI(); });
      row.appendChild(btn);
    });
    ['manualSubject', 'taskSubjectSelect', 'cardSubjectInput', 'examSubjectSelect', 'planSubjectSelect'].forEach(id => {
      const sel = document.getElementById(id); if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = state.subjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
      sel.value = state.subjects.some(s => s.id === prev) ? prev : state.selectedSubjectId;
    });
    const filterSel = document.getElementById('historyFilterSelect');
    if (filterSel) {
      const prev = filterSel.value || 'all';
      filterSel.innerHTML = `<option value="all">All Subjects</option>` + state.subjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
      filterSel.value = prev === 'all' || state.subjects.some(s => s.id === prev) ? prev : 'all';
    }
    const deckSel = document.getElementById('cardDeckFilter');
    if (deckSel) {
      deckSel.innerHTML = `<option value="all">All Decks</option>` + state.subjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
      deckSel.value = cardDeckFilter === 'all' || state.subjects.some(s => s.id === cardDeckFilter) ? cardDeckFilter : 'all';
    }
    const mgr = document.getElementById('subjectManageList');
    if (mgr) {
      mgr.innerHTML = '';
      state.subjects.forEach(sub => {
        const chip = document.createElement('div'); chip.className = 'subject-manage-chip';
        const prot = sub.id === 'other' || state.subjects.length <= 1;
        chip.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${sub.color};display:inline-block;"></span><span>${escapeHtml(sub.name)}</span>${prot ? '' : '<button class="subject-del-btn" type="button">×</button>'}`;
        const del = chip.querySelector('button');
        if (del) del.addEventListener('click', () => { state.subjects = state.subjects.filter(s => s.id !== sub.id); if (state.selectedSubjectId === sub.id) state.selectedSubjectId = state.subjects[0].id; saveState(true); renderAll(); });
        mgr.appendChild(chip);
      });
    }
  }

  function renderDailyGoalAndHeader() {
    const todayKey = localDateKey(new Date()), sessions = state.sessions || [];
    const todaySessions = sessions.filter(s => s.date === todayKey);
    const todayMins = todaySessions.reduce((a, b) => a + b.minutes, 0);
    const goal = state.settings.dailyGoal || 120;
    const pct = Math.min(100, Math.round((todayMins / goal) * 100));
    const name = (state.profileName || '').trim();
    document.getElementById('homeGreetingTitle').textContent = name && name !== 'Racer' ? `${name}'s Daily Goal` : "Today's Study Goal";
    document.getElementById('goalFraction').textContent = `${todayMins} / ${goal}m`;
    document.getElementById('goalBarFill').style.width = `${pct}%`;
    document.getElementById('todaySessionsCount').textContent = `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} today`;
    document.getElementById('goalPercentText').textContent = `${pct}% complete`;
    document.getElementById('headerStreakVal').textContent = String(computeStreaks(sessions).current);

    const glance = document.getElementById('homeQuickGlance');
    if (glance) {
      const tCnt = getTaskCounts().active, dCnt = getDueCardsCount();
      const nextExams = (state.exams || []).filter(e => getDaysUntil(e.date) >= 0).sort((a, b) => getDaysUntil(a.date) - getDaysUntil(b.date));
      const chips = [
        `<button class="glance-chip" data-jump-study="tasks" type="button">✅ ${tCnt} task${tCnt === 1 ? '' : 's'}</button>`,
        `<button class="glance-chip" data-jump-study="cards" type="button">🧠 ${dCnt} due</button>`,
        `<button class="glance-chip" data-jump-study="plan" type="button">🗓️ ${(state.planBlocks || []).filter(b => !b.done).length} plan</button>`
      ];
      if (nextExams.length) chips.push(`<button class="glance-chip" data-jump-study="exams" type="button">📅 ${escapeHtml(nextExams[0].name.slice(0, 13))}: ${getDaysUntil(nextExams[0].date)}d</button>`);
      glance.innerHTML = chips.join('');
      glance.querySelectorAll('[data-jump-study]').forEach(btn => btn.addEventListener('click', () => { currentStudyTab = btn.dataset.jumpStudy; renderStudyHub(); switchView('study'); }));
    }
  }

  /* ---------- GARAGE, COLORS, TUNING & SUPER LICENSE ---------- */
  function hexToRgb(hex) {
    const clean = (hex || '#ff4d2e').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const n = parseInt(full, 16);
    return isNaN(n) ? [255, 77, 46] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shadeHex(hex, factor) {
    const [r, g, b] = hexToRgb(hex); const c = v => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + [c(r * factor), c(g * factor), c(b * factor)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  function rgbToHue(r, g, b) {
    r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (!d) return 0; let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = Math.round(h * 60); return h < 0 ? h + 360 : h;
  }
  function getActiveCar() { return GARAGE_CARS.find(c => c.id === (state.selectedCar || 'porsche')) || GARAGE_CARS[0]; }

  function applySubjectTheme() {
    const root = document.documentElement, enabled = state.settings.subjectTheme !== false;
    const sub = state.subjects.find(x => x.id === state.selectedSubjectId) || state.subjects[0];
    const hex = (sub && sub.color) ? sub.color : '#ff4d2e';
    const paint = PAINT_FINISHES.find(p => p.id === (state.carPaint || 'auto')) || PAINT_FINISHES[0];
    const carHex = paint.id === 'auto' ? (enabled ? hex : '#e63222') : (paint.hex || '#e63222');
    const [cr, cg, cb] = hexToRgb(carHex); const carDark = !!paint.dark || (cr + cg + cb) < 110;
    if (!enabled) {
      ['--accent', '--accent-strong', '--accent-soft', '--accent-glow', '--ambient-1'].forEach(v => root.style.removeProperty(v));
      repaintPorsche(carHex, carDark);
      applyWallpaperAndGlass();
      return;
    }
    const [r, g, b] = hexToRgb(hex); const isLight = (state.theme === 'minimal-light' || state.theme === 'daylight');
    const isVeryDark = (r + g + b) < 110; const uiAccent = (isVeryDark && !isLight) ? '#52525b' : hex;
    const [ar, ag, ab] = hexToRgb(uiAccent);
    root.style.setProperty('--accent', uiAccent);
    root.style.setProperty('--accent-strong', isVeryDark ? (isLight ? '#09090b' : '#3f3f46') : shadeHex(uiAccent, 0.84));
    root.style.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, ${isLight ? 0.11 : 0.26})`);
    root.style.setProperty('--accent-glow', `rgba(${ar}, ${ag}, ${ab}, ${isLight ? 0.22 : 0.38})`);
    root.style.setProperty('--ambient-1', `rgba(${ar}, ${ag}, ${ab}, ${isLight ? 0.08 : 0.18})`);
    repaintPorsche(carHex, carDark);
    applyWallpaperAndGlass();
  }

  function repaintPorsche(hex, isVeryDark) {
    const img = document.getElementById('p911Photo'); if (!img) return;
    const car = getActiveCar(), shImg = document.getElementById('showroomImg');
    if (isVeryDark) {
      img.setAttribute('href', car.blackUri); img.style.filter = 'none';
      if (shImg) { shImg.src = car.blackUri; shImg.style.filter = 'drop-shadow(0 8px 14px rgba(0,0,0,0.42))'; }
      return;
    }
    img.setAttribute('href', car.redUri);
    const [r, g, b] = hexToRgb(hex), rot = (rgbToHue(r, g, b) - 4 + 360) % 360;
    const filt = (rot < 14 || rot > 346) ? 'none' : `hue-rotate(${rot}deg) saturate(1.15)`;
    img.style.filter = filt;
    if (shImg) { shImg.src = car.redUri; shImg.style.filter = `${filt === 'none' ? '' : filt + ' '}drop-shadow(0 8px 14px rgba(0,0,0,0.34))`; }
  }

  function renderPorscheGarage() {
    const car = getActiveCar(), trim = state.porscheTrim || 'gt3rs';
    document.getElementById('p911Wing').style.display = trim === 'gt3rs' ? 'inline' : 'none';
    document.getElementById('p911Turbo').style.display = trim === 'turbos' ? 'inline' : 'none';
    document.getElementById('p911TrackKit').style.display = trim === 'track' ? 'inline' : 'none';
    document.getElementById('p911TrimLabel').textContent = car.name;
    const sessions = state.sessions || [];
    document.getElementById('p911LapLabel').textContent = `• ${sessions.length} Lap${sessions.length === 1 ? '' : 's'}`;

    const modeMult = state.driveMode === 'track' ? 1.25 : state.driveMode === 'eco' ? 0.78 : 1.0;
    const prog = timer.totalSeconds > 0 ? Math.min(1, timer.elapsedSeconds / timer.totalSeconds) : 0.2;
    if (!revving && !nitroActive) {
      document.getElementById('p911RpmLabel').textContent = timer.running ? `${Math.round((3800 + prog * 2800) * modeMult).toLocaleString()} RPM` : (state.driveMode === 'track' ? '1,150 RPM' : '850 RPM');
    }
    const kmh = nitroActive ? 318 : timer.running ? Math.round((115 + prog * 125) * modeMult) : 0;
    document.getElementById('p911SpeedLabel').textContent = `${kmh} km/h`;

    // Rank & XP bar
    const rank = getRankInfo(getTotalXp());
    document.getElementById('driverRankLabel').textContent = `🏁 Lv.${rank.cur.lv} ${rank.cur.name}`;
    document.getElementById('driverXpLabel').textContent = rank.next ? `${rank.xp.toLocaleString()} / ${rank.next.minXp.toLocaleString()} XP` : `${rank.xp.toLocaleString()} XP (MAX RANK)`;
    document.getElementById('driverXpBar').style.width = `${rank.pct}%`;
    document.getElementById('trackCircuitTag').textContent = state.circuit || 'MONZA';

    const dmSel = document.getElementById('driveModeSelect'), cSel = document.getElementById('circuitSelect'), hSel = document.getElementById('headlightTintSelect');
    if (dmSel) dmSel.value = state.driveMode || 'sport';
    if (cSel) cSel.value = state.circuit || 'MONZA';
    if (hSel) hSel.value = state.headlightTint || 'white';

    // Telemetry strip
    const todayMins = sessions.filter(s => s.date === localDateKey(new Date())).reduce((a, b) => a + b.minutes, 0);
    const fuelPct = Math.min(100, Math.round((todayMins / (state.settings.dailyGoal || 120)) * 100));
    const totalMins = sessions.reduce((a, b) => a + b.minutes, 0);
    const topLap = sessions.reduce((m, s) => Math.max(m, s.minutes || 0), 0);
    document.getElementById('garageTelemetry').innerHTML = `
      <div class="telemetry-cell"><div class="telemetry-label">⛽ Fuel</div><div class="telemetry-val">${fuelPct}%</div></div>
      <div class="telemetry-cell"><div class="telemetry-label">🛣️ Odo</div><div class="telemetry-val">${(totalMins * 2).toLocaleString()} km</div></div>
      <div class="telemetry-cell"><div class="telemetry-label">⚡ Top Lap</div><div class="telemetry-val">${topLap}m</div></div>
    `;

    const LOGOS = {
      porsche: '<path d="M 0,-4.4 L 3.4,-3.3 L 3.0,1.2 C 2.7,3.1 0,4.6 0,4.6 C 0,4.6 -2.7,3.1 -3.0,1.2 L -3.4,-3.3 Z" fill="#eab354" stroke="#18181b" stroke-width="0.6"/><path d="M -2.6,-2.7 L 0,-2.7 L 0,0 L -2.4,0 Z" fill="#dc2626"/><path d="M 0,0 L 2.4,0 L 2.0,2.2 L 0,3.4 Z" fill="#dc2626"/><rect x="-0.9" y="-0.9" width="1.8" height="1.8" fill="#18181b" rx="0.3"/>',
      bmw: '<circle cx="0" cy="0" r="4.2" fill="#111215" stroke="#d4d4d8" stroke-width="0.55"/><circle cx="0" cy="0" r="3.0" fill="#ffffff"/><path d="M 0,0 L 0,-3.0 A 3.0,3.0 0 0,1 3.0,0 Z" fill="#0284c7"/><path d="M 0,0 L 0,3.0 A 3.0,3.0 0 0,1 -3.0,0 Z" fill="#0284c7"/>',
      lambo: '<path d="M 0,-4.4 L 3.5,-3.2 L 2.9,1.4 C 2.5,3.2 0,4.6 0,4.6 C 0,4.6 -2.5,3.2 -2.9,1.4 L -3.5,-3.2 Z" fill="#111215" stroke="#eab354" stroke-width="0.75"/><path d="M -1.6,1.2 L -0.4,-1.4 L 1.6,-0.5 L 0.9,1.6 Z" fill="#eab354"/>',
      ferrari: '<path d="M -3.2,-4.2 L 3.2,-4.2 L 3.0,1.2 C 2.7,3.1 0,4.6 0,4.6 C 0,4.6 -2.7,3.1 -3.0,1.2 Z" fill="#facc15" stroke="#18181b" stroke-width="0.55"/><rect x="-2.8" y="-3.8" width="1.8" height="0.9" fill="#16a34a"/><rect x="-1.0" y="-3.8" width="2.0" height="0.9" fill="#ffffff"/><rect x="1.0" y="-3.8" width="1.8" height="0.9" fill="#dc2626"/><path d="M -0.8,2.2 L -0.4,-1.2 L 1.2,-0.6 L 0.6,2.2 Z" fill="#111215"/>'
    };
    const lSvg = LOGOS[car.id] || LOGOS.porsche;
    document.getElementById('carNoseLogo').innerHTML = `<g transform="scale(0.68)">${lSvg}</g>`;
    document.getElementById('showroomNoseLogo').innerHTML = `<g transform="scale(1.15)">${lSvg}</g>`;
    document.getElementById('showroomTitle').textContent = car.name;
    document.getElementById('showroomEngine').textContent = `${car.engine} • ${car.redline.replace('!', '')}`;

    const shPills = document.getElementById('showroomPills'); shPills.innerHTML = '';
    const shortN = { porsche: '911', bmw: 'M4', lambo: 'Huracán', ferrari: '488' };
    GARAGE_CARS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-soft btn-sm';
      b.style.padding = '6px 4px'; b.style.fontSize = '0.73rem';
      if (c.id === car.id) { b.style.borderColor = 'var(--accent)'; b.style.background = 'var(--accent-soft)'; b.style.color = 'var(--accent)'; }
      b.textContent = shortN[c.id];
      b.addEventListener('click', () => { state.selectedCar = c.id; nativeBridge.haptic('light'); nativeBridge.scheduleInactivityReminder(); saveState(false); applySubjectTheme(); renderPorscheGarage(); showToast(`Selected: ${c.name}`); });
      shPills.appendChild(b);
    });

    const paintPills = document.getElementById('paintPills'); paintPills.innerHTML = '';
    PAINT_FINISHES.forEach(p => {
      const btn = document.createElement('button'); btn.type = 'button'; btn.title = p.label;
      const isAct = (state.carPaint || 'auto') === p.id;
      btn.className = p.id === 'auto' ? ('paint-dot auto-paint' + (isAct ? ' active' : '')) : ('paint-dot' + (isAct ? ' active' : ''));
      if (p.id === 'auto') btn.textContent = 'Auto'; else btn.style.background = p.hex;
      btn.addEventListener('click', () => { state.carPaint = p.id; nativeBridge.haptic('light'); saveState(false); applySubjectTheme(); renderPorscheGarage(); showToast(`Paint: ${p.label}`); });
      paintPills.appendChild(btn);
    });
  }

  function triggerPorscheRev() {
    const car = getActiveCar(); nativeBridge.haptic('rev'); audioEngine.playFlat6Rev(car.pitch);
    revving = true;
    const flame = document.getElementById('p911ExhaustFlame'), beams = document.getElementById('p911HeadlightBeams'), chassis = document.getElementById('p911Chassis');
    document.getElementById('p911RpmLabel').textContent = car.redline;
    chassis.setAttribute('transform', 'translate(236, 130) scale(1.09)');
    flame.setAttribute('opacity', '1');
    setTimeout(() => flame.setAttribute('opacity', '0'), 220);
    setTimeout(() => flame.setAttribute('opacity', '0.9'), 560);
    setTimeout(() => flame.setAttribute('opacity', '0'), 780);
    if (!timer.running) {
      beams.setAttribute('opacity', '1');
      setTimeout(() => { if (!timer.running && state.theme !== 'night-study') beams.setAttribute('opacity', '0'); }, 950);
    }
    setTimeout(() => { chassis.setAttribute('transform', 'translate(236, 130)'); revving = false; renderPorscheGarage(); }, 1150);
    showToast(`${car.name} — ${car.redline}`);
  }

  function triggerNitroBoost() {
    nitroActive = true; nativeBridge.haptic('success'); audioEngine.playNitroWhoosh();
    const nf = document.getElementById('p911NitroFlame'), chassis = document.getElementById('p911Chassis');
    document.getElementById('p911SpeedLabel').textContent = '318 km/h';
    document.getElementById('p911RpmLabel').textContent = 'NITRO!';
    chassis.setAttribute('transform', 'translate(236, 130) scale(1.13)');
    nf.setAttribute('opacity', '1');
    setTimeout(() => { nf.setAttribute('opacity', '0'); chassis.setAttribute('transform', 'translate(236, 130)'); nitroActive = false; renderPorscheGarage(); }, 1050);
    showToast(`💨 NITRO ENGAGED on ${state.circuit || 'MONZA'}!`);
  }

  function openLicenseModal() {
    const rank = getRankInfo(getTotalXp()), car = getActiveCar();
    const sessions = state.sessions || [], totalMins = sessions.reduce((a, b) => a + b.minutes, 0);
    const streaks = computeStreaks(sessions);
    document.getElementById('licenseCardBody').innerHTML = `
      <div style="font-size:1.3rem;font-weight:800;">${escapeHtml(state.profileName || 'Racer')}</div>
      <div style="font-size:0.86rem;color:var(--accent);font-weight:700;">Lv.${rank.cur.lv} ${rank.cur.name} • ${rank.xp.toLocaleString()} XP</div>
      <div class="license-grid">
        <div class="license-stat"><div class="k">Total Focus</div><div class="v">${(totalMins / 60).toFixed(1)} hrs</div></div>
        <div class="license-stat"><div class="k">Distance</div><div class="v">${(totalMins * 2).toLocaleString()} km</div></div>
        <div class="license-stat"><div class="k">Best Streak</div><div class="v">${streaks.best} days</div></div>
        <div class="license-stat"><div class="k">Clean Runs</div><div class="v">${state.cleanRuns || 0} 🛡️</div></div>
        <div class="license-stat"><div class="k">Car</div><div class="v">${escapeHtml(car.name)}</div></div>
        <div class="license-stat"><div class="k">Circuit</div><div class="v">${escapeHtml(state.circuit || 'MONZA')}</div></div>
      </div>
    `;
    document.getElementById('licenseModal').classList.add('open');
  }

  /* ---------- MUSIC STUDIO UI ---------- */
  function renderMusicUI() {
    const pRow = document.getElementById('soundPresetRow');
    if (pRow && !pRow.childElementCount) {
      SOUND_PRESETS.forEach(pr => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'preset-chip'; b.textContent = pr.label;
        b.addEventListener('click', () => {
          state.music.playlistId = pr.pl; activeLocalTrackId = null;
          Object.assign(state.music, pr.mix);
          saveState(false); renderSyncAndSettings(); audioEngine.start();
          showToast(`Preset: ${pr.label}`);
        });
        pRow.appendChild(b);
      });
    }

    // Custom saved mixes
    const cRow = document.getElementById('customMixRow');
    if (cRow) {
      cRow.innerHTML = '';
      (state.customMixes || []).forEach(mx => {
        const wrap = document.createElement('div');
        wrap.className = 'preset-chip saved-mix';
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.style.cssText = 'border:none;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:0;';
        loadBtn.textContent = `⭐ ${mx.name}`;
        loadBtn.addEventListener('click', () => {
          Object.assign(state.music, mx.mix); activeLocalTrackId = null;
          saveState(false); renderSyncAndSettings(); audioEngine.start();
          showToast(`Loaded mix: ${mx.name}`);
        });
        const delBtn = document.createElement('button');
        delBtn.type = 'button'; delBtn.className = 'preset-chip-del'; delBtn.textContent = '×';
        delBtn.setAttribute('aria-label', 'Delete mix');
        delBtn.addEventListener('click', () => {
          state.customMixes = state.customMixes.filter(x => x.id !== mx.id);
          saveState(true); renderMusicUI();
        });
        wrap.appendChild(loadBtn); wrap.appendChild(delBtn); cRow.appendChild(wrap);
      });
    }

    const pl = PLAYLISTS.find(p => p.id === state.music.playlistId) || PLAYLISTS[0];
    const activeLocal = activeLocalTrackId ? localTracks.find(t => t.id === activeLocalTrackId) : null;
    const displayName = activeLocal ? activeLocal.name : pl.name;
    const displaySub = activeLocal ? 'Local Offline Audio • Routed via Studio FX' : pl.desc;
    const effHz = audioEngine.getEffectiveBinauralHz(pl);
    const tempoPct = Number(state.music.tempo || 100);
    const liveBpm = Math.round(pl.bpm * (tempoPct / 100));

    document.getElementById('miniTrackName').textContent = displayName;
    document.getElementById('miniTrackSub').textContent = audioEngine.playing
      ? (musicMuted ? 'Muted • Tap speaker' : (activeLocal ? 'Playing Local Track' : `Playing • ${liveBpm} BPM`))
      : 'Offline Studio • Paused';
    document.getElementById('miniEq').classList.toggle('playing', audioEngine.playing && !musicMuted);
    document.getElementById('miniPlaySvg').innerHTML = audioEngine.playing ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' : '<polygon points="6 4 20 12 6 20 6 4"/>';
    document.getElementById('musicPlayBtn').textContent = audioEngine.playing ? 'Pause Studio' : 'Play Studio';

    // Now Playing card
    const npIcon = document.getElementById('npIcon');
    if (npIcon) {
      npIcon.textContent = activeLocal ? '🎵' : pl.icon;
      document.getElementById('npTitle').textContent = displayName;
      document.getElementById('npDesc').textContent = displaySub;
      const pills = [];
      if (!activeLocal) {
        pills.push(`<span class="np-pill">KEY ${escapeHtml(pl.key || 'C')}</span>`);
        pills.push(`<span class="np-pill">${liveBpm} BPM</span>`);
        pills.push(`<span class="np-pill">${escapeHtml((pl.voice || 'rhodes').toUpperCase())}</span>`);
      } else {
        pills.push(`<span class="np-pill">LOCAL FILE</span>`);
        pills.push(`<span class="np-pill">${(tempoPct / 100).toFixed(2)}×</span>`);
      }
      pills.push(`<span class="np-pill">${effHz > 0 ? effHz + 'Hz WAVE' : 'NO WAVE'}</span>`);
      if (state.music.duckOnBreak !== false && timer.phase !== 'focus') pills.push('<span class="np-pill">BREAK DUCK</span>');
      document.getElementById('npMeta').innerHTML = pills.join('');
    }

    document.querySelectorAll('.viz-pill').forEach(b => b.classList.toggle('active', b.dataset.viz === (state.music.vizMode || 'bars')));
    const shufBtn = document.getElementById('musicShuffleBtn');
    if (shufBtn) shufBtn.classList.toggle('active', !!state.music.shuffle);
    const muteBtn = document.getElementById('musicMuteBtn');
    if (muteBtn) muteBtn.classList.toggle('active', musicMuted);
    const muteSvg = document.getElementById('musicMuteSvg');
    if (muteSvg) {
      muteSvg.innerHTML = musicMuted
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
    }
    updateLocalTrackProgress();

    // Category filter pills
    document.querySelectorAll('#playlistCatRow .filter-pill').forEach(b => b.classList.toggle('active', b.dataset.plCat === playlistCat));

    // Local tracks section
    const localWrap = document.getElementById('localTracksWrap');
    const localList = document.getElementById('localTracksList');
    if (localWrap && localList) {
      const showLocal = (playlistCat === 'all' || playlistCat === 'local') && localTracks.length > 0;
      localWrap.style.display = showLocal ? 'block' : 'none';
      localList.innerHTML = '';
      localTracks.forEach(lt => {
        const row = document.createElement('div');
        row.className = 'local-track-item' + (activeLocalTrackId === lt.id ? ' active' : '');
        row.innerHTML = `<div style="min-width:0;flex:1;"><div style="font-size:0.82rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🎵 ${escapeHtml(lt.name)}</div></div><button class="icon-btn" type="button" style="width:24px;height:24px;" aria-label="Remove track">×</button>`;
        row.addEventListener('click', (ev) => {
          if (ev.target.tagName === 'BUTTON') return;
          activeLocalTrackId = lt.id;
          audioEngine.start();
          showToast(`Playing local: ${lt.name}`);
        });
        row.querySelector('button').addEventListener('click', () => {
          try { URL.revokeObjectURL(lt.url); } catch (e) {}
          localTracks = localTracks.filter(x => x.id !== lt.id);
          if (activeLocalTrackId === lt.id) { activeLocalTrackId = null; if (audioEngine.playing) audioEngine.start(); }
          renderMusicUI();
        });
        localList.appendChild(row);
      });
    }

    // Synth playlist grid
    const grid = document.getElementById('playlistGrid');
    grid.innerHTML = '';
    if (playlistCat === 'local') {
      if (!localTracks.length) grid.innerHTML = '<div class="muted" style="grid-column:1/-1;text-align:center;padding:18px 8px;">Tap "+ Import Audio" above to load your own offline MP3/WAV/M4A files into the studio!</div>';
      return;
    }
    const items = PLAYLISTS.filter(item => playlistCat === 'all' || item.cat === playlistCat);
    items.forEach(item => {
      const card = document.createElement('button'); card.type = 'button';
      card.className = 'playlist-card' + (!activeLocalTrackId && item.id === state.music.playlistId ? ' active' : '');
      card.innerHTML = `<div class="playlist-icon">${item.icon}</div><div class="playlist-name">${escapeHtml(item.name)}</div><div class="playlist-desc">${escapeHtml(item.desc)}</div><div class="playlist-meta-tag">${escapeHtml(item.key)} • ${item.bpm} BPM • ${item.binaural > 0 ? item.binaural + 'Hz' : item.voice}</div>`;
      card.addEventListener('click', () => {
        activeLocalTrackId = null;
        state.music.playlistId = item.id;
        nativeBridge.haptic('light');
        saveState(false);
        audioEngine.start();
        showToast(`Playing: ${item.name}`);
      });
      grid.appendChild(card);
    });
  }

  /* ---------- ANALYTICS, CHECK-IN, PRs & MOOD ---------- */
  function getTodayCheckin() {
    const k = localDateKey(new Date());
    if (!state.checkins[k]) state.checkins[k] = { water: 0, stretched: false, slept: false, revised: false, planned: false };
    return state.checkins[k];
  }
  function renderCheckin() {
    const row = document.getElementById('dailyCheckinRow'); if (!row) return;
    const ch = getTodayCheckin();
    document.getElementById('waterCountLabel').textContent = `${ch.water || 0}/8`;
    row.innerHTML = '';
    CHECKIN_ITEMS.forEach(it => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'checkin-btn' + (ch[it.id] ? ' done' : '');
      btn.innerHTML = `<span>${it.icon}</span><span>${it.label}</span>`;
      btn.addEventListener('click', () => {
        ch[it.id] = !ch[it.id];
        if (ch[it.id]) awardXp(15, it.label);
        nativeBridge.haptic('light'); saveState(true); renderCheckin(); renderSyncAndSettings();
      });
      row.appendChild(btn);
    });
  }

  function renderAnalytics() {
    const sessions = state.sessions || [], todayKey = localDateKey(new Date());
    const todaySess = sessions.filter(s => s.date === todayKey);
    const todayMins = todaySess.reduce((a, b) => a + b.minutes, 0);
    const totalMins = sessions.reduce((a, b) => a + b.minutes, 0);
    const streaks = computeStreaks(sessions);
    const rated = sessions.filter(s => s.rating);
    const avgRating = rated.length ? (rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1) : '—';

    document.getElementById('kpiToday').textContent = `${todayMins}m`;
    document.getElementById('kpiTodaySub').textContent = `${todaySess.length} session${todaySess.length === 1 ? '' : 's'}`;
    document.getElementById('kpiStreak').textContent = `${streaks.current} day${streaks.current === 1 ? '' : 's'}`;
    document.getElementById('kpiBestStreak').textContent = `Best: ${streaks.best} days`;
    document.getElementById('kpiTotal').textContent = `${(totalMins / 60).toFixed(1)}h`;
    document.getElementById('kpiTotalSessions').textContent = `${sessions.length} blocks logged`;
    document.getElementById('kpiQuality').textContent = avgRating === '—' ? '—' : `${avgRating} ★`;
    document.getElementById('sampleDataBtn').textContent = state.samplePreviewActive ? 'Clear Sample' : 'Sample Week';

    renderCheckin();
    renderInsightsStrip(sessions, totalMins);
    renderWeeklyBarChart(sessions);
    renderSubjectDonut(sessions);
    renderPRs(sessions, streaks);
    renderMoodChart(sessions);
    renderHeatmap(sessions);
    renderTimeOfDay(sessions);
    renderSessionHistory(sessions);
  }

  function renderPRs(sessions, streaks) {
    const wrap = document.getElementById('prWrap'); if (!wrap) return;
    const longest = sessions.reduce((m, s) => Math.max(m, s.minutes || 0), 0);
    const byDay = {}, bySub = {};
    sessions.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + s.minutes; bySub[s.subjectId] = (bySub[s.subjectId] || 0) + s.minutes; });
    const bestDay = Object.values(byDay).reduce((m, v) => Math.max(m, v), 0);
    const topSubEntry = Object.entries(bySub).sort((a, b) => b[1] - a[1])[0];
    const topSub = topSubEntry ? (state.subjects.find(x => x.id === topSubEntry[0])?.name || 'Study') : '—';
    const cleanTracked = sessions.filter(s => typeof s.clean === 'boolean');
    const cleanRate = cleanTracked.length ? `${Math.round((cleanTracked.filter(s => s.clean).length / cleanTracked.length) * 100)}%` : '—';
    wrap.innerHTML = `
      <div class="pr-cell"><div class="k">Longest Session</div><div class="v">${longest}m</div></div>
      <div class="pr-cell"><div class="k">Best Day Total</div><div class="v">${bestDay}m</div></div>
      <div class="pr-cell"><div class="k">Longest Streak</div><div class="v">${streaks.best}d</div></div>
      <div class="pr-cell"><div class="k">Top Subject</div><div class="v">${escapeHtml(topSub)}</div></div>
      <div class="pr-cell"><div class="k">Clean Focus Rate</div><div class="v">${cleanRate}</div></div>
      <div class="pr-cell"><div class="k">Total Driver XP</div><div class="v">${getTotalXp().toLocaleString()}</div></div>
    `;
  }

  function renderMoodChart(sessions) {
    const wrap = document.getElementById('moodChartWrap'); if (!wrap) return;
    const rows = Object.entries(MOOD_META).map(([id, m]) => {
      const list = sessions.filter(s => s.mood === id && s.rating);
      const avg = list.length ? list.reduce((a, b) => a + b.rating, 0) / list.length : 0;
      return { id, label: `${m.emoji} ${m.label}`, count: list.length, avg };
    });
    if (!rows.some(r => r.count > 0)) { wrap.innerHTML = '<div class="muted" style="padding:18px 6px;text-align:center;">Pick a mood chip before focusing to see which mood drives your best sessions.</div>'; return; }
    wrap.innerHTML = rows.map(r => `
      <div class="tod-row">
        <div class="tod-head"><span>${r.label}</span><span style="font-family:var(--font-mono);color:var(--text-muted);">${r.count ? `${r.avg.toFixed(1)} ★ (${r.count})` : '—'}</span></div>
        <div class="tod-bar-bg"><div class="tod-bar-fill" style="width:${Math.round((r.avg / 5) * 100)}%"></div></div>
      </div>
    `).join('');
  }

  function computeTimeBuckets(sessions) {
    const b = [{ label: 'Morning (5–12)', mins: 0 }, { label: 'Afternoon (12–17)', mins: 0 }, { label: 'Evening (17–21)', mins: 0 }, { label: 'Night (21–5)', mins: 0 }];
    sessions.forEach(s => {
      if (!s.timestamp) return; const h = new Date(s.timestamp).getHours();
      if (h >= 5 && h < 12) b[0].mins += s.minutes; else if (h >= 12 && h < 17) b[1].mins += s.minutes;
      else if (h >= 17 && h < 21) b[2].mins += s.minutes; else b[3].mins += s.minutes;
    });
    return b;
  }

  function renderInsightsStrip(sessions, totalMins) {
    const wrap = document.getElementById('analyticsInsights'); if (!wrap) return;
    const goal = state.settings.dailyGoal || 120, today = new Date();
    let weekSum = 0, goalHits = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const m = sessions.filter(s => s.date === localDateKey(d)).reduce((a, b) => a + b.minutes, 0);
      weekSum += m; if (m >= goal) goalHits++;
    }
    const buckets = computeTimeBuckets(sessions);
    const bestB = buckets.reduce((a, b) => b.mins > a.mins ? b : a, buckets[0]);
    wrap.innerHTML = `
      <div class="insight-pill"><span class="label">7-Day Average</span><span class="val">${Math.round(weekSum / 7)} min/day</span></div>
      <div class="insight-pill"><span class="label">Daily Goals Hit</span><span class="val">${goalHits} / 7 days</span></div>
      <div class="insight-pill"><span class="label">Peak Window</span><span class="val">${bestB.mins > 0 ? bestB.label : '—'}</span></div>
      <div class="insight-pill"><span class="label">Odometer</span><span class="val">${(totalMins * 2).toLocaleString()} km</span></div>
    `;
  }

  function renderTimeOfDay(sessions) {
    const wrap = document.getElementById('timeOfDayWrap'); if (!wrap) return;
    const buckets = computeTimeBuckets(sessions), maxM = Math.max(1, ...buckets.map(b => b.mins)), total = buckets.reduce((a, b) => a + b.mins, 0);
    if (!total) { wrap.innerHTML = '<div class="muted" style="padding:20px 6px;text-align:center;">Log a session to discover your peak focus hours.</div>'; return; }
    wrap.innerHTML = buckets.map(b => `<div class="tod-row"><div class="tod-head"><span>${b.label}</span><span style="font-family:var(--font-mono);color:var(--text-muted);">${b.mins}m (${Math.round((b.mins / total) * 100)}%)</span></div><div class="tod-bar-bg"><div class="tod-bar-fill" style="width:${Math.round((b.mins / maxM) * 100)}%"></div></div></div>`).join('');
  }

  function renderWeeklyBarChart(sessions) {
    const wrap = document.getElementById('barChartWrap'), days = [], today = new Date(), labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let weekSum = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const mins = sessions.filter(s => s.date === localDateKey(d)).reduce((a, b) => a + b.minutes, 0);
      weekSum += mins; days.push({ label: labels[d.getDay()], mins, isToday: i === 0 });
    }
    document.getElementById('weeklyTotalLabel').textContent = `${weekSum}m total`;
    const maxVal = Math.max(state.settings.dailyGoal || 60, ...days.map(d => d.mins), 30);
    const W = 380, H = 185, padL = 28, padB = 26, padT = 16, chartH = H - padB - padT;
    const goalY = padT + chartH * (1 - Math.min(1, (state.settings.dailyGoal || 120) / maxVal)), slotW = (W - padL - 12) / 7;
    const barsSvg = days.map((d, idx) => {
      const barH = Math.max(3, (d.mins / maxVal) * chartH), x = padL + idx * slotW + slotW * 0.22, y = padT + chartH - barH, bw = slotW * 0.56;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH.toFixed(1)}" rx="6" fill="${d.isToday ? 'var(--gold)' : 'var(--accent)'}" opacity="${d.mins > 0 ? 0.92 : 0.2}"></rect>
        <text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--text-muted)" font-size="9">${d.mins > 0 ? d.mins : ''}</text>
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="${d.isToday ? 'var(--text)' : 'var(--text-muted)'}" font-size="10" font-weight="${d.isToday ? '700' : '500'}">${d.label}</text>`;
    }).join('');
    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:200px;display:block;"><line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - 8}" y2="${goalY.toFixed(1)}" stroke="var(--gold)" stroke-dasharray="4 4" stroke-width="1" opacity="0.55"/><text x="${W - 10}" y="${(goalY - 4).toFixed(1)}" text-anchor="end" fill="var(--gold)" font-size="9">Goal ${state.settings.dailyGoal}m</text>${barsSvg}</svg>`;
  }

  function renderSubjectDonut(sessions) {
    const wrap = document.getElementById('donutChartWrap'), totals = {};
    sessions.forEach(s => { totals[s.subjectId] = (totals[s.subjectId] || 0) + s.minutes; });
    const entries = Object.entries(totals).map(([id, mins]) => {
      const sub = state.subjects.find(s => s.id === id) || { name: 'Other', color: '#9b8cff' };
      return { name: sub.name, color: sub.color, mins };
    }).sort((a, b) => b.mins - a.mins);
    const sum = entries.reduce((a, b) => a + b.mins, 0);
    if (!sum) { wrap.innerHTML = '<div class="muted" style="padding:28px 10px;text-align:center;">Complete a focus session or load Sample Week to see balance.</div>'; return; }
    const r = 56, C = 2 * Math.PI * r; let offset = 0;
    const arcs = entries.map(e => { const len = (e.mins / sum) * C, s = `<circle cx="75" cy="75" r="${r}" fill="none" stroke="${e.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"></circle>`; offset += len; return s; }).join('');
    const legend = entries.map(e => `<div class="row-between" style="font-size:0.8rem;gap:12px;"><span style="display:flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:${e.color};display:inline-block;"></span>${escapeHtml(e.name)}</span><span style="font-family:var(--font-mono);color:var(--text-muted);">${Math.round((e.mins / sum) * 100)}% (${e.mins}m)</span></div>`).join('');
    wrap.innerHTML = `<svg viewBox="0 0 150 150" width="142" height="142" style="transform:rotate(-90deg);flex-shrink:0;"><circle cx="75" cy="75" r="${r}" fill="none" stroke="var(--bg-elevated)" stroke-width="16"></circle>${arcs}</svg><div style="flex:1;min-width:155px;display:flex;flex-direction:column;gap:7px;">${legend}</div>`;
  }

  function renderHeatmap(sessions) {
    const grid = document.getElementById('heatmapGrid'); grid.innerHTML = '';
    const map = {}; sessions.forEach(s => { map[s.date] = (map[s.date] || 0) + s.minutes; });
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const key = localDateKey(d), mins = map[key] || 0;
      const cell = document.createElement('div');
      cell.className = 'heat-cell' + (mins === 0 ? '' : mins < 30 ? ' heat-1' : mins < 60 ? ' heat-2' : mins < 100 ? ' heat-3' : ' heat-4');
      cell.title = `${key}: ${mins} min`; grid.appendChild(cell);
    }
  }

  function renderSessionHistory(sessions) {
    const list = document.getElementById('sessionHistoryList');
    const filter = document.getElementById('historyFilterSelect').value || 'all';
    const filtered = sessions.filter(s => filter === 'all' || s.subjectId === filter).slice(0, 30);
    list.innerHTML = '';
    if (!filtered.length) { list.innerHTML = '<div class="muted">No sessions recorded yet.</div>'; return; }
    filtered.forEach(s => {
      const sub = state.subjects.find(x => x.id === s.subjectId) || { name: 'Study', color: '#9b8cff' };
      const moodEmoji = s.mood && MOOD_META[s.mood] ? MOOD_META[s.mood].emoji : '';
      const row = document.createElement('div'); row.className = 'task-item';
      row.innerHTML = `
        <div class="task-body"><div class="task-text" style="font-size:0.84rem;"><span style="color:${sub.color}">●</span> ${escapeHtml(sub.name)} — ${s.minutes}m ${moodEmoji} ${s.clean ? '🛡️' : ''}</div>
        <div class="task-meta"><span>${s.date}</span><span>${'★'.repeat(s.rating || 4)}</span>${s.note ? `<span>${escapeHtml(s.note)}</span>` : ''}</div></div>
        <button class="icon-btn" type="button" style="width:28px;height:28px;">×</button>
      `;
      row.querySelector('button').addEventListener('click', () => { state.sessions = state.sessions.filter(x => x.id !== s.id); saveState(true); renderAll(); });
      list.appendChild(row);
    });
  }

  /* ---------- SETTINGS & 18 BADGES ---------- */
  function updateNotifStatusUI() {
    const lbl = document.getElementById('notifStatusLabel'); if (!lbl) return;
    lbl.textContent = state.settings.dailyReminderEnabled
      ? (nativeBridge.hasNotifPermission() ? `Scheduled daily at ${state.settings.dailyReminderTime || '19:00'}` : 'Permission needed for alerts')
      : (nativeBridge.isNative() ? 'Native Android alarm ready' : 'Tap switch to enable');
  }

  function applyBlueLightFilter() {
    const ov = document.getElementById('blueLightOverlay');
    const pct = Number(state.settings.blueLight || 0);
    if (ov) {
      ov.style.display = pct > 0 ? 'block' : 'none';
      ov.style.background = `rgba(255, 148, 36, ${(pct / 100).toFixed(2)})`;
    }
  }

  /* ---------- TRANSPARENT GLASS & BACKGROUND WALLPAPER (v3.7) ---------- */
  const SKY_WALLPAPERS = {
    'sky-red':     { src: 'assets/images/wallpapers/sky-red.jpg',     label: 'Red Sky' },
    'sky-blue':    { src: 'assets/images/wallpapers/sky-blue.jpg',    label: 'Blue Sky' },
    'sky-gold':    { src: 'assets/images/wallpapers/sky-gold.jpg',    label: 'Gold Sky' },
    'sky-green':   { src: 'assets/images/wallpapers/sky-green.jpg',   label: 'Green Sky' },
    'sky-purple':  { src: 'assets/images/wallpapers/sky-purple.jpg',  label: 'Purple Sky' },
    'sky-stealth': { src: 'assets/images/wallpapers/sky-stealth.jpg', label: 'Stealth Sky' }
  };
  const WP_PRESETS = ['none', 'auto-car', 'sky-red', 'sky-blue', 'sky-gold', 'sky-green', 'sky-purple', 'sky-stealth', 'crimson-circuit', 'midnight-nebula', 'emerald-mist', 'sunset-drift', 'cyber-grid', 'frosted-aurora'];
  const GRAD_PRESETS = ['crimson-circuit', 'midnight-nebula', 'emerald-mist', 'sunset-drift', 'cyber-grid', 'frosted-aurora'];
  function getEffectiveCarColor() {
    const enabled = state.settings.subjectTheme !== false;
    const sub = state.subjects.find(x => x.id === state.selectedSubjectId) || state.subjects[0];
    const hex = (sub && sub.color) ? sub.color : '#ff4d2e';
    const paint = PAINT_FINISHES.find(p => p.id === (state.carPaint || 'auto')) || PAINT_FINISHES[0];
    const carHex = paint.id === 'auto' ? (enabled ? hex : '#e63222') : (paint.hex || '#e63222');
    const [cr, cg, cb] = hexToRgb(carHex);
    const sourceLabel = paint.id === 'auto' ? (enabled && sub ? sub.name : 'Guards Red') : paint.label;
    return { carHex, carDark: !!paint.dark || (cr + cg + cb) < 110, sourceLabel };
  }
  function resolveSkyKeyForColor(hex, isDark) {
    if (isDark) return 'sky-stealth';
    const [r, g, b] = hexToRgb(hex || '#e63222');
    const hue = rgbToHue(r, g, b);
    if (hue < 24 || hue >= 332) return 'sky-red';
    if (hue < 68) return 'sky-gold';
    if (hue < 168) return 'sky-green';
    if (hue < 248) return 'sky-blue';
    return 'sky-purple';
  }
  let customWallpaperUrl = null;
  const wallpaperDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('No IndexedDB'));
        const req = indexedDB.open('StudySparkWallpaperDB', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('wallpaper')) db.createObjectStore('wallpaper', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async save(blob, name) {
      try {
        const db = await this.open();
        const tx = db.transaction('wallpaper', 'readwrite');
        tx.objectStore('wallpaper').put({ id: 'current', blob, name: String(name || 'Custom Photo') });
      } catch (e) {}
    },
    async load() {
      try {
        const db = await this.open();
        return await new Promise(res => {
          const tx = db.transaction('wallpaper', 'readonly');
          const req = tx.objectStore('wallpaper').get('current');
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => res(null);
        });
      } catch (e) { return null; }
    },
    async clear() {
      try {
        const db = await this.open();
        const tx = db.transaction('wallpaper', 'readwrite');
        tx.objectStore('wallpaper').delete('current');
      } catch (e) {}
    }
  };
  let customWallpaperName = '';

  function compressWallpaperIfNeeded(file) {
    if (!file || file.size <= 2 * 1024 * 1024) return Promise.resolve(file);
    return new Promise(resolve => {
      const tmpUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxEdge = 1600;
          let w = img.naturalWidth || maxEdge, h = img.naturalHeight || maxEdge;
          if (w > maxEdge || h > maxEdge) {
            const s = maxEdge / Math.max(w, h);
            w = Math.round(w * s); h = Math.round(h * s);
          }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(tmpUrl);
          c.toBlob(b => resolve(b || file), 'image/jpeg', 0.86);
        } catch (e) {
          URL.revokeObjectURL(tmpUrl);
          resolve(file);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(tmpUrl); resolve(file); };
      img.src = tmpUrl;
    });
  }

  function applyWallpaperAndGlass() {
    const root = document.documentElement;
    const glassOn = state.settings.glassEnabled !== false;
    const op = Math.max(0, Math.min(100, Number(state.settings.glassOpacity ?? 0)));
    const blur = Math.max(0, Math.min(24, Number(state.settings.glassBlur ?? 0)));
    const dim = Math.max(0, Math.min(80, Number(state.settings.wallpaperDim ?? 10)));
    const preset = String(state.settings.wallpaperPreset || 'auto-car');

    document.body.classList.toggle('glass-ui', glassOn);
    document.body.classList.toggle('glass-no-blur', blur <= 0);
    const t = op / 100;
    root.style.setProperty('--glass-card-a', (t * 0.92).toFixed(3));
    root.style.setProperty('--glass-elev-a', (t * 0.86).toFixed(3));
    root.style.setProperty('--glass-btn-a', (t * 0.78).toFixed(3));
    root.style.setProperty('--glass-nav-a', (t * 0.90).toFixed(3));
    root.style.setProperty('--glass-primary-a', (t * 0.82).toFixed(3));
    root.style.setProperty('--glass-accent-fill-a', (t * 0.72).toFixed(3));
    root.style.setProperty('--glass-border-a', (0.22 + (1 - t) * 0.06).toFixed(3));
    root.style.setProperty('--glass-border-strong-a', (0.42 + (1 - t) * 0.08).toFixed(3));
    root.style.setProperty('--glass-blur', blur + 'px');
    root.style.setProperty('--wp-dim-a', (dim / 100).toFixed(2));

    const wpEl = document.getElementById('wallpaperLayer');
    const dimEl = document.getElementById('wallpaperDimOverlay');
    let activeSkyKey = null;
    let activeStatusText = 'Offline • Zero upload';
    let isPhotoSky = false;

    if (wpEl) {
      GRAD_PRESETS.forEach(p => wpEl.classList.remove('wp-' + p));
      wpEl.classList.remove('photo-sky');

      if (preset === 'custom' && customWallpaperUrl) {
        wpEl.style.backgroundImage = `url("${customWallpaperUrl}")`;
        wpEl.classList.add('active');
        if (dimEl) dimEl.classList.toggle('active', dim > 0);
        document.body.classList.add('has-wallpaper');
        activeStatusText = (`Photo: ${customWallpaperName || 'Custom'}`).slice(0, 28);
      } else if (preset === 'auto-car' || SKY_WALLPAPERS[preset]) {
        const carInfo = getEffectiveCarColor();
        activeSkyKey = preset === 'auto-car' ? resolveSkyKeyForColor(carInfo.carHex, carInfo.carDark) : preset;
        const skyObj = SKY_WALLPAPERS[activeSkyKey];
        wpEl.style.backgroundImage = `url("${skyObj.src}")`;
        wpEl.classList.add('photo-sky', 'active');
        if (dimEl) dimEl.classList.toggle('active', dim > 0);
        document.body.classList.add('has-wallpaper');
        isPhotoSky = true;
        activeStatusText = preset === 'auto-car'
          ? `Auto: ${skyObj.label} (${carInfo.sourceLabel})`
          : `Sky: ${skyObj.label}`;
      } else if (preset !== 'none' && GRAD_PRESETS.includes(preset)) {
        wpEl.style.backgroundImage = '';
        wpEl.classList.add('wp-' + preset, 'active');
        if (dimEl) dimEl.classList.toggle('active', dim > 0);
        document.body.classList.add('has-wallpaper');
        activeStatusText = `Preset: ${preset.replace(/-/g, ' ')}`;
      } else {
        wpEl.style.backgroundImage = '';
        wpEl.classList.remove('active');
        if (dimEl) dimEl.classList.remove('active');
        document.body.classList.remove('has-wallpaper');
      }
    }
    document.body.classList.toggle('has-photo-sky', isPhotoSky);
    if (isPhotoSky) {
      nativeBridge.setThemeColors('#050506', false);
    } else {
      const meta = THEME_META[state.theme || 'minimal-light'] || THEME_META['minimal-light'];
      nativeBridge.setThemeColors(meta.bg, meta.light);
    }

    // Sync Settings controls
    const gSw = document.getElementById('glassModeSwitch');
    if (gSw) { gSw.classList.toggle('on', glassOn); gSw.setAttribute('aria-checked', String(glassOn)); }
    document.querySelectorAll('#wallpaperGrid .wp-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.wp === preset);
    });
    const clrBtn = document.getElementById('clearWallpaperBtn');
    const wpLbl = document.getElementById('wpCustomLabel');
    if (clrBtn) clrBtn.style.display = customWallpaperUrl ? 'inline-flex' : 'none';
    if (wpLbl) wpLbl.textContent = activeStatusText.slice(0, 32);
    const opIn = document.getElementById('glassOpacityInput'), opV = document.getElementById('glassOpacityVal');
    if (opIn && opV) { opIn.value = op; opV.textContent = op + '%'; }
    const blIn = document.getElementById('glassBlurInput'), blV = document.getElementById('glassBlurVal');
    if (blIn && blV) { blIn.value = blur; blV.textContent = blur + 'px'; }
    const dmIn = document.getElementById('wallpaperDimInput'), dmV = document.getElementById('wallpaperDimVal');
    if (dmIn && dmV) { dmIn.value = dim; dmV.textContent = dim + '%'; }
  }

  function renderSyncAndSettings() {
    const theme = state.theme || 'minimal-light';
    document.documentElement.setAttribute('data-theme', theme);
    const meta = THEME_META[theme] || THEME_META['minimal-light'];
    nativeBridge.setThemeColors(meta.bg, meta.light);
    applyBlueLightFilter();
    applyWallpaperAndGlass();
    document.querySelectorAll('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.themeChoice === theme));

    const pInp = document.getElementById('profileNameInput');
    if (pInp && document.activeElement !== pInp) pInp.value = state.profileName || '';

    const hs = document.getElementById('homeSavedStatus');
    if (hs) hs.textContent = state.lastSyncedAt ? `✓ Stored at ${new Date(state.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Tap to store end-of-day progress';

    const sessions = state.sessions || [], totalMins = sessions.reduce((a, b) => a + b.minutes, 0);
    const streaks = computeStreaks(sessions);
    state.streakFreezes = Math.max(state.streakFreezes || 1, Math.floor(streaks.best / 3) + 1);
    document.getElementById('freezeTokenBadge').textContent = `🛡️ ${state.streakFreezes} Freeze${state.streakFreezes === 1 ? '' : 's'}`;

    const masteredCards = (state.flashcards || []).filter(c => (c.box || 0) >= 2).length;
    const doneTasks = (state.tasks || []).filter(t => t.done).length;
    const doneCheckins = Object.values(state.checkins || {}).filter(c => c.stretched && c.slept && c.revised && c.planned).length;

    const badges = [
      { emoji: '🌱', name: 'First Spark', req: '1 session', ok: sessions.length >= 1 },
      { emoji: '🔥', name: '3-Day Flame', req: '3-day streak', ok: streaks.best >= 3 },
      { emoji: '🏆', name: 'Week Warrior', req: '7-day streak', ok: streaks.best >= 7 },
      { emoji: '⚡', name: 'Deep Diver', req: '5+ hours', ok: totalMins >= 300 },
      { emoji: '🏛️', name: 'Endurance 10h', req: '10+ hours', ok: totalMins >= 600 },
      { emoji: '🏃', name: 'Marathoner', req: '60m+ session', ok: sessions.some(s => s.minutes >= 60) },
      { emoji: '📚', name: 'Multi-Subject', req: '3+ subjects', ok: new Set(sessions.map(s => s.subjectId)).size >= 3 },
      { emoji: '💎', name: 'Focus Centurion', req: '20+ sessions', ok: sessions.length >= 20 },
      { emoji: '🌙', name: 'Night Owl', req: 'After 9 PM', ok: sessions.some(s => s.timestamp && new Date(s.timestamp).getHours() >= 21) },
      { emoji: '🌅', name: 'Early Bird', req: 'Before 8 AM', ok: sessions.some(s => s.timestamp && new Date(s.timestamp).getHours() < 8) },
      { emoji: '🧠', name: 'Card Scholar', req: '5 mastered', ok: masteredCards >= 5 },
      { emoji: '🎯', name: 'Quiz Whiz', req: '10 quiz hits', ok: (state.quizCorrect || 0) >= 10 },
      { emoji: '✅', name: 'Task Crusher', req: '5 tasks done', ok: doneTasks >= 5 },
      { emoji: '🛡️', name: 'Clean Run', req: '3 shielded', ok: (state.cleanRuns || 0) >= 3 },
      { emoji: '🗓️', name: 'Time Blocker', req: '3 plan blocks', ok: (state.planBlocks || []).filter(b => b.done).length >= 3 },
      { emoji: '📐', name: 'Formula Keeper', req: '2 custom', ok: (state.customFormulas || []).length >= 2 },
      { emoji: '💪', name: 'Habit Hero', req: 'Full check-in', ok: doneCheckins >= 1 },
      { emoji: '🏎️', name: 'Supercar Club', req: '100+ km', ok: totalMins * 2 >= 100 }
    ];
    document.getElementById('badgeGrid').innerHTML = badges.map(b => `<div class="badge-card ${b.ok ? 'unlocked' : ''}"><div class="badge-emoji">${b.emoji}</div><div class="badge-name">${b.name}</div><div class="badge-req">${b.req}</div></div>`).join('');

    [['pomoMinsInput', 'pomoMinsVal', state.settings.pomodoro, 'm'], ['shortBreakInput', 'shortBreakVal', state.settings.shortBreak, 'm'],
     ['longBreakInput', 'longBreakVal', state.settings.longBreak, 'm'], ['dailyGoalInput', 'dailyGoalVal', state.settings.dailyGoal, 'm'],
     ['blueLightInput', 'blueLightVal', state.settings.blueLight || 0, '%']].forEach(([i, v, val, u]) => {
      document.getElementById(i).value = val; document.getElementById(v).textContent = val + u;
    });
    document.getElementById('chimeSelect').value = state.settings.chime;

    applySubjectTheme();
    const syncSw = (id, on) => { const el = document.getElementById(id); if (el) { el.classList.toggle('on', !!on); el.setAttribute('aria-checked', String(!!on)); } };
    syncSw('subjectThemeSwitch', state.settings.subjectTheme !== false);
    syncSw('autoBreakSwitch', !!state.settings.autoBreak);
    syncSw('autoMusicSwitch', !!state.settings.autoMusic);
    syncSw('keepScreenSwitch', state.settings.keepScreenOn !== false);
    const bsSel = document.getElementById('batterySaverSelect');
    if (bsSel) bsSel.value = state.settings.batterySaver || 'auto';
    refreshVizColors();
    applyBatterySaverMode();
    syncSw('hapticsSwitch', state.settings.haptics !== false);
    syncSw('liveNotifSwitch', state.settings.liveNotifEnabled !== false);
    const lnLbl = document.getElementById('liveNotifStatusLabel');
    if (lnLbl) {
      lnLbl.textContent = state.settings.liveNotifEnabled !== false
        ? (nativeBridge.isNative() && !nativeBridge.hasNotifPermission() ? 'Allow Notifications permission to show live controls' : 'Active countdown & Pause/+5m/Stop controls in shade')
        : 'Disabled (timer still tracks locally)';
    }
    updateAppBlockerPillUI();
    syncSw('dailyRemSwitch', !!state.settings.dailyReminderEnabled);
    syncSw('duckBreakSwitch', state.music.duckOnBreak !== false);
    syncSw('autoNextTrackSwitch', !!state.music.autoRotate);
    const rt = document.getElementById('dailyRemTime'); if (rt && document.activeElement !== rt) rt.value = state.settings.dailyReminderTime || '19:00';
    updateNotifStatusUI();

    ['master', 'synth', 'rain', 'ocean', 'fire', 'typing', 'brown', 'vinyl', 'binaural'].forEach(k => {
      const inp = document.getElementById(k + 'Vol'), val = document.getElementById(k + 'VolVal');
      if (inp && val) { const v = state.music[k] ?? (k === 'synth' ? 80 : 0); inp.value = v; val.textContent = v + '%'; }
    });
    const bmSel = document.getElementById('binauralModeSelect');
    if (bmSel) bmSel.value = String(state.music.binauralMode ?? 'auto');
    const revSl = document.getElementById('reverbSlider'), revVal = document.getElementById('reverbVal');
    if (revSl && revVal) { revSl.value = state.music.reverb ?? 35; revVal.textContent = (state.music.reverb ?? 35) + '%'; }
    const tmpSl = document.getElementById('tempoSlider'), tmpVal = document.getElementById('tempoVal');
    if (tmpSl && tmpVal) { const t = state.music.tempo ?? 100; tmpSl.value = t; tmpVal.textContent = (t / 100).toFixed(2) + '×'; }
    [['eqBass', 'eqBassSlider', 'eqBassVal', 2], ['eqMid', 'eqMidSlider', 'eqMidVal', 0], ['eqTreble', 'eqTrebleSlider', 'eqTrebleVal', -1]].forEach(([k, sId, vId, d]) => {
      const s = document.getElementById(sId), vEl = document.getElementById(vId);
      const val = Number(state.music[k] ?? d);
      if (s && vEl) { s.value = val; vEl.textContent = `${val > 0 ? '+' : ''}${val}dB`; }
    });
    document.getElementById('appVersionFooter').textContent = `StudySpark v${APP_VERSION} • 100% Offline • ${nativeBridge.isNative() ? 'Native Android Edition' : 'Web Edition'}`;
  }

  function renderAll() {
    renderSubjects(); renderTimerUI(); renderDailyGoalAndHeader(); renderStudyHub(); renderMusicUI(); renderAnalytics(); renderSyncAndSettings();
  }

  /* ---------- BACKUP, CSV, MARKDOWN REPORT & SHARE ---------- */
  function exportJsonBackup() {
    nativeBridge.saveFile(`studyspark-backup-${localDateKey(new Date())}.json`, JSON.stringify(state, null, 2), 'application/json');
    showToast('Backup exported!');
  }
  function exportCsvReport() {
    const rows = [['Date', 'Subject', 'Minutes', 'Rating', 'Mood', 'Clean', 'Note']];
    (state.sessions || []).forEach(s => {
      const sub = state.subjects.find(x => x.id === s.subjectId);
      const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      rows.push([s.date, sub ? sub.name : 'Study', s.minutes, s.rating || 4, s.mood || '', s.clean ? 'Yes' : '', s.note || ''].map(esc).join(','));
    });
    nativeBridge.saveFile(`studyspark-sessions-${localDateKey(new Date())}.csv`, rows.join('\n'), 'text/csv');
    showToast('CSV exported!');
  }
  function exportMarkdownReport() {
    const sessions = state.sessions || [], totalMins = sessions.reduce((a, b) => a + b.minutes, 0);
    const streaks = computeStreaks(sessions), rank = getRankInfo(getTotalXp());
    const md = `# StudySpark Study Report (${localDateKey(new Date())})\n\n- **Student:** ${state.profileName || 'Racer'}\n- **Rank:** Lv.${rank.cur.lv} ${rank.cur.name} (${rank.xp} XP)\n- **Total Study:** ${(totalMins / 60).toFixed(1)}h (${sessions.length} sessions, ${(totalMins * 2).toLocaleString()} km)\n- **Current Streak:** ${streaks.current}d (Best: ${streaks.best}d)\n- **Tasks Completed:** ${getTaskCounts().done} / ${getTaskCounts().total}\n- **Flashcards Mastered:** ${(state.flashcards || []).filter(c => (c.box || 0) >= 2).length} / ${(state.flashcards || []).length}\n`;
    nativeBridge.saveFile(`studyspark-report-${localDateKey(new Date())}.md`, md, 'text/markdown');
    showToast('Report exported (.md)!');
  }
  function importJsonString(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object') { showToast('Invalid backup file'); return false; }
      state = normalizeState(parsed); saveState(false);
      updateSmartKeepScreenOn();
      nativeBridge.syncDailyReminder(); syncBlockerToNative(); renderAll();
      showToast(`Restored ${state.sessions.length} sessions & ${state.tasks.length} tasks!`);
      return true;
    } catch (e) { showToast('Could not parse backup JSON'); return false; }
  }
  function encodeSyncCode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj)); let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'SS3:' + btoa(bin);
  }
  function decodeSyncCode(code) {
    const clean = String(code || '').trim();
    const payload = (clean.startsWith('SS3:') || clean.startsWith('SS2:')) ? clean.slice(4) : clean;
    const bin = atob(payload), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function shareSummary(isLicense) {
    const rank = getRankInfo(getTotalXp()), totalMins = (state.sessions || []).reduce((a, b) => a + b.minutes, 0);
    const streaks = computeStreaks(state.sessions || []), car = getActiveCar();
    const txt = isLicense
      ? `🪪 StudySpark Super License\nDriver: ${state.profileName || 'Racer'} | Lv.${rank.cur.lv} ${rank.cur.name}\nXP: ${rank.xp.toLocaleString()} | Distance: ${(totalMins * 2).toLocaleString()} km\nCar: ${car.name} @ ${state.circuit || 'MONZA'}\nBest Streak: ${streaks.best}d | Clean Runs: ${state.cleanRuns || 0}`
      : `🏁 StudySpark (${localDateKey(new Date())})\n• Total: ${(totalMins / 60).toFixed(1)}h | Streak: ${streaks.current}d\n• Rank: Lv.${rank.cur.lv} ${rank.cur.name} (${rank.xp} XP)\n• Car: ${car.name} (${(totalMins * 2).toLocaleString()} km)`;
    nativeBridge.shareText('StudySpark Progress', txt);
  }

  /* ---------- MODALS & LEAVE ---------- */
  function openSessionModal(minutes, manual) {
    isManualModal = !!manual; pendingModalSession = { minutes: minutes || 25 }; selectedRating = 5;
    document.getElementById('modalTitle').textContent = manual ? 'Log Offline Study Session' : `Focus Block Complete (+${minutes}m)`;
    document.getElementById('modalSubtitle').textContent = manual ? 'Record offline study away from the screen' : 'Rate your focus to earn XP & update your streak';
    document.getElementById('manualFields').style.display = manual ? 'block' : 'none';
    document.getElementById('sessionNoteInput').value = '';
    updateStarButtons();
    document.getElementById('sessionModal').classList.add('open');
  }
  function closeSessionModal() { document.getElementById('sessionModal').classList.remove('open'); pendingModalSession = null; }
  function updateStarButtons() { document.querySelectorAll('#starRow .star-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.star) <= selectedRating)); }
  function hasUnsavedProgress() { return ((timer.phase === 'focus') ? Math.floor(timer.elapsedSeconds / 60) : 0) >= 1 || (state.syncQueueCount || 0) > 0; }
  function openLeaveModal(fromReturn) {
    const todayMins = (state.sessions || []).filter(s => s.date === localDateKey(new Date())).reduce((a, b) => a + b.minutes, 0);
    const activeMins = (timer.phase === 'focus') ? Math.floor(timer.elapsedSeconds / 60) : 0;
    document.getElementById('leaveModalDesc').textContent = fromReturn ? "You left before saving — tap below to lock in today's study progress." : 'Store your sessions, active timer & streak safely before leaving.';
    document.getElementById('leaveSummaryBox').innerHTML = `<div class="row-between"><span class="muted">Today's Saved</span><strong>${todayMins} min</strong></div><div class="row-between"><span class="muted">Active Timer</span><strong style="color:var(--accent);">${activeMins > 0 ? '+' + activeMins + 'm ready' : '0 min'}</strong></div><div class="row-between"><span class="muted">Current Streak</span><strong>🔥 ${computeStreaks(state.sessions || []).current}d</strong></div>`;
    document.getElementById('leaveModal').classList.add('open');
  }
  function saveTodaysProgress(alsoDownload) {
    const activeMins = (timer.phase === 'focus') ? Math.floor(timer.elapsedSeconds / 60) : 0;
    if (activeMins >= 1) {
      pauseTimer(false);
      state.sessions.unshift({ id: 's_' + Date.now(), date: localDateKey(new Date()), timestamp: Date.now(), minutes: activeMins, subjectId: state.selectedSubjectId, rating: 5, mood: selectedMood, clean: state.settings.strictMode && sessionDistractions === 0, note: 'Saved before leaving' });
      setTimerMode(timer.mode, 'focus');
    }
    state.lastSyncedAt = Date.now(); state.syncQueueCount = 0; leftWithUnsaved = false;
    saveState(false); document.getElementById('leaveModal').classList.remove('open'); renderAll();
    if (alsoDownload) exportJsonBackup(); else showToast(activeMins >= 1 ? `Saved +${activeMins}m!` : "Today's progress saved!");
  }
  function check3DayInactivity(forceTest) {
    const now = Date.now(), lastOpen = state.lastOpenedAt || now;
    const isDue = forceTest || ((now - lastOpen) >= 3 * 86400000 && (now - (state.lastInactivityNotifAt || 0)) >= 12 * 3600000);
    if (!isDue) return;
    const car = getActiveCar();
    document.getElementById('inactivityTitle').textContent = `${car.name} Engine Alert!`;
    document.getElementById('inactivityBody').textContent = `Your ${car.name} has been parked for ${forceTest ? '3' : Math.floor((now - lastOpen) / 86400000)} days — fire up the ${car.engine} and run a study lap!`;
    document.getElementById('inactivityModal').classList.add('open');
    state.lastInactivityNotifAt = now; saveState(false);
    if (forceTest) nativeBridge.showNotification(`🏎️ ${car.name} Engine Alert!`, 'Time to fire up a study session!');
  }

  /* ---------- NAVIGATION & HELPERS ---------- */
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('view-' + viewName); if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
    if (viewName === 'analytics') renderAnalytics();
    if (viewName === 'study') renderStudyHub();
    if (viewName === 'sync') updateNotifStatusUI();
    if (viewName === 'music') drawVisualizerOnce();
    if (viewName === 'focus') drawSkyScene();
    scheduleRenderLoop();
  }
  function escapeHtml(str) { return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function updateNetworkIndicator() {
    document.getElementById('netDot').classList.toggle('offline', navigator.onLine === false);
    document.getElementById('netStatusLabel').textContent = nativeBridge.isNative() ? 'v3.8 • Offline APK' : (navigator.onLine === false ? 'Offline Mode • Ready' : 'v3.8 • 100% Offline');
  }

  /* ---------- DISTRACTION APP BLOCKER (v3.5) ---------- */
  const POPULAR_DISTRACTION_APPS = [
    { pkg: 'com.instagram.android', name: 'Instagram' },
    { pkg: 'com.google.android.youtube', name: 'YouTube' },
    { pkg: 'com.zhiliaoapp.musically', name: 'TikTok' },
    { pkg: 'com.reddit.frontpage', name: 'Reddit' },
    { pkg: 'com.snapchat.android', name: 'Snapchat' },
    { pkg: 'com.twitter.android', name: 'X / Twitter' },
    { pkg: 'com.whatsapp', name: 'WhatsApp' },
    { pkg: 'com.discord', name: 'Discord' }
  ];
  let blockerCachedApps = null;
  let blockerSearchQuery = '';
  let blockerStatusCache = { enabled: true, liveNotif: true, usageAccess: false, overlayAccess: false, blocksToday: 0 };

  function syncBlockerToNative() {
    const pkgs = Array.isArray(state.settings.blockedApps) ? state.settings.blockedApps : [];
    nativeBridge.setBlockerEnabled(state.settings.blockerEnabled !== false);
    nativeBridge.setLiveNotifEnabled(state.settings.liveNotifEnabled !== false);
    nativeBridge.setBlockedPackages(pkgs);
    refreshBlockerStatus();
  }

  function refreshBlockerStatus() {
    const st = nativeBridge.getAppBlockerStatus();
    if (st) {
      blockerStatusCache = st;
    }
    updateAppBlockerPillUI();
    if (document.getElementById('appBlockerModal')?.classList.contains('open')) {
      renderAppBlockerModal();
    }
  }

  function updateAppBlockerPillUI() {
    const pkgs = Array.isArray(state.settings.blockedApps) ? state.settings.blockedApps : [];
    const on = state.settings.blockerEnabled !== false && pkgs.length > 0;
    const btn = document.getElementById('appBlockerBtn');
    const lbl = document.getElementById('appBlockerLabel');
    if (btn && lbl) {
      btn.className = 'shield-pill' + (on ? ' blocker-on' : '');
      lbl.textContent = on ? `Blocker: ${pkgs.length} app${pkgs.length === 1 ? '' : 's'}` : 'Blocker: Off';
    }
    const setLbl = document.getElementById('blockerStatusLabel');
    if (setLbl) {
      if (!pkgs.length) setLbl.textContent = '0 apps selected • Tap to block distractions';
      else if (state.settings.blockerEnabled === false) setLbl.textContent = `Paused (${pkgs.length} saved)`;
      else {
        const missing = nativeBridge.isNative() && !blockerStatusCache.usageAccess;
        setLbl.textContent = missing
          ? `${pkgs.length} app${pkgs.length === 1 ? '' : 's'} • Grant Usage Access`
          : `Active • ${pkgs.length} app${pkgs.length === 1 ? '' : 's'} locked while focusing`;
      }
    }
  }

  function toggleBlockedPkg(pkg) {
    if (!pkg) return;
    if (!Array.isArray(state.settings.blockedApps)) state.settings.blockedApps = [];
    const idx = state.settings.blockedApps.indexOf(pkg);
    if (idx >= 0) state.settings.blockedApps.splice(idx, 1);
    else state.settings.blockedApps.push(pkg);
    nativeBridge.haptic('light');
    saveState(false);
    nativeBridge.setBlockedPackages(state.settings.blockedApps);
    updateAppBlockerPillUI();
    renderAppBlockerModal();
  }

  function getDisplayAppsList() {
    if (!blockerCachedApps) {
      const nativeApps = nativeBridge.getInstalledApps();
      if (nativeApps && nativeApps.length) {
        blockerCachedApps = nativeApps.map(a => ({ pkg: a.pkg, name: a.name }));
      } else {
        blockerCachedApps = POPULAR_DISTRACTION_APPS.slice();
      }
    }
    const seen = new Set(blockerCachedApps.map(a => a.pkg));
    const merged = blockerCachedApps.slice();
    POPULAR_DISTRACTION_APPS.forEach(p => { if (!seen.has(p.pkg)) { seen.add(p.pkg); merged.push(p); } });
    return merged;
  }

  function renderAppBlockerModal() {
    const blocked = new Set(Array.isArray(state.settings.blockedApps) ? state.settings.blockedApps : []);
    const enabled = state.settings.blockerEnabled !== false;
    const sw = document.getElementById('blockerModalSwitch');
    if (sw) { sw.classList.toggle('on', enabled); sw.setAttribute('aria-checked', String(enabled)); }

    const todayBadge = document.getElementById('blockerTodayCount');
    if (todayBadge) {
      const n = blockerStatusCache.blocksToday || 0;
      todayBadge.textContent = `${n} blocked today`;
    }
    const selLbl = document.getElementById('blockerSelectedCount');
    if (selLbl) selLbl.textContent = `${blocked.size} selected`;

    const isNat = nativeBridge.isNative();
    const setPermCard = (cardId, btnId, granted, grantTxt) => {
      const c = document.getElementById(cardId), b = document.getElementById(btnId);
      if (!c || !b) return;
      c.classList.toggle('granted', !!granted);
      b.textContent = granted ? 'Granted ✓' : (isNat ? grantTxt : 'APK Only');
      b.disabled = !!granted && isNat;
    };
    setPermCard('permNotifCard', 'permNotifBtn', nativeBridge.hasNotifPermission(), 'Allow');
    setPermCard('permUsageCard', 'permUsageBtn', isNat && !!blockerStatusCache.usageAccess, 'Grant');
    setPermCard('permOverlayCard', 'permOverlayBtn', isNat && !!blockerStatusCache.overlayAccess, 'Grant');

    const presetRow = document.getElementById('blockerPresetRow');
    if (presetRow) {
      presetRow.innerHTML = POPULAR_DISTRACTION_APPS.map(p => {
        const active = blocked.has(p.pkg);
        return `<button type="button" class="blocker-preset-chip${active ? ' active' : ''}" data-block-pkg="${escapeHtml(p.pkg)}">${active ? '🚫 ' : ''}${escapeHtml(p.name)}</button>`;
      }).join('');
      presetRow.querySelectorAll('[data-block-pkg]').forEach(btn => {
        btn.addEventListener('click', () => toggleBlockedPkg(btn.dataset.blockPkg));
      });
    }

    const listEl = document.getElementById('blockerAppsList');
    if (listEl) {
      const q = blockerSearchQuery.trim().toLowerCase();
      const apps = getDisplayAppsList().filter(a => !q || a.name.toLowerCase().includes(q) || a.pkg.toLowerCase().includes(q));
      if (!apps.length) {
        listEl.innerHTML = `<div class="muted" style="text-align:center;padding:14px;">No matching apps found.</div>`;
      } else {
        listEl.innerHTML = apps.map(a => {
          const isB = blocked.has(a.pkg);
          return `<button type="button" class="blocker-app-item${isB ? ' blocked' : ''}" data-app-pkg="${escapeHtml(a.pkg)}">`
            + `<div class="blocker-app-meta"><div class="blocker-app-name">${escapeHtml(a.name)}</div><div class="blocker-app-pkg">${escapeHtml(a.pkg)}</div></div>`
            + `<span class="blocker-check">${isB ? '✓' : ''}</span></button>`;
        }).join('');
        listEl.querySelectorAll('[data-app-pkg]').forEach(row => {
          row.addEventListener('click', () => toggleBlockedPkg(row.dataset.appPkg));
        });
      }
    }
  }

  function openAppBlockerModal() {
    blockerCachedApps = null;
    refreshBlockerStatus();
    renderAppBlockerModal();
    document.getElementById('appBlockerModal').classList.add('open');
  }
  function copyToClipboard(text) {
    try { if (nativeBridge.isNative()) { window.AndroidBridge.copyToClipboard(text); return; } } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
  }

  window.__studySparkHandleBack = function () {
    const openModal = document.querySelector('.modal-backdrop.open');
    if (openModal) { openModal.classList.remove('open'); return true; }
    if (document.body.classList.contains('zen-mode')) { document.body.classList.remove('zen-mode'); return true; }
    if (currentView !== 'focus') { switchView('focus'); return true; }
    return false;
  };
  window.__studySparkOnPause = function () {
    if (timer.running && timer.phase === 'focus' && state.settings.strictMode) sessionDistractions++;
    stopRenderLoop();
    if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
    saveState(false);
    if (timer.running && timer.mode !== 'flow' && timer.remainingSeconds > 2) {
      nativeBridge.scheduleTimerNotification(timer.phase === 'focus' ? 'Focus Complete!' : 'Break Over!', 'Return to StudySpark to log your progress.', timer.remainingSeconds * 1000);
    }
    if (hasUnsavedProgress()) leftWithUnsaved = true;
  };
  let lastAppliedQsSeq = 0;
  function getTodaySavedMinutes() {
    const k = localDateKey(new Date());
    return (state.sessions || []).filter(s => s.date === k).reduce((a, b) => a + (b.minutes || 0), 0);
  }
  function pushNativeQuickState() {
    try {
      const streak = computeStreaks(state.sessions || []).current;
      const todayMin = getTodaySavedMinutes();
      nativeBridge.syncTimerState(timer.running, timer.phase, timer.mode, timer.remainingSeconds, timer.totalSeconds, timer.cycleCount, streak, todayMin);
      if (window.AndroidBridge && window.AndroidBridge.updateWidgetData) {
        window.AndroidBridge.updateWidgetData(streak, todayMin);
      }
    } catch (e) {}
  }
  function reconcileFromQuickState() {
    const qs = nativeBridge.getQuickTimerState();
    if (!qs || !qs.fromQs || (qs.seq || 0) <= lastAppliedQsSeq) return;
    lastAppliedQsSeq = qs.seq || 0;
    const mappedMode = qs.mode === 'sprint' ? 'pomodoro' : (qs.mode || 'pomodoro');
    if (timer.mode !== mappedMode || (qs.phase && timer.phase !== qs.phase)) {
      timer.mode = mappedMode;
      timer.phase = qs.phase || 'focus';
    }
    if (qs.totalSec && qs.totalSec >= 60) {
      timer.totalSeconds = qs.totalSec;
    }
    timer.remainingSeconds = Math.max(0, qs.remainingSec || 0);
    if (qs.running && !timer.running) {
      timer.running = true;
      timer.lastTickMs = Date.now();
      if (timer.intervalId) clearInterval(timer.intervalId);
      timer.intervalId = setInterval(syncTimerCatchUp, 1000);
    } else if (!qs.running && timer.running) {
      timer.running = false;
      if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
    }
    if (qs.gamma) {
      state.music.binauralMode = '40';
      if (timer.running && !audioEngine.playing && state.settings.autoMusic) audioEngine.start();
    }
    saveState(false);
    updateSmartKeepScreenOn();
    renderTimerUI();
    scheduleRenderLoop();
  }
  window.__studySparkQsSync = function () { reconcileFromQuickState(); };
  window.__studySparkPowerSaveChanged = function () { applyBatterySaverMode(); };
  window.__studySparkEnableGamma = function () {
    state.music.binauralMode = '40';
    state.music.playlist = 'gamma_lofi';
    if (!audioEngine.playing) audioEngine.start();
    saveState(false); renderMusicUI();
    showToast('40Hz Gamma Focus engaged!');
  };
  window.__studySparkOnResume = function () {
    nativeBridge.cancelTimerNotification();
    reconcileFromQuickState();
    syncTimerCatchUp();
    if (timer.running && !timer.intervalId) {
      timer.intervalId = setInterval(syncTimerCatchUp, 1000);
    }
    applyBatterySaverMode();
    updateNotifStatusUI();
    refreshBlockerStatus();
    renderTimerUI();
    scheduleRenderLoop();
  };

  /* ---------- EVENT BINDINGS ---------- */
  function bindEvents() {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => { nativeBridge.haptic('light'); switchView(btn.dataset.view); }));
    document.getElementById('streakPillBtn').addEventListener('click', () => switchView('sync'));
    document.getElementById('settingsBtn').addEventListener('click', () => switchView('sync'));
    document.getElementById('homeStoreProgressBtn').addEventListener('click', () => saveTodaysProgress(false));
    document.getElementById('driverLicenseBtn').addEventListener('click', openLicenseModal);
    document.getElementById('closeLicenseBtn').addEventListener('click', () => document.getElementById('licenseModal').classList.remove('open'));
    document.getElementById('shareLicenseBtn').addEventListener('click', () => shareSummary(true));

    document.querySelectorAll('.study-subtab').forEach(tab => tab.addEventListener('click', () => { currentStudyTab = tab.dataset.studyTab; nativeBridge.haptic('light'); renderStudyHub(); }));

    // Focus controls
    document.getElementById('completeActiveTaskBtn').addEventListener('click', () => {
      const t = state.tasks.find(x => x.id === state.activeTaskId);
      if (t) { t.done = true; state.activeTaskId = null; awardXp(40, 'Task done!'); nativeBridge.haptic('success'); saveState(true); renderAll(); }
    });
    document.getElementById('clearActiveTaskBtn').addEventListener('click', () => { state.activeTaskId = null; saveState(false); renderTimerUI(); });
    document.querySelectorAll('.mood-chip').forEach(c => c.addEventListener('click', () => { selectedMood = c.dataset.mood; renderTimerUI(); }));
    document.getElementById('strictModeBtn').addEventListener('click', () => {
      state.settings.strictMode = !state.settings.strictMode; sessionDistractions = 0; saveState(false); renderTimerUI();
      showToast(state.settings.strictMode ? 'Strict Shield ON (+50 XP for clean run!)' : 'Strict Shield OFF');
    });
    document.getElementById('appBlockerBtn').addEventListener('click', openAppBlockerModal);
    document.getElementById('openAppBlockerSettingsBtn').addEventListener('click', openAppBlockerModal);
    document.getElementById('closeBlockerModalBtn').addEventListener('click', () => {
      document.getElementById('appBlockerModal').classList.remove('open');
      updateAppBlockerPillUI();
    });
    document.getElementById('appBlockerModal').addEventListener('click', e => {
      if (e.target && e.target.id === 'appBlockerModal') {
        document.getElementById('appBlockerModal').classList.remove('open');
        updateAppBlockerPillUI();
      }
    });
    document.getElementById('blockerModalSwitch').addEventListener('click', () => {
      state.settings.blockerEnabled = !(state.settings.blockerEnabled !== false);
      saveState(false);
      nativeBridge.setBlockerEnabled(state.settings.blockerEnabled);
      updateAppBlockerPillUI();
      renderAppBlockerModal();
      showToast(state.settings.blockerEnabled ? 'App Blocker enabled' : 'App Blocker paused');
    });
    document.getElementById('permNotifBtn').addEventListener('click', () => {
      nativeBridge.requestNotifPermission();
      if (!nativeBridge.isNative()) showToast('Native notifications run inside the Android APK');
      setTimeout(() => { updateNotifStatusUI(); refreshBlockerStatus(); }, 600);
    });
    document.getElementById('permUsageBtn').addEventListener('click', () => {
      if (!nativeBridge.openUsageAccessSettings()) showToast('Grant Usage Access inside the Android APK');
    });
    document.getElementById('permOverlayBtn').addEventListener('click', () => {
      if (!nativeBridge.openOverlaySettings()) showToast('Grant Display Over Other Apps inside the Android APK');
    });
    document.getElementById('blockerSearchInput').addEventListener('input', e => {
      blockerSearchQuery = e.target.value || '';
      renderAppBlockerModal();
    });
    document.getElementById('quick5StartBtn').addEventListener('click', () => {
      state.settings.customFocus = 5; setTimerMode('custom', 'focus'); startTimer(); showToast('5-minute sprint started — just begin!');
    });

    // Tasks
    document.getElementById('taskForm').addEventListener('submit', e => {
      e.preventDefault(); const title = document.getElementById('taskTitleInput').value.trim(); if (!title) return;
      state.tasks.unshift({
        id: 't_' + Date.now(), title,
        subjectId: document.getElementById('taskSubjectSelect').value || state.selectedSubjectId,
        priority: document.getElementById('taskPrioritySelect').value || 'med',
        est: Math.max(1, Math.min(12, Number(document.getElementById('taskEstInput').value) || 2)),
        daily: !!document.getElementById('taskRecurringInput').checked, donePomos: 0, done: false
      });
      document.getElementById('taskTitleInput').value = ''; document.getElementById('taskRecurringInput').checked = false;
      saveState(true); renderAll(); showToast('Task added!');
    });
    document.querySelectorAll('#taskFilterRow .filter-pill').forEach(b => b.addEventListener('click', () => { taskFilter = b.dataset.taskFilter; renderTasks(); }));
    document.getElementById('taskSortSelect').addEventListener('change', e => { taskSort = e.target.value; renderTasks(); });

    // Flashcards & Quiz
    document.getElementById('cardModeStudyBtn').addEventListener('click', () => { cardMode = 'study'; renderFlashcards(); });
    document.getElementById('cardModeQuizBtn').addEventListener('click', () => { cardMode = 'quiz'; renderFlashcards(); renderQuizQuestion(); });
    document.getElementById('quizNextBtn').addEventListener('click', renderQuizQuestion);
    document.getElementById('cardSpeakBtn').addEventListener('click', () => {
      const cards = getFilteredCards(); if (!cards.length) return;
      const c = cards[cardIdx % cards.length];
      showToast(nativeBridge.speak(cardFlipped ? c.a : c.q) ? 'Reading aloud...' : 'Speech unavailable on this browser');
    });
    let voiceReviewTimer = null;
    function stopVoiceReview() {
      if (voiceReviewTimer) { clearTimeout(voiceReviewTimer); voiceReviewTimer = null; }
      nativeBridge.stopSpeaking();
      const btn = document.getElementById('voiceReviewBtn');
      if (btn) { btn.classList.remove('btn-primary'); btn.classList.add('btn-soft'); btn.textContent = '🎙️ Auto'; }
    }
    function runVoiceReviewStep() {
      const cards = getFilteredCards();
      if (!cards.length) { stopVoiceReview(); return; }
      const c = cards[cardIdx % cards.length];
      cardFlipped = false; renderFlashcards();
      nativeBridge.speak('Question: ' + c.q);
      voiceReviewTimer = setTimeout(() => {
        if (!voiceReviewTimer) return;
        cardFlipped = true; renderFlashcards();
        nativeBridge.speak('Answer: ' + c.a);
        voiceReviewTimer = setTimeout(() => {
          if (!voiceReviewTimer) return;
          cardIdx = (cardIdx + 1) % cards.length;
          runVoiceReviewStep();
        }, 3200);
      }, 2800);
    }
    document.getElementById('voiceReviewBtn').addEventListener('click', () => {
      if (voiceReviewTimer) { stopVoiceReview(); showToast('Hands-free review stopped'); return; }
      const cards = getFilteredCards(); if (!cards.length) { showToast('No flashcards in deck'); return; }
      const btn = document.getElementById('voiceReviewBtn');
      btn.classList.remove('btn-soft'); btn.classList.add('btn-primary'); btn.textContent = '⏹ Stop';
      showToast('Hands-free Voice Review started');
      runVoiceReviewStep();
    });
    document.getElementById('flashcardStage').addEventListener('click', flipFlashcard);
    document.getElementById('flashcardStage').addEventListener('keydown', e => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); flipFlashcard(); } });
    document.getElementById('cardFlipBtn').addEventListener('click', flipFlashcard);
    document.getElementById('cardPrevBtn').addEventListener('click', () => { const l = getFilteredCards().length; if (l) { cardFlipped = false; cardIdx = (cardIdx - 1 + l) % l; renderFlashcards(); } });
    document.getElementById('cardNextBtn').addEventListener('click', () => { const l = getFilteredCards().length; if (l) { cardFlipped = false; cardIdx = (cardIdx + 1) % l; renderFlashcards(); } });
    document.getElementById('cardShuffleBtn').addEventListener('click', () => { state.flashcards.sort(() => Math.random() - 0.5); cardIdx = 0; cardFlipped = false; saveState(false); renderFlashcards(); showToast('Deck shuffled!'); });
    document.getElementById('cardDeckFilter').addEventListener('change', e => { cardDeckFilter = e.target.value; cardIdx = 0; cardFlipped = false; renderFlashcards(); if (cardMode === 'quiz') renderQuizQuestion(); });
    document.getElementById('cardDueOnlyBtn').addEventListener('click', () => { cardDueOnly = !cardDueOnly; cardIdx = 0; cardFlipped = false; renderFlashcards(); });
    document.querySelectorAll('#cardRateRow .sm2-btn').forEach(b => b.addEventListener('click', () => rateFlashcard(Number(b.dataset.quality) || 4)));
    document.getElementById('cardSearchInput').addEventListener('input', e => { cardSearch = e.target.value; renderFlashcards(); });
    document.getElementById('cardBulkToggleBtn').addEventListener('click', () => {
      const w = document.getElementById('cardBulkWrap'); w.style.display = w.style.display === 'none' ? 'block' : 'none';
    });
    document.getElementById('cardBulkImportBtn').addEventListener('click', () => {
      const lines = document.getElementById('cardBulkInput').value.split('\n').map(l => l.trim()).filter(l => l.includes('|'));
      const subId = document.getElementById('cardSubjectInput').value || state.selectedSubjectId;
      let added = 0;
      lines.forEach(l => {
        const [q, ...rest] = l.split('|'); const a = rest.join('|').trim();
        if (q.trim() && a) { state.flashcards.unshift({ id: 'c_' + Date.now() + '_' + added, subjectId: subId, q: q.trim(), a, box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 }); added++; }
      });
      document.getElementById('cardBulkInput').value = ''; saveState(true); renderAll();
      showToast(added ? `Imported ${added} flashcards!` : 'Use "Question | Answer" format');
    });
    document.getElementById('flashcardForm').addEventListener('submit', e => {
      e.preventDefault(); const q = document.getElementById('cardQInput').value.trim(), a = document.getElementById('cardAInput').value.trim(); if (!q || !a) return;
      state.flashcards.unshift({ id: 'c_' + Date.now(), subjectId: document.getElementById('cardSubjectInput').value || state.selectedSubjectId, q, a, box: 0, intervalDays: 0, nextDueAt: 0, reviews: 0 });
      document.getElementById('cardQInput').value = ''; document.getElementById('cardAInput').value = ''; saveState(true); renderAll(); showToast('Flashcard saved!');
    });
    document.getElementById('cardResetProgressBtn').addEventListener('click', () => { state.flashcards.forEach(c => { c.box = 0; c.intervalDays = 0; c.nextDueAt = 0; c.reviews = 0; }); cardFlipped = false; saveState(true); renderAll(); showToast('Reviews reset'); });

    // Exams
    const examDateEl = document.getElementById('examDateInput');
    if (examDateEl && !examDateEl.value) { const d = new Date(); d.setDate(d.getDate() + 14); examDateEl.value = localDateKey(d); }
    document.getElementById('examSyllabusInput').addEventListener('input', e => { document.getElementById('examSyllabusVal').textContent = e.target.value + '%'; });
    document.getElementById('examForm').addEventListener('submit', e => {
      e.preventDefault(); const name = document.getElementById('examNameInput').value.trim(), date = document.getElementById('examDateInput').value; if (!name || !date) return;
      state.exams.push({ id: 'e_' + Date.now(), name, subjectId: document.getElementById('examSubjectSelect').value || state.selectedSubjectId, date, syllabusPct: Number(document.getElementById('examSyllabusInput').value) || 0, milestones: [] });
      document.getElementById('examNameInput').value = ''; saveState(true); renderAll(); showToast(`Exam added: ${name}`);
    });

    // Plan
    document.getElementById('planForm').addEventListener('submit', e => {
      e.preventDefault(); const title = document.getElementById('planTitleInput').value.trim(); if (!title) return;
      state.planBlocks.push({ id: 'p_' + Date.now(), start: document.getElementById('planStartInput').value || '16:00', end: document.getElementById('planEndInput').value || '17:00', subjectId: document.getElementById('planSubjectSelect').value || state.selectedSubjectId, title, done: false });
      document.getElementById('planTitleInput').value = ''; saveState(true); renderAll(); showToast('Added to timetable!');
    });
    document.getElementById('smartPlanForm').addEventListener('submit', e => {
      e.preventDefault();
      const raw = document.getElementById('smartPlanTopics').value.trim();
      if (!raw) return;
      const topics = raw.split(',').map(s => s.trim()).filter(Boolean);
      if (!topics.length) return;
      const startStr = document.getElementById('smartPlanStart').value || '09:00';
      const [sh, sm] = startStr.split(':').map(Number);
      const dur = Number(document.getElementById('smartPlanBlockMins').value) || 60;
      const subjId = document.getElementById('planSubjectSelect').value || state.selectedSubjectId;
      let curMin = (sh * 60) + sm;
      const fmt = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      topics.forEach((topic, idx) => {
        const s = fmt(curMin);
        const en = fmt(curMin + dur);
        state.planBlocks.push({ id: 'sp_' + Date.now() + '_' + idx, start: s, end: en, subjectId: subjId, title: topic, done: false });
        curMin += dur + 10;
      });
      document.getElementById('smartPlanTopics').value = '';
      saveState(true); renderAll();
      showToast(`Generated ${topics.length} study blocks!`);
    });

    // Formulas
    document.getElementById('formulaSearchInput').addEventListener('input', e => { formulaSearch = e.target.value; renderFormulas(); });
    document.getElementById('formulaForm').addEventListener('submit', e => {
      e.preventDefault(); const title = document.getElementById('formulaTitleInput').value.trim(), expr = document.getElementById('formulaExprInput').value.trim(); if (!title || !expr) return;
      state.customFormulas.unshift({ id: 'cf_' + Date.now(), title, expr, cat: document.getElementById('formulaCatSelect').value, note: document.getElementById('formulaNoteInput').value.trim(), custom: true });
      document.getElementById('formulaTitleInput').value = ''; document.getElementById('formulaExprInput').value = ''; document.getElementById('formulaNoteInput').value = '';
      saveState(true); renderFormulas(); renderSyncAndSettings(); showToast('Saved to Formula Vault!');
    });

    // Notes
    const noteArea = document.getElementById('subjectNoteArea');
    noteArea.addEventListener('input', () => {
      state.notes[notesSubjectId] = noteArea.value;
      const w = noteArea.value.trim() ? noteArea.value.trim().split(/\s+/).length : 0;
      document.getElementById('notesMetaText').textContent = `${w} word${w === 1 ? '' : 's'} • ${noteArea.value.length} chars`;
      saveState(false);
    });
    document.querySelectorAll('.note-snippet-btn').forEach(b => b.addEventListener('click', () => {
      const sn = b.dataset.snippet || '', s = noteArea.selectionStart || noteArea.value.length, en = noteArea.selectionEnd || noteArea.value.length;
      noteArea.value = noteArea.value.slice(0, s) + sn + noteArea.value.slice(en); noteArea.focus(); noteArea.setSelectionRange(s + sn.length, s + sn.length); noteArea.dispatchEvent(new Event('input'));
    }));
    document.querySelectorAll('.note-tpl-btn').forEach(b => b.addEventListener('click', () => {
      const tpl = NOTE_TEMPLATES[b.dataset.tpl] || ''; noteArea.value = (noteArea.value ? noteArea.value + '\n\n' : '') + tpl; noteArea.dispatchEvent(new Event('input')); showToast('Template inserted');
    }));
    document.getElementById('exportNoteBtn').addEventListener('click', () => {
      const sub = state.subjects.find(s => s.id === notesSubjectId)?.name || 'notes';
      nativeBridge.saveFile(`studyspark-${sub.toLowerCase()}-notes.txt`, noteArea.value || '', 'text/plain'); showToast('Note exported (.txt)');
    });
    document.getElementById('copyNoteBtn').addEventListener('click', () => { copyToClipboard(noteArea.value || ''); showToast('Notes copied!'); });
    document.getElementById('clearNoteBtn').addEventListener('click', () => { noteArea.value = ''; noteArea.dispatchEvent(new Event('input')); renderNotes(); });

    // Check-in water counter
    document.getElementById('waterMinusBtn').addEventListener('click', () => { const c = getTodayCheckin(); c.water = Math.max(0, (c.water || 0) - 1); saveState(true); renderCheckin(); });
    document.getElementById('waterPlusBtn').addEventListener('click', () => { const c = getTodayCheckin(); c.water = Math.min(8, (c.water || 0) + 1); nativeBridge.haptic('light'); saveState(true); renderCheckin(); });

    // Breathing, Night, Zen, Timer, Garage
    document.getElementById('breathToggleBtn').addEventListener('click', toggleBreathing);
    document.getElementById('nightModeBtn').addEventListener('click', () => {
      nativeBridge.haptic('light');
      if (state.theme === 'night-study') { state.theme = state.prevDayTheme || 'minimal-light'; showToast('Day mode restored'); }
      else { state.prevDayTheme = state.theme || 'minimal-light'; state.theme = 'night-study'; showToast('Night Study — Headlights ON'); }
      saveState(false); renderSyncAndSettings(); renderTimerUI();
    });
    document.getElementById('zenBtn').addEventListener('click', () => document.body.classList.toggle('zen-mode'));
    document.getElementById('zenExitBtn').addEventListener('click', () => document.body.classList.remove('zen-mode'));
    document.querySelectorAll('.mode-tab').forEach(tab => tab.addEventListener('click', () => { nativeBridge.haptic('light'); setTimerMode(tab.dataset.mode, 'focus'); }));
    document.getElementById('timerMinus5Btn').addEventListener('click', () => adjustTimerMinutes(-5));
    document.getElementById('timerPlus5Btn').addEventListener('click', () => adjustTimerMinutes(5));
    const applyCustomTime = (f, b) => {
      if (f !== undefined) state.settings.customFocus = Math.max(1, Math.min(240, Math.round(f)));
      if (b !== undefined) state.settings.customBreak = Math.max(1, Math.min(60, Math.round(b)));
      saveState(false); if (timer.mode === 'custom') setTimerMode('custom', timer.phase);
    };
    document.getElementById('customFocusInput').addEventListener('change', e => applyCustomTime(Number(e.target.value) || 40, undefined));
    document.getElementById('customBreakInput').addEventListener('change', e => applyCustomTime(undefined, Number(e.target.value) || 8));
    document.getElementById('customMinusBtn').addEventListener('click', () => applyCustomTime((state.settings.customFocus || 40) - 5, undefined));
    document.getElementById('customPlusBtn').addEventListener('click', () => applyCustomTime((state.settings.customFocus || 40) + 5, undefined));
    document.querySelectorAll('.custom-preset').forEach(btn => btn.addEventListener('click', () => { const m = Number(btn.dataset.mins) || 45; applyCustomTime(m, Math.max(5, Math.round(m / 5))); showToast(`Custom: ${m}m`); }));
    document.getElementById('startPauseBtn').addEventListener('click', () => timer.running ? pauseTimer() : startTimer());
    document.getElementById('resetBtn').addEventListener('click', () => { nativeBridge.haptic('light'); setTimerMode(timer.mode, timer.phase); showToast('Timer reset'); });
    document.getElementById('skipBtn').addEventListener('click', skipOrFinishPhase);

    document.getElementById('dialPointer').addEventListener('click', triggerPorscheRev);
    document.getElementById('p911RevBtn').addEventListener('click', triggerPorscheRev);
    document.getElementById('showroomImg').addEventListener('click', triggerPorscheRev);
    document.getElementById('p911NitroBtn').addEventListener('click', triggerNitroBoost);
    document.getElementById('carSwitchBtn').addEventListener('click', () => {
      const idx = GARAGE_CARS.findIndex(c => c.id === (state.selectedCar || 'porsche'));
      state.selectedCar = GARAGE_CARS[(idx + 1) % GARAGE_CARS.length].id;
      nativeBridge.haptic('light'); nativeBridge.scheduleInactivityReminder(); saveState(false); applySubjectTheme(); renderPorscheGarage();
      showToast(`Selected: ${getActiveCar().name}`);
    });
    document.getElementById('p911TrimBtn').addEventListener('click', () => {
      const idx = P911_TRIMS.findIndex(t => t.id === (state.porscheTrim || 'gt3rs'));
      const next = P911_TRIMS[(idx + 1) % P911_TRIMS.length]; state.porscheTrim = next.id;
      saveState(false); renderPorscheGarage(); showToast(`Aero: ${next.label}`);
    });
    document.getElementById('driveModeSelect').addEventListener('change', e => { state.driveMode = e.target.value; saveState(false); renderPorscheGarage(); showToast(`Drive Mode: ${e.target.value.toUpperCase()}`); });
    document.getElementById('circuitSelect').addEventListener('change', e => { state.circuit = e.target.value; saveState(false); renderPorscheGarage(); showToast(`Circuit: ${e.target.value}`); });
    document.getElementById('headlightTintSelect').addEventListener('change', e => { state.headlightTint = e.target.value; saveState(false); renderTimerUI(); showToast(`Beams: ${e.target.value}`); });
    document.getElementById('nextQuoteBtn').addEventListener('click', () => { quoteIdx = (quoteIdx + 1) % QUOTES.length; document.getElementById('quoteText').textContent = QUOTES[quoteIdx]; });

    // Music Studio
    document.getElementById('miniPlayBtn').addEventListener('click', () => audioEngine.toggle());
    document.getElementById('musicPlayBtn').addEventListener('click', () => audioEngine.toggle());
    document.getElementById('miniPrevBtn').addEventListener('click', () => cycleMusicTrack(-1, false));
    document.getElementById('miniNextBtn').addEventListener('click', () => cycleMusicTrack(1, false));
    document.getElementById('musicPrevBtn').addEventListener('click', () => cycleMusicTrack(-1, false));
    document.getElementById('musicNextBtn').addEventListener('click', () => cycleMusicTrack(1, false));
    document.getElementById('musicShuffleBtn').addEventListener('click', () => {
      state.music.shuffle = !state.music.shuffle; saveState(false); renderMusicUI();
      showToast(state.music.shuffle ? 'Shuffle ON' : 'Shuffle OFF');
    });
    document.getElementById('musicMuteBtn').addEventListener('click', () => {
      musicMuted = !musicMuted; audioEngine.updateVolumes(); renderMusicUI();
      showToast(musicMuted ? 'Studio muted' : 'Studio unmuted');
    });
    document.querySelectorAll('.viz-pill').forEach(btn => btn.addEventListener('click', () => {
      state.music.vizMode = btn.dataset.viz; saveState(false); renderMusicUI();
    }));
    document.querySelectorAll('#playlistCatRow .filter-pill').forEach(btn => btn.addEventListener('click', () => {
      playlistCat = btn.dataset.plCat; renderMusicUI();
    }));
    document.getElementById('saveMixBtn').addEventListener('click', () => {
      const inp = document.getElementById('customMixNameInput');
      const name = inp.value.trim();
      if (!name) return showToast('Enter a name for your mix');
      const keys = ['playlistId', 'master', 'synth', 'rain', 'ocean', 'fire', 'typing', 'brown', 'vinyl', 'binaural', 'binauralMode', 'reverb', 'tempo', 'eqBass', 'eqMid', 'eqTreble'];
      const snap = {}; keys.forEach(k => { snap[k] = state.music[k]; });
      state.customMixes = (state.customMixes || []).concat([{ id: 'mx_' + Date.now(), name, mix: snap }]);
      inp.value = ''; saveState(true); renderMusicUI();
      showToast(`Saved mix: ${name}`);
    });
    const audioDB = {
      open() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error('No IndexedDB'));
          const req = indexedDB.open('StudySparkAudioDB', 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains('tracks')) db.createObjectStore('tracks', { keyPath: 'id' });
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      },
      async save(trackObj, fileBlob) {
        try {
          const db = await this.open();
          const tx = db.transaction('tracks', 'readwrite');
          tx.objectStore('tracks').put({ id: trackObj.id, name: trackObj.name, blob: fileBlob });
        } catch (e) {}
      },
      async loadAll() {
        try {
          const db = await this.open();
          return await new Promise(res => {
            const tx = db.transaction('tracks', 'readonly');
            const req = tx.objectStore('tracks').getAll();
            req.onsuccess = () => res(req.result || []);
            req.onerror = () => res([]);
          });
        } catch (e) { return []; }
      },
      async remove(id) {
        try {
          const db = await this.open();
          const tx = db.transaction('tracks', 'readwrite');
          tx.objectStore('tracks').delete(id);
        } catch (e) {}
      }
    };
    window.__studySparkAudioDB = audioDB;
    window.__studySparkDeleteLocalTrack = id => audioDB.remove(id);

    document.getElementById('importAudioBtn').addEventListener('click', () => document.getElementById('importAudioInput').click());
    document.getElementById('importAudioInput').addEventListener('change', e => {
      const files = Array.from((e.target && e.target.files) || []);
      if (!files.length) return;
      files.forEach(file => {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 42);
        const url = URL.createObjectURL(file);
        const trackObj = { id: 'lt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name: cleanName, url };
        localTracks.push(trackObj);
        audioDB.save(trackObj, file);
      });
      activeLocalTrackId = localTracks[localTracks.length - 1].id;
      playlistCat = 'all';
      e.target.value = '';
      audioEngine.start();
      showToast(`Imported & saved ${files.length} audio track${files.length === 1 ? '' : 's'}!`);
    });
    document.getElementById('localSeekSlider').addEventListener('input', e => {
      const el = audioEngine.localAudioEl;
      if (el && isFinite(el.duration) && el.duration > 0) {
        el.currentTime = (Number(e.target.value) / 100) * el.duration;
      }
    });
    ['master', 'synth', 'rain', 'ocean', 'fire', 'typing', 'brown', 'vinyl', 'binaural'].forEach(k => {
      const inp = document.getElementById(k + 'Vol'); if (!inp) return;
      inp.addEventListener('input', () => {
        state.music[k] = Number(inp.value);
        document.getElementById(k + 'VolVal').textContent = state.music[k] + '%';
        if (k === 'master' && musicMuted && state.music.master > 0) musicMuted = false;
        audioEngine.updateVolumes(); saveState(false);
      });
    });
    document.getElementById('binauralModeSelect').addEventListener('change', e => {
      state.music.binauralMode = e.target.value; saveState(false);
      if (audioEngine.playing) {
        const pl = PLAYLISTS.find(p => p.id === state.music.playlistId) || PLAYLISTS[0];
        const hz = audioEngine.getEffectiveBinauralHz(pl);
        if (hz > 0) audioEngine.startBinaural(hz, hz >= 30 || !!pl.isochronic);
        else audioEngine.stopBinaural();
      }
      renderMusicUI();
    });
    document.getElementById('reverbSlider').addEventListener('input', e => {
      state.music.reverb = Number(e.target.value);
      document.getElementById('reverbVal').textContent = state.music.reverb + '%';
      audioEngine.applyFx(); saveState(false);
    });
    document.getElementById('tempoSlider').addEventListener('input', e => {
      state.music.tempo = Number(e.target.value);
      document.getElementById('tempoVal').textContent = (state.music.tempo / 100).toFixed(2) + '×';
      if (audioEngine.localAudioEl) audioEngine.localAudioEl.playbackRate = state.music.tempo / 100;
      if (audioEngine.playing && !activeLocalTrackId) audioEngine.start();
      saveState(false); renderMusicUI();
    });
    [['eqBass', 'eqBassSlider', 'eqBassVal'], ['eqMid', 'eqMidSlider', 'eqMidVal'], ['eqTreble', 'eqTrebleSlider', 'eqTrebleVal']].forEach(([k, sId, vId]) => {
      const s = document.getElementById(sId); if (!s) return;
      s.addEventListener('input', () => {
        const v = Number(s.value); state.music[k] = v;
        document.getElementById(vId).textContent = `${v > 0 ? '+' : ''}${v}dB`;
        audioEngine.applyFx(); saveState(false);
      });
    });
    document.getElementById('resetFxBtn').addEventListener('click', () => {
      Object.assign(state.music, { reverb: 35, tempo: 100, eqBass: 2, eqMid: 0, eqTreble: -1, binauralMode: 'auto' });
      saveState(false); renderSyncAndSettings();
      if (audioEngine.playing) audioEngine.start();
      showToast('Mastering FX & EQ reset');
    });
    document.getElementById('musicSleepSelect').addEventListener('change', e => setMusicSleepMode(e.target.value));
    document.getElementById('autoMusicSwitch').addEventListener('click', () => { state.settings.autoMusic = !state.settings.autoMusic; saveState(false); renderSyncAndSettings(); });
    document.getElementById('duckBreakSwitch').addEventListener('click', () => { state.music.duckOnBreak = !(state.music.duckOnBreak !== false); audioEngine.updateVolumes(); saveState(false); renderSyncAndSettings(); renderMusicUI(); });
    document.getElementById('autoNextTrackSwitch').addEventListener('click', () => { state.music.autoRotate = !state.music.autoRotate; saveState(false); renderSyncAndSettings(); if (audioEngine.playing) audioEngine.start(); showToast(state.music.autoRotate ? 'Auto-rotate ON (every 4m)' : 'Auto-rotate OFF'); });
    document.getElementById('chimeSelect').addEventListener('change', e => { state.settings.chime = e.target.value; saveState(false); audioEngine.playChime(); });

    // Analytics & Session Modal
    document.getElementById('sampleDataBtn').addEventListener('click', toggleSampleWeekData);
    document.getElementById('logManualBtn').addEventListener('click', () => openSessionModal(25, true));
    document.getElementById('exportCsvBtn').addEventListener('click', exportCsvReport);
    document.getElementById('exportReportBtn').addEventListener('click', exportMarkdownReport);
    document.getElementById('historyFilterSelect').addEventListener('change', () => renderSessionHistory(state.sessions || []));
    document.querySelectorAll('#starRow .star-btn').forEach(b => b.addEventListener('click', () => { selectedRating = Number(b.dataset.star); updateStarButtons(); }));
    document.getElementById('cancelModalBtn').addEventListener('click', () => { closeSessionModal(); if (!isManualModal) setTimerMode(timer.mode, 'shortBreak'); });
    document.getElementById('saveSessionBtn').addEventListener('click', () => {
      const mins = isManualModal ? Math.max(1, Number(document.getElementById('manualMinutes').value) || 25) : (pendingModalSession ? pendingModalSession.minutes : 25);
      const subjectId = isManualModal ? document.getElementById('manualSubject').value : state.selectedSubjectId;
      const wasClean = !isManualModal && !!state.settings.strictMode && sessionDistractions === 0;
      state.sessions.unshift({ id: 's_' + Date.now(), date: localDateKey(new Date()), timestamp: Date.now(), minutes: mins, subjectId, rating: selectedRating, mood: selectedMood, clean: wasClean, note: document.getElementById('sessionNoteInput').value.trim() });
      if (!isManualModal && state.activeTaskId) { const t = state.tasks.find(x => x.id === state.activeTaskId); if (t) t.donePomos = (t.donePomos || 0) + 1; }
      if (wasClean) { state.cleanRuns = (state.cleanRuns || 0) + 1; awardXp(50, 'Clean Focus Bonus!'); }
      const todaySum = state.sessions.filter(s => s.date === localDateKey(new Date())).reduce((a, b) => a + b.minutes, 0);
      if (todaySum >= (state.settings.dailyGoal || 120) && (todaySum - mins) < (state.settings.dailyGoal || 120)) awardXp(150, 'Daily Goal Complete!');
      nativeBridge.haptic('success'); closeSessionModal(); saveState(true);
      if (!isManualModal) { timer.cycleCount++; setTimerMode(timer.mode, (timer.cycleCount % 4 === 0 && timer.mode === 'pomodoro') ? 'longBreak' : 'shortBreak'); if (state.settings.autoBreak) startTimer(); }
      renderAll(); showToast(`Logged +${mins}m (+${mins * 10} XP)!`);
    });

    // Settings
    document.getElementById('profileNameInput').addEventListener('input', e => { state.profileName = e.target.value.slice(0, 24); saveState(false); renderDailyGoalAndHeader(); });
    document.querySelectorAll('.theme-btn').forEach(btn => btn.addEventListener('click', () => {
      state.theme = btn.dataset.themeChoice; if (state.theme !== 'night-study') state.prevDayTheme = state.theme;
      nativeBridge.haptic('light'); saveState(false); renderSyncAndSettings(); renderTimerUI();
    }));
    [['pomoMinsInput', 'pomodoro', true, 'm'], ['shortBreakInput', 'shortBreak', true, 'm'], ['longBreakInput', 'longBreak', true, 'm'], ['dailyGoalInput', 'dailyGoal', false, 'm'], ['blueLightInput', 'blueLight', false, '%']].forEach(([id, key, ref, u]) => {
      document.getElementById(id).addEventListener('input', e => {
        state.settings[key] = Number(e.target.value);
        document.getElementById(id.replace('Input', 'Val')).textContent = state.settings[key] + u;
        if (key === 'blueLight') applyBlueLightFilter();
        saveState(false); if (ref && !timer.running && timer.mode === 'pomodoro') setTimerMode('pomodoro', timer.phase);
        renderDailyGoalAndHeader();
      });
    });
    document.getElementById('subjectThemeSwitch').addEventListener('click', () => { state.settings.subjectTheme = !(state.settings.subjectTheme !== false); saveState(false); renderSyncAndSettings(); });
    document.getElementById('autoBreakSwitch').addEventListener('click', () => { state.settings.autoBreak = !state.settings.autoBreak; saveState(false); renderSyncAndSettings(); });
    document.getElementById('keepScreenSwitch').addEventListener('click', () => { state.settings.keepScreenOn = !(state.settings.keepScreenOn !== false); updateSmartKeepScreenOn(); saveState(false); renderSyncAndSettings(); });
    document.getElementById('batterySaverSelect').addEventListener('change', e => {
      state.settings.batterySaver = e.target.value || 'auto';
      saveState(false);
      applyBatterySaverMode();
      showToast(isEcoMode() ? 'Eco Battery Saver ON' : 'Standard performance mode');
    });
    document.getElementById('hapticsSwitch').addEventListener('click', () => { state.settings.haptics = !(state.settings.haptics !== false); saveState(false); renderSyncAndSettings(); if (state.settings.haptics) nativeBridge.haptic('medium'); });
    document.getElementById('liveNotifSwitch').addEventListener('click', () => {
      state.settings.liveNotifEnabled = !(state.settings.liveNotifEnabled !== false);
      if (state.settings.liveNotifEnabled) nativeBridge.requestNotifPermission();
      nativeBridge.setLiveNotifEnabled(state.settings.liveNotifEnabled);
      saveState(false); renderSyncAndSettings();
      showToast(state.settings.liveNotifEnabled ? 'Live background notification ON' : 'Background notification OFF');
    });
    document.getElementById('glassModeSwitch').addEventListener('click', () => {
      state.settings.glassEnabled = !(state.settings.glassEnabled !== false);
      saveState(false); applyWallpaperAndGlass();
      showToast(state.settings.glassEnabled ? 'Transparent Glass UI ON' : 'Solid classic UI');
    });
    document.querySelectorAll('#wallpaperGrid .wp-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings.wallpaperPreset = btn.dataset.wp || 'none';
        if (state.settings.wallpaperPreset !== 'none' && !state.settings.glassEnabled) {
          state.settings.glassEnabled = true;
        }
        nativeBridge.haptic('light');
        saveState(false); applyWallpaperAndGlass();
        showToast(state.settings.wallpaperPreset === 'none' ? 'Wallpaper cleared' : `Wallpaper: ${btn.textContent.trim()}`);
      });
    });
    document.getElementById('pickWallpaperBtn').addEventListener('click', () => document.getElementById('wallpaperFileInput').click());
    document.getElementById('wallpaperFileInput').addEventListener('change', e => {
      const file = e.target && e.target.files && e.target.files[0];
      if (!file) return;
      const cleanName = (file.name || 'Custom Photo').replace(/\.[^/.]+$/, '').slice(0, 24);
      compressWallpaperIfNeeded(file).then(blob => {
        if (customWallpaperUrl) { try { URL.revokeObjectURL(customWallpaperUrl); } catch (err) {} }
        customWallpaperUrl = URL.createObjectURL(blob);
        customWallpaperName = cleanName;
        state.settings.wallpaperPreset = 'custom';
        state.settings.glassEnabled = true;
        wallpaperDB.save(blob, cleanName);
        saveState(false); applyWallpaperAndGlass();
        showToast('Background wallpaper applied!');
      });
      e.target.value = '';
    });
    document.getElementById('clearWallpaperBtn').addEventListener('click', () => {
      if (customWallpaperUrl) { try { URL.revokeObjectURL(customWallpaperUrl); } catch (err) {} }
      customWallpaperUrl = null;
      customWallpaperName = '';
      wallpaperDB.clear();
      if (state.settings.wallpaperPreset === 'custom') state.settings.wallpaperPreset = 'none';
      saveState(false); applyWallpaperAndGlass();
      showToast('Custom wallpaper removed');
    });
    [['glassOpacityInput', 'glassOpacity'], ['glassBlurInput', 'glassBlur'], ['wallpaperDimInput', 'wallpaperDim']].forEach(([elId, key]) => {
      document.getElementById(elId).addEventListener('input', e => {
        state.settings[key] = Number(e.target.value);
        applyWallpaperAndGlass();
      });
      document.getElementById(elId).addEventListener('change', () => saveState(false));
    });
    document.getElementById('dailyRemSwitch').addEventListener('click', () => { state.settings.dailyReminderEnabled = !state.settings.dailyReminderEnabled; if (state.settings.dailyReminderEnabled) nativeBridge.requestNotifPermission(); nativeBridge.syncDailyReminder(); saveState(false); renderSyncAndSettings(); });
    document.getElementById('dailyRemTime').addEventListener('change', e => { state.settings.dailyReminderTime = e.target.value || '19:00'; nativeBridge.syncDailyReminder(); saveState(false); updateNotifStatusUI(); });
    document.getElementById('subjectForm').addEventListener('submit', e => {
      e.preventDefault(); const name = document.getElementById('newSubjectInput').value.trim(); if (!name) return;
      state.subjects.push({ id: 'sub_' + Date.now(), name, color: document.getElementById('newSubjectColor').value || '#18181b' });
      document.getElementById('newSubjectInput').value = ''; saveState(true); renderAll(); showToast(`Added subject: ${name}`);
    });

    // Backup & Clear
    document.getElementById('exportJsonBtn').addEventListener('click', exportJsonBackup);
    document.getElementById('exportSettingsCsvBtn').addEventListener('click', exportCsvReport);
    document.getElementById('shareSummaryBtn').addEventListener('click', () => shareSummary(false));
    document.getElementById('importJsonBtn').addEventListener('click', () => document.getElementById('importJsonFile').click());
    document.getElementById('importJsonFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { importJsonString(String(r.result || '')); e.target.value = ''; }; r.readAsText(f);
    });
    document.getElementById('genSyncCodeBtn').addEventListener('click', () => { const code = encodeSyncCode(state); document.getElementById('syncCodeBox').value = code; copyToClipboard(code); showToast('Sync code generated & copied!'); });
    document.getElementById('applySyncCodeBtn').addEventListener('click', () => {
      const raw = document.getElementById('syncCodeBox').value.trim(); if (!raw) return showToast('Paste a backup code first');
      try { importJsonString(raw.startsWith('{') ? raw : decodeSyncCode(raw)); } catch (e) { showToast('Invalid sync code'); }
    });
    document.getElementById('resetAllDataBtn').addEventListener('click', () => document.getElementById('confirmModal').classList.add('open'));
    document.getElementById('cancelClearBtn').addEventListener('click', () => document.getElementById('confirmModal').classList.remove('open'));
    document.getElementById('confirmClearBtn').addEventListener('click', () => {
      if (customWallpaperUrl) { try { URL.revokeObjectURL(customWallpaperUrl); } catch (err) {} }
      customWallpaperUrl = null; customWallpaperName = ''; wallpaperDB.clear();
      state = DEFAULT_STATE(); saveState(false); syncBlockerToNative(); setTimerMode('pomodoro', 'focus');
      document.getElementById('confirmModal').classList.remove('open'); renderAll(); showToast('All local data cleared');
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const m = document.querySelector('.modal-backdrop.open');
        if (m) m.classList.remove('open'); else document.body.classList.remove('zen-mode');
        return;
      }
      const tag = (e.target && e.target.tagName) || ''; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); timer.running ? pauseTimer() : startTimer(); }
      else if (e.key === 'r' || e.key === 'R') setTimerMode(timer.mode, timer.phase);
      else if (e.key === 's' || e.key === 'S') skipOrFinishPhase();
      else if (e.key === 'f' || e.key === 'F') document.body.classList.toggle('zen-mode');
      else if (e.key === 'm' || e.key === 'M') audioEngine.toggle();
      else if (e.key === 'n' || e.key === 'N') triggerNitroBoost();
    });

    // Leave & Alerts
    document.getElementById('saveLeaveBtn').addEventListener('click', () => openLeaveModal(false));
    document.getElementById('confirmSaveDayBtn').addEventListener('click', () => saveTodaysProgress(false));
    document.getElementById('saveAndDownloadBtn').addEventListener('click', () => saveTodaysProgress(true));
    document.getElementById('dismissLeaveBtn').addEventListener('click', () => document.getElementById('leaveModal').classList.remove('open'));
    document.getElementById('testNotifBtn').addEventListener('click', () => { nativeBridge.requestNotifPermission(); showToast(nativeBridge.showNotification('StudySpark Ready!', 'Notifications & reminders work offline.') ? 'Test alert sent!' : 'Enable notification permission'); setTimeout(updateNotifStatusUI, 500); });
    document.getElementById('startEngineNowBtn').addEventListener('click', () => { document.getElementById('inactivityModal').classList.remove('open'); switchView('focus'); triggerPorscheRev(); if (!timer.running) startTimer(); });
    document.getElementById('dismissInactivityBtn').addEventListener('click', () => document.getElementById('inactivityModal').classList.remove('open'));
    document.getElementById('testInactivityBtn').addEventListener('click', () => check3DayInactivity(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && timer.running && timer.phase === 'focus' && state.settings.strictMode) { sessionDistractions++; renderTimerUI(); }
      else if (!document.hidden && leftWithUnsaved && hasUnsavedProgress()) { leftWithUnsaved = false; openLeaveModal(true); }
    });
    window.addEventListener('beforeunload', () => saveState(false));
    window.addEventListener('online', updateNetworkIndicator);
    window.addEventListener('offline', updateNetworkIndicator);
  }

  function buildDialTicks() {
    const g = document.getElementById('dialTicks'); if (!g) return;
    let html = '';
    for (let i = 0; i < 60; i++) {
      const ang = (i * 6) * Math.PI / 180, maj = i % 5 === 0, rO = 124, rI = maj ? 116 : 119;
      html += `<line class="dial-tick${maj ? ' major' : ''}" x1="${(130 + rI * Math.cos(ang)).toFixed(2)}" y1="${(130 + rI * Math.sin(ang)).toFixed(2)}" x2="${(130 + rO * Math.cos(ang)).toFixed(2)}" y2="${(130 + rO * Math.sin(ang)).toFixed(2)}"></line>`;
    }
    g.innerHTML = html;
  }

  function restoreTimerSnapshotIfValid() {
    const snap = state.timerSnapshot; if (!snap) return false;
    const age = Math.max(0, Math.floor((Date.now() - (snap.savedAtMs || Date.now())) / 1000));
    if (age > 6 * 3600) { state.timerSnapshot = null; return false; }
    timer.mode = snap.mode || 'pomodoro'; timer.phase = snap.phase || 'focus';
    timer.totalSeconds = snap.totalSeconds || getModeDuration(timer.mode, timer.phase);
    timer.cycleCount = snap.cycleCount || 0; timer.elapsedSeconds = (snap.elapsedSeconds || 0) + (snap.running ? age : 0);
    timer.remainingSeconds = timer.mode === 'flow' ? 0 : Math.max(0, (snap.remainingSeconds ?? timer.totalSeconds) - (snap.running ? age : 0));
    timer.running = false;
    return true;
  }

  loadState(() => {
    notesSubjectId = state.selectedSubjectId || state.subjects[0].id;
    buildDialTicks(); bindEvents(); updateNetworkIndicator();
    updateSmartKeepScreenOn();
    nativeBridge.syncDailyReminder();
    if (!restoreTimerSnapshotIfValid()) setTimerMode('pomodoro', 'focus');
    renderAll(); check3DayInactivity(false);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopRenderLoop();
        if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
      } else {
        syncTimerCatchUp();
        if (timer.running && !timer.intervalId) timer.intervalId = setInterval(syncTimerCatchUp, 1000);
        scheduleRenderLoop();
      }
    });
    (window.__studySparkAudioDB ? window.__studySparkAudioDB.loadAll() : Promise.resolve([])).then(saved => {
      if (saved && saved.length) {
        saved.forEach(item => {
          if (item && item.blob) localTracks.push({ id: item.id, name: item.name, url: URL.createObjectURL(item.blob) });
        });
        renderMusicUI();
      }
    });
    wallpaperDB.load().then(saved => {
      if (saved && saved.blob) {
        if (customWallpaperUrl) { try { URL.revokeObjectURL(customWallpaperUrl); } catch (err) {} }
        customWallpaperUrl = URL.createObjectURL(saved.blob);
        customWallpaperName = saved.name || 'Custom Photo';
        applyWallpaperAndGlass();
      }
    });
    window.__studySparkMediaAction = act => {
      if (act === 'play_pause') { if (audioEngine.playing) audioEngine.stop(); else audioEngine.start(); }
      else if (act === 'next') cycleMusicTrack(1);
      else if (act === 'prev') cycleMusicTrack(-1);
    };
    window.__studySparkQuickStartFocus = () => {
      switchView('focus');
      if (!timer.running) startTimer();
    };
    document.getElementById('pinQsTileBtn').addEventListener('click', () => {
      const res = nativeBridge.requestAddQuickTile();
      if (res === 'requested') showToast('Check the system prompt to pin StudySpark!');
      else if (res === 'manual') showToast('Swipe down shade → Edit (✏️) → drag StudySpark tile');
      else showToast('Available inside the StudySpark Android APK');
    });
    document.getElementById('openChronoDialBtn').addEventListener('click', () => {
      if (!nativeBridge.openChronoDial()) showToast('Sport-Chrono Dial opens natively in the Android APK');
    });
    reconcileFromQuickState();
    pushNativeQuickState();
    syncBlockerToNative();
    state.lastOpenedAt = Date.now(); saveState(false); nativeBridge.scheduleInactivityReminder();
    setInterval(() => check3DayInactivity(false), 30 * 60 * 1000);
    applyBatterySaverMode();
    drawSkyScene();
    scheduleRenderLoop();
  });
})();
