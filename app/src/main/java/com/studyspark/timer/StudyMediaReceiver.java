package com.studyspark.timer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class StudyMediaReceiver extends BroadcastReceiver {
    public static final String ACTION_PREV = "com.studyspark.timer.MEDIA_PREV";
    public static final String ACTION_PLAY_PAUSE = "com.studyspark.timer.MEDIA_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.studyspark.timer.MEDIA_NEXT";
    public static final String INTERNAL_BROADCAST = "com.studyspark.timer.INTERNAL_MEDIA_ACTION";
    public static final String EXTRA_ACTION = "media_action";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        String jsAction = null;
        if (ACTION_PREV.equals(action)) jsAction = "prev";
        else if (ACTION_PLAY_PAUSE.equals(action)) jsAction = "play_pause";
        else if (ACTION_NEXT.equals(action)) jsAction = "next";

        if (jsAction != null) {
            Intent internal = new Intent(INTERNAL_BROADCAST);
            internal.setPackage(context.getPackageName());
            internal.putExtra(EXTRA_ACTION, jsAction);
            context.sendBroadcast(internal);
        }
    }
}
