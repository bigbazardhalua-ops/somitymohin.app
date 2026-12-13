package com.somitymohin.app;

import android.Manifest;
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
    private File pendingApkFile;
    private volatile boolean apkDownloading = false;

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

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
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
    protected void onResume() {
        super.onResume();
        if (pendingApkFile == null) {
            String savedPath = getSharedPreferences(PREFS, MODE_PRIVATE).getString("pending_apk_path", "");
            if (savedPath != null && !savedPath.isEmpty()) {
                File f = new File(savedPath);
                if (f.exists() && f.length() >= 200000) pendingApkFile = f;
                else getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("pending_apk_path").apply();
            }
        }
        if (pendingApkFile != null && pendingApkFile.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                File apkToInstall = pendingApkFile;
                pendingApkFile = null;
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("pending_apk_path").apply();
                launchApkInstaller(apkToInstall);
            }
        }
    }

    private String parseDriveConfirmUrl(String html, String fallbackUrl) {
        if (html == null || html.isEmpty()) return null;
        try {
            String actionUrl = "https://drive.usercontent.google.com/download";
            Matcher fm = Pattern.compile("<form[^>]+id=[\"']download-form[\"'][^>]+action=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(html);
            if (fm.find()) {
                actionUrl = fm.group(1).replace("&amp;", "&");
            } else {
                Matcher fm2 = Pattern.compile("<form[^>]+action=[\"']([^\"']*download[^\"']*)[\"']", Pattern.CASE_INSENSITIVE).matcher(html);
                if (fm2.find()) actionUrl = fm2.group(1).replace("&amp;", "&");
            }
            if (actionUrl.startsWith("/")) {
                actionUrl = "https://drive.usercontent.google.com" + actionUrl;
            }

            StringBuilder query = new StringBuilder();
            Matcher im = Pattern.compile("<input[^>]+type=[\"']hidden[\"'][^>]*>", Pattern.CASE_INSENSITIVE).matcher(html);
            int foundFields = 0;
            while (im.find()) {
                String tag = im.group(0);
                Matcher nm = Pattern.compile("name=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(tag);
                Matcher vm = Pattern.compile("value=[\"']([^\"']*)[\"']", Pattern.CASE_INSENSITIVE).matcher(tag);
                if (nm.find() && vm.find()) {
                    if (query.length() > 0) query.append("&");
                    query.append(URLEncoder.encode(nm.group(1), "UTF-8"))
                         .append("=")
                         .append(URLEncoder.encode(vm.group(1).replace("&amp;", "&"), "UTF-8"));
                    foundFields++;
                }
            }
            if (foundFields > 0) {
                return actionUrl + (actionUrl.contains("?") ? "&" : "?") + query.toString();
            }
            Matcher am = Pattern.compile("href=[\"']([^\"']*confirm=[^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(html);
            if (am.find()) {
                String href = am.group(1).replace("&amp;", "&");
                if (href.startsWith("/")) href = "https://drive.google.com" + href;
                return href;
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String mergeCookies(String existing, HttpURLConnection conn) {
        StringBuilder sb = new StringBuilder(existing == null ? "" : existing);
        try {
            Map<String, List<String>> hdrs = conn.getHeaderFields();
            if (hdrs == null) return sb.toString();
            for (Map.Entry<String, List<String>> entry : hdrs.entrySet()) {
                if (entry.getKey() != null && entry.getKey().equalsIgnoreCase("Set-Cookie") && entry.getValue() != null) {
                    for (String ck : entry.getValue()) {
                        String pair = ck.contains(";") ? ck.substring(0, ck.indexOf(";")).trim() : ck.trim();
                        if (!pair.isEmpty()) {
                            if (sb.length() > 0) sb.append("; ");
                            sb.append(pair);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        return sb.toString();
    }

    private void emitApkProgress(int pct, String status, long dlKb, long totKb) {
        if (webView == null) return;
        String jsStatus = JSONObject.quote(status == null ? "" : status);
        webView.post(() -> webView.evaluateJavascript(
                "if(window.onApkDownloadProgress) window.onApkDownloadProgress(" + pct + "," + jsStatus + "," + dlKb + "," + totKb + ");",
                null));
    }

    private String normalizeApkDownloadUrl(String raw) {
        String u = raw == null ? "" : raw.trim();
        if (u.contains("drive.google.com")) {
            Matcher m = Pattern.compile("/d/([^/?#]+)").matcher(u);
            String fid = null;
            if (m.find()) fid = m.group(1);
            else {
                Matcher m2 = Pattern.compile("[?&]id=([^&#]+)").matcher(u);
                if (m2.find()) fid = m2.group(1);
            }
            if (fid != null && !fid.isEmpty()) {
                return "https://drive.usercontent.google.com/download?id=" + fid + "&export=download&confirm=t";
            }
        }
        return u;
    }

    private void launchApkInstaller(File apkFile) {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                    pendingApkFile = apkFile;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("pending_apk_path", apkFile.getAbsolutePath()).apply();
                    emitApkProgress(100, "need_permission", apkFile.length() / 1024, apkFile.length() / 1024);
                    Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(permIntent);
                    return;
                }
                Uri apkUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", apkFile);
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(apkUri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                emitApkProgress(100, "installing", apkFile.length() / 1024, apkFile.length() / 1024);
                startActivity(install);
            } catch (Exception e) {
                emitApkProgress(0, "error:" + e.getMessage(), 0, 0);
            }
        });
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
            if (apkDownloading) return;
            final String targetUrl = normalizeApkDownloadUrl(rawUrl);
            if (targetUrl.isEmpty() || !targetUrl.startsWith("https://")) {
                emitApkProgress(0, "error:অবৈধ ডাউনলোড লিংক", 0, 0);
                return;
            }
            apkDownloading = true;
            emitApkProgress(2, "downloading", 0, 0);
            new Thread(() -> {
                HttpURLConnection conn = null;
                try {
                    File updDir = new File(getCacheDir(), "updates");
                    if (!updDir.exists()) updDir.mkdirs();
                    File[] oldFiles = updDir.listFiles();
                    if (oldFiles != null) {
                        for (File f : oldFiles) {
                            try { f.delete(); } catch (Exception ignored) {}
                        }
                    }

                    String curUrl = targetUrl;
                    String cookies = "";
                    int code = 0;
                    boolean triedHtmlBypass = false;

                    for (int attempt = 0; attempt < 2; attempt++) {
                        for (int hop = 0; hop <= 6; hop++) {
                            conn = (HttpURLConnection) new URL(curUrl).openConnection();
                            conn.setConnectTimeout(20000);
                            conn.setReadTimeout(45000);
                            conn.setInstanceFollowRedirects(false);
                            conn.setRequestMethod("GET");
                            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) FriendsSomityUpdater/1.8");
                            if (!cookies.isEmpty()) conn.setRequestProperty("Cookie", cookies);
                            code = conn.getResponseCode();
                            cookies = mergeCookies(cookies, conn);
                            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                                String loc = conn.getHeaderField("Location");
                                conn.disconnect();
                                if (loc == null || loc.isEmpty()) throw new Exception("রিডাইরেক্ট লিংক খালি");
                                if (loc.startsWith("/")) {
                                    URL baseU = new URL(curUrl);
                                    loc = baseU.getProtocol() + "://" + baseU.getHost() + loc;
                                }
                                curUrl = loc;
                                continue;
                            }
                            break;
                        }
                        if (code != 200 || conn == null) {
                            throw new Exception("সার্ভার রেসপন্স কোড: " + code);
                        }
                        String cType = conn.getContentType();
                        if (!triedHtmlBypass && cType != null && cType.toLowerCase().contains("text/html")) {
                            triedHtmlBypass = true;
                            ByteArrayOutputStream htmlBuf = new ByteArrayOutputStream();
                            try (InputStream his = conn.getInputStream()) {
                                byte[] hb = new byte[8192];
                                int hn;
                                while ((hn = his.read(hb)) != -1 && htmlBuf.size() < 262144) {
                                    htmlBuf.write(hb, 0, hn);
                                }
                            }
                            conn.disconnect();
                            String htmlStr = new String(htmlBuf.toByteArray(), StandardCharsets.UTF_8);
                            String confirmedUrl = parseDriveConfirmUrl(htmlStr, curUrl);
                            if (confirmedUrl == null || confirmedUrl.isEmpty()) {
                                throw new Exception("ড্রাইভ কনফার্মেশন লিংক পাওয়া যায়নি");
                            }
                            emitApkProgress(4, "downloading", 0, 0);
                            curUrl = confirmedUrl;
                            continue;
                        }
                        break;
                    }

                    long totalBytes = conn.getContentLengthLong();
                    String safeVer = (versionName == null ? "latest" : versionName).replaceAll("[^a-zA-Z0-9._-]", "_");
                    File outFile = new File(updDir, "Friends_Somity_" + safeVer + ".apk");

                    long downloaded = 0;
                    int lastPct = 2;
                    byte[] header = new byte[2];
                    int headerRead = 0;

                    try (InputStream is = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(outFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            if (headerRead < 2) {
                                for (int k = 0; k < n && headerRead < 2; k++) {
                                    header[headerRead++] = buf[k];
                                }
                            }
                            fos.write(buf, 0, n);
                            downloaded += n;
                            int pct = totalBytes > 0
                                    ? Math.min(99, Math.max(3, (int) ((downloaded * 100L) / totalBytes)))
                                    : Math.min(95, 5 + (int) (downloaded / 65536));
                            if (pct > lastPct) {
                                lastPct = pct;
                                emitApkProgress(pct, "downloading", downloaded / 1024, Math.max(0, totalBytes / 1024));
                            }
                        }
                    }

                    // Validate genuine APK (ZIP magic bytes PK + minimum 200KB size)
                    if (headerRead < 2 || header[0] != 0x50 || header[1] != 0x4B || outFile.length() < 200000) {
                        try { outFile.delete(); } catch (Exception ignored) {}
                        throw new Exception("ডাউনলোডকৃত ফাইলটি বৈধ APK নয়");
                    }

                    emitApkProgress(100, "ready", outFile.length() / 1024, outFile.length() / 1024);
                    launchApkInstaller(outFile);
                } catch (Exception e) {
                    emitApkProgress(0, "error:" + (e.getMessage() == null ? "ডাউনলোড ব্যর্থ" : e.getMessage()), 0, 0);
                } finally {
                    if (conn != null) conn.disconnect();
                    apkDownloading = false;
                }
            }).start();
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
