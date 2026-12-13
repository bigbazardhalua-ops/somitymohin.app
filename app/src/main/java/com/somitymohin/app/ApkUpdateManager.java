package com.somitymohin.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class ApkUpdateManager {
    public interface ProgressListener {
        void onProgress(int pct, String status, long dlKb, long totKb);
    }

    private final Activity activity;
    private final String prefsName;
    private final ProgressListener listener;
    private volatile boolean apkDownloading = false;
    private File pendingApkFile = null;

    public ApkUpdateManager(Activity activity, String prefsName, ProgressListener listener) {
        this.activity = activity;
        this.prefsName = prefsName;
        this.listener = listener;
    }

    private void emit(int pct, String status, long dlKb, long totKb) {
        if (listener != null) listener.onProgress(pct, status, dlKb, totKb);
    }

    public void onResumeCheckPendingInstall() {
        if (pendingApkFile == null) {
            String savedPath = activity.getSharedPreferences(prefsName, Context.MODE_PRIVATE).getString("pending_apk_path", "");
            if (savedPath != null && !savedPath.isEmpty()) {
                File f = new File(savedPath);
                if (f.exists() && f.length() >= 200000) pendingApkFile = f;
                else activity.getSharedPreferences(prefsName, Context.MODE_PRIVATE).edit().remove("pending_apk_path").apply();
            }
        }
        if (pendingApkFile != null && pendingApkFile.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.getPackageManager().canRequestPackageInstalls()) {
                File apkToInstall = pendingApkFile;
                pendingApkFile = null;
                activity.getSharedPreferences(prefsName, Context.MODE_PRIVATE).edit().remove("pending_apk_path").apply();
                launchApkInstaller(apkToInstall);
            }
        }
    }

    public String normalizeApkDownloadUrl(String raw) {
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

    public String parseDriveConfirmUrl(String html, String fallbackUrl) {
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

    public void launchApkInstaller(File apkFile) {
        activity.runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
                    pendingApkFile = apkFile;
                    activity.getSharedPreferences(prefsName, Context.MODE_PRIVATE).edit().putString("pending_apk_path", apkFile.getAbsolutePath()).apply();
                    emit(100, "need_permission", apkFile.length() / 1024, apkFile.length() / 1024);
                    Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName()));
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(permIntent);
                    return;
                }
                Uri apkUri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", apkFile);
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(apkUri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                emit(100, "installing", apkFile.length() / 1024, apkFile.length() / 1024);
                activity.startActivity(install);
            } catch (Exception e) {
                emit(0, "error:" + e.getMessage(), 0, 0);
            }
        });
    }

    public void downloadAndInstall(String rawUrl, String versionName) {
        if (apkDownloading) return;
        final String targetUrl = normalizeApkDownloadUrl(rawUrl);
        if (targetUrl.isEmpty() || !targetUrl.startsWith("https://")) {
            emit(0, "error:অবৈধ ডাউনলোড লিংক", 0, 0);
            return;
        }
        apkDownloading = true;
        emit(2, "downloading", 0, 0);
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                File updDir = new File(activity.getCacheDir(), "updates");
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
                        conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) FriendsSomityUpdater/2.1");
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
                        emit(4, "downloading", 0, 0);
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
                            emit(pct, "downloading", downloaded / 1024, Math.max(0, totalBytes / 1024));
                        }
                    }
                }

                // Validate genuine APK (ZIP magic bytes PK + minimum 200KB size)
                if (headerRead < 2 || header[0] != 0x50 || header[1] != 0x4B || outFile.length() < 200000) {
                    try { outFile.delete(); } catch (Exception ignored) {}
                    throw new Exception("ডাউনলোডকৃত ফাইলটি বৈধ APK নয়");
                }

                emit(100, "ready", outFile.length() / 1024, outFile.length() / 1024);
                launchApkInstaller(outFile);
            } catch (Exception e) {
                emit(0, "error:" + (e.getMessage() == null ? "ডাউনলোড ব্যর্থ" : e.getMessage()), 0, 0);
            } finally {
                if (conn != null) conn.disconnect();
                apkDownloading = false;
            }
        }).start();
    }
}
