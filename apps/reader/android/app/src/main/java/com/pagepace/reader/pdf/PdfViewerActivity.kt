package com.pagepace.reader.pdf

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.ResultReceiver
import android.os.SystemClock
import android.util.Log
import android.text.InputType
import android.text.TextUtils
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
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.pagepace.reader.R
import java.text.NumberFormat

/**
 * Standard reading: the original PDF in a process of its own (A-088), opened from the
 * library. Colours and texts come from the web app (tokens.css and TEXTOS.md). With a
 * text selection, the selection bar sends the chosen action and the selection back to the
 * web app through the plugin's receiver (M3-T02).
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
        enableEdgeToEdge()
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !palette.dark
            isAppearanceLightNavigationBars = !palette.dark
        }

        pages = PdfPagesView(
            this, getColor(R.color.pagepace_pdf_paper), getColor(R.color.pagepace_pdf_ink),
            palette.selection, labels.retry, labels.pageError, this,
        )
        bar = topBar()
        selectionBar = selectionBar()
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
            addView(statusStrip, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0))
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
            insets
        }
        // Before Android 9 the first focusable view takes focus on its own; the page field
        // would then stop following the scroll. The root keeps that focus instead.
        root.isFocusableInTouchMode = true
        setContentView(root)
        root.requestFocus()
        onBackPressedDispatcher.addCallback(this, endSelection)
        pages.open(file, state?.getFloatArray(STATE_VIEWPORT))
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        if (::pages.isInitialized && pages.pageCount > 0) {
            state.putFloatArray(STATE_VIEWPORT, floatArrayOf(pages.offsetX, pages.offsetY, pages.zoom))
        }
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
        showSelectionBar(selection != null)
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
            addView(selectionButton(label, icon) { sendSelection(action) },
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
        /** A [ResultReceiver] in the app process that gets the selection actions. */
        const val EXTRA_RECEIVER = "com.pagepace.reader.pdf.RECEIVER"
        const val RESULT_SELECTION = 1
        const val RESULT_ACTION = "action"
        const val RESULT_PAGE = "page"
        const val RESULT_PAGE_WIDTH = "pageWidth"
        const val RESULT_PAGE_HEIGHT = "pageHeight"
        const val RESULT_TEXT = "text"
        const val RESULT_RECTANGLES = "rects"
        const val ACTION_HIGHLIGHT = "highlight"
        const val ACTION_NOTE = "note"
        const val ACTION_DYNAMIC = "dynamic"
        private const val LOG_TAG = "PdfViewer"
        private const val STATE_VIEWPORT = "viewport"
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
