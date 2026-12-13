package com.somitymohin.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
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
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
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
import java.nio.charset.StandardCharsets;

public class MainActivity extends AppCompatActivity {
    public static final String PREFS = "fs_native_prefs";
    private static final String ASSET_ORIGIN = "https://appassets.androidplatform.net/";
    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";

    private FrameLayout rootContainer;
    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private ValueCallback<Uri[]> filePathCallback;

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

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(true);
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
                webView.post(() -> webView.evaluateJavascript(
                        "if(window.openFromAndroidNotification) window.openFromAndroidNotification(" + jsSid + "," + jsTab + ");",
                        null));
            }
        }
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
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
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
