import fs from 'fs';
import path from 'path';

const pkgDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'altumpaper', 'app');
fs.mkdirSync(pkgDir, { recursive: true });

const pluginJava = `package com.altumpaper.app;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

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
console.log('Patched Android NativePrintPlugin & MainActivity successfully.');
