package com.pagepace.reader.pdf

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.Activity
import android.app.Instrumentation
import android.content.ClipboardManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.pdf.PdfDocument
import android.graphics.pdf.PdfRenderer
import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import android.os.ResultReceiver
import android.os.SystemClock
import android.view.FrameMetrics
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.Window
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.EditorInfo
import java.io.File
import java.util.Collections
import java.util.Locale
import kotlin.math.abs

/**
 * Opening, lifecycle and gesture test of the standard reading (M3-T01). Runs in the
 * viewer process. Arguments: `file` (a PDF name inside files/pdfs, otherwise a
 * generated 12-page PDF) and `scroll=true` for the long scroll of the phase exit.
 * With the generated PDF it also checks the text selection and its bar (M3-T02), and the
 * highlight picker, the note dialog and the saved marks drawn again on opening (M3-T03).
 */
class PdfViewerTest : Instrumentation() {
    private var arguments = Bundle()

    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
        this.arguments = arguments ?: Bundle()
        start()
    }

    override fun onStart() {
        val output = Bundle()
        try {
            output.putString("stream", "\n${run()}\n")
            finish(Activity.RESULT_OK, output)
        } catch (error: Throwable) {
            output.putString("shortMsg", error.toString())
            output.putString("stream", error.stackTraceToString())
            finish(Activity.RESULT_CANCELED, output)
        }
    }

    private val folder get() = File(targetContext.filesDir, PdfFiles.DIRECTORY)

    private fun run(): String {
        folder.mkdirs()
        arguments.getString("show")?.let { page -> return show(page.toInt()) }
        if (arguments.getString("ocr") == "true") return "PASS sdk=${Build.VERSION.SDK_INT} " + ocrSelection().joinToString(" ")
        arguments.getString("search")?.let { query -> return searchProbe(query) }
        arguments.getString("passage")?.let { values ->
            return passageProbe(File(folder, requireNotNull(arguments.getString("file"))), values)
        }
        val named = arguments.getString("file")
        val fixture = File(folder, "m3-t01-fixture.pdf")
        val damaged = File(folder, "m3-t01-damaged.pdf")
        val text = File(folder, "m3-t02-text.pdf")
        try {
            if (named == null) writeFixture(fixture, PAGES)
            damaged.writeText("%PDF-1.7\nnot really a PDF")
            // Bring the app to the front so the system allows the viewer to start.
            shell("am start -W -n ${targetContext.packageName}/com.pagepace.reader.MainActivity")
            val path = "${PdfFiles.DIRECTORY}/${named ?: fixture.name}"
            val report = mutableListOf("sdk=${Build.VERSION.SDK_INT}")
            report += if (arguments.getString("scroll") == "true") longScroll(path) else gestures(path, named == null)
            if (named == null && arguments.getString("scroll") != "true") {
                writeTextPdf(text, PAGES)
                report += selection("${PdfFiles.DIRECTORY}/${text.name}", text)
            }
            report += lifecycle(path)
            report += failures(damaged)
            return "PASS " + report.joinToString(" ")
        } finally {
            fixture.delete()
            damaged.delete()
            text.delete()
        }
    }

    private fun gestures(path: String, generated: Boolean): List<String> {
        val frames = Collections.synchronizedList(mutableListOf<Long>())
        val started = SystemClock.uptimeMillis()
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val openMs = SystemClock.uptimeMillis() - started
        val metrics = HandlerThread("pdf-frame-metrics").apply { start() }
        val listener = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
            val duration = frame.getMetric(FrameMetrics.TOTAL_DURATION)
            if (duration >= 0) frames.add(duration)
        }
        try {
            val (x, y, width, height) = geometry(activity)
            var pages = 0
            var total = ""
            runOnMainSync {
                pages = activity.pages.pageCount
                total = activity.pageTotal.text.toString()
                activity.window.addOnFrameMetricsAvailableListener(listener, Handler(metrics.looper))
            }
            if (generated) check(pages == PAGES && total.endsWith(PAGES.toString())) { "pages=$pages total=$total" }
            var ink = 0f
            runOnMainSync { ink = activity.pages.inkShare(activity.pages.camera?.currentPage() ?: 0) }
            check(ink > 0.001f) { "The current page rendered blank" }
            await { activity.pages.renderingIdle }

            // The first injected gesture warms up the input connection and is not measured.
            pinch(x, y, width, widening = true)
            assertZoom(activity, 4f)
            doubleTap(x, y)
            assertZoom(activity, 1f)
            val pinchTimes = mutableListOf<Long>()
            repeat(3) {
                pinchTimes += pinch(x, y, width, widening = true)
                assertZoom(activity, 4f)
                pinchTimes += pinch(x, y, width, widening = false)
                assertZoom(activity, 1f)
                doubleTap(x, y)
                assertZoom(activity, 2f)
                pinchTimes += pinch(x, y, width, widening = true)
                assertZoom(activity, 4f)
                pinchTimes += pinch(x, y, width, widening = false)
                assertZoom(activity, 1f)
            }
            check(pinchTimes.max() <= 250) { "The test did not deliver rapid pinches: $pinchTimes" }

            // At 4x and at rest, the visible part is redrawn sharp.
            pinch(x, y, width, widening = true)
            assertZoom(activity, 4f)
            await { activity.pages.renderingIdle && activity.pages.visiblePagesSharp }
            doubleTap(x, y)
            assertZoom(activity, 1f)

            // Scrolling down hides the top bar; scrolling up brings it back.
            var before = 0f
            runOnMainSync { before = activity.pages.offsetY }
            drag(x, y, y - height * 0.3f)
            await({
                "offset ${activity.pages.offsetY} from $before, bar ${activity.bar.translationY}, " +
                    "sharp ${activity.pages.visiblePagesSharp}, idle ${activity.pages.renderingIdle}"
            }) { activity.pages.offsetY > before && activity.bar.translationY < 0f && activity.pages.visiblePagesSharp }
            drag(x, y - height * 0.3f, y)
            await { activity.bar.translationY == 0f }

            // Typing a page number goes to that page.
            val target = minOf(7, pages)
            runOnMainSync {
                activity.pageField.requestFocus()
                activity.pageField.setText(target.toString())
                activity.pageField.onEditorAction(EditorInfo.IME_ACTION_GO)
            }
            await { activity.pages.camera?.currentPage() == target - 1 && !activity.pageField.hasFocus() }
            var field = ""
            runOnMainSync { field = activity.pageField.text.toString() }
            check(field == target.toString()) { "Page field shows $field" }

            SystemClock.sleep(150)
            val times = synchronized(frames) { frames.sorted() }
            check(times.isNotEmpty()) { "No window frames measured" }
            return listOf(
                "pages=$pages", "openMs=$openMs", "inkPercent=${"%.1f".format(Locale.ROOT, ink * 100)}", "zoomChecks=19", "pinchMs=${pinchTimes.min()}-${pinchTimes.max()}",
                "pssAtRestKiB=${restingPss()}", frameSummary(times),
            )
        } finally {
            runOnMainSync {
                activity.window.removeOnFrameMetricsAvailableListener(listener)
                activity.finish()
            }
            metrics.quitSafely()
        }
    }

    /** Flings from the first to the last page, sampling memory (phase exit, A-036). */
    private fun longScroll(path: String): List<String> {
        val frames = Collections.synchronizedList(mutableListOf<Long>())
        val started = SystemClock.uptimeMillis()
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val openMs = SystemClock.uptimeMillis() - started
        val metrics = HandlerThread("pdf-frame-metrics").apply { start() }
        val listener = Window.OnFrameMetricsAvailableListener { _, frame, _ ->
            val duration = frame.getMetric(FrameMetrics.TOTAL_DURATION)
            if (duration >= 0) frames.add(duration)
        }
        try {
            val (x, y, _, height) = geometry(activity)
            var pages = 0
            runOnMainSync {
                pages = activity.pages.pageCount
                activity.window.addOnFrameMetricsAvailableListener(listener, Handler(metrics.looper))
            }
            var maxPss = Debug.getPss()
            val deadline = SystemClock.uptimeMillis() + 240_000
            var lastPage = 0
            while (lastPage < pages - 1 && SystemClock.uptimeMillis() < deadline) {
                fling(x, y + height * 0.25f, y - height * 0.25f)
                SystemClock.sleep(250)
                runOnMainSync { lastPage = activity.pages.camera?.currentPage() ?: 0 }
                maxPss = maxOf(maxPss, Debug.getPss())
            }
            check(lastPage >= pages - 2) { "Reached page ${lastPage + 1} of $pages" }
            await { activity.pages.renderingIdle && activity.pages.visiblePagesSharp }
            val times = synchronized(frames) { frames.sorted() }
            return listOf(
                "pages=$pages", "openMs=$openMs", "scrolledTo=${lastPage + 1}",
                "maxPssKiB=$maxPss", "pssAtRestKiB=${restingPss()}", "failedPages=${activity.pages.failedPageCount}", frameSummary(times),
            )
        } finally {
            runOnMainSync {
                activity.window.removeOnFrameMetricsAvailableListener(listener)
                activity.finish()
            }
            metrics.quitSafely()
        }
    }

    /**
     * Long press, highlight through zoom and scroll, system Copy, Back and the selection
     * bar handing the selection over (M3-T02). Android 8 to 14 have no selection (A-043).
     */
    private fun selection(path: String, file: File): List<String> {
        val actions = Collections.synchronizedList(mutableListOf<Bundle>())
        val annotations = Collections.synchronizedList(mutableListOf<Bundle>())
        val events = Collections.synchronizedList(mutableListOf<Pair<Int, Bundle>>())
        val receiverThread = HandlerThread("pdf-selection-receiver").apply { start() }
        val receiver = object : ResultReceiver(Handler(receiverThread.looper)) {
            override fun onReceiveResult(code: Int, data: Bundle?) {
                if (code == PdfViewerActivity.RESULT_SELECTION && data != null) actions.add(data)
                if (code == PdfViewerActivity.RESULT_ANNOTATION && data != null) annotations.add(data)
                if (code > PdfViewerActivity.RESULT_ANNOTATION && data != null) events.add(code to data)
            }
        }
        val activity = launch(path, receiver = receiver)
        var initial: PdfSelection? = null
        var marked = RectF()
        var saved = ""
        try {
            await { activity.pages.visiblePagesSharp && activity.pages.renderingIdle }
            SystemClock.sleep(SETTLE_MS)
            // The word "line" on line 6 of the first page (writeTextPdf), found by the PDF's own search.
            val (pageWidth, word) = if (Build.VERSION.SDK_INT < 35) FIXTURE_WIDTH to RectF(100f, 280f, 160f, 300f)
            else PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { pdf ->
                pdf.openPage(0).use { page ->
                    page.width to page.searchText("line").flatMap { it.bounds }.map(::RectF)
                        .minBy { abs(it.centerY() - (TEXT_TOP + 6 * TEXT_LEADING)) }
                }
            }
            val target = word
            val origin = IntArray(2)
            var point = floatArrayOf()
            runOnMainSync {
                activity.pages.getLocationOnScreen(origin)
                val camera = checkNotNull(activity.pages.camera)
                point = floatArrayOf(
                    origin[0] + camera.screenX(target.centerX(), pageWidth.toFloat()),
                    origin[1] + camera.screenY(0, target.centerY(), pageWidth.toFloat()),
                )
            }
            val (x, y) = point.let { it[0] to it[1] }
            longPress(x, y)
            if (Build.VERSION.SDK_INT < 35) {
                SystemClock.sleep(400)
                runOnMainSync {
                    check(activity.pages.selection == null) { "Android ${Build.VERSION.SDK_INT} selected text" }
                    check(activity.selectionBar.visibility != View.VISIBLE) { "The selection bar rose without a selection" }
                }
                receiverThread.quitSafely()
                return listOf("selection=unsupported")
            }
            await({ "selection ${activity.pages.selection}" }) { activity.pages.selection != null }
            val selected = readSelection(activity)
            initial = selected
            check(selected.page == 1 && selected.text == "line") { "Selected page ${selected.page} text '${selected.text}'" }
            marked = RectF(selected.rectangles.first())
            selected.rectangles.forEach { marked.union(it) }
            check(abs(marked.left - word.left) <= 3 && abs(marked.right - word.right) <= 3 &&
                marked.contains(word.centerX(), word.centerY())) {
                "Selection bounds $marked do not match the word bounds $word"
            }
            await { activity.selectionBar.visibility == View.VISIBLE && activity.selectionBar.translationY == 0f }
            assertBarClear(activity, selected)
            assertHighlight(activity, selected, marked)
            copySelection(activity, selected.text)
            await { activity.pages.selection == null && activity.selectionBar.visibility != View.VISIBLE }

            // The highlight follows the word through a pinch to 4x and a scroll.
            longPress(x, y)
            await { activity.pages.selection == selected }
            val (_, _, width, height) = geometry(activity)
            pinch(x, y, width, widening = true)
            assertZoom(activity, 4f)
            check(readSelection(activity) == selected) { "The selection changed with the zoom" }
            assertHighlight(activity, selected, marked)
            // Narrowing from the middle keeps both fingers on the screen.
            pinch(origin[0] + width * 0.5f, origin[1] + height * 0.5f, width, widening = false)
            assertZoom(activity, 1f)
            var before = 0f
            runOnMainSync { before = activity.pages.offsetY }
            drag(origin[0] + width * 0.5f, y, y - height * 0.1f)
            await { activity.pages.offsetY > before && activity.pages.renderingIdle }
            check(readSelection(activity) == selected) { "The selection changed with the scroll" }
            assertHighlight(activity, selected, marked)
            copySelection(activity, selected.text)
            await { activity.pages.selection == null }

            // Back ends the selection and keeps the book open.
            val moved = screenOf(activity, selected, marked)
            longPress(moved.centerX(), moved.centerY())
            await { activity.pages.selection == selected && activity.selectionBar.translationY == 0f }
            shell("input keyevent KEYCODE_BACK")
            await { activity.pages.selection == null }
            SystemClock.sleep(300)
            check(!activity.isFinishing) { "Back left the book instead of ending the selection" }

            // Destacar opens the picker over the selection; Marca-texto in green is applied.
            longPress(moved.centerX(), moved.centerY())
            await { activity.pages.selection == selected && activity.selectionBar.translationY == 0f }
            tapChild(activity.selectionBar, 0)
            await { activity.picker.visibility == View.VISIBLE && activity.picker.translationY == 0f }
            check(activity.selectionBar.visibility != View.VISIBLE) { "The small bar stayed under the picker" }
            assertBarClear(activity, selected)
            runOnMainSync {
                val styles = activity.picker.getChildAt(1) as android.view.ViewGroup
                val colors = activity.picker.getChildAt(2) as android.view.ViewGroup
                styles.getChildAt(2).performClick()
                colors.getChildAt(2).performClick()
            }
            check(activity.pages.preview == "marker" to "green") { "Preview ${activity.pages.preview}" }
            tapChild(activity.picker, 3)
            await { annotations.size == 1 && activity.pages.selection == null }
            await { activity.picker.visibility != View.VISIBLE && activity.selectionBar.visibility != View.VISIBLE }
            val highlight = annotations[0]
            check(highlight.getString(PdfViewerActivity.RESULT_STYLE) == "marker" &&
                highlight.getString(PdfViewerActivity.RESULT_COLOR) == "green" &&
                highlight.getString(PdfViewerActivity.RESULT_BOOK_ID) == BOOK_ID &&
                highlight.getString(PdfViewerActivity.RESULT_TEXT) == selected.text &&
                highlight.getInt(PdfViewerActivity.RESULT_PAGE) == 1 &&
                !highlight.containsKey(PdfViewerActivity.RESULT_NOTE)) { "Highlight $highlight" }
            assertMark(activity, screenOf(activity, selected, marked)) { Color.green(it) - Color.blue(it) > 25 }

            // Nota opens the dialog; Salvar nota stays off until there is text.
            longPress(moved.centerX(), moved.centerY())
            await { activity.pages.selection == selected && activity.selectionBar.translationY == 0f }
            tapChild(activity.selectionBar, 1)
            await { activity.noteOverlay.visibility == View.VISIBLE && activity.noteField != null }
            check(activity.pages.selection == null) { "The selection stayed under the dialog" }
            runOnMainSync { check(activity.noteSave?.isEnabled == false) { "Salvar nota on without text" } }
            runOnMainSync { activity.noteField?.setText("Read this again") }
            runOnMainSync { checkNotNull(activity.noteSave).performClick() }
            await { annotations.size == 2 && activity.noteOverlay.visibility != View.VISIBLE }
            val note = annotations[1]
            check(note.getString(PdfViewerActivity.RESULT_NOTE) == "Read this again" &&
                note.getString(PdfViewerActivity.RESULT_STYLE) == "marker" &&
                note.getString(PdfViewerActivity.RESULT_COLOR) == "green") { "Note $note" }
            var drawn = 0
            runOnMainSync { drawn = activity.pages.markList.size }
            check(drawn == 2) { "$drawn marks drawn" }

            // Dinâmico hands the selection over with the action and then leaves.
            longPress(moved.centerX(), moved.centerY())
            await { activity.pages.selection == selected && activity.selectionBar.translationY == 0f }
            tapChild(activity.selectionBar, 2)
            await { actions.isNotEmpty() && activity.pages.selection == null }
            await { activity.isFinishing }
            val sent = actions.first()
            val rectangles = checkNotNull(sent.getFloatArray(PdfViewerActivity.RESULT_RECTANGLES))
            check(sent.getString(PdfViewerActivity.RESULT_ACTION) == PdfViewerActivity.ACTION_DYNAMIC &&
                sent.getInt(PdfViewerActivity.RESULT_PAGE) == 1 &&
                sent.getString(PdfViewerActivity.RESULT_TEXT) == selected.text &&
                sent.getInt(PdfViewerActivity.RESULT_PAGE_WIDTH) == pageWidth &&
                rectangles.size == selected.rectangles.size * 4 &&
                abs(rectangles[0] - selected.rectangles[0].left) < 0.01f) { "Sent $sent" }
            check(sent.getString(PdfViewerActivity.RESULT_BOOK_ID) == BOOK_ID) { "Sent $sent" }
            saved = """[{"id":"h1","page":0,"rects":[${shareOf(marked, pageWidth, file)}],"style":"half","color":"pink","note":true,"noteText":"Old","createdAt":$CREATED,"updatedAt":$CREATED,"quote":"line"}]"""
        } finally {
            runOnMainSync { activity.finish() }
        }

        // Reopening with the saved marks draws them in the same place (M3-T03).
        val reopened = launch(path, receiver = receiver, annotations = saved)
        try {
            await { reopened.pages.visiblePagesSharp && reopened.pages.renderingIdle }
            SystemClock.sleep(SETTLE_MS)
            var marks = emptyList<PdfMark>()
            runOnMainSync { marks = reopened.pages.markList }
            check(marks.size == 1 && marks[0].id == "h1" && marks[0].note) { "Marks $marks" }
            val bounds = screenOf(reopened, checkNotNull(initial), marked)
            // Meia marca: only the lower half of the word is pink.
            val lower = RectF(bounds.left, bounds.centerY() + 2, bounds.right, bounds.bottom - 4)
            assertMark(reopened, lower) { Color.red(it) - Color.green(it) > 40 }

            // M3-T04: a tap on the mark opens the balloon; Editar opens the note, Pronto saves it.
            tap(bounds.centerX(), bounds.centerY())
            await { reopened.balloon.visibility == View.VISIBLE }
            runOnMainSync { checkNotNull(findText(reopened.balloon, "edit")).performClick() }
            await { reopened.noteOverlay.visibility == View.VISIBLE && reopened.noteField?.text?.toString() == "Old" }
            check(reopened.balloon.visibility != View.VISIBLE) { "The balloon stayed under the dialog" }
            runOnMainSync {
                reopened.noteField?.setText("New")
                checkNotNull(reopened.noteSave).performClick()
            }
            await { events.any { it.first == PdfViewerActivity.RESULT_EDIT } }
            val edit = events.first { it.first == PdfViewerActivity.RESULT_EDIT }.second
            check(edit.getString(PdfViewerActivity.RESULT_ID) == "h1" &&
                edit.getString(PdfViewerActivity.RESULT_BOOK_ID) == BOOK_ID &&
                edit.getString(PdfViewerActivity.RESULT_NOTE) == "New" &&
                edit.getString(PdfViewerActivity.RESULT_STYLE) == "half") { "Edit $edit" }

            // Excluir takes the mark away at once; Desfazer brings it back and sends nothing.
            tap(bounds.centerX(), bounds.centerY())
            await { reopened.balloon.visibility == View.VISIBLE }
            runOnMainSync { checkNotNull(findText(reopened.balloon, "delete")).performClick() }
            await { reopened.toast != null && reopened.pages.markList.isEmpty() }
            runOnMainSync { reopened.undoDelete() }
            await { reopened.toast == null && reopened.pages.markList.size == 1 }
            check(events.none { it.first == PdfViewerActivity.RESULT_DELETE }) { "Deleted despite Desfazer" }

            // Deleting again: the deletion goes to the app when the notice ends, 5 s later.
            tap(bounds.centerX(), bounds.centerY())
            await { reopened.balloon.visibility == View.VISIBLE }
            runOnMainSync { checkNotNull(findText(reopened.balloon, "delete")).performClick() }
            await { events.any { it.first == PdfViewerActivity.RESULT_DELETE } && reopened.toast == null }
            val deleted = events.first { it.first == PdfViewerActivity.RESULT_DELETE }.second
            check(deleted.getString(PdfViewerActivity.RESULT_ID) == "h1") { "Deleted $deleted" }

            // ⋮ Destaques closes the viewer and says where the reading stopped.
            runOnMainSync { reopened.showMenu() }
            await { reopened.menu != null }
            runOnMainSync { reopened.menuAction(PdfViewerActivity.MENU_HIGHLIGHTS) }
            await {
                reopened.isFinishing &&
                    events.any { it.first == PdfViewerActivity.RESULT_MENU } &&
                    events.any { it.first == PdfViewerActivity.RESULT_POSITION }
            }
            val menu = events.first { it.first == PdfViewerActivity.RESULT_MENU }.second
            check(menu.getString(PdfViewerActivity.RESULT_ACTION) == PdfViewerActivity.MENU_HIGHLIGHTS &&
                menu.getInt(PdfViewerActivity.RESULT_PAGE) == 0) { "Menu $menu" }
        } finally {
            runOnMainSync { reopened.finish() }
        }

        // Ir para o trecho: the viewer opens on the mark and flashes it once (A-019).
        val focused = launch(path, receiver = receiver, annotations = saved, focus = "h1", start = 5 to 0.5f)
        try {
            var flashed = false
            await {
                if (focused.pages.flashingMark == "h1") flashed = true
                flashed && focused.pages.flashingMark == null
            }
            var page = -1
            runOnMainSync { page = focused.pages.camera?.currentPage() ?: -1 }
            check(page == 0) { "Focused on page $page" }
        } finally {
            runOnMainSync { focused.finish() }
        }

        // Ver original (M3-T05): lines 2 to 4 of page 3 get a drawn underline that stays.
        val box = floatArrayOf(2f, 60f, TEXT_TOP + 2 * TEXT_LEADING - 25f, 500f, TEXT_TOP + 4 * TEXT_LEADING + 10f)
        val original = launch(path, passage = box, start = 2 to 0f)
        try {
            // No flash: the underline grows line by line until it is whole and stays.
            var growing = false
            await {
                val underline = original.pages.passageUnderlineNow
                if (underline > 0f && underline < 1f) growing = true
                underline >= 1f
            }
            check(growing || !android.animation.ValueAnimator.areAnimatorsEnabled()) { "Underline did not grow" }
            var lines: List<Pair<Int, List<Share>>> = emptyList()
            var page = -1
            runOnMainSync {
                lines = original.pages.passageLines
                page = original.pages.camera?.currentPage() ?: -1
            }
            val expected = if (Build.VERSION.SDK_INT >= 35) 3 else 1
            check(lines.size == 1 && lines[0].first == 2 && lines[0].second.size == expected) { "Passage $lines" }
            check(page == 2) { "Passage on page $page" }
        } finally {
            runOnMainSync { original.finish() }
        }
        val plain = launch(path)
        try {
            var lines: List<Pair<Int, List<Share>>> = listOf(0 to emptyList())
            runOnMainSync { lines = plain.pages.passageLines }
            check(lines.isEmpty()) { "Passage left over: $lines" }
            return listOf(
                "selection=line", "highlight=1x,4x,scrolled", "copy=exact", "back=ends-selection",
                "picker=marker-green", "note=saved", "bar=dynamic-sent", "marks=reopened",
                "balloon=edit,undo,delete", "menu=highlights", "focus=flash", "passage=underline-drawn",
            )
        } finally {
            runOnMainSync { plain.finish() }
            receiverThread.quitSafely()
        }
    }

    private fun findText(parent: android.view.ViewGroup, label: String): View? {
        for (index in 0 until parent.childCount) {
            val child = parent.getChildAt(index)
            if (child is android.widget.TextView && child.text?.toString() == label) return child
            if (child.contentDescription?.toString() == label) return child
            if (child is android.view.ViewGroup) findText(child, label)?.let { return it }
        }
        return null
    }

    private fun tapChild(parent: android.view.ViewGroup, index: Int) {
        val button = IntArray(2)
        var size = IntArray(2)
        runOnMainSync {
            val child = parent.getChildAt(index)
            child.getLocationOnScreen(button)
            size = intArrayOf(child.width, child.height)
        }
        tap(button[0] + size[0] / 2f, button[1] + size[1] * 0.4f)
    }

    /**
     * `-e ocr true` (M4-T04): a scanned page without text is selected through its saved OCR
     * words. Page 2 has no JSON yet (the queue still runs) and selects nothing until it is
     * saved; the highlight of a recognized word stays on it under zoom and after reopening.
     */
    private fun ocrSelection(): List<String> {
        val file = File(folder, "m4-t04-scanned.pdf")
        val ocr = checkNotNull(com.pagepace.reader.ocr.OcrPages.bookDir(targetContext.filesDir, BOOK_ID))
        val annotations = Collections.synchronizedList(mutableListOf<Bundle>())
        val receiverThread = HandlerThread("pdf-ocr-receiver").apply { start() }
        val receiver = object : ResultReceiver(Handler(receiverThread.looper)) {
            override fun onReceiveResult(code: Int, data: Bundle?) {
                if (code == PdfViewerActivity.RESULT_ANNOTATION && data != null) annotations.add(data)
            }
        }
        // Page points of the words: Primeira 60..180 x 120..150, palavra 200..310 on the same line.
        fun pageJson(index: Int, first: String) =
            """{"index":$index,"imageWidth":${FIXTURE_WIDTH * 2},"imageHeight":1684,"lines":[""" +
                """{"words":[{"text":"$first","bbox":{"x0":120,"y0":240,"x1":360,"y1":300},"confidence":91},""" +
                """{"text":"palavra","bbox":{"x0":400,"y0":240,"x1":620,"y1":300},"confidence":90}]},""" +
                """{"words":[{"text":"sem","bbox":{"x0":0,"y0":0,"x1":0,"y1":0},"confidence":0}]}]}"""
        val word = RectF(60f, 120f, 180f, 150f)
        var saved = ""
        try {
            ocr.deleteRecursively()
            ocr.mkdirs()
            writeScannedPdf(file, 2)
            File(ocr, com.pagepace.reader.ocr.OcrPages.pageName(0)).writeText(pageJson(0, "Primeira"))
            shell("am start -W -n ${targetContext.packageName}/com.pagepace.reader.MainActivity")
            val path = "${PdfFiles.DIRECTORY}/${file.name}"
            val activity = launch(path, receiver = receiver)
            try {
                await { activity.pages.visiblePagesSharp && activity.pages.renderingIdle }
                SystemClock.sleep(SETTLE_MS)
                fun screen(page: Int, x: Float, y: Float): Pair<Float, Float> {
                    val origin = IntArray(2)
                    var point = 0f to 0f
                    runOnMainSync {
                        activity.pages.getLocationOnScreen(origin)
                        val camera = checkNotNull(activity.pages.camera)
                        point = origin[0] + camera.screenX(x, FIXTURE_WIDTH.toFloat()) to
                            origin[1] + camera.screenY(page, y, FIXTURE_WIDTH.toFloat())
                    }
                    return point
                }
                val (x, y) = screen(0, word.centerX(), word.centerY())
                longPress(x, y)
                await({ "selection ${activity.pages.selection}" }) { activity.pages.selection != null }
                val selected = readSelection(activity)
                check(selected.ocr && selected.page == 1 && selected.text == "Primeira") { "OCR selection $selected" }
                val marked = RectF(selected.rectangles.single())
                check(abs(marked.left - word.left) < 0.01f && abs(marked.top - word.top) < 0.01f &&
                    abs(marked.right - word.right) < 0.01f && abs(marked.bottom - word.bottom) < 0.01f) {
                    "OCR bounds $marked, expected $word"
                }
                await { activity.selectionBar.visibility == View.VISIBLE && activity.selectionBar.translationY == 0f }
                assertHighlight(activity, selected, marked)
                val (_, _, width, height) = geometry(activity)
                pinch(x, y, width, widening = true)
                assertZoom(activity, 4f)
                check(readSelection(activity) == selected) { "The OCR selection changed with the zoom" }
                assertHighlight(activity, selected, marked)
                val origin = IntArray(2)
                runOnMainSync { activity.pages.getLocationOnScreen(origin) }
                pinch(origin[0] + width * 0.5f, origin[1] + height * 0.5f, width, widening = false)
                assertZoom(activity, 1f)
                copySelection(activity, "Primeira")
                await { activity.pages.selection == null }

                // Page 2 is not recognized yet: no selection, until its JSON is saved.
                val (x2, y2) = screen(1, word.centerX(), word.centerY())
                check(y2 < origin[1] + height - 40) { "Page 2 is off the screen at $y2" }
                longPress(x2, y2)
                SystemClock.sleep(500)
                check(readSelectionOrNull(activity) == null) { "Page 2 selected before its OCR" }
                File(ocr, com.pagepace.reader.ocr.OcrPages.pageName(1)).writeText(pageJson(1, "Segunda"))
                longPress(x2, y2)
                await({ "selection ${activity.pages.selection}" }) { activity.pages.selection != null }
                val second = readSelection(activity)
                check(second.ocr && second.page == 2 && second.text == "Segunda") { "Page 2 selection $second" }
                runOnMainSync { activity.pages.clearSelection() }

                // Destacar saves the recognized word like a word of a text page.
                val moved = screenOf(activity, selected, marked)
                longPress(moved.centerX(), moved.centerY())
                await { activity.pages.selection == selected && activity.selectionBar.translationY == 0f }
                tapChild(activity.selectionBar, 0)
                await { activity.picker.visibility == View.VISIBLE && activity.picker.translationY == 0f }
                runOnMainSync {
                    val styles = activity.picker.getChildAt(1) as android.view.ViewGroup
                    val colors = activity.picker.getChildAt(2) as android.view.ViewGroup
                    styles.getChildAt(2).performClick()
                    colors.getChildAt(2).performClick()
                }
                tapChild(activity.picker, 3)
                await { annotations.size == 1 && activity.pages.selection == null }
                val highlight = annotations[0]
                check(highlight.getString(PdfViewerActivity.RESULT_TEXT) == "Primeira" &&
                    highlight.getInt(PdfViewerActivity.RESULT_PAGE) == 1 &&
                    highlight.getString(PdfViewerActivity.RESULT_BOOK_ID) == BOOK_ID) { "Highlight $highlight" }
                assertMark(activity, screenOf(activity, selected, marked)) { Color.green(it) - Color.blue(it) > 25 }
                saved = """[{"id":"o1","page":0,"rects":[${shareOf(marked, FIXTURE_WIDTH, file)}],"style":"marker",""" +
                    """"color":"green","note":false,"createdAt":$CREATED,"updatedAt":$CREATED,"quote":"Primeira"}]"""
            } finally {
                runOnMainSync { activity.finish() }
            }

            // Reopened, the mark sits on the word, also at 4x.
            val reopened = launch(path, annotations = saved)
            try {
                await { reopened.pages.visiblePagesSharp && reopened.pages.renderingIdle }
                SystemClock.sleep(SETTLE_MS)
                val edge = PdfSelection.Edge(0, android.graphics.Point(), false)
                val probe = PdfSelection(1, FIXTURE_WIDTH, 842, "", listOf(word), edge, edge)
                val bounds = screenOf(reopened, probe, word)
                assertMark(reopened, bounds) { Color.green(it) - Color.blue(it) > 25 }
                val (_, _, width, _) = geometry(reopened)
                pinch(bounds.centerX(), bounds.centerY(), width, widening = true)
                assertZoom(reopened, 4f)
                await { reopened.pages.visiblePagesSharp && reopened.pages.renderingIdle }
                assertMark(reopened, screenOf(reopened, probe, word)) { Color.green(it) - Color.blue(it) > 25 }
            } finally {
                runOnMainSync { reopened.finish() }
            }
            return listOf("ocr=select,copy,4x", "pending=none-until-saved", "highlight=saved,reopened,4x")
        } finally {
            receiverThread.quitSafely()
            file.delete()
            ocr.deleteRecursively()
        }
    }

    private fun readSelectionOrNull(activity: PdfViewerActivity): PdfSelection? {
        var current: PdfSelection? = null
        runOnMainSync { current = activity.pages.selection }
        return current
    }

    /** Pages with no text at all, like a scan: only a grey frame is drawn. */
    private fun writeScannedPdf(file: File, count: Int) {
        val document = PdfDocument()
        try {
            val paint = Paint().apply {
                style = Paint.Style.STROKE
                color = Color.LTGRAY
            }
            for (number in 1..count) {
                val page = document.startPage(PdfDocument.PageInfo.Builder(FIXTURE_WIDTH, 842, number).create())
                page.canvas.drawRect(20f, 20f, FIXTURE_WIDTH - 20f, 822f, paint)
                document.finishPage(page)
            }
            file.outputStream().use(document::writeTo)
        } finally {
            document.close()
        }
    }

    /** The word's rectangle as shares of the first page, for a mark sent by the web app. */
    private fun shareOf(bounds: RectF, pageWidth: Int, file: File): String {
        val height = PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { pdf ->
            pdf.openPage(0).use { it.height }
        }
        val width = pageWidth.toFloat()
        return listOf(bounds.left / width, bounds.top / height, bounds.right / width, bounds.bottom / height)
            .joinToString(",") { String.format(Locale.ROOT, "%.5f", it) }
    }

    /** Most pixels of [screen] pass [tinted]: the mark is drawn there. */
    private fun assertMark(activity: PdfViewerActivity, screen: RectF, tinted: (Int) -> Boolean) {
        SystemClock.sleep(80)
        val screenshot = capturePixels()
        try {
            var hits = 0
            var total = 0
            for (py in screen.top.toInt().coerceAtLeast(0) until screen.bottom.toInt().coerceAtMost(screenshot.height)) {
                for (px in screen.left.toInt().coerceAtLeast(0) until screen.right.toInt().coerceAtMost(screenshot.width)) {
                    if (tinted(screenshot.getPixel(px, py))) hits++
                    total++
                }
            }
            check(total > 0 && hits * 2 > total) { "No mark at $screen in ${activity.pages.markList}: $hits/$total" }
        } finally {
            screenshot.recycle()
        }
    }

    private fun readSelection(activity: PdfViewerActivity): PdfSelection {
        var current: PdfSelection? = null
        runOnMainSync { current = activity.pages.selection }
        return checkNotNull(current) { "No selection" }
    }

    private fun screenOf(activity: PdfViewerActivity, current: PdfSelection, bounds: RectF): RectF {
        val origin = IntArray(2)
        val result = RectF()
        runOnMainSync {
            activity.pages.getLocationOnScreen(origin)
            result.set(activity.pages.screenBounds(current, bounds))
        }
        result.offset(origin[0].toFloat(), origin[1].toFloat())
        return result
    }

    /** TELAS-leitor-pdf §2: the bar does not cover the selection. */
    private fun assertBarClear(activity: PdfViewerActivity, current: PdfSelection) {
        val bounds = RectF(current.rectangles.first())
        current.rectangles.forEach { bounds.union(it) }
        val selection = screenOf(activity, current, bounds)
        val bar = IntArray(2)
        runOnMainSync { activity.selectionBar.getLocationOnScreen(bar) }
        check(selection.bottom <= bar[1]) { "The bar at ${bar[1]} covers the selection $selection" }
    }

    private fun assertHighlight(activity: PdfViewerActivity, current: PdfSelection, bounds: RectF) {
        val screen = screenOf(activity, current, bounds)
        SystemClock.sleep(80)
        val screenshot = capturePixels()
        try {
            var tinted = 0
            var total = 0
            for (py in screen.top.toInt().coerceAtLeast(0) until screen.bottom.toInt().coerceAtMost(screenshot.height)) {
                for (px in screen.left.toInt().coerceAtLeast(0) until screen.right.toInt().coerceAtMost(screenshot.width)) {
                    val pixel = screenshot.getPixel(px, py)
                    if (Color.blue(pixel) - Color.red(pixel) > 40) tinted++
                    total++
                }
            }
            check(total > 0 && tinted * 2 > total) { "Wrong on-screen highlight at $screen: $tinted/$total tinted" }
        } finally {
            screenshot.recycle()
        }
    }

    private fun capturePixels(): Bitmap {
        val screenshot = checkNotNull(uiAutomation.takeScreenshot())
        if (screenshot.config != Bitmap.Config.HARDWARE) return screenshot
        return checkNotNull(screenshot.copy(Bitmap.Config.ARGB_8888, false)).also { screenshot.recycle() }
    }

    /** Taps the system's own Copy action and checks the clipboard. */
    private fun copySelection(activity: PdfViewerActivity, expected: String) {
        uiAutomation.serviceInfo = uiAutomation.serviceInfo.apply {
            flags = flags or AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
        }
        val label = targetContext.getString(android.R.string.copy)
        val deadline = SystemClock.uptimeMillis() + 4_000
        do {
            val roots = uiAutomation.windows.mapNotNull { it.root }
            val node = roots.asSequence().flatMap { it.findAccessibilityNodeInfosByText(label).asSequence() }
                .firstOrNull { it.text?.toString() == label || it.contentDescription?.toString() == label }
            if (node?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) {
                await {
                    val clipboard = activity.getSystemService(ClipboardManager::class.java)
                    clipboard.primaryClip?.getItemAt(0)?.text?.toString() == expected
                }
                return
            }
            SystemClock.sleep(50)
        } while (SystemClock.uptimeMillis() < deadline)
        error("The native Copy action was not available")
    }

    private fun longPress(x: Float, y: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, y)
        SystemClock.sleep(ViewConfiguration.getLongPressTimeout() + 150L)
        inject(down, MotionEvent.ACTION_UP, x, y)
    }

    private fun tap(x: Float, y: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, y)
        SystemClock.sleep(40)
        inject(down, MotionEvent.ACTION_UP, x, y)
    }

    /** Recreating the activity (rotation, process restore) keeps page and zoom. */
    /**
     * `-e file <name> -e passage "page,left,top,right,bottom"`: the underline lines of one
     * passage box on a private copy, read without any screen (M3-T05 review).
     */
    private fun passageProbe(file: File, values: String): String {
        val boxes = PdfMarks.passageBoxes(values.split(",").map { it.trim().toFloat() }.toFloatArray())
        // URL-encoded, so that spaces and accents pass through `adb shell`.
        val edgeStart = arguments.getString("start")?.let { java.net.URLDecoder.decode(it, "UTF-8") }
        val edgeEnd = arguments.getString("end")?.let { java.net.URLDecoder.decode(it, "UTF-8") }
        if (boxes.size > 1 || edgeStart != null || edgeEnd != null) {
            // REV-X03: `-e start` and `-e end` are the edge words of a split passage.
            ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
                PdfRenderer(descriptor).use { pdf ->
                    val whole = passageShares(pdf, boxes, null, null)
                    val cut = passageShares(pdf, boxes, edgeStart, edgeEnd)
                    fun describe(lines: List<Pair<Int, List<Share>>>) = lines.joinToString(";") { (page, shares) ->
                        "p$page:" + shares.joinToString("|") { s ->
                            String.format(Locale.ROOT, "%.3f,%.3f,%.3f,%.3f", s.left, s.top, s.right, s.bottom)
                        }
                    }
                    return "PASS whole=${whole.sumOf { it.second.size }} cut=${cut.sumOf { it.second.size }} " +
                        "wholeLines=${describe(whole)} cutLines=${describe(cut)}"
                }
            }
        }
        val box = boxes.single()
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
            PdfRenderer(descriptor).use { pdf ->
                pdf.openPage(box.page).use { page ->
                    val lines = passageTextLines(page, box)
                    val chosen = passageUnderlines(page, box)
                    val rows = PdfMarks.passageRows(box, lines)
                    val baselines = if (Build.VERSION.SDK_INT >= 35) page.rowBaselines(rows).toList() else emptyList()
                    return "PASS lines=${chosen.size / 4} chosen=${chosen.toList()} rows=${rows.toList()} " +
                        "baselines=$baselines"
                }
            }
        }
    }

    /**
     * `-e file <name> -e page <n> -e search <url-encoded text>`: what the page text search finds
     * (REV-X03), and the page text around it, to see why an edge of a split passage is missed.
     */
    private fun searchProbe(encoded: String): String {
        val query = java.net.URLDecoder.decode(encoded, "UTF-8")
        val page = requireNotNull(arguments.getString("page")).toInt()
        val file = File(folder, requireNotNull(arguments.getString("file")))
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
            PdfRenderer(descriptor).use { pdf ->
                pdf.openPage(page).use { open ->
                    if (Build.VERSION.SDK_INT < 35) return "PASS sdk<35"
                    val found = open.searchText(query).joinToString(";") { match ->
                        "${match.textStartIndex}:" + match.bounds.joinToString("|") { "${it.left},${it.top},${it.right},${it.bottom}" }
                    }
                    val text = open.textContents.joinToString("\n") { it.text }
                    val words = query.split(" ").filter { it.isNotEmpty() }
                    val at = words.lastOrNull()?.let { text.indexOf(it) } ?: -1
                    val near = if (at >= 0) text.substring(maxOf(0, at - 120), minOf(text.length, at + 60)) else "(last word not in text)"
                    return "PASS found=[$found] near=<<$near>>"
                }
            }
        }
    }

    /**
     * Visual check (REV-X02): opens `file` at [page] with the marks of the JSON file named by
     * `marks` (a path the viewer can read, such as /data/local/tmp) and keeps it on the screen
     * for `seconds` (20 by default), for a screenshot. Optional `passage` as in the probe.
     */
    private fun show(page: Int): String {
        val name = requireNotNull(arguments.getString("file"))
        val marks = arguments.getString("marks")?.let { File(it).readText() }
        val passage = arguments.getString("passage")?.split(",")?.map { it.trim().toFloat() }?.toFloatArray()
        shell("am start -W -n ${targetContext.packageName}/com.pagepace.reader.MainActivity")
        val activity = launch("${PdfFiles.DIRECTORY}/$name", annotations = marks, start = page to 0f, passage = passage)
        await { activity.pages.visiblePagesSharp }
        SystemClock.sleep((arguments.getString("seconds")?.toLong() ?: 20L) * 1000L)
        activity.finish()
        return "PASS shown page=$page"
    }

    private fun lifecycle(path: String): String {
        val activity = launch(path)
        await { activity.pages.visiblePagesSharp }
        val (x, y) = geometry(activity)
        // Let the window transition from the previous viewer end before tapping.
        SystemClock.sleep(SETTLE_MS)
        doubleTap(x, y)
        assertZoom(activity, 2f)
        var page = 0
        var offset = 0f
        runOnMainSync {
            activity.pages.showPage(minOf(2, activity.pages.pageCount - 1))
            page = activity.pages.camera?.currentPage() ?: -1
            offset = activity.pages.offsetY
        }
        val monitor = addMonitor(PdfViewerActivity::class.java.name, null, false)
        runOnMainSync { activity.recreate() }
        val recreated = waitForMonitorWithTimeout(monitor, 5_000) as? PdfViewerActivity
            ?: error("The viewer was not recreated")
        removeMonitor(monitor)
        try {
            await { recreated.pages.visiblePagesSharp }
            runOnMainSync {
                check(recreated !== activity)
                check(abs(recreated.pages.zoom - 2f) < 0.001f) { "zoom ${recreated.pages.zoom}" }
                check(abs(recreated.pages.offsetY - offset) < 0.001f) { "offset ${recreated.pages.offsetY} != $offset" }
                check(recreated.pages.camera?.currentPage() == page)
            }
        } finally {
            runOnMainSync { recreated.finish() }
        }
        return "recreate=ok"
    }

    private fun failures(damaged: File): String {
        val broken = launch("${PdfFiles.DIRECTORY}/${damaged.name}")
        await { broken.failure.visibility == View.VISIBLE }
        runOnMainSync { broken.finish() }
        val outside = launch("../shared_prefs/x.pdf", waitForWindow = false)
        await { outside.isFinishing || outside.isDestroyed }
        return "damaged=error outside=refused"
    }

    private fun launch(
        path: String,
        waitForWindow: Boolean = true,
        receiver: ResultReceiver? = null,
        annotations: String? = null,
        focus: String? = null,
        start: Pair<Int, Float>? = null,
        passage: FloatArray? = null,
    ): PdfViewerActivity {
        val intent = PdfViewerActivity.intent(targetContext, path)
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
            .putExtra(PdfViewerActivity.EXTRA_BACK, "back")
            .putExtra(PdfViewerActivity.EXTRA_PAGE, "page")
            .putExtra(PdfViewerActivity.EXTRA_PAGE_ERROR, "error")
            .putExtra(PdfViewerActivity.EXTRA_RETRY, "retry")
            .putExtra(PdfViewerActivity.EXTRA_HIGHLIGHT, "highlight")
            .putExtra(PdfViewerActivity.EXTRA_NOTE, "note")
            .putExtra(PdfViewerActivity.EXTRA_DYNAMIC, "dynamic")
            .putExtra(PdfViewerActivity.EXTRA_SELECTION, Color.rgb(0x6c, 0xb6, 0xff))
            .putExtra(PdfViewerActivity.EXTRA_BOOK_ID, BOOK_ID)
            .putExtra(PdfViewerActivity.EXTRA_MARKING_LABELS, Bundle().apply {
                for (key in listOf(
                    "close", "cancel", "underline", "half", "marker", "color", "apply", "marking", "newNote", "saveNote",
                    "more", "menuDynamic", "highlights", "edit", "delete", "undo", "done", "noteDeleted",
                    "highlightDeleted", "created", "edited", "highlighted", "autosaved",
                )) {
                    putString(key, key)
                }
            })
            .putExtra(PdfViewerActivity.EXTRA_MARKING_COLORS, Bundle().apply {
                putInt("amber", Color.rgb(0xff, 0xb0, 0x00))
                putInt("hot1", Color.rgb(0xff, 0xc4, 0x00))
                putInt("hot2", Color.rgb(0xff, 0x6a, 0x00))
                putInt("onAmber", Color.rgb(0x1e, 0x20, 0x23))
                putInt("scrim", Color.argb(0x52, 0x2f, 0x33, 0x38))
                putInt("danger", Color.rgb(0xc2, 0x3b, 0x22))
                putInt("toastBg", Color.rgb(0x1e, 0x20, 0x23))
                putInt("toastInk", Color.rgb(0xf7, 0xf6, 0xf2))
                putInt("yellow", Color.rgb(0xff, 0xd8, 0x4d))
                putInt("orange", Color.rgb(0xff, 0x9f, 0x43))
                putInt("green", Color.rgb(0x7b, 0xd8, 0x8f))
                putInt("blue", Color.rgb(0x6c, 0xb6, 0xff))
                putInt("pink", Color.rgb(0xff, 0x8f, 0xb3))
            })
        if (annotations != null) intent.putExtra(PdfViewerActivity.EXTRA_ANNOTATIONS, annotations)
        if (receiver != null) intent.putExtra(PdfViewerActivity.EXTRA_RECEIVER, receiver)
        if (focus != null) intent.putExtra(PdfViewerActivity.EXTRA_FOCUS_ID, focus)
        if (passage != null) intent.putExtra(PdfViewerActivity.EXTRA_PASSAGE, passage)
        if (start != null) {
            intent.putExtra(PdfViewerActivity.EXTRA_START_PAGE, start.first)
                .putExtra(PdfViewerActivity.EXTRA_START_OFFSET, start.second)
        }
        val monitor = addMonitor(PdfViewerActivity::class.java.name, null, false)
        targetContext.startActivity(intent)
        val activity = waitForMonitorWithTimeout(monitor, 10_000) as? PdfViewerActivity
            ?: error("Could not start the viewer")
        removeMonitor(monitor)
        if (waitForWindow) {
            await {
                activity.hasWindowFocus() &&
                    (activity.pages.width > 0 && activity.pages.pageCount > 0 || activity.failure.visibility == View.VISIBLE)
            }
        }
        return activity
    }

    private data class Geometry(val x: Float, val y: Float, val width: Int, val height: Int)

    private fun geometry(activity: PdfViewerActivity): Geometry {
        val origin = IntArray(2)
        var width = 0
        var height = 0
        runOnMainSync {
            activity.pages.getLocationOnScreen(origin)
            width = activity.pages.width
            height = activity.pages.height
        }
        return Geometry(origin[0] + width * 0.5f, origin[1] + height * 0.55f, width, height)
    }

    private fun frameSummary(times: List<Long>): String {
        if (times.isEmpty()) return "frames=0"
        val p95 = times[(times.size * 95 + 99) / 100 - 1] / 1_000_000.0
        return "frames=${times.size} p95Ms=${"%.1f".format(Locale.ROOT, p95)} worstMs=${"%.1f".format(Locale.ROOT, times.last() / 1_000_000.0)} " +
            "framesOver50Ms=${times.count { it > 50_000_000 }}"
    }

    /** Memory after collecting the images that left the screen. */
    private fun restingPss(): Long {
        Runtime.getRuntime().gc()
        SystemClock.sleep(300)
        return Debug.getPss()
    }

    /**
     * A PDF with real words in the standard Helvetica font. Pages drawn by [PdfDocument]
     * place each glyph on its own, so a long press there selects a single letter.
     */
    private fun writeTextPdf(file: File, count: Int) {
        val objects = mutableListOf("<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        val kids = mutableListOf<String>()
        for (number in 1..count) {
            val lines = (0 until 18).joinToString(" ") { line ->
                "1 0 0 1 60 ${842 - TEXT_TOP.toInt() - line * TEXT_LEADING.toInt()} Tm (Page $number line $line) Tj"
            }
            val stream = "BT /F1 28 Tf $lines ET"
            objects += "<< /Length ${stream.length} >>\nstream\n$stream\nendstream"
            objects += "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 $FIXTURE_WIDTH 842] " +
                "/Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.size} 0 R >>"
            kids += "${objects.size} 0 R"
        }
        objects[1] = "<< /Type /Pages /Kids [${kids.joinToString(" ")}] /Count $count >>"
        val out = StringBuilder("%PDF-1.4\n")
        val offsets = objects.mapIndexed { index, body ->
            out.length.also { out.append("${index + 1} 0 obj\n$body\nendobj\n") }
        }
        val xref = out.length
        out.append("xref\n0 ${objects.size + 1}\n0000000000 65535 f \n")
        offsets.forEach { out.append("%010d 00000 n \n".format(Locale.ROOT, it)) }
        out.append("trailer\n<< /Size ${objects.size + 1} /Root 1 0 R >>\nstartxref\n$xref\n%%EOF\n")
        file.writeText(out.toString(), Charsets.US_ASCII)
    }

    private fun writeFixture(file: File, count: Int) {
        val document = PdfDocument()
        try {
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 28f }
            for (number in 1..count) {
                val page = document.startPage(PdfDocument.PageInfo.Builder(595, 842, number).create())
                for (line in 0 until 30) page.canvas.drawText("Page $number line $line", 60f, 80f + line * 24f, paint)
                document.finishPage(page)
            }
            file.outputStream().use(document::writeTo)
        } finally {
            document.close()
        }
    }

    private fun assertZoom(activity: PdfViewerActivity, expected: Float) {
        SystemClock.sleep(160)
        var actual = Float.NaN
        runOnMainSync { actual = activity.pages.zoom }
        check(abs(expected - actual) < 0.001f) { "Expected zoom $expected after release, got $actual" }
    }

    private fun await(describe: () -> String = { "" }, condition: () -> Boolean) {
        val deadline = SystemClock.uptimeMillis() + 15_000
        do {
            var ready = false
            runOnMainSync { ready = condition() }
            if (ready) return
            SystemClock.sleep(20)
        } while (SystemClock.uptimeMillis() < deadline)
        var state = ""
        runOnMainSync { state = describe() }
        error("Timed out waiting for the viewer $state")
    }

    private fun shell(command: String) =
        ParcelFileDescriptor.AutoCloseInputStream(uiAutomation.executeShellCommand(command))
            .bufferedReader().use { it.readText() }

    private fun doubleTap(x: Float, y: Float) {
        repeat(2) {
            val down = SystemClock.uptimeMillis()
            inject(down, MotionEvent.ACTION_DOWN, x, y)
            SystemClock.sleep(42)
            inject(down, MotionEvent.ACTION_UP, x, y)
            SystemClock.sleep(65)
        }
    }

    private fun drag(x: Float, fromY: Float, toY: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, fromY)
        for (step in 1..10) {
            SystemClock.sleep(30)
            inject(down, MotionEvent.ACTION_MOVE, x, fromY + (toY - fromY) * step / 10)
        }
        SystemClock.sleep(120)
        inject(down, MotionEvent.ACTION_UP, x, toY)
    }

    private fun fling(x: Float, fromY: Float, toY: Float) {
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x, fromY)
        for (step in 1..6) {
            SystemClock.sleep(8)
            inject(down, MotionEvent.ACTION_MOVE, x, fromY + (toY - fromY) * step / 6)
        }
        inject(down, MotionEvent.ACTION_UP, x, toY)
    }

    private fun pinch(x: Float, y: Float, width: Int, widening: Boolean): Long {
        val spans = floatArrayOf(0.10f, 0.17f, 0.24f, 0.33f, 0.48f, 0.62f, 0.78f, 0.92f)
        if (!widening) spans.reverse()
        val down = SystemClock.uptimeMillis()
        inject(down, MotionEvent.ACTION_DOWN, x - width * spans.first() / 2, y)
        for ((index, span) in spans.withIndex()) {
            val half = width * span / 2
            val action = if (index == 0) MotionEvent.ACTION_POINTER_DOWN or
                (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT) else MotionEvent.ACTION_MOVE
            inject(down, action, x - half, y, x + half)
            if (index < spans.lastIndex) SystemClock.sleep(12)
        }
        val half = width * spans.last() / 2
        inject(down, MotionEvent.ACTION_POINTER_UP or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), x - half, y, x + half)
        inject(down, MotionEvent.ACTION_UP, x - half, y)
        return SystemClock.uptimeMillis() - down
    }

    private fun inject(down: Long, action: Int, x: Float, y: Float, otherX: Float? = null) {
        val positions = if (otherX == null) floatArrayOf(x) else floatArrayOf(x, otherX)
        val event = MotionEvent.obtain(
            down, SystemClock.uptimeMillis(), action, positions.size,
            Array(positions.size) { index ->
                MotionEvent.PointerProperties().apply {
                    id = index
                    toolType = MotionEvent.TOOL_TYPE_FINGER
                }
            },
            Array(positions.size) { index ->
                MotionEvent.PointerCoords().apply {
                    this.x = positions[index]
                    this.y = y
                    pressure = 1f
                    size = 1f
                }
            },
            0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0,
        )
        try {
            check(uiAutomation.injectInputEvent(event, false)) { "Could not dispatch gesture" }
        } finally {
            event.recycle()
        }
    }

    private companion object {
        const val PAGES = 12
        const val FIXTURE_WIDTH = 595
        const val TEXT_TOP = 120f
        const val TEXT_LEADING = 40f
        const val SETTLE_MS = 800L
        const val CREATED = 1_797_084_000_000L
        val BOOK_ID = "ab".repeat(32)
    }
}
