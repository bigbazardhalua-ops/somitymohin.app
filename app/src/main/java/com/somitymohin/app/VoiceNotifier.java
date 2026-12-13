package com.somitymohin.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Calendar;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

public class VoiceNotifier {
    public static final String PREF_VOICE_ENABLED = "voice_notif_enabled";
    private static final AtomicBoolean isSpeaking = new AtomicBoolean(false);

    public static boolean isQuietHours() {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return hour >= 0 && hour < 6;
    }

    public static boolean isEnabled(Context ctx) {
        if (ctx == null) return false;
        SharedPreferences sp = ctx.getApplicationContext().getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        return sp.getBoolean(PREF_VOICE_ENABLED, true);
    }

    public static void speakOnce(Context ctx, final String text) {
        speakInternal(ctx, text, false);
    }

    public static void speakTest(Context ctx, final String text) {
        speakInternal(ctx, text, true);
    }

    private static void speakInternal(Context ctx, final String text, boolean isTestMode) {
        if (ctx == null || text == null || text.trim().isEmpty()) return;
        if (!isTestMode && (isQuietHours() || !isEnabled(ctx))) return;

        final Context appCtx = ctx.getApplicationContext();
        if (!isTestMode) {
            try {
                AudioManager am = (AudioManager) appCtx.getSystemService(Context.AUDIO_SERVICE);
                if (am != null && am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) return;
            } catch (Exception ignored) {}
        }

        if (!isSpeaking.compareAndSet(false, true)) return;

        final Handler mainHandler = new Handler(Looper.getMainLooper());
        mainHandler.post(() -> {
            final TextToSpeech[] holder = new TextToSpeech[1];
            final Runnable cleanup = () -> {
                try {
                    if (holder[0] != null) {
                        holder[0].stop();
                        holder[0].shutdown();
                        holder[0] = null;
                    }
                } catch (Exception ignored) {
                } finally {
                    isSpeaking.set(false);
                }
            };
            mainHandler.postDelayed(cleanup, 14000);

            try {
                holder[0] = new TextToSpeech(appCtx, status -> {
                    if (status == TextToSpeech.SUCCESS && holder[0] != null) {
                        try {
                            int res = holder[0].setLanguage(new Locale("bn", "BD"));
                            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                                holder[0].setLanguage(new Locale("bn"));
                            }
                            holder[0].setSpeechRate(0.95f);
                            holder[0].setOnUtteranceProgressListener(new UtteranceProgressListener() {
                                @Override public void onStart(String utteranceId) {}
                                @Override public void onDone(String utteranceId) { mainHandler.post(cleanup); }
                                @Override public void onError(String utteranceId) { mainHandler.post(cleanup); }
                            });
                            holder[0].speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, "fs_voice_" + System.currentTimeMillis());
                        } catch (Exception e) {
                            mainHandler.post(cleanup);
                        }
                    } else {
                        mainHandler.post(cleanup);
                    }
                });
            } catch (Exception e) {
                mainHandler.post(cleanup);
            }
        });
    }
}
