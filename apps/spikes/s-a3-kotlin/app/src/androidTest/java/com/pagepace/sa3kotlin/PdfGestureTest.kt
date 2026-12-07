package com.pagepace.sa3kotlin

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.Activity
import android.app.Instrumentation
import android.content.ClipboardManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.pdf.PdfDocument
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.view.FrameMetrics
import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.Window
import android.view.accessibility.AccessibilityNodeInfo
import java.io.File
import java.util.Collections
import kotlin.math.abs

class PdfGestureTest : Instrumentation() {
    private var selectionOnly = false

    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
        selectionOnly = arguments?.getString("selection") == "true"
        start()
    }

    override fun onStart() {
        val output = Bundle()
        try {
            output.putString("stream", "\n${verifyGestures()}\n")
            finish(Activity.RESULT_OK, output)
        } catch (error: Throwable) {
            output.putString("shortMsg", error.toString())
            output.putString("stream", error.stackTraceToString())
            finish(Activity.RESULT_CANCELED, output)
        }
    }

    private fun verifyGestures(): String {
        val monitor = addMonitor(PdfActivity::class.java.name, null, false)
        // The shell launch also works on devices that block background launches from the test app.
        val launch = ParcelFileDescriptor.AutoCloseInputStream(uiAutomation.executeShellCommand(
            "am start -W -n ${targetContext.packageName}/.PdfActivity",
        )).bufferedReader().use { it.readText() }
        val activity = waitForMonitorWithTimeout(monitor, 5_000) as? PdfActivity
            ?: error("Could not launch the test activity: $launch")
        val frames = Collections.synchronizedList(mutableListOf<Long>())
        val metrics = HandlerThread("pdf-frame-metrics").apply { start() }
        val listener = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
            val duration = frame.getMetric(FrameMetrics.TOTAL_DURATION)
            if (duration >= 0) frames.add(duration)
        }
        try {
            val file = File(targetContext.filesDir, "gesture-test.pdf")
            check(file.isFile) { "Missing gesture-test.pdf in the app files directory" }
            val started = SystemClock.uptimeMillis()
            runOnMainSync { activity.openPdf(Uri.fromFile(file)) }
            await { activity.viewer.visiblePageDrawn }
            val firstPageMs = SystemClock.uptimeMillis() - started
            val origin = IntArray(2)
            var width = 0
            var height = 0
            var pages = 0
            runOnMainSync {
                activity.viewer.getLocationOnScreen(origin)
                width = activity.viewer.width
                height = activity.viewer.height
                pages = activity.viewer.pageCount
                activity.window.addOnFrameMetricsAvailableListener(listener, Handler(metrics.looper))
            }
            if (selectionOnly) return verifySelection(activity, file, origin, width, height)
            val x = origin[0] + width * 0.5f
            val y = origin[1] + height * 0.45f

            // Measure gesture delivery after the initial page prefetch is complete.
            await { activity.viewer.renderingIdle }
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

            var beforeScroll = 0f
            runOnMainSync { beforeScroll = activity.viewer.offsetY }
            val yEnd = origin[1] + height * 0.15f
            val down = SystemClock.uptimeMillis()
            inject(down, MotionEvent.ACTION_DOWN, x, y)
            for (step in 1..8) {
                SystemClock.sleep(12)
                inject(down, MotionEvent.ACTION_MOVE, x, y + (yEnd - y) * step / 8)
            }
            inject(down, MotionEvent.ACTION_UP, x, yEnd)
            await { activity.viewer.offsetY > beforeScroll && activity.viewer.visiblePageDrawn }
            SystemClock.sleep(150)
            val times = synchronized(frames) { frames.sorted() }
            check(times.isNotEmpty()) { "No window frames measured" }
            check(pinchTimes.max() <= 250) { "The test did not deliver rapid pinches: $pinchTimes" }
            val p95 = times[(times.size * 95 + 99) / 100 - 1] / 1_000_000.0
            val worst = times.last() / 1_000_000.0
            return "PASS pages=$pages firstPageMs=$firstPageMs zoomChecks=15 drag=ok " +
                "pinchMs=${pinchTimes.min()}-${pinchTimes.max()} pssAtRestKiB=${Debug.getPss()} " +
                "frames=${times.size} p95Ms=$p95 worstMs=$worst framesOver200Ms=${times.count { it > 200_000_000 }}"
        } finally {
            runOnMainSync {
                activity.window.removeOnFrameMetricsAvailableListener(listener)
                activity.finish()
            }
            metrics.quitSafely()
        }
    }

    private fun verifySelection(activity: PdfActivity, file: File, origin: IntArray, width: Int, height: Int): String {
        val (pageWidth, word) = PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { pdf ->
            pdf.openPage(0).use { page ->
                val bounds = page.searchText("Phobos").flatMap { it.bounds }
                    .filter { it.centerY() * width / page.width < height * 0.75f }
                    .minBy { abs(it.centerX() / page.width - 0.5f) }
                page.width to bounds
            }
        }
        val scale = width.toFloat() / pageWidth
        val x = origin[0] + word.centerX() * scale
        val y = origin[1] + word.centerY() * scale
        val clean = capturePixels()
        longPress(x, y)
        await { activity.viewer.selection != null }
        val initial = readSelection(activity)
        check(initial.page == 1 && initial.text.equals("Phobos", ignoreCase = true)) {
            "Wrong word or page selected by the long press: page=${initial.page} text=${initial.text}"
        }
        val marked = RectF(initial.rectangles.first())
        initial.rectangles.forEach { marked.union(it) }
        check(abs(marked.left - word.left) <= 2 && abs(marked.right - word.right) <= 2 &&
            abs(marked.top - word.top) <= 2 && abs(marked.bottom - word.bottom) <= 2) {
            "The selection bounds $marked do not match the word bounds $word"
        }
        assertHighlight(activity, initial, word, origin, clean)
        clean.recycle()
        copySelection(activity, initial.text)
        await { activity.viewer.selection == null }
        longPress(x, y)
        await { activity.viewer.selection == initial }

        val centerX = origin[0] + width * 0.5f
        pinch(centerX, y, width, widening = true) {
            await { activity.viewer.zoom >= 2f }
            check(readSelection(activity) == initial) { "Selection changed while fingers were down" }
            assertHighlight(activity, initial, word, origin)
        }
        assertZoom(activity, 4f)
        check(readSelection(activity) == initial)
        assertHighlight(activity, initial, word, origin)
        pinch(centerX, y, width, widening = false)
        assertZoom(activity, 1f)
        val scroll = SystemClock.uptimeMillis()
        inject(scroll, MotionEvent.ACTION_DOWN, centerX, y)
        for (step in 1..8) {
            SystemClock.sleep(16)
            inject(scroll, MotionEvent.ACTION_MOVE, centerX, y - step * height / 100f)
        }
        inject(scroll, MotionEvent.ACTION_UP, centerX, y - 8 * height / 100f)
        await { activity.viewer.offsetY > 0f }
        check(readSelection(activity) == initial)
        assertHighlight(activity, initial, word, origin)
        copySelection(activity, initial.text)

        val controlled = File(targetContext.cacheDir, "selection-text.pdf")
        val scanned = File(targetContext.cacheDir, "selection-image.pdf")
        try {
            writeSelectionFixture(controlled, imageOnly = false)
            runOnMainSync { activity.openPdf(Uri.fromFile(controlled)) }
            await { activity.viewer.visiblePageDrawn }
            val fixtureScale = width / 600f
            longPress(origin[0] + 115 * fixtureScale, origin[1] + 108 * fixtureScale)
            await { activity.viewer.selection?.text == "Alpha" }
            val alpha = readSelection(activity)
            var handle = RectF()
            runOnMainSync {
                val point = alpha.end.point
                handle = activity.viewer.screenBounds(alpha, RectF(point.x.toFloat(), point.y.toFloat(),
                    point.x.toFloat(), point.y.toFloat()))
            }
            val dragX = origin[0] + handle.left
            val dragY = origin[1] + handle.top + 5
            val down = SystemClock.uptimeMillis()
            inject(down, MotionEvent.ACTION_DOWN, dragX, dragY)
            val textWidth = Paint().apply { textSize = 36f }.measureText("Alpha Beta")
            val targetX = origin[0] + (80 + textWidth) * fixtureScale
            for (step in 1..8) {
                SystemClock.sleep(20)
                inject(down, MotionEvent.ACTION_MOVE, dragX + (targetX - dragX) * step / 8, dragY)
            }
            inject(down, MotionEvent.ACTION_UP, targetX, dragY)
            SystemClock.sleep(500)
            val extended = readSelection(activity)
            check(extended.text.trim() == "Alpha Beta") {
                "Dragging the end handle kept '${extended.text}' (initial edge=${alpha.end}, final=${extended.end})"
            }
            copySelection(activity, extended.text)

            writeSelectionFixture(scanned, imageOnly = true)
            runOnMainSync { activity.openPdf(Uri.fromFile(scanned)) }
            await { activity.viewer.visiblePageDrawn }
            longPress(origin[0] + 115 * fixtureScale, origin[1] + 108 * fixtureScale)
            SystemClock.sleep(350)
            runOnMainSync { check(activity.viewer.selection == null) { "A bitmap-only PDF was selectable" } }
        } finally {
            controlled.delete()
            scanned.delete()
        }
        return "PASS selection word=Phobos page=1 highlight=before,during,after,scrolled " +
            "text=stable copy=exact handles=expanded scanned=not-selectable"
    }

    private fun readSelection(activity: PdfActivity): PdfSelection {
        var current: PdfSelection? = null
        runOnMainSync { current = activity.viewer.selection }
        return checkNotNull(current)
    }

    private fun assertHighlight(
        activity: PdfActivity, current: PdfSelection, word: RectF, origin: IntArray, clean: Bitmap? = null,
    ) {
        val bounds = RectF()
        runOnMainSync { bounds.set(activity.viewer.screenBounds(current, word)) }
        bounds.offset(origin[0].toFloat(), origin[1].toFloat())
        SystemClock.sleep(60)
        val screenshot = capturePixels()
        try {
            var tinted = 0
            var total = 0
            for (y in bounds.top.toInt().coerceAtLeast(0) until bounds.bottom.toInt().coerceAtMost(screenshot.height)) {
                for (x in bounds.left.toInt().coerceAtLeast(0) until bounds.right.toInt().coerceAtMost(screenshot.width)) {
                    val pixel = screenshot.getPixel(x, y)
                    if (Color.blue(pixel) - Color.red(pixel) > 40 && clean?.getPixel(x, y) != pixel) tinted++
                    total++
                }
            }
            check(total > 0 && tinted * 2 > total) { "Wrong on-screen highlight at $bounds: $tinted/$total tinted" }
        } finally {
            screenshot.recycle()
        }
    }

    private fun capturePixels(): Bitmap {
        val screenshot = checkNotNull(uiAutomation.takeScreenshot())
        if (screenshot.config != Bitmap.Config.HARDWARE) return screenshot
        return checkNotNull(screenshot.copy(Bitmap.Config.ARGB_8888, false)).also { screenshot.recycle() }
    }

    private fun copySelection(activity: PdfActivity, expected: String) {
        uiAutomation.serviceInfo = uiAutomation.serviceInfo.apply {
            flags = flags or AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
        }
        val label = targetContext.getString(android.R.string.copy)
        val deadline = SystemClock.uptimeMillis() + 4_000
        do {
            val roots = uiAutomation.windows.mapNotNull { it.root }
            val node = roots.asSequence().flatMap { it.findAccessibilityNodeInfosByText(label).asSequence() }
                .firstOrNull { it.text?.toString() == label || it.contentDescription?.toString() == label }
            if (node?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) {
                await {
                    val clipboard = activity.getSystemService(ClipboardManager::class.java)
                    clipboard.primaryClip?.getItemAt(0)?.text?.toString() == expected
                }
                return
            }
            SystemClock.sleep(50)
        } while (SystemClock.uptimeMillis() < deadline)
        error("The native Copy action was not available")
    }

    private fun longPress(x: Float, y: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, y)
        SystemClock.sleep(ViewConfiguration.getLongPressTimeout() + 100L)
        inject(down, MotionEvent.ACTION_UP, x, y)
    }

    private fun writeSelectionFixture(file: File, imageOnly: Boolean) {
        val document = PdfDocument()
        try {
            val page = document.startPage(PdfDocument.PageInfo.Builder(600, 800, 1).create())
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 36f }
            if (imageOnly) {
                val image = Bitmap.createBitmap(600, 800, Bitmap.Config.ARGB_8888)
                image.eraseColor(Color.WHITE)
                android.graphics.Canvas(image).drawText("Alpha Beta", 80f, 120f, paint)
                page.canvas.drawBitmap(image, 0f, 0f, null)
            } else {
                page.canvas.drawText("Alpha Beta", 80f, 120f, paint)
            }
            document.finishPage(page)
            file.outputStream().use(document::writeTo)
        } finally {
            document.close()
        }
    }

    private fun assertZoom(activity: PdfActivity, expected: Float) {
        SystemClock.sleep(160)
        var actual = Float.NaN
        runOnMainSync { actual = activity.viewer.zoom }
        check(abs(expected - actual) < 0.001f) { "Expected zoom $expected after release, got $actual" }
    }

    private fun await(condition: () -> Boolean) {
        val deadline = SystemClock.uptimeMillis() + 15_000
        do {
            var ready = false
            runOnMainSync { ready = condition() }
            if (ready) return
            SystemClock.sleep(20)
        } while (SystemClock.uptimeMillis() < deadline)
        error("Timed out waiting for the viewer")
    }

    private fun doubleTap(x: Float, y: Float) {
        repeat(2) {
            val down = SystemClock.uptimeMillis()
            inject(down, MotionEvent.ACTION_DOWN, x, y)
            SystemClock.sleep(42)
            inject(down, MotionEvent.ACTION_UP, x, y)
            SystemClock.sleep(65)
        }
    }

    private fun pinch(x: Float, y: Float, width: Int, widening: Boolean, beforeRelease: () -> Unit = {}): Long {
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
        beforeRelease()
        inject(down, MotionEvent.ACTION_POINTER_UP or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), x - half, y, x + half)
        inject(down, MotionEvent.ACTION_UP, x - half, y)
        return SystemClock.uptimeMillis() - down
    }

    private fun inject(down: Long, action: Int, x: Float, y: Float, otherX: Float? = null) {
        val positions = if (otherX == null) floatArrayOf(x) else floatArrayOf(x, otherX)
        val event = MotionEvent.obtain(
            down, SystemClock.uptimeMillis(), action, positions.size,
            Array(positions.size) { index -> MotionEvent.PointerProperties().apply {
                id = index
                toolType = MotionEvent.TOOL_TYPE_FINGER
            } },
            Array(positions.size) { index -> MotionEvent.PointerCoords().apply {
                this.x = positions[index]
                this.y = y
                pressure = 1f
                size = 1f
            } },
            0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0,
        )
        try {
            check(uiAutomation.injectInputEvent(event, false)) { "Could not dispatch gesture" }
        } finally {
            event.recycle()
        }
    }
}
