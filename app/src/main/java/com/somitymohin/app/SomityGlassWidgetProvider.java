package com.somitymohin.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;

public class SomityGlassWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        SharedPreferences sp = ctx.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        String name = sp.getString("w_name", "ফ্রেন্ডস সমবায় সমিতি");
        String bal = sp.getString("w_bal", "মোট তহবিল: ৳ ০");
        String st = sp.getString("w_status", "ট্যাপ করে সমিতি ও চ্যাট খুলুন");
        int unread = sp.getInt("w_unread", 0);
        String bgHex = sp.getString("w_bg_hex", "");
        int opacityPct = sp.getInt("w_opacity", 92);

        Intent open = new Intent(ctx, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(ctx, 303, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_somity_glass);
            rv.setTextViewText(R.id.tv_widget_somity, name);
            rv.setTextViewText(R.id.tv_widget_balance, bal);
            rv.setTextViewText(R.id.tv_widget_status, st);
            rv.setTextViewText(R.id.tv_widget_unread, toBnDigits(unread) + " নতুন");
            if (bgHex != null && bgHex.startsWith("#") && (bgHex.length() == 7 || bgHex.length() == 9)) {
                try {
                    int base = Color.parseColor(bgHex);
                    int alpha = Math.round((Math.max(20, Math.min(100, opacityPct)) / 100f) * 255f);
                    int tinted = Color.argb(alpha, Color.red(base), Color.green(base), Color.blue(base));
                    rv.setInt(R.id.widget_root, "setBackgroundColor", tinted);
                } catch (Exception ignored) {}
            }
            rv.setOnClickPendingIntent(R.id.widget_root, pi);
            mgr.updateAppWidget(id, rv);
        }
    }

    private static String toBnDigits(int n) {
        char[] bn = {'০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'};
        String s = String.valueOf(Math.max(0, n));
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= '0' && c <= '9') out.append(bn[c - '0']);
            else out.append(c);
        }
        return out.toString();
    }

    public static void triggerUpdate(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SomityGlassWidgetProvider.class));
        if (ids != null && ids.length > 0) {
            Intent i = new Intent(ctx, SomityGlassWidgetProvider.class);
            i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            ctx.sendBroadcast(i);
        }
    }
}
