-optimizationpasses 3
-allowaccessmodification
-repackageclasses 'fs'

-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

-keep class com.somitymohin.app.BuildConfig { *; }
-keep class com.somitymohin.app.BootSyncWorker { *; }
-keep class com.somitymohin.app.VoiceNotifier { *; }
-keep class com.somitymohin.app.ApkUpdateManager { *; }
-keep class com.somitymohin.app.AlarmReceiver { *; }
-keep class com.somitymohin.app.BootReceiver { *; }
-keep class com.somitymohin.app.SomityGlassWidgetProvider { *; }

# Strip all Android Log calls from production Release APK
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
}
