package com.pagepace.m4native

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.BatteryManager
import android.os.Debug
import android.os.IBinder
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import android.os.SystemClock
import com.googlecode.tesseract.android.TessBaseAPI
import org.json.JSONObject
import java.io.File
import kotlin.concurrent.thread

/**
 * M4 native OCR spike: recognises a page range of a PDF inside a dataSync
 * foreground service, with the same model files (best_int por+eng), the same
 * scale (page points x 2) and the same blank-page rule as the M4-T01 WASM run.
 * Writes one JSON line per page to files/<run>.jsonl and the text to
 * files/<run>.txt (pulled by adb; never committed).
 */
class OcrBatchService : Service() {
    private var worker: Thread? = null
    @Volatile private var stop = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.getBooleanExtra("stop", false) == true) {
            stop = true
            return START_NOT_STICKY
        }
        startForeground(1, notification("Preparando"), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        if (worker != null || intent == null) return START_NOT_STICKY
        val file = intent.getStringExtra("file") ?: return START_NOT_STICKY
        val run = intent.getStringExtra("run") ?: "run"
        val from = intent.getIntExtra("from", 1)
        val to = intent.getIntExtra("to", Int.MAX_VALUE)
        val skipBelow = intent.getFloatExtra("skipBelow", 0.1f).toDouble()
        worker = thread(name = "ocr-batch") {
            val wake = (getSystemService(POWER_SERVICE) as PowerManager)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pagepace:ocr-batch")
            wake.acquire(3 * 60 * 60 * 1000L)
            try {
                runBatch(file, run, from, to, skipBelow)
            } catch (e: Throwable) {
                log(run, JSONObject().put("event", "error").put("message", e.toString()))
            } finally {
                if (wake.isHeld) wake.release()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        }
        return START_NOT_STICKY
    }

    private fun runBatch(file: String, run: String, from: Int, to: Int, skipBelow: Double) {
        File(getExternalFilesDir(null), "$run.jsonl").delete()
        File(getExternalFilesDir(null), "$run.txt").delete()
        val t0 = SystemClock.elapsedRealtime()
        val dataPath = prepareTessdata()
        val api = TessBaseAPI()
        check(api.init(dataPath, "por+eng", TessBaseAPI.OEM_LSTM_ONLY)) { "tesseract init failed" }
        val bootMs = SystemClock.elapsedRealtime() - t0
        val fd = ParcelFileDescriptor.open(File(file), ParcelFileDescriptor.MODE_READ_ONLY)
        val renderer = PdfRenderer(fd)
        val last = minOf(to, renderer.pageCount)
        log(run, JSONObject().put("event", "start").put("bootMs", bootMs).put("pages", renderer.pageCount)
            .put("from", from).put("to", last).put("engine", packageName.substringAfterLast("."))
            .put("cores", Runtime.getRuntime().availableProcessors()).put("version", api.version)
            .put("t", t0).put("pssMb", pssMb()))
        var done = 0
        for (pageNo in from..last) {
            if (stop) break
            val page = renderer.openPage(pageNo - 1)
            val c0 = SystemClock.elapsedRealtime()
            val ink = inkCheck(page)
            val checkMs = SystemClock.elapsedRealtime() - c0
            val row = JSONObject().put("event", "page").put("page", pageNo)
                .put("inkPct", ink.first).put("bgLum", ink.second).put("checkMs", checkMs)
            val skipped = skipBelow >= 0 && ink.first < skipBelow && ink.second >= LIGHT_BG
            row.put("skipped", skipped)
            if (!skipped) {
                val r0 = SystemClock.elapsedRealtime()
                val bitmap = render(page, SCALE)
                page.close()
                val renderMs = SystemClock.elapsedRealtime() - r0
                val o0 = SystemClock.elapsedRealtime()
                api.setImage(bitmap)
                val text = api.utF8Text ?: ""
                val words = countWords(api)
                val ocrMs = SystemClock.elapsedRealtime() - o0
                row.put("renderMs", renderMs).put("ocrMs", ocrMs).put("chars", text.length)
                    .put("words", words).put("conf", api.meanConfidence())
                    .put("w", bitmap.width).put("h", bitmap.height)
                api.clear()
                bitmap.recycle()
                File(getExternalFilesDir(null), "$run.txt")
                    .appendText("\u000C--- page $pageNo ---\n$text\n")
            } else {
                page.close()
            }
            done++
            row.put("t", SystemClock.elapsedRealtime()).put("pssMb", pssMb())
                .put("nativeMb", Debug.getNativeHeapAllocatedSize() / 1048576)
                .put("screenOn", (getSystemService(POWER_SERVICE) as PowerManager).isInteractive)
            battery(row)
            log(run, row)
            notify("Página $pageNo de $last")
        }
        renderer.close()
        fd.close()
        api.recycle()
        log(run, JSONObject().put("event", "end").put("done", done).put("stopped", stop)
            .put("totalMs", SystemClock.elapsedRealtime() - t0).put("t", SystemClock.elapsedRealtime()))
    }

    /** Words with a box, as the app will need them for selection. */
    private fun countWords(api: TessBaseAPI): Int {
        val it = api.resultIterator ?: return 0
        var n = 0
        it.begin()
        do {
            val box = it.getBoundingRect(TessBaseAPI.PageIteratorLevel.RIL_WORD)
            if (box != null && box.width() > 0) n++
        } while (it.next(TessBaseAPI.PageIteratorLevel.RIL_WORD))
        it.delete()
        return n
    }

    private fun render(page: PdfRenderer.Page, scale: Double): Bitmap {
        val bitmap = Bitmap.createBitmap(
            (page.width * scale).toInt().coerceAtLeast(1),
            (page.height * scale).toInt().coerceAtLeast(1),
            Bitmap.Config.ARGB_8888,
        )
        bitmap.eraseColor(Color.WHITE)
        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        return bitmap
    }

    /** Same rule as `inkCheck` in s-a6-ocr/src/batch.ts: ink share and median background. */
    private fun inkCheck(page: PdfRenderer.Page): Pair<Double, Int> {
        val bitmap = render(page, INK_SCALE)
        val w = bitmap.width
        val h = bitmap.height
        val x0 = (w * INK_MARGIN).toInt()
        val y0 = (h * INK_MARGIN).toInt()
        val cw = maxOf(1, w - 2 * x0)
        val ch = maxOf(1, h - 2 * y0)
        val px = IntArray(cw * ch)
        bitmap.getPixels(px, 0, cw, x0, y0, cw, ch)
        bitmap.recycle()
        val hist = IntArray(256)
        val lum = IntArray(px.size)
        for (i in px.indices) {
            val c = px[i]
            val l = ((c shr 16 and 255) * 299 + (c shr 8 and 255) * 587 + (c and 255) * 114) / 1000.0
            val v = Math.round(l).toInt().coerceIn(0, 255)
            lum[i] = v
            hist[v]++
        }
        var acc = 0
        var bg = 255
        for (v in 0 until 256) {
            acc += hist[v]
            if (acc >= lum.size / 2.0) { bg = v; break }
        }
        val limit = bg - INK_DELTA
        var dark = 0
        for (v in lum) if (v < limit) dark++
        return Pair(Math.round(dark * 10000.0 / lum.size) / 100.0, bg)
    }

    private fun prepareTessdata(): String {
        val dir = File(filesDir, "tessdata")
        dir.mkdirs()
        for (lang in listOf("por", "eng")) {
            val out = File(dir, "$lang.traineddata")
            if (!out.exists()) assets.open("tessdata/$lang.traineddata").use { input ->
                out.outputStream().use { input.copyTo(it) }
            }
        }
        return filesDir.absolutePath
    }

    private fun pssMb(): Long = Debug.getPss() / 1024

    private fun battery(row: JSONObject) {
        val b = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return
        row.put("battery", b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1))
            .put("tempC", b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0)
    }

    private fun log(run: String, row: JSONObject) {
        File(getExternalFilesDir(null), "$run.jsonl").appendText(row.toString() + "\n")
    }

    private fun notification(text: String): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("ocr", "OCR", NotificationManager.IMPORTANCE_LOW))
        return Notification.Builder(this, "ocr")
            .setContentTitle("OCR em lote (teste)")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_search)
            .setOngoing(true)
            .build()
    }

    private fun notify(text: String) {
        getSystemService(NotificationManager::class.java).notify(1, notification(text))
    }

    companion object {
        const val SCALE = 2.0
        const val INK_SCALE = 0.5
        const val INK_MARGIN = 0.06
        const val INK_DELTA = 70
        /** Only pages with a light background are skipped (a dark cover never is). */
        const val LIGHT_BG = 128
    }
}
