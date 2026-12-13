package com.somitymohin.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ctx.getApplicationContext() instanceof SomityApplication) {
            ((SomityApplication) ctx.getApplicationContext()).scheduleBackgroundPing();
        }
        AlarmScheduler.rescheduleAll(ctx);
    }
}
