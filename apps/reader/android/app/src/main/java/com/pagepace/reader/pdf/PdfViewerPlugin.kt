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
import org.json.JSONObject

/**
 * Opens the standard reading of a library book (M3-T01). The viewer runs in another
 * process; its selection actions come back through a [ResultReceiver] and reach the web
 * app as the `selectionAction` event (M3-T02). Each new highlight or note comes back the
 * same way as `annotationSaved`, kept until the web app listens, so it can be saved (M3-T03).
 */
@CapacitorPlugin(name = "PdfViewer")
class PdfViewerPlugin : Plugin() {
    private val selections = object : ResultReceiver(Handler(Looper.getMainLooper())) {
        override fun onReceiveResult(code: Int, data: Bundle?) {
            if (data == null) return
            val rectangles = JSArray()
            data.getFloatArray(PdfViewerActivity.RESULT_RECTANGLES)?.forEach { rectangles.put(it.toDouble()) }
            val event = JSObject().apply {
                put("page", data.getInt(PdfViewerActivity.RESULT_PAGE))
                put("pageWidth", data.getInt(PdfViewerActivity.RESULT_PAGE_WIDTH))
                put("pageHeight", data.getInt(PdfViewerActivity.RESULT_PAGE_HEIGHT))
                put("text", data.getString(PdfViewerActivity.RESULT_TEXT))
                put("rects", rectangles)
            }
            val bookId = data.getString(PdfViewerActivity.RESULT_BOOK_ID)
            when (code) {
                PdfViewerActivity.RESULT_SELECTION -> {
                    event.put("action", data.getString(PdfViewerActivity.RESULT_ACTION))
                    event.put("bookId", bookId)
                    notifyListeners("selectionAction", event)
                }
                PdfViewerActivity.RESULT_EDIT -> notifyListeners("annotationEdited", JSObject().apply {
                    put("id", data.getString(PdfViewerActivity.RESULT_ID))
                    put("bookId", bookId)
                    put("style", data.getString(PdfViewerActivity.RESULT_STYLE))
                    put("color", data.getString(PdfViewerActivity.RESULT_COLOR))
                    put("note", data.getString(PdfViewerActivity.RESULT_NOTE) ?: JSONObject.NULL)
                }, true)
                PdfViewerActivity.RESULT_DELETE -> notifyListeners("annotationDeleted", JSObject().apply {
                    put("id", data.getString(PdfViewerActivity.RESULT_ID))
                    put("bookId", bookId)
                }, true)
                PdfViewerActivity.RESULT_POSITION -> notifyListeners("positionChanged", JSObject().apply {
                    put("bookId", bookId)
                    put("page", data.getInt(PdfViewerActivity.RESULT_PAGE))
                    put("offset", data.getFloat(PdfViewerActivity.RESULT_OFFSET).toDouble())
                }, true)
                PdfViewerActivity.RESULT_MENU -> notifyListeners("viewerAction", JSObject().apply {
                    put("action", data.getString(PdfViewerActivity.RESULT_ACTION))
                    put("bookId", bookId)
                    put("page", data.getInt(PdfViewerActivity.RESULT_PAGE))
                }, true)
                PdfViewerActivity.RESULT_ANNOTATION -> {
                    event.put("id", data.getString(PdfViewerActivity.RESULT_ID))
                    event.put("bookId", data.getString(PdfViewerActivity.RESULT_BOOK_ID))
                    event.put("style", data.getString(PdfViewerActivity.RESULT_STYLE))
                    event.put("color", data.getString(PdfViewerActivity.RESULT_COLOR))
                    data.getString(PdfViewerActivity.RESULT_NOTE)?.let { event.put("note", it) }
                    notifyListeners("annotationSaved", event, true)
                }
            }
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
        val bookId = call.getString("bookId")
        if (labels == null || colors == null || bookId.isNullOrEmpty()) {
            call.reject("Missing labels, colours or book", "INVALID_OPTIONS")
            return
        }
        val markingLabels = Bundle()
        for (key in listOf(
            "close", "cancel", "underline", "half", "marker", "none", "color", "apply", "marking", "newNote", "saveNote",
            "more", "menuDynamic", "highlights", "edit", "delete", "undo", "done", "noteDeleted",
            "highlightDeleted", "created", "edited", "highlighted", "autosaved",
            "ocrTitle", "ocrBody", "ocrStopped", "ocrStoppedBody", "ocrStop", "ocrResume",
        )) markingLabels.putString(key, labels.getString(key))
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
            .putExtra(PdfViewerActivity.EXTRA_BOOK_ID, bookId)
            .putExtra(PdfViewerActivity.EXTRA_ANNOTATIONS, call.getString("annotations") ?: "[]")
            .putExtra(PdfViewerActivity.EXTRA_MARKING_LABELS, markingLabels)
            .putExtra(PdfViewerActivity.EXTRA_DYNAMIC_AVAILABLE, call.getBoolean("dynamicAvailable", false) == true)
            .putExtra(PdfViewerActivity.EXTRA_LOCALE, call.getString("locale") ?: "pt-BR")
        call.getString("focusId")?.takeIf { it.isNotEmpty() }?.let {
            intent.putExtra(PdfViewerActivity.EXTRA_FOCUS_ID, it)
        }
        call.getArray("passage")?.let { values ->
            val numbers = FloatArray(values.length()) { values.optDouble(it, Double.NaN).toFloat() }
            if (numbers.isNotEmpty()) intent.putExtra(PdfViewerActivity.EXTRA_PASSAGE, numbers)
        }
        // REV-X03: the edges of a split passage inside its boxes.
        call.getString("passageStart")?.takeIf { it.isNotBlank() }?.let {
            intent.putExtra(PdfViewerActivity.EXTRA_PASSAGE_START, it)
        }
        call.getString("passageEnd")?.takeIf { it.isNotBlank() }?.let {
            intent.putExtra(PdfViewerActivity.EXTRA_PASSAGE_END, it)
        }
        call.getObject("start")?.let { start ->
            val page = start.optInt("page", -1)
            if (page >= 0) {
                intent.putExtra(PdfViewerActivity.EXTRA_START_PAGE, page)
                    .putExtra(PdfViewerActivity.EXTRA_START_OFFSET, start.optDouble("offset", 0.0).toFloat())
            }
        }
        val markingColors = Bundle()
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
        for (key in listOf("amber", "hot1", "hot2", "onAmber", "scrim", "danger", "toastBg", "toastInk") + PdfMarks.COLORS) {
            val color = try {
                Color.parseColor(colors.getString(key)?.trim().orEmpty())
            } catch (error: IllegalArgumentException) {
                call.reject("Invalid colour: $key", "INVALID_OPTIONS")
                return
            }
            markingColors.putInt(key, color)
        }
        intent.putExtra(PdfViewerActivity.EXTRA_MARKING_COLORS, markingColors)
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
