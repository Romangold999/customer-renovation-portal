package ru.romgold.renovationmaster;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.util.Base64;
import android.database.Cursor;
import android.provider.OpenableColumns;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.UUID;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 4107;
    private static final String PENDING_FILES_DIR = "pending_webview_uploads";
    private static final String PORTAL_HOST = "romangold999.github.io";
    private static final String PORTAL_PATH = "/customer-renovation-portal/";
    private WebView webView;
    private ValueCallback<Uri[]> uploadCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(17, 19, 21));
        getWindow().setNavigationBarColor(Color.rgb(17, 19, 21));

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && PORTAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if ("https".equalsIgnoreCase(uri.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                }
                return true;
            }
        });

        webView.addJavascriptInterface(new NativePendingFilesBridge(), "RenovationNativeFiles");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (uploadCallback != null) uploadCallback.onReceiveValue(null);
                uploadCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    Intent chooser = Intent.createChooser(
                            intent,
                            params.getTitle() == null ? "Выберите файл" : params.getTitle()
                    );
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(chooser, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception ex) {
                    try {
                        Intent fallback = new Intent(Intent.ACTION_GET_CONTENT);
                        fallback.addCategory(Intent.CATEGORY_OPENABLE);
                        String[] accepted = params.getAcceptTypes();
                        String mime = "*/*";
                        if (accepted != null) {
                            for (String type : accepted) {
                                if (type != null && !type.trim().isEmpty()) {
                                    mime = type.trim();
                                    break;
                                }
                            }
                        }
                        fallback.setType(mime);
                        fallback.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                                params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                        startActivityForResult(Intent.createChooser(fallback, "Выберите файл"),
                                FILE_CHOOSER_REQUEST);
                        return true;
                    } catch (Exception fallbackError) {
                        uploadCallback = null;
                        callback.onReceiveValue(null);
                        return false;
                    }
                }
            }
        });

        setContentView(webView);
        // Restore WebView navigation state when Android recreates this Activity
        // while the system file picker is in the foreground.
        boolean restored = false;
        if (savedInstanceState != null) {
            try {
                restored = webView.restoreState(savedInstanceState) != null;
            } catch (Exception ignored) {
                restored = false;
            }
        }
        // The APK is the master's native shell; authentication and data are shared
        // with the production portal instead of a stale localStorage copy.
        if (!restored) {
            webView.loadUrl("https://" + PORTAL_HOST + PORTAL_PATH + "?mode=master&build=0.2.9");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && uploadCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    results = new Uri[clip.getItemCount()];
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        results[i] = clip.getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[] { data.getData() };
                }
            }
            if ((results == null || results.length == 0) && resultCode == RESULT_OK) {
                results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            }
            ValueCallback<Uri[]> callback = uploadCallback;
            uploadCallback = null;
            if (callback != null) {
                callback.onReceiveValue(results);
            } else if (results != null && results.length > 0) {
                // Activity may have been recreated while Android's picker was open.
                persistPendingFiles(results);
            }
        }
    }

    private File pendingFilesDirectory() {
        File dir = new File(getFilesDir(), PENDING_FILES_DIR);
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private String displayName(Uri uri) {
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(uri, null, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                int column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (column >= 0) return cursor.getString(column);
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }
        String fallback = uri.getLastPathSegment();
        return fallback == null ? "photo" : fallback;
    }

    private void persistPendingFiles(Uri[] uris) {
        File dir = pendingFilesDirectory();
        File[] previous = dir.listFiles();
        if (previous != null) for (File file : previous) file.delete();
        JSONArray metadata = new JSONArray();
        for (Uri uri : uris) {
            if (uri == null) continue;
            String id = UUID.randomUUID().toString().replace("-", "");
            String name = displayName(uri);
            String mime = getContentResolver().getType(uri);
            if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
            File target = new File(dir, id);
            long total = 0;
            try (InputStream input = getContentResolver().openInputStream(uri);
                 FileOutputStream output = new FileOutputStream(target)) {
                if (input == null) throw new IllegalStateException("Cannot open selected file");
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    total += count;
                    if (total > 25L * 1024L * 1024L) throw new IllegalStateException("Selected file exceeds 25 MB");
                    output.write(buffer, 0, count);
                }
                JSONObject item = new JSONObject();
                item.put("id", id);
                item.put("name", name);
                item.put("type", mime);
                item.put("size", total);
                item.put("lastModified", System.currentTimeMillis());
                metadata.put(item);
            } catch (Exception error) {
                target.delete();
                android.util.Log.e("RenovationMaster", "Could not preserve selected file " + name, error);
            }
        }
        try (FileOutputStream output = new FileOutputStream(new File(dir, "index.json"))) {
            output.write(metadata.toString().getBytes("UTF-8"));
        } catch (Exception error) {
            android.util.Log.e("RenovationMaster", "Could not save pending file index", error);
        }
    }

    private byte[] readFileBytes(File file) throws Exception {
        try (FileInputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[64 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toByteArray();
        }
    }

    private class NativePendingFilesBridge {
        @JavascriptInterface
        public String getPendingFiles() {
            File index = new File(pendingFilesDirectory(), "index.json");
            if (!index.isFile()) return "[]";
            try {
                return new String(readFileBytes(index), "UTF-8");
            } catch (Exception error) {
                android.util.Log.e("RenovationMaster", "Could not read pending file index", error);
                return "[]";
            }
        }

        @JavascriptInterface
        public String readPendingFileBase64(String id) {
            if (id == null || !id.matches("[A-Za-z0-9]+")) return "";
            File file = new File(pendingFilesDirectory(), id);
            if (!file.isFile()) return "";
            try {
                return Base64.encodeToString(readFileBytes(file), Base64.NO_WRAP);
            } catch (Exception error) {
                android.util.Log.e("RenovationMaster", "Could not read pending file", error);
                return "";
            }
        }

        @JavascriptInterface
        public void clearPendingFiles() {
            File[] files = pendingFilesDirectory().listFiles();
            if (files != null) for (File file : files) file.delete();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (uploadCallback != null) uploadCallback.onReceiveValue(null);
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}