package com.acharya.dhunropasal;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String APP_LINK_HOST = "adande017.github.io";
    private static final String APP_LINK_CALLBACK_PATH = "/acharya-dhunro-pasal/auth-callback";
    private static final String SUPABASE_AUTH_HOST = "wcsmynjxwfsvnzozsiuq.supabase.co";
    private static final Pattern WHATSAPP_PATH_PATTERN = Pattern.compile("^/[0-9]{7,15}/?$");

    private final Object authPayloadLock = new Object();
    private volatile String pendingAuthPayload = null;
    private final AtomicBoolean apkDownloadInProgress = new AtomicBoolean(false);
    private volatile File pendingApkInstallFile = null;

    static boolean isApprovedExternalUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty() || rawUrl.length() > 2048) return false;
        try {
            URI parsed = new URI(rawUrl);
            if (!"https".equalsIgnoreCase(parsed.getScheme())) return false;
            if (parsed.getUserInfo() != null || parsed.getPort() != -1) return false;

            String host = parsed.getHost();
            if (host == null) return false;
            String normalizedHost = host.toLowerCase(Locale.ROOT);

            String rawPath = parsed.getRawPath();
            String decodedPath = parsed.getPath();
            if (rawPath == null || decodedPath == null) return false;
            if (rawPath.contains("..") || decodedPath.contains("..") || decodedPath.contains("\\")) {
                return false;
            }

            if (APP_LINK_HOST.equals(normalizedHost)) {
                return "/acharya-dhunro-pasal".equals(decodedPath)
                    || decodedPath.startsWith("/acharya-dhunro-pasal/");
            }
            if ("github.com".equals(normalizedHost)) {
                return "/Adande017".equals(decodedPath)
                    || decodedPath.startsWith("/Adande017/");
            }
            if ("wa.me".equals(normalizedHost)) {
                return WHATSAPP_PATH_PATTERN.matcher(decodedPath).matches();
            }
            return false;
        } catch (Exception ignored) {
            return false;
        }
    }

    static boolean isApprovedApkDownloadUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty() || rawUrl.length() > 2048) return false;
        try {
            URI parsed = new URI(rawUrl);
            if (!"https".equalsIgnoreCase(parsed.getScheme())) return false;
            if (parsed.getUserInfo() != null || parsed.getPort() != -1) return false;

            String host = parsed.getHost();
            String path = parsed.getPath();
            if (host == null || path == null) return false;
            if (path.contains("..") || path.contains("\\") || !path.toLowerCase(Locale.ROOT).endsWith(".apk")) {
                return false;
            }

            String normalizedHost = host.toLowerCase(Locale.ROOT);
            if ("github.com".equals(normalizedHost)) {
                return path.startsWith("/Adande017/acharya-dhunro-pasal/releases/download/");
            }
            if (APP_LINK_HOST.equals(normalizedHost)) {
                return path.startsWith("/acharya-dhunro-pasal/");
            }
            return false;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean isAllowedApkRedirectHost(String host) {
        if (host == null) return false;
        String h = host.toLowerCase(Locale.ROOT);
        return "github.com".equals(h)
            || APP_LINK_HOST.equals(h)
            || "githubusercontent.com".equals(h)
            || h.endsWith(".githubusercontent.com");
    }

    static boolean isApprovedOAuthUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty() || rawUrl.length() > 4096) return false;
        try {
            URI parsed = new URI(rawUrl);
            if (!"https".equalsIgnoreCase(parsed.getScheme())) return false;
            if (parsed.getUserInfo() != null || parsed.getPort() != -1) return false;

            String host = parsed.getHost();
            if (host == null || !SUPABASE_AUTH_HOST.equals(host.toLowerCase(Locale.ROOT))) {
                return false;
            }
            if (!"/auth/v1/authorize".equals(parsed.getPath())) return false;

            Uri androidUri = Uri.parse(rawUrl);
            return "google".equals(androidUri.getQueryParameter("provider"));
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean isTrustedWebViewOrigin() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) return false;
        String currentUrl = webView.getUrl();
        if (currentUrl == null) return false;
        return currentUrl.startsWith("https://localhost/")
            || currentUrl.equals("https://localhost")
            || currentUrl.startsWith("http://localhost/")
            || currentUrl.equals("http://localhost");
    }

    private boolean verifyTrustedOriginFromWorker() {
        AtomicBoolean trusted = new AtomicBoolean(false);
        CountDownLatch latch = new CountDownLatch(1);
        runOnUiThread(() -> {
            try {
                trusted.set(isTrustedWebViewOrigin());
            } finally {
                latch.countDown();
            }
        });
        try {
            return latch.await(600, TimeUnit.MILLISECONDS) && trusted.get();
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private void launchBrowsableHttps(String validatedUrl) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(validatedUrl));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
            // Ignore if no browser handler is installed
        }
    }

    private void emitApkUpdateProgress(int percent, String status, String message) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null || !isTrustedWebViewOrigin()) return;
            try {
                JSONObject payload = new JSONObject();
                payload.put("percent", percent);
                payload.put("status", status);
                payload.put("message", message != null ? message : "");
                String js = "if (window.__onNativeApkUpdateProgress) { window.__onNativeApkUpdateProgress("
                    + payload.toString()
                    + "); }";
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // Ignore serialization errors
            }
        });
    }

    private void promptInstallApkFile(File apkFile) {
        if (apkFile == null || !apkFile.exists()) {
            emitApkUpdateProgress(0, "error", "Downloaded update package was not found.");
            return;
        }
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !getPackageManager().canRequestPackageInstalls()) {
                    pendingApkInstallFile = apkFile;
                    emitApkUpdateProgress(
                        100,
                        "permission_required",
                        "Allow 'Install unknown apps' once to finish updating inside the app."
                    );
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(permIntent);
                    return;
                }

                pendingApkInstallFile = null;
                Uri apkUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                emitApkUpdateProgress(100, "installing", "Opening Android system update prompt…");
                startActivity(installIntent);
            } catch (Exception err) {
                emitApkUpdateProgress(0, "error", "Could not open Android package installer.");
            }
        });
    }

    private void startInAppApkDownload(String validatedUrl) {
        if (!apkDownloadInProgress.compareAndSet(false, true)) {
            emitApkUpdateProgress(0, "busy", "An update download is already in progress.");
            return;
        }

        Thread worker = new Thread(() -> {
            HttpURLConnection conn = null;
            File tempFile = null;
            try {
                emitApkUpdateProgress(2, "downloading", "Connecting to release server…");
                String currentUrl = validatedUrl;
                int redirects = 0;
                while (redirects <= 5) {
                    URL url = new URL(currentUrl);
                    if (!"https".equalsIgnoreCase(url.getProtocol())
                        || !isAllowedApkRedirectHost(url.getHost())) {
                        throw new SecurityException("Untrusted redirect blocked.");
                    }
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("Accept", "application/octet-stream");
                    conn.connect();

                    int status = conn.getResponseCode();
                    if (status == HttpURLConnection.HTTP_MOVED_TEMP
                        || status == HttpURLConnection.HTTP_MOVED_PERM
                        || status == HttpURLConnection.HTTP_SEE_OTHER
                        || status == 307
                        || status == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || location.isEmpty()) {
                            throw new IllegalStateException("Redirect location missing.");
                        }
                        currentUrl = new URL(url, location).toString();
                        redirects++;
                        continue;
                    }
                    if (status != HttpURLConnection.HTTP_OK) {
                        throw new IllegalStateException("Release server returned HTTP " + status);
                    }
                    break;
                }

                if (conn == null) {
                    throw new IllegalStateException("Could not open release connection.");
                }

                int totalBytes = conn.getContentLength();
                File updatesDir = new File(getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IllegalStateException("Could not prepare update cache folder.");
                }
                tempFile = new File(updatesDir, "acharya-dhunro-pasal-update.apk.part");
                File finalFile = new File(updatesDir, "acharya-dhunro-pasal-update.apk");

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(tempFile)) {
                    byte[] buffer = new byte[16384];
                    long downloaded = 0;
                    int lastReportedPct = 2;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(98, Math.max(3, (downloaded * 100L) / totalBytes));
                            if (pct >= lastReportedPct + 3) {
                                lastReportedPct = pct;
                                emitApkUpdateProgress(pct, "downloading", "Downloading app update (" + pct + "%)…");
                            }
                        }
                    }
                    out.flush();
                }

                if (tempFile.length() < 100_000L) {
                    throw new IllegalStateException("Downloaded file is too small to be a valid APK.");
                }

                // Verify ZIP/APK magic header (PK\x03\x04)
                byte[] magic = new byte[4];
                try (FileInputStream fis = new FileInputStream(tempFile)) {
                    if (fis.read(magic) != 4
                        || magic[0] != 0x50
                        || magic[1] != 0x4B
                        || magic[2] != 0x03
                        || magic[3] != 0x04) {
                        throw new IllegalStateException("Downloaded package failed APK signature check.");
                    }
                }

                if (finalFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    finalFile.delete();
                }
                if (!tempFile.renameTo(finalFile)) {
                    throw new IllegalStateException("Could not finalize downloaded APK.");
                }
                tempFile = null;

                emitApkUpdateProgress(100, "downloaded", "Download complete. Launching installer…");
                promptInstallApkFile(finalFile);
            } catch (Exception err) {
                if (tempFile != null && tempFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempFile.delete();
                }
                String msg = err.getMessage() != null ? err.getMessage() : "In-app update download failed.";
                emitApkUpdateProgress(0, "error", msg);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
                apkDownloadInProgress.set(false);
            }
        }, "adp-inapp-apk-updater");
        worker.setDaemon(true);
        worker.start();
    }

    private class AndroidAppBridge {
        @JavascriptInterface
        public boolean openExternalUrl(String url) {
            if (!isApprovedExternalUrl(url)) {
                return false;
            }
            runOnUiThread(() -> {
                if (isTrustedWebViewOrigin()) {
                    launchBrowsableHttps(url);
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean openOAuthUrl(String url) {
            if (!isApprovedOAuthUrl(url)) {
                return false;
            }
            runOnUiThread(() -> {
                if (isTrustedWebViewOrigin()) {
                    launchBrowsableHttps(url);
                }
            });
            return true;
        }

        @JavascriptInterface
        public String getAppVersionName() {
            if (!verifyTrustedOriginFromWorker()) return "";
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName != null ? info.versionName : "";
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public int getAppVersionCode() {
            if (!verifyTrustedOriginFromWorker()) return 0;
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    return (int) info.getLongVersionCode();
                }
                //noinspection deprecation
                return info.versionCode;
            } catch (Exception ignored) {
                return 0;
            }
        }

        @JavascriptInterface
        public boolean downloadAndInstallApk(String url) {
            if (!isApprovedApkDownloadUrl(url)) {
                return false;
            }
            if (!verifyTrustedOriginFromWorker()) {
                return false;
            }
            startInAppApkDownload(url);
            return true;
        }

        @JavascriptInterface
        public boolean clearWebCacheAndReload() {
            if (!verifyTrustedOriginFromWorker()) {
                return false;
            }
            runOnUiThread(() -> {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null && isTrustedWebViewOrigin()) {
                    webView.clearCache(true);
                    webView.reload();
                }
            });
            return true;
        }

        @JavascriptInterface
        public String consumePendingAuthCode() {
            if (!verifyTrustedOriginFromWorker()) {
                return "";
            }
            synchronized (authPayloadLock) {
                String value = pendingAuthPayload;
                pendingAuthPayload = null;
                return value != null ? value : "";
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new AndroidAppBridge(), "AndroidApp");
        }

        captureAuthIntent(getIntent());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView currentWebView = getBridge() != null ? getBridge().getWebView() : null;
                if (currentWebView == null) {
                    finish();
                    return;
                }

                String url = currentWebView.getUrl();
                if (url != null && !isTrustedWebViewOrigin()) {
                    currentWebView.stopLoading();
                    currentWebView.loadUrl("https://localhost/");
                    return;
                }

                if (currentWebView.canGoBack()) {
                    currentWebView.goBack();
                } else {
                    finish();
                }
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        File waitingApk = pendingApkInstallFile;
        if (waitingApk != null && waitingApk.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || getPackageManager().canRequestPackageInstalls()) {
                promptInstallApkFile(waitingApk);
            }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureAuthIntent(intent);
    }

    private void captureAuthIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri data = intent.getData();
        if (data == null) return;

        // Accept ONLY Verified HTTPS App Link callback URLs with PKCE authorization code
        if (!"https".equalsIgnoreCase(data.getScheme())) return;
        if (!APP_LINK_HOST.equalsIgnoreCase(data.getHost())) return;
        String path = data.getPath();
        if (path == null
            || (!APP_LINK_CALLBACK_PATH.equals(path) && !(APP_LINK_CALLBACK_PATH + "/").equals(path))) {
            return;
        }

        String code = data.getQueryParameter("code");
        String error = data.getQueryParameter("error");
        String errorDescription = data.getQueryParameter("error_description");
        if ((code == null || code.isEmpty()) && (error == null || error.isEmpty())) {
            return;
        }

        try {
            JSONObject payload = new JSONObject();
            if (code != null && !code.isEmpty()) {
                payload.put("code", code);
            }
            if (error != null && !error.isEmpty()) {
                payload.put("error", error);
            }
            if (errorDescription != null && !errorDescription.isEmpty()) {
                payload.put("errorDescription", errorDescription);
            }
            String serialized = payload.toString();
            synchronized (authPayloadLock) {
                pendingAuthPayload = serialized;
            }

            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.post(() -> {
                    if (isTrustedWebViewOrigin()) {
                        webView.evaluateJavascript(
                            "if (window.__onNativeAuthCallback && window.AndroidApp) { var p = window.AndroidApp.consumePendingAuthCode(); if (p) { window.__onNativeAuthCallback(p); } }",
                            null
                        );
                    }
                });
            }
        } catch (Exception ignored) {
            // Never crash on malformed callback intents
        }
    }
}
