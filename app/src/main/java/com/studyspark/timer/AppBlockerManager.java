package com.studyspark.timer;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.SortedMap;
import java.util.TreeMap;

public class AppBlockerManager {
    public static final String PREFS = "studyspark_blocker_prefs";
    public static final String KEY_BLOCKED = "blocked_packages";
    public static final String KEY_ENABLED = "blocker_enabled";
    public static final String KEY_LIVE_NOTIF = "live_notif_enabled";
    public static final String KEY_BLOCKS_TODAY = "blocks_today";
    public static final String KEY_BLOCKS_DATE = "blocks_date";
    public static final String EXTRA_BLOCKED_PKG = "blocked_package";

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isBlockerEnabled(Context ctx) {
        return prefs(ctx).getBoolean(KEY_ENABLED, true);
    }

    public static void setBlockerEnabled(Context ctx, boolean enabled) {
        prefs(ctx).edit().putBoolean(KEY_ENABLED, enabled).apply();
        StudyTimerService.syncService(ctx);
    }

    public static boolean isLiveNotifEnabled(Context ctx) {
        return prefs(ctx).getBoolean(KEY_LIVE_NOTIF, true);
    }

    public static void setLiveNotifEnabled(Context ctx, boolean enabled) {
        prefs(ctx).edit().putBoolean(KEY_LIVE_NOTIF, enabled).apply();
        StudyTimerService.syncService(ctx);
    }

    public static Set<String> getBlockedPackages(Context ctx) {
        Set<String> raw = prefs(ctx).getStringSet(KEY_BLOCKED, null);
        return raw == null ? new HashSet<String>() : new HashSet<String>(raw);
    }

    public static void setBlockedPackages(Context ctx, Set<String> pkgs) {
        Set<String> clean = new HashSet<String>();
        String self = ctx.getPackageName();
        if (pkgs != null) {
            for (String p : pkgs) {
                if (p != null) {
                    String trimmed = p.trim();
                    if (!trimmed.isEmpty() && !trimmed.equals(self)) {
                        clean.add(trimmed);
                    }
                }
            }
        }
        prefs(ctx).edit().putStringSet(KEY_BLOCKED, clean).apply();
        StudyTimerService.syncService(ctx);
    }

    public static void setBlockedPackagesFromCsv(Context ctx, String csv) {
        Set<String> set = new HashSet<String>();
        if (csv != null && !csv.trim().isEmpty()) {
            String[] parts = csv.split(",");
            for (String s : parts) {
                String trimmed = s.trim();
                if (!trimmed.isEmpty()) set.add(trimmed);
            }
        }
        setBlockedPackages(ctx, set);
    }

    public static boolean isPackageBlocked(Context ctx, String pkg) {
        if (pkg == null || pkg.isEmpty() || pkg.equals(ctx.getPackageName())) return false;
        return getBlockedPackages(ctx).contains(pkg);
    }

    @SuppressWarnings("deprecation")
    public static boolean hasUsageAccess(Context ctx) {
        try {
            AppOpsManager appOps = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
            if (appOps == null) return false;
            int mode;
            if (Build.VERSION.SDK_INT >= 29) {
                mode = appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
            } else {
                mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static boolean hasOverlayPermission(Context ctx) {
        try {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void openUsageAccessSettings(Context ctx) {
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        } catch (Exception ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
            } catch (Exception ignored2) {}
        }
    }

    public static void openOverlaySettings(Context ctx) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        } catch (Exception ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
            } catch (Exception ignored2) {}
        }
    }

    private static String todayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static int getBlocksToday(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String t = todayKey();
        if (!t.equals(p.getString(KEY_BLOCKS_DATE, ""))) return 0;
        return Math.max(0, p.getInt(KEY_BLOCKS_TODAY, 0));
    }

    public static int recordBlockedAttempt(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String t = todayKey();
        int count = t.equals(p.getString(KEY_BLOCKS_DATE, "")) ? p.getInt(KEY_BLOCKS_TODAY, 0) : 0;
        count += 1;
        p.edit().putString(KEY_BLOCKS_DATE, t).putInt(KEY_BLOCKS_TODAY, count).apply();
        return count;
    }

    public static String getForegroundPackage(Context ctx) {
        if (!hasUsageAccess(ctx)) return null;
        try {
            UsageStatsManager usm = (UsageStatsManager) ctx.getSystemService(Context.USAGE_STATS_SERVICE);
            if (usm == null) return null;
            long now = System.currentTimeMillis();

            // Primary: accurate UsageEvents within recent window
            UsageEvents events = usm.queryEvents(now - 6000L, now);
            String latestPkg = null;
            long latestTime = 0L;
            UsageEvents.Event ev = new UsageEvents.Event();
            while (events != null && events.hasNextEvent()) {
                events.getNextEvent(ev);
                if (ev.getEventType() == UsageEvents.Event.ACTIVITY_RESUMED && ev.getTimeStamp() >= latestTime) {
                    latestTime = ev.getTimeStamp();
                    latestPkg = ev.getPackageName();
                }
            }
            if (latestPkg != null && !latestPkg.isEmpty()) {
                return latestPkg;
            }

            // Fallback: most recently used app (handles staying inside an already-open blocked app)
            List<UsageStats> stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 60000L, now);
            if (stats != null && !stats.isEmpty()) {
                SortedMap<Long, String> map = new TreeMap<Long, String>();
                for (UsageStats s : stats) {
                    if (s.getLastTimeUsed() > 0L) {
                        map.put(s.getLastTimeUsed(), s.getPackageName());
                    }
                }
                if (!map.isEmpty()) {
                    return map.get(map.lastKey());
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    public static String getAppLabel(Context ctx, String pkg) {
        if (pkg == null || pkg.isEmpty()) return "Distracting App";
        try {
            PackageManager pm = ctx.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            CharSequence label = pm.getApplicationLabel(ai);
            if (label != null && label.length() > 0) return label.toString();
        } catch (Exception ignored) {
        }
        int dot = pkg.lastIndexOf('.');
        return dot >= 0 && dot < pkg.length() - 1 ? pkg.substring(dot + 1) : pkg;
    }

    public static String getInstalledAppsJson(Context ctx) {
        List<String[]> items = new ArrayList<String[]>();
        Set<String> seen = new HashSet<String>();
        Set<String> blocked = getBlockedPackages(ctx);
        String self = ctx.getPackageName();

        try {
            PackageManager pm = ctx.getPackageManager();
            Intent main = new Intent(Intent.ACTION_MAIN, null);
            main.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> resolved = pm.queryIntentActivities(main, 0);

            String homePkg = null;
            Intent home = new Intent(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME);
            ResolveInfo homeInfo = pm.resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY);
            if (homeInfo != null && homeInfo.activityInfo != null) {
                homePkg = homeInfo.activityInfo.packageName;
            }

            if (resolved != null) {
                for (ResolveInfo ri : resolved) {
                    if (ri.activityInfo == null) continue;
                    String pkg = ri.activityInfo.packageName;
                    if (pkg == null || pkg.equals(self) || pkg.equals(homePkg) || pkg.equals("com.android.settings")) continue;
                    if (seen.contains(pkg)) continue;
                    seen.add(pkg);
                    CharSequence cs = ri.loadLabel(pm);
                    String name = (cs != null && cs.length() > 0) ? cs.toString() : pkg;
                    items.add(new String[]{pkg, name});
                }
            }
        } catch (Exception ignored) {
        }

        Collections.sort(items, new Comparator<String[]>() {
            @Override
            public int compare(String[] a, String[] b) {
                return a[1].compareToIgnoreCase(b[1]);
            }
        });

        StringBuilder sb = new StringBuilder();
        sb.append("[");
        for (int i = 0; i < items.size(); i++) {
            String[] pair = items.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"pkg\":\"").append(escapeJson(pair[0]))
              .append("\",\"name\":\"").append(escapeJson(pair[1]))
              .append("\",\"blocked\":").append(blocked.contains(pair[0]))
              .append("}");
        }
        sb.append("]");
        return sb.toString();
    }

    public static String getStatusJson(Context ctx) {
        Set<String> blocked = getBlockedPackages(ctx);
        StringBuilder arr = new StringBuilder("[");
        int idx = 0;
        for (String p : blocked) {
            if (idx++ > 0) arr.append(",");
            arr.append("\"").append(escapeJson(p)).append("\"");
        }
        arr.append("]");
        return String.format(Locale.US,
                "{\"enabled\":%b,\"liveNotif\":%b,\"usageAccess\":%b,\"overlayAccess\":%b,\"blocksToday\":%d,\"blocked\":%s}",
                isBlockerEnabled(ctx), isLiveNotifEnabled(ctx), hasUsageAccess(ctx),
                hasOverlayPermission(ctx), getBlocksToday(ctx), arr.toString());
    }

    private static String escapeJson(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", "");
    }
}
