package com.pagepace.reader.pdf

import com.pagepace.reader.ocr.OcrPages
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class OcrLayerTest {
    private fun word(text: String, x0: Int, y0: Int, x1: Int, y1: Int) = OcrPages.Word(text, x0, y0, x1, y1, 90f)

    // A 300 x 400 point page recognized at 2 pixels per point (OcrPages.SCALE).
    private val lines = listOf(
        listOf(word("Primeira", 100, 100, 260, 130), word("linha", 280, 100, 380, 130)),
        listOf(word("segunda", 100, 160, 240, 190), word("linha.", 260, 160, 370, 190)),
    )
    private val layer = OcrLayer.project(600, 800, 300f, 400f, lines)

    @Test
    fun projectsPixelBoxesIntoPagePoints() {
        val first = layer.words.first()
        assertEquals(OcrLayer.Word("Primeira", 50f, 50f, 130f, 65f, 0), first)
        // A page drawn at another width keeps the boxes in the same share of the page.
        val wide = OcrLayer.project(600, 800, 600f, 800f, lines).words.first()
        assertEquals(OcrLayer.Word("Primeira", 100f, 100f, 260f, 130f, 0), wide)
    }

    @Test
    fun keepsTheReadingOrderWhicheverEndMoves() {
        val forward = layer.select(1, 2)!!
        val backward = layer.select(2, 1)!!
        assertEquals("linha\nsegunda", forward.text)
        assertEquals(forward.text, backward.text)
        assertEquals(1, backward.start)
        assertEquals(2, backward.end)
        assertEquals("Primeira linha\nsegunda linha.", layer.select(0, 3)!!.text)
    }

    @Test
    fun drawsOneRectanglePerLineAndHangsTheHandlesOnTheWords() {
        val selected = layer.select(0, 3)!!
        assertEquals(2, selected.rectangles.size)
        assertArrayEquals(floatArrayOf(50f, 50f, 190f, 65f), selected.rectangles[0], 0.001f)
        assertArrayEquals(floatArrayOf(50f, 80f, 185f, 95f), selected.rectangles[1], 0.001f)
        assertEquals(50f, selected.startX)
        assertEquals(65f, selected.startY)
        assertEquals(185f, selected.endX)
        assertEquals(95f, selected.endY)
    }

    @Test
    fun aLongPressMustHitAWord() {
        assertEquals(0, layer.wordAt(60f, 55f))
        // Just around the box still counts; the empty margin does not.
        assertEquals(1, layer.wordAt(190f + OcrLayer.TOLERANCE - 1f, 60f))
        assertNull(layer.wordAt(10f, 10f))
        assertNull(layer.wordAt(60f, 72f))
    }

    @Test
    fun aMovingHandleTakesTheNearestWord() {
        // Between the lines, closer to the second one.
        assertEquals(3, layer.nearestWord(290f, 78f))
        // Above the page text and left of every word.
        assertEquals(0, layer.nearestWord(0f, 0f))
        // Below everything.
        assertEquals(3, layer.nearestWord(400f, 399f))
    }

    @Test
    fun leavesOutWordsWithoutTextOrBox() {
        val broken = OcrLayer.project(
            600, 800, 300f, 400f,
            listOf(
                listOf(word(" ", 100, 100, 160, 130), word("ok", 200, 100, 260, 130), word("zero", 0, 0, 0, 0)),
                listOf(word("invertido", 300, 200, 100, 180)),
                emptyList(),
                listOf(word("fim", 100, 300, 160, 330)),
            ),
        )
        assertEquals(listOf("ok", "fim"), broken.words.map { it.text })
        // The empty lines do not count: "fim" is on the second kept line.
        assertEquals(listOf(0, 1), broken.words.map { it.line })
        assertEquals("ok\nfim", broken.select(0, 1)!!.text)
    }

    @Test
    fun aPageWithoutWordsOrSizeSelectsNothing() {
        val blank = OcrLayer.project(600, 800, 300f, 400f, emptyList())
        assertTrue(blank.isEmpty)
        assertNull(blank.wordAt(10f, 10f))
        assertNull(blank.nearestWord(10f, 10f))
        assertNull(blank.select(0, 0))
        assertTrue(OcrLayer.project(0, 800, 300f, 400f, lines).isEmpty)
        assertNull(layer.select(0, 9))
    }
}
