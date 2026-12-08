package com.pagepace.sa8

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.IBinder
import android.util.Log

class OcrService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val channel = NotificationChannel("ocr", notificationTitle, NotificationManager.IMPORTANCE_LOW)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        startForeground(1, Notification.Builder(this, channel.id)
            .setContentTitle(notificationTitle)
            .setSmallIcon(android.R.drawable.ic_popup_sync)
            .setOngoing(true)
            .build())
        Log.i(TAG, "ocr service foreground")
        return START_NOT_STICKY
    }

    override fun onTimeout(startId: Int, fgsType: Int) {
        Log.i(TAG, "ocr service timeout")
        stopSelf()
    }

    override fun onDestroy() {
        stopForeground(STOP_FOREGROUND_REMOVE)
        Log.i(TAG, "ocr service stopped")
        super.onDestroy()
    }

    companion object {
        internal var notificationTitle = ""
    }
}
