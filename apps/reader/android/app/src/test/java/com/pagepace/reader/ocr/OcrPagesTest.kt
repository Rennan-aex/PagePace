package com.pagepace.reader.ocr

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class OcrPagesTest {
    @get:Rule val temporary = TemporaryFolder()

    private val id = "a".repeat(64)

    @Test
    fun keepsEachBookInItsOwnFolder() {
        val files = temporary.newFolder("files")
        assertEquals(File(files, "ocr/$id"), OcrPages.bookDir(files, id))
        for (bad in listOf(null, "", "../x", "A".repeat(64), "a".repeat(63), "$id/..")) {
            assertNull(bad, OcrPages.bookDir(files, bad))
        }
        assertEquals("page-0001.json", OcrPages.pageName(0))
        assertEquals("page-0320.json", OcrPages.pageName(319))
    }

    @Test
    fun countsOnlyThePagesSavedFromTheFirst() {
        val dir = temporary.newFolder("book")
        assertEquals(0, OcrPages.readyCount(dir, 3))
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(0)), "{}")
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(1)), "{}")
        // A temporary file of an interrupted page never counts.
        File(dir, OcrPages.pageName(2) + ".tmp").writeText("{")
        assertEquals(2, OcrPages.readyCount(dir, 3))
        assertEquals(1, OcrPages.readyCount(dir, 1))
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(2)), "{}")
        assertEquals(3, OcrPages.readyCount(dir, 3))
        assertFalse(File(dir, OcrPages.pageName(2) + ".tmp").exists())
    }

    @Test
    fun rewritesAPageInPlace() {
        val file = File(temporary.newFolder("book"), OcrPages.pageName(0))
        OcrPages.writeAtomically(file, "{\"a\":1}")
        OcrPages.writeAtomically(file, "{\"a\":2}")
        assertEquals("{\"a\":2}", file.readText())
    }

    @Test
    fun writesThePageAsTheExtractorInput() {
        val json = OcrPages.pageJson(
            4, 1200, 1800,
            listOf(
                listOf(OcrPages.Word("Olá,", 10, 20, 60, 44, 91.234f), OcrPages.Word("\"mundo\"\\", 70, 20, 150, 44, 120f)),
                emptyList(),
                listOf(OcrPages.Word("tab\tnew\nline\u0001", 10, 60, 90, 84, -3f)),
            ),
        )
        assertEquals(
            "{\"index\":4,\"imageWidth\":1200,\"imageHeight\":1800,\"lines\":[" +
                "{\"words\":[{\"text\":\"Olá,\",\"bbox\":{\"x0\":10,\"y0\":20,\"x1\":60,\"y1\":44},\"confidence\":91.23}," +
                "{\"text\":\"\\\"mundo\\\"\\\\\",\"bbox\":{\"x0\":70,\"y0\":20,\"x1\":150,\"y1\":44},\"confidence\":100.00}]}," +
                "{\"words\":[{\"text\":\"tab\\tnew\\nline\\u0001\",\"bbox\":{\"x0\":10,\"y0\":60,\"x1\":90,\"y1\":84},\"confidence\":0.00}]}" +
                "]}",
            json,
        )
        assertEquals("{\"index\":0,\"imageWidth\":2,\"imageHeight\":3,\"lines\":[]}", OcrPages.pageJson(0, 2, 3, emptyList()))
    }

    @Test
    fun skipsOnlyBlankPagesOnALightBackground() {
        val white = 0xFFFFFF
        val black = 0x000000
        val blank = IntArray(10_000) { white }
        val (ink, background) = OcrPages.inkCheck(blank)
        assertEquals(0.0, ink, 0.0)
        assertEquals(255, background)
        assertTrue(OcrPages.isBlank(ink, background))

        val text = IntArray(10_000) { if (it % 50 == 0) black else white }
        val (textInk, textBackground) = OcrPages.inkCheck(text)
        assertEquals(2.0, textInk, 0.0)
        assertFalse(OcrPages.isBlank(textInk, textBackground))

        // A dark cover is never skipped, even with no "ink" darker than its background.
        val cover = IntArray(10_000) { 0x202020 }
        val (coverInk, coverBackground) = OcrPages.inkCheck(cover)
        assertEquals(0.0, coverInk, 0.0)
        assertFalse(OcrPages.isBlank(coverInk, coverBackground))
    }

    @Test
    fun stoppingDuringAPageDropsItAndKeepsTheSavedOnes() {
        val dir = temporary.newFolder("stop")
        val saved = mutableListOf<Int>()
        val done = OcrPages.recognizeRemaining(
            dir,
            5,
            stop = { OcrPages.isCancelled(dir) },
            recognize = { index ->
                // The user stops while the third page is being recognised.
                if (index == 2) OcrPages.setCancelled(dir, true)
                "{\"index\":$index}"
            },
            saved = { saved += it },
        )
        assertEquals(2, done)
        assertEquals(listOf(1, 2), saved)
        assertEquals(2, OcrPages.readyCount(dir, 5))
        assertFalse(File(dir, OcrPages.pageName(2)).exists())
        assertFalse(File(dir, OcrPages.pageName(2) + ".tmp").exists())
    }

    @Test
    fun resumingStartsAfterTheSavedPagesAndNeverRedoesThem() {
        val dir = temporary.newFolder("resume")
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(0)), "{\"index\":0}")
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(1)), "{\"index\":1}")
        OcrPages.setCancelled(dir, true)
        assertTrue(OcrPages.isCancelled(dir))
        // A stopped book does not move until Continuar lifts the stop.
        assertEquals(2, OcrPages.recognizeRemaining(dir, 4, { OcrPages.isCancelled(dir) }, { error("ran") }, {}))
        OcrPages.setCancelled(dir, false)
        assertFalse(OcrPages.isCancelled(dir))
        val recognised = mutableListOf<Int>()
        val done = OcrPages.recognizeRemaining(dir, 4, { OcrPages.isCancelled(dir) }, { recognised += it; "{}" }, {})
        assertEquals(4, done)
        assertEquals(listOf(2, 3), recognised)
        assertEquals("{\"index\":0}", File(dir, OcrPages.pageName(0)).readText())
    }

    @Test
    fun theReaderStripShowsOnlyAnUnfinishedOcr() {
        val dir = temporary.newFolder("strip")
        assertNull(OcrPages.progress(dir))
        OcrPages.writeAtomically(File(dir, OcrPages.JOB_FILE), "{}")
        assertNull(OcrPages.progress(dir))
        OcrPages.writeAtomically(File(dir, OcrPages.META_FILE), "{\"total\":2}")
        assertEquals(OcrPages.Progress(0, 2, false), OcrPages.progress(dir))
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(0)), "{}")
        OcrPages.setCancelled(dir, true)
        assertEquals(OcrPages.Progress(1, 2, true), OcrPages.progress(dir))
        OcrPages.writeAtomically(File(dir, OcrPages.pageName(1)), "{}")
        assertNull(OcrPages.progress(dir))
    }

    @Test
    fun readsThePageTotalFromTheMeta() {
        val dir = temporary.newFolder("meta")
        assertEquals(-1, OcrPages.metaTotal(dir))
        OcrPages.writeAtomically(File(dir, OcrPages.META_FILE), "{\"total\":319,\"engine\":\"x\"}")
        assertEquals(319, OcrPages.metaTotal(dir))
        File(dir, OcrPages.META_FILE).writeText("{")
        assertEquals(-1, OcrPages.metaTotal(dir))
    }
}
