package com.pagepace.reader.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.OverScroller
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * Continuous vertical scroll of the original PDF pages with pinch up to 4x (A-042).
 * Base images are rendered at the fitted width; while zoomed and at rest, a sharper
 * image of the visible part of each page is drawn on top. Only visible and
 * neighbouring pages keep images.
 */
internal class PdfPagesView(
    context: Context,
    private val paperColor: Int,
    paperInk: Int,
    private val retryLabel: String,
    private val pageErrorLabel: String,
    private val listener: Listener,
) : View(context) {
    interface Listener {
        fun onDocumentLoaded(pageCount: Int)
        fun onDocumentFailed()
        fun onPageChanged(page: Int)
        fun onScrolled(down: Boolean)
        fun onTap()
        fun onFirstPageShown()
    }

    private data class Detail(val page: Int, val zoom: Float, val area: RectF, val bitmap: Bitmap)

    private data class Pinch(
        val first: Int,
        val second: Int,
        val span: Float,
        val zoom: Float,
        val anchorX: Float,
        val anchorY: Float,
    )

    private val worker = Executors.newSingleThreadExecutor()
    // PdfRenderer and its pages are only touched on the worker thread.
    private var renderer: PdfRenderer? = null
    private var generation = 0
    private var rendering = false
    private var closed = false

    internal var camera: PdfCamera? = null
        private set
    private var pendingRestore: FloatArray? = null
    private var topPadding = 0f
    private val images = HashMap<Int, Bitmap>()
    private val details = HashMap<Int, Detail>()
    private val failedPages = HashSet<Int>()
    private val failedDetails = HashSet<Int>()
    private val retryButtons = HashMap<Int, RectF>()
    private var lastPage = -1
    private var firstPageShown = false

    private val density = resources.displayMetrics.density
    private val paper = Paint().apply { color = paperColor }
    private val imagePaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val messagePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = paperInk
        textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 16f, resources.displayMetrics)
    }
    private val buttonText = TextPaint(messagePaint).apply { textAlign = Paint.Align.CENTER }
    private val buttonBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = paperInk
        style = Paint.Style.STROKE
        strokeWidth = 1.5f * density
    }
    private val destination = RectF()
    private val scroller = OverScroller(context)
    private var multiplePointers = false
    private var pinch: Pinch? = null

    internal val pageCount get() = camera?.pageCount ?: 0
    internal val zoom get() = camera?.zoom ?: 1f
    internal val offsetX get() = camera?.offsetX ?: 0f
    internal val offsetY get() = camera?.offsetY ?: 0f
    internal val renderingIdle get() = !rendering && scroller.isFinished && pinch == null
    internal val failedPageCount get() = failedPages.size

    /** Share of sampled pixels of a page image that are not blank paper (render check in tests). */
    internal fun inkShare(index: Int): Float {
        val image = images[index] ?: return 0f
        var ink = 0
        var total = 0
        for (y in 0 until image.height step 8) for (x in 0 until image.width step 8) {
            total++
            if (image.getPixel(x, y) != paperColor) ink++
        }
        return ink.toFloat() / total
    }

    /** True when every visible page has an image, sharp enough for the current zoom. */
    internal val visiblePagesSharp: Boolean
        get() {
            val current = camera ?: return false
            if (!current.ready) return false
            return current.visiblePages().all { index ->
                index in images && (!needsDetail(index) || details[index]?.zoom == current.zoom)
            }
        }

    private val gestures = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(event: MotionEvent): Boolean {
            scroller.forceFinished(true)
            return true
        }

        override fun onSingleTapConfirmed(event: MotionEvent): Boolean {
            val retry = retryButtons.entries.firstOrNull { it.value.contains(event.x, event.y) }?.key
            if (retry != null) retryPage(retry) else listener.onTap()
            return performClick()
        }

        override fun onScroll(start: MotionEvent?, end: MotionEvent, dx: Float, dy: Float): Boolean {
            val current = camera ?: return false
            current.scrollBy(dx, dy)
            if (dy != 0f) listener.onScrolled(dy > 0f)
            viewportChanged()
            return true
        }

        override fun onFling(start: MotionEvent?, end: MotionEvent, vx: Float, vy: Float): Boolean {
            val current = camera ?: return false
            val scale = current.scale
            scroller.fling(
                (current.offsetX * scale).roundToInt(), (current.offsetY * scale).roundToInt(),
                -vx.roundToInt(), -vy.roundToInt(),
                (current.minOffsetX() * scale).roundToInt(), (current.maxOffsetX() * scale).roundToInt(),
                (current.minOffsetY() * scale).roundToInt(), (current.maxOffsetY() * scale).roundToInt(),
            )
            postInvalidateOnAnimation()
            return true
        }

        override fun onDoubleTap(event: MotionEvent): Boolean {
            val current = camera ?: return false
            current.zoomAround(if (current.zoom > 1f) 1f else 2f, event.x, event.y)
            viewportChanged()
            return true
        }
    })

    /** Opens a private copy. [restore] is offsetX, offsetY and zoom from a saved state. */
    fun open(file: File, restore: FloatArray? = null) {
        val request = ++generation
        camera = null
        pendingRestore = restore
        clearImages()
        failedPages.clear()
        failedDetails.clear()
        rendering = false
        lastPage = -1
        firstPageShown = false
        scroller.forceFinished(true)
        invalidate()
        worker.execute {
            renderer?.close()
            renderer = null
            try {
                val descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                val pdf = try {
                    PdfRenderer(descriptor)
                } catch (error: Exception) {
                    descriptor.close()
                    throw error
                }
                renderer = pdf
                check(pdf.pageCount > 0) { "Empty PDF" }
                val heights = FloatArray(pdf.pageCount) { index ->
                    pdf.openPage(index).use { page ->
                        check(page.width > 0 && page.height > 0) { "Invalid page size" }
                        page.height.toFloat() / page.width
                    }
                }
                post {
                    if (request != generation || closed) return@post
                    camera = PdfCamera(heights)
                    layoutCamera()
                    listener.onDocumentLoaded(heights.size)
                    viewportChanged()
                }
            } catch (error: Exception) {
                // Damaged, protected or unsupported files end here (A-088).
                renderer?.close()
                renderer = null
                post { if (request == generation && !closed) listener.onDocumentFailed() }
            }
        }
    }

    fun close() {
        if (closed) return
        closed = true
        generation++
        scroller.forceFinished(true)
        clearImages()
        worker.execute {
            renderer?.close()
            renderer = null
        }
        worker.shutdown()
    }

    fun showPage(index: Int) {
        val current = camera ?: return
        scroller.forceFinished(true)
        current.showPage(index)
        viewportChanged()
    }

    /** Space above the first page, in pixels, for the top bar. */
    fun setTopPadding(padding: Float) {
        topPadding = padding
        layoutCamera()
        viewportChanged()
    }

    private fun layoutCamera() {
        val current = camera ?: return
        // A document resting at its start stays right under the top bar.
        val atStart = current.offsetY <= current.minOffsetY() + 1e-4f
        current.resize(width, height, topPadding)
        val restore = pendingRestore
        if (restore != null && current.ready) {
            pendingRestore = null
            current.restore(restore[0], restore[1], restore[2])
        } else if (restore == null && atStart) {
            current.scrollTo(current.offsetX, current.minOffsetY())
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        layoutCamera()
        viewportChanged()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val current = camera ?: return false
        if (!current.ready) return false
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
            multiplePointers = false
            pinch = null
        }
        if (event.pointerCount > 1 && !multiplePointers) {
            multiplePointers = true
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            gestures.onTouchEvent(cancel)
            cancel.recycle()
        }
        if (multiplePointers) trackPinch(current, event) else gestures.onTouchEvent(event)
        return true
    }

    override fun performClick(): Boolean = super.performClick()

    // Two-finger zoom measured from the first two-finger contact, anchored between the fingers.
    private fun trackPinch(current: PdfCamera, event: MotionEvent) {
        val active = pinch
        when (event.actionMasked) {
            MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_MOVE -> {
                if (event.pointerCount < 2) return
                val first = active?.let { event.findPointerIndex(it.first) } ?: 0
                val second = active?.let { event.findPointerIndex(it.second) } ?: 1
                if (first < 0 || second < 0) return
                val x = (event.getX(first) + event.getX(second)) / 2f
                val y = (event.getY(first) + event.getY(second)) / 2f
                val span = hypot(event.getX(first) - event.getX(second), event.getY(first) - event.getY(second))
                if (span < 1f) return
                if (active == null) {
                    pinch = Pinch(
                        event.getPointerId(first), event.getPointerId(second), span, current.zoom,
                        current.offsetX + x / current.scale, current.offsetY + y / current.scale,
                    )
                    return
                }
                if (event.actionMasked == MotionEvent.ACTION_MOVE) {
                    current.pinchTo(active.zoom * span / active.span, active.anchorX, active.anchorY, x, y)
                    viewportChanged()
                }
            }
            MotionEvent.ACTION_POINTER_UP -> {
                val lifted = event.getPointerId(event.actionIndex)
                if (active?.first == lifted || active?.second == lifted) {
                    pinch = null
                    viewportChanged()
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                pinch = null
                viewportChanged()
            }
        }
    }

    override fun computeScroll() {
        val current = camera ?: return
        if (!scroller.computeScrollOffset()) return
        val scale = current.scale
        val previous = current.offsetY
        current.scrollTo(scroller.currX / scale, scroller.currY / scale)
        if (current.offsetY != previous) listener.onScrolled(current.offsetY > previous)
        viewportChanged()
        postInvalidateOnAnimation()
    }

    private fun viewportChanged() {
        if (closed) return
        val current = camera ?: return
        if (!current.ready) return
        val nearby = current.nearbyPages()
        // Recycling is safe while a frame still uses the image: since Android 8 the
        // renderer keeps its own reference to the pixels. Without it, a fast scroll
        // through a scanned book waits on the garbage collector (A-036, A-088).
        images.entries.removeAll { (index, bitmap) -> (index !in nearby).also { if (it) bitmap.recycle() } }
        val visible = current.visiblePages()
        details.entries.removeAll { (index, detail) -> (index !in visible).also { if (it) detail.bitmap.recycle() } }
        val page = current.currentPage()
        if (page != lastPage) {
            lastPage = page
            listener.onPageChanged(page)
        }
        invalidate()
        scheduleRender()
    }

    private fun retryPage(index: Int) {
        failedPages.remove(index)
        failedDetails.remove(index)
        viewportChanged()
    }

    private fun baseWidth(current: PdfCamera, index: Int): Int {
        val aspect = current.heights[index]
        return minOf(current.viewWidth, sqrt(MAX_PAGE_PIXELS / aspect).toInt()).coerceAtLeast(1)
    }

    private fun needsDetail(index: Int): Boolean {
        val current = camera ?: return false
        val base = images[index] ?: return false
        return base.width < current.scale * SHARP_ENOUGH
    }

    // One job at a time: visible pages first, then sharper visible parts at rest, then neighbours.
    private fun scheduleRender() {
        val current = camera ?: return
        if (closed || rendering || !current.ready) return
        val visible = current.visiblePages()
        for (index in visible) {
            if (index !in images && index !in failedPages) return renderBase(current, index)
        }
        if (pinch == null && scroller.isFinished) {
            for (index in visible) {
                if (index in failedPages || index in failedDetails || !needsDetail(index)) continue
                val area = visibleArea(current, index) ?: continue
                val existing = details[index]
                if (existing != null && existing.zoom == current.zoom && existing.area.contains(area)) continue
                return renderDetail(current, index, area)
            }
        }
        for (index in current.nearbyPages()) {
            if (index !in images && index !in failedPages) return renderBase(current, index)
        }
    }

    /** The visible part of a page, in page widths from the page's top left corner. */
    private fun visibleArea(current: PdfCamera, index: Int): RectF? {
        val scale = current.scale
        val top = current.tops[index]
        val area = RectF(
            current.offsetX, current.offsetY - top,
            current.offsetX + current.viewWidth / scale, current.offsetY - top + current.viewHeight / scale,
        )
        return if (area.intersect(0f, 0f, 1f, current.heights[index])) area else null
    }

    private fun renderBase(current: PdfCamera, index: Int) {
        val width = baseWidth(current, index)
        val height = (width * current.heights[index]).roundToInt().coerceIn(1, MAX_PAGE_PIXELS / width)
        render(index, width, height, null) { bitmap ->
            if (bitmap == null) failedPages.add(index)
            else if (index in current.nearbyPages()) images.put(index, bitmap)?.recycle() else bitmap.recycle()
        }
    }

    private fun renderDetail(current: PdfCamera, index: Int, area: RectF) {
        val scale = current.scale
        val zoom = current.zoom
        val width = (area.width() * scale).roundToInt().coerceAtLeast(1)
        val height = (area.height() * scale).roundToInt().coerceAtLeast(1)
        if (width.toLong() * height > MAX_DETAIL_PIXELS) return
        render(index, width, height, Triple(scale, area.left, area.top)) { bitmap ->
            if (bitmap == null) failedDetails.add(index)
            else if (index in current.visiblePages()) {
                details.put(index, Detail(index, zoom, area, bitmap))?.bitmap?.recycle()
            } else bitmap.recycle()
        }
    }

    /** [window] is the screen scale and the top left of the rendered area, in page widths. */
    private fun render(
        index: Int,
        width: Int,
        height: Int,
        window: Triple<Float, Float, Float>?,
        done: (Bitmap?) -> Unit,
    ) {
        rendering = true
        val request = generation
        worker.execute {
            val bitmap = try {
                requireNotNull(renderer).openPage(index).use { page ->
                    val image = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                    image.eraseColor(paperColor)
                    val transform = window?.let { (scale, left, top) ->
                        Matrix().apply {
                            setScale(scale / page.width, scale / page.width)
                            postTranslate(-left * scale, -top * scale)
                        }
                    }
                    page.render(image, null, transform, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    image
                }
            } catch (error: Exception) {
                null
            } catch (error: OutOfMemoryError) {
                null
            }
            post {
                if (request != generation || closed) {
                    bitmap?.recycle()
                    return@post
                }
                rendering = false
                done(bitmap)
                if (!firstPageShown && visiblePagesSharp) {
                    firstPageShown = true
                    listener.onFirstPageShown()
                }
                invalidate()
                scheduleRender()
            }
        }
    }

    override fun onDraw(canvas: Canvas) {
        val current = camera ?: return
        if (!current.ready) return
        val scale = current.scale
        retryButtons.clear()
        for (index in current.visiblePages()) {
            val left = -current.offsetX * scale
            val top = (current.tops[index] - current.offsetY) * scale
            destination.set(left, top, left + scale, top + current.heights[index] * scale)
            if (index in failedPages) {
                canvas.drawRect(destination, paper)
                drawPageError(canvas, index, destination)
                continue
            }
            val base = images[index]
            if (base == null) canvas.drawRect(destination, paper)
            else canvas.drawBitmap(base, null, destination, imagePaint)
            val detail = details[index] ?: continue
            destination.set(
                left + detail.area.left * scale, top + detail.area.top * scale,
                left + detail.area.right * scale, top + detail.area.bottom * scale,
            )
            canvas.drawBitmap(detail.bitmap, null, destination, imagePaint)
        }
    }

    // TELAS-leitor-pdf §1: the message and "Try again" take the place of the page.
    private fun drawPageError(canvas: Canvas, index: Int, page: RectF) {
        val visibleTop = page.top.coerceAtLeast(0f)
        val visibleBottom = page.bottom.coerceAtMost(height.toFloat())
        val margin = 24 * density
        val textWidth = (minOf(page.right, width.toFloat()) - maxOf(page.left, 0f) - 2 * margin).toInt()
        if (textWidth <= 0 || visibleBottom - visibleTop < 1) return
        val message = StaticLayout.Builder.obtain(pageErrorLabel, 0, pageErrorLabel.length, messagePaint, textWidth)
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .build()
        val buttonHeight = 52 * density
        val buttonWidth = minOf(textWidth.toFloat(), buttonText.measureText(retryLabel) + 48 * density)
        val gap = 16 * density
        val blockHeight = message.height + gap + buttonHeight
        val centerX = (maxOf(page.left, 0f) + minOf(page.right, width.toFloat())) / 2f
        val blockTop = (visibleTop + visibleBottom) / 2f - blockHeight / 2f
        canvas.save()
        canvas.translate(centerX - textWidth / 2f, blockTop)
        message.draw(canvas)
        canvas.restore()
        val button = RectF(
            centerX - buttonWidth / 2f, blockTop + message.height + gap,
            centerX + buttonWidth / 2f, blockTop + blockHeight,
        )
        val radius = 26 * density
        canvas.drawRoundRect(button, radius, radius, buttonBorder)
        val baseline = button.centerY() - (buttonText.descent() + buttonText.ascent()) / 2f
        canvas.drawText(retryLabel, button.centerX(), baseline, buttonText)
        retryButtons[index] = button
    }

    private fun clearImages() {
        images.values.forEach(Bitmap::recycle)
        images.clear()
        details.values.forEach { it.bitmap.recycle() }
        details.clear()
        retryButtons.clear()
    }

    private companion object {
        const val MAX_PAGE_PIXELS = 1_600_000
        // A detail image is at most the size of a large screen.
        const val MAX_DETAIL_PIXELS = 4_200_000L
        const val SHARP_ENOUGH = 0.95f
    }
}
