package com.pagepace.m4native

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.TextView
import org.json.JSONObject
import java.io.File

/**
 * Starts one batch run from the foreground (as the real app would) and shows
 * its progress. Extras (adb `am start ... --es/--ei/--ef`): file, from, to,
 * skipBelow (percent of ink, negative never skips), run (name) and close=true
 * to drop the task right away, like closing the app. Opened from the launcher
 * with no extras, it starts the whole n5 book as run "po" (the PO's check:
 * swipe the app away in Recents and lock the phone).
 */
class StartActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var view: TextView
    private lateinit var run: String

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        view = TextView(this)
        view.textSize = 22f
        view.setPadding(48, 160, 48, 48)
        setContentView(view)
        val extras = intent.extras?.takeIf { it.containsKey("file") } ?: Bundle().apply {
            putString("file", "/sdcard/Documents/PagePace/n5-pt-astrofisica.pdf")
            putString("run", "po")
        }
        run = extras.getString("run") ?: "run"
        val log = File(getExternalFilesDir(null), "$run.jsonl")
        // The launcher icon starts the PO's run only once; reopening just shows progress.
        if (intent.extras?.containsKey("file") == true || !log.exists()) {
            log.delete()
            startForegroundService(Intent(this, OcrBatchService::class.java).putExtras(extras))
        }
        if (extras.getBoolean("close", false)) finishAndRemoveTask()
    }

    override fun onResume() {
        super.onResume()
        handler.post(object : Runnable {
            override fun run() {
                view.text = progress()
                handler.postDelayed(this, 1000)
            }
        })
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacksAndMessages(null)
    }

    private fun progress(): String {
        val last = File(getExternalFilesDir(null), "$run.jsonl").takeIf { it.exists() }
            ?.readLines()?.lastOrNull() ?: return "Começando..."
        val row = JSONObject(last)
        return when (row.optString("event")) {
            "page" -> "Página ${row.getInt("page")} de 319.\n\nPode fechar o app pela tela de apps recentes."
            "end" -> "Terminou: ${row.getInt("done")} páginas."
            "error" -> "Erro: ${row.optString("message")}"
            else -> "Começando..."
        }
    }
}
