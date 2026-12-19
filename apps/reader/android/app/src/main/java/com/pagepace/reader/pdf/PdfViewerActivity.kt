package com.pagepace.reader.pdf

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RenderEffect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.ResultReceiver
import android.os.SystemClock
import android.util.Log
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.DecelerateInterpolator
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.pagepace.reader.R
import com.pagepace.reader.ocr.OcrPages
import org.json.JSONArray
import org.json.JSONException
import java.text.NumberFormat
import java.util.Locale
import java.util.UUID

/**
 * Standard reading: the original PDF in a process of its own (A-088), opened from the
 * library. Colours and texts come from the web app (tokens.css and TEXTOS.md). With a
 * text selection, the selection bar sends the chosen action and the selection back to the
 * web app through the plugin's receiver (M3-T02). Destacar opens the highlight picker and
 * Nota the note dialog; the new highlight or note is drawn at once and handed to the web
 * app, which saves it (M3-T03). The saved ones come with the intent. A tap on a mark opens
 * the passage balloon (see, edit, delete with Desfazer); ⋮ offers Ler em dinâmico daqui and
 * Destaques; the reading position goes back to the app when the screen leaves (M3-T04).
 */
class PdfViewerActivity : ComponentActivity(), PdfPagesView.Listener {
    internal lateinit var pages: PdfPagesView
        private set
    internal lateinit var bar: LinearLayout
        private set
    private lateinit var statusStrip: View
    /** Progress of the batch OCR at the foot, with Parar and Continuar (M4-T03). */
    internal lateinit var ocrStrip: PdfOcrStrip
        private set
    internal lateinit var pageField: EditText
        private set
    internal lateinit var pageTotal: TextView
        private set
    internal lateinit var failure: LinearLayout
        private set
    internal lateinit var selectionBar: LinearLayout
        private set
    /** The highlight picker that takes the place of the selection bar (TELAS-leitor-pdf §2). */
    internal lateinit var picker: LinearLayout
        private set
    private lateinit var pickerControls: MarkingControls
    /** Scrim and note dialog over the page; gone while no note is being written. */
    internal lateinit var noteOverlay: FrameLayout
        private set
    internal var noteField: EditText? = null
        private set
    internal var noteSave: TextView? = null
        private set
    private var noteSelection: PdfSelection? = null
    private var pickerShown = false
    private val choice = MarkingChoice()
    private lateinit var marking: MarkingTheme
    private lateinit var markingLabels: MarkingLabels
    private var bookId = ""
    // Marks saved while this screen is open, kept when the activity is recreated.
    private val sessionMarks = ArrayList<PdfMark>()
    private lateinit var labels: Labels
    private lateinit var extra: ExtraLabels
    private lateinit var palette: Colors
    private lateinit var root: FrameLayout
    internal lateinit var moreButton: ImageButton
        private set
    /** The ⋮ menu while it is open (TELAS-leitor-pdf §1). */
    internal var menu: PopupWindow? = null
        private set
    /** The passage balloon over the page (TELAS-leitor-pdf §3); gone while closed. */
    internal lateinit var balloon: FrameLayout
        private set
    /** The "… excluído · Desfazer" notice while it shows (DESIGN §7). */
    internal var toast: View? = null
        private set
    private var danger = 0
    private var toastBg = 0
    private var toastInk = 0
    private var topInset = 0
    private var dynamicAvailable = false
    private var locale: Locale = Locale.getDefault()
    // Deleted in this screen, kept when the activity is recreated; the last one waits for Desfazer.
    private val deletedIds = LinkedHashSet<String>()
    private var pendingDelete: PdfMark? = null
    private val commitDelete = Runnable { commitPendingDelete() }
    // The note being edited from the balloon, with its own style and colour.
    private var editing: PdfMark? = null
    private var editChoice: MarkingChoice? = null
    private var barShown = true
    private var selectionBarShown = false
    private var bottomInset = 0
    private val density get() = resources.displayMetrics.density
    private val receiver get() = intent.getParcelableExtraCompat(EXTRA_RECEIVER)

    // With a selection, Back ends the selection instead of leaving the book.
    private val endSelection = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = pages.clearSelection()
    }

    // With the note dialog open, Back closes it: a new note is dropped, an edit is kept.
    private val closeNote = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = finishNote()
    }

    // With the balloon open, Back closes it.
    private val closeBalloon = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = hideBalloon()
    }

    private data class Labels(
        val back: String,
        val page: String,
        val pageError: String,
        val retry: String,
        val highlight: String,
        val note: String,
        val dynamic: String,
    )
    private data class ExtraLabels(
        val more: String,
        val menuDynamic: String,
        val highlights: String,
        val edit: String,
        val delete: String,
        val undo: String,
        val done: String,
        val noteDeleted: String,
        val highlightDeleted: String,
        val created: String,
        val edited: String,
        val highlighted: String,
        val autosaved: String,
    )
    private data class Colors(
        val bg: Int,
        val ink: Int,
        val ink2: Int,
        val card: Int,
        val line: Int,
        val selection: Int,
        val dark: Boolean,
    )

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val file = PdfFiles.privateCopy(filesDir, intent.getStringExtra(EXTRA_PATH))
        if (file == null || !file.isFile) {
            finish()
            return
        }
        labels = Labels(
            intent.getStringExtra(EXTRA_BACK).orEmpty(),
            intent.getStringExtra(EXTRA_PAGE).orEmpty(),
            intent.getStringExtra(EXTRA_PAGE_ERROR).orEmpty(),
            intent.getStringExtra(EXTRA_RETRY).orEmpty(),
            intent.getStringExtra(EXTRA_HIGHLIGHT).orEmpty(),
            intent.getStringExtra(EXTRA_NOTE).orEmpty(),
            intent.getStringExtra(EXTRA_DYNAMIC).orEmpty(),
        )
        palette = Colors(
            intent.getIntExtra(EXTRA_BG, getColor(R.color.pagepace_pdf_paper)),
            intent.getIntExtra(EXTRA_INK, getColor(R.color.pagepace_pdf_ink)),
            intent.getIntExtra(EXTRA_INK2, getColor(R.color.pagepace_pdf_ink)),
            intent.getIntExtra(EXTRA_CARD, getColor(R.color.pagepace_pdf_paper)),
            intent.getIntExtra(EXTRA_LINE, getColor(R.color.pagepace_pdf_ink)),
            intent.getIntExtra(EXTRA_SELECTION, getColor(R.color.pagepace_pdf_ink)),
            intent.getBooleanExtra(EXTRA_DARK, false),
        )
        bookId = intent.getStringExtra(EXTRA_BOOK_ID).orEmpty()
        val extraLabels = intent.getBundleExtra(EXTRA_MARKING_LABELS) ?: Bundle()
        fun label(key: String) = extraLabels.getString(key).orEmpty()
        markingLabels = MarkingLabels(
            labels.highlight, label("close"), label("cancel"), label("underline"), label("half"),
            label("marker"), label("none"), label("color"), label("apply"), label("marking"), label("newNote"),
            label("saveNote"), labels.note,
        )
        extra = ExtraLabels(
            label("more"), label("menuDynamic"), label("highlights"), label("edit"), label("delete"),
            label("undo"), label("done"), label("noteDeleted"), label("highlightDeleted"), label("created"),
            label("edited"), label("highlighted"), label("autosaved"),
        )
        dynamicAvailable = intent.getBooleanExtra(EXTRA_DYNAMIC_AVAILABLE, false)
        locale = intent.getStringExtra(EXTRA_LOCALE)?.let(Locale::forLanguageTag) ?: Locale.getDefault()
        val extraColors = intent.getBundleExtra(EXTRA_MARKING_COLORS) ?: Bundle()
        fun color(key: String, fallback: Int) = if (extraColors.containsKey(key)) extraColors.getInt(key) else fallback
        val ink = getColor(R.color.pagepace_pdf_ink)
        marking = MarkingTheme(
            palette.bg, palette.ink, palette.ink2, palette.card, palette.line,
            color("amber", ink), color("hot1", ink), color("hot2", ink), color("onAmber", ink),
            color("scrim", 0x52000000),
            PdfMarks.COLORS.filter { extraColors.containsKey(it) }.associateWith { extraColors.getInt(it) },
        )
        danger = color("danger", ink)
        toastBg = color("toastBg", ink)
        toastInk = color("toastInk", palette.bg)
        enableEdgeToEdge()
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !palette.dark
            isAppearanceLightNavigationBars = !palette.dark
        }

        pages = PdfPagesView(
            this, getColor(R.color.pagepace_pdf_paper), getColor(R.color.pagepace_pdf_ink),
            palette.selection, labels.retry, labels.pageError, this,
        )
        pages.markColors = marking.marks
        // Scanned pages are selected through their saved OCR words (M4-T04).
        pages.ocrDir = OcrPages.bookDir(filesDir, bookId)
        val saved = readMarks(intent.getStringExtra(EXTRA_ANNOTATIONS))
        state?.getString(STATE_MARKS)?.let { sessionMarks += readMarks(it) }
        state?.getStringArrayList(STATE_DELETED)?.let { deletedIds += it }
        pages.setMarks(
            (saved.filter { mark -> sessionMarks.none { it.id == mark.id } } + sessionMarks).filter { it.id !in deletedIds },
        )
        bar = topBar()
        selectionBar = selectionBar()
        picker = picker()
        noteOverlay = FrameLayout(this).apply {
            visibility = View.GONE
            setBackgroundColor(marking.scrim)
            // The scrim keeps touches from reaching the page under the dialog.
            isClickable = true
        }
        statusStrip = View(this).apply { setBackgroundColor(palette.bg) }
        ocrStrip = PdfOcrStrip(
            this, bookId,
            PdfOcrStrip.Labels(
                label("ocrTitle"), label("ocrBody"), label("ocrStopped"), label("ocrStoppedBody"),
                label("ocrStop"), label("ocrResume"),
            ),
            PdfOcrStrip.Colors(palette.card, palette.ink, palette.ink2, palette.line, marking.amber),
        )
        balloon = FrameLayout(this).apply {
            visibility = View.GONE
            // Frame 26: the page dims behind the balloon.
            setBackgroundColor(marking.scrim)
            // A tap outside the balloon closes it.
            isClickable = true
            setOnClickListener { hideBalloon() }
        }
        failure = documentFailure(file)
        root = FrameLayout(this).apply {
            setBackgroundColor(palette.bg)
            addView(pages)
            addView(failure, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER,
            ))
            addView(bar, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(BAR_HEIGHT)))
            // Under the selection bar and the picker, which cover it while they are up.
            addView(ocrStrip, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM,
            ))
            addView(selectionBar, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(SELECTION_BAR_HEIGHT), Gravity.BOTTOM,
            ))
            addView(picker, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(PICKER_HEIGHT), Gravity.BOTTOM,
            ))
            addView(statusStrip, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0))
            addView(balloon, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT,
            ))
            addView(noteOverlay, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT,
            ))
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val system = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            statusStrip.layoutParams = (statusStrip.layoutParams as FrameLayout.LayoutParams).apply {
                height = system.top
            }
            bar.layoutParams = (bar.layoutParams as FrameLayout.LayoutParams).apply { topMargin = system.top }
            topInset = system.top
            bar.setPadding(system.left + dp(8), 0, system.right + dp(8), 0)
            pages.layoutParams = (pages.layoutParams as FrameLayout.LayoutParams).apply {
                leftMargin = system.left
                rightMargin = system.right
            }
            pages.setTopPadding((system.top + dp(BAR_HEIGHT)).toFloat())
            bottomInset = system.bottom
            ocrStrip.layoutParams = (ocrStrip.layoutParams as FrameLayout.LayoutParams).apply {
                leftMargin = system.left + dp(16)
                rightMargin = system.right + dp(16)
                bottomMargin = system.bottom + dp(24)
            }
            selectionBar.layoutParams = (selectionBar.layoutParams as FrameLayout.LayoutParams).apply {
                height = dp(SELECTION_BAR_HEIGHT) + system.bottom
            }
            selectionBar.setPadding(system.left, dp(1), system.right, system.bottom)
            if (!selectionBarShown) selectionBar.translationY = (dp(SELECTION_BAR_HEIGHT) + system.bottom).toFloat()
            picker.layoutParams = (picker.layoutParams as FrameLayout.LayoutParams).apply {
                height = dp(PICKER_HEIGHT) + system.bottom
            }
            picker.setPadding(system.left + dp(20), dp(14), system.right + dp(20), system.bottom)
            if (!pickerShown) picker.translationY = (dp(PICKER_HEIGHT) + system.bottom).toFloat()
            // The dialog stays above the keyboard and the system bars.
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime())
            noteOverlay.setPadding(
                system.left + dp(16), system.top + dp(16), system.right + dp(16),
                maxOf(system.bottom, keyboard.bottom) + dp(16),
            )
            insets
        }
        // Before Android 9 the first focusable view takes focus on its own; the page field
        // would then stop following the scroll. The root keeps that focus instead.
        root.isFocusableInTouchMode = true
        setContentView(root)
        root.requestFocus()
        onBackPressedDispatcher.addCallback(this, endSelection)
        onBackPressedDispatcher.addCallback(this, closeNote)
        onBackPressedDispatcher.addCallback(this, closeBalloon)
        val startPage = intent.getIntExtra(EXTRA_START_PAGE, -1)
        val start = if (startPage >= 0) startPage to intent.getFloatExtra(EXTRA_START_OFFSET, 0f) else null
        // "Ver original" (M3-T05): only this opening shows the passage; nothing is saved.
        val passage = PdfMarks.passageBoxes(intent.getFloatArrayExtra(EXTRA_PASSAGE))
        pages.open(
            file, state?.getFloatArray(STATE_VIEWPORT), start, intent.getStringExtra(EXTRA_FOCUS_ID), passage,
            intent.getStringExtra(EXTRA_PASSAGE_START), intent.getStringExtra(EXTRA_PASSAGE_END),
        )
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        if (::pages.isInitialized && pages.pageCount > 0) {
            state.putFloatArray(STATE_VIEWPORT, floatArrayOf(pages.offsetX, pages.offsetY, pages.zoom))
        }
        if (sessionMarks.isNotEmpty()) state.putString(STATE_MARKS, writeMarks(sessionMarks))
        if (deletedIds.isNotEmpty()) state.putStringArrayList(STATE_DELETED, ArrayList(deletedIds))
    }

    override fun onResume() {
        super.onResume()
        if (::ocrStrip.isInitialized) ocrStrip.start()
    }

    // The app keeps where the standard reading stopped (A-029).
    override fun onPause() {
        super.onPause()
        if (::ocrStrip.isInitialized) ocrStrip.stop()
        sendPosition()
    }

    // A deletion still waiting for Desfazer is final once the screen is gone.
    override fun onStop() {
        if (::root.isInitialized) {
            commitPendingDelete()
            hideToast()
        }
        super.onStop()
    }

    override fun onDestroy() {
        if (::pages.isInitialized) pages.close()
        super.onDestroy()
    }

    override fun onDocumentLoaded(pageCount: Int) {
        failure.visibility = View.GONE
        // "12 / 340": only digits and a slash, so no catalogue text is involved.
        pageTotal.text = "/ " + NumberFormat.getIntegerInstance().format(pageCount)
        pageField.isEnabled = true
    }

    override fun onDocumentFailed() {
        failure.visibility = View.VISIBLE
        pageField.isEnabled = false
    }

    override fun onPageChanged(page: Int) {
        if (!pageField.hasFocus()) pageField.setText((page + 1).toString())
    }

    override fun onScrolled(down: Boolean) {
        if (!pageField.hasFocus()) showBar(!down)
    }

    override fun onTap() = showBar(true)

    override fun onMarksTapped(marks: List<PdfMark>, bounds: RectF) {
        if (pickerShown || noteOverlay.visibility == View.VISIBLE) return
        showBalloon(marks, bounds)
    }

    // REV-X02: one note opens its balloon; several on the row open a list to pick one.
    override fun onNoteDotTapped(dot: NoteDot, x: Float, y: Float) {
        if (pickerShown || noteOverlay.visibility == View.VISIBLE) return
        if (dot.marks.size == 1) showBalloon(dot.marks, pages.screenBounds(dot.marks))
        else showNoteChoices(dot, x, y)
    }

    override fun onSelectionChanged(selection: PdfSelection?) {
        endSelection.isEnabled = selection != null
        if (selection == null) showPicker(false)
        showSelectionBar(selection != null && !pickerShown)
    }

    // Debug builds log the time from the library tap to the first sharp page (phase exit: 2 s).
    override fun onFirstPageShown() {
        val requested = intent.getLongExtra(EXTRA_REQUESTED_AT, 0L)
        val debuggable = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        if (requested > 0L && debuggable) {
            Log.i(LOG_TAG, "openMs=${SystemClock.uptimeMillis() - requested} pages=${pages.pageCount}")
        }
    }

    // TELAS-leitor-pdf §1: hides on scrolling down, returns on scrolling up or a tap.
    private fun showBar(show: Boolean) {
        if (show == barShown) return
        barShown = show
        bar.animate()
            .translationY(if (show) 0f else -dp(BAR_HEIGHT).toFloat())
            .setDuration(BAR_ANIMATION_MS)
            .setInterpolator(DecelerateInterpolator())
            .start()
        // The OCR strip leaves with the bar, so the foot of the last page can be read.
        ocrStrip.animate()
            .translationY(if (show) 0f else (ocrStrip.height + bottomInset + dp(24)).toFloat())
            .setDuration(BAR_ANIMATION_MS)
            .setInterpolator(DecelerateInterpolator())
            .start()
    }

    // TELAS-leitor-pdf §2: rises with a selection, leaves when it ends or an action runs.
    private fun showSelectionBar(show: Boolean) {
        if (show == selectionBarShown) return
        selectionBarShown = show
        if (show) selectionBar.visibility = View.VISIBLE
        selectionBar.animate()
            .translationY(if (show) 0f else (dp(SELECTION_BAR_HEIGHT) + bottomInset).toFloat())
            .setDuration(BAR_ANIMATION_MS)
            .setInterpolator(DecelerateInterpolator())
            .withEndAction { if (!selectionBarShown) selectionBar.visibility = View.INVISIBLE }
            .start()
    }

    // TELAS-leitor-pdf §2: Destacar expands the bar into the picker; the selection stays.
    private fun showPicker(show: Boolean) {
        if (show == pickerShown) return
        pickerShown = show
        // "Só a nota" belongs to the note dialog: a highlight needs a colour on the text.
        if (choice.style !in PdfMarks.STYLES) choice.style = PdfMarks.DEFAULT_STYLE
        pages.preview = if (show) choice.style to choice.color else null
        if (show) {
            pickerControls.refresh()
            picker.visibility = View.VISIBLE
            showSelectionBar(false)
        }
        picker.animate()
            .translationY(if (show) 0f else (dp(PICKER_HEIGHT) + bottomInset).toFloat())
            .setDuration(BAR_ANIMATION_MS)
            .setInterpolator(DecelerateInterpolator())
            .withEndAction { if (!pickerShown) picker.visibility = View.INVISIBLE }
            .start()
        if (!show && pages.selection != null) showSelectionBar(true)
    }

    /** Draws the highlight or note at once and hands it to the web app to be saved (A-014). */
    private fun saveMark(selection: PdfSelection, note: String?) {
        val points = FloatArray(selection.rectangles.size * 4)
        selection.rectangles.forEachIndexed { index, rectangle ->
            points[index * 4] = rectangle.left
            points[index * 4 + 1] = rectangle.top
            points[index * 4 + 2] = rectangle.right
            points[index * 4 + 3] = rectangle.bottom
        }
        val shares = PdfMarks.shares(points, selection.pageWidth, selection.pageHeight)
        if (shares.isEmpty()) return
        val now = System.currentTimeMillis()
        val quote = PdfMarks.quote(selection.text)
        val mark = PdfMark(
            UUID.randomUUID().toString(), selection.page - 1, shares, choice.style, choice.color, note != null,
            note, now, now, quote,
        )
        sessionMarks += mark
        pages.addMark(mark)
        receiver?.send(RESULT_ANNOTATION, Bundle().apply {
            putString(RESULT_ID, mark.id)
            putString(RESULT_BOOK_ID, bookId)
            putInt(RESULT_PAGE, selection.page)
            putInt(RESULT_PAGE_WIDTH, selection.pageWidth)
            putInt(RESULT_PAGE_HEIGHT, selection.pageHeight)
            putString(RESULT_TEXT, quote)
            putFloatArray(RESULT_RECTANGLES, points)
            putString(RESULT_STYLE, mark.style)
            putString(RESULT_COLOR, mark.color)
            if (note != null) putString(RESULT_NOTE, note)
        })
    }

    private fun applyHighlight() {
        val selection = pages.selection ?: return
        saveMark(selection, null)
        pages.clearSelection()
    }

    // TELAS-leitor-pdf §2: central dialog with the quote, the note, Marcação, Cancelar and Salvar nota.
    private fun showNote() {
        val selection = pages.selection ?: return
        noteSelection = selection
        pages.clearSelection()
        openNoteOverlay(noteDialog(PdfMarks.quote(selection.text), null))
    }

    /** "Editar" in the balloon: the note dialog with the saved text, saved on closing. */
    private fun editNote(mark: PdfMark) {
        hideBalloon()
        editing = mark
        editChoice = MarkingChoice(mark.style, mark.color)
        openNoteOverlay(noteDialog(PdfMarks.quote(mark.quote), mark))
    }

    private fun openNoteOverlay(dialog: View) {
        noteOverlay.removeAllViews()
        noteOverlay.addView(dialog, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT,
        ))
        noteOverlay.visibility = View.VISIBLE
        closeNote.isEnabled = true
        // Blur 3 dp behind the dialog (DESIGN §4), where Android can draw it.
        if (Build.VERSION.SDK_INT >= 31) {
            val radius = 3 * density
            pages.setRenderEffect(RenderEffect.createBlurEffect(radius, radius, Shader.TileMode.CLAMP))
        }
        noteField?.let { field ->
            field.requestFocus()
            field.post { getSystemService(InputMethodManager::class.java)?.showSoftInput(field, 0) }
        }
    }

    private fun hideNote() {
        noteField?.let { getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(it.windowToken, 0) }
        noteOverlay.visibility = View.GONE
        noteOverlay.removeAllViews()
        noteField = null
        noteSave = null
        noteSelection = null
        editing = null
        editChoice = null
        closeNote.isEnabled = false
        if (Build.VERSION.SDK_INT >= 31) pages.setRenderEffect(null)
    }

    private fun finishNote() = if (editing != null) saveEdit() else hideNote()

    /** Saves the edited note (LACUNAS 2026-12-12: a blank text keeps the saved one). */
    private fun saveEdit() {
        val mark = editing ?: return
        val edit = editChoice ?: return
        val typed = noteField?.text?.toString().orEmpty()
        val text = if (typed.isBlank()) mark.noteText else typed
        hideNote()
        if (text == mark.noteText && edit.style == mark.style && edit.color == mark.color) return
        val edited = mark.copy(
            style = edit.style, color = edit.color, noteText = text,
            updatedAt = maxOf(System.currentTimeMillis(), mark.createdAt),
        )
        sessionMarks.removeAll { it.id == mark.id }
        sessionMarks += edited
        pages.addMark(edited)
        receiver?.send(RESULT_EDIT, Bundle().apply {
            putString(RESULT_ID, edited.id)
            putString(RESULT_BOOK_ID, bookId)
            putString(RESULT_STYLE, edited.style)
            putString(RESULT_COLOR, edited.color)
            if (text != null) putString(RESULT_NOTE, text)
        })
    }

    private fun saveNote() {
        val selection = noteSelection ?: return
        val text = noteField?.text?.toString().orEmpty()
        if (text.isBlank()) return
        saveMark(selection, text)
        hideNote()
    }

    private fun picker() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        visibility = View.INVISIBLE
        isClickable = true
        // Frame 24: the picker grows out of the selection bar, on the same --bg.
        background = android.graphics.drawable.LayerDrawable(arrayOf(
            android.graphics.drawable.ColorDrawable(palette.line),
            android.graphics.drawable.InsetDrawable(android.graphics.drawable.ColorDrawable(palette.bg), 0, dp(1), 0, 0),
        ))
        pickerControls = MarkingControls(context, marking, markingLabels, choice, dp(40)) {
            pages.preview = choice.style to choice.color
        }
        addView(LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(heading(markingLabels.highlight, 18f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(ImageButton(context).apply {
                contentDescription = markingLabels.close
                setImageDrawable(StrokeIcon(StrokeIcon.CLOSE, palette.ink, density))
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
                }
                setOnClickListener { showPicker(false) }
            }, LinearLayout.LayoutParams(dp(40), dp(40)))
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40)))
        addView(pickerControls.styles, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)).apply {
            topMargin = dp(12)
        })
        addView(pickerControls.colors, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)).apply {
            topMargin = dp(8)
        })
        addView(primaryButton(context, marking, markingLabels.apply) { applyHighlight() },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)).apply { topMargin = dp(8) })
    }

    private fun heading(label: String, size: Float) = TextView(this).apply {
        text = label
        setTextColor(palette.ink)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        setSingleLine()
        ellipsize = TextUtils.TruncateAt.END
    }

    private fun noteDialog(quote: String, edit: PdfMark?): View {
        val stroke = (1.5f * density).toInt().coerceAtLeast(1)
        val controls = MarkingControls(this, marking, markingLabels, editChoice ?: choice, dp(34), PdfMarks.NOTE_STYLES) {}
        lateinit var save: TextView
        val field = EditText(this).apply {
            contentDescription = markingLabels.note
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            gravity = Gravity.TOP or Gravity.START
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setPadding(dp(12), dp(12), dp(12), dp(12))
            background = GradientDrawable().apply {
                cornerRadius = 12 * density
                setColor(palette.bg)
                setStroke(stroke, palette.ink)
            }
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(text: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(text: CharSequence?, start: Int, before: Int, count: Int) = Unit
                override fun afterTextChanged(text: Editable?) {
                    val ready = !text.isNullOrBlank()
                    save.isEnabled = ready
                    save.alpha = if (ready) 1f else DISABLED_ALPHA
                }
            })
        }
        noteField = field
        save = primaryButton(this, marking, if (edit == null) markingLabels.saveNote else extra.done) {
            if (edit == null) saveNote() else saveEdit()
        }.apply {
            isEnabled = false
            alpha = DISABLED_ALPHA
        }
        if (edit != null) {
            field.setText(edit.noteText.orEmpty())
            field.setSelection(field.text.length)
            // Pronto stays on: a blank note keeps the saved text.
            save.isEnabled = true
            save.alpha = 1f
        }
        noteSave = save
        val dialog = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(22), dp(22), dp(18))
            isClickable = true
            background = GradientDrawable().apply {
                cornerRadius = 20 * density
                setColor(palette.card)
                setStroke(stroke, palette.ink)
            }
            addView(heading(if (edit == null) markingLabels.newNote else markingLabels.note, 24f).apply {
                setPadding(0, dp(6), 0, 0)
            })
            addView(TextView(context).apply {
                text = quote
                setTextColor(palette.ink2)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
                maxLines = 4
                ellipsize = TextUtils.TruncateAt.END
                setPadding(dp(15), dp(6), dp(12), dp(6))
                // --amber bar of 3 dp on the left (the prototype's `.qt`).
                background = android.graphics.drawable.LayerDrawable(arrayOf(
                    android.graphics.drawable.ColorDrawable(marking.amber),
                    android.graphics.drawable.InsetDrawable(android.graphics.drawable.ColorDrawable(palette.card), dp(3), 0, 0, 0),
                ))
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(14)
            })
            addView(field, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(104)).apply {
                topMargin = dp(14)
            })
            if (edit != null) addView(smallText(noteDates(edit, extra.autosaved)), LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(6) })
            addView(TextView(context).apply {
                text = markingLabels.marking.uppercase()
                setTextColor(palette.ink2)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.DEFAULT_BOLD
                letterSpacing = 0.14f
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
            })
            addView(controls.styles, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)).apply {
                topMargin = dp(8)
            })
            addView(controls.colors, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(42)).apply {
                topMargin = dp(8)
                bottomMargin = dp(12)
            })
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                if (edit == null) {
                    addView(outlineButton(context, marking, markingLabels.cancel) { hideNote() },
                        LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(52)))
                }
                addView(save, LinearLayout.LayoutParams(0, dp(52), 1f).apply {
                    if (edit == null) marginStart = dp(12)
                })
            })
        }
        // Centred, at most 342 dp wide, and scrolls when the keyboard leaves little room.
        return ScrollView(this).apply {
            isFillViewport = true
            addView(FrameLayout(context).apply {
                addView(dialog, FrameLayout.LayoutParams(
                    minOf(dp(342), resources.displayMetrics.widthPixels - dp(32)),
                    ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER,
                ))
            }, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
    }

    /** The marks the web app sent (`viewerMarks`), skipping any malformed one. */
    private fun readMarks(json: String?): List<PdfMark> {
        if (json.isNullOrEmpty()) return emptyList()
        return try {
            val array = JSONArray(json)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val rects = item.optJSONArray("rects") ?: return@mapNotNull null
                val values = FloatArray(rects.length()) { rects.optDouble(it, Double.NaN).toFloat() }
                PdfMarks.mark(
                    item.optString("id"), item.optInt("page", -1), values,
                    item.optString("style"), item.optString("color"), item.optBoolean("note"),
                    if (item.has("noteText")) item.optString("noteText") else null,
                    item.optLong("createdAt"), item.optLong("updatedAt"), item.optString("quote"),
                )
            }
        } catch (error: JSONException) {
            emptyList()
        }
    }

    private fun writeMarks(marks: List<PdfMark>): String = JSONArray().apply {
        for (mark in marks) {
            put(org.json.JSONObject().apply {
                put("id", mark.id)
                put("page", mark.page)
                put("rects", JSONArray().apply {
                    mark.shares.forEach { put(it.left.toDouble()); put(it.top.toDouble()); put(it.right.toDouble()); put(it.bottom.toDouble()) }
                })
                put("style", mark.style)
                put("color", mark.color)
                put("note", mark.note)
                mark.noteText?.let { put("noteText", it) }
                put("createdAt", mark.createdAt)
                put("updatedAt", mark.updatedAt)
                put("quote", mark.quote)
            })
        }
    }.toString()

    /** Hands the selection to the web app with the chosen action, then ends it. */
    internal fun sendSelection(action: String) {
        val selection = pages.selection ?: return
        val rectangles = FloatArray(selection.rectangles.size * 4)
        selection.rectangles.forEachIndexed { index, rectangle ->
            rectangles[index * 4] = rectangle.left
            rectangles[index * 4 + 1] = rectangle.top
            rectangles[index * 4 + 2] = rectangle.right
            rectangles[index * 4 + 3] = rectangle.bottom
        }
        // Dinâmico reads the passage in the app; this screen comes back with Voltar ao PDF.
        if (action == ACTION_DYNAMIC) sendPosition()
        receiver?.send(RESULT_SELECTION, Bundle().apply {
            putString(RESULT_ACTION, action)
            putString(RESULT_BOOK_ID, bookId)
            putInt(RESULT_PAGE, selection.page)
            putInt(RESULT_PAGE_WIDTH, selection.pageWidth)
            putInt(RESULT_PAGE_HEIGHT, selection.pageHeight)
            putString(RESULT_TEXT, selection.text)
            putFloatArray(RESULT_RECTANGLES, rectangles)
        })
        pages.clearSelection()
        if (action == ACTION_DYNAMIC) finish()
    }

    private fun sendPosition() {
        if (!::pages.isInitialized) return
        val (page, share) = pages.position() ?: return
        receiver?.send(RESULT_POSITION, Bundle().apply {
            putString(RESULT_BOOK_ID, bookId)
            putInt(RESULT_PAGE, page)
            putFloat(RESULT_OFFSET, share)
        })
    }

    // TELAS-leitor-pdf §1 ⋮ (LACUNAS 2026-12-13: only the two items this phase delivers).
    internal fun showMenu() {
        if (menu != null) return
        val items = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(7), dp(7), dp(7), dp(7))
        }
        val entries = buildList {
            if (dynamicAvailable) add(MENU_DYNAMIC to extra.menuDynamic)
            add(MENU_HIGHLIGHTS to extra.highlights)
        }
        for ((action, label) in entries) {
            items.addView(TextView(this).apply {
                text = label
                gravity = Gravity.CENTER_VERTICAL
                setTextColor(palette.ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                typeface = weight(500)
                setPadding(dp(12), 0, dp(12), 0)
                setSingleLine()
                ellipsize = TextUtils.TruncateAt.END
                isClickable = true
                isFocusable = true
                background = touchFeedback()
                setOnClickListener { menuAction(action) }
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)))
        }
        // Frame 66: a popover over a scrim, without blur or shadow (DESIGN §4), with the
        // 1 dp border of the app's popovers, a little over the bottom of the bar.
        val scrim = View(this).apply { setBackgroundColor(marking.scrim) }
        root.addView(scrim, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val popup = PopupWindow(items, dp(262), ViewGroup.LayoutParams.WRAP_CONTENT, true).apply {
            setBackgroundDrawable(GradientDrawable().apply {
                cornerRadius = 16 * density
                setColor(palette.card)
                setStroke(dp(1).coerceAtLeast(1), palette.ink)
            })
            elevation = 0f
            setOnDismissListener {
                menu = null
                root.removeView(scrim)
            }
        }
        menu = popup
        popup.showAtLocation(root, Gravity.TOP or Gravity.END, dp(8), topInset + dp(BAR_HEIGHT - 4))
    }

    /**
     * The notes that share a margin dot (REV-X02, PO): one row each, with its colour bar and
     * the start of the note; a row opens that note's balloon. Opens beside the dot.
     */
    internal fun showNoteChoices(dot: NoteDot, x: Float, y: Float) {
        if (menu != null) return
        // Frame n15 (M5D-T04): the look of the ⋮ menu (frame 66), one 48 dp row per note.
        val items = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(7), dp(7), dp(7), dp(7))
        }
        for (mark in dot.marks) {
            items.addView(LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12), 0, dp(12), 0)
                isClickable = true
                isFocusable = true
                background = touchFeedback()
                contentDescription = mark.noteText ?: mark.quote
                addView(View(context).apply {
                    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                    background = GradientDrawable().apply {
                        cornerRadius = 2 * density
                        setColor(marking.marks[mark.color] ?: palette.line)
                    }
                }, LinearLayout.LayoutParams(dp(4), dp(28)).apply { marginEnd = dp(10) })
                addView(TextView(context).apply {
                    text = mark.noteText ?: mark.quote
                    setTextColor(palette.ink)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                    typeface = weight(500)
                    setSingleLine()
                    ellipsize = TextUtils.TruncateAt.END
                    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                setOnClickListener {
                    menu?.dismiss()
                    showBalloon(listOf(mark), pages.screenBounds(listOf(mark)))
                }
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)))
        }
        val width = minOf(dp(290), root.width - dp(16))
        // Over a scrim, without shadow, with the 1 dp border of the popovers (frame 66).
        val scrim = View(this).apply { setBackgroundColor(marking.scrim) }
        root.addView(scrim, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val popup = PopupWindow(items, width, ViewGroup.LayoutParams.WRAP_CONTENT, true).apply {
            setBackgroundDrawable(GradientDrawable().apply {
                cornerRadius = 16 * density
                setColor(palette.card)
                setStroke(dp(1).coerceAtLeast(1), palette.ink)
            })
            elevation = 0f
            setOnDismissListener {
                menu = null
                root.removeView(scrim)
            }
        }
        menu = popup
        // Right under the dot, 8 dp from the right edge; above it when there is no room below.
        val location = IntArray(2).also { pages.getLocationInWindow(it) }
        val height = dot.marks.size * dp(48) + dp(14)
        val below = (location[1] + y + dp(12)).toInt()
        val top = if (below + height <= root.height - dp(16)) below
        else (location[1] + y - dp(12) - height).toInt()
        popup.showAtLocation(root, Gravity.TOP or Gravity.END, dp(8), top.coerceAtLeast(topInset + dp(16)))
    }

    /** Ends the standard reading and asks the app for the chosen screen, from this page. */
    internal fun menuAction(action: String) {
        menu?.dismiss()
        sendPosition()
        receiver?.send(RESULT_MENU, Bundle().apply {
            putString(RESULT_ACTION, action)
            putString(RESULT_BOOK_ID, bookId)
            putInt(RESULT_PAGE, pages.camera?.currentPage() ?: 0)
        })
        finish()
    }

    private fun touchFeedback(): Drawable? {
        val value = TypedValue()
        if (!theme.resolveAttribute(android.R.attr.selectableItemBackground, value, true)) return null
        return getDrawable(value.resourceId)
    }

    // TELAS-leitor-pdf §3: the balloon under the passage (above it when there is no room),
    // one row per mark under the tap (LACUNAS 2026-12-13).
    internal fun showBalloon(marks: List<PdfMark>, bounds: RectF) {
        hideBalloon()
        val stroke = (1.5f * density).toInt().coerceAtLeast(1)
        val rows = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        marks.forEachIndexed { index, mark ->
            if (index > 0) {
                rows.addView(View(this).apply { setBackgroundColor(palette.line) },
                    LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))
            }
            rows.addView(balloonRow(mark, marks.size > 1), LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            ))
        }
        val card = ScrollView(this).apply {
            isClickable = true
            background = GradientDrawable().apply {
                cornerRadius = 16 * density
                setColor(palette.card)
                setStroke(stroke, palette.ink)
            }
            addView(rows)
        }
        val screenWidth = root.width
        val screenHeight = root.height
        val width = minOf(dp(342), screenWidth - dp(32))
        card.measure(
            View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec((screenHeight * 0.6f).toInt(), View.MeasureSpec.AT_MOST),
        )
        val height = card.measuredHeight
        val centerX = pages.left + bounds.centerX()
        val x = (centerX - width / 2f).toInt().coerceIn(dp(16), maxOf(dp(16), screenWidth - dp(16) - width))
        val topLimit = topInset + dp(16)
        val bottomLimit = screenHeight - bottomInset - dp(16)
        val below = bounds.bottom.toInt() + dp(ARROW_HEIGHT + 2)
        val above = bounds.top.toInt() - dp(ARROW_HEIGHT + 2) - height
        val down = below + height <= bottomLimit || above < topLimit
        val y = (if (down) below else above).coerceIn(topLimit, maxOf(topLimit, bottomLimit - height))
        balloon.addView(card, FrameLayout.LayoutParams(width, height).apply {
            leftMargin = x
            topMargin = y
        })
        val arrow = View(this).apply {
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            background = BalloonArrow(down, palette.card, palette.ink, stroke.toFloat())
        }
        balloon.addView(arrow, FrameLayout.LayoutParams(dp(ARROW_WIDTH), dp(ARROW_HEIGHT)).apply {
            leftMargin = (centerX - dp(ARROW_WIDTH) / 2f).toInt()
                .coerceIn(x + dp(16), maxOf(x + dp(16), x + width - dp(16 + ARROW_WIDTH)))
            topMargin = if (down) y - dp(ARROW_HEIGHT) + stroke else y + height - stroke
        })
        balloon.visibility = View.VISIBLE
        closeBalloon.isEnabled = true
    }

    internal fun hideBalloon() {
        balloon.visibility = View.GONE
        balloon.removeAllViews()
        closeBalloon.isEnabled = false
    }

    private fun balloonRow(mark: PdfMark, several: Boolean): View {
        val note = mark.noteText
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        if (note == null) {
            texts.addView(TextView(this).apply {
                text = styleName(mark.style)
                setTextColor(palette.ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                typeface = Typeface.DEFAULT_BOLD
            })
            if (mark.createdAt > 0L) texts.addView(smallText(dated(extra.highlighted, mark.createdAt)))
        } else {
            texts.addView(TextView(this).apply {
                text = note
                setTextColor(palette.ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                maxLines = 6
                ellipsize = TextUtils.TruncateAt.END
            })
            texts.addView(smallText(noteDates(mark, null)), LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(10) })
            // Frame 26: Editar and Excluir in 14 sp/600 with 16 dp at the sides.
            val medium = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            texts.addView(LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                addView(outlineButton(context, marking, extra.edit) { editNote(mark) }.apply {
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    typeface = medium
                    setPadding(dp(16), 0, dp(16), 0)
                }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)))
                addView(outlineButton(context, marking, extra.delete) { deleteMark(mark) }.apply {
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    typeface = medium
                    setPadding(dp(16), 0, dp(16), 0)
                    setTextColor(danger)
                    (background as GradientDrawable).setStroke((1.5f * density).toInt().coerceAtLeast(1), danger)
                }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)).apply {
                    marginStart = dp(10)
                })
            }, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(12) })
        }
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(16), dp(16), dp(if (note == null) 8 else 16), dp(16))
            // The colour bar tells marks apart; a lone note shows only its text (frame 26).
            if (note == null || several) addView(View(context).apply {
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                background = GradientDrawable().apply {
                    cornerRadius = 2 * density
                    setColor(marking.marks[mark.color] ?: palette.line)
                }
            }, LinearLayout.LayoutParams(dp(4), ViewGroup.LayoutParams.MATCH_PARENT).apply {
                marginEnd = dp(12)
            })
            addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                gravity = Gravity.CENTER_VERTICAL
            })
            if (note == null) {
                addView(ImageButton(context).apply {
                    contentDescription = extra.delete
                    setImageDrawable(StrokeIcon(StrokeIcon.TRASH, danger, density))
                    background = touchFeedback()
                    setOnClickListener { deleteMark(mark) }
                }, LinearLayout.LayoutParams(dp(44), dp(44)).apply { gravity = Gravity.CENTER_VERTICAL })
            }
        }
    }

    private fun styleName(style: String) = markingLabels.styleName(style)

    private fun smallText(value: String) = TextView(this).apply {
        text = value
        setTextColor(palette.ink2)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    }

    private fun dated(template: String, millis: Long) = PdfMarks.dated(
        template, millis,
        android.text.format.DateFormat.getBestDateTimePattern(locale, "dMMMy"),
        android.text.format.DateFormat.getBestDateTimePattern(locale, "jjmm"),
        locale,
    )

    /** "Criada em … · Editada em …", and [tail] at the end when given. */
    private fun noteDates(mark: PdfMark, tail: String?) = listOfNotNull(
        mark.createdAt.takeIf { it > 0L }?.let { dated(extra.created, it) },
        mark.updatedAt.takeIf { it > 0L && it != mark.createdAt }?.let { dated(extra.edited, it) },
        tail,
    ).joinToString(" · ")

    /** Takes the mark off at once; it goes to the app when Desfazer is no longer offered. */
    private fun deleteMark(mark: PdfMark) {
        hideBalloon()
        commitPendingDelete()
        pendingDelete = mark
        deletedIds += mark.id
        pages.removeMark(mark.id)
        showToast(if (mark.noteText != null) extra.noteDeleted else extra.highlightDeleted)
    }

    internal fun undoDelete() {
        val mark = pendingDelete ?: return
        pendingDelete = null
        deletedIds -= mark.id
        pages.addMark(mark)
        hideToast()
    }

    private fun commitPendingDelete() {
        val mark = pendingDelete ?: return
        pendingDelete = null
        sessionMarks.removeAll { it.id == mark.id }
        receiver?.send(RESULT_DELETE, Bundle().apply {
            putString(RESULT_ID, mark.id)
            putString(RESULT_BOOK_ID, bookId)
        })
        hideToast()
    }

    // DESIGN §7: the dark notice 20 dp from the sides with Desfazer, for 5 seconds.
    private fun showToast(message: String) {
        hideToast()
        val view = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), 0, dp(4), 0)
            isClickable = true
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            background = GradientDrawable().apply {
                cornerRadius = 14 * density
                setColor(toastBg)
            }
            addView(TextView(context).apply {
                text = message
                setTextColor(toastInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(TextView(context).apply {
                text = extra.undo
                gravity = Gravity.CENTER
                setTextColor(marking.hot1)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(dp(12), 0, dp(12), 0)
                isClickable = true
                isFocusable = true
                setOnClickListener { undoDelete() }
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }
        root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52), Gravity.BOTTOM).apply {
            leftMargin = dp(20)
            rightMargin = dp(20)
            bottomMargin = bottomInset + dp(24)
        })
        toast = view
        root.postDelayed(commitDelete, TOAST_MS)
    }

    private fun hideToast() {
        root.removeCallbacks(commitDelete)
        toast?.let { root.removeView(it) }
        toast = null
    }

    private fun selectionBar() = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        visibility = View.INVISIBLE
        // Frame 23: --bg with a --line divider on top.
        background = android.graphics.drawable.LayerDrawable(arrayOf(
            android.graphics.drawable.ColorDrawable(palette.line),
            android.graphics.drawable.InsetDrawable(android.graphics.drawable.ColorDrawable(palette.bg), 0, dp(1), 0, 0),
        ))
        isClickable = true
        for ((action, label, icon) in listOf(
            Triple(ACTION_HIGHLIGHT, labels.highlight, PathIcon.HIGHLIGHT),
            Triple(ACTION_NOTE, labels.note, PathIcon.NOTE),
            Triple(ACTION_DYNAMIC, labels.dynamic, PathIcon.DYNAMIC),
        )) {
            val run: () -> Unit = when (action) {
                ACTION_HIGHLIGHT -> { -> showPicker(true) }
                ACTION_NOTE -> ::showNote
                else -> { -> sendSelection(action) }
            }
            addView(selectionButton(label, icon, run),
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
        }
    }

    private fun selectionButton(label: String, glyph: String, action: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        contentDescription = label
        isClickable = true
        isFocusable = true
        setOnClickListener { action() }
        // Frame 23: the bare line icon over its label, with no circle.
        addView(View(context).apply {
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            background = PathIcon(glyph, palette.ink, density)
        }, LinearLayout.LayoutParams(dp(24), dp(24)))
        addView(TextView(context).apply {
            text = label
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            gravity = Gravity.CENTER
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = weight(500)
            setSingleLine()
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(8)
        })
    }

    private fun topBar(): LinearLayout {
        val back = ImageButton(this).apply {
            contentDescription = labels.back
            setImageDrawable(BackArrow(palette.ink, density))
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
            }
            setOnClickListener { finish() }
        }
        pageField = EditText(this).apply {
            contentDescription = labels.page
            inputType = InputType.TYPE_CLASS_NUMBER
            imeOptions = EditorInfo.IME_ACTION_GO or EditorInfo.IME_FLAG_NO_EXTRACT_UI
            setSingleLine()
            gravity = Gravity.CENTER
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            typeface = weight(600)
            setPadding(dp(4), 0, dp(4), 0)
            isEnabled = false
            // Frame 21: a short field on --card (LACUNAS M5D-T03, PDF).
            background = GradientDrawable().apply {
                cornerRadius = 12 * density
                setColor(palette.card)
                setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
            }
            setOnEditorActionListener { _, action, event ->
                val enter = event?.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_UP
                if (action == EditorInfo.IME_ACTION_GO || enter) {
                    goToTypedPage()
                    true
                } else {
                    false
                }
            }
            setOnFocusChangeListener { _, focused -> if (!focused) goToTypedPage() }
        }
        pageTotal = TextView(this).apply {
            setTextColor(palette.ink2)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = weight(500)
            setSingleLine()
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(6), 0, 0, 0)
        }
        moreButton = ImageButton(this).apply {
            contentDescription = extra.more
            setImageDrawable(MoreDots(palette.ink, density))
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
            }
            setOnClickListener { showMenu() }
        }
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(palette.bg)
            addView(back, LinearLayout.LayoutParams(dp(48), dp(48)))
            // Frame 21: the page field and the total sit together in the middle of the bar.
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                addView(pageField, LinearLayout.LayoutParams(dp(56), dp(40)))
                addView(pageTotal, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                ))
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(moreButton, LinearLayout.LayoutParams(dp(48), dp(48)))
        }
    }

    private fun goToTypedPage() {
        val count = pages.pageCount
        val typed = pageField.text.toString().toIntOrNull()
        if (count > 0 && typed != null) pages.showPage(typed.coerceIn(1, count) - 1)
        if (count > 0) pageField.setText(((pages.camera?.currentPage() ?: 0) + 1).toString())
        if (pageField.hasFocus()) {
            pageField.clearFocus()
            getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(pageField.windowToken, 0)
        }
    }

    private fun documentFailure(file: java.io.File) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        visibility = View.GONE
        setPadding(dp(24), 0, dp(24), 0)
        addView(TextView(context).apply {
            text = labels.pageError
            gravity = Gravity.CENTER
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        })
        addView(outlineButton(context, labels.retry) {
            visibility = View.GONE
            pages.open(file)
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(52)).apply { topMargin = dp(16) })
    }

    private fun outlineButton(context: Context, label: String, action: () -> Unit) = TextView(context).apply {
        text = label
        gravity = Gravity.CENTER
        setTextColor(palette.ink)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setPadding(dp(24), 0, dp(24), 0)
        isClickable = true
        isFocusable = true
        background = GradientDrawable().apply {
            cornerRadius = 26 * density
            setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
        }
        setOnClickListener { action() }
    }

    private fun dp(value: Int) = (value * density).toInt()

    /** The prototype's Inter weights, as near as the system font goes (LACUNAS 2026-12-12). */
    private fun weight(value: Int): Typeface =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) Typeface.create(Typeface.DEFAULT, value, false)
        else Typeface.create("sans-serif-medium", Typeface.NORMAL)

    /** A 24 dp line icon drawn from the prototype's SVG path (frame 23). */
    private class PathIcon(data: String, color: Int, private val density: Float) : Drawable() {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            style = Paint.Style.STROKE
            strokeWidth = 2f
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        private val path = androidx.core.graphics.PathParser.createPathFromPathData(data)

        companion object {
            val HIGHLIGHT = "M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"
            val NOTE = "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"
            val DYNAMIC = "M13 2L3 14h9l-1 8 10-12h-9l1-8z"
        }

        override fun draw(canvas: Canvas) {
            canvas.save()
            canvas.translate(bounds.exactCenterX() - 12 * density, bounds.exactCenterY() - 12 * density)
            canvas.scale(density, density)
            canvas.drawPath(path, paint)
            canvas.restore()
        }

        override fun getIntrinsicWidth() = (24 * density).toInt()
        override fun getIntrinsicHeight() = (24 * density).toInt()
        override fun setAlpha(alpha: Int) { paint.alpha = alpha }
        override fun setColorFilter(filter: ColorFilter?) { paint.colorFilter = filter }
        @Deprecated("Required by Drawable")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    /** The arrow of the web app's back buttons: M19 12H5M11 6l-6 6 6 6 in a 24 dp box. */
    private class BackArrow(color: Int, density: Float) : StrokeIcon(
        listOf(floatArrayOf(19f, 12f, 5f, 12f), floatArrayOf(11f, 6f, 5f, 12f, 11f, 18f)), color, density,
    )

    /**
     * A 24 dp line icon centred in its bounds, stroke 2, round ends. Each list item is one
     * open polyline of x, y pairs; a polyline that ends where it starts is closed.
     */
    private open class StrokeIcon(lines: List<FloatArray>, color: Int, private val density: Float) : Drawable() {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            style = Paint.Style.STROKE
            strokeWidth = 2 * density
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        private val path = Path().apply {
            for (line in lines) {
                moveTo(line[0], line[1])
                for (index in 2 until line.size step 2) lineTo(line[index], line[index + 1])
            }
        }

        companion object {
            // The prototype's close: M6 6l12 12M18 6L6 18.
            val CLOSE = listOf(floatArrayOf(6f, 6f, 18f, 18f), floatArrayOf(18f, 6f, 6f, 18f))
            // A bin: lid, handle and body.
            val TRASH = listOf(
                floatArrayOf(3f, 6f, 21f, 6f),
                floatArrayOf(8f, 6f, 8f, 4f, 16f, 4f, 16f, 6f),
                floatArrayOf(6f, 6f, 7f, 20f, 17f, 20f, 18f, 6f),
            )
        }

        override fun draw(canvas: Canvas) {
            canvas.save()
            canvas.translate(bounds.exactCenterX() - 12 * density, bounds.exactCenterY() - 12 * density)
            canvas.scale(density, density)
            paint.strokeWidth = 2f
            canvas.drawPath(path, paint)
            canvas.restore()
        }

        override fun getIntrinsicWidth() = (24 * density).toInt()
        override fun getIntrinsicHeight() = (24 * density).toInt()
        override fun setAlpha(alpha: Int) { paint.alpha = alpha }
        override fun setColorFilter(filter: ColorFilter?) { paint.colorFilter = filter }
        @Deprecated("Required by Drawable")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    /** ⋮: three dots of 2 dp radius down the middle of a 24 dp box. */
    private class MoreDots(color: Int, private val density: Float) : Drawable() {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }

        override fun draw(canvas: Canvas) {
            for (y in floatArrayOf(-7f, 0f, 7f)) {
                canvas.drawCircle(bounds.exactCenterX(), bounds.exactCenterY() + y * density, 2f * density, paint)
            }
        }

        override fun getIntrinsicWidth() = (24 * density).toInt()
        override fun getIntrinsicHeight() = (24 * density).toInt()
        override fun setAlpha(alpha: Int) { paint.alpha = alpha }
        override fun setColorFilter(filter: ColorFilter?) { paint.colorFilter = filter }
        @Deprecated("Required by Drawable")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    /** The balloon's point towards the passage: card colour, ink on the two slanted sides. */
    private class BalloonArrow(private val up: Boolean, fill: Int, stroke: Int, width: Float) : Drawable() {
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fill }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = stroke
            style = Paint.Style.STROKE
            strokeWidth = width
            strokeJoin = Paint.Join.ROUND
        }

        override fun draw(canvas: Canvas) {
            val box = bounds
            val base = if (up) box.bottom.toFloat() else box.top.toFloat()
            val tip = if (up) box.top.toFloat() else box.bottom.toFloat()
            val sides = Path().apply {
                moveTo(box.left.toFloat(), base)
                lineTo(box.exactCenterX(), tip)
                lineTo(box.right.toFloat(), base)
            }
            canvas.drawPath(Path(sides).apply { close() }, fillPaint)
            canvas.drawPath(sides, strokePaint)
        }

        override fun setAlpha(alpha: Int) { fillPaint.alpha = alpha }
        override fun setColorFilter(filter: ColorFilter?) { fillPaint.colorFilter = filter }
        @Deprecated("Required by Drawable")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    companion object {
        const val EXTRA_PATH = "com.pagepace.reader.pdf.PATH"
        const val EXTRA_PASSAGE_START = "com.pagepace.reader.pdf.PASSAGE_START"
        const val EXTRA_PASSAGE_END = "com.pagepace.reader.pdf.PASSAGE_END"
        const val EXTRA_BACK = "com.pagepace.reader.pdf.BACK"
        const val EXTRA_PAGE = "com.pagepace.reader.pdf.PAGE"
        const val EXTRA_PAGE_ERROR = "com.pagepace.reader.pdf.PAGE_ERROR"
        const val EXTRA_RETRY = "com.pagepace.reader.pdf.RETRY"
        const val EXTRA_BG = "com.pagepace.reader.pdf.BG"
        const val EXTRA_INK = "com.pagepace.reader.pdf.INK"
        const val EXTRA_INK2 = "com.pagepace.reader.pdf.INK2"
        const val EXTRA_DARK = "com.pagepace.reader.pdf.DARK"
        const val EXTRA_REQUESTED_AT = "com.pagepace.reader.pdf.REQUESTED_AT"
        const val EXTRA_HIGHLIGHT = "com.pagepace.reader.pdf.HIGHLIGHT"
        const val EXTRA_NOTE = "com.pagepace.reader.pdf.NOTE"
        const val EXTRA_DYNAMIC = "com.pagepace.reader.pdf.DYNAMIC"
        const val EXTRA_CARD = "com.pagepace.reader.pdf.CARD"
        const val EXTRA_LINE = "com.pagepace.reader.pdf.LINE"
        const val EXTRA_SELECTION = "com.pagepace.reader.pdf.SELECTION"
        const val EXTRA_BOOK_ID = "com.pagepace.reader.pdf.BOOK_ID"
        /** JSON of the saved marks (`viewerMarks` in pdf-viewer-android.ts). */
        const val EXTRA_ANNOTATIONS = "com.pagepace.reader.pdf.ANNOTATIONS"
        /** A Bundle with the texts of the picker and the note dialog. */
        const val EXTRA_MARKING_LABELS = "com.pagepace.reader.pdf.MARKING_LABELS"
        /** A Bundle with amber, hot1, hot2, onAmber, scrim and the `--hl-*` colours by name. */
        const val EXTRA_MARKING_COLORS = "com.pagepace.reader.pdf.MARKING_COLORS"
        /** A [ResultReceiver] in the app process that gets the selection actions. */
        const val EXTRA_RECEIVER = "com.pagepace.reader.pdf.RECEIVER"
        /** Where to open without a saved state: page from 0 and share of it (A-029). */
        const val EXTRA_START_PAGE = "com.pagepace.reader.pdf.START_PAGE"
        const val EXTRA_START_OFFSET = "com.pagepace.reader.pdf.START_OFFSET"
        /** A mark to centre and flash once (Ir para o trecho, A-019). */
        const val EXTRA_FOCUS_ID = "com.pagepace.reader.pdf.FOCUS_ID"
        /** "Ver original": page, left, top, right, bottom in points for each box (M3-T05). */
        const val EXTRA_PASSAGE = "com.pagepace.reader.pdf.PASSAGE"
        /** Whether ⋮ offers Ler em dinâmico daqui (the book has its text). */
        const val EXTRA_DYNAMIC_AVAILABLE = "com.pagepace.reader.pdf.DYNAMIC_AVAILABLE"
        /** BCP 47 language of the app, for the dates of the balloon. */
        const val EXTRA_LOCALE = "com.pagepace.reader.pdf.LOCALE"
        const val RESULT_SELECTION = 1
        const val RESULT_ACTION = "action"
        const val RESULT_PAGE = "page"
        const val RESULT_PAGE_WIDTH = "pageWidth"
        const val RESULT_PAGE_HEIGHT = "pageHeight"
        const val RESULT_TEXT = "text"
        const val RESULT_RECTANGLES = "rects"
        /** A highlight or note to save: id, bookId, page, size, text, rects, style, color, note. */
        const val RESULT_ANNOTATION = 2
        const val RESULT_ID = "id"
        const val RESULT_BOOK_ID = "bookId"
        const val RESULT_STYLE = "style"
        const val RESULT_COLOR = "color"
        const val RESULT_NOTE = "note"
        /** A note edited in the balloon: id, bookId, style, color and note. */
        const val RESULT_EDIT = 3
        /** A highlight or note deleted for good: id and bookId. */
        const val RESULT_DELETE = 4
        /** Where the reading stopped: bookId, page from 0 and offset. */
        const val RESULT_POSITION = 5
        const val RESULT_OFFSET = "offset"
        /** An item of ⋮: action, bookId and the page from 0; the viewer has closed. */
        const val RESULT_MENU = 6
        const val MENU_DYNAMIC = "dynamicHere"
        const val MENU_HIGHLIGHTS = "highlights"
        const val ACTION_HIGHLIGHT = "highlight"
        const val ACTION_NOTE = "note"
        const val ACTION_DYNAMIC = "dynamic"
        private const val LOG_TAG = "PdfViewer"
        private const val STATE_VIEWPORT = "viewport"
        private const val STATE_MARKS = "marks"
        private const val STATE_DELETED = "deleted"
        private const val TOAST_MS = 5000L
        private const val ARROW_WIDTH = 20
        private const val ARROW_HEIGHT = 10
        private const val PICKER_HEIGHT = 268
        private const val DISABLED_ALPHA = 0.4f
        private const val BAR_HEIGHT = 64
        private const val BAR_ANIMATION_MS = 250L
        private const val SELECTION_BAR_HEIGHT = 88

        private fun Intent.getParcelableExtraCompat(name: String): ResultReceiver? =
            if (Build.VERSION.SDK_INT >= 33) getParcelableExtra(name, ResultReceiver::class.java)
            else @Suppress("DEPRECATION") getParcelableExtra(name)

        fun intent(context: Context, path: String) = Intent(context, PdfViewerActivity::class.java)
            .putExtra(EXTRA_PATH, path)
    }
}
