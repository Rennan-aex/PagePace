package com.pagepace.reader.pdf

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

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
    /** The note text (M3-T04), null for a plain highlight. */
    val noteText: String? = null,
    /** Creation and last edit, in milliseconds since 1970. */
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L,
    /** The passage, for the note editor. */
    val quote: String = "",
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
        if (style !in STYLES || color !in COLORS) return null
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
    fun marksAt(marks: List<PdfMark>, page: Int, x: Float, y: Float, slopX: Float, slopY: Float): List<PdfMark> =
        marks.filter { mark ->
            mark.page == page && mark.shares.any {
                x >= it.left - slopX && x <= it.right + slopX && y >= it.top - slopY && y <= it.bottom + slopY
            }
        }.sortedBy { mark -> mark.shares.minOf { it.top } }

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
