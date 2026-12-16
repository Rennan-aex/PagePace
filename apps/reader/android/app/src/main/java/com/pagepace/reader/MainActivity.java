package com.pagepace.reader;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.pagepace.reader.ocr.OcrPlugin;
import com.pagepace.reader.pdf.PdfViewerPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(PdfImportPlugin.class);
        registerPlugin(MotionPreferencesPlugin.class);
        registerPlugin(PdfViewerPlugin.class);
        registerPlugin(OcrPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript(
                    "window.dispatchEvent(new Event('pagepace-back', { cancelable: true }))",
                    unhandled -> {
                        if (!"true".equals(unhandled)) return;
                        setEnabled(false);
                        try {
                            getOnBackPressedDispatcher().onBackPressed();
                        } finally {
                            setEnabled(true);
                        }
                    }
                );
            }
        });
    }
}
