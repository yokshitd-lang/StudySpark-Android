package com.studyspark.timer;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.StatusBarManager;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.session.MediaSession;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends Activity {

    private static final int REQ_FILE_CHOOSER = 2001;
    private static final int REQ_SAVE_FILE = 2002;
    private static final int REQ_NOTIF_PERM = 2003;
    private static final String MEDIA_CHANNEL_ID = "studyspark_media_channel";
    private static final int MEDIA_NOTIF_ID = 4001;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingSaveContent;
    private long lastBackPressMs = 0L;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private MediaSession mediaSession;
    private BroadcastReceiver mediaActionReceiver;
    private BroadcastReceiver qsSyncReceiver;
    private BroadcastReceiver powerSaveReceiver;
    private volatile boolean audioPlayingInJs = false;
    private boolean pendingQuickStart = false;
    private boolean pendingOpenGamma = false;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        StudyReminderReceiver.ensureChannels(this);

        try {
            tts = new TextToSpeech(getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    int res = tts.setLanguage(Locale.US);
                    ttsReady = (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED);
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
        initMediaControls();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#f6f6f3"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportMultipleWindows(false);

        webView.addJavascriptInterface(new StudySparkBridge(), "AndroidBridge");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view,
                                             ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    String[] accepts = params != null ? params.getAcceptTypes() : null;
                    boolean wantsAudio = false;
                    boolean wantsImage = false;
                    if (accepts != null) {
                        for (String a : accepts) {
                            if (a == null) continue;
                            String lower = a.toLowerCase(Locale.US);
                            if (lower.contains("audio")) {
                                wantsAudio = true;
                                break;
                            }
                            if (lower.contains("image")) {
                                wantsImage = true;
                                break;
                            }
                        }
                    }
                    if (wantsAudio) {
                        intent.setType("audio/*");
                        if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                        }
                        startActivityForResult(Intent.createChooser(intent, "Add Offline Audio Track"), REQ_FILE_CHOOSER);
                    } else if (wantsImage) {
                        intent.setType("image/*");
                        startActivityForResult(Intent.createChooser(intent, "Pick Background Wallpaper"), REQ_FILE_CHOOSER);
                    } else {
                        intent.setType("*/*");
                        String[] mimeTypes = {"application/json", "text/plain", "application/octet-stream"};
                        intent.putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes);
                        startActivityForResult(Intent.createChooser(intent, "Import StudySpark Backup"), REQ_FILE_CHOOSER);
                    }
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                return super.onConsoleMessage(cm);
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme();
                if ("file".equals(scheme) || "data".equals(scheme) || "blob".equals(scheme)) {
                    return false;
                }
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return true;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (pendingQuickStart) {
                    pendingQuickStart = false;
                    view.postDelayed(() -> view.evaluateJavascript("if(window.__studySparkQuickStartFocus) window.__studySparkQuickStartFocus();", null), 300);
                }
                if (pendingOpenGamma) {
                    pendingOpenGamma = false;
                    view.postDelayed(() -> view.evaluateJavascript("if(window.__studySparkEnableGamma) window.__studySparkEnableGamma();", null), 350);
                }
            }
        });

        Intent launch = getIntent();
        if (launch != null) {
            pendingQuickStart = launch.getBooleanExtra(StudyWidgetProvider.EXTRA_QUICK_START, false);
            pendingOpenGamma = launch.getBooleanExtra(StudyQuickState.EXTRA_OPEN_GAMMA, false);
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl("file:///android_asset/index.html");
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                    int n = data.getClipData().getItemCount();
                    results = new Uri[n];
                    for (int i = 0; i < n; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        } else if (requestCode == REQ_SAVE_FILE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSaveContent != null) {
                Uri targetUri = data.getData();
                try (OutputStream os = getContentResolver().openOutputStream(targetUri)) {
                    if (os != null) {
                        os.write(pendingSaveContent.getBytes(StandardCharsets.UTF_8));
                        os.flush();
                        Toast.makeText(this, "Backup saved!", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(this, "Could not save file", Toast.LENGTH_SHORT).show();
                }
            }
            pendingSaveContent = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){ return window.__studySparkHandleBack ? window.__studySparkHandleBack() : false; })()",
                value -> {
                    if ("true".equals(value)) {
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastBackPressMs < 2000L) {
                        finish();
                    } else {
                        lastBackPressMs = now;
                        Toast.makeText(MainActivity.this, "Press back again to exit StudySpark", Toast.LENGTH_SHORT).show();
                    }
                }
        );
    }

    @Override
    protected void onPause() {
        super.onPause();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (webView != null) {
            webView.evaluateJavascript("window.__studySparkOnPause && window.__studySparkOnPause();", null);
            webView.onPause();
            if (!audioPlayingInJs) {
                webView.pauseTimers();
            }
        }
        StudyTimerService.syncService(this, false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        StudyReminderReceiver.cancelAlarm(this, StudyReminderReceiver.REQ_TIMER);
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
            webView.evaluateJavascript("window.__studySparkOnResume && window.__studySparkOnResume();", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (powerSaveReceiver != null) {
            try { unregisterReceiver(powerSaveReceiver); } catch (Exception ignored) {}
            powerSaveReceiver = null;
        }
        if (mediaActionReceiver != null) {
            try { unregisterReceiver(mediaActionReceiver); } catch (Exception ignored) {}
            mediaActionReceiver = null;
        }
        if (qsSyncReceiver != null) {
            try { unregisterReceiver(qsSyncReceiver); } catch (Exception ignored) {}
            qsSyncReceiver = null;
        }
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Exception ignored) {}
            mediaSession = null;
        }
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarColors(String bgHex, boolean isLight) {
        try {
            int color = Color.parseColor(bgHex);
            Window window = getWindow();
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(color);
            window.setNavigationBarColor(color);
            if (webView != null) {
                webView.setBackgroundColor(color);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowInsetsController controller = window.getInsetsController();
                if (controller != null) {
                    int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    controller.setSystemBarsAppearance(isLight ? mask : 0, mask);
                }
            } else {
                View decor = window.getDecorView();
                int flags = decor.getSystemUiVisibility();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    if (isLight) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    else flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (isLight) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    else flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
                decor.setSystemUiVisibility(flags);
            }
        } catch (IllegalArgumentException ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void triggerVibration(String kind) {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if ("success".equals(kind)) {
                    v.vibrate(VibrationEffect.createWaveform(new long[]{0, 45, 55, 90}, -1));
                } else if ("rev".equals(kind)) {
                    v.vibrate(VibrationEffect.createWaveform(new long[]{0, 28, 22, 42, 22, 65}, -1));
                } else if ("medium".equals(kind)) {
                    v.vibrate(VibrationEffect.createOneShot(32, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(VibrationEffect.createOneShot(14, 90));
                }
            } else {
                if ("success".equals(kind)) {
                    v.vibrate(new long[]{0, 45, 55, 90}, -1);
                } else if ("rev".equals(kind)) {
                    v.vibrate(new long[]{0, 28, 22, 42, 22, 65}, -1);
                } else if ("medium".equals(kind)) {
                    v.vibrate(32);
                } else {
                    v.vibrate(14);
                }
            }
        } catch (Exception ignored) {
        }
    }

    public class StudySparkBridge {

        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public String getAppVersion() {
            return "3.7.0";
        }

        @JavascriptInterface
        public String getAppBlockerStatusJson() {
            return AppBlockerManager.getStatusJson(getApplicationContext());
        }

        @JavascriptInterface
        public String getInstalledAppsJson() {
            return AppBlockerManager.getInstalledAppsJson(getApplicationContext());
        }

        @JavascriptInterface
        public void setBlockedPackagesCsv(final String csv) {
            runOnUiThread(() -> AppBlockerManager.setBlockedPackagesFromCsv(getApplicationContext(), csv));
        }

        @JavascriptInterface
        public void setBlockerEnabled(final boolean enabled) {
            runOnUiThread(() -> AppBlockerManager.setBlockerEnabled(getApplicationContext(), enabled));
        }

        @JavascriptInterface
        public void setLiveNotifEnabled(final boolean enabled) {
            runOnUiThread(() -> AppBlockerManager.setLiveNotifEnabled(getApplicationContext(), enabled));
        }

        @JavascriptInterface
        public void openUsageAccessSettings() {
            runOnUiThread(() -> AppBlockerManager.openUsageAccessSettings(MainActivity.this));
        }

        @JavascriptInterface
        public void openOverlaySettings() {
            runOnUiThread(() -> AppBlockerManager.openOverlaySettings(MainActivity.this));
        }

        @JavascriptInterface
        public boolean isSystemPowerSaveMode() {
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                return pm != null && pm.isPowerSaveMode();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void setAudioPlaying(final boolean playing) {
            audioPlayingInJs = playing;
        }

        @JavascriptInterface
        public void syncTimerState(final boolean running, final String phase, final String mode,
                                   final int remainingSec, final int totalSec, final int cycle,
                                   final int streak, final int todayMin) {
            runOnUiThread(() -> StudyQuickState.syncFromWebApp(
                    getApplicationContext(), running, phase, mode, remainingSec, totalSec, cycle, streak, todayMin));
        }

        @JavascriptInterface
        public String getQuickTimerStateJson() {
            return StudyQuickState.toJson(getApplicationContext());
        }

        @JavascriptInterface
        public void openChronoDial() {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, TileDialActivity.class);
                startActivity(i);
            });
        }

        @JavascriptInterface
        public String requestAddQuickTile() {
            if (Build.VERSION.SDK_INT >= 33) {
                runOnUiThread(() -> {
                    try {
                        StatusBarManager sbm = getSystemService(StatusBarManager.class);
                        if (sbm != null) {
                            sbm.requestAddTileService(
                                    new ComponentName(MainActivity.this, StudyFocusTileService.class),
                                    "StudySpark",
                                    Icon.createWithResource(MainActivity.this, R.drawable.ic_qs_spark_idle),
                                    getMainExecutor(),
                                    resultCode -> {}
                            );
                        }
                    } catch (Exception ignored) {
                    }
                });
                return "requested";
            }
            return "manual";
        }

        @JavascriptInterface
        public void updateMediaNotification(final String title, final String subtitle, final boolean isPlaying) {
            runOnUiThread(() -> showMediaNotification(title, subtitle, isPlaying));
        }

        @JavascriptInterface
        public void clearMediaNotification() {
            runOnUiThread(() -> {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(MEDIA_NOTIF_ID);
            });
        }

        @JavascriptInterface
        public void updateWidgetData(final int streak, final int todayMinutes) {
            runOnUiThread(() -> StudyWidgetProvider.updateAllWidgets(getApplicationContext(), streak, todayMinutes));
        }

        @JavascriptInterface
        public boolean speak(final String text) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) {
                return false;
            }
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "studyspark_tts");
                    } else {
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null);
                    }
                } catch (Exception ignored) {
                }
            });
            return true;
        }

        @JavascriptInterface
        public void stopSpeaking() {
            runOnUiThread(() -> {
                if (tts != null) {
                    try {
                        tts.stop();
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void setThemeColors(final String bgHex, final boolean isLight) {
            runOnUiThread(() -> applySystemBarColors(bgHex, isLight));
        }

        @JavascriptInterface
        public void setKeepScreenOn(final boolean enabled) {
            runOnUiThread(() -> {
                if (enabled) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void vibrate(final String kind) {
            runOnUiThread(() -> triggerVibration(kind));
        }

        @JavascriptInterface
        public boolean hasNotificationPermission() {
            if (Build.VERSION.SDK_INT >= 33) {
                return checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                        == PackageManager.PERMISSION_GRANTED;
            }
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            return nm == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.N || nm.areNotificationsEnabled();
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF_PERM);
                }
            });
        }

        @JavascriptInterface
        public void showNotification(final String title, final String body) {
            StudyReminderReceiver.show(
                    getApplicationContext(),
                    (int) (System.currentTimeMillis() & 0x7FFF),
                    StudyReminderReceiver.CHANNEL_REMINDERS,
                    title,
                    body
            );
        }

        @JavascriptInterface
        public void scheduleTimerNotification(final String title, final String body, final long delayMs) {
            if (delayMs <= 0) return;
            StudyReminderReceiver.scheduleAlarm(
                    getApplicationContext(),
                    StudyReminderReceiver.REQ_TIMER,
                    System.currentTimeMillis() + delayMs,
                    "timer",
                    title,
                    body,
                    0,
                    0
            );
        }

        @JavascriptInterface
        public void cancelTimerNotification() {
            StudyReminderReceiver.cancelAlarm(getApplicationContext(), StudyReminderReceiver.REQ_TIMER);
        }

        @JavascriptInterface
        public void scheduleDailyReminder(final int hour, final int minute, final boolean enabled) {
            if (enabled) {
                StudyReminderReceiver.scheduleDaily(getApplicationContext(), hour, minute);
            } else {
                StudyReminderReceiver.cancelAlarm(getApplicationContext(), StudyReminderReceiver.REQ_DAILY);
            }
        }

        @JavascriptInterface
        public void scheduleInactivityReminder(final String carName) {
            long threeDaysMs = 3L * 24L * 60L * 60L * 1000L;
            String name = (carName == null || carName.trim().isEmpty()) ? "supercar" : carName.trim();
            StudyReminderReceiver.scheduleAlarm(
                    getApplicationContext(),
                    StudyReminderReceiver.REQ_INACTIVITY,
                    System.currentTimeMillis() + threeDaysMs,
                    "inactivity",
                    name + " Engine Alert!",
                    "Your " + name + " has been parked for 3 days—come fire up the engine and run a study lap!",
                    0,
                    0
            );
        }

        @JavascriptInterface
        public void saveBackupFile(final String filename, final String content, final String mimeType) {
            runOnUiThread(() -> {
                pendingSaveContent = content;
                try {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "application/json");
                    intent.putExtra(Intent.EXTRA_TITLE, filename != null ? filename : "studyspark-backup.json");
                    startActivityForResult(intent, REQ_SAVE_FILE);
                } catch (Exception e) {
                    pendingSaveContent = null;
                    shareText(filename, content);
                }
            });
        }

        @JavascriptInterface
        public void shareText(final String title, final String text) {
            runOnUiThread(() -> {
                try {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_SUBJECT, title != null ? title : "StudySpark");
                    send.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
                    startActivity(Intent.createChooser(send, title != null ? title : "Share from StudySpark"));
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void copyToClipboard(final String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("StudySpark", text != null ? text : ""));
                }
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && webView != null) {
            if (intent.getBooleanExtra(StudyWidgetProvider.EXTRA_QUICK_START, false)) {
                webView.postDelayed(() -> webView.evaluateJavascript("if(window.__studySparkQuickStartFocus) window.__studySparkQuickStartFocus();", null), 350);
            }
            if (intent.getBooleanExtra(StudyQuickState.EXTRA_OPEN_GAMMA, false)) {
                webView.postDelayed(() -> webView.evaluateJavascript("if(window.__studySparkEnableGamma) window.__studySparkEnableGamma();", null), 400);
            }
        }
    }

    private void initMediaControls() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(MEDIA_CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(MEDIA_CHANNEL_ID, "StudySpark Music Studio", NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("Playback controls for StudySpark Music Studio");
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
        try {
            mediaSession = new MediaSession(this, "StudySparkMedia");
            mediaSession.setActive(true);
        } catch (Exception ignored) {}

        mediaActionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String act = intent.getStringExtra(StudyMediaReceiver.EXTRA_ACTION);
                if (act != null && webView != null) {
                    webView.evaluateJavascript("if(window.__studySparkMediaAction) window.__studySparkMediaAction('" + act + "');", null);
                }
            }
        };
        IntentFilter filter = new IntentFilter(StudyMediaReceiver.INTERNAL_BROADCAST);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(mediaActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(mediaActionReceiver, filter);
        }

        qsSyncReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (webView != null) {
                    webView.evaluateJavascript("if(window.__studySparkQsSync) window.__studySparkQsSync();", null);
                }
            }
        };
        IntentFilter qsFilter = new IntentFilter(StudyQuickState.INTERNAL_QS_SYNC);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(qsSyncReceiver, qsFilter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(qsSyncReceiver, qsFilter);
        }

        powerSaveReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (webView != null) {
                    webView.evaluateJavascript("if(window.__studySparkPowerSaveChanged) window.__studySparkPowerSaveChanged();", null);
                }
            }
        };
        IntentFilter psFilter = new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(powerSaveReceiver, psFilter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(powerSaveReceiver, psFilter);
        }
    }

    @SuppressWarnings("deprecation")
    private void showMediaNotification(String title, String subtitle, boolean isPlaying) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(this, 0, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        PendingIntent prevPi = PendingIntent.getBroadcast(this, 1, new Intent(this, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_PREV), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent playPi = PendingIntent.getBroadcast(this, 2, new Intent(this, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_PLAY_PAUSE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent nextPi = PendingIntent.getBroadcast(this, 3, new Intent(this, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_NEXT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(this, MEDIA_CHANNEL_ID)
                : new Notification.Builder(this);

        builder.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title != null && !title.isEmpty() ? title : "StudySpark Music Studio")
                .setContentText(subtitle != null ? subtitle : "Offline Focus Audio")
                .setContentIntent(contentPi)
                .setOngoing(isPlaying)
                .setOnlyAlertOnce(true)
                .addAction(android.R.drawable.ic_media_previous, "Prev", prevPi)
                .addAction(isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, isPlaying ? "Pause" : "Play", playPi)
                .addAction(android.R.drawable.ic_media_next, "Next", nextPi);

        if (mediaSession != null) {
            Notification.MediaStyle style = new Notification.MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2);
            builder.setStyle(style);
        }

        nm.notify(MEDIA_NOTIF_ID, builder.build());
    }
}
