package com.acharya.dhunropasal;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.net.URI;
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
        public String consumePendingAuthCode() {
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
                if (!latch.await(500, TimeUnit.MILLISECONDS) || !trusted.get()) {
                    return "";
                }
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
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
