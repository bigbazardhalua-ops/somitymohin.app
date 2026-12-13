package com.somitymohin.app;

import android.app.Application;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.util.concurrent.TimeUnit;

public class SomityApplication extends Application {
    public static final String CH_CHAT = "fs_chat_channel";
    public static final String CH_ALARM = "fs_alarm_channel";
    public static final String CH_ADMIN_REQ = "fs_admin_req_channel";

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();
        scheduleBackgroundPing();
        AlarmScheduler.scheduleMorningDigestCheck(this);
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;

            NotificationChannel chat = new NotificationChannel(CH_CHAT, "সমিতি চ্যাট ও নোটিশ", NotificationManager.IMPORTANCE_HIGH);
            chat.setDescription("Zero-API ব্যাকগ্রাউন্ড চ্যাট, পোল ও অফিশিয়াল নোটিশ");
            nm.createNotificationChannel(chat);

            NotificationChannel alarm = new NotificationChannel(CH_ALARM, "কিস্তি ও মিটিং রিমাইন্ডার", NotificationManager.IMPORTANCE_HIGH);
            alarm.setDescription("১০০% অফলাইন মাসিক কিস্তি ও জরিমানা রিমাইন্ডার");
            nm.createNotificationChannel(alarm);

            NotificationChannel adminReq = new NotificationChannel(CH_ADMIN_REQ, "অ্যাডমিন ও রিকোয়েস্ট অ্যালার্ট", NotificationManager.IMPORTANCE_HIGH);
            adminReq.setDescription("সমিতি, কোটা, কিস্তি, ঋণ ও ব্যাকআপ রিকোয়েস্ট ভয়েস ও স্ট্যাটাস বার নোটিফিকেশন");
            nm.createNotificationChannel(adminReq);
        }
    }

    public void scheduleBackgroundPing() {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(BootSyncWorker.class, 15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build();
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
                "fs_zero_api_ping",
                ExistingPeriodicWorkPolicy.KEEP,
                req
        );
    }
}
