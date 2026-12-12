package com.pagepace.reader.pdf

import java.io.File
import java.io.IOException

/** The viewer only opens the app's private PDF copies (A-056, A-088). */
internal object PdfFiles {
    const val DIRECTORY = "pdfs"

    /**
     * Resolves a library path such as `pdfs/<sha256>.pdf` inside [filesDir].
     * Returns null for anything that would leave the private PDF folder.
     */
    fun privateCopy(filesDir: File, relativePath: String?): File? {
        if (relativePath.isNullOrBlank() || relativePath.contains('\u0000')) return null
        return try {
            val folder = File(filesDir, DIRECTORY).canonicalFile
            val file = File(filesDir, relativePath).canonicalFile
            file.takeIf { it.parentFile == folder && it.name.endsWith(".pdf", ignoreCase = true) }
        } catch (error: IOException) {
            null
        }
    }
}
