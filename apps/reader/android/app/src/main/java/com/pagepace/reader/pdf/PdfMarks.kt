package com.pagepace.reader.pdf

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** A rectangle as shares (0 to 1) of the page as shown, origin at the top left corner. */
data class Share(val left: Float, val top: Float, val right: Float, val bottom: Float)

/**
 * A saved highlight or note drawn over the PDF (M3-T03, A-019): page from 0, rectangles as
 * shares of the page, one of [PdfMarks.STYLES] and one of [PdfMarks.COLORS].
 */
data class PdfMark(
    val id: String,
    val page: Int,
    val shares: List<Share>,
    val style: String,
    val color: String,
    val note: Boolean,
    /** The note text (M3-T04), null for a plain highlight. */
    val noteText: String? = null,
    /** Creation and last edit, in milliseconds since 1970. */
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L,
    /** The passage, for the note editor. */
    val quote: String = "",
)

/**
 * A box of the passage that "Ver original" shows (M3-T05): page from 0 and PDF points from
 * the top left corner of the page, as the extractor writes `origin.bbox`.
 */
data class PassageBox(val page: Int, val left: Float, val top: Float, val right: Float, val bottom: Float)

/**
 * The margin dot of the notes whose first line shares one row of a page (REV-X02): [top]
 * and [bottom] as shares of the page height, [color] of the first note, top to bottom.
 */
data class NoteDot(val page: Int, val top: Float, val bottom: Float, val color: String, val marks: List<PdfMark>) {
    val middle: Float get() = (top + bottom) / 2f
}

internal object PdfMarks {
    /** Line spacing over line height when only one full line gives the spacing. */
    const val LINE_SPACING = 1.2f

    /** The picker's order: Sublinhado, Meia marca, Marca-texto (TELAS-leitor-pdf §2). */
    val STYLES = listOf("underline", "half", "marker")
    /** A note with no colour on the text, only its dotted line (schema 1.5.0, ADR-134). */
    const val NOTE_ONLY = "none"
    /** The note dialog's order: the picker's three, then "Só a nota". */
    val NOTE_STYLES = STYLES + NOTE_ONLY
    /** Share of the page width where the note dots sit: the middle of the right margin. */
    const val NOTE_DOT_X = 0.965f
    /** What a note's edge keeps of its colour: the same hue, darker (REV-X02, PO). */
    const val NOTE_EDGE_SHADE = 0.68f
    /** The five `--hl-*` colours, in the picker's order. */
    val COLORS = listOf("yellow", "orange", "green", "blue", "pink")
    const val DEFAULT_STYLE = "half"
    const val DEFAULT_COLOR = "yellow"

    /**
     * Shares of the page from rectangles in PDF points (left, top, right, bottom each),
     * clamped to the page. Empty rectangles are dropped.
     */
    fun shares(points: FloatArray, pageWidth: Int, pageHeight: Int): List<Share> {
        if (pageWidth <= 0 || pageHeight <= 0) return emptyList()
        val width = pageWidth.toFloat()
        val height = pageHeight.toFloat()
        fun clamp(value: Float) = value.coerceIn(0f, 1f)
        return (0 until points.size / 4).mapNotNull { index ->
            val share = Share(
                clamp(points[index * 4] / width), clamp(points[index * 4 + 1] / height),
                clamp(points[index * 4 + 2] / width), clamp(points[index * 4 + 3] / height),
            )
            share.takeIf { it.right > it.left && it.bottom > it.top }
        }
    }

    /**
     * A mark read from the values the web app sends (viewerMarks in pdf-viewer-android.ts),
     * or null when any value is out of place.
     */
    fun mark(
        id: String?,
        page: Int,
        values: FloatArray,
        style: String?,
        color: String?,
        note: Boolean,
        noteText: String? = null,
        createdAt: Long = 0L,
        updatedAt: Long = 0L,
        quote: String = "",
    ): PdfMark? {
        if (id.isNullOrEmpty() || page < 0 || values.isEmpty() || values.size % 4 != 0) return null
        if (style !in STYLES && !(style == NOTE_ONLY && note)) return null
        if (color !in COLORS) return null
        if (values.any { it.isNaN() || it < 0f || it > 1f }) return null
        val shares = (0 until values.size / 4).map { index ->
            Share(values[index * 4], values[index * 4 + 1], values[index * 4 + 2], values[index * 4 + 3])
        }
        if (shares.any { it.right <= it.left || it.bottom <= it.top }) return null
        val text = noteText?.takeIf { note && it.isNotBlank() }
        return PdfMark(id, page, shares, requireNotNull(style), requireNotNull(color), note, text, createdAt, updatedAt, quote)
    }

    /**
     * The marks under a tap on [page], at [x] and [y] as shares of the page width and
     * height, each rectangle grown by [slopX] and [slopY]; in page order, then top to bottom
     * (TELAS-leitor-pdf §3: one balloon row per mark).
     */
    /**
     * One dot per row of a page that starts a note (REV-X02): notes whose first line overlaps
     * share the dot, which opens a list of them. The first line is the top rectangle.
     */
    fun noteDots(marks: List<PdfMark>): List<NoteDot> {
        val dots = mutableListOf<NoteDot>()
        val notes = marks.filter { it.note && it.shares.isNotEmpty() }
            .map { mark -> mark to mark.shares.minWith(compareBy({ it.top }, { it.left })) }
            .sortedWith(compareBy({ it.first.page }, { it.second.top }, { it.second.left }))
        for ((mark, first) in notes) {
            val middle = (first.top + first.bottom) / 2f
            val index = dots.indexOfFirst { dot ->
                dot.page == mark.page && (middle in dot.top..dot.bottom || dot.middle in first.top..first.bottom)
            }
            if (index < 0) dots += NoteDot(mark.page, first.top, first.bottom, mark.color, listOf(mark))
            else dots[index] = dots[index].copy(marks = dots[index].marks + mark)
        }
        // On a row the notes read left to right; the first one gives the colour.
        return dots.map { dot ->
            val ordered = dot.marks.sortedBy { mark -> mark.shares.minWith(compareBy({ it.top }, { it.left })).left }
            dot.copy(color = ordered.first().color, marks = ordered)
        }
    }

    /** The darker edge of a note in [color] (ARGB): each channel scaled by [NOTE_EDGE_SHADE]. */
    fun noteEdge(color: Int): Int {
        fun channel(shift: Int) = (((color shr shift) and 0xFF) * NOTE_EDGE_SHADE).toInt().coerceIn(0, 255) shl shift
        return (color and 0xFF000000.toInt()) or channel(16) or channel(8) or channel(0)
    }

    fun marksAt(marks: List<PdfMark>, page: Int, x: Float, y: Float, slopX: Float, slopY: Float): List<PdfMark> =
        marks.filter { mark ->
            mark.page == page && mark.shares.any {
                x >= it.left - slopX && x <= it.right + slopX && y >= it.top - slopY && y <= it.bottom + slopY
            }
        }.sortedBy { mark -> mark.shares.minOf { it.top } }

    /**
     * The passage boxes from the flat list the web app sends: page, left, top, right and
     * bottom for each box. Boxes with an odd value are dropped.
     */
    fun passageBoxes(values: FloatArray?): List<PassageBox> {
        if (values == null || values.size % 5 != 0) return emptyList()
        return (0 until values.size / 5).mapNotNull { index ->
            val at = index * 5
            val numbers = values.copyOfRange(at, at + 5)
            if (numbers.any { it.isNaN() || it.isInfinite() }) return@mapNotNull null
            val box = PassageBox(numbers[0].toInt(), numbers[1], numbers[2], numbers[3], numbers[4])
            box.takeIf { it.page >= 0 && it.page.toFloat() == numbers[0] && it.right > it.left && it.bottom > it.top }
        }
    }

    /** REV-X03 (PO): the flash of "Mostrar no livro" rises in 250 ms and fades out in 1 s. */
    const val FLASH_RISE_MS = 250f
    const val FLASH_FALL_MS = 1000f
    const val FLASH_TOTAL_MS = FLASH_RISE_MS + FLASH_FALL_MS

    /**
     * Strength of the flash [elapsed] milliseconds after it starts, 0 to 1: an exponential
     * rise (slow, then fast) to the peak, then at once an ease-out fall (fast, then slow) to 0.
     */
    fun flashOpacity(elapsed: Float): Float {
        if (elapsed.isNaN() || elapsed <= 0f || elapsed >= FLASH_TOTAL_MS) return 0f
        if (elapsed < FLASH_RISE_MS) {
            val progress = elapsed / FLASH_RISE_MS
            return Math.pow(2.0, 10.0 * (progress - 1.0)).toFloat()
        }
        val left = 1f - (elapsed - FLASH_RISE_MS) / FLASH_FALL_MS
        return left * left * left
    }

    /**
     * The lines of text inside [box] (left, top, right, bottom in points, four numbers each),
     * so the underline follows every line of the passage. A line counts when its middle is
     * inside the box. Without such lines the box itself is the only line.
     */
    fun passageLines(
        box: PassageBox,
        lines: FloatArray,
        fallback: Boolean = true,
        baselines: FloatArray? = null,
    ): FloatArray {
        val rows = passageRows(box, lines)
        if (rows.isEmpty()) return if (fallback) floatArrayOf(box.left, box.top, box.right, box.bottom) else FloatArray(0)
        if (baselines != null && baselines.size == rows.size / 4) onBaselines(rows, baselines)?.let { return it }
        return guessedBottoms(rows)
    }

    /**
     * REV-X03: the rows of a split passage, from the row that holds [start] to the row that
     * holds [end] (each left, top, right, bottom in points; null leaves that side whole). The
     * first row starts at the left of [start] and the last one ends at the right of [end]. An
     * edge on no row is ignored; edges in the wrong order leave the rows as they are.
     */
    fun trimRows(rows: FloatArray, start: FloatArray?, end: FloatArray?): FloatArray {
        val count = rows.size / 4
        fun rowOf(edge: FloatArray?): Int? {
            if (edge == null || edge.size < 4) return null
            val middle = (edge[1] + edge[3]) / 2f
            return (0 until count).firstOrNull { middle >= rows[it * 4 + 1] && middle <= rows[it * 4 + 3] }
        }
        val first = rowOf(start)
        val last = rowOf(end)
        val from = first ?: 0
        val to = last ?: (count - 1)
        if (count == 0 || from > to) return rows
        val trimmed = rows.copyOfRange(from * 4, (to + 1) * 4)
        if (first != null && start != null) {
            val left = maxOf(trimmed[0], start[0])
            if (left < trimmed[2]) trimmed[0] = left
        }
        if (last != null && end != null) {
            val at = (to - from) * 4
            val right = minOf(trimmed[at + 2], end[2])
            if (right > trimmed[at]) trimmed[at + 2] = right
        }
        return trimmed
    }

    /** Whether the middle of a rectangle is inside [box] (the test of [passageRows]). */
    fun insideBox(box: PassageBox, left: Float, top: Float, right: Float, bottom: Float): Boolean {
        val middle = (top + bottom) / 2f
        return right > left && bottom > top && middle >= box.top && middle <= box.bottom &&
            right > box.left && left < box.right
    }

    /**
     * The text rows inside [box]: rectangles whose middle is inside the box, pieces of one
     * line (words, runs) joined, top to bottom, cut to the box. Empty without any.
     */
    fun passageRows(box: PassageBox, lines: FloatArray): FloatArray {
        val inside = (0 until lines.size / 4).filter { index ->
            val left = lines[index * 4]
            val top = lines[index * 4 + 1]
            val right = lines[index * 4 + 2]
            val bottom = lines[index * 4 + 3]
            val middle = (top + bottom) / 2f
            right > left && bottom > top && middle >= box.top && middle <= box.bottom &&
                right > box.left && left < box.right
        }
        if (inside.isEmpty()) return FloatArray(0)
        // Pieces of one line (words, runs) become one rectangle, top to bottom; a rectangle
        // wider than the box (a line across two columns) is cut to the box.
        val rows = mutableListOf<FloatArray>()
        for (index in inside.sortedWith(compareBy({ lines[it * 4 + 1] }, { lines[it * 4] }))) {
            val left = lines[index * 4].coerceAtLeast(box.left)
            val top = lines[index * 4 + 1]
            val right = lines[index * 4 + 2].coerceAtMost(box.right)
            val bottom = lines[index * 4 + 3]
            val middle = (top + bottom) / 2f
            val row = rows.lastOrNull()?.takeIf { middle >= it[1] && middle <= it[3] }
            if (row == null) rows += floatArrayOf(left, top, right, bottom)
            else {
                row[0] = minOf(row[0], left)
                row[1] = minOf(row[1], top)
                row[2] = maxOf(row[2], right)
                row[3] = maxOf(row[3], bottom)
            }
        }
        return FloatArray(rows.size * 4) { rows[it / 4][it % 4] }
    }

    /**
     * The underline of every row at the same distance below its baseline (REV-X02). Android
     * gives the rows only as boxes that hug the letters, rounded out to whole points, so "g",
     * "y", commas and the rounding move their bottoms by up to 2 points; the ends of a
     * selection, though, sit on the baseline of their character. [baselines] holds that y for
     * each row (NaN when unknown). A straight line through them (least squares, leaving out
     * rows more than [BASELINE_SLACK] off) undoes the rounding; a row really off the line
     * keeps its own baseline. The underline is [UNDERLINE_DROP] of the usual row height below.
     * Null when fewer than half of the rows have a baseline.
     */
    fun onBaselines(rows: FloatArray, baselines: FloatArray): FloatArray? {
        val count = rows.size / 4
        val known = (0 until count).filter { index ->
            val y = baselines[index]
            !y.isNaN() && y >= rows[index * 4 + 1] - 1f && y <= rows[index * 4 + 3] + 1f
        }
        if (known.isEmpty() || known.size * 2 < count) return null
        val fitted = fitBaselines(known, known.map { baselines[it] }, count)
        val heights = (0 until count).map { rows[it * 4 + 3] - rows[it * 4 + 1] }.sorted()
        val drop = heights[heights.size / 2] * UNDERLINE_DROP
        return FloatArray(count * 4) { index ->
            val row = index / 4
            val bottom = if (fitted[row].isNaN()) rows[row * 4 + 3] else fitted[row] + drop
            when (index % 4) {
                1 -> minOf(rows[row * 4 + 1], bottom - heights[heights.size / 2])
                3 -> bottom
                else -> rows[index]
            }
        }
    }

    /**
     * Baselines for rows 0 until [count] from the [values] measured at rows [at]: a least
     * squares line, refitted without the rows more than [BASELINE_SLACK] away from it. A
     * measured row that stays off the line keeps its value; a row without one takes the line.
     */
    fun fitBaselines(at: List<Int>, values: List<Float>, count: Int): FloatArray {
        if (at.size < 2) {
            // One measured row gives no line spacing: the others stay unknown (NaN).
            return FloatArray(count) { if (at.firstOrNull() == it) values[0] else Float.NaN }
        }
        var keep = at.indices.toList()
        var slope = 0.0
        var offset = 0.0
        repeat(3) {
            val mx = keep.sumOf { at[it].toDouble() } / keep.size
            val my = keep.sumOf { values[it].toDouble() } / keep.size
            val spread = keep.sumOf { (at[it] - mx) * (at[it] - mx) }
            slope = if (spread > 0.0) keep.sumOf { (at[it] - mx) * (values[it] - my) } / spread else 0.0
            offset = my - slope * mx
            val next = at.indices.filter { kotlin.math.abs(offset + slope * at[it] - values[it]) <= BASELINE_SLACK }
            if (next == keep || next.size < 2) return@repeat
            keep = next
        }
        val line = FloatArray(count) { (offset + slope * it).toFloat() }
        at.forEachIndexed { index, row ->
            if (kotlin.math.abs(line[row] - values[index]) > BASELINE_SLACK) line[row] = values[index]
        }
        return line
    }

    /**
     * The rectangles of a saved mark (points, four numbers each) with their bottoms the
     * same distance below their baselines, as the "Ver original" underline (REV-X02): a
     * text line may hold several rectangles, which share its bottom. Null when too few
     * baselines are known; then the mark is drawn as saved.
     */
    fun leveled(rows: FloatArray, baselines: FloatArray): FloatArray? {
        val count = rows.size / 4
        if (count == 0 || baselines.size != count) return null
        val order = (0 until count).sortedBy { rows[it * 4 + 1] + rows[it * 4 + 3] }
        val lineOf = IntArray(count)
        val spans = ArrayList<FloatArray>() // left, top, right, bottom of each text line
        for (index in order) {
            val top = rows[index * 4 + 1]
            val bottom = rows[index * 4 + 3]
            val middle = (top + bottom) / 2f
            val last = spans.lastOrNull()
            if (last != null && middle >= last[1] && middle <= last[3]) {
                last[0] = minOf(last[0], rows[index * 4])
                last[2] = maxOf(last[2], rows[index * 4 + 2])
                last[1] = minOf(last[1], top)
                last[3] = maxOf(last[3], bottom)
            } else spans.add(floatArrayOf(rows[index * 4], top, rows[index * 4 + 2], bottom))
            lineOf[index] = spans.size - 1
        }
        val lineBaselines = FloatArray(spans.size) { line ->
            val known = (0 until count).filter { lineOf[it] == line && !baselines[it].isNaN() }
                .map { baselines[it] }.sorted()
            if (known.isEmpty()) Float.NaN else known[known.size / 2]
        }
        val lines = FloatArray(spans.size * 4) { spans[it / 4][it % 4] }
        val levels = onBaselines(lines, lineBaselines) ?: return null
        return FloatArray(count * 4) { index ->
            val line = lineOf[index / 4]
            when (index % 4) {
                1 -> minOf(rows[index], levels[line * 4 + 1])
                3 -> levels[line * 4 + 3]
                else -> rows[index]
            }
        }
    }

    /** Distance a baseline may be from the line through the others and still be rounding. */
    const val BASELINE_SLACK = 1f

    /** The underline's bottom below the baseline, as a share of the usual row height. */
    const val UNDERLINE_DROP = 0.25f

    /**
     * Bottoms without baselines (Android 15 with a selection that gives no ends): the rows
     * as Android gives them, with the M3-T05 and REV-X01 corrections.
     */
    private fun guessedBottoms(found: FloatArray): FloatArray {
        val rows = (0 until found.size / 4).map { found.copyOfRange(it * 4, it * 4 + 4) }
        // A line without descenders ("De onde vem o mundo?") has a shorter rectangle, so its
        // underline sat higher than the others (REV-X01): every line is at least as tall as
        // the usual line of the passage.
        if (rows.size > 1) {
            val heights = rows.map { it[3] - it[1] }.sorted()
            val usual = heights[heights.size / 2]
            for (row in rows) if (row[3] - row[1] < usual) row[3] = row[1] + usual
        }
        // The rectangles hug the letters, so a short last line without descenders ("courses.")
        // ends higher or lower than its neighbours. Its bottom follows the line spacing of the
        // rows above instead, so every underline sits at the same place under its line.
        if (rows.size > 1) {
            val last = rows.last()
            val before = rows[rows.size - 2]
            val pitch = if (rows.size >= 3) {
                val steps = (1 until rows.size - 1).map { rows[it][3] - rows[it - 1][3] }.sorted()
                steps[steps.size / 2]
            } else {
                (before[3] - before[1]) * LINE_SPACING
            }
            last[3] = before[3] + pitch
            last[1] = minOf(last[1], last[3] - (before[3] - before[1]))
        }
        return FloatArray(rows.size * 4) { rows[it / 4][it % 4] }
    }

    /**
     * The part of the passage underline drawn at [progress] (0 to 1): the lines fill one
     * after the other, each from left to right, in proportion to their widths.
     */
    fun drawnUnderline(lines: List<Pair<Int, List<Share>>>, progress: Float): List<Pair<Int, List<Share>>> {
        val total = lines.sumOf { (_, shares) -> shares.sumOf { (it.right - it.left).toDouble() } }.toFloat()
        if (total <= 0f || progress <= 0f) return emptyList()
        if (progress >= 1f) return lines
        var left = total * progress
        val drawn = mutableListOf<Pair<Int, List<Share>>>()
        for ((page, shares) in lines) {
            val part = mutableListOf<Share>()
            for (share in shares) {
                if (left <= 0f) break
                val width = share.right - share.left
                part += if (left >= width) share else share.copy(right = share.left + left)
                left -= width
            }
            if (part.isNotEmpty()) drawn += page to part
            if (left <= 0f) break
        }
        return drawn
    }

    /**
     * Selects the passage from its top left corner to a point on its bottom edge. A point
     * past the end of a short last line makes the selection stop one line early (M3-T05
     * review), so the end moves left in tenths of the box until the selection reaches a
     * lower line, then back right in halves to keep as much of that line as possible.
     * [select] returns the rectangles (points, four numbers each) up to the end point x.
     */
    fun selectToLastLine(box: PassageBox, select: (Float) -> FloatArray): FloatArray {
        fun lowest(rectangles: FloatArray): Float {
            val lines = passageLines(box, rectangles, fallback = false)
            return (0 until lines.size / 4).maxOfOrNull { lines[it * 4 + 3] } ?: Float.NEGATIVE_INFINITY
        }
        val right = box.right - 1f
        val left = box.left + 1f
        var best = select(right)
        val bottom = lowest(best)
        val step = (right - left) / 10f
        if (step <= 0f) return best
        for (k in 1..10) {
            val x = maxOf(left, right - k * step)
            val found = select(x)
            val low = lowest(found)
            if (low <= bottom + 1f) continue
            best = found
            var reaches = x
            var misses = minOf(right, x + step)
            repeat(6) {
                val middle = (reaches + misses) / 2f
                val tried = select(middle)
                if (lowest(tried) >= low - 0.5f) {
                    reaches = middle
                    best = tried
                } else {
                    misses = middle
                }
            }
            break
        }
        return best
    }

    /**
     * Selects the passage from its first line (REV-X01). The box of a paragraph can start a
     * few points above the letters of its first line, and a selection from that corner
     * skips the line when it is indented (Sofia, p. 6: Pdfium takes a point left of the
     * line's first letter as the start of the next line, so the underline began on the
     * second line). When the lines found start a line or more below the top of the box,
     * the start moves down to the middle of the gap and right along it until the selection
     * reaches the first line, then back left in halves to keep its first letter.
     * [select] takes the start x and y and the end x, and returns rectangles in points.
     */
    fun selectFromFirstLine(box: PassageBox, select: (Float, Float, Float) -> FloatArray): FloatArray {
        fun topRow(rectangles: FloatArray): FloatArray? =
            passageLines(box, rectangles, fallback = false).takeIf { it.size >= 4 }?.copyOfRange(0, 4)
        val left = box.left + 1f
        val right = box.right - 1f
        val first = selectToLastLine(box) { x -> select(left, box.top + 1f, x) }
        val row = topRow(first) ?: return first
        val height = row[3] - row[1]
        if (height <= 0f || row[1] - box.top < height * FIRST_LINE_GAP) return first
        val y = (box.top + row[1]) / 2f
        fun reachesUp(x: Float) = topRow(select(x, y, right))?.let { it[1] < row[1] - 1f } == true
        val step = (box.right - box.left) / 20f
        var hit = (0..6).map { left + it * step }.firstOrNull(::reachesUp) ?: return first
        var miss = maxOf(left, hit - step)
        if (hit > left) {
            repeat(6) {
                val middle = (hit + miss) / 2f
                if (reachesUp(middle)) hit = middle else miss = middle
            }
        }
        val start = hit
        return selectToLastLine(box) { x -> select(start, y, x) }
    }

    /** Share of a line height above the first line found that means a line was skipped. */
    const val FIRST_LINE_GAP = 0.6f

    /**
     * The selected text as one passage (REV-X01): the selection keeps the PDF's line
     * breaks, so the note dialog showed "com\numa\nlarga". A break after a hyphen joins
     * without a space ("cartão-\npostal"); any other run of whitespace becomes one space.
     */
    fun quote(text: String): String =
        text.replace(Regex("(?<=[-‐])[ \\t]*\\r?\\n\\s*"), "").replace(Regex("\\s+"), " ").trim()

    /** The smallest rectangle around every rectangle of [marks] on one page. */
    fun bounds(marks: List<PdfMark>): Share = Share(
        marks.minOf { mark -> mark.shares.minOf { it.left } },
        marks.minOf { mark -> mark.shares.minOf { it.top } },
        marks.maxOf { mark -> mark.shares.maxOf { it.right } },
        marks.maxOf { mark -> mark.shares.maxOf { it.bottom } },
    )

    /**
     * A catalogue text such as "Criada em {date} · {time}" with the date as the web app
     * writes it (`shortDate`: no dot after the month, no "de") and the time of [timePattern].
     */
    fun dated(
        template: String,
        millis: Long,
        datePattern: String,
        timePattern: String,
        locale: Locale,
        zone: TimeZone = TimeZone.getDefault(),
    ): String {
        fun format(pattern: String) = SimpleDateFormat(pattern, locale).apply { timeZone = zone }.format(Date(millis))
        val date = format(datePattern).replace(".", "").replace(Regex("\\s+de\\s+"), " ").trim()
        return template.replace("{date}", date).replace("{time}", format(timePattern))
    }
}
