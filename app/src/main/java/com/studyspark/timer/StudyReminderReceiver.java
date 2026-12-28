package com.studyspark.timer;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import java.util.Calendar;

public class StudyReminderReceiver extends BroadcastReceiver {

    public static final String CHANNEL_TIMER = "studyspark_timer";
    public static final String CHANNEL_REMINDERS = "studyspark_reminders";

    public static final int REQ_TIMER = 1001;
    public static final int REQ_DAILY = 1002;
    public static final int REQ_INACTIVITY = 1003;

    public static final String EXTRA_TYPE = "type";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_HOUR = "hour";
    public static final String EXTRA_MINUTE = "minute";

    public static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel timerCh = new NotificationChannel(
                CHANNEL_TIMER,
                "Focus Timer Alerts",
                NotificationManager.IMPORTANCE_HIGH
        );
        timerCh.setDescription("Notifies you when a focus session or break finishes.");
        timerCh.enableVibration(true);
        nm.createNotificationChannel(timerCh);

        NotificationChannel remCh = new NotificationChannel(
                CHANNEL_REMINDERS,
                "Study Reminders",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        remCh.setDescription("Daily study reminders and 3-day car engine alerts.");
        remCh.enableVibration(true);
        nm.createNotificationChannel(remCh);
    }

    public static void show(Context context, int id, String channelId, String title, String body) {
        ensureChannels(context);
        if (Build.VERSION.SDK_INT >= 33) {
            if (context.checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentPi = PendingIntent.getActivity(context, id, openIntent, piFlags);

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(context, channelId);
        } else {
            builder = new Notification.Builder(context);
            builder.setPriority(CHANNEL_TIMER.equals(channelId) ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
            builder.setDefaults(Notification.DEFAULT_ALL);
        }

        builder.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title != null && !title.isEmpty() ? title : "StudySpark")
                .setContentText(body != null ? body : "")
                .setStyle(new Notification.BigTextStyle().bigText(body != null ? body : ""))
                .setContentIntent(contentPi)
                .setAutoCancel(true);

        try {
            nm.notify(id, builder.build());
        } catch (SecurityException ignored) {
        }
    }

    public static void scheduleAlarm(Context context, int requestCode, long triggerAtMs,
                                     String type, String title, String body, int hour, int minute) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, StudyReminderReceiver.class);
        intent.putExtra(EXTRA_TYPE, type);
        intent.putExtra(EXTRA_TITLE, title);
        intent.putExtra(EXTRA_BODY, body);
        intent.putExtra(EXTRA_HOUR, hour);
        intent.putExtra(EXTRA_MINUTE, minute);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(context, requestCode, intent, flags);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && "timer".equals(type)) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
        } catch (SecurityException ignored) {
        }
    }

    public static void cancelAlarm(Context context, int requestCode) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, StudyReminderReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(context, requestCode, intent, flags);
        am.cancel(pi);
    }

    public static void scheduleDaily(Context context, int hour, int minute) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, Math.max(0, Math.min(23, hour)));
        cal.set(Calendar.MINUTE, Math.max(0, Math.min(59, minute)));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }
        scheduleAlarm(
                context,
                REQ_DAILY,
                cal.getTimeInMillis(),
                "daily",
                "Time to Spark Your Focus",
                "Your car is warmed up on the starting grid. Ready for today's study session?",
                hour,
                minute
        );
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String type = intent.getStringExtra(EXTRA_TYPE);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);

        if ("timer".equals(type)) {
            show(context, REQ_TIMER, CHANNEL_TIMER, title, body);
        } else if ("daily".equals(type)) {
            show(context, REQ_DAILY, CHANNEL_REMINDERS, title, body);
            int hour = intent.getIntExtra(EXTRA_HOUR, 19);
            int minute = intent.getIntExtra(EXTRA_MINUTE, 0);
            scheduleDaily(context, hour, minute);
        } else if ("inactivity".equals(type)) {
            show(context, REQ_INACTIVITY, CHANNEL_REMINDERS, title, body);
        } else {
            show(context, (int) (System.currentTimeMillis() & 0x7FFF), CHANNEL_REMINDERS, title, body);
        }
    }
}
