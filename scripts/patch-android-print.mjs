import fs from 'fs';
import path from 'path';

const pkgDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'altumpaper', 'app');
fs.mkdirSync(pkgDir, { recursive: true });

// 1. Patch AndroidManifest.xml for in-app APK installs
const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const installPerm = '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />';
  if (!manifest.includes('REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace('</manifest>', `    ${installPerm}\n</manifest>`);
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('✓ Added REQUEST_INSTALL_PACKAGES to AndroidManifest.xml');
  }
}

// 2. Patch android/app/build.gradle with Release Signing Config (when keystore exists)
const gradlePath = path.join('android', 'app', 'build.gradle');
const keystorePath = path.join('android', 'app', 'release.keystore');
if (fs.existsSync(gradlePath) && fs.existsSync(keystorePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  if (!gradle.includes('signingConfigs')) {
    const signingBlock = `    signingConfigs {
        release {
            storeFile file("release.keystore")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {`;
    gradle = gradle.replace('    buildTypes {', signingBlock);
    gradle = gradle.replace(
      'minifyEnabled false',
      'signingConfig signingConfigs.release\n            minifyEnabled false'
    );
    fs.writeFileSync(gradlePath, gradle, 'utf8');
    console.log('✓ Patched android/app/build.gradle with permanent Release Signing');
  }
}

// 3. Ensure file_paths.xml exposes cache-path for FileProvider APK installs
const xmlDir = path.join('android', 'app', 'src', 'main', 'res', 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
const filePathsXml = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="my_cache" path="." />
    <files-path name="my_files" path="." />
</paths>
`;
fs.writeFileSync(path.join(xmlDir, 'file_paths.xml'), filePathsXml, 'utf8');

// 4. Write NativePrintPlugin (Print + Downloads PDF/JSON/HTML + Progress APK Updater/Saver)
const pluginJava = `package com.altumpaper.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "NativePrint")
public class NativePrintPlugin extends Plugin {
    @PluginMethod
    public void print(PluginCall call) {
        String jobName = call.getString("jobName", "AltumPaper_Exam");
        boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", false));
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) {
                    call.reject("Print service unavailable");
                    return;
                }
                PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(jobName);
                PrintAttributes.Builder builder = new PrintAttributes.Builder();
                if (landscape) {
                    builder.setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape());
                } else {
                    builder.setMediaSize(PrintAttributes.MediaSize.ISO_A4);
                }
                builder.setMinMargins(PrintAttributes.Margins.NO_MARGINS);
                builder.setColorMode(PrintAttributes.COLOR_MODE_MONOCHROME);
                printManager.print(jobName, printAdapter, builder.build());
                call.resolve();
            } catch (Exception e) {
                call.reject("Print failed: " + e.getMessage());
            }
        });
    }

    private void writeBytesToDownloads(String fileName, String mimeType, byte[] data, PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                ContentResolver resolver = getContext().getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Could not create file in Downloads");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        call.reject("Could not open Downloads stream");
                        return;
                    }
                    out.write(data);
                    out.flush();
                }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, fileName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(data);
                    fos.flush();
                }
            }

            JSObject ret = new JSObject();
            ret.put("savedPath", "Downloads/" + fileName);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save file: " + e.getMessage());
        }
    }

    private String copyFileToDownloads(File sourceFile, String fileName, String mimeType) throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

            ContentResolver resolver = getContext().getContentResolver();
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new Exception("Could not create file in Downloads");
            try (InputStream in = new FileInputStream(sourceFile);
                 OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new Exception("Could not open Downloads stream");
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) != -1) {
                    out.write(buf, 0, len);
                }
                out.flush();
            }
        } else {
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists()) dir.mkdirs();
            File outFile = new File(dir, fileName);
            try (InputStream in = new FileInputStream(sourceFile);
                 FileOutputStream out = new FileOutputStream(outFile)) {
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) != -1) {
                    out.write(buf, 0, len);
                }
                out.flush();
            }
        }
        return "Downloads/" + fileName;
    }

    private void emitProgress(long downloaded, long total, String phase) {
        JSObject data = new JSObject();
        data.put("downloadedBytes", downloaded);
        data.put("totalBytes", total);
        int pct = total > 0 ? (int) Math.min(100, (downloaded * 100L) / total) : -1;
        data.put("percent", pct);
        data.put("phase", phase);
        notifyListeners("updateProgress", data);
    }

    @PluginMethod
    public void savePdfToDownloads(PluginCall call) {
        String fileName = call.getString("fileName", "AltumPaper_Exam.pdf");
        String base64Data = call.getString("base64Data");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing PDF data");
            return;
        }
        byte[] pdfBytes = Base64.decode(base64Data, Base64.DEFAULT);
        writeBytesToDownloads(fileName, "application/pdf", pdfBytes, call);
    }

    @PluginMethod
    public void saveJsonToDownloads(PluginCall call) {
        String fileName = call.getString("fileName", "AltumPaper_Backup.json");
        String jsonContent = call.getString("jsonContent");
        if (jsonContent == null || jsonContent.isEmpty()) {
            call.reject("Missing backup JSON data");
            return;
        }
        byte[] bytes = jsonContent.getBytes(StandardCharsets.UTF_8);
        writeBytesToDownloads(fileName, "application/json", bytes, call);
    }

    @PluginMethod
    public void saveHtmlToDownloads(PluginCall call) {
        String fileName = call.getString("fileName", "AltumPaper_Quiz.html");
        String htmlContent = call.getString("htmlContent");
        if (htmlContent == null || htmlContent.isEmpty()) {
            call.reject("Missing HTML content");
            return;
        }
        byte[] bytes = htmlContent.getBytes(StandardCharsets.UTF_8);
        writeBytesToDownloads(fileName, "text/html", bytes, call);
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        String apkUrl = call.getString("url");
        String fileName = call.getString("fileName", "AltumPaper-Update.apk");
        boolean saveToDownloads = Boolean.TRUE.equals(call.getBoolean("saveToDownloads", false));
        boolean installAfter = Boolean.TRUE.equals(call.getBoolean("installAfter", true));

        if (apkUrl == null || apkUrl.isEmpty()) {
            call.reject("Missing APK download URL");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                emitProgress(0, 0, "connecting");
                String currentUrl = apkUrl;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "AltumPaper-Updater");
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307
                            || code == 308) {
                        String nextLoc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLoc == null) break;
                        currentUrl = nextLoc;
                        redirects++;
                    } else {
                        break;
                    }
                }

                if (conn == null || conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                    call.reject("Download failed (HTTP " + (conn != null ? conn.getResponseCode() : 0) + ")");
                    return;
                }

                long totalBytes = conn.getContentLength();
                File outFile = new File(getContext().getCacheDir(), "altumpaper-update.apk");
                if (outFile.exists()) outFile.delete();

                long downloaded = 0;
                long lastEmit = 0;

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    byte[] buf = new byte[8192];
                    int len;
                    while ((len = in.read(buf)) != -1) {
                        out.write(buf, 0, len);
                        downloaded += len;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 100) {
                            emitProgress(downloaded, totalBytes, "downloading");
                            lastEmit = now;
                        }
                    }
                    out.flush();
                }

                emitProgress(downloaded, totalBytes > 0 ? totalBytes : downloaded, saveToDownloads ? "saving" : "installing");

                String savedPath = null;
                if (saveToDownloads) {
                    savedPath = copyFileToDownloads(outFile, fileName, "application/vnd.android.package-archive");
                }

                if (!installAfter) {
                    emitProgress(downloaded, totalBytes > 0 ? totalBytes : downloaded, "done");
                    JSObject ret = new JSObject();
                    ret.put("started", false);
                    ret.put("savedPath", savedPath != null ? savedPath : "Downloads/" + fileName);
                    call.resolve(ret);
                    return;
                }

                // Check Android 8+ "Install unknown apps" permission before launching installer
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
                    final String finalSavedPath = savedPath;
                    getActivity().runOnUiThread(() -> {
                        try {
                            Intent settingsIntent = new Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getContext().getPackageName())
                            );
                            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            getActivity().startActivity(settingsIntent);
                        } catch (Exception ignored) {}
                        JSObject ret = new JSObject();
                        ret.put("started", false);
                        ret.put("needsPermission", true);
                        if (finalSavedPath != null) ret.put("savedPath", finalSavedPath);
                        call.resolve(ret);
                    });
                    return;
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

                final String finalSavedPath = savedPath;
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(intent);
                        JSObject ret = new JSObject();
                        ret.put("started", true);
                        if (finalSavedPath != null) ret.put("savedPath", finalSavedPath);
                        call.resolve(ret);
                    } catch (Exception e) {
                        call.reject("Could not launch installer: " + e.getMessage());
                    }
                });
            } catch (Exception e) {
                call.reject("Update download error: " + e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }
}
`;

const mainActivityJava = `package com.altumpaper.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativePrintPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;

fs.writeFileSync(path.join(pkgDir, 'NativePrintPlugin.java'), pluginJava, 'utf8');
fs.writeFileSync(path.join(pkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log('✓ Patched NativePrintPlugin (Progress Updater + Save APK + Release Signing).');
