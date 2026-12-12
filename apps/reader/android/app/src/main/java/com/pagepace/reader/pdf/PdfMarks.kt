package com.pagepace.reader.pdf

/** A rectangle as shares (0 to 1) of the page as shown, origin at the top left corner. */
internal data class Share(val left: Float, val top: Float, val right: Float, val bottom: Float)

/**
 * A saved highlight or note drawn over the PDF (M3-T03, A-019): page from 0, rectangles as
 * shares of the page, one of [PdfMarks.STYLES] and one of [PdfMarks.COLORS].
 */
internal data class PdfMark(
    val id: String,
    val page: Int,
    val shares: List<Share>,
    val style: String,
    val color: String,
    val note: Boolean,
)

internal object PdfMarks {
    /** The picker's order: Sublinhado, Meia marca, Marca-texto (TELAS-leitor-pdf §2). */
    val STYLES = listOf("underline", "half", "marker")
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
    fun mark(id: String?, page: Int, values: FloatArray, style: String?, color: String?, note: Boolean): PdfMark? {
        if (id.isNullOrEmpty() || page < 0 || values.isEmpty() || values.size % 4 != 0) return null
        if (style !in STYLES || color !in COLORS) return null
        if (values.any { it.isNaN() || it < 0f || it > 1f }) return null
        val shares = (0 until values.size / 4).map { index ->
            Share(values[index * 4], values[index * 4 + 1], values[index * 4 + 2], values[index * 4 + 3])
        }
        if (shares.any { it.right <= it.left || it.bottom <= it.top }) return null
        return PdfMark(id, page, shares, requireNotNull(style), requireNotNull(color), note)
    }
}
