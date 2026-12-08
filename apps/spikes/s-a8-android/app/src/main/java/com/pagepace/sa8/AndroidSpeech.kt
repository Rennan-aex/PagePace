package com.pagepace.sa8

import android.content.Context
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

internal class AndroidSpeech(context: Context, private val report: (String) -> Unit) {
    @Volatile private var ready = false
    private var request = 0
    private val engine = TextToSpeech(context) { status ->
        ready = status == TextToSpeech.SUCCESS
        report("android tts ready=$ready")
    }

    init {
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) = event(id, "start")
            override fun onDone(id: String) = event(id, "end")
            @Deprecated("Listener fallback")
            override fun onError(id: String) = event(id, "error")
            override fun onError(id: String, code: Int) = event(id, "error $code")
            override fun onRangeStart(id: String, start: Int, end: Int, frame: Int) =
                event(id, "range $start-$end frame=$frame")
        })
    }

    private fun event(id: String, name: String) =
        report("android tts #$id $name at=${SystemClock.elapsedRealtime()}ms")

    fun speak(text: String, locale: String) {
        if (!ready || engine.setLanguage(Locale.forLanguageTag(locale)) < 0) {
            report("android tts language unavailable")
            return
        }
        val voice = engine.voice
        report("android tts voice=${voice?.name} network=${voice?.isNetworkConnectionRequired}")
        if (engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, (++request).toString()) != TextToSpeech.SUCCESS) {
            report("android tts speak failed")
        }
    }

    fun close() = engine.shutdown()
}
