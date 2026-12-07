package com.pagepace.sa3kotlin

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import java.io.IOException
import java.util.concurrent.Executors
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sqrt

internal class PdfView(
    context: Context,
    private val onFirstPage: () -> Unit,
    private val onError: () -> Unit,
) : View(context) {
    private val worker = Executors.newSingleThreadExecutor()
    // PdfRenderer and all its pages belong to the worker.
    private var renderer: PdfRenderer? = null
    private var generation = 0
    private var rendering = false
    private var closed = false

    // Coordinates are in page widths so the document position survives a zoom.
    private var pageTops = floatArrayOf()
    private var pageHeights = floatArrayOf()
    private val images = mutableMapOf<Int, Bitmap>()
    private val failedPages = mutableSetOf<Int>()
    private val paperColor = context.getColor(R.color.pdf_paper)
    private val paper = Paint().apply { color = paperColor }
    private val imagePaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val destination = RectF()
    private var offsetX = 0f
    internal var offsetY = 0f
        private set
    internal var zoom = 1f
        private set
    internal val pageCount get() = pageHeights.size
    internal val visiblePageDrawn get() = visiblePages().first in images
    private val pixelsPerPageWidth get() = width * zoom
    private var multiplePointers = false
    private var pinch: Pinch? = null

    private val drag = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(event: MotionEvent) = true

        override fun onScroll(start: MotionEvent?, end: MotionEvent, dx: Float, dy: Float): Boolean {
            offsetX += dx / pixelsPerPageWidth
            offsetY += dy / pixelsPerPageWidth
            updateViewport()
            return true
        }

        override fun onDoubleTap(event: MotionEvent): Boolean {
            val previous = pixelsPerPageWidth
            zoom = if (zoom > 1f) 1f else 2f
            offsetX += event.x / previous - event.x / pixelsPerPageWidth
            offsetY += event.y / previous - event.y / pixelsPerPageWidth
            updateViewport()
            return true
        }
    })

    fun open(uri: Uri) {
        val request = ++generation
        pageTops = floatArrayOf()
        pageHeights = floatArrayOf()
        images.clear()
        failedPages.clear()
        offsetX = 0f
        offsetY = 0f
        zoom = 1f
        rendering = false
        invalidate()
        worker.execute {
            renderer?.close()
            renderer = null
            try {
                val descriptor = context.contentResolver.openFileDescriptor(uri, "r")
                    ?: throw IOException("No file descriptor")
                val pdf = try {
                    PdfRenderer(descriptor)
                } catch (error: Exception) {
                    descriptor.close()
                    throw error
                }
                renderer = pdf
                check(pdf.pageCount > 0)
                val heights = FloatArray(pdf.pageCount) { index ->
                    pdf.openPage(index).use { page ->
                        check(page.width > 0 && page.height > 0)
                        page.height.toFloat() / page.width
                    }
                }
                var top = 0f
                val tops = FloatArray(heights.size) { index ->
                    val start = top
                    top += heights[index] + PAGE_GAP
                    start
                }
                post {
                    if (request != generation) return@post
                    pageHeights = heights
                    pageTops = tops
                    updateViewport()
                }
            } catch (error: Exception) {
                renderer?.close()
                renderer = null
                post { if (request == generation) onError() }
            }
        }
    }

    fun close() {
        closed = true
        generation++
        images.clear()
        worker.execute { renderer?.close() }
        worker.shutdown()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (pageCount == 0 || width == 0) return false
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
            multiplePointers = false
            pinch = null
        }
        if (event.pointerCount > 1 && !multiplePointers) {
            multiplePointers = true
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            drag.onTouchEvent(cancel)
            cancel.recycle()
        }
        if (multiplePointers) trackPinch(event) else drag.onTouchEvent(event)
        return true
    }

    private fun trackPinch(event: MotionEvent) {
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
                    pinch = Pinch(event.getPointerId(first), event.getPointerId(second), span, zoom,
                        offsetX + x / pixelsPerPageWidth, offsetY + y / pixelsPerPageWidth)
                    return
                }
                if (event.actionMasked == MotionEvent.ACTION_MOVE) {
                    zoom = (active.zoom * span / active.span).coerceIn(1f, MAX_ZOOM)
                    offsetX = active.anchorX - x / pixelsPerPageWidth
                    offsetY = active.anchorY - y / pixelsPerPageWidth
                    updateViewport()
                }
            }
            MotionEvent.ACTION_POINTER_UP -> {
                val lifted = event.getPointerId(event.actionIndex)
                if (active?.first == lifted || active?.second == lifted) {
                    pinch = null
                    updateViewport()
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                pinch = null
                updateViewport()
            }
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) = updateViewport()

    override fun onDraw(canvas: Canvas) {
        val scale = pixelsPerPageWidth
        for (index in visiblePages()) {
            val left = -offsetX * scale
            val top = (pageTops[index] - offsetY) * scale
            destination.set(left, top, left + scale, top + pageHeights[index] * scale)
            val bitmap = images[index]
            if (bitmap == null) canvas.drawRect(destination, paper)
            else canvas.drawBitmap(bitmap, null, destination, imagePaint)
        }
    }

    private fun visiblePages(): IntRange {
        if (pageCount == 0 || width == 0 || height == 0) return IntRange.EMPTY
        return pageAt(offsetY)..pageAt(offsetY + height / pixelsPerPageWidth)
    }

    private fun pageAt(position: Float): Int {
        val index = pageTops.binarySearch(position)
        return if (index >= 0) index else (-index - 2).coerceAtLeast(0)
    }

    private fun updateViewport() {
        if (closed || pageCount == 0 || width == 0 || height == 0) return
        val docHeight = pageTops.last() + pageHeights.last()
        offsetX = offsetX.coerceIn(0f, 1f - width / pixelsPerPageWidth)
        offsetY = offsetY.coerceIn(0f, (docHeight - height / pixelsPerPageWidth).coerceAtLeast(0f))
        val visible = visiblePages()
        val nearby = (visible.first - 1).coerceAtLeast(0)..(visible.last + 1).coerceAtMost(pageCount - 1)
        images.keys.retainAll(nearby)
        invalidate()
        if (rendering) return

        // Keep the current image during a pinch, then refresh at the committed scale.
        val pages = visible + (nearby - visible.toSet())
        for (index in pages) {
            if (index in failedPages) continue
            val aspect = pageHeights[index]
            val requestedWidth = if (pinch != null) width else pixelsPerPageWidth.roundToInt()
            val renderWidth = minOf(requestedWidth, sqrt(MAX_PAGE_PIXELS / aspect).toInt()).coerceAtLeast(1)
            val existing = images[index]
            if (existing != null && (pinch != null || existing.width == renderWidth)) continue
            drawPage(index, renderWidth, (renderWidth * aspect).roundToInt().coerceIn(1, MAX_PAGE_PIXELS / renderWidth))
            return
        }
    }

    private data class Pinch(
        val first: Int,
        val second: Int,
        val span: Float,
        val zoom: Float,
        val anchorX: Float,
        val anchorY: Float,
    )

    private fun drawPage(index: Int, width: Int, height: Int) {
        rendering = true
        val request = generation
        worker.execute {
            val bitmap = try {
                requireNotNull(renderer).openPage(index).use { page ->
                    Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).also { image ->
                        image.eraseColor(paperColor)
                        page.render(image, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    }
                }
            } catch (error: Exception) {
                null
            }
            post {
                if (request != generation) return@post
                rendering = false
                val visible = visiblePages()
                if (bitmap == null) {
                    failedPages.add(index)
                    if (index in visible) onError()
                } else if (index in (visible.first - 1)..(visible.last + 1)) {
                    images[index] = bitmap
                    if (index == 0) onFirstPage()
                }
                updateViewport()
            }
        }
    }

    private companion object {
        const val MAX_ZOOM = 4f
        const val PAGE_GAP = 0.016f
        const val MAX_PAGE_PIXELS = 1_600_000
    }
}
