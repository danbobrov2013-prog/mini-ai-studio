package com.iskra.studio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Основная Activity приложения QUANTUM AI.
 * Загружает локальную веб-студию из assets/www/index.html (работает офлайн в Демо-режиме
 * и подключается к Gemini API напрямую при вводе ключа пользователем).
 */
public class MainActivity extends Activity {

    private static final String START_URL = "file:///android_asset/www/index.html";
    private static final int REQUEST_SAVE_HTML = 1001;

    private WebView webView;
    private FrameLayout rootLayout;
    private String pendingSaveHtml = null;
    private ModelStore modelStore;
    private final ExecutorService aiExecutor = Executors.newSingleThreadExecutor();

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#FFFFFF"));

        webView = new WebView(this);
        rootLayout.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(rootLayout);

        modelStore = new ModelStore(this);
        applySystemBarInsets();
        applyThemeColors("light");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() != null ? uri.getScheme() : "";
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    openInBrowser(uri.toString());
                    return true;
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                return super.onJsAlert(view, url, message, result);
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                return super.onJsConfirm(view, url, message, result);
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    /**
     * Корректные отступы под системные панели и клавиатуру (включая Android 15/16 edge-to-edge).
     */
    private void applySystemBarInsets() {
        rootLayout.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom()
                );
            }
            return insets;
        });
    }

    @SuppressWarnings("deprecation")
    private void applyThemeColors(String theme) {
        boolean isDark = "dark".equals(theme);
        int bgColor = Color.parseColor(isDark ? "#181A1E" : "#FFFFFF");

        rootLayout.setBackgroundColor(bgColor);
        webView.setBackgroundColor(bgColor);

        Window window = getWindow();
        window.setStatusBarColor(bgColor);
        window.setNavigationBarColor(bgColor);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isDark ? 0 : mask, mask);
            }
        } else {
            int flags = window.getDecorView().getSystemUiVisibility();
            if (isDark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
    }

    private void openInBrowser(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Не удалось открыть ссылку", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_SAVE_HTML && resultCode == RESULT_OK && data != null && data.getData() != null) {
            if (pendingSaveHtml != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out != null) {
                        out.write(pendingSaveHtml.getBytes(StandardCharsets.UTF_8));
                        Toast.makeText(this, "Файл index.html сохранён", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(this, "Ошибка сохранения файла", Toast.LENGTH_SHORT).show();
                } finally {
                    pendingSaveHtml = null;
                }
            }
        } else if (requestCode == REQUEST_SAVE_HTML) {
            pendingSaveHtml = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    /**
     * Мост между JavaScript (app.js) и нативными функциями Android.
     */
    private class AndroidBridge {

        @JavascriptInterface
        public void saveHtml(String html, String filename) {
            runOnUiThread(() -> {
                pendingSaveHtml = html != null ? html : "";
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("text/html");
                intent.putExtra(Intent.EXTRA_TITLE, (filename != null && !filename.isEmpty()) ? filename : "index.html");
                try {
                    startActivityForResult(intent, REQUEST_SAVE_HTML);
                } catch (Exception e) {
                    pendingSaveHtml = null;
                    Toast.makeText(MainActivity.this, "Не удалось открыть сохранение файла", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void shareHtml(String html, String filename) {
            runOnUiThread(() -> {
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("text/plain");
                share.putExtra(Intent.EXTRA_SUBJECT, (filename != null && !filename.isEmpty()) ? filename : "index.html");
                share.putExtra(Intent.EXTRA_TEXT, html != null ? html : "");
                try {
                    startActivity(Intent.createChooser(share, "Поделиться HTML-кодом"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Не удалось поделиться", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void copyText(String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("HTML", text != null ? text : ""));
                    Toast.makeText(MainActivity.this, "HTML скопирован", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void openExternal(String url) {
            runOnUiThread(() -> openInBrowser(url));
        }

        @JavascriptInterface
        public void setTheme(String theme) {
            runOnUiThread(() -> applyThemeColors(theme));
        }

        @JavascriptInterface
        public String getModelStatus() {
            return modelStore != null ? modelStore.statusJson() : "{\"installed\":false,\"downloading\":false}";
        }

        @JavascriptInterface
        public boolean downloadBaseModel() {
            if (modelStore == null) return false;
            return modelStore.startDownload(new ModelStore.Listener() {
                @Override
                public void onProgress(long downloaded, long total) {
                    runOnUiThread(() -> {
                        if (webView != null) webView.evaluateJavascript(
                            "window.quantumModelProgress && window.quantumModelProgress(" + downloaded + "," + total + ");", null);
                    });
                }

                @Override
                public void onComplete(boolean success, String message) {
                    runOnUiThread(() -> {
                        if (webView != null) {
                            String safeMessage = org.json.JSONObject.quote(message != null ? message : "");
                            webView.evaluateJavascript(
                                "window.quantumModelComplete && window.quantumModelComplete(" + success + "," + safeMessage + ");", null);
                        }
                    });
                }
            });
        }

        @JavascriptInterface
        public void cancelModelDownload() {
            if (modelStore != null) modelStore.cancelDownload();
        }

        @JavascriptInterface
        public boolean isLocalEngineAvailable() {
            return NativeEngine.isAvailable();
        }

        @JavascriptInterface
        public boolean generateLocal(String requestId, String prompt, String systemPrompt) {
            if (modelStore == null || !modelStore.isInstalled() || !NativeEngine.isAvailable()) return false;
            aiExecutor.execute(() -> {
                String result;
                try {
                    if (!NativeEngine.isLoaded()) {
                        String loadResult = NativeEngine.loadModel(modelStore.getModelPath());
                        if (loadResult == null || !loadResult.startsWith("OK:")) {
                            throw new IllegalStateException(loadResult != null ? loadResult : "Не удалось загрузить модель.");
                        }
                    }
                    if (modelStore.hasAdapter()) {
                        String adapterResult = NativeEngine.loadAdapter(modelStore.getAdapterPath());
                        if (adapterResult == null || !adapterResult.startsWith("OK:")) {
                            throw new IllegalStateException(adapterResult != null ? adapterResult : "Не удалось загрузить адаптер ZENX-1.");
                        }
                    }
                    result = NativeEngine.generate(systemPrompt, prompt);
                    if (result == null || result.startsWith("ERROR:")) {
                        throw new IllegalStateException(result != null ? result : "Модель не вернула ответ.");
                    }
                    final String answer = result;
                    runOnUiThread(() -> {
                        if (webView != null) {
                            webView.evaluateJavascript("window.quantumLocalReply && window.quantumLocalReply("
                                    + org.json.JSONObject.quote(requestId) + ","
                                    + org.json.JSONObject.quote(answer) + ",null);", null);
                        }
                    });
                } catch (Throwable error) {
                    final String message = error.getMessage() != null ? error.getMessage() : "Ошибка локальной генерации.";
                    runOnUiThread(() -> {
                        if (webView != null) {
                            webView.evaluateJavascript("window.quantumLocalReply && window.quantumLocalReply("
                                    + org.json.JSONObject.quote(requestId) + ",null,"
                                    + org.json.JSONObject.quote(message) + ");", null);
                        }
                    });
                }
            });
            return true;
        }
    }
}
