package com.studyspark.timer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class StudyMusicWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_music);
            PendingIntent prevPi = PendingIntent.getBroadcast(context, 301, new Intent(context, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_PREV), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            PendingIntent playPi = PendingIntent.getBroadcast(context, 302, new Intent(context, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_PLAY_PAUSE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            PendingIntent nextPi = PendingIntent.getBroadcast(context, 303, new Intent(context, StudyMediaReceiver.class).setAction(StudyMediaReceiver.ACTION_NEXT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.music_prev_btn, prevPi);
            views.setOnClickPendingIntent(R.id.music_play_btn, playPi);
            views.setOnClickPendingIntent(R.id.music_next_btn, nextPi);
            appWidgetManager.updateAppWidget(id, views);
        }
    }
}
