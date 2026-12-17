package com.pagepace.reader.pdf

import com.pagepace.reader.ocr.OcrPages
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * The recognized text of one scanned page, made selectable (M4-T04, A-101). The words of the
 * page JSON (`OcrPages.pageJson`, boxes in image pixels) are projected into the page's own
 * points from the top left, the space of [PdfSelection], so the highlight panel and the saved
 * marks work as on a page with text. Words keep the reading order of the file (lines in order,
 * words in order); a word without text or without a box is left out. Free of Android classes
 * so the JVM tests can run it.
 */
internal class OcrLayer private constructor(val words: List<Word>, private val lines: List<Line>) {
    /** A word in page points; [line] is the index of its line among the kept lines. */
    data class Word(
        val text: String,
        val left: Float,
        val top: Float,
        val right: Float,
        val bottom: Float,
        val line: Int,
    )

    private data class Line(val first: Int, val last: Int, val top: Float, val bottom: Float)

    /** A selection between two words: text, one rectangle per line and the two ends. */
    data class Selected(
        val text: String,
        /** Left, top, right, bottom in page points, one rectangle per line. */
        val rectangles: List<FloatArray>,
        val start: Int,
        val end: Int,
        /** Where the start handle hangs: the left of the first word, on its bottom. */
        val startX: Float,
        val startY: Float,
        /** Where the end handle hangs: the right of the last word, on its bottom. */
        val endX: Float,
        val endY: Float,
    )

    val isEmpty get() = words.isEmpty()

    /** The word under ([x], [y]) in points, with [TOLERANCE] around each box, or null. */
    fun wordAt(x: Float, y: Float): Int? {
        var best: Int? = null
        var bestDistance = Float.MAX_VALUE
        words.forEachIndexed { index, word ->
            val inside = x >= word.left - TOLERANCE && x <= word.right + TOLERANCE &&
                y >= word.top - TOLERANCE && y <= word.bottom + TOLERANCE
            if (!inside) return@forEachIndexed
            val distance = distance(word, x, y)
            if (distance < bestDistance) {
                best = index
                bestDistance = distance
            }
        }
        return best
    }

    /**
     * The word a moving handle points at: the line at that height (or the nearest one), then
     * the nearest word on it. Null only on a page without words.
     */
    fun nearestWord(x: Float, y: Float): Int? {
        if (lines.isEmpty()) return null
        val line = lines.minWith(
            compareBy<Line> { if (y < it.top) it.top - y else if (y > it.bottom) y - it.bottom else 0f },
        )
        return (line.first..line.last).minWith(compareBy { distance(words[it], x, words[it].top) })
    }

    /** The words from [from] to [to] in reading order, whichever end comes first. */
    fun select(from: Int, to: Int): Selected? {
        if (from !in words.indices || to !in words.indices) return null
        val start = min(from, to)
        val end = max(from, to)
        val text = StringBuilder()
        val rectangles = ArrayList<FloatArray>()
        var current: FloatArray? = null
        for (index in start..end) {
            val word = words[index]
            val previous = if (index > start) words[index - 1] else null
            if (previous != null) text.append(if (previous.line == word.line) ' ' else '\n')
            text.append(word.text)
            val box = current
            if (previous == null || previous.line != word.line || box == null) {
                current = floatArrayOf(word.left, word.top, word.right, word.bottom).also(rectangles::add)
            } else {
                box[0] = min(box[0], word.left)
                box[1] = min(box[1], word.top)
                box[2] = max(box[2], word.right)
                box[3] = max(box[3], word.bottom)
            }
        }
        val first = words[start]
        val last = words[end]
        return Selected(text.toString(), rectangles, start, end, first.left, first.bottom, last.right, last.bottom)
    }

    companion object {
        /** Points around a word box that still count as a press on it. */
        const val TOLERANCE = 3f

        /**
         * The layer of a page [pageWidth] by [pageHeight] points from the page JSON lines, whose
         * boxes are in pixels of an image [imageWidth] by [imageHeight].
         */
        fun project(
            imageWidth: Int,
            imageHeight: Int,
            pageWidth: Float,
            pageHeight: Float,
            lines: List<List<OcrPages.Word>>,
        ): OcrLayer {
            if (imageWidth <= 0 || imageHeight <= 0 || pageWidth <= 0f || pageHeight <= 0f) {
                return OcrLayer(emptyList(), emptyList())
            }
            val scaleX = pageWidth / imageWidth
            val scaleY = pageHeight / imageHeight
            val words = ArrayList<Word>()
            val kept = ArrayList<Line>()
            for (line in lines) {
                val first = words.size
                for (word in line) {
                    val text = word.text.trim()
                    if (text.isEmpty()) continue
                    val left = word.x0.coerceIn(0, imageWidth) * scaleX
                    val top = word.y0.coerceIn(0, imageHeight) * scaleY
                    val right = word.x1.coerceIn(0, imageWidth) * scaleX
                    val bottom = word.y1.coerceIn(0, imageHeight) * scaleY
                    // A missing box comes as zeros, an inverted one is broken: both are left out.
                    if (right <= left || bottom <= top) continue
                    words += Word(text, left, top, right, bottom, kept.size)
                }
                if (words.size == first) continue
                val span = words.subList(first, words.size)
                kept += Line(first, words.size - 1, span.minOf { it.top }, span.maxOf { it.bottom })
            }
            return OcrLayer(words, kept)
        }

        private fun distance(word: Word, x: Float, y: Float): Float {
            val dx = if (x < word.left) word.left - x else if (x > word.right) x - word.right else 0f
            val dy = if (y < word.top) word.top - y else if (y > word.bottom) y - word.bottom else 0f
            return abs(dx) + abs(dy)
        }
    }
}
