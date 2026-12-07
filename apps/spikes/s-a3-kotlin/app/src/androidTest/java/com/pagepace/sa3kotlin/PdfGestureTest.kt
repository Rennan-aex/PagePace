package com.pagepace.sa3kotlin

import android.app.Activity
import android.app.Instrumentation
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
import android.view.Window
import java.io.File
import java.util.Collections
import kotlin.math.abs

class PdfGestureTest : Instrumentation() {
    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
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
            val x = origin[0] + width * 0.5f
            val y = origin[1] + height * 0.45f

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
