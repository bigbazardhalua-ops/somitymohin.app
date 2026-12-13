-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.somitymohin.app.BootSyncWorker { *; }
-keep class com.somitymohin.app.AlarmReceiver { *; }
-keep class com.somitymohin.app.BootReceiver { *; }
-keep class com.somitymohin.app.SomityGlassWidgetProvider { *; }
