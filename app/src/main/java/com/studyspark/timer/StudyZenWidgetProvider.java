package com.studyspark.timer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class StudyZenWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(StudyWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        int todayMin = prefs.getInt(StudyWidgetProvider.KEY_TODAY_MIN, 0);
        for (int id : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_zen);
            views.setTextViewText(R.id.zen_today, todayMin + "m today");
            Intent intent = new Intent(context, MainActivity.class);
            intent.putExtra(StudyWidgetProvider.EXTRA_QUICK_START, true);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 205, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.zen_btn, pi);
            views.setOnClickPendingIntent(R.id.zen_root, pi);
            appWidgetManager.updateAppWidget(id, views);
        }
    }
}
