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
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.pagepace.reader.R
import org.json.JSONArray
import org.json.JSONException
import java.text.NumberFormat
import java.util.UUID

/**
 * Standard reading: the original PDF in a process of its own (A-088), opened from the
 * library. Colours and texts come from the web app (tokens.css and TEXTOS.md). With a
 * text selection, the selection bar sends the chosen action and the selection back to the
 * web app through the plugin's receiver (M3-T02). Destacar opens the highlight picker and
 * Nota the note dialog; the new highlight or note is drawn at once and handed to the web
 * app, which saves it (M3-T03). The saved ones come with the intent.
 */
class PdfViewerActivity : ComponentActivity(), PdfPagesView.Listener {
    internal lateinit var pages: PdfPagesView
        private set
    internal lateinit var bar: LinearLayout
        private set
    private lateinit var statusStrip: View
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
    private lateinit var palette: Colors
    private var barShown = true
    private var selectionBarShown = false
    private var bottomInset = 0
    private val density get() = resources.displayMetrics.density
    private val receiver get() = intent.getParcelableExtraCompat(EXTRA_RECEIVER)

    // With a selection, Back ends the selection instead of leaving the book.
    private val endSelection = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = pages.clearSelection()
    }

    // With the note dialog open, Back closes it without saving.
    private val closeNote = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = hideNote()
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
            label("marker"), label("color"), label("apply"), label("marking"), label("newNote"),
            label("saveNote"), labels.note,
        )
        val extraColors = intent.getBundleExtra(EXTRA_MARKING_COLORS) ?: Bundle()
        fun color(key: String, fallback: Int) = if (extraColors.containsKey(key)) extraColors.getInt(key) else fallback
        val ink = getColor(R.color.pagepace_pdf_ink)
        marking = MarkingTheme(
            palette.bg, palette.ink, palette.ink2, palette.card, palette.line,
            color("amber", ink), color("hot1", ink), color("hot2", ink), color("onAmber", ink),
            color("scrim", 0x52000000),
            PdfMarks.COLORS.filter { extraColors.containsKey(it) }.associateWith { extraColors.getInt(it) },
        )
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
        val saved = readMarks(intent.getStringExtra(EXTRA_ANNOTATIONS))
        state?.getString(STATE_MARKS)?.let { sessionMarks += readMarks(it) }
        pages.setMarks(saved.filter { mark -> sessionMarks.none { it.id == mark.id } } + sessionMarks)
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
        failure = documentFailure(file)
        val root = FrameLayout(this).apply {
            setBackgroundColor(palette.bg)
            addView(pages)
            addView(failure, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER,
            ))
            addView(bar, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(BAR_HEIGHT)))
            addView(selectionBar, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(SELECTION_BAR_HEIGHT), Gravity.BOTTOM,
            ))
            addView(picker, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(PICKER_HEIGHT), Gravity.BOTTOM,
            ))
            addView(statusStrip, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0))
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
            bar.setPadding(system.left + dp(16), 0, system.right + dp(16), 0)
            pages.layoutParams = (pages.layoutParams as FrameLayout.LayoutParams).apply {
                leftMargin = system.left
                rightMargin = system.right
            }
            pages.setTopPadding((system.top + dp(BAR_HEIGHT)).toFloat())
            bottomInset = system.bottom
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
        pages.open(file, state?.getFloatArray(STATE_VIEWPORT))
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        if (::pages.isInitialized && pages.pageCount > 0) {
            state.putFloatArray(STATE_VIEWPORT, floatArrayOf(pages.offsetX, pages.offsetY, pages.zoom))
        }
        if (sessionMarks.isNotEmpty()) state.putString(STATE_MARKS, writeMarks(sessionMarks))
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
        val mark = PdfMark(UUID.randomUUID().toString(), selection.page - 1, shares, choice.style, choice.color, note != null)
        sessionMarks += mark
        pages.addMark(mark)
        receiver?.send(RESULT_ANNOTATION, Bundle().apply {
            putString(RESULT_ID, mark.id)
            putString(RESULT_BOOK_ID, bookId)
            putInt(RESULT_PAGE, selection.page)
            putInt(RESULT_PAGE_WIDTH, selection.pageWidth)
            putInt(RESULT_PAGE_HEIGHT, selection.pageHeight)
            putString(RESULT_TEXT, selection.text)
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
        noteOverlay.removeAllViews()
        noteOverlay.addView(noteDialog(selection.text), FrameLayout.LayoutParams(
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
        closeNote.isEnabled = false
        if (Build.VERSION.SDK_INT >= 31) pages.setRenderEffect(null)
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
        background = android.graphics.drawable.LayerDrawable(arrayOf(
            android.graphics.drawable.ColorDrawable(palette.line),
            android.graphics.drawable.InsetDrawable(android.graphics.drawable.ColorDrawable(palette.card), 0, dp(1), 0, 0),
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

    private fun noteDialog(quote: String): View {
        val stroke = (1.5f * density).toInt().coerceAtLeast(1)
        val controls = MarkingControls(this, marking, markingLabels, choice, dp(34)) {}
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
        save = primaryButton(this, marking, markingLabels.saveNote) { saveNote() }.apply {
            isEnabled = false
            alpha = DISABLED_ALPHA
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
            addView(heading(markingLabels.newNote, 24f).apply { setPadding(0, dp(6), 0, 0) })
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
                addView(outlineButton(context, marking, markingLabels.cancel) { hideNote() },
                    LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(52)))
                addView(save, LinearLayout.LayoutParams(0, dp(52), 1f).apply { marginStart = dp(12) })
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
        receiver?.send(RESULT_SELECTION, Bundle().apply {
            putString(RESULT_ACTION, action)
            putInt(RESULT_PAGE, selection.page)
            putInt(RESULT_PAGE_WIDTH, selection.pageWidth)
            putInt(RESULT_PAGE_HEIGHT, selection.pageHeight)
            putString(RESULT_TEXT, selection.text)
            putFloatArray(RESULT_RECTANGLES, rectangles)
        })
        pages.clearSelection()
    }

    private fun selectionBar() = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        visibility = View.INVISIBLE
        // --card with a --line divider on top, like the sheets of the web app.
        background = android.graphics.drawable.LayerDrawable(arrayOf(
            android.graphics.drawable.ColorDrawable(palette.line),
            android.graphics.drawable.InsetDrawable(android.graphics.drawable.ColorDrawable(palette.card), 0, dp(1), 0, 0),
        ))
        isClickable = true
        for ((action, label, icon) in listOf(
            Triple(ACTION_HIGHLIGHT, labels.highlight, StrokeIcon.HIGHLIGHT),
            Triple(ACTION_NOTE, labels.note, StrokeIcon.NOTE),
            Triple(ACTION_DYNAMIC, labels.dynamic, StrokeIcon.DYNAMIC),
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

    private fun selectionButton(label: String, glyph: List<FloatArray>, action: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        contentDescription = label
        isClickable = true
        isFocusable = true
        setOnClickListener { action() }
        addView(View(context).apply {
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            background = android.graphics.drawable.LayerDrawable(arrayOf(
                GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
                },
                StrokeIcon(glyph, palette.ink, density),
            ))
        }, LinearLayout.LayoutParams(dp(48), dp(48)))
        addView(TextView(context).apply {
            text = label
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            gravity = Gravity.CENTER
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setSingleLine()
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(4)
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
            setPadding(dp(8), 0, dp(8), 0)
            isEnabled = false
            background = GradientDrawable().apply {
                cornerRadius = 12 * density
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
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setSingleLine()
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(8), 0, 0, 0)
        }
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(palette.bg)
            addView(back, LinearLayout.LayoutParams(dp(48), dp(48)))
            addView(pageField, LinearLayout.LayoutParams(dp(72), dp(48)).apply { marginStart = dp(12) })
            addView(pageTotal, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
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

        // Selection bar icons (LACUNAS 2026-12-12): marker, note page and play.
        companion object {
            val HIGHLIGHT = listOf(
                floatArrayOf(15f, 4f, 20f, 9f, 11f, 18f, 6f, 18f, 6f, 13f, 15f, 4f),
                floatArrayOf(4f, 21f, 20f, 21f),
            )
            val NOTE = listOf(
                floatArrayOf(5f, 3f, 19f, 3f, 19f, 21f, 5f, 21f, 5f, 3f),
                floatArrayOf(8f, 8f, 16f, 8f),
                floatArrayOf(8f, 12f, 16f, 12f),
                floatArrayOf(8f, 16f, 13f, 16f),
            )
            val DYNAMIC = listOf(floatArrayOf(8f, 5f, 19f, 12f, 8f, 19f, 8f, 5f))
            // The prototype's close: M6 6l12 12M18 6L6 18.
            val CLOSE = listOf(floatArrayOf(6f, 6f, 18f, 18f), floatArrayOf(18f, 6f, 6f, 18f))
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

    companion object {
        const val EXTRA_PATH = "com.pagepace.reader.pdf.PATH"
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
        const val ACTION_HIGHLIGHT = "highlight"
        const val ACTION_NOTE = "note"
        const val ACTION_DYNAMIC = "dynamic"
        private const val LOG_TAG = "PdfViewer"
        private const val STATE_VIEWPORT = "viewport"
        private const val STATE_MARKS = "marks"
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
