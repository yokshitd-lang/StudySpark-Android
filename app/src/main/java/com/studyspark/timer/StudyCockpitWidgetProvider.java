package com.studyspark.timer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class StudyCockpitWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(StudyWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt(StudyWidgetProvider.KEY_STREAK, 0);
        int todayMin = prefs.getInt(StudyWidgetProvider.KEY_TODAY_MIN, 0);
        for (int id : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_cockpit);
            views.setTextViewText(R.id.cockpit_today, todayMin + "m");
            views.setTextViewText(R.id.cockpit_streak, "\uD83D\uDD25 " + streak + "d");
            views.setProgressBar(R.id.cockpit_rpm, 60, Math.min(todayMin, 60), false);
            Intent intent = new Intent(context, MainActivity.class);
            intent.putExtra(StudyWidgetProvider.EXTRA_QUICK_START, true);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 201, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.cockpit_btn, pi);
            views.setOnClickPendingIntent(R.id.cockpit_root, pi);
            appWidgetManager.updateAppWidget(id, views);
        }
    }
}
