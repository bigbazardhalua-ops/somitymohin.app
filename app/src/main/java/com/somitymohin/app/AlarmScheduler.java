package com.somitymohin.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.Iterator;

public class AlarmScheduler {
    private static final String KEY_ALARMS = "fs_offline_alarms_json";

    public static void scheduleAndPersist(Context ctx, String somityId, String somityName, int dueDay, int amount) {
        if (somityId == null || somityId.isEmpty()) return;
        SharedPreferences sp = ctx.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject all = new JSONObject(sp.getString(KEY_ALARMS, "{}"));
            JSONObject item = new JSONObject();
            item.put("name", somityName == null ? "সমিতি" : somityName);
            item.put("due_day", Math.max(1, Math.min(28, dueDay)));
            item.put("amount", Math.max(0, amount));
            all.put(somityId, item);
            sp.edit().putString(KEY_ALARMS, all.toString()).apply();
        } catch (Exception ignored) {}

        scheduleMonthlyReminder(ctx, somityId, somityName, dueDay, amount);
    }

    public static void scheduleMonthlyReminder(Context ctx, String somityId, String somityName, int dueDay, int amount) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null || somityId == null) return;

        int safeDay = Math.max(1, Math.min(28, dueDay));
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.DAY_OF_MONTH, safeDay);
        cal.set(Calendar.HOUR_OF_DAY, 9);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.MONTH, 1);
        }

        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.putExtra("somity_id", somityId);
        i.putExtra("somity_name", somityName == null ? "সমিতি" : somityName);
        i.putExtra("due_day", safeDay);
        i.putExtra("amount", amount);
        i.putExtra("title", (somityName == null ? "সমিতি" : somityName) + " — কিস্তির রিমাইন্ডার");
        i.putExtra("body", "আজ কিস্তি পরিশোধের শেষ তারিখ (৳ " + amount + ")। সময়মতো জমা দিয়ে জরিমানা এড়ান।");

        PendingIntent pi = PendingIntent.getBroadcast(
                ctx, Math.abs(somityId.hashCode()), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
    }

    public static void rescheduleAll(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject all = new JSONObject(sp.getString(KEY_ALARMS, "{}"));
            Iterator<String> keys = all.keys();
            while (keys.hasNext()) {
                String sid = keys.next();
                JSONObject item = all.optJSONObject(sid);
                if (item == null) continue;
                scheduleMonthlyReminder(
                        ctx, sid,
                        item.optString("name", "সমিতি"),
                        item.optInt("due_day", 10),
                        item.optInt("amount", 500)
                );
            }
        } catch (Exception ignored) {}
        scheduleMorningDigestCheck(ctx);
    }

    public static void scheduleMorningDigestCheck(Context ctx) {
        if (ctx == null) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 6);
        cal.set(Calendar.MINUTE, 5);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.putExtra("action_type", "morning_digest");
        PendingIntent pi = PendingIntent.getBroadcast(
                ctx, 60500, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
    }
}
