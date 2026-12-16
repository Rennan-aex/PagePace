package com.pagepace.reader.ocr

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import com.googlecode.tesseract.android.TessBaseAPI
import com.pagepace.reader.pdf.PdfFiles
import org.json.JSONObject
import java.io.File
import kotlin.concurrent.thread

/**
 * Batch OCR of scanned PDFs (M4-T02, A-098): Tesseract4Android (OpenMP, por+eng, best_int)
 * inside a `dataSync` foreground service with a partial wake lock, so the queue keeps going
 * with the app closed and the screen off. Books run one after the other, pages in order; each
 * page is saved on its own ([OcrPages]) and a page already saved is never recognised again.
 *
 * The web app starts a book through [OcrPlugin] after writing its `job.json` (PDF path and the
 * notification texts from TEXTOS.md). Progress reaches the plugin through [listener] while the
 * app is open; with the app closed the files on disk are the state.
 */
class OcrService : Service() {
    private class Job(val bookId: String, val dir: File, val pdf: File, val title: String, val progress: String)

    private val lock = Object()
    private val queue = ArrayDeque<Job>()
    private var worker: Thread? = null
    private var current: Job? = null
    private var lastStartId = 0
    @Volatile private var stopping = false
    @Volatile private var discarded: String? = null
    /** A start for the running book came in: if it stopped meanwhile (Continuar), run it again. */
    private var again = false
    private var channelName = ""

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        channelName = intent?.getStringExtra(EXTRA_CHANNEL) ?: channelName
        val requested = intent?.getStringArrayExtra(EXTRA_BOOKS).orEmpty().mapNotNull { job(it) }
        try {
            startForeground(NOTIFICATION_ID, notification(requested.firstOrNull()?.title ?: "", ""),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } catch (error: RuntimeException) {
            // Android refuses after the daily `dataSync` time (onTimeout) until the app is opened
            // again: the books stay paused and the next opening of the library resumes them.
            for (job in requested) {
                val total = total(job)
                emit(EVENT_PAUSED, job.bookId, OcrPages.readyCount(job.dir, total), total)
            }
            synchronized(lock) { if (worker == null) stopSelf(startId) }
            return START_NOT_STICKY
        }
        synchronized(lock) {
            lastStartId = startId
            stopping = false
            for (job in requested) {
                if (current?.bookId == job.bookId) again = true
                else if (queue.none { it.bookId == job.bookId }) queue.addLast(job)
            }
            if (worker == null) {
                if (queue.isEmpty()) {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf(startId)
                } else {
                    worker = thread(name = "ocr-batch") { runQueue() }
                }
            }
        }
        return START_NOT_STICKY
    }

    /** Android 15 ends a `dataSync` service after its daily time: stop after the current page. */
    override fun onTimeout(startId: Int, fgsType: Int) {
        stopping = true
    }

    override fun onDestroy() {
        stopping = true
        if (instance === this) instance = null
        super.onDestroy()
    }

    private fun job(bookId: String): Job? {
        val dir = OcrPages.bookDir(filesDir, bookId) ?: return null
        val file = File(dir, OcrPages.JOB_FILE)
        if (!file.isFile) return null
        return try {
            val json = JSONObject(file.readText())
            val pdf = PdfFiles.privateCopy(filesDir, json.optString("pdfPath")) ?: return null
            Job(bookId, dir, pdf, json.optString("title"), json.optString("progress"))
        } catch (error: Exception) {
            null
        }
    }

    private fun runQueue() {
        val wake = (getSystemService(POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pagepace:ocr")
        wake.acquire(WAKE_LIMIT_MS)
        var api: TessBaseAPI? = null
        try {
            while (true) {
                val job = synchronized(lock) {
                    val next = if (stopping) null else queue.removeFirstOrNull()
                    current = next
                    again = false
                    if (next == null) worker = null
                    next
                } ?: break
                // Stopped while waiting for its turn (M4-T03): the saved pages stay, nothing runs.
                if (OcrPages.isCancelled(job.dir)) {
                    emit(EVENT_CANCELLED, job.bookId, OcrPages.readyCount(job.dir, total(job)), total(job))
                    continue
                }
                try {
                    val engine = api ?: TessBaseAPI().also {
                        check(it.init(tessdata(), LANGUAGES, TessBaseAPI.OEM_LSTM_ONLY)) { "tesseract init failed" }
                        api = it
                    }
                    recognize(job, engine)
                } catch (error: Throwable) {
                    emit(EVENT_FAILED, job.bookId, 0, 0)
                }
                synchronized(lock) {
                    val total = total(job)
                    val unfinished = job.dir.isDirectory && OcrPages.readyCount(job.dir, total) < total
                    if (again && !stopping && unfinished && !OcrPages.isCancelled(job.dir)) queue.addFirst(job)
                    again = false
                }
            }
        } finally {
            api?.recycle()
            if (wake.isHeld) wake.release()
            // Paused by Android (onTimeout) or the service ending: the books still waiting resume
            // at the next opening of the library (M4-T03, A-098).
            val waiting = synchronized(lock) {
                if (stopping) queue.toList().also { queue.clear() } else emptyList()
            }
            for (job in waiting) emit(EVENT_PAUSED, job.bookId, OcrPages.readyCount(job.dir, total(job)), total(job))
            synchronized(lock) {
                // A start that came after the queue emptied already runs its own worker.
                if (worker == null || worker === Thread.currentThread()) {
                    current = null
                    worker = null
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf(lastStartId)
                }
            }
        }
    }

    private fun recognize(job: Job, api: TessBaseAPI) {
        ParcelFileDescriptor.open(job.pdf, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
            PdfRenderer(fd).use { renderer ->
                val total = renderer.pageCount
                OcrPages.writeAtomically(
                    File(job.dir, OcrPages.META_FILE),
                    "{\"total\":$total,\"engine\":${OcrPages.quote(engineVersion(api))}}",
                )
                emit(EVENT_PROGRESS, job.bookId, OcrPages.readyCount(job.dir, total), total)
                val done = OcrPages.recognizeRemaining(
                    job.dir,
                    total,
                    stop = { stopping || discarded == job.bookId || OcrPages.isCancelled(job.dir) },
                    recognize = { index ->
                        val page = renderer.openPage(index)
                        try {
                            recognizePage(page, index, api)
                        } finally {
                            page.close()
                        }
                    },
                    saved = { ready ->
                        emit(EVENT_PROGRESS, job.bookId, ready, total)
                        show(job, ready, total)
                    },
                )
                when {
                    discarded == job.bookId -> {
                        discarded = null
                        job.dir.deleteRecursively()
                    }
                    done == total -> emit(EVENT_DONE, job.bookId, done, total)
                    OcrPages.isCancelled(job.dir) -> emit(EVENT_CANCELLED, job.bookId, done, total)
                    else -> emit(EVENT_PAUSED, job.bookId, done, total)
                }
            }
        }
    }

    private fun recognizePage(page: PdfRenderer.Page, index: Int, api: TessBaseAPI): String {
        val width = (page.width * OcrPages.SCALE).toInt().coerceAtLeast(1)
        val height = (page.height * OcrPages.SCALE).toInt().coerceAtLeast(1)
        val (ink, background) = inkCheck(page)
        if (OcrPages.isBlank(ink, background)) return OcrPages.pageJson(index, width, height, emptyList())
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        try {
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            api.setImage(bitmap)
            api.utF8Text
            return OcrPages.pageJson(index, width, height, lines(api))
        } finally {
            api.clear()
            bitmap.recycle()
        }
    }

    /** Words with their boxes, grouped by printed line, in Tesseract's reading order. */
    private fun lines(api: TessBaseAPI): List<List<OcrPages.Word>> {
        val iterator = api.resultIterator ?: return emptyList()
        val lines = mutableListOf<List<OcrPages.Word>>()
        var line = mutableListOf<OcrPages.Word>()
        try {
            iterator.begin()
            do {
                if (iterator.isAtBeginningOf(TessBaseAPI.PageIteratorLevel.RIL_TEXTLINE) && line.isNotEmpty()) {
                    lines += line
                    line = mutableListOf()
                }
                val text = iterator.getUTF8Text(TessBaseAPI.PageIteratorLevel.RIL_WORD)
                val box = iterator.getBoundingBox(TessBaseAPI.PageIteratorLevel.RIL_WORD)
                if (!text.isNullOrBlank() && box != null && box.size == 4) {
                    line += OcrPages.Word(
                        text, box[0], box[1], box[2], box[3],
                        iterator.confidence(TessBaseAPI.PageIteratorLevel.RIL_WORD),
                    )
                }
            } while (iterator.next(TessBaseAPI.PageIteratorLevel.RIL_WORD))
        } finally {
            iterator.delete()
        }
        if (line.isNotEmpty()) lines += line
        return lines
    }

    private fun inkCheck(page: PdfRenderer.Page): Pair<Double, Int> {
        val w = (page.width * OcrPages.INK_SCALE).toInt().coerceAtLeast(1)
        val h = (page.height * OcrPages.INK_SCALE).toInt().coerceAtLeast(1)
        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        try {
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val x0 = (w * OcrPages.INK_MARGIN).toInt()
            val y0 = (h * OcrPages.INK_MARGIN).toInt()
            val cw = maxOf(1, w - 2 * x0)
            val ch = maxOf(1, h - 2 * y0)
            val pixels = IntArray(cw * ch)
            bitmap.getPixels(pixels, 0, cw, x0, y0, cw, ch)
            return OcrPages.inkCheck(pixels)
        } finally {
            bitmap.recycle()
        }
    }

    /** The models ship as assets (`scripts/prepare-tessdata.mjs`); Tesseract reads them from files. */
    private fun tessdata(): String {
        val dir = File(filesDir, "tessdata")
        dir.mkdirs()
        for (language in listOf("por", "eng")) {
            val out = File(dir, "$language.traineddata")
            if (out.isFile) continue
            val temporary = File(dir, "$language.traineddata.tmp")
            assets.open("tessdata/$language.traineddata").use { input ->
                temporary.outputStream().use { input.copyTo(it) }
            }
            check(temporary.renameTo(out)) { "could not install $language" }
        }
        return filesDir.absolutePath
    }

    private fun engineVersion(api: TessBaseAPI) = "tesseract4android-openmp 4.9.0; tesseract ${api.version}"

    private fun emit(type: String, bookId: String, done: Int, total: Int) {
        val target = listener ?: return
        main.post { target.onEvent(type, bookId, done, total) }
    }

    private fun show(job: Job, done: Int, total: Int) {
        val text = job.progress.replace("{x}", done.toString()).replace("{y}", total.toString())
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification(job.title, text))
    }

    private fun notification(title: String, text: String): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, channelName.ifBlank { title.ifBlank { " " } }, NotificationManager.IMPORTANCE_LOW),
        )
        val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
            PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
        }
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_popup_sync)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .build()
    }

    /** Pages of the book from `meta.json`, or -1 before the service first opened its PDF. */
    private fun total(job: Job): Int = OcrPages.metaTotal(job.dir)

    /** Whether a book is being recognised or waits in the queue. */
    private fun holds(bookId: String) = synchronized(lock) {
        current?.bookId == bookId || queue.any { it.bookId == bookId }
    }

    /** Takes a book out of the queue; the running one stops before saving its next page. */
    private fun drop(bookId: String): Boolean = synchronized(lock) {
        queue.removeAll { it.bookId == bookId }
        if (current?.bookId == bookId) {
            discarded = bookId
            true
        } else {
            false
        }
    }

    /** Takes a stopped book out of the queue; true when it was waiting there (not running). */
    private fun unqueue(bookId: String): Boolean = synchronized(lock) {
        queue.removeAll { it.bookId == bookId }
    }

    fun interface Listener {
        fun onEvent(type: String, bookId: String, done: Int, total: Int)
    }

    companion object {
        const val EXTRA_BOOKS = "books"
        const val EXTRA_CHANNEL = "channel"
        const val EVENT_PROGRESS = "progress"
        const val EVENT_DONE = "done"
        const val EVENT_FAILED = "failed"
        /** The user stopped the book (M4-T03); its saved pages stay and it waits for Continuar. */
        const val EVENT_CANCELLED = "cancelled"
        /** Android paused the queue (onTimeout); the next opening of the library resumes it. */
        const val EVENT_PAUSED = "paused"
        private const val CHANNEL_ID = "ocr"
        private const val NOTIFICATION_ID = 41
        private const val LANGUAGES = "por+eng"
        /** Longer than a 319-page book (22 min, A-098) with a wide margin. */
        private const val WAKE_LIMIT_MS = 4 * 60 * 60 * 1000L
        private val main = Handler(Looper.getMainLooper())

        @Volatile var listener: Listener? = null
        @Volatile private var instance: OcrService? = null

        fun start(context: Context, bookIds: List<String>, channel: String) {
            if (bookIds.isEmpty()) return
            val intent = Intent(context, OcrService::class.java)
                .putExtra(EXTRA_BOOKS, bookIds.toTypedArray())
                .putExtra(EXTRA_CHANNEL, channel)
            context.startForegroundService(intent)
        }

        fun isActive(bookId: String) = instance?.holds(bookId) ?: false

        /**
         * Stops a book's OCR at the user's request (M4-T03): the marker is a file, so the reader
         * in its own process stops it the same way. The page in hand is dropped and every saved
         * page stays; a book still waiting leaves the queue at once.
         */
        fun cancel(context: Context, bookId: String) {
            val dir = OcrPages.bookDir(context.filesDir, bookId) ?: return
            OcrPages.setCancelled(dir, true)
            val service = instance ?: return
            if (service.unqueue(bookId)) {
                val total = OcrPages.metaTotal(dir)
                service.emit(EVENT_CANCELLED, bookId, OcrPages.readyCount(dir, total), total)
            }
        }

        /** Allows a stopped book again and puts it back in the queue, from its saved pages. */
        fun resume(context: Context, bookId: String, channel: String) {
            val dir = OcrPages.bookDir(context.filesDir, bookId) ?: return
            OcrPages.setCancelled(dir, false)
            start(context, listOf(bookId), channel)
        }

        /**
         * Forgets a book's OCR (the book left the library): out of the queue, and its folder is
         * deleted now or, if it is being recognised, by the service once the page in hand ends.
         */
        fun discard(context: Context, bookId: String) {
            if (instance?.drop(bookId) == true) return
            OcrPages.bookDir(context.filesDir, bookId)?.deleteRecursively()
        }
    }
}
