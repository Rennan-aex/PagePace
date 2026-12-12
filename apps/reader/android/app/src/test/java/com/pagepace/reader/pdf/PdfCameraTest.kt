package com.pagepace.reader.pdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PdfCameraTest {
    private val gap = 0.016f

    private fun camera(vararg heights: Float) = PdfCamera(heights).apply { resize(1000, 2000, 100f) }

    @Test
    fun pagesTouchByDefault() {
        val camera = PdfCamera(floatArrayOf(1.5f, 0.5f))
        assertEquals(1.5f, camera.tops[1], 0f)
        assertEquals(2f, camera.documentHeight, 0f)
    }

    @Test
    fun stacksPagesWithTheirOwnProportions() {
        val camera = PdfCamera(floatArrayOf(1.5f, 0.5f, 1f), gap).apply { resize(1000, 2000, 100f) }
        assertEquals(0f, camera.tops[0], 0f)
        assertEquals(1.5f + gap, camera.tops[1], 1e-6f)
        assertEquals(2f + 2 * gap, camera.tops[2], 1e-6f)
        assertEquals(3f + 2 * gap, camera.documentHeight, 1e-6f)
        assertEquals(1, camera.pageAt(1.5f + gap + 0.1f))
        assertEquals(0, camera.pageAt(1.5f + gap / 2))
    }

    @Test
    fun startsUnderTheTopBarAndStopsAtTheLastPage() {
        val camera = camera(1.4f, 1.4f, 1.4f)
        camera.scrollTo(0f, -10f)
        assertEquals(-0.1f, camera.offsetY, 1e-6f)
        camera.scrollTo(0f, 100f)
        assertEquals(camera.documentHeight - 2f, camera.offsetY, 1e-6f)
        assertEquals(2, camera.visiblePages().last)
    }

    @Test
    fun keepsThePointUnderTheFingersWhileZooming() {
        val camera = camera(1.4f, 1.4f)
        camera.scrollTo(0f, 0.5f)
        val before = Pair(camera.offsetX + 300f / camera.scale, camera.offsetY + 700f / camera.scale)
        camera.zoomAround(3f, 300f, 700f)
        assertEquals(3f, camera.zoom, 0f)
        assertEquals(before.first, camera.offsetX + 300f / camera.scale, 1e-5f)
        assertEquals(before.second, camera.offsetY + 700f / camera.scale, 1e-5f)
    }

    @Test
    fun limitsZoomToOneThroughFourAndKeepsThePageAcrossTheScreen() {
        val camera = camera(1.4f)
        camera.zoomAround(9f, 0f, 0f)
        assertEquals(PdfCamera.MAX_ZOOM, camera.zoom, 0f)
        camera.scrollBy(100_000f, 0f)
        assertEquals(0.75f, camera.offsetX, 1e-6f)
        camera.zoomAround(0.2f, 500f, 500f)
        assertEquals(1f, camera.zoom, 0f)
        assertEquals(0f, camera.offsetX, 0f)
    }

    @Test
    fun pinchUsesTheAnchorFromTheGestureStart() {
        val camera = camera(1.4f, 1.4f)
        camera.pinchTo(2f, 0.5f, 1f, 400f, 600f)
        assertEquals(0.5f - 400f / 2000f, camera.offsetX, 1e-6f)
        assertEquals(1f - 600f / 2000f, camera.offsetY, 1e-6f)
    }

    @Test
    fun showsATypedPageAndReportsThePageInTheMiddle() {
        val camera = camera(1.4f, 1.4f, 1.4f, 1.4f)
        camera.showPage(2)
        assertEquals(camera.tops[2] - 0.1f, camera.offsetY, 1e-6f)
        assertEquals(2, camera.currentPage())
        camera.showPage(99)
        assertTrue(camera.offsetY <= camera.maxOffsetY())
        assertEquals(3, camera.visiblePages().last)
    }

    @Test
    fun keepsTheDocumentPositionAcrossRotation() {
        val camera = camera(1.4f, 1.4f, 1.4f)
        camera.restore(0.2f, 1.7f, 2f)
        camera.resize(2000, 1000, 100f)
        assertEquals(1.7f, camera.offsetY, 1e-6f)
        assertEquals(0.2f, camera.offsetX, 1e-6f)
        assertEquals(2f, camera.zoom, 0f)
    }

    @Test
    fun nearbyPagesAddOneNeighbourOnEachSide() {
        val camera = camera(1.4f, 1.4f, 1.4f, 1.4f, 1.4f)
        camera.scrollTo(0f, camera.tops[2] + 0.01f)
        assertEquals(2..3, camera.visiblePages())
        assertEquals(1..4, camera.nearbyPages())
    }
}
