import fs from 'fs';
import path from 'path';

const pkgDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'altumpaper', 'app');
fs.mkdirSync(pkgDir, { recursive: true });

const pluginJava = `package com.altumpaper.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.WebView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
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
console.log('Patched Android NativePrintPlugin (Print + PDF & JSON Downloads Save).');
