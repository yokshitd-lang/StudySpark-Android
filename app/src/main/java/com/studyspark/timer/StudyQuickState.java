package com.studyspark.timer;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.service.quicksettings.TileService;

import java.util.Locale;

public class StudyQuickState {
    public static final String PREFS = "studyspark_quick_state";
    public static final String INTERNAL_QS_SYNC = "com.studyspark.timer.INTERNAL_QS_SYNC";
    public static final String EXTRA_OPEN_GAMMA = "open_with_gamma";

    public static final String KEY_RUNNING = "running";
    public static final String KEY_PHASE = "phase";          // focus | break
    public static final String KEY_MODE = "mode";            // pomodoro | deep | exam | flow | sprint
    public static final String KEY_END_AT_MS = "end_at_ms";
    public static final String KEY_STARTED_AT_MS = "started_at_ms";
    public static final String KEY_REMAINING_SEC = "remaining_sec";
    public static final String KEY_TOTAL_SEC = "total_sec";
    public static final String KEY_TARGET_MIN = "target_min";
    public static final String KEY_CYCLE = "cycle";
    public static final String KEY_GAMMA = "gamma_on";
    public static final String KEY_SEQ = "seq";
    public static final String KEY_FROM_QS = "from_qs";
    public static final String KEY_STREAK = "streak";
    public static final String KEY_TODAY_MIN = "today_min";

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String deriveModeForMinutes(int minutes) {
        if (minutes <= 10) return "sprint";
        if (minutes <= 30) return "pomodoro";
        if (minutes <= 60) return "deep";
        return "exam";
    }

    public static String modeTag(String mode, int targetMin) {
        if ("flow".equals(mode)) return "FLOWMODORO";
        if (targetMin <= 10) return "QUICK SPRINT";
        if (targetMin <= 30) return "POMODORO";
        if (targetMin <= 60) return "DEEP WORK";
        return "EXAM RUN";
    }

    public static int paceKmh(String mode, int targetMin) {
        if ("flow".equals(mode)) return 212;
        if (targetMin <= 10) return 120;
        if (targetMin <= 30) return 184;
        if (targetMin <= 60) return 248;
        return 312;
    }

    public static int getTargetMinutes(Context ctx) {
        return Math.max(1, Math.min(120, prefs(ctx).getInt(KEY_TARGET_MIN, 25)));
    }

    public static boolean isGammaOn(Context ctx) {
        return prefs(ctx).getBoolean(KEY_GAMMA, true);
    }

    public static void setGammaOn(Context ctx, boolean enabled, boolean notifyJs) {
        SharedPreferences p = prefs(ctx);
        long nextSeq = p.getLong(KEY_SEQ, 0L) + 1L;
        p.edit()
                .putBoolean(KEY_GAMMA, enabled)
                .putLong(KEY_SEQ, nextSeq)
                .putBoolean(KEY_FROM_QS, true)
                .apply();
        if (notifyJs) broadcastSync(ctx);
        requestTileRefresh(ctx);
    }

    public static void setDurationMinutes(Context ctx, int minutes, boolean notifyJs) {
        int clamped = Math.max(1, Math.min(120, minutes));
        SharedPreferences p = prefs(ctx);
        long nextSeq = p.getLong(KEY_SEQ, 0L) + 1L;
        p.edit()
                .putBoolean(KEY_RUNNING, false)
                .putString(KEY_PHASE, "focus")
                .putString(KEY_MODE, deriveModeForMinutes(clamped))
                .putInt(KEY_TARGET_MIN, clamped)
                .putInt(KEY_TOTAL_SEC, clamped * 60)
                .putInt(KEY_REMAINING_SEC, clamped * 60)
                .putLong(KEY_END_AT_MS, 0L)
                .putLong(KEY_SEQ, nextSeq)
                .putBoolean(KEY_FROM_QS, true)
                .apply();
        StudyReminderReceiver.cancelAlarm(ctx, StudyReminderReceiver.REQ_TIMER);
        StudyTimerService.syncService(ctx, true);
        if (notifyJs) broadcastSync(ctx);
        requestTileRefresh(ctx);
    }

    public static void addMinutes(Context ctx, int deltaMin, boolean notifyJs) {
        addMinutes(ctx, deltaMin, notifyJs, true);
    }

    public static void addMinutes(Context ctx, int deltaMin, boolean notifyJs, boolean syncSvc) {
        SharedPreferences p = prefs(ctx);
        String mode = p.getString(KEY_MODE, "pomodoro");
        if ("flow".equals(mode)) return;
        String phase = p.getString(KEY_PHASE, "focus");
        boolean running = p.getBoolean(KEY_RUNNING, false);
        int deltaSec = deltaMin * 60;
        int curRem = getRemainingSec(ctx);
        int nextRem = Math.max(60, Math.min(240 * 60, curRem + deltaSec));
        int applied = nextRem - curRem;
        int curTotal = Math.max(60, p.getInt(KEY_TOTAL_SEC, getTargetMinutes(ctx) * 60));
        int nextTotal = Math.max(nextRem, curTotal + applied);
        long now = System.currentTimeMillis();
        long endMs = running ? now + (nextRem * 1000L) : 0L;
        long nextSeq = p.getLong(KEY_SEQ, 0L) + 1L;

        SharedPreferences.Editor ed = p.edit()
                .putInt(KEY_REMAINING_SEC, nextRem)
                .putInt(KEY_TOTAL_SEC, nextTotal)
                .putLong(KEY_END_AT_MS, endMs)
                .putLong(KEY_SEQ, nextSeq)
                .putBoolean(KEY_FROM_QS, true);
        if ("focus".equals(phase)) {
            ed.putInt(KEY_TARGET_MIN, Math.max(1, Math.min(120, Math.round(nextTotal / 60f))));
        }
        ed.apply();

        if (running && nextRem > 1) {
            StudyReminderReceiver.scheduleAlarm(
                    ctx,
                    StudyReminderReceiver.REQ_TIMER,
                    endMs,
                    "timer",
                    "focus".equals(phase) ? "Lap Complete!" : "Pit Stop Over!",
                    "focus".equals(phase) ? "Great focus run — open StudySpark to log your session." : "Time to get back on track!",
                    0,
                    0
            );
        }
        if (syncSvc) StudyTimerService.syncService(ctx, true);
        if (notifyJs) broadcastSync(ctx);
        requestTileRefresh(ctx);
    }

    public static int getRemainingSec(Context ctx) {
        SharedPreferences p = prefs(ctx);
        boolean running = p.getBoolean(KEY_RUNNING, false);
        String mode = p.getString(KEY_MODE, "pomodoro");
        if (!running) {
            return Math.max(0, p.getInt(KEY_REMAINING_SEC, getTargetMinutes(ctx) * 60));
        }
        if ("flow".equals(mode)) {
            long startMs = p.getLong(KEY_STARTED_AT_MS, System.currentTimeMillis());
            return (int) Math.max(0L, (System.currentTimeMillis() - startMs) / 1000L);
        }
        long endMs = p.getLong(KEY_END_AT_MS, 0L);
        if (endMs <= 0L) return 0;
        return (int) Math.max(0L, (endMs - System.currentTimeMillis() + 999L) / 1000L);
    }

    public static String getVisualState(Context ctx) {
        SharedPreferences p = prefs(ctx);
        boolean running = p.getBoolean(KEY_RUNNING, false);
        String phase = p.getString(KEY_PHASE, "focus");
        String mode = p.getString(KEY_MODE, "pomodoro");
        int rem = getRemainingSec(ctx);
        int total = Math.max(60, p.getInt(KEY_TOTAL_SEC, getTargetMinutes(ctx) * 60));

        if (running) {
            if (!"focus".equals(phase)) return "pit";
            if (!"flow".equals(mode) && rem <= 0) return "idle";
            if (!"flow".equals(mode) && rem <= 60) return "sprint";
            return "live";
        }
        if (rem > 0 && rem < total && !"flow".equals(mode)) {
            return "paused";
        }
        return "idle";
    }

    public static void startOrResume(Context ctx, boolean fromQs) {
        startOrResume(ctx, fromQs, true);
    }

    public static void startOrResume(Context ctx, boolean fromQs, boolean syncSvc) {
        SharedPreferences p = prefs(ctx);
        String mode = p.getString(KEY_MODE, "pomodoro");
        String phase = p.getString(KEY_PHASE, "focus");
        int targetMin = getTargetMinutes(ctx);
        int total = p.getInt(KEY_TOTAL_SEC, targetMin * 60);
        int rem = p.getInt(KEY_REMAINING_SEC, total);
        if (!"flow".equals(mode) && rem <= 0) {
            rem = Math.max(60, targetMin * 60);
            total = rem;
            phase = "focus";
        }
        long now = System.currentTimeMillis();
        long endMs = "flow".equals(mode) ? 0L : now + (rem * 1000L);
        long startMs = "flow".equals(mode) ? now - (rem * 1000L) : now;
        long nextSeq = p.getLong(KEY_SEQ, 0L) + 1L;

        p.edit()
                .putBoolean(KEY_RUNNING, true)
                .putString(KEY_PHASE, phase)
                .putString(KEY_MODE, mode)
                .putInt(KEY_TOTAL_SEC, total)
                .putInt(KEY_REMAINING_SEC, rem)
                .putLong(KEY_STARTED_AT_MS, startMs)
                .putLong(KEY_END_AT_MS, endMs)
                .putLong(KEY_SEQ, nextSeq)
                .putBoolean(KEY_FROM_QS, fromQs)
                .apply();

        if (!"flow".equals(mode) && rem > 1) {
            StudyReminderReceiver.scheduleAlarm(
                    ctx,
                    StudyReminderReceiver.REQ_TIMER,
                    endMs,
                    "timer",
                    "focus".equals(phase) ? "Lap Complete!" : "Pit Stop Over!",
                    "focus".equals(phase) ? "Great focus run — open StudySpark to log your session." : "Time to get back on track!",
                    0,
                    0
            );
        }
        pulseHaptic(ctx, true);
        if (syncSvc) StudyTimerService.syncService(ctx, true);
        if (fromQs) broadcastSync(ctx);
        requestTileRefresh(ctx);
    }

    public static void pause(Context ctx, boolean fromQs) {
        pause(ctx, fromQs, true);
    }

    public static void pause(Context ctx, boolean fromQs, boolean syncSvc) {
        SharedPreferences p = prefs(ctx);
        int rem = getRemainingSec(ctx);
        long nextSeq = p.getLong(KEY_SEQ, 0L) + 1L;
        p.edit()
                .putBoolean(KEY_RUNNING, false)
                .putInt(KEY_REMAINING_SEC, Math.max(0, rem))
                .putLong(KEY_END_AT_MS, 0L)
                .putLong(KEY_SEQ, nextSeq)
                .putBoolean(KEY_FROM_QS, fromQs)
                .apply();
        StudyReminderReceiver.cancelAlarm(ctx, StudyReminderReceiver.REQ_TIMER);
        pulseHaptic(ctx, false);
        if (syncSvc) StudyTimerService.syncService(ctx, true);
        if (fromQs) broadcastSync(ctx);
        requestTileRefresh(ctx);
    }

    public static void syncFromWebApp(Context ctx, boolean running, String phase, String mode,
                                      int remainingSec, int totalSec, int cycle, int streak, int todayMin) {
        SharedPreferences p = prefs(ctx);
        long now = System.currentTimeMillis();
        int safeTotal = Math.max(60, totalSec);
        int safeRem = Math.max(0, remainingSec);
        String safePhase = (phase == null || phase.isEmpty()) ? "focus" : phase;
        String safeMode = (mode == null || mode.isEmpty()) ? "pomodoro" : mode;
        int targetMin = Math.max(1, Math.min(120, Math.round(safeTotal / 60f)));
        long endMs = (running && !"flow".equals(safeMode)) ? now + (safeRem * 1000L) : 0L;
        long startMs = "flow".equals(safeMode) ? now - (safeRem * 1000L) : now;

        p.edit()
                .putBoolean(KEY_RUNNING, running)
                .putString(KEY_PHASE, safePhase)
                .putString(KEY_MODE, safeMode)
                .putInt(KEY_REMAINING_SEC, safeRem)
                .putInt(KEY_TOTAL_SEC, safeTotal)
                .putInt(KEY_TARGET_MIN, "focus".equals(safePhase) ? targetMin : p.getInt(KEY_TARGET_MIN, 25))
                .putInt(KEY_CYCLE, Math.max(0, cycle))
                .putInt(KEY_STREAK, Math.max(0, streak))
                .putInt(KEY_TODAY_MIN, Math.max(0, todayMin))
                .putLong(KEY_STARTED_AT_MS, startMs)
                .putLong(KEY_END_AT_MS, endMs)
                .putBoolean(KEY_FROM_QS, false)
                .apply();
        StudyTimerService.syncService(ctx, false);
        requestTileRefresh(ctx);
    }

    public static String toJson(Context ctx) {
        SharedPreferences p = prefs(ctx);
        boolean running = p.getBoolean(KEY_RUNNING, false);
        String phase = p.getString(KEY_PHASE, "focus");
        String mode = p.getString(KEY_MODE, "pomodoro");
        int rem = getRemainingSec(ctx);
        int total = p.getInt(KEY_TOTAL_SEC, getTargetMinutes(ctx) * 60);
        int targetMin = getTargetMinutes(ctx);
        boolean gamma = p.getBoolean(KEY_GAMMA, true);
        long seq = p.getLong(KEY_SEQ, 0L);
        boolean fromQs = p.getBoolean(KEY_FROM_QS, false);
        return String.format(Locale.US,
                "{\"running\":%b,\"phase\":\"%s\",\"mode\":\"%s\",\"remainingSec\":%d,\"totalSec\":%d,\"targetMin\":%d,\"gamma\":%b,\"seq\":%d,\"fromQs\":%b}",
                running, escape(phase), escape(mode), rem, total, targetMin, gamma, seq, fromQs);
    }

    public static String formatMMSS(int totalSec) {
        int s = Math.max(0, totalSec);
        return String.format(Locale.US, "%02d:%02d", s / 60, s % 60);
    }

    public static void requestTileRefresh(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                TileService.requestListeningState(ctx.getApplicationContext(),
                        new ComponentName(ctx.getApplicationContext(), StudyFocusTileService.class));
            } catch (Exception ignored) {
            }
        }
    }

    public static void broadcastSync(Context ctx) {
        try {
            Intent intent = new Intent(INTERNAL_QS_SYNC);
            intent.setPackage(ctx.getPackageName());
            ctx.sendBroadcast(intent);
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private static void pulseHaptic(Context ctx, boolean start) {
        try {
            Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (start) {
                    v.vibrate(VibrationEffect.createWaveform(new long[]{0, 18, 35, 28}, -1));
                } else {
                    v.vibrate(VibrationEffect.createOneShot(18, 110));
                }
            } else {
                v.vibrate(start ? 35 : 18);
            }
        } catch (Exception ignored) {
        }
    }

    private static String escape(String s) {
        return s == null ? "" : s.replace("\\", "").replace("\"", "");
    }
}
