package com.studyspark.timer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class StudyWidgetProvider extends AppWidgetProvider {
    public static final String PREFS_NAME = "studyspark_widget_prefs";
    public static final String KEY_STREAK = "streak";
    public static final String KEY_TODAY_MIN = "today_minutes";
    public static final String EXTRA_QUICK_START = "quick_start_focus";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context, int streak, int todayMinutes) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putInt(KEY_STREAK, Math.max(0, streak))
                .putInt(KEY_TODAY_MIN, Math.max(0, todayMinutes))
                .apply();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, StudyWidgetProvider.class));
        for (int id : ids) {
            updateAppWidget(context, manager, id);
        }
        int[] cockpitIds = manager.getAppWidgetIds(new ComponentName(context, StudyCockpitWidgetProvider.class));
        if (cockpitIds.length > 0) new StudyCockpitWidgetProvider().onUpdate(context, manager, cockpitIds);
        int[] habitIds = manager.getAppWidgetIds(new ComponentName(context, StudyHabitWidgetProvider.class));
        if (habitIds.length > 0) new StudyHabitWidgetProvider().onUpdate(context, manager, habitIds);
        int[] zenIds = manager.getAppWidgetIds(new ComponentName(context, StudyZenWidgetProvider.class));
        if (zenIds.length > 0) new StudyZenWidgetProvider().onUpdate(context, manager, zenIds);
    }

    private static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt(KEY_STREAK, 0);
        int todayMin = prefs.getInt(KEY_TODAY_MIN, 0);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_studyspark);
        views.setTextViewText(R.id.widget_streak, "\uD83D\uDD25 " + streak + "d streak");
        views.setTextViewText(R.id.widget_today, todayMin + "m focused");
        views.setTextViewText(R.id.widget_goal, Math.min(todayMin, 60) + " / 60m");
        views.setProgressBar(R.id.widget_progress, 60, Math.min(todayMin, 60), false);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.putExtra(EXTRA_QUICK_START, true);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                context,
                101,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_start_btn, pi);
        views.setOnClickPendingIntent(R.id.widget_root, pi);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
