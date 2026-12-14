package com.somitymohin.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;

public class BootSyncWorker extends Worker {
    private static final String DEFAULT_API_URL = BuildConfig.DEFAULT_API_URL;
    private static final String KEY_SEEN_ADMIN_IDS = "seen_admin_event_ids_v1";
    private static final String KEY_ADMIN_INIT = "admin_ping_initialized_v1";

    public BootSyncWorker(@NonNull Context ctx, @NonNull WorkerParameters params) {
        super(ctx, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        if (!"com.somitymohin.app".equals(getApplicationContext().getPackageName())) return Result.failure();

        // Strict Quiet Hours: 12:00 AM - 05:59 AM -> zero voice/status bar alerts, overnight events remain unseen for 6 AM!
        if (VoiceNotifier.isQuietHours()) return Result.success();

        SharedPreferences sp = getApplicationContext().getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        String apiUrl = sp.getString("api_url", DEFAULT_API_URL);
        if (apiUrl == null || apiUrl.trim().isEmpty()) apiUrl = DEFAULT_API_URL;

        String idsCsv = sp.getString("somity_ids", "");
        String adminIdsCsv = sp.getString("admin_somity_ids", "");
        boolean isAppAdmin = sp.getBoolean("is_app_admin", false);
        String myUidParam = sp.getString("user_id", "");

        if (apiUrl.isEmpty() || (idsCsv.isEmpty() && adminIdsCsv.isEmpty() && !isAppAdmin && myUidParam.isEmpty())) {
            return Result.success();
        }

        try {
            StringBuilder urlSb = new StringBuilder(apiUrl);
            urlSb.append(apiUrl.contains("?") ? "&" : "?").append("a=ping");
            if (!idsCsv.isEmpty()) urlSb.append("&ids=").append(URLEncoder.encode(idsCsv, "UTF-8"));
            if (!adminIdsCsv.isEmpty()) urlSb.append("&admin_ids=").append(URLEncoder.encode(adminIdsCsv, "UTF-8"));
            String pingKey = sp.getString("ping_key", "");
            if (isAppAdmin) urlSb.append("&app_admin=1");
            if (!myUidParam.isEmpty()) urlSb.append("&uid=").append(URLEncoder.encode(myUidParam, "UTF-8"));
            if (!pingKey.isEmpty()) urlSb.append("&pk=").append(URLEncoder.encode(pingKey, "UTF-8"));

            String body = fetchGetWithRedirects(urlSb.toString(), 5);
            if (body == null) return Result.retry();

            JSONObject json = new JSONObject(body);
            if (!json.optBoolean("ok", false)) return Result.success();

            String myUserId = sp.getString("user_id", "");
            int newAlerts = 0;

            JSONObject pings = json.optJSONObject("pings");
            if (pings != null) {
                Iterator<String> keys = pings.keys();
                while (keys.hasNext()) {
                    String somityId = keys.next();
                    JSONObject ev = pings.optJSONObject(somityId);
                    if (ev == null) continue;
                    long ts = ev.optLong("ts", 0);
                    long lastSeen = sp.getLong("last_ping_" + somityId, 0);
                    if (ts > lastSeen) {
                        sp.edit().putLong("last_ping_" + somityId, ts).apply();
                        String byUid = ev.optString("by_uid", "");
                        if (!myUserId.isEmpty() && myUserId.equals(byUid)) continue;
                        String targetUid = ev.optString("target_uid", "");
                        if (!targetUid.isEmpty() && !targetUid.equals(myUserId)) continue;
                        if (lastSeen > 0) {
                            newAlerts++;
                            String chType = ev.optString("ch_type", "chat");
                            showChatNotification(somityId, ev.optString("title", "ফ্রেন্ডস সমবায় সমিতি"), ev.optString("label", "নতুন বার্তা বা নোটিশ এসেছে"), chType, byUid);
                        }
                    }
                }
            }

            JSONArray adminEvents = json.optJSONArray("admin_events");
            if (adminEvents != null && adminEvents.length() > 0) {
                newAlerts += processAdminEvents(sp, myUserId, adminEvents);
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

    private int processAdminEvents(SharedPreferences sp, String myUserId, JSONArray events) {
        LinkedHashSet<String> seen = loadSeenIds(sp);
        boolean initialized = sp.getBoolean(KEY_ADMIN_INIT, false);
        List<JSONObject> fresh = new ArrayList<>();

        for (int i = 0; i < events.length(); i++) {
            JSONObject ev = events.optJSONObject(i);
            if (ev == null) continue;
            String id = ev.optString("id", "").trim();
            if (id.isEmpty() || seen.contains(id)) continue;

            seen.add(id);
            String byUid = ev.optString("by_uid", "");
            if (!myUserId.isEmpty() && myUserId.equals(byUid)) continue;
            if (initialized) fresh.add(ev);
        }

        saveSeenIds(sp, seen);
        if (!initialized) {
            sp.edit().putBoolean(KEY_ADMIN_INIT, true).apply();
            return 0;
        }
        if (fresh.isEmpty()) return 0;

        if (fresh.size() == 1) {
            JSONObject one = fresh.get(0);
            String scope = one.optString("scope", "somity_admin");
            String sid = one.optString("somity_id", "");
            String title = one.optString("title", "নতুন অ্যাডমিন রিকোয়েস্ট");
            String body = one.optString("body", "নতুন রিকোয়েস্ট এসেছে");
            String voice = one.optString("voice_bn", "");
            showAdminRequestNotification(one.optString("id", "adm1"), scope, sid, title, body, null);
            if (!voice.isEmpty()) VoiceNotifier.speakOnce(getApplicationContext(), voice);
        } else {
            JSONObject latest = fresh.get(fresh.size() - 1);
            String scope = latest.optString("scope", "somity_admin");
            String sid = latest.optString("somity_id", "");
            int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
            boolean isMorning = hour >= 6 && hour < 10;

            String title = (isMorning ? "সকালের আপডেট: " : "নতুন রিকোয়েস্ট: ") + fresh.size() + "টি পেন্ডিং";
            List<String> lines = new ArrayList<>();
            for (JSONObject ev : fresh) {
                lines.add("• " + ev.optString("title", "রিকোয়েস্ট") + " — " + ev.optString("body", ""));
            }
            String summaryText = fresh.size() + "টি নতুন রিকোয়েস্ট এসেছে। দেখতে ট্যাপ করুন।";
            showAdminRequestNotification("adm_batch_" + latest.optString("id", ""), scope, sid, title, summaryText, lines);

            String voiceMsg = isMorning
                    ? "সুপ্রভাত, রাতে " + fresh.size() + "টি নতুন রিকোয়েস্ট এসেছে। অনুগ্রহ করে অ্যাপ দেখুন।"
                    : "নতুন " + fresh.size() + "টি রিকোয়েস্ট এসেছে। অনুগ্রহ করে অ্যাপ দেখুন।";
            VoiceNotifier.speakOnce(getApplicationContext(), voiceMsg);
        }
        return fresh.size();
    }

    private LinkedHashSet<String> loadSeenIds(SharedPreferences sp) {
        LinkedHashSet<String> set = new LinkedHashSet<>();
        String raw = sp.getString(KEY_SEEN_ADMIN_IDS, "");
        if (raw != null && !raw.isEmpty()) {
            for (String s : raw.split(",")) {
                String t = s.trim();
                if (!t.isEmpty()) set.add(t);
            }
        }
        return set;
    }

    private void saveSeenIds(SharedPreferences sp, LinkedHashSet<String> set) {
        List<String> list = new ArrayList<>(set);
        int start = Math.max(0, list.size() - 60);
        StringBuilder sb = new StringBuilder();
        for (int i = start; i < list.size(); i++) {
            if (sb.length() > 0) sb.append(",");
            sb.append(list.get(i));
        }
        sp.edit().putString(KEY_SEEN_ADMIN_IDS, sb.toString()).apply();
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

    private void showChatNotification(String somityId, String sender, String msg, String chType, String byUid) {
        Context ctx = getApplicationContext();
        int notifId = Math.abs(somityId.hashCode());

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.putExtra("somity_id", somityId);
        openIntent.putExtra("tab", "chat");
        openIntent.putExtra("channel", chType == null ? "chat" : chType);
        if ("dm".equals(chType) && byUid != null && !byUid.isEmpty()) {
            openIntent.putExtra("peer_uid", byUid);
        }
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, notifId, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent replyIntent = new Intent(ctx, QuickReplyDialogActivity.class);
        replyIntent.putExtra("somity_id", somityId);
        replyIntent.putExtra("sender", sender);
        PendingIntent rpi = PendingIntent.getActivity(ctx, notifId + 17, replyIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Person me = new Person.Builder().setName("আপনি").build();
        Person from = new Person.Builder().setName(sender == null || sender.isEmpty() ? "ফ্রেন্ডস সমবায় সমিতি" : sender).build();
        NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(me)
                .setConversationTitle("dm".equals(chType) ? "ব্যক্তিগত মেসেজ" : ("admin_room".equals(chType) ? "কমিটি রুম" : "সমিতি চ্যাট"))
                .setGroupConversation(!"dm".equals(chType))
                .addMessage(msg, System.currentTimeMillis(), from);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, SomityApplication.CH_CHAT)
                .setSmallIcon(R.drawable.ic_stat_somity)
                .setContentTitle(sender)
                .setContentText(msg)
                .setStyle(style)
                .setAutoCancel(true)
                .setOnlyAlertOnce(false)
                .setContentIntent(pi)
                .addAction(0, "দ্রুত উত্তর", rpi)
                .setPriority(NotificationCompat.PRIORITY_HIGH);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(notifId, b.build());
    }

    private void showAdminRequestNotification(String key, String scope, String somityId, String title, String body, List<String> inboxLines) {
        Context ctx = getApplicationContext();
        int notifId = 41000 + Math.abs((scope + "_" + somityId + "_" + key).hashCode() % 9000);

        Intent openIntent = new Intent(ctx, MainActivity.class);
        if ("app_admin".equals(scope)) {
            openIntent.putExtra("tab", "app_admin");
        } else if ("user_invite".equals(scope)) {
            openIntent.putExtra("tab", "launcher");
        } else {
            openIntent.putExtra("somity_id", somityId);
            openIntent.putExtra("tab", "home");
        }
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, notifId, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, SomityApplication.CH_ADMIN_REQ)
                .setSmallIcon(R.drawable.ic_stat_somity)
                .setContentTitle(title)
                .setContentText(body)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setPriority(NotificationCompat.PRIORITY_HIGH);

        if (inboxLines != null && !inboxLines.isEmpty()) {
            NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle().setBigContentTitle(title);
            for (String ln : inboxLines) inbox.addLine(ln);
            b.setStyle(inbox);
        } else {
            b.setStyle(new NotificationCompat.BigTextStyle().bigText(body));
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(notifId, b.build());
    }
}
