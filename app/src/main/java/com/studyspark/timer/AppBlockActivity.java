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
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class AppBlockActivity extends Activity {

    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView timerText;
    private TextView appLabelText;
    private TextView blockedCountText;
    private String blockedPkg;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            String vs = StudyQuickState.getVisualState(AppBlockActivity.this);
            if (!"live".equals(vs) && !"sprint".equals(vs)) {
                finish();
                return;
            }
            int rem = StudyQuickState.getRemainingSec(AppBlockActivity.this);
            String mode = StudyQuickState.prefs(AppBlockActivity.this).getString(StudyQuickState.KEY_MODE, "pomodoro");
            timerText.setText("flow".equals(mode) ? ("\u2191 " + StudyQuickState.formatMMSS(rem)) : StudyQuickState.formatMMSS(rem));
            blockedCountText.setText("\uD83D\uDEE1\uFE0F  " + AppBlockerManager.getBlocksToday(AppBlockActivity.this) + " distractions blocked today");
            handler.postDelayed(this, 1000L);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        blockedPkg = getIntent() != null ? getIntent().getStringExtra(AppBlockerManager.EXTRA_BLOCKED_PKG) : null;
        float d = getResources().getDisplayMetrics().density;

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#050506"));
        int pad = Math.round(24 * d);
        root.setPadding(pad, pad, pad, pad);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        int cp = Math.round(26 * d);
        card.setPadding(cp, cp, cp, cp);

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#0A0A0C"));
        cardBg.setCornerRadius(28 * d);
        cardBg.setStroke(Math.max(1, Math.round(1.5f * d)), Color.parseColor("#EF4444"));
        card.setBackground(cardBg);

        TextView badge = new TextView(this);
        badge.setText("DISTRACTION BLOCKED");
        badge.setTextColor(Color.parseColor("#FCA5A5"));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        badge.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        badge.setLetterSpacing(0.14f);
        GradientDrawable badgeBg = new GradientDrawable();
        badgeBg.setColor(Color.parseColor("#141418"));
        badgeBg.setCornerRadius(999 * d);
        badgeBg.setStroke(Math.max(1, Math.round(1f * d)), Color.parseColor("#EF4444"));
        badge.setBackground(badgeBg);
        badge.setPadding(Math.round(14 * d), Math.round(6 * d), Math.round(14 * d), Math.round(6 * d));
        card.addView(badge);

        TextView lockIcon = new TextView(this);
        lockIcon.setText("\uD83D\uDEAB");
        lockIcon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 44);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        iconLp.topMargin = Math.round(18 * d);
        lockIcon.setLayoutParams(iconLp);
        card.addView(lockIcon);

        appLabelText = new TextView(this);
        appLabelText.setText(AppBlockerManager.getAppLabel(this, blockedPkg) + " is locked");
        appLabelText.setTextColor(Color.parseColor("#FAFAFA"));
        appLabelText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        appLabelText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        appLabelText.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        titleLp.topMargin = Math.round(10 * d);
        appLabelText.setLayoutParams(titleLp);
        card.addView(appLabelText);

        TextView sub = new TextView(this);
        sub.setText("Stay locked in until your focus lap finishes.");
        sub.setTextColor(Color.parseColor("#A1A1AA"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        sub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = Math.round(6 * d);
        sub.setLayoutParams(subLp);
        card.addView(sub);

        timerText = new TextView(this);
        timerText.setText("--:--");
        timerText.setTextColor(Color.parseColor("#EF4444"));
        timerText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 48);
        timerText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        timerText.setFontFeatureSettings("tnum");
        LinearLayout.LayoutParams tmLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tmLp.topMargin = Math.round(18 * d);
        timerText.setLayoutParams(tmLp);
        card.addView(timerText);

        blockedCountText = new TextView(this);
        blockedCountText.setTextColor(Color.parseColor("#71717A"));
        blockedCountText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        LinearLayout.LayoutParams bcLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bcLp.topMargin = Math.round(6 * d);
        bcLp.bottomMargin = Math.round(22 * d);
        blockedCountText.setLayoutParams(bcLp);
        card.addView(blockedCountText);

        // Primary CTA: Return to StudySpark
        Button returnBtn = new Button(this);
        returnBtn.setAllCaps(false);
        returnBtn.setText("Return to StudySpark");
        returnBtn.setTextColor(Color.WHITE);
        returnBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        returnBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        GradientDrawable redBg = new GradientDrawable();
        redBg.setColor(Color.parseColor("#EF4444"));
        redBg.setCornerRadius(999 * d);
        returnBtn.setBackground(redBg);
        returnBtn.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.round(48 * d)));
        returnBtn.setOnClickListener(v -> {
            Intent open = new Intent(AppBlockActivity.this, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(open);
            finish();
        });
        card.addView(returnBtn);

        // Secondary: Go Home
        Button homeBtn = new Button(this);
        homeBtn.setAllCaps(false);
        homeBtn.setText("Go Home");
        homeBtn.setTextColor(Color.parseColor("#F4F4F5"));
        homeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        homeBtn.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        GradientDrawable secBg = new GradientDrawable();
        secBg.setColor(Color.parseColor("#141418"));
        secBg.setCornerRadius(999 * d);
        secBg.setStroke(Math.max(1, Math.round(1f * d)), Color.parseColor("#27272A"));
        homeBtn.setBackground(secBg);
        LinearLayout.LayoutParams homeLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.round(44 * d));
        homeLp.topMargin = Math.round(10 * d);
        homeBtn.setLayoutParams(homeLp);
        homeBtn.setOnClickListener(v -> goHome());
        card.addView(homeBtn);

        // Escape link: Pause session
        TextView pauseLink = new TextView(this);
        pauseLink.setText("Pause lap & unlock apps");
        pauseLink.setTextColor(Color.parseColor("#71717A"));
        pauseLink.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        pauseLink.setPadding(Math.round(12 * d), Math.round(14 * d), Math.round(12 * d), Math.round(4 * d));
        pauseLink.setOnClickListener(v -> {
            StudyQuickState.pause(AppBlockActivity.this, true);
            finish();
        });
        card.addView(pauseLink);

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        root.addView(card, lp);
        setContentView(root);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null) {
            blockedPkg = intent.getStringExtra(AppBlockerManager.EXTRA_BLOCKED_PKG);
            if (appLabelText != null) {
                appLabelText.setText(AppBlockerManager.getAppLabel(this, blockedPkg) + " is locked");
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        handler.removeCallbacks(tick);
        handler.post(tick);
    }

    @Override
    protected void onPause() {
        handler.removeCallbacks(tick);
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        goHome();
    }

    private void goHome() {
        Intent home = new Intent(Intent.ACTION_MAIN);
        home.addCategory(Intent.CATEGORY_HOME);
        home.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(home);
        finish();
    }
}
