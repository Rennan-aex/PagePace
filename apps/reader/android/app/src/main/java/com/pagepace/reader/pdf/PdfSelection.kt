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
internal fun passageUnderlines(page: PdfRenderer.Page, box: PassageBox): FloatArray {
    val lines = passageTextLines(page, box)
    if (Build.VERSION.SDK_INT < 35 || lines.isEmpty()) return PdfMarks.passageLines(box, lines)
    val rows = PdfMarks.passageRows(box, lines)
    val baselines = try {
        page.rowBaselines(rows)
    } catch (error: RuntimeException) {
        null
    }
    return PdfMarks.passageLines(box, lines, baselines = baselines)
}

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
