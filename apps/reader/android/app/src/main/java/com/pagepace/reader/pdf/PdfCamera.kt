package com.pagepace.reader.pdf

/**
 * Page layout and viewport of the continuous PDF scroll. Document coordinates are in
 * page widths (every page is fitted to the same width), so a position survives zoom
 * and rotation. Kept free of Android types so it runs in JVM tests.
 */
internal class PdfCamera(heights: FloatArray, private val gap: Float = PAGE_GAP) {
    val heights = heights.copyOf()
    val tops = FloatArray(heights.size)
    val documentHeight: Float

    var viewWidth = 0
        private set
    var viewHeight = 0
        private set
    /** Pixels above the first page, under the top bar. */
    var topPadding = 0f
        private set
    var offsetX = 0f
        private set
    var offsetY = 0f
        private set
    var zoom = 1f
        private set

    init {
        require(heights.isNotEmpty() && heights.all { it > 0f && it.isFinite() })
        var top = 0f
        for (index in heights.indices) {
            tops[index] = top
            top += heights[index] + gap
        }
        documentHeight = top - gap
    }

    val pageCount get() = heights.size
    /** Screen pixels per document unit (one page width). */
    val scale get() = viewWidth * zoom
    val ready get() = viewWidth > 0 && viewHeight > 0

    fun resize(width: Int, height: Int, padding: Float) {
        viewWidth = width
        viewHeight = height
        topPadding = padding
        clamp()
    }

    fun pageAt(position: Float): Int {
        val index = tops.binarySearch(position)
        return if (index >= 0) index else (-index - 2).coerceIn(0, pageCount - 1)
    }

    fun visiblePages(): IntRange {
        if (!ready) return IntRange.EMPTY
        return pageAt(offsetY)..pageAt(offsetY + viewHeight / scale)
    }

    /** Visible pages plus one neighbour on each side. */
    fun nearbyPages(): IntRange {
        val visible = visiblePages()
        if (visible.isEmpty()) return visible
        return (visible.first - 1).coerceAtLeast(0)..(visible.last + 1).coerceAtMost(pageCount - 1)
    }

    /** The page under the middle of the screen, counted from 0. */
    fun currentPage(): Int = if (!ready) 0 else pageAt(offsetY + viewHeight / 2f / scale)

    fun scrollBy(dx: Float, dy: Float) {
        if (!ready) return
        offsetX += dx / scale
        offsetY += dy / scale
        clamp()
    }

    fun scrollTo(x: Float, y: Float) {
        offsetX = x
        offsetY = y
        clamp()
    }

    /** Puts the top of a page right under the top padding. */
    fun showPage(index: Int) {
        if (!ready) return
        offsetY = tops[index.coerceIn(0, pageCount - 1)] - topPadding / scale
        clamp()
    }

    /**
     * The reading position (A-029): the page right under the top padding, from 0, and the
     * share (0 to 1) of that page above it.
     */
    fun position(): Pair<Int, Float> {
        val y = if (!ready) offsetY else offsetY + topPadding / scale
        val page = pageAt(y)
        return page to ((y - tops[page]) / heights[page]).coerceIn(0f, 1f)
    }

    /** Back at a [position]: that share of the page sits right under the top padding. */
    fun showPosition(page: Int, share: Float) {
        if (!ready) return
        val index = page.coerceIn(0, pageCount - 1)
        offsetY = tops[index] + share.coerceIn(0f, 1f) * heights[index] - topPadding / scale
        clamp()
    }

    /**
     * Centres the space between [top] and [bottom] (shares of the height of [page]) in the
     * part of the screen under the top padding (A-019: Ir para o trecho).
     */
    fun centerOn(page: Int, top: Float, bottom: Float) {
        if (!ready) return
        val index = page.coerceIn(0, pageCount - 1)
        val middle = tops[index] + (top + bottom) / 2f * heights[index]
        val visible = (viewHeight - topPadding) / scale
        offsetY = middle - topPadding / scale - visible / 2f
        clamp()
    }

    /** Changes the zoom keeping the document point under (x, y) on screen in place. */
    fun zoomAround(target: Float, x: Float, y: Float) {
        if (!ready) return
        val anchorX = offsetX + x / scale
        val anchorY = offsetY + y / scale
        zoom = target.coerceIn(MIN_ZOOM, MAX_ZOOM)
        offsetX = anchorX - x / scale
        offsetY = anchorY - y / scale
        clamp()
    }

    /** Sets the zoom so that the document point [anchorX], [anchorY] sits at (x, y). */
    fun pinchTo(target: Float, anchorX: Float, anchorY: Float, x: Float, y: Float) {
        if (!ready) return
        zoom = target.coerceIn(MIN_ZOOM, MAX_ZOOM)
        offsetX = anchorX - x / scale
        offsetY = anchorY - y / scale
        clamp()
    }

    fun restore(x: Float, y: Float, savedZoom: Float) {
        zoom = savedZoom.coerceIn(MIN_ZOOM, MAX_ZOOM)
        scrollTo(x, y)
    }

    // Page points (the PDF's own unit, origin at the top left) scale with the page width:
    // a page of [pageWidth] points is one document unit wide (A-043, M3-T02).

    /** Screen x of a point on a page that is [pageWidth] points wide. */
    fun screenX(pointX: Float, pageWidth: Float) = (pointX / pageWidth - offsetX) * scale

    /** Screen y of a point on page [index] that is [pageWidth] points wide. */
    fun screenY(index: Int, pointY: Float, pageWidth: Float) =
        (tops[index] + pointY / pageWidth - offsetY) * scale

    /** The page under the screen height [y]. */
    fun pageUnder(y: Float): Int = pageAt(offsetY + y / scale)

    /** Page point x under the screen x [x], on a page that is [pageWidth] points wide. */
    fun pointX(x: Float, pageWidth: Float) = (offsetX + x / scale) * pageWidth

    /** Page point y under the screen y [y], on page [index] that is [pageWidth] points wide. */
    fun pointY(index: Int, y: Float, pageWidth: Float) = (offsetY + y / scale - tops[index]) * pageWidth

    fun minOffsetX() = 0f
    fun maxOffsetX() = if (!ready) 0f else (1f - viewWidth / scale).coerceAtLeast(0f)
    fun minOffsetY() = if (!ready) 0f else -topPadding / scale
    fun maxOffsetY() = if (!ready) 0f else (documentHeight - viewHeight / scale).coerceAtLeast(minOffsetY())

    private fun clamp() {
        if (!ready) return
        offsetX = offsetX.coerceIn(minOffsetX(), maxOffsetX())
        offsetY = offsetY.coerceIn(minOffsetY(), maxOffsetY())
    }

    companion object {
        // Pages touch, so the document reads as one continuous strip (PO, 2026-12-12).
        const val PAGE_GAP = 0f
        const val MIN_ZOOM = 1f
        const val MAX_ZOOM = 4f
    }
}
