package com.somitymohin.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Calendar;
import java.util.Iterator;

public class BootSyncWorker extends Worker {
    private static final String DEFAULT_API_URL = BuildConfig.DEFAULT_API_URL;

    public BootSyncWorker(@NonNull Context ctx, @NonNull WorkerParameters params) {
        super(ctx, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        if (!"com.somitymohin.app".equals(getApplicationContext().getPackageName())) return Result.failure();
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (hour >= 0 && hour < 6) return Result.success();

        SharedPreferences sp = getApplicationContext().getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        String apiUrl = sp.getString("api_url", DEFAULT_API_URL);
        if (apiUrl == null || apiUrl.trim().isEmpty()) apiUrl = DEFAULT_API_URL;
        String idsCsv = sp.getString("somity_ids", "");
        if (apiUrl.isEmpty() || idsCsv.isEmpty()) return Result.success();

        try {
            String fullUrl = apiUrl + (apiUrl.contains("?") ? "&" : "?") + "a=ping&ids=" + URLEncoder.encode(idsCsv, "UTF-8");
            String body = fetchGetWithRedirects(fullUrl, 5);
            if (body == null) return Result.retry();

            JSONObject json = new JSONObject(body);
            if (!json.optBoolean("ok", false)) return Result.success();
            JSONObject pings = json.optJSONObject("pings");
            if (pings == null) return Result.success();

            String myUserId = sp.getString("user_id", "");
            int newAlerts = 0;
            Iterator<String> keys = pings.keys();
            while (keys.hasNext()) {
                String somityId = keys.next();
                JSONObject ev = pings.optJSONObject(somityId);
                if (ev == null) continue;
                long ts = ev.optLong("ts", 0);
                long lastSeen = sp.getLong("last_ping_" + somityId, 0);
                if (ts > lastSeen) {
                    sp.edit().putLong("last_ping_" + somityId, ts).apply();
                    // 1. Block self-notifications: NEVER notify user about their own message or action!
                    String byUid = ev.optString("by_uid", "");
                    if (!myUserId.isEmpty() && myUserId.equals(byUid)) {
                        continue;
                    }
                    // 2. For private 1-to-1 DMs, ONLY notify the intended recipient!
                    String targetUid = ev.optString("target_uid", "");
                    if (!targetUid.isEmpty() && !targetUid.equals(myUserId)) {
                        continue;
                    }
                    if (lastSeen > 0) {
                        newAlerts++;
                        String safeTitle = ev.optString("title", "ফ্রেন্ডস সমবায় সমিতি");
                        String safeBody = ev.optString("label", "নতুন বার্তা বা নোটিশ এসেছে");
                        showNotification(somityId, safeTitle, safeBody);
                    }
                }
            }
            if (newAlerts > 0) {
                int curUnread = sp.getInt("w_unread", 0);
                sp.edit().putInt("w_unread", curUnread + newAlerts).apply();
                SomityGlassWidgetProvider.triggerUpdate(getApplicationContext());
            }
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private String fetchGetWithRedirects(String urlStr, int maxRedirects) throws Exception {
        String cur = urlStr;
        for (int i = 0; i <= maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(cur).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestMethod("GET");
            try {
                int code = conn.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String loc = conn.getHeaderField("Location");
                    if (loc == null || loc.isEmpty()) return null;
                    cur = loc;
                    continue;
                }
                if (code != 200) return null;
                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
                br.close();
                return sb.toString();
            } finally {
                conn.disconnect();
            }
        }
        return null;
    }

    private void showNotification(String somityId, String sender, String msg) {
        Context ctx = getApplicationContext();
        int notifId = Math.abs(somityId.hashCode());

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.putExtra("somity_id", somityId);
        openIntent.putExtra("tab", "chat");
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, notifId, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent replyIntent = new Intent(ctx, QuickReplyDialogActivity.class);
        replyIntent.putExtra("somity_id", somityId);
        replyIntent.putExtra("sender", sender);
        PendingIntent rpi = PendingIntent.getActivity(ctx, notifId + 17, replyIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, SomityApplication.CH_CHAT)
                .setSmallIcon(R.drawable.ic_stat_somity)
                .setContentTitle(sender)
                .setContentText(msg)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(msg))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .addAction(0, "দ্রুত উত্তর", rpi)
                .setPriority(NotificationCompat.PRIORITY_HIGH);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(notifId, b.build());
    }
}
