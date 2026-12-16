package com.pagepace.reader.ocr

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.pagepace.reader.pdf.PdfFiles
import org.json.JSONObject
import java.io.File

/**
 * The web app's side of the batch OCR (M4-T02): starts a scanned book in [OcrService], tells
 * how many pages are saved, resumes the unfinished books when the app opens and forgets a
 * book that left the library. Progress arrives as the `ocr` event while the app is open.
 */
@CapacitorPlugin(name = "Ocr")
class OcrPlugin : Plugin() {
    override fun load() {
        OcrService.listener = OcrService.Listener { type, bookId, done, total ->
            val event = JSObject().apply {
                put("type", type)
                put("bookId", bookId)
                put("done", done)
                put("total", total)
            }
            notifyListeners("ocr", event, type != OcrService.EVENT_PROGRESS)
        }
    }

    override fun handleOnDestroy() {
        OcrService.listener = null
    }

    @PluginMethod
    fun start(call: PluginCall) {
        val bookId = call.getString("bookId")
        val dir = OcrPages.bookDir(context.filesDir, bookId)
        val path = call.getString("pdfPath")
        val pdf = PdfFiles.privateCopy(context.filesDir, path)
        if (dir == null || pdf == null || !pdf.isFile) {
            call.reject("Invalid book or missing private copy", "INVALID_OPTIONS")
            return
        }
        val job = JSONObject()
            .put("pdfPath", path)
            .put("title", call.getString("title") ?: "")
            .put("progress", call.getString("progress") ?: "")
        OcrPages.writeAtomically(File(dir, OcrPages.JOB_FILE), job.toString())
        try {
            OcrService.start(context, listOf(requireNotNull(bookId)), call.getString("channel") ?: "")
        } catch (error: Exception) {
            // Android refuses a foreground service from the background: the next opening resumes.
            call.reject("Could not start the OCR service", "NOT_STARTED", error)
            return
        }
        call.resolve(status(requireNotNull(bookId), dir))
    }

    @PluginMethod
    fun status(call: PluginCall) {
        val bookId = call.getString("bookId")
        val dir = OcrPages.bookDir(context.filesDir, bookId)
        if (dir == null) {
            call.reject("Invalid book", "INVALID_OPTIONS")
            return
        }
        call.resolve(status(requireNotNull(bookId), dir))
    }

    /** Starts again every book whose OCR began and did not end (the app was closed or killed). */
    @PluginMethod
    fun resume(call: PluginCall) {
        val root = File(context.filesDir, OcrPages.DIRECTORY)
        val books = root.listFiles().orEmpty()
            .filter { File(it, OcrPages.JOB_FILE).isFile && OcrPages.bookDir(context.filesDir, it.name) != null }
            .filter { dir ->
                val total = total(dir)
                total == null || OcrPages.readyCount(dir, total) < total
            }
            .map { it.name }
            .sorted()
        try {
            OcrService.start(context, books, call.getString("channel") ?: "")
        } catch (error: Exception) {
            call.reject("Could not start the OCR service", "NOT_STARTED", error)
            return
        }
        call.resolve(JSObject().put("books", JSArray(books)))
    }

    @PluginMethod
    fun discard(call: PluginCall) {
        val bookId = call.getString("bookId")
        if (OcrPages.bookDir(context.filesDir, bookId) == null) {
            call.reject("Invalid book", "INVALID_OPTIONS")
            return
        }
        OcrService.discard(context, requireNotNull(bookId))
        call.resolve()
    }

    private fun total(dir: File): Int? = try {
        File(dir, OcrPages.META_FILE).takeIf { it.isFile }?.let { JSONObject(it.readText()).getInt("total") }
    } catch (error: Exception) {
        null
    }

    private fun status(bookId: String, dir: File): JSObject {
        val started = File(dir, OcrPages.JOB_FILE).isFile
        val meta = try {
            File(dir, OcrPages.META_FILE).takeIf { it.isFile }?.let { JSONObject(it.readText()) }
        } catch (error: Exception) {
            null
        }
        val total = meta?.optInt("total", -1) ?: -1
        return JSObject().apply {
            put("started", started)
            put("total", total)
            put("ready", if (total > 0) OcrPages.readyCount(dir, total) else 0)
            put("active", OcrService.isActive(bookId))
            put("engine", meta?.optString("engine") ?: "")
        }
    }
}
