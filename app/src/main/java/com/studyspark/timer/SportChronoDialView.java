package com.studyspark.timer;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;

import java.io.InputStream;

public class SportChronoDialView extends View {

    public interface OnMinutesChangedListener {
        void onMinutesChanged(int minutes);
    }

    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint tickMajorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint tickMinorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint tickActivePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint haloPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint arrowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint arrowStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint modePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint timePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint pacePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint carPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final RectF arcRect = new RectF();
    private final RectF carDstRect = new RectF();
    private final Path arrowPath = new Path();

    private Bitmap porscheBitmap;
    private int minutes = 40;
    private int displaySec = 40 * 60;
    private String modeTag = "DEEP WORK";
    private String subLabel = "248 km/h pace";
    private int accentColor = Color.parseColor("#EF4444");
    private boolean interactive = true;
    private OnMinutesChangedListener listener;

    public SportChronoDialView(Context context) {
        super(context);
        float d = context.getResources().getDisplayMetrics().density;

        try {
            InputStream is = context.getAssets().open("assets/images/cars/porsche-911-red.png");
            porscheBitmap = BitmapFactory.decodeStream(is);
            is.close();
        } catch (Exception ignored) {
            porscheBitmap = null;
        }

        trackPaint.setStyle(Paint.Style.STROKE);
        trackPaint.setStrokeWidth(5f * d);
        trackPaint.setColor(Color.parseColor("#1E1E24"));

        arcPaint.setStyle(Paint.Style.STROKE);
        arcPaint.setStrokeWidth(5.5f * d);
        arcPaint.setStrokeCap(Paint.Cap.ROUND);
        arcPaint.setColor(accentColor);

        tickMajorPaint.setStyle(Paint.Style.STROKE);
        tickMajorPaint.setStrokeWidth(2.2f * d);
        tickMajorPaint.setStrokeCap(Paint.Cap.ROUND);
        tickMajorPaint.setColor(Color.parseColor("#6B7280"));

        tickMinorPaint.setStyle(Paint.Style.STROKE);
        tickMinorPaint.setStrokeWidth(1.1f * d);
        tickMinorPaint.setStrokeCap(Paint.Cap.ROUND);
        tickMinorPaint.setColor(Color.parseColor("#2A2A32"));

        tickActivePaint.setStyle(Paint.Style.STROKE);
        tickActivePaint.setStrokeWidth(1.7f * d);
        tickActivePaint.setStrokeCap(Paint.Cap.ROUND);
        tickActivePaint.setColor(Color.parseColor("#991B1B"));

        haloPaint.setStyle(Paint.Style.FILL);
        haloPaint.setColor(Color.argb(65, 239, 68, 68));

        arrowPaint.setStyle(Paint.Style.FILL);
        arrowPaint.setColor(Color.parseColor("#EF4444"));

        arrowStrokePaint.setStyle(Paint.Style.STROKE);
        arrowStrokePaint.setStrokeWidth(1.1f * d);
        arrowStrokePaint.setColor(Color.parseColor("#FAFAFA"));

        modePaint.setTextAlign(Paint.Align.CENTER);
        modePaint.setTextSize(11f * d);
        modePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        modePaint.setLetterSpacing(0.14f);
        modePaint.setColor(accentColor);

        timePaint.setTextAlign(Paint.Align.CENTER);
        timePaint.setTextSize(44f * d);
        timePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        timePaint.setColor(Color.parseColor("#FAFAFA"));
        timePaint.setFontFeatureSettings("tnum");

        pacePaint.setTextAlign(Paint.Align.CENTER);
        pacePaint.setTextSize(12f * d);
        pacePaint.setColor(Color.parseColor("#71717A"));
    }

    public void setListener(OnMinutesChangedListener l) {
        this.listener = l;
    }

    public void updateDisplay(int targetMinutes, int showSec, String tag, String sub, int color, boolean allowDrag) {
        this.minutes = Math.max(1, Math.min(120, targetMinutes));
        this.displaySec = Math.max(0, showSec);
        this.modeTag = tag;
        this.subLabel = sub;
        this.accentColor = color;
        this.interactive = allowDrag;
        arcPaint.setColor(color);
        modePaint.setColor(color);
        invalidate();
    }

    public int getMinutes() {
        return minutes;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float d = getResources().getDisplayMetrics().density;
        float cx = getWidth() / 2f;
        float cy = getHeight() / 2f;
        float radius = Math.min(cx, cy) - (26f * d);
        if (radius <= 0) return;

        float frac = Math.max(0.008f, Math.min(1f, (interactive ? (minutes / 120f) : (displaySec / Math.max(60f, minutes * 60f)))));
        float sweep = frac * 360f;

        // 60 fine precision bezel ticks (major every 5th = 10 min intervals)
        for (int i = 0; i < 60; i++) {
            double ang = (i / 60.0) * Math.PI * 2.0 - Math.PI / 2.0;
            boolean major = (i % 5 == 0);
            float r1 = radius - (major ? 16f * d : 12.5f * d);
            float r2 = radius - (7f * d);
            float tickDeg = i * 6f;
            Paint p = tickDeg <= sweep ? tickActivePaint : (major ? tickMajorPaint : tickMinorPaint);
            canvas.drawLine(
                    cx + (float) Math.cos(ang) * r1,
                    cy + (float) Math.sin(ang) * r1,
                    cx + (float) Math.cos(ang) * r2,
                    cy + (float) Math.sin(ang) * r2,
                    p
            );
        }

        // Base track + sweeping progress arc
        arcRect.set(cx - radius, cy - radius, cx + radius, cy + radius);
        canvas.drawOval(arcRect, trackPaint);
        canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);

        // Exact marker coordinate
        double thumbRad = Math.toRadians(-90f + sweep);
        float tx = cx + (float) Math.cos(thumbRad) * radius;
        float ty = cy + (float) Math.sin(thumbRad) * radius;

        // Subtle red glow halo beneath Porsche 911
        canvas.drawCircle(tx, ty, 20f * d, haloPaint);

        // Small crisp RED precision arrow pointing inward straight onto the exact tick mark
        canvas.save();
        canvas.translate(tx, ty);
        canvas.rotate(sweep); // local -Y points outward, +Y points straight inward toward center tick!
        arrowPath.reset();
        arrowPath.moveTo(0f, 20f * d);          // crisp tip aiming right at tick mark
        arrowPath.lineTo(-5.2f * d, 10.5f * d);
        arrowPath.lineTo(5.2f * d, 10.5f * d);
        arrowPath.close();
        canvas.drawPath(arrowPath, arrowPaint);
        canvas.drawPath(arrowPath, arrowStrokePaint);
        canvas.restore();

        // Red Porsche 911 riding tangent along the dial ring (headlights lead clockwise)
        if (porscheBitmap != null) {
            float carSize = 44f * d;
            canvas.save();
            canvas.translate(tx, ty);
            // porsche-911-red.png nose points down (+90°); tangent clockwise = sweep - 90°
            canvas.rotate(sweep - 90f);
            carDstRect.set(-carSize / 2f, -carSize / 2f, carSize / 2f, carSize / 2f);
            canvas.drawBitmap(porscheBitmap, null, carDstRect, carPaint);
            canvas.restore();
        } else {
            canvas.drawCircle(tx, ty, 8f * d, arrowPaint);
        }

        // Center crisp readout
        canvas.drawText(modeTag, cx, cy - 26f * d, modePaint);
        canvas.drawText(StudyQuickState.formatMMSS(displaySec), cx, cy + 16f * d, timePaint);
        canvas.drawText(subLabel, cx, cy + 39f * d, pacePaint);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        if (!interactive) return false;
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_MOVE) {
            if (getParent() != null) getParent().requestDisallowInterceptTouchEvent(true);
            float dx = event.getX() - (getWidth() / 2f);
            float dy = event.getY() - (getHeight() / 2f);
            double deg = Math.toDegrees(Math.atan2(dy, dx)) + 90.0;
            if (deg < 0) deg += 360.0;
            // Accurate 1-minute precision snapping (1m..120m)
            int snapped = Math.round((float) (deg / 360.0) * 120f);
            if (snapped <= 0) snapped = 120;
            snapped = Math.max(1, Math.min(120, snapped));
            if (snapped != minutes) {
                minutes = snapped;
                displaySec = snapped * 60;
                performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                if (listener != null) listener.onMinutesChanged(snapped);
                invalidate();
            }
            return true;
        }
        return super.onTouchEvent(event);
    }
}
