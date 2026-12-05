import fs from 'fs';
import path from 'path';

const pkgDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'altumpaper', 'app');
fs.mkdirSync(pkgDir, { recursive: true });

// 1. Patch AndroidManifest.xml to allow in-app APK install requests
const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const installPerm = '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />';
  if (!manifest.includes('REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace('</manifest>', `    ${installPerm}\n</manifest>`);
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('Added REQUEST_INSTALL_PACKAGES permission to AndroidManifest.xml');
  }
}

// 2. Ensure file_paths.xml exposes cache-path for FileProvider APK installs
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

// 3. Write NativePrintPlugin (Print + Direct Downloads PDF/JSON + In-App APK Updater)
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
import android.util.Base64;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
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
                if (!dir.exists()) {
                    dir.mkdirs();
                }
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
        if (apkUrl == null || apkUrl.isEmpty()) {
            call.reject("Missing APK download URL");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = apkUrl;
                int redirects = 0;
                while (redirects < 5) {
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

                File outFile = new File(getContext().getCacheDir(), "altumpaper-update.apk");
                if (outFile.exists()) {
                    outFile.delete();
                }

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    byte[] buf = new byte[8192];
                    int len;
                    while ((len = in.read(buf)) != -1) {
                        out.write(buf, 0, len);
                    }
                    out.flush();
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(intent);
                        JSObject ret = new JSObject();
                        ret.put("started", true);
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
console.log('Patched Android NativePrintPlugin (Print + Downloads + In-App APK Updater).');
