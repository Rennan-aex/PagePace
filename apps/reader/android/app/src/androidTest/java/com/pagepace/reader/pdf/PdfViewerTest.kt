package com.pagepace.reader.pdf

import android.app.Activity
import android.app.Instrumentation
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.view.FrameMetrics
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.Window
import android.view.inputmethod.EditorInfo
import java.io.File
import java.util.Collections
import java.util.Locale
import kotlin.math.abs

/**
 * Opening, lifecycle and gesture test of the standard reading (M3-T01). Runs in the
 * viewer process. Arguments: `file` (a PDF name inside files/pdfs, otherwise a
 * generated 12-page PDF) and `scroll=true` for the long scroll of the phase exit.
 */
class PdfViewerTest : Instrumentation() {
    private var arguments = Bundle()

    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
        this.arguments = arguments ?: Bundle()
        start()
    }

    override fun onStart() {
        val output = Bundle()
        try {
            output.putString("stream", "\n${run()}\n")
            finish(Activity.RESULT_OK, output)
        } catch (error: Throwable) {
            output.putString("shortMsg", error.toString())
            output.putString("stream", error.stackTraceToString())
            finish(Activity.RESULT_CANCELED, output)
        }
    }

    private val folder get() = File(targetContext.filesDir, PdfFiles.DIRECTORY)

    private fun run(): String {
        folder.mkdirs()
        val named = arguments.getString("file")
        val fixture = File(folder, "m3-t01-fixture.pdf")
        val damaged = File(folder, "m3-t01-damaged.pdf")
        try {
            if (named == null) writeFixture(fixture, PAGES)
            damaged.writeText("%PDF-1.7\nnot really a PDF")
            // Bring the app to the front so the system allows the viewer to start.
            shell("am start -W -n ${targetContext.packageName}/.MainActivity")
            val path = "${PdfFiles.DIRECTORY}/${named ?: fixture.name}"
            val report = mutableListOf("sdk=${Build.VERSION.SDK_INT}")
            report += if (arguments.getString("scroll") == "true") longScroll(path) else gestures(path, named == null)
            report += lifecycle(path)
            report += failures(damaged)
            return "PASS " + report.joinToString(" ")
        } finally {
            fixture.delete()
            damaged.delete()
        }
    }

    private fun gestures(path: String, generated: Boolean): List<String> {
        val frames = Collections.synchronizedList(mutableListOf<Long>())
        val started = SystemClock.uptimeMillis()
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val openMs = SystemClock.uptimeMillis() - started
        val metrics = HandlerThread("pdf-frame-metrics").apply { start() }
        val listener = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
            val duration = frame.getMetric(FrameMetrics.TOTAL_DURATION)
            if (duration >= 0) frames.add(duration)
        }
        try {
            val (x, y, width, height) = geometry(activity)
            var pages = 0
            var total = ""
            runOnMainSync {
                pages = activity.pages.pageCount
                total = activity.pageTotal.text.toString()
                activity.window.addOnFrameMetricsAvailableListener(listener, Handler(metrics.looper))
            }
            if (generated) check(pages == PAGES && total.endsWith(PAGES.toString())) { "pages=$pages total=$total" }
            var ink = 0f
            runOnMainSync { ink = activity.pages.inkShare(activity.pages.camera?.currentPage() ?: 0) }
            check(ink > 0.001f) { "The current page rendered blank" }
            await { activity.pages.renderingIdle }

            // The first injected gesture warms up the input connection and is not measured.
            pinch(x, y, width, widening = true)
            assertZoom(activity, 4f)
            doubleTap(x, y)
            assertZoom(activity, 1f)
            val pinchTimes = mutableListOf<Long>()
            repeat(3) {
                pinchTimes += pinch(x, y, width, widening = true)
                assertZoom(activity, 4f)
                pinchTimes += pinch(x, y, width, widening = false)
                assertZoom(activity, 1f)
                doubleTap(x, y)
                assertZoom(activity, 2f)
                pinchTimes += pinch(x, y, width, widening = true)
                assertZoom(activity, 4f)
                pinchTimes += pinch(x, y, width, widening = false)
                assertZoom(activity, 1f)
            }
            check(pinchTimes.max() <= 250) { "The test did not deliver rapid pinches: $pinchTimes" }

            // At 4x and at rest, the visible part is redrawn sharp.
            pinch(x, y, width, widening = true)
            assertZoom(activity, 4f)
            await { activity.pages.renderingIdle && activity.pages.visiblePagesSharp }
            doubleTap(x, y)
            assertZoom(activity, 1f)

            // Scrolling down hides the top bar; scrolling up brings it back.
            var before = 0f
            runOnMainSync { before = activity.pages.offsetY }
            drag(x, y, y - height * 0.3f)
            await({
                "offset ${activity.pages.offsetY} from $before, bar ${activity.bar.translationY}, " +
                    "sharp ${activity.pages.visiblePagesSharp}, idle ${activity.pages.renderingIdle}"
            }) { activity.pages.offsetY > before && activity.bar.translationY < 0f && activity.pages.visiblePagesSharp }
            drag(x, y - height * 0.3f, y)
            await { activity.bar.translationY == 0f }

            // Typing a page number goes to that page.
            val target = minOf(7, pages)
            runOnMainSync {
                activity.pageField.requestFocus()
                activity.pageField.setText(target.toString())
                activity.pageField.onEditorAction(EditorInfo.IME_ACTION_GO)
            }
            await { activity.pages.camera?.currentPage() == target - 1 && !activity.pageField.hasFocus() }
            var field = ""
            runOnMainSync { field = activity.pageField.text.toString() }
            check(field == target.toString()) { "Page field shows $field" }

            SystemClock.sleep(150)
            val times = synchronized(frames) { frames.sorted() }
            check(times.isNotEmpty()) { "No window frames measured" }
            return listOf(
                "pages=$pages", "openMs=$openMs", "inkPercent=${"%.1f".format(Locale.ROOT, ink * 100)}", "zoomChecks=19", "pinchMs=${pinchTimes.min()}-${pinchTimes.max()}",
                "pssAtRestKiB=${restingPss()}", frameSummary(times),
            )
        } finally {
            runOnMainSync {
                activity.window.removeOnFrameMetricsAvailableListener(listener)
                activity.finish()
            }
            metrics.quitSafely()
        }
    }

    /** Flings from the first to the last page, sampling memory (phase exit, A-036). */
    private fun longScroll(path: String): List<String> {
        val frames = Collections.synchronizedList(mutableListOf<Long>())
        val started = SystemClock.uptimeMillis()
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val openMs = SystemClock.uptimeMillis() - started
        val metrics = HandlerThread("pdf-frame-metrics").apply { start() }
        val listener = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
            val duration = frame.getMetric(FrameMetrics.TOTAL_DURATION)
            if (duration >= 0) frames.add(duration)
        }
        try {
            val (x, y, _, height) = geometry(activity)
            var pages = 0
            runOnMainSync {
                pages = activity.pages.pageCount
                activity.window.addOnFrameMetricsAvailableListener(listener, Handler(metrics.looper))
            }
            var maxPss = Debug.getPss()
            val deadline = SystemClock.uptimeMillis() + 240_000
            var lastPage = 0
            while (lastPage < pages - 1 && SystemClock.uptimeMillis() < deadline) {
                fling(x, y + height * 0.25f, y - height * 0.25f)
                SystemClock.sleep(250)
                runOnMainSync { lastPage = activity.pages.camera?.currentPage() ?: 0 }
                maxPss = maxOf(maxPss, Debug.getPss())
            }
            check(lastPage >= pages - 2) { "Reached page ${lastPage + 1} of $pages" }
            await { activity.pages.renderingIdle && activity.pages.visiblePagesSharp }
            val times = synchronized(frames) { frames.sorted() }
            return listOf(
                "pages=$pages", "openMs=$openMs", "scrolledTo=${lastPage + 1}",
                "maxPssKiB=$maxPss", "pssAtRestKiB=${restingPss()}", "failedPages=${activity.pages.failedPageCount}", frameSummary(times),
            )
        } finally {
            runOnMainSync {
                activity.window.removeOnFrameMetricsAvailableListener(listener)
                activity.finish()
            }
            metrics.quitSafely()
        }
    }

    /** Recreating the activity (rotation, process restore) keeps page and zoom. */
    private fun lifecycle(path: String): String {
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val (x, y) = geometry(activity)
        // Let the window transition from the previous viewer end before tapping.
        SystemClock.sleep(SETTLE_MS)
        doubleTap(x, y)
        assertZoom(activity, 2f)
        var page = 0
        var offset = 0f
        runOnMainSync {
            activity.pages.showPage(minOf(2, activity.pages.pageCount - 1))
            page = activity.pages.camera?.currentPage() ?: -1
            offset = activity.pages.offsetY
        }
        val monitor = addMonitor(PdfViewerActivity::class.java.name, null, false)
        runOnMainSync { activity.recreate() }
        val recreated = waitForMonitorWithTimeout(monitor, 5_000) as? PdfViewerActivity
            ?: error("The viewer was not recreated")
        removeMonitor(monitor)
        try {
            await { recreated.pages.visiblePagesSharp }
            runOnMainSync {
                check(recreated !== activity)
                check(abs(recreated.pages.zoom - 2f) < 0.001f) { "zoom ${recreated.pages.zoom}" }
                check(abs(recreated.pages.offsetY - offset) < 0.001f) { "offset ${recreated.pages.offsetY} != $offset" }
                check(recreated.pages.camera?.currentPage() == page)
            }
        } finally {
            runOnMainSync { recreated.finish() }
        }
        return "recreate=ok"
    }

    private fun failures(damaged: File): String {
        val broken = launch("${PdfFiles.DIRECTORY}/${damaged.name}")
        await { broken.failure.visibility == View.VISIBLE }
        runOnMainSync { broken.finish() }
        val outside = launch("../shared_prefs/x.pdf", waitForWindow = false)
        await { outside.isFinishing || outside.isDestroyed }
        return "damaged=error outside=refused"
    }

    private fun launch(path: String, waitForWindow: Boolean = true): PdfViewerActivity {
        val intent = PdfViewerActivity.intent(targetContext, path)
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
            .putExtra(PdfViewerActivity.EXTRA_BACK, "back")
            .putExtra(PdfViewerActivity.EXTRA_PAGE, "page")
            .putExtra(PdfViewerActivity.EXTRA_PAGE_ERROR, "error")
            .putExtra(PdfViewerActivity.EXTRA_RETRY, "retry")
        val monitor = addMonitor(PdfViewerActivity::class.java.name, null, false)
        targetContext.startActivity(intent)
        val activity = waitForMonitorWithTimeout(monitor, 10_000) as? PdfViewerActivity
            ?: error("Could not start the viewer")
        removeMonitor(monitor)
        if (waitForWindow) {
            await {
                activity.hasWindowFocus() &&
                    (activity.pages.width > 0 && activity.pages.pageCount > 0 || activity.failure.visibility == View.VISIBLE)
            }
        }
        return activity
    }

    private data class Geometry(val x: Float, val y: Float, val width: Int, val height: Int)

    private fun geometry(activity: PdfViewerActivity): Geometry {
        val origin = IntArray(2)
        var width = 0
        var height = 0
        runOnMainSync {
            activity.pages.getLocationOnScreen(origin)
            width = activity.pages.width
            height = activity.pages.height
        }
        return Geometry(origin[0] + width * 0.5f, origin[1] + height * 0.55f, width, height)
    }

    private fun frameSummary(times: List<Long>): String {
        if (times.isEmpty()) return "frames=0"
        val p95 = times[(times.size * 95 + 99) / 100 - 1] / 1_000_000.0
        return "frames=${times.size} p95Ms=${"%.1f".format(Locale.ROOT, p95)} worstMs=${"%.1f".format(Locale.ROOT, times.last() / 1_000_000.0)} " +
            "framesOver50Ms=${times.count { it > 50_000_000 }}"
    }

    /** Memory after collecting the images that left the screen. */
    private fun restingPss(): Long {
        Runtime.getRuntime().gc()
        SystemClock.sleep(300)
        return Debug.getPss()
    }

    private fun writeFixture(file: File, count: Int) {
        val document = PdfDocument()
        try {
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 28f }
            for (number in 1..count) {
                val page = document.startPage(PdfDocument.PageInfo.Builder(595, 842, number).create())
                for (line in 0 until 30) page.canvas.drawText("Page $number line $line", 60f, 80f + line * 24f, paint)
                document.finishPage(page)
            }
            file.outputStream().use(document::writeTo)
        } finally {
            document.close()
        }
    }

    private fun assertZoom(activity: PdfViewerActivity, expected: Float) {
        SystemClock.sleep(160)
        var actual = Float.NaN
        runOnMainSync { actual = activity.pages.zoom }
        check(abs(expected - actual) < 0.001f) { "Expected zoom $expected after release, got $actual" }
    }

    private fun await(describe: () -> String = { "" }, condition: () -> Boolean) {
        val deadline = SystemClock.uptimeMillis() + 15_000
        do {
            var ready = false
            runOnMainSync { ready = condition() }
            if (ready) return
            SystemClock.sleep(20)
        } while (SystemClock.uptimeMillis() < deadline)
        var state = ""
        runOnMainSync { state = describe() }
        error("Timed out waiting for the viewer $state")
    }

    private fun shell(command: String) =
        ParcelFileDescriptor.AutoCloseInputStream(uiAutomation.executeShellCommand(command))
            .bufferedReader().use { it.readText() }

    private fun doubleTap(x: Float, y: Float) {
        repeat(2) {
            val down = SystemClock.uptimeMillis()
            inject(down, MotionEvent.ACTION_DOWN, x, y)
            SystemClock.sleep(42)
            inject(down, MotionEvent.ACTION_UP, x, y)
            SystemClock.sleep(65)
        }
    }

    private fun drag(x: Float, fromY: Float, toY: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, fromY)
        for (step in 1..10) {
            SystemClock.sleep(30)
            inject(down, MotionEvent.ACTION_MOVE, x, fromY + (toY - fromY) * step / 10)
        }
        SystemClock.sleep(120)
        inject(down, MotionEvent.ACTION_UP, x, toY)
    }

    private fun fling(x: Float, fromY: Float, toY: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, fromY)
        for (step in 1..6) {
            SystemClock.sleep(8)
            inject(down, MotionEvent.ACTION_MOVE, x, fromY + (toY - fromY) * step / 6)
        }
        inject(down, MotionEvent.ACTION_UP, x, toY)
    }

    private fun pinch(x: Float, y: Float, width: Int, widening: Boolean): Long {
        val spans = floatArrayOf(0.10f, 0.17f, 0.24f, 0.33f, 0.48f, 0.62f, 0.78f, 0.92f)
        if (!widening) spans.reverse()
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x - width * spans.first() / 2, y)
        for ((index, span) in spans.withIndex()) {
            val half = width * span / 2
            val action = if (index == 0) MotionEvent.ACTION_POINTER_DOWN or
                (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT) else MotionEvent.ACTION_MOVE
            inject(down, action, x - half, y, x + half)
            if (index < spans.lastIndex) SystemClock.sleep(12)
        }
        val half = width * spans.last() / 2
        inject(down, MotionEvent.ACTION_POINTER_UP or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), x - half, y, x + half)
        inject(down, MotionEvent.ACTION_UP, x - half, y)
        return SystemClock.uptimeMillis() - down
    }

    private fun inject(down: Long, action: Int, x: Float, y: Float, otherX: Float? = null) {
        val positions = if (otherX == null) floatArrayOf(x) else floatArrayOf(x, otherX)
        val event = MotionEvent.obtain(
            down, SystemClock.uptimeMillis(), action, positions.size,
            Array(positions.size) { index ->
                MotionEvent.PointerProperties().apply {
                    id = index
                    toolType = MotionEvent.TOOL_TYPE_FINGER
                }
            },
            Array(positions.size) { index ->
                MotionEvent.PointerCoords().apply {
                    this.x = positions[index]
                    this.y = y
                    pressure = 1f
                    size = 1f
                }
            },
            0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0,
        )
        try {
            check(uiAutomation.injectInputEvent(event, false)) { "Could not dispatch gesture" }
        } finally {
            event.recycle()
        }
    }

    private companion object {
        const val PAGES = 12
        const val SETTLE_MS = 800L
    }
}
