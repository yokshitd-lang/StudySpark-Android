package com.studyspark.timer;

import android.annotation.TargetApi;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

@TargetApi(Build.VERSION_CODES.N)
public class StudyFocusTileService extends TileService {

    private final Handler tickerHandler = new Handler(Looper.getMainLooper());
    private boolean listening = false;

    private final Runnable ticker = new Runnable() {
        @Override
        public void run() {
            if (!listening) return;
            renderTile();
            if ("live".equals(StudyQuickState.getVisualState(getApplicationContext()))
                    || "sprint".equals(StudyQuickState.getVisualState(getApplicationContext()))
                    || "pit".equals(StudyQuickState.getVisualState(getApplicationContext()))) {
                tickerHandler.postDelayed(this, 1000L);
            }
        }
    };

    @Override
    public void onStartListening() {
        super.onStartListening();
        listening = true;
        renderTile();
        tickerHandler.removeCallbacks(ticker);
        String vs = StudyQuickState.getVisualState(getApplicationContext());
        if ("live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs)) {
            tickerHandler.postDelayed(ticker, 1000L);
        }
    }

    @Override
    public void onStopListening() {
        listening = false;
        tickerHandler.removeCallbacks(ticker);
        super.onStopListening();
    }

    @Override
    public void onClick() {
        super.onClick();
        String vs = StudyQuickState.getVisualState(getApplicationContext());
        if ("live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs)) {
            StudyQuickState.pause(getApplicationContext(), true);
            tickerHandler.removeCallbacks(ticker);
        } else {
            StudyQuickState.startOrResume(getApplicationContext(), true);
            tickerHandler.removeCallbacks(ticker);
            if (listening) tickerHandler.postDelayed(ticker, 1000L);
        }
        renderTile();
    }

    private void renderTile() {
        Tile tile = getQsTile();
        if (tile == null) return;

        SharedPreferences p = StudyQuickState.prefs(this);
        String vs = StudyQuickState.getVisualState(this);
        int rem = StudyQuickState.getRemainingSec(this);
        int targetMin = StudyQuickState.getTargetMinutes(this);
        int cycle = p.getInt(StudyQuickState.KEY_CYCLE, 0) + 1;
        String mode = p.getString(StudyQuickState.KEY_MODE, "pomodoro");
        int pace = StudyQuickState.paceKmh(mode, targetMin);
        String timeStr = "flow".equals(mode) ? ("\u2191 " + StudyQuickState.formatMMSS(rem)) : StudyQuickState.formatMMSS(rem);

        int iconRes;
        String label;
        String subtitle;
        int tileState;

        if ("live".equals(vs)) {
            iconRes = R.drawable.ic_qs_bolt_live;
            label = timeStr;
            subtitle = "LAP " + cycle + " \u2022 " + pace + " km/h";
            tileState = Tile.STATE_ACTIVE;
        } else if ("sprint".equals(vs)) {
            iconRes = R.drawable.ic_qs_flag_sprint;
            label = timeStr;
            subtitle = "FINAL SPRINT";
            tileState = Tile.STATE_ACTIVE;
        } else if ("pit".equals(vs)) {
            iconRes = R.drawable.ic_qs_pit_stop;
            label = timeStr;
            subtitle = "PIT STOP \u2022 Rest";
            tileState = Tile.STATE_ACTIVE;
        } else if ("paused".equals(vs)) {
            iconRes = R.drawable.ic_qs_paused;
            label = "PAUSED";
            subtitle = timeStr + " \u2022 Tap Resume";
            tileState = Tile.STATE_INACTIVE;
        } else {
            iconRes = R.drawable.ic_qs_spark_idle;
            label = "StudySpark";
            subtitle = "Tap \u2022 " + targetMin + "m Ready";
            tileState = Tile.STATE_INACTIVE;
        }

        tile.setIcon(Icon.createWithResource(this, iconRes));
        tile.setLabel(label);
        tile.setState(tileState);
        if (Build.VERSION.SDK_INT >= 29) {
            tile.setSubtitle(subtitle);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            tile.setStateDescription(subtitle);
        }
        tile.updateTile();
    }
}
