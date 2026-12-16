package com.pagepace.sa6;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import android.util.Log;

/**
 * M4-T01: foreground service (dataSync) that keeps the app process, and with it
 * the WebView renderer, out of the cached/frozen state while the OCR loop runs
 * with the app in the background. Started and stopped from adb
 * (am start-foreground-service / am stopservice) by the measurement script.
 */
public class OcrService extends Service {
    private static final String TAG = "M4T01";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationChannel channel =
            new NotificationChannel("ocr", "OCR", NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        Notification n = new Notification.Builder(this, "ocr")
            .setContentTitle("OCR em lote (medição)")
            .setSmallIcon(android.R.drawable.ic_popup_sync)
            .setOngoing(true)
            .build();
        startForeground(1, n);
        Log.i(TAG, "ocr service foreground");
        return START_NOT_STICKY;
    }

    @Override
    public void onTimeout(int startId, int fgsType) {
        Log.i(TAG, "ocr service timeout");
        stopSelf();
    }

    @Override
    public void onDestroy() {
        stopForeground(STOP_FOREGROUND_REMOVE);
        Log.i(TAG, "ocr service stopped");
        super.onDestroy();
    }
}
