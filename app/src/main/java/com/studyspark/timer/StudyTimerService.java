package com.studyspark.timer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Set;

public class StudyTimerService extends Service {

    public static final String CHANNEL_LIVE = "studyspark_live_timer";
    public static final String CHANNEL_BLOCK_ALERT = "studyspark_block_alert";
    public static final int NOTIF_ID = 5001;
    public static final int BLOCK_ALERT_ID = 5002;

    public static final String ACTION_SYNC = "com.studyspark.timer.TIMER_SYNC";
    public static final String ACTION_PAUSE_RESUME = "com.studyspark.timer.TIMER_PAUSE_RESUME";
    public static final String ACTION_ADD_5M = "com.studyspark.timer.TIMER_ADD_5M";
    public static final String ACTION_STOP = "com.studyspark.timer.TIMER_STOP";

    private static volatile boolean sServiceActive = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean isForeground = false;
    private View overlayView = null;
    private TextView overlayTimerTxt = null;
    private TextView overlayAppTxt = null;
    private String lastBlockedPkg = null;
    private long lastBlockTriggerMs = 0L;

    private final Runnable loop = new Runnable() {
        @Override
        public void run() {
            Context ctx = StudyTimerService.this;
            SharedPreferences p = StudyQuickState.prefs(ctx);
            boolean running = p.getBoolean(StudyQuickState.KEY_RUNNING, false);
            String mode = p.getString(StudyQuickState.KEY_MODE, "pomodoro");
            String phase = p.getString(StudyQuickState.KEY_PHASE, "focus");
            int rem = StudyQuickState.getRemainingSec(ctx);

            if (running && !"flow".equals(mode) && rem <= 0) {
                removeOverlay();
                StudyQuickState.pause(ctx, true, false);
                StudyReminderReceiver.show(
                        ctx,
                        StudyReminderReceiver.REQ_TIMER,
                        StudyReminderReceiver.CHANNEL_TIMER,
                        "focus".equals(phase) ? "Lap Complete!" : "Pit Stop Over!",
                        "focus".equals(phase) ? "Focus finished — open StudySpark to log your session." : "Break complete! Ready for the next lap."
                );
                stopSelfClean();
                return;
            }

            if (!AppBlockerManager.isLiveNotifEnabled(ctx) && !running) {
                stopSelfClean();
                return;
            }

            updateNotification();

            // Check distraction app blocker only during active focus phase
            if (running && "focus".equals(phase) && AppBlockerManager.isBlockerEnabled(ctx)) {
                checkAndBlockDistractions();
            } else {
                removeOverlay();
            }

            if (running) {
                handler.postDelayed(this, 1000L);
            } else {
                removeOverlay();
                handler.removeCallbacks(this);
            }
        }
    };

    public static void syncService(Context ctx) {
        syncService(ctx, false);
    }

    public static void syncService(Context ctx, boolean force) {
        try {
            SharedPreferences p = StudyQuickState.prefs(ctx);
            boolean running = p.getBoolean(StudyQuickState.KEY_RUNNING, false);
            boolean wantNotif = AppBlockerManager.isLiveNotifEnabled(ctx);
            boolean wantBlock = AppBlockerManager.isBlockerEnabled(ctx) && !AppBlockerManager.getBlockedPackages(ctx).isEmpty();
            if (running && (wantNotif || wantBlock)) {
                if (!sServiceActive || force) {
                    Intent i = new Intent(ctx, StudyTimerService.class).setAction(ACTION_SYNC);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        ctx.startForegroundService(i);
                    } else {
                        ctx.startService(i);
                    }
                }
            } else if (sServiceActive || force) {
                sServiceActive = false;
                ctx.stopService(new Intent(ctx, StudyTimerService.class));
                try {
                    NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) nm.cancel(NOTIF_ID);
                } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        ensureChannels();
        String action = intent != null ? intent.getAction() : ACTION_SYNC;

        if (ACTION_STOP.equals(action)) {
            StudyQuickState.pause(this, true, false);
            // Satisfy Android 12+ foreground-service start contract before stopping immediately
            ensureForeground();
            stopSelfClean();
            return START_NOT_STICKY;
        } else if (ACTION_PAUSE_RESUME.equals(action)) {
            boolean running = StudyQuickState.prefs(this).getBoolean(StudyQuickState.KEY_RUNNING, false);
            if (running) {
                StudyQuickState.pause(this, true, false);
                ensureForeground();
                handler.removeCallbacks(loop);
                removeOverlay();
                try {
                    stopForeground(Service.STOP_FOREGROUND_DETACH);
                } catch (Exception ignored) {}
                isForeground = false;
                sServiceActive = false;
                updateNotification();
                stopSelf();
                return START_NOT_STICKY;
            } else {
                StudyQuickState.startOrResume(this, true, false);
            }
        } else if (ACTION_ADD_5M.equals(action)) {
            StudyQuickState.addMinutes(this, 5, true, false);
            boolean runningNow = StudyQuickState.prefs(this).getBoolean(StudyQuickState.KEY_RUNNING, false);
            if (!runningNow) {
                ensureForeground();
                try {
                    stopForeground(Service.STOP_FOREGROUND_DETACH);
                } catch (Exception ignored) {}
                isForeground = false;
                sServiceActive = false;
                updateNotification();
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        ensureForeground();
        handler.removeCallbacks(loop);
        handler.post(loop);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        sServiceActive = false;
        isForeground = false;
        handler.removeCallbacks(loop);
        removeOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_LIVE) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_LIVE, "Live Focus Timer", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Persistent countdown controls while studying in the background.");
            ch.setShowBadge(false);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CHANNEL_BLOCK_ALERT) == null) {
            NotificationChannel bc = new NotificationChannel(CHANNEL_BLOCK_ALERT, "Distraction Blocker Alerts", NotificationManager.IMPORTANCE_HIGH);
            bc.setDescription("Alerts when a blocked app is opened during a focus session.");
            bc.enableVibration(true);
            nm.createNotificationChannel(bc);
        }
    }

    private void ensureForeground() {
        Notification notif = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(NOTIF_ID, notif);
            }
            isForeground = true;
            sServiceActive = true;
        } catch (Exception ignored) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                try { nm.notify(NOTIF_ID, notif); } catch (Exception ignored2) {}
            }
        }
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try { nm.notify(NOTIF_ID, buildNotification()); } catch (Exception ignored) {}
        }
    }

    @SuppressWarnings("deprecation")
    private Notification buildNotification() {
        SharedPreferences p = StudyQuickState.prefs(this);
        boolean running = p.getBoolean(StudyQuickState.KEY_RUNNING, false);
        String phase = p.getString(StudyQuickState.KEY_PHASE, "focus");
        String mode = p.getString(StudyQuickState.KEY_MODE, "pomodoro");
        int rem = StudyQuickState.getRemainingSec(this);
        int total = Math.max(60, p.getInt(StudyQuickState.KEY_TOTAL_SEC, 1500));
        int blockedCount = AppBlockerManager.isBlockerEnabled(this) ? AppBlockerManager.getBlockedPackages(this).size() : 0;

        String timeStr = "flow".equals(mode) ? ("\u2191 " + StudyQuickState.formatMMSS(rem)) : StudyQuickState.formatMMSS(rem);
        String phaseLbl = "focus".equals(phase) ? "Focus Lap" : "Pit Stop";
        String title = running ? (timeStr + "  \u2022  " + phaseLbl) : ("PAUSED  \u2022  " + timeStr);
        String sub = StudyQuickState.modeTag(mode, StudyQuickState.getTargetMinutes(this));
        if (blockedCount > 0 && "focus".equals(phase)) {
            sub = sub + "  \u2022  Blocking " + blockedCount + (blockedCount == 1 ? " app" : " apps");
        } else {
            sub = sub + "  \u2022  Running in background";
        }

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(this, 50, openIntent, piFlags);

        Intent pauseIntent = new Intent(this, StudyTimerService.class).setAction(ACTION_PAUSE_RESUME);
        Intent addIntent = new Intent(this, StudyTimerService.class).setAction(ACTION_ADD_5M);
        Intent stopIntent = new Intent(this, StudyTimerService.class).setAction(ACTION_STOP);
        PendingIntent pausePi = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? PendingIntent.getForegroundService(this, 51, pauseIntent, piFlags)
                : PendingIntent.getService(this, 51, pauseIntent, piFlags);
        PendingIntent addPi = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? PendingIntent.getForegroundService(this, 52, addIntent, piFlags)
                : PendingIntent.getService(this, 52, addIntent, piFlags);
        PendingIntent stopPi = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? PendingIntent.getForegroundService(this, 53, stopIntent, piFlags)
                : PendingIntent.getService(this, 53, stopIntent, piFlags);

        Notification.Builder b = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(this, CHANNEL_LIVE)
                : new Notification.Builder(this);

        b.setSmallIcon(R.drawable.ic_qs_bolt_live)
                .setContentTitle(title)
                .setContentText(sub)
                .setContentIntent(contentPi)
                .setOngoing(running)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .addAction(running ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        running ? "Pause" : "Resume", pausePi)
                .addAction(android.R.drawable.ic_input_add, "+5m", addPi)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop", stopPi);

        if (!"flow".equals(mode)) {
            int elapsed = Math.max(0, Math.min(total, total - rem));
            b.setProgress(total, elapsed, false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            b.setVisibility(Notification.VISIBILITY_PUBLIC);
        }
        return b.build();
    }

    private void checkAndBlockDistractions() {
        Set<String> blocked = AppBlockerManager.getBlockedPackages(this);
        if (blocked.isEmpty() || !AppBlockerManager.hasUsageAccess(this)) {
            removeOverlay();
            return;
        }
        String fg = AppBlockerManager.getForegroundPackage(this);
        if (fg == null || fg.equals(getPackageName())) {
            removeOverlay();
            return;
        }
        if (blocked.contains(fg)) {
            long now = System.currentTimeMillis();
            boolean newlyBlocked = !fg.equals(lastBlockedPkg) || (now - lastBlockTriggerMs > 8000L);
            if (newlyBlocked) {
                lastBlockedPkg = fg;
                lastBlockTriggerMs = now;
                AppBlockerManager.recordBlockedAttempt(this);
            }

            if (AppBlockerManager.hasOverlayPermission(this)) {
                showOrUpdateOverlay(fg);
            } else if (newlyBlocked) {
                postBlockFallbackAlert(fg);
            }

            if (newlyBlocked) {
                try {
                    Intent shield = new Intent(this, AppBlockActivity.class);
                    shield.putExtra(AppBlockerManager.EXTRA_BLOCKED_PKG, fg);
                    shield.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
                    startActivity(shield);
                } catch (Exception ignored) {
                }
            }
        } else {
            lastBlockedPkg = null;
            removeOverlay();
        }
    }

    @SuppressWarnings("deprecation")
    private void showOrUpdateOverlay(String pkg) {
        int rem = StudyQuickState.getRemainingSec(this);
        String appName = AppBlockerManager.getAppLabel(this, pkg);
        if (overlayView != null) {
            if (overlayTimerTxt != null) overlayTimerTxt.setText(StudyQuickState.formatMMSS(rem));
            if (overlayAppTxt != null) overlayAppTxt.setText(appName + " is locked");
            return;
        }
        try {
            WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            if (wm == null) return;
            float d = getResources().getDisplayMetrics().density;

            FrameLayout root = new FrameLayout(this);
            root.setBackgroundColor(Color.parseColor("#F5050506"));
            int pad = Math.round(24 * d);
            root.setPadding(pad, pad, pad, pad);

            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setGravity(Gravity.CENTER_HORIZONTAL);
            int cp = Math.round(24 * d);
            card.setPadding(cp, cp, cp, cp);
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(Color.parseColor("#0A0A0C"));
            bg.setCornerRadius(28 * d);
            bg.setStroke(Math.max(1, Math.round(1.5f * d)), Color.parseColor("#EF4444"));
            card.setBackground(bg);

            TextView tag = new TextView(this);
            tag.setText("DISTRACTION BLOCKED");
            tag.setTextColor(Color.parseColor("#FCA5A5"));
            tag.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            tag.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            tag.setLetterSpacing(0.14f);
            card.addView(tag);

            overlayAppTxt = new TextView(this);
            overlayAppTxt.setText(appName + " is locked");
            overlayAppTxt.setTextColor(Color.parseColor("#FAFAFA"));
            overlayAppTxt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21);
            overlayAppTxt.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            overlayAppTxt.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams tLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tLp.topMargin = Math.round(12 * d);
            overlayAppTxt.setLayoutParams(tLp);
            card.addView(overlayAppTxt);

            overlayTimerTxt = new TextView(this);
            overlayTimerTxt.setText(StudyQuickState.formatMMSS(rem));
            overlayTimerTxt.setTextColor(Color.parseColor("#EF4444"));
            overlayTimerTxt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 44);
            overlayTimerTxt.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            overlayTimerTxt.setFontFeatureSettings("tnum");
            LinearLayout.LayoutParams tmLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tmLp.topMargin = Math.round(12 * d);
            tmLp.bottomMargin = Math.round(20 * d);
            overlayTimerTxt.setLayoutParams(tmLp);
            card.addView(overlayTimerTxt);

            Button ret = new Button(this);
            ret.setAllCaps(false);
            ret.setText("Return to StudySpark");
            ret.setTextColor(Color.WHITE);
            ret.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            ret.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            GradientDrawable rBg = new GradientDrawable();
            rBg.setColor(Color.parseColor("#EF4444"));
            rBg.setCornerRadius(999 * d);
            ret.setBackground(rBg);
            ret.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(46 * d)));
            ret.setOnClickListener(v -> {
                removeOverlay();
                Intent open = new Intent(StudyTimerService.this, MainActivity.class);
                open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                startActivity(open);
            });
            card.addView(ret);

            Button home = new Button(this);
            home.setAllCaps(false);
            home.setText("Go Home");
            home.setTextColor(Color.parseColor("#F4F4F5"));
            home.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            GradientDrawable hBg = new GradientDrawable();
            hBg.setColor(Color.parseColor("#141418"));
            hBg.setCornerRadius(999 * d);
            hBg.setStroke(Math.max(1, Math.round(1f * d)), Color.parseColor("#27272A"));
            home.setBackground(hBg);
            LinearLayout.LayoutParams hLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(42 * d));
            hLp.topMargin = Math.round(10 * d);
            home.setLayoutParams(hLp);
            home.setOnClickListener(v -> {
                removeOverlay();
                Intent hi = new Intent(Intent.ACTION_MAIN);
                hi.addCategory(Intent.CATEGORY_HOME);
                hi.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(hi);
            });
            card.addView(home);

            root.addView(card, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    type,
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
                    PixelFormat.TRANSLUCENT
            );
            wm.addView(root, lp);
            overlayView = root;
        } catch (Exception ignored) {
            overlayView = null;
        }
    }

    private void removeOverlay() {
        if (overlayView == null) return;
        try {
            WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            if (wm != null) wm.removeView(overlayView);
        } catch (Exception ignored) {
        }
        overlayView = null;
        overlayTimerTxt = null;
        overlayAppTxt = null;
    }

    @SuppressWarnings("deprecation")
    private void postBlockFallbackAlert(String pkg) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent shield = new Intent(this, AppBlockActivity.class);
        shield.putExtra(AppBlockerManager.EXTRA_BLOCKED_PKG, pkg);
        shield.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 54, shield, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(this, CHANNEL_BLOCK_ALERT)
                : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_qs_flag_sprint)
                .setContentTitle(AppBlockerManager.getAppLabel(this, pkg) + " is blocked!")
                .setContentText("Focus lap is active — tap to return to StudySpark.")
                .setContentIntent(pi)
                .setFullScreenIntent(pi, true)
                .setAutoCancel(true);
        try { nm.notify(BLOCK_ALERT_ID, b.build()); } catch (Exception ignored) {}
    }

    private void stopSelfClean() {
        sServiceActive = false;
        handler.removeCallbacks(loop);
        removeOverlay();
        try {
            if (isForeground) {
                stopForeground(Service.STOP_FOREGROUND_REMOVE);
                isForeground = false;
            }
        } catch (Exception ignored) {}
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try { nm.cancel(NOTIF_ID); } catch (Exception ignored) {}
        }
        stopSelf();
    }
}
