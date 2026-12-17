package com.pagepace.reader.pdf

import android.graphics.Point
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.graphics.pdf.models.selection.SelectionBoundary
import android.os.Build
import androidx.annotation.RequiresApi
import com.pagepace.reader.ocr.OcrPages
import java.io.File
import org.json.JSONObject
import kotlin.math.roundToInt

/**
 * A text selection inside one page (A-043): page counted from 1, rectangles in PDF points
 * from the top left corner of the page as shown, and the two ends of the selection.
 */
data class PdfSelection(
    val page: Int,
    val pageWidth: Int,
    val pageHeight: Int,
    val text: String,
    val rectangles: List<RectF>,
    val start: Edge,
    val end: Edge,
    /** True when the words come from the OCR of a scanned page (M4-T04): the edges are word indexes. */
    val ocr: Boolean = false,
) {
    data class Edge(val index: Int, val point: Point, val isRtl: Boolean)
}

/**
 * Selects the word under [point], or the text between the [fixed] end and [point] while a
 * handle moves. Returns null on a page without text or away from any word.
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.selectText(
    pageIndex: Int,
    point: Point,
    fixed: PdfSelection.Edge?,
    moveStart: Boolean,
): PdfSelection? {
    val hit = SelectionBoundary(point)
    val anchor = fixed?.let {
        // On the Redmi the ends come back without an index, so the point is the fallback (A-043).
        if (it.index >= 0) SelectionBoundary(it.index) else SelectionBoundary(it.point)
    } ?: hit
    val result = (if (moveStart) selectContent(hit, anchor) else selectContent(anchor, hit)) ?: return null
    val contents = result.selectedTextContents
    val rectangles = contents.flatMap { content -> content.bounds.map(::RectF) }.filterNot { it.isEmpty }
    val text = contents.joinToString("\n") { it.text }
    if (text.isBlank() || rectangles.isEmpty()) return null
    // Pdfium can snap an empty area to nearby text. A long press must hit the word.
    if (fixed == null && rectangles.none { it.contains(point.x.toFloat(), point.y.toFloat()) }) return null
    fun edge(boundary: SelectionBoundary): PdfSelection.Edge? =
        boundary.point?.let { PdfSelection.Edge(boundary.index, it, boundary.isRtl) }
    return PdfSelection(
        pageIndex + 1, width, height, text, rectangles,
        edge(result.start) ?: return null, edge(result.stop) ?: return null,
    )
}

/**
 * Line rectangles of the text from the top left to the bottom right corner of [box], in
 * points, four numbers each ("Ver original", M3-T05). Empty on a page without text. The
 * start moves into the first line when the corner sits above it (REV-X01).
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.passageText(box: PassageBox): FloatArray {
    fun point(x: Float, y: Float) =
        Point(x.roundToInt().coerceIn(0, width - 1), y.roundToInt().coerceIn(0, height - 1))
    return PdfMarks.selectFromFirstLine(box) { startX, startY, x ->
        val start = SelectionBoundary(point(startX, startY))
        val result = selectContent(start, SelectionBoundary(point(x, box.bottom - 1f)))
        val rectangles = result?.selectedTextContents.orEmpty().flatMap { content -> content.bounds }
            .filterNot { it.isEmpty }
        FloatArray(rectangles.size * 4) { index ->
            val rect = rectangles[index / 4]
            when (index % 4) {
                0 -> rect.left
                1 -> rect.top
                2 -> rect.right
                else -> rect.bottom
            }
        }
    }
}

/**
 * Every text rectangle of the page, in points, four numbers each. [PdfMarks.passageLines]
 * keeps those inside the passage box, so a short last line is never lost (M3-T05 review:
 * a selection ending at the box corner stopped one line early).
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.pageTextRectangles(): FloatArray {
    val rectangles = textContents.flatMap { content -> content.bounds }.filterNot { it.isEmpty }
    return FloatArray(rectangles.size * 4) { index ->
        val rect = rectangles[index / 4]
        when (index % 4) {
            0 -> rect.left
            1 -> rect.top
            2 -> rect.right
            else -> rect.bottom
        }
    }
}

/**
 * The baseline of each row (left, top, right, bottom in points, four numbers each), or NaN
 * (REV-X02). Android puts the ends of a selection on the baseline of their character
 * (pdfClient `GetBoundaryAtIndex`), so a selection across the middle of a row tells where
 * its letters sit, whatever their shapes.
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.rowBaselines(rows: FloatArray): FloatArray {
    fun point(x: Float, y: Float) =
        Point(x.roundToInt().coerceIn(0, width - 1), y.roundToInt().coerceIn(0, height - 1))
    return FloatArray(rows.size / 4) { index ->
        val left = rows[index * 4]
        val right = rows[index * 4 + 2]
        val middle = (rows[index * 4 + 1] + rows[index * 4 + 3]) / 2f
        val result = try {
            selectContent(SelectionBoundary(point(left + 1f, middle)), SelectionBoundary(point(right - 1f, middle)))
        } catch (error: RuntimeException) {
            null
        }
        result?.start?.point?.y?.toFloat() ?: Float.NaN
    }
}

/**
 * A saved mark's shares with the bottoms on its baselines (REV-X02, `PdfMarks.leveled`), or
 * the shares as saved when the page gives too few baselines.
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.leveledShares(shares: List<Share>): List<Share> {
    val w = width.toFloat()
    val h = height.toFloat()
    val rows = FloatArray(shares.size * 4) { index ->
        val share = shares[index / 4]
        when (index % 4) {
            0 -> share.left * w
            1 -> share.top * h
            2 -> share.right * w
            else -> share.bottom * h
        }
    }
    val levels = PdfMarks.leveled(rows, rowBaselines(rows)) ?: return shares
    return PdfMarks.shares(levels, width, height).takeIf { it.size == shares.size } ?: shares
}

/**
 * The lines "Ver original" underlines for [box], in points, four numbers each: the rows of
 * the text, each with its bottom a fixed distance below its baseline (REV-X02). Android 8
 * to 14 have no text: the box itself (A-043).
 */
internal fun passageUnderlines(
    page: PdfRenderer.Page,
    box: PassageBox,
    start: FloatArray? = null,
    end: FloatArray? = null,
): FloatArray {
    val lines = passageTextLines(page, box)
    if (Build.VERSION.SDK_INT < 35 || lines.isEmpty()) return PdfMarks.passageLines(box, lines)
    // REV-X03: a split passage keeps only its own rows of the block.
    val rows = PdfMarks.trimRows(PdfMarks.passageRows(box, lines), start, end)
        .takeIf { it.isNotEmpty() } ?: return PdfMarks.passageLines(box, lines)
    val baselines = try {
        page.rowBaselines(rows)
    } catch (error: RuntimeException) {
        null
    }
    return PdfMarks.passageLines(box, rows, baselines = baselines)
}

/**
 * The underline of "Ver original" by page, as shares of each page (M3-T05). REV-X03: a split
 * passage starts or ends inside its boxes. The first box that holds its first words
 * [passageStart] starts it (earlier boxes go); the last box that holds its last words
 * [passageEnd] ends it (later boxes go). Without them, or when they are not found, the boxes
 * are underlined whole.
 */
internal fun passageShares(
    pdf: PdfRenderer,
    passageBoxes: List<PassageBox>,
    passageStart: String?,
    passageEnd: String?,
): List<Pair<Int, List<Share>>> {
    val boxes = passageBoxes.filter { it.page < pdf.pageCount }
    if (boxes.isEmpty()) return emptyList()
    fun edges(text: String?, atStart: Boolean): List<PassageEdge?> {
        val words = edgeWords(text)
        return boxes.map { box ->
            if (words.isEmpty()) null
            else pdf.openPage(box.page).use { page -> passageEdge(page, box, words, atStart) }
        }
    }
    val starts = edges(passageStart, atStart = true)
    val ends = edges(passageEnd, atStart = false)
    // The box where the most of the edge words are found holds the edge: the same last words
    // can end a passage and its translation on the next page (an abstract and its resumo).
    fun best(found: List<PassageEdge?>, indices: IntProgression): Int? =
        indices.filter { found[it] != null }.maxByOrNull { found[it]!!.score }
    val first = best(starts, starts.indices) ?: 0
    val last = best(ends, (ends.size - 1 downTo first)) ?: (boxes.size - 1)
    return (first..last).mapNotNull { index ->
        val box = boxes[index]
        pdf.openPage(box.page).use { page ->
            val lines = passageUnderlines(
                page, box,
                starts[index].takeIf { index == first }?.rect,
                ends[index].takeIf { index == last }?.rect,
            )
            PdfMarks.shares(lines, page.width, page.height).takeIf { it.isNotEmpty() }?.let { box.page to it }
        }
    }
}

/** Words of a passage edge: the text split on whitespace. */
internal fun edgeWords(text: String?): List<String> =
    text?.split(Regex("\\s+"))?.filter { it.isNotEmpty() }.orEmpty()

/**
 * Where a split passage starts or ends in a box (REV-X03): [rect] is the left, top, right,
 * bottom of the edge on the page; [score] says how much of the edge text was found, so the
 * box that holds it best wins. An edge found only without its outer words (a footnote mark
 * glued to the last word, a hyphen at a line break) has an open side: that row is kept whole.
 */
internal class PassageEdge(val rect: FloatArray, val score: Float)

/**
 * Where a split passage starts ([atStart]) or ends inside [box] (REV-X03): the first or last
 * rectangle of the page text that matches its edge [words]. The search drops words from the
 * far side until it finds them (a hyphen at a line break or a page turn breaks a longer
 * phrase); a short phrase found twice in the box is not trusted. When even the outermost word
 * is not found, up to [MAX_SKIPPED_EDGE_WORDS] of them are left out and the row found is kept
 * whole on that side. Null when nothing matches or before Android 15.
 */
internal fun passageEdge(page: PdfRenderer.Page, box: PassageBox, words: List<String>, atStart: Boolean): PassageEdge? {
    if (Build.VERSION.SDK_INT < 35 || words.isEmpty()) return null
    for (skip in 0..minOf(MAX_SKIPPED_EDGE_WORDS, words.size - 1)) {
        val rest = if (atStart) words.drop(skip) else words.dropLast(skip)
        for (count in rest.size downTo 1) {
            if (skip > 0 && count < 2) break
            val query = (if (atStart) rest.take(count) else rest.takeLast(count)).joinToString(" ")
            val matches = try {
                page.searchText(query)
            } catch (error: RuntimeException) {
                emptyList()
            }
            val inside = matches.filter { match ->
                val rect = (if (atStart) match.bounds.firstOrNull() else match.bounds.lastOrNull()) ?: return@filter false
                PdfMarks.insideBox(box, rect.left, rect.top, rect.right, rect.bottom)
            }
            if (inside.isEmpty() || (inside.size > 1 && count < MIN_TRUSTED_EDGE_WORDS)) continue
            val chosen = if (atStart) inside.minBy { it.textStartIndex } else inside.maxBy { it.textStartIndex }
            val rect = if (atStart) chosen.bounds.first() else chosen.bounds.last()
            val edge = floatArrayOf(rect.left, rect.top, rect.right, rect.bottom)
            if (skip > 0) {
                // The real edge is a little further out: the row stays whole on that side.
                if (atStart) edge[0] = Float.NEGATIVE_INFINITY else edge[2] = Float.POSITIVE_INFINITY
            }
            return PassageEdge(edge, count - skip * 0.5f)
        }
    }
    return null
}

/** Outer words an edge may leave out when they are not found on the page. */
private const val MAX_SKIPPED_EDGE_WORDS = 2

/** A phrase shorter than this must be found only once in the box to mark an edge. */
private const val MIN_TRUSTED_EDGE_WORDS = 4

/**
 * The text rectangles around a passage box: the page text first, the selection between the
 * box corners if the page gives none. Android 8 to 14 have no text (A-043).
 */
internal fun passageTextLines(page: PdfRenderer.Page, box: PassageBox): FloatArray {
    if (Build.VERSION.SDK_INT < 35) return FloatArray(0)
    return try {
        page.pageTextRectangles().takeIf { PdfMarks.passageLines(box, it, fallback = false).isNotEmpty() }
            ?: page.passageText(box)
    } catch (error: RuntimeException) {
        FloatArray(0)
    }
}

/**
 * The OCR layer of a scanned page from its saved JSON (M4-T04), or null when the page is not
 * recognized yet or the file cannot be read. [pageWidth] and [pageHeight] are the page's points.
 */
internal fun readOcrLayer(file: File, pageWidth: Int, pageHeight: Int): OcrLayer? {
    if (!file.isFile) return null
    return try {
        val json = JSONObject(file.readText(Charsets.UTF_8))
        val lines = json.optJSONArray("lines")
        val words = List(lines?.length() ?: 0) { lineIndex ->
            val line = lines!!.optJSONObject(lineIndex)?.optJSONArray("words")
            List(line?.length() ?: 0) { wordIndex ->
                val word = line!!.optJSONObject(wordIndex)
                val box = word?.optJSONObject("bbox")
                OcrPages.Word(
                    word?.optString("text").orEmpty(),
                    box?.optInt("x0") ?: 0, box?.optInt("y0") ?: 0, box?.optInt("x1") ?: 0, box?.optInt("y1") ?: 0,
                    word?.optDouble("confidence", 0.0)?.toFloat() ?: 0f,
                )
            }
        }
        OcrLayer.project(
            json.optInt("imageWidth"), json.optInt("imageHeight"), pageWidth.toFloat(), pageHeight.toFloat(), words,
        )
    } catch (error: Exception) {
        null
    }
}

/**
 * Selects on a scanned page like [selectText] does on a page with text (M4-T04): a long press
 * must hit a word; a moving handle takes the nearest word. ([x], [y]) are page points.
 */
internal fun OcrLayer.selectText(
    pageIndex: Int,
    pageWidth: Int,
    pageHeight: Int,
    x: Float,
    y: Float,
    fixed: PdfSelection.Edge?,
): PdfSelection? {
    val hit = (if (fixed == null) wordAt(x, y) else nearestWord(x, y)) ?: return null
    val anchor = fixed?.index?.takeIf { it in words.indices } ?: hit
    val chosen = select(anchor, hit) ?: return null
    fun point(px: Float, py: Float) =
        Point(px.roundToInt().coerceIn(0, pageWidth - 1), py.roundToInt().coerceIn(0, pageHeight - 1))
    return PdfSelection(
        pageIndex + 1, pageWidth, pageHeight, chosen.text,
        chosen.rectangles.map { RectF(it[0], it[1], it[2], it[3]) },
        PdfSelection.Edge(chosen.start, point(chosen.startX, chosen.startY), false),
        PdfSelection.Edge(chosen.end, point(chosen.endX, chosen.endY), false),
        ocr = true,
    )
}
