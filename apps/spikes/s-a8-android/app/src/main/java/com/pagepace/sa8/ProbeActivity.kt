package com.pagepace.sa8

import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Rect
import android.os.Bundle
import android.util.Log
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

private const val HOST = "appassets.androidplatform.net"
internal const val TAG = "PagePaceSA8"

class ProbeActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var surface: FrameLayout
    private lateinit var imports: PdfImports
    private lateinit var voice: AndroidSpeech
    private var reading = false
    private var fullscreen = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        imports = PdfImports(this, ::showImports)
        voice = AndroidSpeech(this, ::report)
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            addJavascriptInterface(Controls(), "AndroidProbe")
            webViewClient = Assets()
        }
        surface = FrameLayout(this).apply {
            addView(web)
            setOnApplyWindowInsetsListener { view, insets ->
                val areas = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                view.setPadding(areas.left, areas.top, areas.right, areas.bottom)
                Log.i(TAG, "bars status=${insets.isVisible(WindowInsets.Type.statusBars())} " +
                    "navigation=${insets.isVisible(WindowInsets.Type.navigationBars())}")
                insets
            }
        }
        setContentView(surface)
        onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) {
            Log.i(TAG, "back reading=$reading fullscreen=$fullscreen")
            when {
                fullscreen -> updateFullscreen(false)
                reading -> {
                    setReader(false)
                    web.evaluateJavascript("showReader(false)", null)
                }
                else -> finish()
            }
        }
        web.loadUrl("https://$HOST/index.html")
        if (state == null) imports.receive(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        imports.receive(intent)
    }

    @Deprecated("Platform picker result for this isolated probe")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == PICK_PDF && resultCode == RESULT_OK && data != null) imports.pick(data)
    }

    override fun onDestroy() {
        voice.close()
        stopService(Intent(this, OcrService::class.java))
        (web.parent as? FrameLayout)?.removeView(web)
        web.destroy()
        super.onDestroy()
    }

    private fun setReader(enabled: Boolean) {
        reading = enabled
        if (!enabled) {
            surface.systemGestureExclusionRects = emptyList()
            if (fullscreen) updateFullscreen(false)
        }
    }

    private fun updateFullscreen(enabled: Boolean) {
        fullscreen = enabled
        window.insetsController?.apply {
            systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            if (enabled) hide(WindowInsets.Type.systemBars()) else show(WindowInsets.Type.systemBars())
        }
    }

    private fun showImports(json: String) = runOnUiThread {
        if (!isDestroyed) web.evaluateJavascript("showImports(${JSONObject.quote(json)})", null)
    }

    private fun report(message: String) {
        Log.i(TAG, message)
        runOnUiThread {
            if (::web.isInitialized && !isDestroyed) {
                web.evaluateJavascript("showReport(${JSONObject.quote(message)})", null)
            }
        }
    }

    private inner class Controls {
        @JavascriptInterface
        fun showReader(enabled: Boolean) = runOnUiThread { setReader(enabled) }

        @JavascriptInterface
        fun exclude(top: Int, bottom: Int) = runOnUiThread {
            surface.systemGestureExclusionRects = if (reading && top in 0 until web.height && bottom > top) {
                val touchWidth = (48 * resources.displayMetrics.density).toInt().coerceAtMost(web.width)
                listOf(Rect(web.right - touchWidth, web.top + top,
                    surface.width, web.top + bottom.coerceAtMost(web.height)))
            } else emptyList()
            Log.i(TAG, "edge exclusion=${surface.systemGestureExclusionRects}")
        }

        @JavascriptInterface
        fun fullscreen() = runOnUiThread { if (reading) updateFullscreen(!fullscreen) }

        @JavascriptInterface
        fun select() = runOnUiThread {
            startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/pdf"
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            }, PICK_PDF)
        }

        @JavascriptInterface
        fun verifyFiles() = imports.verify()

        @JavascriptInterface
        fun speak(text: String, locale: String) = runOnUiThread { voice.speak(text, locale) }

        @JavascriptInterface
        fun service(enabled: Boolean) = runOnUiThread {
            val intent = Intent(this@ProbeActivity, OcrService::class.java)
            if (enabled) startForegroundService(intent) else stopService(intent)
        }

        @JavascriptInterface
        fun notificationTitle(title: String) = runOnUiThread {
            title.takeIf { it.isNotBlank() }?.let { OcrService.notificationTitle = it }
        }

        @JavascriptInterface
        fun log(message: String) {
            Log.i(TAG, message)
        }
    }

    private inner class Assets : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val uri = request.url
            val path = uri.path.orEmpty().removePrefix("/")
            if (uri.scheme == "https" && uri.host == HOST && ".." !in path) {
                val content = when (path.substringAfterLast('.')) {
                    "html" -> "text/html"
                    "css" -> "text/css"
                    "js" -> "text/javascript"
                    else -> "application/octet-stream"
                }
                try {
                    return WebResourceResponse(content, "UTF-8", assets.open(path))
                } catch (_: java.io.IOException) {
                    // Missing probe assets should fail without falling back to the network.
                }
            }
            return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null)
        }

        override fun onPageFinished(view: WebView, url: String) = imports.verify()
    }

    private companion object {
        const val PICK_PDF = 1
    }
}
