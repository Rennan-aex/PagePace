package com.pagepace.reader.pdf

import android.graphics.Color
import android.os.SystemClock
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Opens the standard reading of a library book (M3-T01). */
@CapacitorPlugin(name = "PdfViewer")
class PdfViewerPlugin : Plugin() {
    @PluginMethod
    fun open(call: PluginCall) {
        val path = call.getString("path")
        val file = PdfFiles.privateCopy(context.filesDir, path)
        if (file == null) {
            call.reject("The PDF path is outside the private copies", "INVALID_PATH")
            return
        }
        if (!file.isFile) {
            call.reject("The private copy is missing", "MISSING")
            return
        }
        val labels = call.getObject("labels")
        val colors = call.getObject("colors")
        if (labels == null || colors == null) {
            call.reject("Missing labels or colours", "INVALID_OPTIONS")
            return
        }
        val intent = PdfViewerActivity.intent(context, requireNotNull(path))
            .putExtra(PdfViewerActivity.EXTRA_REQUESTED_AT, SystemClock.uptimeMillis())
            .putExtra(PdfViewerActivity.EXTRA_BACK, labels.getString("back"))
            .putExtra(PdfViewerActivity.EXTRA_PAGE, labels.getString("page"))
            .putExtra(PdfViewerActivity.EXTRA_PAGE_ERROR, labels.getString("pageError"))
            .putExtra(PdfViewerActivity.EXTRA_RETRY, labels.getString("retry"))
            .putExtra(PdfViewerActivity.EXTRA_DARK, call.getBoolean("dark", false) == true)
        for ((key, extra) in listOf(
            "bg" to PdfViewerActivity.EXTRA_BG,
            "ink" to PdfViewerActivity.EXTRA_INK,
            "ink2" to PdfViewerActivity.EXTRA_INK2,
        )) {
            val color = try {
                Color.parseColor(colors.getString(key)?.trim().orEmpty())
            } catch (error: IllegalArgumentException) {
                call.reject("Invalid colour: $key", "INVALID_OPTIONS")
                return
            }
            intent.putExtra(extra, color)
        }
        activity.startActivity(intent)
        call.resolve()
    }
}
