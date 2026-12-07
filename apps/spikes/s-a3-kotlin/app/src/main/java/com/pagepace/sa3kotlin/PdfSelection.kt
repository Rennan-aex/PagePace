package com.pagepace.sa3kotlin

import android.graphics.Point
import android.graphics.RectF
import android.graphics.pdf.PdfRenderer
import android.graphics.pdf.models.selection.SelectionBoundary
import android.os.Build

internal data class PdfSelection(
    val page: Int,
    val pageWidth: Int,
    val text: String,
    val rectangles: List<RectF>,
    val start: Edge,
    val end: Edge,
) {
    data class Edge(val index: Int, val point: Point, val isRtl: Boolean)
}

internal fun PdfRenderer.Page.selectText(
    page: Int,
    point: Point,
    fixed: PdfSelection.Edge?,
    moveStart: Boolean,
): PdfSelection? {
    if (Build.VERSION.SDK_INT < 35) return null
    val hit = SelectionBoundary(point)
    val anchor = fixed?.let {
        if (it.index >= 0) SelectionBoundary(it.index) else SelectionBoundary(it.point)
    } ?: hit
    val result = if (moveStart) selectContent(hit, anchor) else selectContent(anchor, hit)
    result ?: return null
    val contents = result.selectedTextContents
    val rectangles = contents.flatMap { content -> content.bounds.map(::RectF) }.filterNot { it.isEmpty }
    val text = contents.joinToString("\n") { it.text }
    if (text.isBlank() || rectangles.isEmpty()) return null
    // Pdfium can snap an empty area to nearby text. A long press must hit the word.
    if (fixed == null && rectangles.none { it.contains(point.x.toFloat(), point.y.toFloat()) }) return null
    fun edge(boundary: SelectionBoundary): PdfSelection.Edge? =
        boundary.point?.let { PdfSelection.Edge(boundary.index, it, boundary.isRtl) }
    return PdfSelection(page + 1, width, text, rectangles, edge(result.start) ?: return null,
        edge(result.stop) ?: return null)
}
