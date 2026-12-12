package com.pagepace.reader.pdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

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
}
