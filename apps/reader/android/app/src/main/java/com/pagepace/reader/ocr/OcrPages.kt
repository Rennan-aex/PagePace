package com.pagepace.reader.ocr

import java.io.File
import java.util.Locale

/**
 * Where and how the batch OCR saves its work (M4-T02, A-098). Each book has a folder
 * `files/ocr/<sha256>/` with one JSON file per page, written in page order and renamed into
 * place only when complete, so a page is either fully saved or absent. The pages already saved
 * survive closing the app and are skipped when the queue starts again.
 *
 * The page JSON is the `OcrPageInput` of `@pagepace/extractor` (index, image size, lines of
 * words with boxes in image pixels and the engine confidence); the web app assembles the Book
 * from these files. Kept free of Android classes so the JVM tests can run it.
 */
internal object OcrPages {
    const val DIRECTORY = "ocr"
    const val JOB_FILE = "job.json"
    const val META_FILE = "meta.json"
    /** Present while the user stopped the book's OCR (M4-T03): the queue skips it until resumed. */
    const val CANCEL_FILE = "cancelled"

    /** Image pixels per page point (ADR-094, A-097): the extractor divides the boxes by it. */
    const val SCALE = 2.0

    /** Blank-page rule of A-097: less ink than this share (%) on a light background. */
    const val SKIP_BELOW = 0.1
    const val INK_SCALE = 0.5
    const val INK_MARGIN = 0.06
    const val INK_DELTA = 70
    /** Only pages with a light background are skipped (a dark cover never is). */
    const val LIGHT_BG = 128

    private val SHA256 = Regex("^[0-9a-f]{64}$")

    data class Word(val text: String, val x0: Int, val y0: Int, val x1: Int, val y1: Int, val confidence: Float)

    /** The book's OCR folder, or null for anything that is not a library id. */
    fun bookDir(filesDir: File, bookId: String?): File? =
        if (bookId != null && SHA256.matches(bookId)) File(File(filesDir, DIRECTORY), bookId) else null

    /** `page-0001.json` for the first page (index 0). */
    fun pageName(index: Int): String = String.format(Locale.ROOT, "page-%04d.json", index + 1)

    /**
     * How many pages are ready, counted from the first: the queue runs in page order, so the
     * saved pages are always a prefix of the book.
     */
    fun readyCount(dir: File, total: Int): Int {
        var ready = 0
        while (ready < total && File(dir, pageName(ready)).isFile) ready++
        return ready
    }

    /** Pages of the PDF as `meta.json` records them, or -1 before the service opened the PDF. */
    fun metaTotal(dir: File): Int {
        val meta = File(dir, META_FILE)
        if (!meta.isFile) return -1
        return try {
            Regex("\"total\"\\s*:\\s*(\\d+)").find(meta.readText())?.groupValues?.get(1)?.toInt() ?: -1
        } catch (error: Exception) {
            -1
        }
    }

    /** An unfinished OCR: pages saved, pages of the PDF and whether the user stopped it. */
    data class Progress(val ready: Int, val total: Int, val stopped: Boolean)

    /**
     * The OCR still to do for the reader's strip (M4-T03), or null: no OCR was started (a PDF
     * with text), the service has not opened the PDF yet, or every page is saved.
     */
    fun progress(dir: File): Progress? {
        if (!File(dir, JOB_FILE).isFile) return null
        val total = metaTotal(dir)
        if (total <= 0) return null
        val ready = readyCount(dir, total)
        if (ready >= total) return null
        return Progress(ready, total, isCancelled(dir))
    }

    /** Whether the user stopped this book's OCR (from the library or the reader); a file, so every process of the app sees it. */
    fun isCancelled(dir: File): Boolean = File(dir, CANCEL_FILE).isFile

    /** Stops (true) or allows again (false) the book's OCR, keeping the saved pages. */
    fun setCancelled(dir: File, cancelled: Boolean) {
        val marker = File(dir, CANCEL_FILE)
        if (cancelled) {
            dir.mkdirs()
            marker.writeText("", Charsets.UTF_8)
        } else {
            marker.delete()
        }
    }

    /**
     * Saves the pages after the ready prefix, in order (M4-T03). [stop] is asked before each
     * page and again before saving it: a page in hand when the work stops is dropped, so the
     * folder only ever holds whole pages and the next run starts from it. Returns the pages
     * ready at the end.
     */
    fun recognizeRemaining(
        dir: File,
        total: Int,
        stop: () -> Boolean,
        recognize: (Int) -> String,
        saved: (Int) -> Unit,
    ): Int {
        var done = readyCount(dir, total)
        while (done < total) {
            if (stop()) break
            val json = recognize(done)
            if (stop()) break
            writeAtomically(File(dir, pageName(done)), json)
            done++
            saved(done)
        }
        return done
    }

    /** Writes `contents` to `file` through a temporary file, so a crash never leaves half a page. */
    fun writeAtomically(file: File, contents: String) {
        file.parentFile?.mkdirs()
        val temporary = File(file.parentFile, file.name + ".tmp")
        temporary.writeText(contents, Charsets.UTF_8)
        if (!temporary.renameTo(file)) {
            file.delete()
            check(temporary.renameTo(file)) { "could not save ${file.name}" }
        }
    }

    /** One page as the extractor's `OcrPageInput`; a skipped page has no lines. */
    fun pageJson(index: Int, imageWidth: Int, imageHeight: Int, lines: List<List<Word>>): String {
        val out = StringBuilder()
        out.append("{\"index\":").append(index)
            .append(",\"imageWidth\":").append(imageWidth)
            .append(",\"imageHeight\":").append(imageHeight)
            .append(",\"lines\":[")
        var firstLine = true
        for (line in lines) {
            if (line.isEmpty()) continue
            if (!firstLine) out.append(',')
            firstLine = false
            out.append("{\"words\":[")
            line.forEachIndexed { position, word ->
                if (position > 0) out.append(',')
                out.append("{\"text\":").append(quote(word.text))
                    .append(",\"bbox\":{\"x0\":").append(word.x0)
                    .append(",\"y0\":").append(word.y0)
                    .append(",\"x1\":").append(word.x1)
                    .append(",\"y1\":").append(word.y1)
                    .append("},\"confidence\":")
                    .append(String.format(Locale.ROOT, "%.2f", word.confidence.coerceIn(0f, 100f)))
                    .append('}')
            }
            out.append("]}")
        }
        return out.append("]}").toString()
    }

    /** A JSON string literal. */
    fun quote(text: String): String {
        val out = StringBuilder(text.length + 2).append('"')
        for (char in text) {
            when {
                char == '"' -> out.append("\\\"")
                char == '\\' -> out.append("\\\\")
                char == '\n' -> out.append("\\n")
                char == '\r' -> out.append("\\r")
                char == '\t' -> out.append("\\t")
                char < ' ' -> out.append(String.format(Locale.ROOT, "\\u%04x", char.code))
                else -> out.append(char)
            }
        }
        return out.append('"').toString()
    }

    /**
     * Ink share (%) and median background of a page drawn at [INK_SCALE], from the RGB pixels
     * of its central area: the same rule as `inkCheck` in the M4-T01 spike (A-097).
     */
    fun inkCheck(pixels: IntArray): Pair<Double, Int> {
        if (pixels.isEmpty()) return Pair(0.0, 255)
        val histogram = IntArray(256)
        val luminance = IntArray(pixels.size)
        for (i in pixels.indices) {
            val c = pixels[i]
            val l = ((c shr 16 and 255) * 299 + (c shr 8 and 255) * 587 + (c and 255) * 114) / 1000.0
            val v = Math.round(l).toInt().coerceIn(0, 255)
            luminance[i] = v
            histogram[v]++
        }
        var accumulated = 0
        var background = 255
        for (v in 0 until 256) {
            accumulated += histogram[v]
            if (accumulated >= luminance.size / 2.0) {
                background = v
                break
            }
        }
        val limit = background - INK_DELTA
        var dark = 0
        for (v in luminance) if (v < limit) dark++
        return Pair(Math.round(dark * 10000.0 / luminance.size) / 100.0, background)
    }

    fun isBlank(inkPercent: Double, background: Int): Boolean =
        inkPercent < SKIP_BELOW && background >= LIGHT_BG
}
