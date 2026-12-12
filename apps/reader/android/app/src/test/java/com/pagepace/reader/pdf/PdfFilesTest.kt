package com.pagepace.reader.pdf

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class PdfFilesTest {
    @get:Rule val temporary = TemporaryFolder()

    @Test
    fun opensOnlyPrivateCopies() {
        val files = temporary.newFolder("files")
        File(files, "pdfs").mkdirs()
        val expected = File(files, "pdfs/abc.pdf").canonicalFile
        assertEquals(expected, PdfFiles.privateCopy(files, "pdfs/abc.pdf"))
        assertEquals(expected, PdfFiles.privateCopy(files, "pdfs/./abc.pdf"))
        for (path in listOf(
            null, "", " ", "abc.pdf", "pdfs/abc.txt", "pdfs/../abc.pdf", "../files/pdfs/x/../../secret.pdf",
            "pdfs/sub/abc.pdf", "/etc/abc.pdf", "pdfs/abc\u0000.pdf",
        )) {
            assertNull(path, PdfFiles.privateCopy(files, path))
        }
    }
}
