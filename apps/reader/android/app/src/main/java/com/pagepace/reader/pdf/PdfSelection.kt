package com.pagepace.reader.pdf

import android.graphics.Point
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.graphics.pdf.models.selection.SelectionBoundary
import androidx.annotation.RequiresApi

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
