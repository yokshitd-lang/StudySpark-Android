package com.studyspark.timer;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class TileDialActivity extends Activity {

    private final Handler handler = new Handler(Looper.getMainLooper());
    private SportChronoDialView dialView;
    private Button gammaBtn;
    private Button igniteBtn;
    private TextView hintTxt;
    private int selectedMinutes = 25;

    private final Runnable uiTick = new Runnable() {
        @Override
        public void run() {
            refreshUi();
            String vs = StudyQuickState.getVisualState(TileDialActivity.this);
            if ("live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs)) {
                handler.postDelayed(this, 1000L);
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        selectedMinutes = StudyQuickState.getTargetMinutes(this);
        float d = getResources().getDisplayMetrics().density;

        FrameLayout backdrop = new FrameLayout(this);
        backdrop.setBackgroundColor(Color.parseColor("#B8050506"));
        backdrop.setOnClickListener(v -> finish());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        int padH = Math.round(22 * d);
        int padV = Math.round(20 * d);
        card.setPadding(padH, padV, padH, padV);
        card.setOnClickListener(v -> { /* swallow tap inside card */ });

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#050506"));
        cardBg.setCornerRadius(32 * d);
        cardBg.setStroke(Math.max(1, Math.round(1.5f * d)), Color.parseColor("#27272A"));
        card.setBackground(cardBg);

        // Header row
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams headerLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        headerLp.bottomMargin = Math.round(6 * d);
        header.setLayoutParams(headerLp);

        TextView title = new TextView(this);
        title.setText("CHRONO DIAL");
        title.setTextColor(Color.parseColor("#A1A1AA"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        title.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        title.setLetterSpacing(0.14f);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(title);

        hintTxt = new TextView(this);
        hintTxt.setText("DRAG PORSCHE 911");
        hintTxt.setTextColor(Color.parseColor("#71717A"));
        hintTxt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        hintTxt.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        hintTxt.setLetterSpacing(0.06f);
        header.addView(hintTxt);
        card.addView(header);

        // Dial
        dialView = new SportChronoDialView(this);
        int dialSize = Math.round(256 * d);
        LinearLayout.LayoutParams dialLp = new LinearLayout.LayoutParams(dialSize, dialSize);
        dialLp.topMargin = Math.round(2 * d);
        dialLp.bottomMargin = Math.round(12 * d);
        dialView.setLayoutParams(dialLp);
        dialView.setListener(mins -> {
            selectedMinutes = mins;
            StudyQuickState.setDurationMinutes(TileDialActivity.this, mins, true);
            refreshUi();
        });
        card.addView(dialView);

        // Controls row: [-1m] [40Hz] [IGNITE 40M] [+1m]
        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.CENTER_VERTICAL);
        btnRow.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        GradientDrawable nudgeBg = new GradientDrawable();
        nudgeBg.setColor(Color.parseColor("#141418"));
        nudgeBg.setCornerRadius(999 * d);
        nudgeBg.setStroke(Math.max(1, Math.round(1.1f * d)), Color.parseColor("#2E2E36"));

        Button minusBtn = new Button(this);
        minusBtn.setAllCaps(false);
        minusBtn.setText("\u22121m");
        minusBtn.setTextColor(Color.parseColor("#E4E4E7"));
        minusBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        minusBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        minusBtn.setBackground(nudgeBg);
        minusBtn.setPadding(Math.round(10 * d), 0, Math.round(10 * d), 0);
        LinearLayout.LayoutParams mLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, Math.round(44 * d));
        mLp.rightMargin = Math.round(6 * d);
        minusBtn.setLayoutParams(mLp);
        minusBtn.setOnClickListener(v -> {
            selectedMinutes = Math.max(1, selectedMinutes - 1);
            StudyQuickState.setDurationMinutes(TileDialActivity.this, selectedMinutes, true);
            refreshUi();
        });
        btnRow.addView(minusBtn);

        gammaBtn = new Button(this);
        gammaBtn.setAllCaps(false);
        gammaBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        gammaBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        LinearLayout.LayoutParams gLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, Math.round(44 * d));
        gLp.rightMargin = Math.round(6 * d);
        gammaBtn.setPadding(Math.round(11 * d), 0, Math.round(11 * d), 0);
        gammaBtn.setLayoutParams(gLp);
        gammaBtn.setOnClickListener(v -> {
            boolean next = !StudyQuickState.isGammaOn(TileDialActivity.this);
            StudyQuickState.setGammaOn(TileDialActivity.this, next, true);
            refreshUi();
        });
        btnRow.addView(gammaBtn);

        igniteBtn = new Button(this);
        igniteBtn.setAllCaps(false);
        igniteBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        igniteBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        igniteBtn.setLetterSpacing(0.06f);
        igniteBtn.setTextColor(Color.WHITE);
        igniteBtn.setLayoutParams(new LinearLayout.LayoutParams(0, Math.round(44 * d), 1f));
        igniteBtn.setOnClickListener(v -> {
            String vs = StudyQuickState.getVisualState(TileDialActivity.this);
            if ("live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs)) {
                StudyQuickState.pause(TileDialActivity.this, true);
                handler.removeCallbacks(uiTick);
            } else {
                if ("idle".equals(vs)) {
                    StudyQuickState.setDurationMinutes(TileDialActivity.this, selectedMinutes, false);
                }
                StudyQuickState.startOrResume(TileDialActivity.this, true);
                handler.removeCallbacks(uiTick);
                handler.postDelayed(uiTick, 1000L);
            }
            refreshUi();
        });
        btnRow.addView(igniteBtn);

        GradientDrawable nudgeBg2 = new GradientDrawable();
        nudgeBg2.setColor(Color.parseColor("#141418"));
        nudgeBg2.setCornerRadius(999 * d);
        nudgeBg2.setStroke(Math.max(1, Math.round(1.1f * d)), Color.parseColor("#2E2E36"));

        Button plusBtn = new Button(this);
        plusBtn.setAllCaps(false);
        plusBtn.setText("+1m");
        plusBtn.setTextColor(Color.parseColor("#E4E4E7"));
        plusBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        plusBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        plusBtn.setBackground(nudgeBg2);
        plusBtn.setPadding(Math.round(10 * d), 0, Math.round(10 * d), 0);
        LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, Math.round(44 * d));
        pLp.leftMargin = Math.round(6 * d);
        plusBtn.setLayoutParams(pLp);
        plusBtn.setOnClickListener(v -> {
            selectedMinutes = Math.min(120, selectedMinutes + 1);
            StudyQuickState.setDurationMinutes(TileDialActivity.this, selectedMinutes, true);
            refreshUi();
        });
        btnRow.addView(plusBtn);
        card.addView(btnRow);

        // Subtle footer link row
        LinearLayout foot = new LinearLayout(this);
        foot.setOrientation(LinearLayout.HORIZONTAL);
        foot.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams footLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        footLp.topMargin = Math.round(14 * d);
        foot.setLayoutParams(footLp);

        TextView openApp = new TextView(this);
        openApp.setText("Open Full Cockpit \u2197");
        openApp.setTextColor(Color.parseColor("#A1A1AA"));
        openApp.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        openApp.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        openApp.setPadding(Math.round(14 * d), Math.round(6 * d), Math.round(14 * d), Math.round(6 * d));
        openApp.setOnClickListener(v -> {
            Intent open = new Intent(TileDialActivity.this, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            if (StudyQuickState.isGammaOn(TileDialActivity.this)) {
                open.putExtra(StudyQuickState.EXTRA_OPEN_GAMMA, true);
            }
            startActivity(open);
            finish();
        });
        foot.addView(openApp);
        card.addView(foot);

        int maxW = Math.min(getResources().getDisplayMetrics().widthPixels - Math.round(32 * d), Math.round(360 * d));
        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(maxW, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        backdrop.addView(card, cardLp);
        setContentView(backdrop);

        refreshUi();
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshUi();
        String vs = StudyQuickState.getVisualState(this);
        if ("live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs)) {
            handler.removeCallbacks(uiTick);
            handler.postDelayed(uiTick, 1000L);
        }
    }

    @Override
    protected void onPause() {
        handler.removeCallbacks(uiTick);
        super.onPause();
    }

    private void refreshUi() {
        float d = getResources().getDisplayMetrics().density;
        String vs = StudyQuickState.getVisualState(this);
        boolean isRunning = "live".equals(vs) || "sprint".equals(vs) || "pit".equals(vs);
        int rem = StudyQuickState.getRemainingSec(this);
        int target = StudyQuickState.getTargetMinutes(this);
        if (!isRunning && "idle".equals(vs)) {
            selectedMinutes = target;
        }
        String mode = StudyQuickState.deriveModeForMinutes(selectedMinutes);
        String tag = "pit".equals(vs) ? "PIT STOP" : ("sprint".equals(vs) ? "FINAL SPRINT" : StudyQuickState.modeTag(mode, selectedMinutes));
        int color = "pit".equals(vs) ? Color.parseColor("#10B981")
                : ("sprint".equals(vs) ? Color.parseColor("#F97316")
                : ("paused".equals(vs) ? Color.parseColor("#71717A") : Color.parseColor("#EF4444")));
        String sub = "pit".equals(vs) ? "Recover & breathe" : (StudyQuickState.paceKmh(mode, selectedMinutes) + " km/h pace");

        dialView.updateDisplay(
                isRunning ? Math.max(target, selectedMinutes) : selectedMinutes,
                isRunning || "paused".equals(vs) ? rem : selectedMinutes * 60,
                tag,
                sub,
                color,
                !isRunning
        );
        hintTxt.setText(isRunning ? "LAP LIVE" : "DRAG PORSCHE 911");

        boolean gamma = StudyQuickState.isGammaOn(this);
        GradientDrawable gBg = new GradientDrawable();
        gBg.setColor(Color.parseColor("#141418"));
        gBg.setCornerRadius(999 * d);
        gBg.setStroke(Math.max(1, Math.round(1.2f * d)), gamma ? Color.parseColor("#EF4444") : Color.parseColor("#2E2E36"));
        gammaBtn.setBackground(gBg);
        gammaBtn.setText(gamma ? "40Hz ON" : "40Hz OFF");
        gammaBtn.setTextColor(gamma ? Color.parseColor("#FCA5A5") : Color.parseColor("#71717A"));

        GradientDrawable igBg = new GradientDrawable();
        igBg.setColor(isRunning ? Color.parseColor("#27272A") : color);
        igBg.setCornerRadius(999 * d);
        igniteBtn.setBackground(igBg);
        igniteBtn.setText(isRunning ? "PAUSE LAP" : ("paused".equals(vs) ? "RESUME LAP" : "IGNITE " + selectedMinutes + "M"));
    }
}
