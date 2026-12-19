package com.pagepace.reader.pdf

import android.content.Context
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import com.pagepace.reader.ocr.OcrPages
import com.pagepace.reader.ocr.OcrService
import java.io.File
import java.text.NumberFormat

/**
 * The OCR strip at the foot of the standard reading (TELAS-leitor-pdf §4, M4-T03): "Processando
 * texto", "Página X de Y · …" and a bar while the batch OCR runs, with Parar; "Processamento
 * parado" and Continuar once stopped. The reader runs in its own process (A-088), so the strip
 * reads the book's OCR folder on disk every [POLL_MS]: the count is always the saved pages.
 * Parar writes the stop marker the service checks before each page; Continuar lifts it and
 * starts the service again from the saved pages. Hidden for a PDF with text or a finished OCR.
 */
internal class PdfOcrStrip(
    context: Context,
    private val bookId: String,
    private val labels: Labels,
    private val palette: Colors,
) : LinearLayout(context) {
    data class Labels(
        val title: String,
        val body: String,
        val stopped: String,
        val stoppedBody: String,
        val stop: String,
        val resume: String,
    )
    data class Colors(val card: Int, val ink: Int, val ink2: Int, val line: Int, val accent: Int)

    private val density = resources.displayMetrics.density
    private val title = TextView(context)
    private val body = TextView(context)
    private val bar = ProgressBar(context, null, android.R.attr.progressBarStyleHorizontal)
    private val action = TextView(context)
    private val handler = Handler(Looper.getMainLooper())
    private val poll = object : Runnable {
        override fun run() {
            refresh()
            handler.postDelayed(this, POLL_MS)
        }
    }
    private var state: OcrPages.Progress? = null

    init {
        orientation = HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        visibility = View.GONE
        // M5D-T03 (frame 28): a card floating 16 dp from the sides and 24 dp above the foot.
        background = GradientDrawable().apply {
            setColor(palette.card)
            cornerRadius = 16 * density
            setStroke(dp(1).coerceAtLeast(1), palette.ink)
        }
        val inner = dp(16)
        setPadding(inner, inner, inner, inner)
        isClickable = true
        val texts = LinearLayout(context).apply {
            orientation = VERTICAL
            addView(title.apply {
                setTextColor(palette.ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            }, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(4)
            })
            addView(body.apply {
                setTextColor(palette.ink)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                // 21 dp lines, as in the frame: the face already brings about 1.17.
                setLineSpacing(0f, 1.28f)
            })
            addView(bar.apply {
                progressTintList = android.content.res.ColorStateList.valueOf(palette.accent)
                progressBackgroundTintList = android.content.res.ColorStateList.valueOf(palette.line)
            }, LayoutParams(LayoutParams.MATCH_PARENT, dp(3)).apply { topMargin = dp(12) })
        }
        addView(texts, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        addView(action.apply {
            gravity = Gravity.CENTER
            setTextColor(palette.ink)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setPadding(dp(20), 0, dp(20), 0)
            isClickable = true
            isFocusable = true
            background = GradientDrawable().apply {
                cornerRadius = 22 * density
                setStroke((1.5f * density).toInt().coerceAtLeast(1), palette.ink)
            }
            setOnClickListener { toggle() }
        }, LayoutParams(LayoutParams.WRAP_CONTENT, dp(44)).apply { marginStart = dp(12) })
    }

    /** Follows the OCR while the reader is on screen. */
    fun start() {
        handler.removeCallbacks(poll)
        handler.post(poll)
    }

    fun stop() = handler.removeCallbacks(poll)

    private fun folder(): File? = OcrPages.bookDir(context.filesDir, bookId)

    fun refresh() {
        val next = folder()?.let(OcrPages::progress)
        state = next
        visibility = if (next == null) View.GONE else View.VISIBLE
        if (next == null) return
        val number = NumberFormat.getIntegerInstance()
        val total = maxOf(next.total, next.ready)
        title.text = if (next.stopped) labels.stopped else labels.title
        body.text = (if (next.stopped) labels.stoppedBody else labels.body)
            .replace("{x}", number.format(next.ready))
            .replace("{y}", number.format(total))
        bar.max = total.coerceAtLeast(1)
        bar.progress = next.ready
        action.text = if (next.stopped) labels.resume else labels.stop
    }

    private fun toggle() {
        val current = state ?: return
        if (current.stopped) {
            OcrService.resume(context, bookId, labels.title)
        } else {
            folder()?.let { OcrPages.setCancelled(it, true) }
        }
        refresh()
    }

    private fun dp(value: Int) = (value * density).toInt()

    companion object {
        private const val POLL_MS = 1500L
    }
}
