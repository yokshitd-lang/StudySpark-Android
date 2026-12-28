package com.studyspark.timer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class StudyHabitWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(StudyWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt(StudyWidgetProvider.KEY_STREAK, 0);
        for (int id : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_habit);
            views.setTextViewText(R.id.habit_streak, "\uD83D\uDD25 " + streak + "d");
            Intent intent = new Intent(context, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 204, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.habit_btn, pi);
            views.setOnClickPendingIntent(R.id.habit_root, pi);
            appWidgetManager.updateAppWidget(id, views);
        }
    }
}
