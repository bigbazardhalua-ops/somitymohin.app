package com.somitymohin.app;

import android.Manifest;
import android.app.NotificationManager;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.widget.Toast;
import java.security.MessageDigest;
import java.util.concurrent.Executor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.io.ByteArrayOutputStream;
import java.net.URL;
import java.net.URLEncoder;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.nio.charset.StandardCharsets;

public class MainActivity extends AppCompatActivity {
    public static final String PREFS = "fs_native_prefs";
    private static final String ASSET_ORIGIN = "https://appassets.androidplatform.net/";
    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";

    private FrameLayout rootContainer;
    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermission;
    private ApkUpdateManager apkUpdateManager;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                if (filePathCallback == null) return;
                Uri[] uris = null;
                if (result.getResultCode() == RESULT_OK && result.getData() != null && result.getData().getData() != null) {
                    uris = new Uri[]{ result.getData().getData() };
                }
                filePathCallback.onReceiveValue(uris);
                filePathCallback = null;
            });

    private boolean verifyAppIntegrity() {
        // 1. Strict Package Name Lock (blocks repackaged clones)
        if (!"com.somitymohin.app".equals(getPackageName())) {
            return false;
        }
        // 2. Strict Release Keystore SHA-256 Signature Lock (auto-injected by GitHub Actions on Release builds)
        String expected = BuildConfig.EXPECTED_CERT_SHA256;
        if (BuildConfig.DEBUG || expected == null || expected.trim().isEmpty()) {
            return true;
        }
        String normExpected = expected.replace(":", "").trim().toUpperCase();
        try {
            PackageManager pm = getPackageManager();
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo pi = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo si = pi.signingInfo;
                if (si != null) {
                    sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo pi = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
                @SuppressWarnings("deprecation")
                Signature[] legacy = pi.signatures;
                sigs = legacy;
            }
            if (sigs == null || sigs.length == 0) return false;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature sig : sigs) {
                byte[] digest = md.digest(sig.toByteArray());
                StringBuilder hex = new StringBuilder(digest.length * 2);
                for (byte b : digest) {
                    hex.append(String.format("%02X", b));
                }
                if (normExpected.equals(hex.toString())) {
                    return true;
                }
            }
        } catch (Exception ignored) {
            return false;
        }
        return false;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!verifyAppIntegrity()) {
            Toast.makeText(this, "অবৈধ বা পরিবর্তিত অ্যাপ শনাক্ত হয়েছে — অফিশিয়াল অ্যাপ ব্যবহার করুন।", Toast.LENGTH_LONG).show();
            finishAffinity();
            return;
        }
        // Production WebView Debug Lock (strictly disabled in Release builds)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        // Seed default API URL for BootSyncWorker from BuildConfig if not already saved
        SharedPreferences initSp = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (initSp.getString("api_url", "").isEmpty() && BuildConfig.DEFAULT_API_URL != null && !BuildConfig.DEFAULT_API_URL.isEmpty()) {
            initSp.edit().putString("api_url", BuildConfig.DEFAULT_API_URL).apply();
        }
        requestNotificationPermission();

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        // Wrap WebView inside a FrameLayout container so system bar + IME insets physically bound the WebView viewport!
        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(0xFFEAEFF5);

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        rootContainer.addView(webView);
        setContentView(rootContainer);

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (v, windowInsets) -> {
            Insets sys = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout()
                            | WindowInsetsCompat.Type.ime()
            );
            v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(rootContainer);

        apkUpdateManager = new ApkUpdateManager(this, PREFS, this::emitApkProgress);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(false);
        ws.setAllowUniversalAccessFromFileURLs(false);
        ws.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new FriendsJsBridge(), "FriendsBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(ASSET_ORIGIN)) {
                    return false;
                }
                if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("sms:") || url.startsWith("tel:")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                handleDeepLinkIntent(getIntent());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    fileChooserLauncher.launch(params.createIntent());
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    String origin = request.getOrigin() != null ? request.getOrigin().toString() : "";
                    if (!origin.startsWith("https://appassets.androidplatform.net")) {
                        request.deny();
                        return;
                    }
                    boolean wantsAudio = false;
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) wantsAudio = true;
                    }
                    if (!wantsAudio) {
                        request.deny();
                        return;
                    }
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{ PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                    } else {
                        pendingWebPermission = request;
                        ActivityCompat.requestPermissions(MainActivity.this, new String[]{ Manifest.permission.RECORD_AUDIO }, 102);
                    }
                });
            }
        });

        // Smart Back Button Navigation (Android 13/14/15 Predictive Back + legacy compatible)
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView != null) {
                    webView.evaluateJavascript("if(window.onAndroidBackPress) window.onAndroidBackPress();", null);
                } else {
                    finish();
                }
            }
        });

        webView.loadUrl(START_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeepLinkIntent(intent);
    }

    private void handleDeepLinkIntent(Intent intent) {
        if (intent == null || webView == null) return;
        String sid = intent.getStringExtra("somity_id");
        String tab = intent.getStringExtra("tab");
        String replyText = intent.getStringExtra("quick_reply_text");

        if ("app_admin".equals(tab)) {
            intent.removeExtra("tab");
            webView.post(() -> webView.evaluateJavascript(
                    "if(window.openFromAndroidNotification) window.openFromAndroidNotification('','app_admin');",
                    null));
            return;
        }
        if ("launcher".equals(tab)) {
            intent.removeExtra("tab");
            webView.post(() -> webView.evaluateJavascript(
                    "if(window.openFromAndroidNotification) window.openFromAndroidNotification('','launcher');",
                    null));
            return;
        }
        if (sid != null && !sid.isEmpty()) {
            String jsSid = JSONObject.quote(sid);
            if (replyText != null && !replyText.trim().isEmpty()) {
                String jsReply = JSONObject.quote(replyText.trim());
                intent.removeExtra("quick_reply_text");
                webView.post(() -> webView.evaluateJavascript(
                        "if(window.onAndroidQuickReply) window.onAndroidQuickReply(" + jsSid + "," + jsReply + ");",
                        null));
            } else {
                String jsTab = JSONObject.quote(tab == null ? "chat" : tab);
                String ch = intent.getStringExtra("channel");
                String peerUid = intent.getStringExtra("peer_uid");
                intent.removeExtra("channel");
                intent.removeExtra("peer_uid");
                String jsCh = JSONObject.quote(ch == null ? "" : ch);
                String jsPeer = JSONObject.quote(peerUid == null ? "" : peerUid);
                webView.post(() -> webView.evaluateJavascript(
                        "if(window.openFromAndroidNotification) window.openFromAndroidNotification(" + jsSid + "," + jsTab + "," + jsCh + "," + jsPeer + ");",
                        null));
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (apkUpdateManager != null) apkUpdateManager.onResumeCheckPendingInstall();
    }

    private void emitApkProgress(int pct, String status, long dlKb, long totKb) {
        if (webView == null) return;
        String jsStatus = JSONObject.quote(status == null ? "" : status);
        webView.post(() -> webView.evaluateJavascript(
                "if(window.onApkDownloadProgress) window.onApkDownloadProgress(" + pct + "," + jsStatus + "," + dlKb + "," + totKb + ");",
                null));
    }

    private void emitBiometricResult(boolean ok, String msg) {
        if (webView == null) return;
        String jsMsg = JSONObject.quote(msg == null ? "" : msg);
        webView.post(() -> webView.evaluateJavascript(
                "if(window.onAndroidBiometricResult) window.onAndroidBiometricResult(" + (ok ? "true" : "false") + "," + jsMsg + ");",
                null));
    }

    @Override
    protected void onPause() {
        super.onPause();
        triggerBackgroundSync();
    }

    @Override
    protected void onStop() {
        super.onStop();
        triggerBackgroundSync();
    }

    private void triggerBackgroundSync() {
        if (webView != null) {
            webView.evaluateJavascript("if(window.onAndroidAppBackground) window.onAndroidAppBackground();", null);
        }
    }



    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 102 && pendingWebPermission != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingWebPermission.grant(new String[]{ PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            } else {
                pendingWebPermission.deny();
            }
            pendingWebPermission = null;
        }
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{ Manifest.permission.POST_NOTIFICATIONS }, 101);
            }
        }
    }

    private class FriendsJsBridge {
        @JavascriptInterface
        public void saveApiConfig(String url) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString("api_url", url == null ? "" : url.trim())
                    .apply();
        }

        @JavascriptInterface
        public void saveUserSession(String userId, String somityIdsCsv) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString("user_id", userId == null ? "" : userId)
                    .putString("somity_ids", somityIdsCsv == null ? "" : somityIdsCsv)
                    .apply();
        }

        @JavascriptInterface
        public void setStatusBarDark(boolean dark) {
            runOnUiThread(() -> {
                Window w = getWindow();
                int color = dark ? 0xFF0B1220 : 0xFFEAEFF5;
                if (rootContainer != null) rootContainer.setBackgroundColor(color);
                w.setStatusBarColor(color);
                w.setNavigationBarColor(color);
                WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(w, w.getDecorView());
                if (ctrl != null) {
                    ctrl.setAppearanceLightStatusBars(!dark);
                    ctrl.setAppearanceLightNavigationBars(!dark);
                }
            });
        }

        @JavascriptInterface
        public void openSms(String phone, String body) {
            Intent intent = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + (phone == null ? "" : phone)));
            intent.putExtra("sms_body", body == null ? "" : body);
            try { startActivity(intent); } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void shareReceiptPng(String dataUrl, String filename) {
            try {
                String base64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(",") + 1) : dataUrl;
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "receipts");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, filename.replaceAll("[^a-zA-Z0-9._-]", "_"));
                try (FileOutputStream fos = new FileOutputStream(out)) { fos.write(bytes); }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", out);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("image/png");
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(share, "ডিজিটাল রসিদ শেয়ার করুন"));
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void saveTextFile(String filename, String content, String mime) {
            try {
                File dir = new File(getFilesDir(), "exports");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, filename.replaceAll("[^a-zA-Z0-9._-]", "_"));
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(content.getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", out);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType(mime == null ? "text/plain" : mime);
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(share, "ফাইল সেভ / শেয়ার করুন"));
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void printWebView(String jobName) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm == null || webView == null) return;
                String safeName = (jobName == null || jobName.isEmpty()) ? "SomityReport" : jobName;
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(safeName);
                pm.print(safeName, adapter, new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface
        public void scheduleInstallmentAlarm(String somityId, String somityName, int dueDay, int amount) {
            AlarmScheduler.scheduleAndPersist(MainActivity.this, somityId, somityName, dueDay, amount);
        }

        @JavascriptInterface
        public void saveWidgetStyle(String bgHex, int opacityPct) {
            int safeAlpha = Math.max(20, Math.min(100, opacityPct));
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString("w_bg_hex", bgHex == null ? "#EAEFF5" : bgHex.trim())
                    .putInt("w_opacity", safeAlpha)
                    .apply();
            SomityGlassWidgetProvider.triggerUpdate(MainActivity.this);
        }

        @JavascriptInterface
        public void updateWidgetSummary(String name, String balance, String status, int unread) {
            SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
            sp.edit()
                    .putString("w_name", name == null ? "ফ্রেন্ডস সমবায় সমিতি" : name)
                    .putString("w_bal", balance == null ? "মোট তহবিল: ৳ ০" : balance)
                    .putString("w_status", status == null ? "" : status)
                    .putInt("w_unread", Math.max(0, unread))
                    .apply();
            SomityGlassWidgetProvider.triggerUpdate(MainActivity.this);
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String rawUrl, String versionName) {
            if (apkUpdateManager != null) apkUpdateManager.downloadAndInstall(rawUrl, versionName);
        }

        @JavascriptInterface
        public void saveRoleNotificationConfig(boolean isAppAdmin, String adminSomityIdsCsv) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putBoolean("is_app_admin", isAppAdmin)
                    .putString("admin_somity_ids", adminSomityIdsCsv == null ? "" : adminSomityIdsCsv.trim())
                    .apply();
        }

        @JavascriptInterface
        public void setVoiceNotifEnabled(boolean enabled) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putBoolean(VoiceNotifier.PREF_VOICE_ENABLED, enabled)
                    .apply();
        }

        @JavascriptInterface
        public boolean isVoiceNotifEnabled() {
            return VoiceNotifier.isEnabled(MainActivity.this);
        }

        @JavascriptInterface
        public void savePingKey(String pingKey) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString("ping_key", pingKey == null ? "" : pingKey.trim())
                    .apply();
        }

        @JavascriptInterface
        public boolean canUseBiometric() {
            try {
                int authenticators = BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
                return BiometricManager.from(MainActivity.this).canAuthenticate(authenticators) == BiometricManager.BIOMETRIC_SUCCESS;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void authenticateBiometric(String title, String subtitle) {
            runOnUiThread(() -> {
                try {
                    Executor executor = ContextCompat.getMainExecutor(MainActivity.this);
                    BiometricPrompt prompt = new BiometricPrompt(MainActivity.this, executor, new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            emitBiometricResult(true, "ok");
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            emitBiometricResult(false, String.valueOf(errString));
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // User can retry within the system dialog
                        }
                    });
                    BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                            .setTitle(title != null && !title.trim().isEmpty() ? title.trim() : "ফ্রেন্ডস সমবায় সমিতি আনলক")
                            .setSubtitle(subtitle != null && !subtitle.trim().isEmpty() ? subtitle.trim() : "আপনার ডিভাইসের ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক ব্যবহার করুন")
                            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                            .build();
                    prompt.authenticate(info);
                } catch (Exception e) {
                    emitBiometricResult(false, e.getMessage() == null ? "বায়োমেট্রিক চালু করা যায়নি" : e.getMessage());
                }
            });
        }

        @JavascriptInterface
        public void testVoiceNotification() {
            VoiceNotifier.speakTest(MainActivity.this, "ফ্রেন্ডস সমবায় সমিতি বাংলা ভয়েস নোটিফিকেশন সঠিকভাবে কাজ করছে।");
        }

        @JavascriptInterface
        public boolean isBatteryOptIgnored() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            }
            return true;
        }

        @JavascriptInterface
        public void clearChatNotification(String somityId) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && somityId != null && !somityId.trim().isEmpty()) {
                    nm.cancel(Math.abs(somityId.trim().hashCode()));
                }
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().putInt("w_unread", 0).apply();
                SomityGlassWidgetProvider.triggerUpdate(MainActivity.this);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }

        @JavascriptInterface
        public void requestIgnoreBatteryOpt() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                    Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    i.setData(Uri.parse("package:" + getPackageName()));
                    try { startActivity(i); } catch (Exception ignored) {}
                }
            }
        }
    }
}
