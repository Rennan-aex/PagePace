package com.pagepace.m4native

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.TextView

/**
 * Starts one batch run from the foreground (as the real app would) and shows
 * the run's progress. Extras (adb `am start ... --es/--ei/--ef`):
 * file, from, to, skipBelow (percent of ink, negative never skips), run (name)
 * and close=true to drop the task right away, like closing the app.
 */
class StartActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = TextView(this)
        view.textSize = 18f
        view.setPadding(48, 96, 48, 48)
        setContentView(view)
        val extras = intent.extras
        if (extras?.containsKey("file") == true) {
            val service = Intent(this, OcrBatchService::class.java).putExtras(extras)
            startForegroundService(service)
            view.text = "Rodada ${extras.getString("run")} iniciada"
            if (extras.getBoolean("close", false)) finishAndRemoveTask()
        } else {
            view.text = "Inicie pelo adb (scripts/README.md)."
        }
    }
}
