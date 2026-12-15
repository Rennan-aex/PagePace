package com.pagepace.reader.pdf

import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView

/** Colours of the current theme for the highlight picker and the note dialog (tokens.css). */
internal data class MarkingTheme(
    val bg: Int,
    val ink: Int,
    val ink2: Int,
    val card: Int,
    val line: Int,
    val amber: Int,
    val hot1: Int,
    val hot2: Int,
    val onAmber: Int,
    val scrim: Int,
    /** The `--hl-*` colours by name ([PdfMarks.COLORS]). */
    val marks: Map<String, Int>,
)

/** Catalogue texts of the picker and the note dialog (TEXTOS.md). */
internal data class MarkingLabels(
    val highlight: String,
    val close: String,
    val cancel: String,
    val underline: String,
    val half: String,
    val marker: String,
    val none: String,
    val color: String,
    val apply: String,
    val marking: String,
    val newNote: String,
    val saveNote: String,
    val note: String,
) {
    fun styleName(style: String) = when (style) {
        "underline" -> underline
        "marker" -> marker
        PdfMarks.NOTE_ONLY -> none
        else -> half
    }
}

/** The style and colour chosen last; the picker and the dialog start from it. */
internal class MarkingChoice(var style: String = PdfMarks.DEFAULT_STYLE, var color: String = PdfMarks.DEFAULT_COLOR)

private fun Context.dp(value: Float) = (value * resources.displayMetrics.density).toInt()

/**
 * The three style buttons and the five colour dots of TELAS-leitor-pdf §2: a style button
 * shows "Aa" with the style in the chosen colour; the chosen colour has a ring.
 */
internal class MarkingControls(
    context: Context,
    private val theme: MarkingTheme,
    labels: MarkingLabels,
    private val choice: MarkingChoice,
    colorSize: Int,
    // The note dialog adds "none" (only the note line); the highlight picker keeps three.
    private val styleList: List<String> = PdfMarks.STYLES,
    private val changed: () -> Unit,
) {
    private val samples = ArrayList<StyleSample>()
    private val styleButtons = ArrayList<LinearLayout>()
    private val dots = ArrayList<View>()
    private val stroke = context.dp(1.5f).coerceAtLeast(1)

    val styles = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        val names = styleList.map { labels.styleName(it) }
        styleList.forEachIndexed { index, style ->
            val sample = StyleSample(context, theme, style)
            samples += sample
            val button = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                isClickable = true
                isFocusable = true
                contentDescription = names[index]
                setOnClickListener {
                    choice.style = style
                    refresh()
                    changed()
                }
                addView(sample, LinearLayout.LayoutParams(context.dp(32f), context.dp(20f)))
                addView(TextView(context).apply {
                    text = names[index]
                    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                    gravity = Gravity.CENTER
                    setTextColor(theme.ink)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setSingleLine()
                    ellipsize = TextUtils.TruncateAt.END
                }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            }
            styleButtons += button
            addView(button, LinearLayout.LayoutParams(0, context.dp(52f), 1f).apply {
                if (index > 0) marginStart = context.dp(8f)
            })
        }
    }

    val colors = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
        PdfMarks.COLORS.forEachIndexed { index, color ->
            val dot = View(context).apply {
                isClickable = true
                isFocusable = true
                // "Cor de destaque 1" … "5": the catalogue has no colour names.
                contentDescription = "${labels.color} ${index + 1}"
                setOnClickListener {
                    choice.color = color
                    refresh()
                    changed()
                }
            }
            dots += dot
            // The ring sits 2 dp outside the dot, so each dot gets 4 dp more on every side.
            val size = colorSize + context.dp(8f)
            addView(dot, LinearLayout.LayoutParams(size, size).apply {
                if (index > 0) marginStart = context.dp(14f) - context.dp(8f)
            })
        }
    }

    init {
        refresh()
    }

    fun refresh() {
        // 2 dp ring, 2 dp gap, then the dot (the prototype's outline-offset).
        val inset = styles.context.dp(4f)
        styleList.forEachIndexed { index, style ->
            val selected = style == choice.style
            styleButtons[index].isSelected = selected
            styleButtons[index].background = GradientDrawable().apply {
                cornerRadius = styles.context.dp(12f).toFloat()
                setStroke(stroke, if (selected) theme.ink else theme.line)
            }
            samples[index].color = theme.marks[choice.color] ?: theme.amber
        }
        PdfMarks.COLORS.forEachIndexed { index, color ->
            val selected = color == choice.color
            dots[index].isSelected = selected
            dots[index].background = android.graphics.drawable.LayerDrawable(arrayOf(
                GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    if (selected) setStroke(styles.context.dp(2f), theme.ink)
                },
                android.graphics.drawable.InsetDrawable(
                    GradientDrawable().apply {
                        shape = GradientDrawable.OVAL
                        setColor(theme.marks[color] ?: theme.amber)
                    },
                    inset,
                ),
            ))
        }
    }
}

/** "Aa" in a serif face with the style drawn in [color] (the prototype's `.stb b`). */
internal class StyleSample(context: Context, private val theme: MarkingTheme, private val style: String) : View(context) {
    var color: Int = theme.amber
        set(value) {
            field = value
            invalidate()
        }
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 15f, resources.displayMetrics)
        textAlign = Paint.Align.CENTER
    }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }

    init {
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    override fun onDraw(canvas: Canvas) {
        val width = text.measureText(SAMPLE)
        val metrics = text.fontMetrics
        val baseline = height / 2f - (metrics.ascent + metrics.descent) / 2f
        val left = (this.width - width) / 2f
        val right = left + width
        val top = baseline + metrics.ascent * 0.8f
        val bottom = baseline + metrics.descent
        fill.color = color
        when (style) {
            "marker" -> canvas.drawRect(left, top, right, bottom, fill)
            "half" -> canvas.drawRect(left, (top + bottom) / 2f, right, bottom, fill)
            PdfMarks.NOTE_ONLY -> {
                // The note line of the page, in small: faded ink, round dashes.
                line.color = theme.ink
                line.alpha = PdfMarks.NOTE_LINE_ALPHA
                line.strokeWidth = context.dp(1.2f).coerceAtLeast(1).toFloat()
                line.pathEffect = DashPathEffect(floatArrayOf(context.dp(4f).toFloat(), context.dp(3f).toFloat()), 0f)
                val y = bottom + context.dp(1.5f)
                canvas.drawLine(left, y, right, y, line)
            }
            else -> canvas.drawRect(left, bottom - context.dp(2f), right, bottom, fill)
        }
        text.color = if (style == "marker") theme.onAmber else theme.ink
        canvas.drawText(SAMPLE, this.width / 2f, baseline, text)
    }

    private companion object {
        // Not a word: the sample letters of the prototype.
        const val SAMPLE = "Aa"
    }
}

/** Primary button: `--hot` gradient, `--on-amber` text, 52 dp, radius 26 (DESIGN §4). */
internal fun primaryButton(context: Context, theme: MarkingTheme, label: String, action: () -> Unit) =
    TextView(context).apply {
        text = label
        gravity = Gravity.CENTER
        setTextColor(theme.onAmber)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        typeface = Typeface.DEFAULT_BOLD
        setSingleLine()
        ellipsize = TextUtils.TruncateAt.END
        setPadding(context.dp(16f), 0, context.dp(16f), 0)
        isClickable = true
        isFocusable = true
        background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(theme.hot1, theme.hot2)).apply {
            cornerRadius = context.dp(26f).toFloat()
        }
        setOnClickListener { action() }
    }

/** Outline button: `--ink` border 1.5, radius 26 (DESIGN §4). */
internal fun outlineButton(context: Context, theme: MarkingTheme, label: String, action: () -> Unit) =
    TextView(context).apply {
        text = label
        gravity = Gravity.CENTER
        setTextColor(theme.ink)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        setSingleLine()
        setPadding(context.dp(22f), 0, context.dp(22f), 0)
        isClickable = true
        isFocusable = true
        background = GradientDrawable().apply {
            cornerRadius = context.dp(26f).toFloat()
            setStroke(context.dp(1.5f).coerceAtLeast(1), theme.ink)
        }
        setOnClickListener { action() }
    }
