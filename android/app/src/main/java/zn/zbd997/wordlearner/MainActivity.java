package zn.zbd997.wordlearner;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity {

    private static final String TAG = "WordLearner";
    private static final String CHANNEL_ID = "word_learning_notifications";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1;
    private static final int BACKUP_REQUEST_CODE = 2;
    private static final int PERMISSION_REQUEST_CODE = 100;
    private static final int NOTIFICATION_PERMISSION_REQUEST_CODE = 200;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private String cameraPhotoPath;
    private String pendingBackup;
    private NotificationManager notificationManager;
    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;
    private String pendingSharedText;
    private boolean pageReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        notificationManager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);

        initNativeTts();
        handleShareIntent(getIntent());
        setupWebView();
        requestPermissions();
        createNotificationChannel();

        webView.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
        dispatchPendingShare();
    }

    private void initNativeTts() {
        try {
            nativeTts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS && nativeTts != null) {
                    int res = nativeTts.setLanguage(Locale.US);
                    ttsReady = (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED);
                } else {
                    ttsReady = false;
                }
            });
        } catch (Exception e) {
            Log.w(TAG, "Native TTS init failed", e);
            ttsReady = false;
        }
    }

    private void handleShareIntent(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_SEND.equals(intent.getAction()) && "text/plain".equals(intent.getType())) {
            String shared = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (shared != null && !shared.trim().isEmpty()) {
                pendingSharedText = shared.trim();
            }
        }
    }

    private void dispatchPendingShare() {
        if (!pageReady || pendingSharedText == null || webView == null) return;
        final String text = pendingSharedText;
        pendingSharedText = null;
        final String js = "if(window.StudyNotes && typeof StudyNotes.receiveSharedText==='function'){StudyNotes.receiveSharedText(" + JSONObject.quote(text) + ");}";
        webView.postDelayed(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        }, 350);
    }

    private void setupWebView() {
        WebSettings webSettings = webView.getSettings();

        webSettings.setJavaScriptEnabled(true);
        webSettings.setDomStorageEnabled(true);
        webSettings.setDatabaseEnabled(true);
        webSettings.setCacheMode(WebSettings.LOAD_DEFAULT);
        webSettings.setAllowFileAccess(true);
        webSettings.setAllowContentAccess(true);
        webSettings.setAllowFileAccessFromFileURLs(true);
        webSettings.setAllowUniversalAccessFromFileURLs(true);
        webSettings.setMediaPlaybackRequiresUserGesture(false);
        webSettings.setBuiltInZoomControls(true);
        webSettings.setDisplayZoomControls(false);
        webSettings.setSupportZoom(true);
        webSettings.setUseWideViewPort(true);
        webSettings.setLoadWithOverviewMode(true);
        webSettings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        webSettings.setTextZoom(100);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setBackgroundColor(Color.parseColor("#f4f6fb"));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }

        // 注入原生通知桥、界面桥与离线 TTS 桥
        webView.addJavascriptInterface(new NotificationBridge(), "AndroidNotification");
        webView.addJavascriptInterface(new UIBridge(), "AndroidUI");
        webView.addJavascriptInterface(new TTSBridge(), "AndroidTTS");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try {
                        Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        startActivity(browserIntent);
                        return true;
                    } catch (Exception e) {
                        view.loadUrl(url);
                        return true;
                    }
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageReady = true;
                dispatchPendingShare();
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                Log.e(TAG, "WebView error: " + description);
                Toast.makeText(MainActivity.this, "加载错误: " + description, Toast.LENGTH_SHORT).show();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {

            @RequiresApi(api = Build.VERSION_CODES.LOLLIPOP)
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;

                Intent intent;
                if (fileChooserParams.isCaptureEnabled()) {
                    intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    if (intent.resolveActivity(getPackageManager()) != null) {
                        File photoFile = null;
                        try {
                            photoFile = createImageFile();
                        } catch (IOException ex) {
                            Log.e(TAG, "Error creating image file", ex);
                        }

                        if (photoFile != null) {
                            cameraPhotoPath = photoFile.getAbsolutePath();
                            ContentValues values = new ContentValues();
                            values.put(MediaStore.Images.Media.TITLE, "Photo");
                            values.put(MediaStore.Images.Media.DESCRIPTION, "From WordLearner");
                            Uri photoURI = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                            intent.putExtra(MediaStore.EXTRA_OUTPUT, photoURI);
                        }
                    }
                } else {
                    intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        "text/plain",
                        "text/csv",
                        "application/json",
                        "*/*"
                    });
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false);
                }

                Intent chooserIntent = Intent.createChooser(intent, "选择文件");
                Intent[] extraIntents = getExtraFileIntents();
                if (extraIntents.length > 0) {
                    chooserIntent.putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents);
                }

                try {
                    startActivityForResult(chooserIntent, FILE_CHOOSER_REQUEST_CODE);
                } catch (Exception e) {
                    Log.e(TAG, "Error starting file chooser", e);
                    Toast.makeText(MainActivity.this, "无法打开文件选择器", Toast.LENGTH_SHORT).show();
                    MainActivity.this.filePathCallback = null;
                }

                return true;
            }

            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                super.onProgressChanged(view, newProgress);
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            Log.d(TAG, "Download requested: " + url);
            Toast.makeText(MainActivity.this, "文件将开始下载", Toast.LENGTH_SHORT).show();
        });

    }

    // ==================== 原生界面桥 ====================
    private class UIBridge {
        @JavascriptInterface
        public void saveBackup(String filename, String json) {
            runOnUiThread(() -> {
                if (!"file:///android_asset/www/index.html".equals(webView.getUrl()) || pendingBackup != null) return;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                pendingBackup = json;
                try {
                    startActivityForResult(intent, BACKUP_REQUEST_CODE);
                } catch (android.content.ActivityNotFoundException error) {
                    pendingBackup = null;
                    Toast.makeText(MainActivity.this, "无法打开文件保存窗口", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void setSystemBars(String hexColor, boolean isDark) {
            runOnUiThread(() -> {
                try {
                    int color = Color.parseColor(isDark ? "#0b1120" : "#eef2ff");
                    if (webView != null) {
                        webView.setBackgroundColor(Color.parseColor(isDark ? "#0b1120" : "#f4f6fb"));
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        Window window = getWindow();
                        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
                        window.setStatusBarColor(color);
                        window.setNavigationBarColor(Color.parseColor(isDark ? "#0f172a" : "#ffffff"));
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        View decor = getWindow().getDecorView();
                        int flags = decor.getSystemUiVisibility();
                        if (isDark) {
                            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        } else {
                            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            if (isDark) {
                                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            } else {
                                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            }
                        }
                        decor.setSystemUiVisibility(flags);
                    }
                } catch (Exception e) {
                    Log.w(TAG, "setSystemBars error", e);
                }
            });
        }
    }

    // ==================== 原生通知桥 ====================
    private class NotificationBridge {

        @JavascriptInterface
        public boolean isSupported() {
            return true;
        }

        @JavascriptInterface
        public boolean hasPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
            }
            return true;
        }

        @JavascriptInterface
        public void requestPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                runOnUiThread(() -> {
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.POST_NOTIFICATIONS},
                            NOTIFICATION_PERMISSION_REQUEST_CODE
                        );
                    }
                });
            }
        }

        @JavascriptInterface
        public void showNotification(String title, String body) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                        Log.w(TAG, "通知权限未授予，无法弹出通知");
                        return;
                    }
                }

                Intent intent = new Intent(MainActivity.this, MainActivity.class);
                intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent pendingIntent = PendingIntent.getActivity(
                    MainActivity.this, 0, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                NotificationCompat.Builder builder = new NotificationCompat.Builder(MainActivity.this, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent);

                notificationManager.notify((int) System.currentTimeMillis(), builder.build());
            });
        }
    }

    // ==================== 通知渠道 ====================

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "单词学习提醒",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("单词学习系统的复习提醒与通知");
            channel.enableVibration(true);
            notificationManager.createNotificationChannel(channel);
        }
    }

    // ==================== 权限请求 ====================

    private Intent[] getExtraFileIntents() {
        return new Intent[0];
    }

    private File createImageFile() throws IOException {
        String timeStamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault()).format(new Date());
        String imageFileName = "JPEG_" + timeStamp + "_";
        File storageDir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        return File.createTempFile(imageFileName, ".jpg", storageDir);
    }

    private void requestPermissions() {
        String[] permissions;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions = new String[]{
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO
            };
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            permissions = new String[]{
                Manifest.permission.READ_EXTERNAL_STORAGE,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            };
        } else {
            return;
        }

        boolean needRequest = false;
        for (String permission : permissions) {
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
                needRequest = true;
                break;
            }
        }

        if (needRequest) {
            ActivityCompat.requestPermissions(this, permissions, PERMISSION_REQUEST_CODE);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQUEST_CODE) {
            boolean allGranted = true;
            for (int result : grantResults) {
                if (result != PackageManager.PERMISSION_GRANTED) {
                    allGranted = false;
                    break;
                }
            }
            if (!allGranted) {
                Toast.makeText(this, "部分权限未授予，文件导入功能可能受限", Toast.LENGTH_LONG).show();
            }
        }
        if (requestCode == NOTIFICATION_PERMISSION_REQUEST_CODE) {
            for (int result : grantResults) {
                if (result == PackageManager.PERMISSION_GRANTED) {
                    // 通知权限授予后，通知 JS 重新检查
                    webView.evaluateJavascript(
                        "if(window.NotificationManager) NotificationManager._onPermissionGranted();",
                        null
                    );
                    return;
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == BACKUP_REQUEST_CODE) {
            String backup = pendingBackup;
            pendingBackup = null;
            if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) return;
            if (backup == null) {
                Toast.makeText(this, "备份已中断，请重新导出", Toast.LENGTH_SHORT).show();
                return;
            }
            try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                if (output == null) throw new IOException("Could not open backup document");
                output.write(backup.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | SecurityException error) {
                Log.w(TAG, "Could not save backup", error);
                Toast.makeText(this, "备份保存失败", Toast.LENGTH_SHORT).show();
                return;
            }
            Toast.makeText(this, "备份已保存", Toast.LENGTH_SHORT).show();
            return;
        }

        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback == null) {
                return;
            }

            Uri[] results = null;

            if (resultCode == Activity.RESULT_OK) {
                if (data != null) {
                    String dataString = data.getDataString();
                    ClipData clipData = data.getClipData();

                    if (clipData != null) {
                        results = new Uri[clipData.getItemCount()];
                        for (int i = 0; i < clipData.getItemCount(); i++) {
                            ClipData.Item item = clipData.getItemAt(i);
                            results[i] = item.getUri();
                        }
                    }

                    if (dataString != null) {
                        results = new Uri[]{Uri.parse(dataString)};
                    }
                } else if (cameraPhotoPath != null) {
                    File file = new File(cameraPhotoPath);
                    if (file.exists()) {
                        results = new Uri[]{Uri.fromFile(file)};
                    }
                }
            }

            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            cameraPhotoPath = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){return !!(window.__handleAndroidBack && window.__handleAndroidBack());})()",
                value -> {
                    if ("true".equals(value)) {
                        return;
                    }
                    if (webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        MainActivity.super.onBackPressed();
                    }
                }
            );
            return;
        }
        super.onBackPressed();
    }

    // 原生离线 TTS 桥（解决部分安卓 WebView 无声与断网朗读问题）
    private class TTSBridge {
        @JavascriptInterface
        public boolean isReady() {
            return ttsReady && nativeTts != null;
        }

        @JavascriptInterface
        public boolean speak(String text, float rate, String lang) {
            if (!ttsReady || nativeTts == null || text == null || text.trim().isEmpty()) return false;
            try {
                Locale target = "en-GB".equalsIgnoreCase(lang) ? Locale.UK : Locale.US;
                nativeTts.setLanguage(target);
                float clampedRate = Math.max(0.5f, Math.min(2.0f, rate > 0 ? rate : 1.0f));
                nativeTts.setSpeechRate(clampedRate);
                nativeTts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, "wl_" + System.currentTimeMillis());
                return true;
            } catch (Exception e) {
                Log.w(TAG, "Native TTS speak failed", e);
                return false;
            }
        }

        @JavascriptInterface
        public void stop() {
            if (nativeTts != null) {
                try { nativeTts.stop(); } catch (Exception ignored) {}
            }
        }
    }

    @Override
    protected void onDestroy() {
        if (nativeTts != null) {
            try {
                nativeTts.stop();
                nativeTts.shutdown();
            } catch (Exception ignored) {}
            nativeTts = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.removeAllViews();
            webView.destroy();
        }
        super.onDestroy();
    }
}
