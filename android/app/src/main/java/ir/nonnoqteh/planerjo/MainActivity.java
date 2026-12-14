package ir.nonnoqteh.planerjo;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private final AtomicBoolean isDownloadingApk = new AtomicBoolean(false);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);

        boolean systemDark =
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        applySystemBarTheme(systemDark);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings settings = webView.getSettings();
            if (settings != null) {
                settings.setTextZoom(100);
            }
            webView.addJavascriptInterface(new AndroidThemeBridge(), "PlanerjoNative");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){return Boolean(window.__planerjoHandleBack && window.__planerjoHandleBack());})()",
                        result -> {
                            if (!"true".equals(result)) {
                                moveTaskToBack(true);
                            }
                        }
                    );
                } else {
                    moveTaskToBack(true);
                }
            }
        });

        handleOAuthDeepLink(getIntent());
        cleanupStaleApkFiles();
    }

    private void cleanupStaleApkFiles() {
        new Thread(() -> {
            try {
                File updatesDir = new File(getFilesDir(), "updates");
                if (!updatesDir.exists() || !updatesDir.isDirectory()) return;
                File[] files = updatesDir.listFiles();
                if (files == null) return;
                for (File f : files) {
                    if (f.isFile() && (f.getName().endsWith(".apk") || f.getName().endsWith(".part"))) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            } catch (Exception ignored) {
            }
        }).start();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOAuthDeepLink(intent);
    }

    private void handleOAuthDeepLink(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        Uri data = intent.getData();
        if (!"ir.nonnoqteh.planerjo".equals(data.getScheme()) || !"oauth".equals(data.getHost())) {
            return;
        }
        String ticket = data.getQueryParameter("oauth_ticket");
        if (ticket == null || ticket.isEmpty()) return;
        intent.setData(null);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            String quoted = JSONObject.quote(ticket);
            String target = "https://localhost/?oauth_ticket=" + Uri.encode(ticket);
            String js = "(function(){"
                + "window.__planerjoPendingOAuthTicket=" + quoted + ";"
                + "if(typeof window.__planerjoReceiveOAuthTicket==='function'){"
                + "window.__planerjoReceiveOAuthTicket(" + quoted + ");return 'handled';"
                + "}"
                + "return 'reload';"
                + "})()";
            webView.post(() -> webView.evaluateJavascript(js, result -> {
                if (!"\"handled\"".equals(result)) {
                    webView.loadUrl(target);
                }
            }));
        }
    }

    private void applySystemBarTheme(boolean isDark) {
        int bgColor = isDark ? 0xFF0B0B0B : 0xFFF4F4F4;
        View decor = getWindow().getDecorView();
        decor.setBackgroundColor(bgColor);
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(bgColor);
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setBackgroundColor(bgColor);
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), decor);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    private void emitApkUpdateEvent(String state, int progress, String message) {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        String safeState = JSONObject.quote(state == null ? "" : state);
        String safeMsg = JSONObject.quote(message == null ? "" : message);
        String js = "window.dispatchEvent(new CustomEvent('planerjo-apk-update',{detail:{state:"
            + safeState
            + ",progress:"
            + progress
            + ",message:"
            + safeMsg
            + "}}));";
        this.bridge.getWebView().post(() -> this.bridge.getWebView().evaluateJavascript(js, null));
    }

    private void downloadApkAndInstall(String apkUrl) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
            emitApkUpdateEvent("permission_required", 0, "");
            runOnUiThread(() -> {
                try {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(permIntent);
                } catch (Exception ignored) {
                }
            });
            return;
        }

        if (!isDownloadingApk.compareAndSet(false, true)) {
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            File updatesDir = new File(getFilesDir(), "updates");
            if (!updatesDir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                updatesDir.mkdirs();
            }
            File outFile = new File(updatesDir, "planerjo-update.apk");
            File tmpFile = new File(updatesDir, "planerjo-update.apk.part");
            try {
                emitApkUpdateEvent("downloading", 0, "");
                String currentUrl = apkUrl;
                int redirects = 0;
                int statusCode = 0;
                while (redirects < 5) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestProperty("User-Agent", "PlanerJo-Android");
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setInstanceFollowRedirects(false);
                    statusCode = conn.getResponseCode();
                    if (statusCode == HttpURLConnection.HTTP_MOVED_TEMP
                        || statusCode == HttpURLConnection.HTTP_MOVED_PERM
                        || statusCode == 307
                        || statusCode == 308) {
                        String nextLoc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLoc == null || nextLoc.isEmpty()) break;
                        currentUrl = new URL(url, nextLoc).toString();
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null || statusCode < 200 || statusCode >= 300) {
                    emitApkUpdateEvent("error", 0, "خطا در دانلود فایل از سرور");
                    return;
                }

                long total = conn.getContentLengthLong();
                long downloaded = 0;
                int lastPct = -1;
                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(tmpFile)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (total > 0) {
                            int pct = (int) Math.min(99, (downloaded * 100L) / total);
                            if (pct != lastPct && (pct - lastPct >= 2 || pct == 99)) {
                                lastPct = pct;
                                emitApkUpdateEvent("downloading", pct, "");
                            }
                        } else {
                            int approx = (int) Math.min(90, 5 + (downloaded / 102400L));
                            if (approx != lastPct) {
                                lastPct = approx;
                                emitApkUpdateEvent("downloading", approx, "");
                            }
                        }
                    }
                    out.flush();
                }

                if (downloaded <= 0) {
                    emitApkUpdateEvent("error", 0, "فایل دریافت‌شده خالی است");
                    return;
                }

                if (outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    outFile.delete();
                }
                if (!tmpFile.renameTo(outFile)) {
                    emitApkUpdateEvent("error", 0, "خطا در آماده‌سازی فایل نصبی");
                    return;
                }

                emitApkUpdateEvent("installing", 100, "");
                Uri contentUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    outFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
                installIntent.addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION
                );
                runOnUiThread(() -> {
                    try {
                        startActivity(installIntent);
                    } catch (Exception e) {
                        emitApkUpdateEvent("error", 0, "امکان اجرای نصب‌کننده اندروید وجود ندارد");
                    }
                });
            } catch (Exception e) {
                if (tmpFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmpFile.delete();
                }
                emitApkUpdateEvent("error", 0, "دریافت نسخه جدید ناموفق بود");
            } finally {
                if (conn != null) conn.disconnect();
                isDownloadingApk.set(false);
            }
        }).start();
    }

    private class AndroidThemeBridge {
        @JavascriptInterface
        public void setTheme(boolean isDark) {
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public void openExternal(String url) {
            if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
                return;
            }
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public String getAppVersionJson() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode()
                    : info.versionCode;
                String name = info.versionName != null ? info.versionName : "1.0";
                return "{\"versionCode\":" + code + ",\"versionName\":\"" + name.replace("\"", "") + "\"}";
            } catch (Exception e) {
                return "{\"versionCode\":1,\"versionName\":\"1.0\"}";
            }
        }

        @JavascriptInterface
        public boolean canInstallPackages() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || getPackageManager().canRequestPackageInstalls();
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String url) {
            if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
                emitApkUpdateEvent("error", 0, "آدرس فایل نصبی معتبر نیست");
                return;
            }
            downloadApkAndInstall(url);
        }
    }
}
