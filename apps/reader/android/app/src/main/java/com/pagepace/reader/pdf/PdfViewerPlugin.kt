package com.pagepace.reader.pdf

import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Parcel
import android.os.ResultReceiver
import android.os.SystemClock
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Opens the standard reading of a library book (M3-T01). The viewer runs in another
 * process; its selection actions come back through a [ResultReceiver] and reach the web
 * app as the `selectionAction` event (M3-T02).
 */
@CapacitorPlugin(name = "PdfViewer")
class PdfViewerPlugin : Plugin() {
    private val selections = object : ResultReceiver(Handler(Looper.getMainLooper())) {
        override fun onReceiveResult(code: Int, data: Bundle?) {
            if (code != PdfViewerActivity.RESULT_SELECTION || data == null) return
            val rectangles = JSArray()
            data.getFloatArray(PdfViewerActivity.RESULT_RECTANGLES)?.forEach { rectangles.put(it.toDouble()) }
            notifyListeners("selectionAction", JSObject().apply {
                put("action", data.getString(PdfViewerActivity.RESULT_ACTION))
                put("page", data.getInt(PdfViewerActivity.RESULT_PAGE))
                put("pageWidth", data.getInt(PdfViewerActivity.RESULT_PAGE_WIDTH))
                put("pageHeight", data.getInt(PdfViewerActivity.RESULT_PAGE_HEIGHT))
                put("text", data.getString(PdfViewerActivity.RESULT_TEXT))
                put("rects", rectangles)
            })
        }
    }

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
            .putExtra(PdfViewerActivity.EXTRA_HIGHLIGHT, labels.getString("highlight"))
            .putExtra(PdfViewerActivity.EXTRA_NOTE, labels.getString("note"))
            .putExtra(PdfViewerActivity.EXTRA_DYNAMIC, labels.getString("dynamic"))
            .putExtra(PdfViewerActivity.EXTRA_RECEIVER, plain(selections))
            .putExtra(PdfViewerActivity.EXTRA_DARK, call.getBoolean("dark", false) == true)
        for ((key, extra) in listOf(
            "bg" to PdfViewerActivity.EXTRA_BG,
            "ink" to PdfViewerActivity.EXTRA_INK,
            "ink2" to PdfViewerActivity.EXTRA_INK2,
            "card" to PdfViewerActivity.EXTRA_CARD,
            "line" to PdfViewerActivity.EXTRA_LINE,
            "selection" to PdfViewerActivity.EXTRA_SELECTION,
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

    /** A plain [ResultReceiver] for the same binder, so the intent carries no app subclass. */
    private fun plain(receiver: ResultReceiver): ResultReceiver {
        val parcel = Parcel.obtain()
        try {
            receiver.writeToParcel(parcel, 0)
            parcel.setDataPosition(0)
            return ResultReceiver.CREATOR.createFromParcel(parcel)
        } finally {
            parcel.recycle()
        }
    }
}
