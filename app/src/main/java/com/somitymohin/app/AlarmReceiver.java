package com.somitymohin.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationCompat;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String somityId = intent.getStringExtra("somity_id");
        String somityName = intent.getStringExtra("somity_name");
        int dueDay = intent.getIntExtra("due_day", 10);
        int amount = intent.getIntExtra("amount", 500);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");

        Intent open = new Intent(ctx, MainActivity.class);
        open.putExtra("somity_id", somityId);
        open.putExtra("tab", "home");
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 202, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, SomityApplication.CH_ALARM)
                .setSmallIcon(R.drawable.ic_stat_somity)
                .setContentTitle(title == null ? "কিস্তির রিমাইন্ডার" : title)
                .setContentText(body == null ? "আপনার সমিতির কিস্তি চেক করুন" : body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body == null ? "আপনার সমিতির কিস্তি চেক করুন" : body))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setPriority(NotificationCompat.PRIORITY_HIGH);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify((int) (System.currentTimeMillis() & 0xFFFF), b.build());

        // Auto-schedule next month's offline reminder
        if (somityId != null && !somityId.isEmpty()) {
            AlarmScheduler.scheduleMonthlyReminder(ctx, somityId, somityName, dueDay, amount);
        }
    }
}
