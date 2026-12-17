package com.pagepace.reader.pdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Locale
import java.util.TimeZone

class PdfMarksTest {
    @Test
    fun turnsPointsIntoSharesOfThePage() {
        val shares = PdfMarks.shares(floatArrayOf(60f, 160f, 300f, 200f, 60f, 200f, 120f, 240f), 600, 800)
        assertEquals(listOf(Share(0.1f, 0.2f, 0.5f, 0.25f), Share(0.1f, 0.25f, 0.2f, 0.3f)), shares)
    }

    @Test
    fun clampsToThePageAndDropsEmptyRectangles() {
        val shares = PdfMarks.shares(floatArrayOf(-10f, 160f, 700f, 200f, 50f, 50f, 50f, 90f), 600, 800)
        assertEquals(listOf(Share(0f, 0.2f, 1f, 0.25f)), shares)
        assertEquals(emptyList<Share>(), PdfMarks.shares(floatArrayOf(1f, 1f, 2f, 2f), 0, 800))
    }

    @Test
    fun readsAMarkSentByTheWebApp() {
        val mark = PdfMarks.mark("n1", 2, floatArrayOf(0.1f, 0.2f, 0.5f, 0.25f), "marker", "green", true)
        assertEquals(PdfMark("n1", 2, listOf(Share(0.1f, 0.2f, 0.5f, 0.25f)), "marker", "green", true), mark)
    }

    @Test
    fun dropsMalformedMarks() {
        val rect = floatArrayOf(0.1f, 0.2f, 0.5f, 0.25f)
        assertNull(PdfMarks.mark("", 0, rect, "half", "yellow", false))
        assertNull(PdfMarks.mark("a", -1, rect, "half", "yellow", false))
        assertNull(PdfMarks.mark("a", 0, floatArrayOf(), "half", "yellow", false))
        assertNull(PdfMarks.mark("a", 0, floatArrayOf(0.1f, 0.2f, 0.5f), "half", "yellow", false))
        assertNull(PdfMarks.mark("a", 0, rect, "strike", "yellow", false))
        assertNull(PdfMarks.mark("a", 0, rect, "half", "red", false))
        assertNull(PdfMarks.mark("a", 0, floatArrayOf(0.1f, 0.2f, 1.5f, 0.25f), "half", "yellow", false))
        assertNull(PdfMarks.mark("a", 0, floatArrayOf(0.5f, 0.2f, 0.1f, 0.25f), "half", "yellow", false))
    }

    @Test
    fun keepsTheNoteTextAndDatesOnlyForNotes() {
        val rect = floatArrayOf(0.1f, 0.2f, 0.5f, 0.25f)
        val note = PdfMarks.mark("n1", 0, rect, "half", "yellow", true, "Ler de novo.", 1L, 2L)
        assertEquals("Ler de novo.", note?.noteText)
        assertEquals(2L, note?.updatedAt)
        assertNull(PdfMarks.mark("h1", 0, rect, "half", "yellow", false, "x")?.noteText)
    }

    @Test
    fun keepsTheNoteOnlyStyleOnlyOnNotes() {
        val rect = floatArrayOf(0.1f, 0.2f, 0.5f, 0.25f)
        assertEquals("none", PdfMarks.mark("n2", 0, rect, "none", "blue", true, "Line only.")?.style)
        assertNull(PdfMarks.mark("h2", 0, rect, "none", "blue", false))
        assertEquals(listOf("underline", "half", "marker", "none"), PdfMarks.NOTE_STYLES)
    }

    @Test
    fun findsEveryMarkUnderATapFromTopToBottom() {
        val low = PdfMark("low", 1, listOf(Share(0.1f, 0.5f, 0.9f, 0.55f)), "half", "yellow", false)
        val high = PdfMark("high", 1, listOf(Share(0.2f, 0.4f, 0.6f, 0.45f), Share(0.1f, 0.45f, 0.5f, 0.52f)), "marker", "blue", true)
        val other = PdfMark("other", 2, listOf(Share(0f, 0f, 1f, 1f)), "half", "yellow", false)
        val marks = listOf(low, high, other)
        assertEquals(listOf(high, low), PdfMarks.marksAt(marks, 1, 0.3f, 0.51f, 0f, 0f))
        assertEquals(listOf(low), PdfMarks.marksAt(marks, 1, 0.8f, 0.56f, 0.02f, 0.02f))
        assertEquals(emptyList<PdfMark>(), PdfMarks.marksAt(marks, 1, 0.8f, 0.7f, 0.02f, 0.02f))
        assertEquals(Share(0.1f, 0.4f, 0.9f, 0.55f), PdfMarks.bounds(listOf(low, high)))
    }

    @Test
    fun writesDatesLikeTheWebApp() {
        val utc = TimeZone.getTimeZone("UTC")
        val millis = 1_797_084_000_000L // 2026-12-12T14:00:00Z
        assertEquals(
            "Criada em 12 dez 2026 · 14:00",
            PdfMarks.dated("Criada em {date} · {time}", millis, "d 'de' MMM 'de' y", "HH:mm", Locale("pt", "BR"), utc),
        )
        assertEquals(
            "Created Dec 12, 2026 · 14:00",
            PdfMarks.dated("Created {date} · {time}", millis, "MMM d, y", "HH:mm", Locale.US, utc),
        )
    }

    @Test
    fun readsThePassageBoxesOfVerOriginal() {
        val boxes = PdfMarks.passageBoxes(floatArrayOf(3f, 50f, 600f, 450f, 720f, 4f, 50f, 60f, 450f, 140f))
        assertEquals(listOf(PassageBox(3, 50f, 600f, 450f, 720f), PassageBox(4, 50f, 60f, 450f, 140f)), boxes)
        assertEquals(emptyList<PassageBox>(), PdfMarks.passageBoxes(null))
        assertEquals(emptyList<PassageBox>(), PdfMarks.passageBoxes(floatArrayOf(1f, 2f, 3f)))
        // Negative or fractional page, empty box and NaN are dropped.
        val odd = floatArrayOf(-1f, 0f, 0f, 9f, 9f, 1.5f, 0f, 0f, 9f, 9f, 2f, 5f, 5f, 5f, 9f, 2f, Float.NaN, 0f, 9f, 9f)
        assertEquals(emptyList<PassageBox>(), PdfMarks.passageBoxes(odd))
    }

    @Test
    fun underlinesEveryLineInsideThePassageBox() {
        val box = PassageBox(0, 50f, 100f, 450f, 160f)
        val lines = floatArrayOf(
            50f, 80f, 450f, 95f, // the line above: middle out of the box
            60f, 100f, 450f, 118f,
            50f, 120f, 450f, 138f,
            50f, 140f, 200f, 158f,
            50f, 170f, 450f, 188f, // the line below
        )
        val inside = PdfMarks.passageLines(box, lines)
        assertEquals(listOf(60f, 100f, 450f, 118f, 50f, 120f, 450f, 138f, 50f, 140f, 200f, 158f), inside.toList())
        assertEquals(listOf(50f, 100f, 450f, 160f), PdfMarks.passageLines(box, FloatArray(0)).toList())
    }

    @Test
    fun drawsTheUnderlineLineByLineFromLeftToRight() {
        val first = Share(0.1f, 0.2f, 0.5f, 0.22f)
        val second = Share(0.1f, 0.23f, 0.3f, 0.25f)
        val third = Share(0.1f, 0.05f, 0.5f, 0.07f)
        val lines = listOf(0 to listOf(first, second), 1 to listOf(third))
        assertEquals(emptyList<Pair<Int, List<Share>>>(), PdfMarks.drawnUnderline(lines, 0f))
        // Total width 1.0: a quarter covers most of the first line only.
        assertEquals(listOf(0 to listOf(first.copy(right = 0.35f))), PdfMarks.drawnUnderline(lines, 0.25f))
        val most = PdfMarks.drawnUnderline(lines, 0.8f)
        assertEquals(listOf(first, second), most[0].second)
        assertEquals(1, most[1].first)
        assertEquals(0.3f, most[1].second.single().right, 1e-5f)
        assertEquals(lines, PdfMarks.drawnUnderline(lines, 1f))
    }

    @Test
    fun joinsThePiecesOfALineAndKeepsAShortLastLine() {
        val box = PassageBox(6, 56.69f, 431.95f, 555.3f, 473.75f)
        // Words of three lines in any order; the last line ends halfway; a word of the next
        // paragraph, and a word of the next column that is cut to the box.
        val pieces = floatArrayOf(
            300f, 446.3f, 555f, 459.5f,
            56.69f, 432f, 300f, 445.2f,
            56.69f, 460.5f, 250f, 473.7f,
            300f, 432f, 555.2f, 445.2f,
            56.69f, 446.3f, 299f, 459.5f,
            56.69f, 489f, 300f, 500f,
            540f, 432f, 590f, 445.2f,
        )
        val lines = PdfMarks.passageLines(box, pieces).toList()
        assertEquals(12, lines.size)
        assertEquals(listOf(56.69f, 432f, 555.3f, 445.2f), lines.subList(0, 4))
        assertEquals(listOf(56.69f, 446.3f, 555f, 459.5f), lines.subList(4, 8))
        assertEquals(listOf(56.69f, 460.5f, 250f), lines.subList(8, 11))
        assertEquals(473.8f, lines[11], 0.01f)
        assertEquals(0, PdfMarks.passageLines(box, FloatArray(0), fallback = false).size)
    }

    @Test
    fun findsTheShortLastLineThatACornerSelectionMisses() {
        val box = PassageBox(6, 56.69f, 431.95f, 555.3f, 473.75f)
        val full = floatArrayOf(56f, 433f, 558f, 446f, 57f, 449f, 555f, 462f)
        // Like the Redmi: an end point past the text of the last line (it ends at x 250)
        // stops the selection at the end of the second line.
        val select = { x: Float ->
            if (x > 250f) full else full + floatArrayOf(57f, 465f, x, 478f)
        }
        val lines = PdfMarks.passageLines(box, PdfMarks.selectToLastLine(box, select))
        assertEquals(3, lines.size / 4)
        val end = lines[10]
        assertTrue("last line ends at $end", end in 240f..250f)
        // A full last line is found by the corner selection alone.
        val whole = floatArrayOf(56f, 433f, 558f, 446f, 57f, 449f, 555f, 462f, 57f, 465f, 554f, 478f)
        assertEquals(whole.toList(), PdfMarks.selectToLastLine(box) { whole }.toList())
    }

    @Test
    fun joinsTheLinesOfTheSelectedQuote() {
        assertEquals(
            "um cartão-postal — e nele a foto de uma praia com uma larga faixa",
            PdfMarks.quote("um cartão-\r\npostal — e nele a foto de uma praia com\numa\r\nlarga faixa  "),
        )
        assertEquals("sem quebra", PdfMarks.quote("sem quebra"))
    }

    @Test
    fun keepsTheUnderlineOfALineWithoutDescendersLevelWithTheOthers() {
        // Sofia, p. 10 on the Redmi: "De onde vem o mundo?" (221 to 234) has no descender.
        val box = PassageBox(9, 40f, 159.98f, 555.38f, 270.97f)
        val rows = floatArrayOf(
            74f, 164f, 142f, 181f, 74f, 183f, 358f, 200f, 74f, 202f, 175f, 217f,
            74f, 221f, 245f, 234f, 74f, 240f, 555f, 257f, 40f, 259f, 400f, 276f,
        )
        val lines = PdfMarks.passageLines(box, rows)
        assertEquals(6, lines.size / 4)
        assertEquals(238f, lines[15])
        assertEquals(219f, lines[11])
        assertEquals(181f, lines[3])
    }

    @Test
    fun startsAtTheFirstLineWhenTheBoxCornerIsAboveIt() {
        // What the Redmi returned for "— Acho que vou subir…" (Sofia, p. 6): the box starts
        // at 750.9, the first line's letters at about 756, and a start at the corner
        // selected from the second line on (REV-X01).
        val box = PassageBox(5, 40f, 750.9f, 555.28f, 785.9f)
        // Like Pdfium: a start left of the indented first line (letters from x 58) or above
        // its letters (from y 755) is taken as the start of the second line.
        val select = { startX: Float, startY: Float, x: Float ->
            val end = floatArrayOf(40f, 773f, x, 790f)
            if (startY < 755f || startX < 58f) end else floatArrayOf(maxOf(58f, startX), 756f, 555f, 772f) + end
        }
        val skipped = PdfMarks.selectToLastLine(box) { x -> select(box.left + 1f, box.top + 1f, x) }
        assertEquals(773f, PdfMarks.passageLines(box, skipped)[1])
        val lines = PdfMarks.passageLines(box, PdfMarks.selectFromFirstLine(box, select))
        assertEquals(2, lines.size / 4)
        assertEquals(756f, lines[1])
        assertTrue("first line starts at ${lines[0]}", lines[0] in 58f..59f)
        // A box that starts at its letters keeps the corner selection.
        val tight = PassageBox(5, 40f, 755f, 555.28f, 785.9f)
        val whole = floatArrayOf(58f, 756f, 555f, 772f, 40f, 773f, 555f, 790f)
        assertEquals(whole.toList(), PdfMarks.selectFromFirstLine(tight) { _, _, _ -> whole }.toList())
    }

    @Test
    fun putsTheLastLineBottomOnTheLineSpacing() {
        // What the Redmi returned for page 8 of the philosophy book: the last line,
        // "courses.", has no ascender nor descender, so its rectangle is lower and shorter.
        val box = PassageBox(7, 56.69f, 209.75f, 555.3f, 282.35f)
        val rows = floatArrayOf(
            57f, 211f, 555f, 224f, 57f, 227f, 555f, 239f, 57f, 242f, 555f, 255f,
            57f, 258f, 555f, 270f, 57f, 276f, 96f, 285.5f,
        )
        val lines = PdfMarks.passageLines(box, rows).toList()
        assertEquals(285f, lines[19], 0.01f)
        assertEquals(270f, lines[15], 0.01f)
        // Page 7, paragraph 5: the last line came back 9 points tall, ending at 474.
        val other = PassageBox(6, 56.69f, 431.95f, 555.3f, 473.75f)
        val three = floatArrayOf(56f, 433f, 558f, 446f, 57f, 449f, 558f, 462f, 57f, 465f, 232f, 474f)
        assertEquals(478f, PdfMarks.passageLines(other, three)[11], 0.01f)
        // Two lines: the spacing comes from the height of the first one.
        val two = floatArrayOf(57f, 100f, 555f, 110f, 57f, 113f, 200f, 120f)
        assertEquals(122f, PdfMarks.passageLines(PassageBox(0, 50f, 95f, 560f, 125f), two)[7], 0.01f)
    }

    // REV-X02: the Rebus page 22 rows the Redmi gives (whole points) and their baselines.
    private val rebusRows = floatArrayOf(
        57f, 442f, 556f, 457f, 57f, 460f, 556f, 473f, 57f, 476f, 556f, 488f, 57f, 491f, 556f, 504f,
        57f, 507f, 556f, 519f, 57f, 522f, 556f, 534f,
    )
    private val rebusBaselines = floatArrayOf(454f, 469f, 485f, 500f, 516f, 531f)

    @Test
    fun underlinesEveryRowAtTheSameDistanceBelowItsBaseline() {
        val box = PassageBox(21, 56.69f, 440.36f, 555.3f, 623.46f)
        val lines = PdfMarks.passageLines(box, rebusRows, baselines = rebusBaselines)
        val bottoms = (0 until 6).map { lines[it * 4 + 3] }
        // The real baselines are 15.4 points apart: so are the underlines, rounding undone.
        (1 until 6).forEach { assertEquals(15.4f, bottoms[it] - bottoms[it - 1], 0.15f) }
        // The usual row height is 13: the underline sits a quarter of it below the baseline.
        assertEquals(454.06f + 13f * PdfMarks.UNDERLINE_DROP, bottoms[0], 0.5f)
    }

    @Test
    fun aShortSecondRowGetsTheSameDistanceAsTheFirst() {
        // Curinga page 6: "fugiu para Atenas..." has no line spacing to copy; the old guess
        // put its underline through the letters.
        val box = PassageBox(5, 85.1f, 152.78f, 526.52f, 185.54f)
        val rows = floatArrayOf(85f, 156f, 527f, 168f, 85f, 176f, 189f, 189f)
        val lines = PdfMarks.passageLines(box, rows, baselines = floatArrayOf(165f, 186f))
        assertEquals(lines[3] - 165f, lines[7] - 186f, 0.01f)
        assertTrue(lines[7] > 186f)
    }

    @Test
    fun aSavedMarkGetsItsBottomsTheSameDistanceBelowItsBaselines() {
        // Three lines rounded unevenly by Android; the middle one holds two rectangles.
        val rows = floatArrayOf(
            100f, 200f, 400f, 214f,
            100f, 215f, 250f, 228f,
            250f, 216f, 400f, 229f,
            100f, 230f, 300f, 245f,
        )
        val levels = PdfMarks.leveled(rows, floatArrayOf(211f, 225.6f, 225.6f, 240.2f))!!
        val gaps = listOf(levels[3] - 211f, levels[7] - 225.6f, levels[11] - 225.6f, levels[15] - 240.2f)
        gaps.forEach { assertEquals(gaps[0], it, 0.01f) }
        assertEquals(levels[7], levels[11], 0.001f)
        assertEquals(100f, levels[0], 0f)
        assertEquals(250f, levels[8], 0f)
    }

    @Test
    fun aMarkWithoutBaselinesIsLeftAsSaved() {
        val rows = floatArrayOf(100f, 200f, 400f, 214f, 100f, 215f, 250f, 228f)
        assertEquals(null, PdfMarks.leveled(rows, floatArrayOf(Float.NaN, Float.NaN)))
    }

    @Test
    fun aRowReallyOffTheLineKeepsItsOwnBaseline() {
        val baselines = rebusBaselines.copyOf().also { it[3] += 6f }
        val fitted = PdfMarks.fitBaselines((0 until 6).toList(), baselines.toList(), 6)
        assertEquals(506f, fitted[3], 0.01f)
        assertEquals(469.4f, fitted[1], 0.5f)
    }

    @Test
    fun withoutEnoughBaselinesTheRowsAreGuessedAsBefore() {
        val box = PassageBox(21, 56.69f, 440.36f, 555.3f, 623.46f)
        val unknown = FloatArray(6) { Float.NaN }.also { it[0] = 454f }
        assertNull(PdfMarks.onBaselines(PdfMarks.passageRows(box, rebusRows), unknown))
        assertEquals(
            PdfMarks.passageLines(box, rebusRows).toList(),
            PdfMarks.passageLines(box, rebusRows, baselines = unknown).toList(),
        )
        // A baseline outside its row (a selection end on another line) does not count.
        val stray = rebusBaselines.copyOf().also { it[2] = 700f }
        val lines = PdfMarks.passageLines(box, rebusRows, baselines = stray)
        assertEquals(15.4f * 2, lines[11] - lines[3], 0.3f)
    }

    @Test
    fun notesOnOneRowShareOneDotInTheColourOfTheFirst() {
        val a = PdfMark("a", 0, listOf(Share(0.6f, 0.30f, 0.8f, 0.32f)), "half", "pink", true, "later")
        val b = PdfMark("b", 0, listOf(Share(0.2f, 0.301f, 0.4f, 0.321f), Share(0.1f, 0.33f, 0.5f, 0.35f)), "marker", "green", true, "first")
        val plain = PdfMark("c", 0, listOf(Share(0.1f, 0.30f, 0.2f, 0.32f)), "half", "yellow", false)
        val below = PdfMark("d", 0, listOf(Share(0.1f, 0.50f, 0.3f, 0.52f)), "underline", "blue", true, "lower")
        val other = PdfMark("e", 1, listOf(Share(0.6f, 0.30f, 0.8f, 0.32f)), "none", "orange", true, "next page")
        val dots = PdfMarks.noteDots(listOf(a, plain, below, other, b))
        assertEquals(listOf(listOf("b", "a"), listOf("d"), listOf("e")), dots.map { dot -> dot.marks.map { it.id } })
        // The leftmost note of the row gives the colour; a plain highlight has no dot.
        assertEquals(listOf("green", "blue", "orange"), dots.map { it.color })
        assertEquals(0.311f, dots[0].middle, 0.001f)
    }

    @Test
    fun theNoteEdgeIsTheSameColourDarker() {
        // --hl-yellow #ffd84d keeps its hue at 68%.
        val edge = PdfMarks.noteEdge(0xFFFFD84D.toInt())
        assertEquals(0xFF.toInt(), edge ushr 24)
        assertEquals((0xFF * PdfMarks.NOTE_EDGE_SHADE).toInt(), (edge shr 16) and 0xFF)
        assertEquals((0xD8 * PdfMarks.NOTE_EDGE_SHADE).toInt(), (edge shr 8) and 0xFF)
        assertEquals((0x4D * PdfMarks.NOTE_EDGE_SHADE).toInt(), edge and 0xFF)
    }

    // REV-X03: three rows of a block; a split passage starts on row 2 and ends on row 3.
    private val blockRows = floatArrayOf(
        50f, 100f, 500f, 112f,
        50f, 120f, 500f, 132f,
        50f, 140f, 300f, 152f,
    )

    @Test
    fun trimsTheRowsOfASplitPassageToItsEdges() {
        val start = floatArrayOf(220f, 121f, 260f, 131f)
        val end = floatArrayOf(250f, 141f, 280f, 151f)
        assertEquals(
            listOf(220f, 120f, 500f, 132f, 50f, 140f, 280f, 152f),
            PdfMarks.trimRows(blockRows, start, end).toList(),
        )
        assertEquals(
            listOf(50f, 100f, 500f, 112f, 50f, 120f, 260f, 132f),
            PdfMarks.trimRows(blockRows, null, floatArrayOf(240f, 122f, 260f, 130f)).toList(),
        )
    }

    @Test
    fun keepsTheRowsWhenAnEdgeIsOffOrOutOfOrder() {
        assertEquals(blockRows.toList(), PdfMarks.trimRows(blockRows, null, null).toList())
        assertEquals(blockRows.toList(), PdfMarks.trimRows(blockRows, floatArrayOf(0f, 300f, 10f, 310f), null).toList())
        val late = floatArrayOf(60f, 141f, 90f, 151f)
        val early = floatArrayOf(60f, 101f, 90f, 111f)
        assertEquals(blockRows.toList(), PdfMarks.trimRows(blockRows, late, early).toList())
    }

    @Test
    fun aSplitInsideOneRowKeepsThatPieceOfTheRow() {
        val row = floatArrayOf(50f, 100f, 500f, 112f)
        assertEquals(
            listOf(200f, 100f, 320f, 112f),
            PdfMarks.trimRows(row, floatArrayOf(200f, 101f, 230f, 111f), floatArrayOf(290f, 101f, 320f, 111f)).toList(),
        )
    }

    @Test
    fun testsTheMiddleOfARectangleAgainstThePassageBox() {
        val box = PassageBox(0, 40f, 90f, 520f, 160f)
        assertTrue(PdfMarks.insideBox(box, 50f, 100f, 500f, 112f))
        assertTrue(!PdfMarks.insideBox(box, 50f, 150f, 500f, 180f))
        assertTrue(!PdfMarks.insideBox(box, 530f, 100f, 560f, 112f))
    }

    @Test
    fun flashRisesFastAndFadesOutWithoutAPlateau() {
        assertEquals(0f, PdfMarks.flashOpacity(0f), 0f)
        // Exponential rise: almost nothing at first, the peak at 250 ms.
        assertTrue(PdfMarks.flashOpacity(125f) < 0.05f)
        assertTrue(PdfMarks.flashOpacity(225f) > 0.4f)
        assertEquals(1f, PdfMarks.flashOpacity(PdfMarks.FLASH_RISE_MS), 0.001f)
        // Ease-out fall at once: 100 ms after the peak it is already lower.
        assertTrue(PdfMarks.flashOpacity(350f) < 0.8f)
        assertTrue(PdfMarks.flashOpacity(750f) < 0.2f)
        assertTrue(PdfMarks.flashOpacity(1200f) > 0f)
        assertEquals(0f, PdfMarks.flashOpacity(PdfMarks.FLASH_TOTAL_MS), 0f)
        // Never up again on the way down.
        var previous = 1f
        var t = 260f
        while (t < PdfMarks.FLASH_TOTAL_MS) {
            val level = PdfMarks.flashOpacity(t)
            assertTrue(level <= previous)
            previous = level
            t += 10f
        }
    }
}
