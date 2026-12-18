package com.pagepace.reader.pdf

import android.animation.ValueAnimator
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlendMode
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Point
import android.graphics.PointF
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfRenderer
import android.os.Build
import android.os.ParcelFileDescriptor
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.ActionMode
import android.view.GestureDetector
import android.view.Menu
import android.view.MenuItem
import android.view.MotionEvent
import android.view.View
import android.view.animation.LinearInterpolator
import android.widget.OverScroller
import com.pagepace.reader.ocr.OcrPages
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * Continuous vertical scroll of the original PDF pages with pinch up to 4x (A-042).
 * Base images are rendered at the fitted width; while zoomed and at rest, a sharper
 * image of the visible part of each page is drawn on top. Only visible and
 * neighbouring pages keep images. From Android 15 a long press selects text inside a
 * page, with the system handles and Copy action (A-043, M3-T02). Saved highlights and notes
 * are drawn over the pages (M3-T03).
 */
internal class PdfPagesView(
    context: Context,
    private val paperColor: Int,
    paperInk: Int,
    selectionColor: Int,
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
        fun onSelectionChanged(selection: PdfSelection?)
        /** A tap on saved marks (M3-T04): the marks under it and their bounds on screen. */
        fun onMarksTapped(marks: List<PdfMark>, bounds: RectF) = Unit
        /** A note dot in the margin (REV-X02), with its centre on the screen. */
        fun onNoteDotTapped(dot: NoteDot, x: Float, y: Float) = Unit
    }

    private data class HandleDrag(val moveStart: Boolean, val fixed: PdfSelection.Edge, val dx: Float, val dy: Float)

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
    /** Where a new document opens when no state is restored: page and share (A-029). */
    private var pendingStart: Pair<Int, Float>? = null
    /** A mark to centre and flash once when the document opens (A-019). */
    private var pendingFocus: String? = null
    private var flashing: String? = null

    /** Strength of the flash now, 0 to 1 (REV-X03), and its animation. */
    private var flashLevel = 0f
    private var flashAnimator: ValueAnimator? = null
    /** "Ver original" (M3-T05): the passage lines by page, underlined while the view lives. */
    private var passage: List<Pair<Int, List<Share>>> = emptyList()
    private var pendingPassage = false
    /** How much of the passage underline is drawn, 0 to 1 (it grows after the flash). */
    private var passageUnderline = 0f
    private var underlineAnimator: ValueAnimator? = null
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
    // Frame 68: the message in bold 15 sp and a small outlined "Try again" in 13 sp.
    private val messagePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = paperInk
        textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 15f, resources.displayMetrics)
        typeface = Typeface.DEFAULT_BOLD
    }
    private val buttonText = TextPaint(messagePaint).apply {
        textAlign = Paint.Align.CENTER
        textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 13f, resources.displayMetrics)
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    }
    private val buttonBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = paperInk
        style = Paint.Style.STROKE
        strokeWidth = 1.5f * density
    }
    private val destination = RectF()
    private val scroller = OverScroller(context)
    private var multiplePointers = false
    private var pinch: Pinch? = null

    // Selection state, on the main thread. Requests run on the worker after the renders.
    internal var selection: PdfSelection? = null
        private set
    private var selectionRequest = 0
    /**
     * The book's OCR folder (M4-T04): a page with a saved JSON there is selected through its
     * recognized words. Set before [open]; null for a book without OCR.
     */
    internal var ocrDir: File? = null
    /** Recognized pages already read, by page index; only touched on the worker thread. */
    private val ocrLayers = HashMap<Int, OcrLayer>()
    private var selectionBusy = false
    private var handleDrag: HandleDrag? = null
    private var copyMode: ActionMode? = null
    private val highlight = Paint().apply {
        color = selectionColor
        alpha = SELECTION_ALPHA
    }

    // Saved highlights and notes, and the style the picker previews on the selection (M3-T03).
    private val marks = ArrayList<PdfMark>()

    /** Saved shares and the same shares with their bottoms on the baselines, by mark id. */
    private val leveled = HashMap<String, Pair<List<Share>, List<Share>>>()
    /** The `--hl-*` colours by name; a mark of an unknown colour is not drawn. */
    internal var markColors: Map<String, Int> = emptyMap()
        set(value) {
            field = value
            invalidate()
        }
    /** Style and colour shown on the selection while the picker is open, or null. */
    internal var preview: Pair<String, String>? = null
        set(value) {
            field = value
            invalidate()
        }
    // Multiply keeps the printed text dark under the colour, like a real marker pen.
    private val markPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        if (Build.VERSION.SDK_INT >= 29) blendMode = BlendMode.MULTIPLY
    }
    // The note dot in the margin: the highlight colour as it is (REV-X02, PO).
    private val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val markBounds = RectF()

    private val handles = context.obtainStyledAttributes(
        intArrayOf(android.R.attr.textSelectHandleLeft, android.R.attr.textSelectHandleRight),
    ).let { attributes ->
        try {
            List(2) { attributes.getDrawable(it)?.mutate() }
        } finally {
            attributes.recycle()
        }
    }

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

        override fun onLongPress(event: MotionEvent) {
            val current = camera ?: return
            requestSelection(current.pageUnder(event.y), event.x, event.y)
        }

        override fun onSingleTapConfirmed(event: MotionEvent): Boolean {
            if (selection != null) {
                clearSelection()
                return performClick()
            }
            val retry = retryButtons.entries.firstOrNull { it.value.contains(event.x, event.y) }?.key
            val dot = if (retry == null) dotUnder(event.x, event.y) else null
            val tapped = if (retry == null && dot == null) marksUnder(event.x, event.y) else emptyList()
            when {
                retry != null -> retryPage(retry)
                dot != null -> dotCentre(dot)?.let { (x, y) -> listener.onNoteDotTapped(dot, x, y) }
                tapped.isNotEmpty() -> listener.onMarksTapped(tapped, screenBounds(tapped))
                else -> listener.onTap()
            }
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

    /**
     * Opens a private copy. [restore] is offsetX, offsetY and zoom from a saved state; without
     * it the document opens centred on the mark [focus], or else at [start] (page, share).
     */
    fun open(
        file: File,
        restore: FloatArray? = null,
        start: Pair<Int, Float>? = null,
        focus: String? = null,
        passageBoxes: List<PassageBox> = emptyList(),
        passageStart: String? = null,
        passageEnd: String? = null,
    ) {
        val request = ++generation
        passage = emptyList()
        pendingPassage = false
        underlineAnimator?.cancel()
        flashAnimator?.cancel()
        passageUnderline = 0f
        clearSelection()
        camera = null
        pendingRestore = restore
        pendingStart = start.takeIf { restore == null }
        pendingFocus = focus.takeIf { restore == null }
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
            ocrLayers.clear()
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
                val lines = passageShares(pdf, passageBoxes, passageStart, passageEnd)
                post {
                    if (request != generation || closed) return@post
                    passage = lines
                    pendingPassage = lines.isNotEmpty() && restore == null
                    // A recreated viewer already went through the flash: the underline is whole.
                    if (restore != null) passageUnderline = 1f
                    camera = PdfCamera(heights)
                    layoutCamera()
                    listener.onDocumentLoaded(heights.size)
                    viewportChanged()
                    level(marks.toList())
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
        underlineAnimator?.cancel()
        flashAnimator?.cancel()
        clearSelection()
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
        val start = pendingStart
        val focus = pendingFocus?.let { id -> marks.firstOrNull { it.id == id } }
        if (restore != null && current.ready) {
            pendingRestore = null
            current.restore(restore[0], restore[1], restore[2])
        } else if (current.ready && focus != null) {
            pendingFocus = null
            pendingStart = null
            val bounds = PdfMarks.bounds(listOf(focus))
            current.centerOn(focus.page, bounds.top, bounds.bottom)
            // One blink once the page is in place (TELAS-notas-config §1: pisca uma vez).
            postDelayed({ flash(focus.id) }, FLASH_DELAY_MS)
        } else if (current.ready && pendingPassage) {
            pendingPassage = false
            pendingStart = null
            centerOnPassage(current)
            // The PO asked for the drawn underline alone, without the flash (M3-T05 review).
            postDelayed({ drawUnderline() }, FLASH_DELAY_MS)
        } else if (current.ready && start != null) {
            pendingStart = null
            pendingFocus = null
            current.showPosition(start.first, start.second)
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
            handleDrag = hitHandle(current, event)
        }
        if (event.pointerCount > 1 && !multiplePointers) {
            multiplePointers = true
            handleDrag = null
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            gestures.onTouchEvent(cancel)
            cancel.recycle()
        }
        when {
            multiplePointers -> trackPinch(current, event)
            handleDrag != null -> moveHandle(current, event)
            else -> gestures.onTouchEvent(event)
        }
        return true
    }

    internal val markList: List<PdfMark> get() = marks

    /** The reading position for A-029, or null before the document is laid out. */
    internal fun position(): Pair<Int, Float>? = camera?.takeIf { it.ready }?.position()

    /** The mark that is flashing now, for tests. */
    internal val flashingMark: String? get() = flashing

    /**
     * Shows the mark [id] stronger for a moment, once. REV-X03 (PO): the flash fades in fast
     * (exponential, [PdfMarks.FLASH_RISE_MS]) and at once fades out slowly (ease-out,
     * [PdfMarks.FLASH_FALL_MS]), with no time held at full strength (`PdfMarks.flashOpacity`).
     */
    fun flash(id: String) {
        if (closed || marks.none { it.id == id }) return
        flashAnimator?.cancel()
        flashing = id
        // With the system's "remove animations" the flash shows whole for a moment, as before.
        if (!ValueAnimator.areAnimatorsEnabled()) {
            flashLevel = 1f
            invalidate()
            postDelayed({
                if (flashing == id) flashing = null
                invalidate()
            }, FLASH_MS)
            return
        }
        flashLevel = 0f
        flashAnimator = ValueAnimator.ofFloat(0f, PdfMarks.FLASH_TOTAL_MS).apply {
            duration = PdfMarks.FLASH_TOTAL_MS.toLong()
            interpolator = LinearInterpolator()
            addUpdateListener {
                flashLevel = PdfMarks.flashOpacity(it.animatedValue as Float)
                invalidate()
            }
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: android.animation.Animator) {
                    if (flashing == id) flashing = null
                    flashLevel = 0f
                    invalidate()
                }
            })
            start()
        }
    }

    /** The passage of "Ver original" by page, for tests. */
    internal val passageLines: List<Pair<Int, List<Share>>> get() = passage

    /** How much of the passage underline is drawn, for tests. */
    internal val passageUnderlineNow: Float get() = passageUnderline

    /**
     * The passage in the middle of the screen: all of its first page when it fits, or else
     * its first line, so the start of the passage is always in sight.
     */
    private fun centerOnPassage(current: PdfCamera) {
        val (page, shares) = passage.firstOrNull() ?: return
        val top = shares.minOf { it.top }
        val bottom = shares.maxOf { it.bottom }
        val fits = (bottom - top) * current.heights[page] * current.scale <= height - topPadding
        if (fits) current.centerOn(page, top, bottom)
        else shares.minByOrNull { it.top }?.let { current.centerOn(page, it.top, it.bottom) }
    }

    /** Draws the passage underline line by line, left to right; it stays (PO, M3-T05). */
    private fun drawUnderline() {
        if (closed || passage.isEmpty()) return
        val count = passage.sumOf { it.second.size }
        // With the system's "remove animations" the underline appears whole at once.
        if (!ValueAnimator.areAnimatorsEnabled()) {
            passageUnderline = 1f
            invalidate()
            return
        }
        underlineAnimator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = (UNDERLINE_LINE_MS * count).coerceAtMost(UNDERLINE_MAX_MS)
            interpolator = LinearInterpolator()
            addUpdateListener {
                passageUnderline = it.animatedValue as Float
                invalidate()
            }
            start()
        }
    }

    /** Takes a mark off the page (deleted, or replaced by an edit). */
    fun removeMark(id: String) {
        marks.removeAll { it.id == id }
        invalidate()
    }

    /** Screen centre of a note dot, or null before the document is laid out. */
    internal fun dotCentre(dot: NoteDot): Pair<Float, Float>? {
        val current = camera ?: return null
        if (!current.ready) return null
        val top = current.tops[dot.page] - current.offsetY
        return (PdfMarks.NOTE_DOT_X - current.offsetX) * current.scale to
            (top + dot.middle * current.heights[dot.page]) * current.scale
    }

    /** The note dots of the visible pages, worked out again when the marks change. */
    internal val noteDots: List<NoteDot> get() = PdfMarks.noteDots(marks)

    private fun dotUnder(x: Float, y: Float): NoteDot? {
        val current = camera ?: return null
        if (!current.ready || marks.none { it.note }) return null
        val visible = current.visiblePages()
        // The dot is small: the finger may land a little beside it.
        val reach = (NOTE_DOT_DP * current.zoom + TAP_SLOP_DP * 2f) * density
        return noteDots.filter { it.page in visible }.mapNotNull { dot ->
            dotCentre(dot)?.let { (cx, cy) -> dot to (cx - x) * (cx - x) + (cy - y) * (cy - y) }
        }.filter { (_, distance) -> distance <= reach * reach }.minByOrNull { it.second }?.first
    }

    private fun marksUnder(x: Float, y: Float): List<PdfMark> {
        val current = camera ?: return emptyList()
        if (!current.ready || marks.isEmpty()) return emptyList()
        val page = current.pageUnder(y)
        val shareX = current.offsetX + x / current.scale
        val shareY = (current.offsetY + y / current.scale - current.tops[page]) / current.heights[page]
        // A finger is about 8 dp across the visible page, whatever the zoom.
        val slop = TAP_SLOP_DP * density / current.scale
        return PdfMarks.marksAt(marks, page, shareX, shareY, slop, slop / current.heights[page])
    }

    /** Screen rectangle around marks that share one page. */
    internal fun screenBounds(tapped: List<PdfMark>): RectF {
        val current = camera ?: return RectF()
        val share = PdfMarks.bounds(tapped)
        val page = tapped.first().page
        val scale = current.scale
        val top = current.tops[page] - current.offsetY
        val height = current.heights[page]
        return RectF(
            (share.left - current.offsetX) * scale, (top + share.top * height) * scale,
            (share.right - current.offsetX) * scale, (top + share.bottom * height) * scale,
        )
    }

    /** Replaces the drawn highlights and notes. */
    fun setMarks(saved: List<PdfMark>) {
        marks.clear()
        marks.addAll(saved)
        level(saved)
        invalidate()
    }

    /** Draws a highlight or note saved just now. */
    fun addMark(mark: PdfMark) {
        marks.removeAll { it.id == mark.id }
        marks.add(mark)
        level(listOf(mark))
        invalidate()
    }

    /**
     * Puts the bottoms of [targets] on their text baselines, as the "Ver original" underline
     * (REV-X02): the rectangles Android saved are rounded to whole points, so the note edge
     * and the underline style sat at uneven heights. Android 8 to 14 draw them as saved.
     */
    private fun level(targets: List<PdfMark>) {
        if (Build.VERSION.SDK_INT < 35 || targets.isEmpty()) return
        val request = generation
        worker.execute {
            val pdf = renderer ?: return@execute
            val done = targets.filter { it.page < pdf.pageCount }.mapNotNull { mark ->
                try {
                    pdf.openPage(mark.page).use { page -> mark.id to (mark.shares to page.leveledShares(mark.shares)) }
                } catch (error: RuntimeException) {
                    null
                }
            }
            post {
                if (request != generation || closed) return@post
                done.forEach { (id, pair) -> leveled[id] = pair }
                invalidate()
            }
        }
    }

    /** Ends the selection; the bar and the Copy action go away with it. */
    fun clearSelection() {
        selectionRequest++
        selectionBusy = false
        handleDrag = null
        val mode = copyMode
        copyMode = null
        mode?.finish()
        if (selection != null) {
            selection = null
            listener.onSelectionChanged(null)
        }
        invalidate()
    }

    /** Screen position of a point given in the PDF points of the selected page. */
    internal fun screenPoint(current: PdfSelection, x: Float, y: Float): PointF {
        val view = camera ?: return PointF()
        val width = current.pageWidth.toFloat()
        return PointF(view.screenX(x, width), view.screenY(current.page - 1, y, width))
    }

    /** Screen rectangle of a rectangle given in the PDF points of the selected page. */
    internal fun screenBounds(current: PdfSelection, bounds: RectF): RectF {
        val start = screenPoint(current, bounds.left, bounds.top)
        val end = screenPoint(current, bounds.right, bounds.bottom)
        return RectF(start.x, start.y, end.x, end.y)
    }

    private fun hitHandle(current: PdfCamera, event: MotionEvent): HandleDrag? {
        val active = selection ?: return null
        if (active.page - 1 !in current.visiblePages()) return null
        val target = HANDLE_TARGET_DP * density
        for (moveStart in listOf(true, false)) {
            val edge = if (moveStart) active.start else active.end
            val point = screenPoint(active, edge.point.x.toFloat(), edge.point.y.toFloat())
            // The handles hang below the end of the line, so only touches below it count.
            if (hypot(event.x - point.x, event.y - point.y) <= target && event.y >= point.y) {
                val fixed = if (moveStart) active.end else active.start
                return HandleDrag(moveStart, fixed, point.x - event.x, point.y - event.y)
            }
        }
        return null
    }

    private fun moveHandle(current: PdfCamera, event: MotionEvent) {
        val active = selection ?: return
        val moving = handleDrag ?: return
        val finished = event.actionMasked == MotionEvent.ACTION_UP
        if (finished || (event.actionMasked == MotionEvent.ACTION_MOVE && !selectionBusy)) {
            requestSelection(active.page - 1, event.x + moving.dx, event.y + moving.dy, moving.fixed, moving.moveStart)
        }
        if (finished || event.actionMasked == MotionEvent.ACTION_CANCEL) handleDrag = null
        if (current.ready) invalidate()
    }

    private fun requestSelection(
        pageIndex: Int,
        x: Float,
        y: Float,
        fixed: PdfSelection.Edge? = null,
        moveStart: Boolean = false,
    ) {
        // Android 8 to 14 only select the recognized text of scanned pages (A-043, M4-T04).
        if (closed) return
        val current = camera ?: return
        if (!current.ready || pageIndex in failedPages) return
        // Positions in page widths; the worker turns them into the page's own points.
        val relativeX = current.pointX(x, 1f)
        val relativeY = current.pointY(pageIndex, y, 1f)
        if (fixed == null && (relativeX !in 0f..1f || relativeY !in 0f..current.heights[pageIndex])) {
            clearSelection()
            return
        }
        val document = generation
        val request = ++selectionRequest
        selectionBusy = true
        worker.execute {
            val result = try {
                renderer?.openPage(pageIndex)?.use { page ->
                    val layer = ocrLayer(pageIndex, page.width, page.height)
                    when {
                        // A scanned page keeps to its OCR words, also while a handle moves.
                        layer != null -> layer.selectText(
                            pageIndex, page.width, page.height, relativeX * page.width, relativeY * page.width,
                            fixed,
                        )
                        Build.VERSION.SDK_INT >= 35 -> {
                            val point = Point(
                                (relativeX * page.width).roundToInt().coerceIn(0, page.width - 1),
                                (relativeY * page.width).roundToInt().coerceIn(0, page.height - 1),
                            )
                            page.selectText(pageIndex, point, fixed, moveStart)
                        }
                        else -> null
                    }
                }
            } catch (error: RuntimeException) {
                null
            }
            post {
                if (closed || document != generation || request != selectionRequest) return@post
                selectionBusy = false
                if (result != null) {
                    val changed = result != selection
                    selection = result
                    if (copyMode == null) copyMode = startActionMode(copyCallback, ActionMode.TYPE_FLOATING)
                    copyMode?.invalidateContentRect()
                    if (changed) listener.onSelectionChanged(result)
                    invalidate()
                } else if (fixed == null) {
                    clearSelection()
                }
            }
        }
    }

    /**
     * The OCR words of a recognized page, or null (M4-T04). A page not saved yet is looked for
     * again at the next press, so the first pages are selectable while the queue still runs.
     */
    private fun ocrLayer(pageIndex: Int, width: Int, height: Int): OcrLayer? {
        ocrLayers[pageIndex]?.let { return it }
        val dir = ocrDir ?: return null
        val layer = readOcrLayer(File(dir, OcrPages.pageName(pageIndex)), width, height) ?: return null
        ocrLayers[pageIndex] = layer
        return layer
    }

    // Only the system's own Copy, as DESIGN §4 allows for text selection.
    private val copyCallback = object : ActionMode.Callback2() {
        override fun onCreateActionMode(mode: ActionMode, menu: Menu): Boolean {
            menu.add(Menu.NONE, android.R.id.copy, Menu.NONE, android.R.string.copy)
                .setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS)
            return true
        }

        override fun onPrepareActionMode(mode: ActionMode, menu: Menu) = false

        override fun onActionItemClicked(mode: ActionMode, item: MenuItem): Boolean {
            if (item.itemId != android.R.id.copy) return false
            val text = selection?.text ?: return false
            context.getSystemService(ClipboardManager::class.java)
                ?.setPrimaryClip(ClipData.newPlainText(null, text))
            mode.finish()
            return true
        }

        override fun onGetContentRect(mode: ActionMode, view: View, outRect: Rect) {
            val current = selection ?: return
            val bounds = RectF(current.rectangles.first())
            current.rectangles.forEach { bounds.union(it) }
            screenBounds(current, bounds).roundOut(outRect)
        }

        override fun onDestroyActionMode(mode: ActionMode) {
            if (copyMode !== mode) return
            copyMode = null
            clearSelection()
        }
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
        copyMode?.invalidateContentRect()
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
        val visible = current.visiblePages()
        for (mark in marks) {
            if (mark.page !in visible) continue
            val shares = leveled[mark.id]?.takeIf { it.first == mark.shares }?.second ?: mark.shares
            drawMark(canvas, current, mark.page, shares, mark.style, mark.color, mark.note)
            if (mark.id == flashing && flashLevel > 0f) {
                val alpha = (MARKER_ALPHA * flashLevel).toInt().coerceIn(0, 255)
                drawMark(canvas, current, mark.page, shares, "marker", mark.color, false, alpha)
            }
        }
        for (dot in noteDots) {
            if (dot.page !in visible) continue
            val (x, y) = dotCentre(dot) ?: continue
            dotPaint.color = markColors[dot.color] ?: continue
            canvas.drawCircle(x, y, NOTE_DOT_DP * density * current.zoom, dotPaint)
        }
        for ((page, shares) in PdfMarks.drawnUnderline(passage, passageUnderline)) {
            if (page in visible) drawMark(canvas, current, page, shares, "underline", PASSAGE_COLOR, false)
        }
        selection?.let { active -> if (active.page - 1 in visible) drawSelection(canvas, current, active) }
    }

    /**
     * TELAS-leitor-pdf §2: underline, lower half or full marker in the `--hl-*` colour, as
     * in the prototype (60% marker, 80% half), multiplied over the page so the text stays
     * readable (LACUNAS 2026-12-12). A note keeps its style with a darker edge of the same
     * colour at the bottom, inside the mark (REV-X02, PO): the underline itself, or a thin
     * band; "Só a nota" is only that band.
     */
    private fun drawMark(
        canvas: Canvas,
        current: PdfCamera,
        page: Int,
        shares: List<Share>,
        style: String,
        colorName: String,
        note: Boolean,
        markerAlpha: Int = MARKER_ALPHA,
    ) {
        val color = markColors[colorName] ?: return
        val scale = current.scale
        val line = 2f * density * current.zoom
        for (share in shares) {
            val top = current.tops[page] - current.offsetY
            val height = current.heights[page]
            markBounds.set(
                (share.left - current.offsetX) * scale, (top + share.top * height) * scale,
                (share.right - current.offsetX) * scale, (top + share.bottom * height) * scale,
            )
            markPaint.color = color
            markPaint.style = Paint.Style.FILL
            val edge = NOTE_EDGE_DP * density * current.zoom
            when (style) {
                "marker" -> {
                    markPaint.alpha = markerAlpha
                    canvas.drawRect(markBounds, markPaint)
                }
                "half" -> {
                    markPaint.alpha = HALF_ALPHA
                    canvas.drawRect(markBounds.left, markBounds.centerY(), markBounds.right, markBounds.bottom, markPaint)
                }
                // Only the note line below marks the text.
                PdfMarks.NOTE_ONLY -> Unit
                else -> {
                    if (note) markPaint.color = PdfMarks.noteEdge(color)
                    canvas.drawRect(markBounds.left, markBounds.bottom - line, markBounds.right, markBounds.bottom, markPaint)
                }
            }
            if (note && style != "underline") {
                markPaint.color = PdfMarks.noteEdge(color)
                markPaint.alpha = 255
                canvas.drawRect(markBounds.left, markBounds.bottom - edge, markBounds.right, markBounds.bottom, markPaint)
            }
        }
    }

    private fun drawSelection(canvas: Canvas, current: PdfCamera, active: PdfSelection) {
        val shown = preview
        if (shown == null) active.rectangles.forEach { canvas.drawRect(screenBounds(active, it), highlight) }
        else {
            val points = FloatArray(active.rectangles.size * 4)
            active.rectangles.forEachIndexed { index, rect ->
                points[index * 4] = rect.left
                points[index * 4 + 1] = rect.top
                points[index * 4 + 2] = rect.right
                points[index * 4 + 3] = rect.bottom
            }
            val shares = PdfMarks.shares(points, active.pageWidth, active.pageHeight)
            drawMark(canvas, current, active.page - 1, shares, shown.first, shown.second, note = false)
        }
        drawHandle(canvas, active, active.start, left = !active.start.isRtl)
        drawHandle(canvas, active, active.end, left = active.end.isRtl)
    }

    private fun drawHandle(canvas: Canvas, active: PdfSelection, edge: PdfSelection.Edge, left: Boolean) {
        val drawable = handles[if (left) 0 else 1] ?: return
        val point = screenPoint(active, edge.point.x.toFloat(), edge.point.y.toFloat())
        val x = point.x.roundToInt() - drawable.intrinsicWidth * (if (left) 3 else 1) / 4
        val y = point.y.roundToInt()
        drawable.setBounds(x, y, x + drawable.intrinsicWidth, y + drawable.intrinsicHeight)
        drawable.draw(canvas)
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
        val buttonHeight = 44 * density
        val buttonWidth = minOf(textWidth.toFloat(), buttonText.measureText(retryLabel) + 32 * density)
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
        val radius = 22 * density
        canvas.drawRoundRect(button, radius, radius, buttonBorder)
        val baseline = button.centerY() - (buttonText.descent() + buttonText.ascent()) / 2f
        canvas.drawText(retryLabel, button.centerX(), baseline, buttonText)
        // Drawn at 44 dp like the frame; touched over 48 dp (DESIGN §3).
        retryButtons[index] = RectF(button).apply { inset(0f, -2 * density) }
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
        // --hl-blue at 44% over the page (LACUNAS, S-A3-K02).
        const val SELECTION_ALPHA = 112
        /** 60% and 80% of the `--hl-*` colour, like `.n1` and `.hlp` in the prototype. */
        const val MARKER_ALPHA = 153
        const val TAP_SLOP_DP = 8f
        const val FLASH_DELAY_MS = 400L
        const val FLASH_MS = 600L
        /** Colour of the passage of "Ver original" (LACUNAS 2026-12-13). */
        const val PASSAGE_COLOR = "orange"
        /** Time to draw one line of the passage underline, and the most for all of them. */
        const val UNDERLINE_LINE_MS = 180L
        const val UNDERLINE_MAX_MS = 1500L
        const val HALF_ALPHA = 204
        /** The note line (REV-X01): 55% of the page ink, 1.2 dp thick, 4 dp dashes 3 dp apart, 1.5 dp below. */
        /** A note's darker edge, and the radius of its dot in the margin (REV-X02). */
        const val NOTE_EDGE_DP = 1.5f
        const val NOTE_DOT_DP = 3.5f
        const val HANDLE_TARGET_DP = 24
    }
}
