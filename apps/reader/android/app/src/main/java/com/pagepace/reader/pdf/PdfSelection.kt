package com.pagepace.reader.pdf

import android.graphics.Point
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.graphics.pdf.models.selection.SelectionBoundary
import androidx.annotation.RequiresApi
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
 * points, four numbers each ("Ver original", M3-T05). Empty on a page without text.
 */
@RequiresApi(35)
internal fun PdfRenderer.Page.passageText(box: PassageBox): FloatArray {
    fun point(x: Float, y: Float) =
        Point(x.roundToInt().coerceIn(0, width - 1), y.roundToInt().coerceIn(0, height - 1))
    val result = selectContent(
        SelectionBoundary(point(box.left + 1f, box.top + 1f)),
        SelectionBoundary(point(box.right - 1f, box.bottom - 1f)),
    ) ?: return FloatArray(0)
    val rectangles = result.selectedTextContents.flatMap { content -> content.bounds }.filterNot { it.isEmpty }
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
