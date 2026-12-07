package com.pagepace.sa3kotlin

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ProgressBar

class PdfActivity : Activity() {
    internal lateinit var viewer: PdfView
        private set
    private lateinit var progress: ProgressBar
    private var documentUri: Uri? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        progress = ProgressBar(this).apply { visibility = View.GONE }
        viewer = PdfView(this, { progress.visibility = View.GONE }, ::showError)
        val root = FrameLayout(this).apply {
            fitsSystemWindows = true
            addView(viewer)
            addView(progress, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER,
            ))
        }
        setContentView(root)
        val restored = state?.getString("document")?.let(Uri::parse)
        if (restored != null) {
            openPdf(restored)
        } else if (state == null && intent.action == Intent.ACTION_MAIN) {
            pickPdf()
        }
    }

    internal fun openPdf(uri: Uri) {
        documentUri = uri
        progress.visibility = View.VISIBLE
        viewer.open(uri)
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        state.putString("document", documentUri?.toString())
    }

    private fun pickPdf() {
        startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/pdf"
        }, PICK_PDF)
    }

    @Deprecated("Uses the platform Activity API")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request, result, data)
        if (request != PICK_PDF) return
        val uri = data?.data
        if (result == RESULT_OK && uri != null) openPdf(uri) else if (documentUri == null) finish()
    }

    private fun showError() {
        if (isFinishing || isDestroyed) return
        progress.visibility = View.GONE
        AlertDialog.Builder(this)
            .setMessage(R.string.pdf_page_error)
            .setPositiveButton(R.string.retry) { _, _ -> pickPdf() }
            .show()
    }

    override fun onDestroy() {
        viewer.close()
        super.onDestroy()
    }

    private companion object {
        const val PICK_PDF = 1
    }
}
