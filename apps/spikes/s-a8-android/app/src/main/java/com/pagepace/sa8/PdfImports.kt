package com.pagepace.sa8

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import java.util.concurrent.Executors

internal class PdfImports(context: Context, private val report: (String) -> Unit) {
    private val resolver = context.contentResolver
    private val directory = File(context.filesDir, "probe-library").apply { mkdirs() }
    private val records = context.getSharedPreferences("probe-library", Context.MODE_PRIVATE)
    private val errors = mutableSetOf<String>()

    fun receive(intent: Intent) {
        if (intent.type != "application/pdf") return
        val (kind, uri) = when (intent.action) {
            Intent.ACTION_VIEW -> "view" to intent.data
            Intent.ACTION_SEND -> "send" to (intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                ?: intent.clipData?.takeIf { it.itemCount == 1 }?.getItemAt(0)?.uri)
            else -> return
        }
        checkAndReport(kind) { copy(kind, uri) }
    }

    fun pick(intent: Intent) {
        val uri = intent.data ?: return
        checkAndReport("copy") { copy("copy", uri) }
        checkAndReport("reference") {
            require(uri.scheme == "content")
            require(intent.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
            val previous = records.getString("reference", null)?.let(Uri::parse)
            resolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            check(records.edit().putString("reference", uri.toString()).commit())
            if (previous != null && previous != uri) {
                runCatching { resolver.releasePersistableUriPermission(previous, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
            }
        }
    }

    fun verify() {
        executor.execute(::publish)
    }

    private fun copy(kind: String, uri: Uri?) {
        requireNotNull(uri)
        require(uri.scheme == "content")
        val temporary = File.createTempFile("import-", ".tmp", directory)
        try {
            checkNotNull(resolver.openInputStream(uri)).use { input ->
                temporary.outputStream().use(input::copyTo)
            }
            Files.move(temporary.toPath(), savedFile(kind).toPath(),
                StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        } finally {
            temporary.delete()
        }
    }

    private fun savedFile(kind: String) = File(directory, "$kind.pdf")

    private fun checkAndReport(kind: String, action: () -> Unit) {
        executor.execute {
            runCatching(action).onSuccess { errors.remove(kind) }.onFailure {
                errors.add(kind)
                Log.i(TAG, "file $kind importError=${it.javaClass.simpleName}")
            }
            publish()
        }
    }

    private fun publish() {
        val result = JSONObject()
        for (kind in listOf("view", "send", "copy", "reference")) {
            val reference = records.getString("reference", null)?.let(Uri::parse)
            val source = savedFile(kind)
            if (!source.exists() && (kind != "reference" || reference == null) && kind !in errors) continue
            val verified = runCatching {
                check(kind !in errors)
                if (kind == "reference" && reference != null) {
                    check(resolver.persistedUriPermissions.any { it.uri == reference && it.isReadPermission })
                    checkNotNull(resolver.openInputStream(reference)).use(::measure)
                } else source.inputStream().use(::measure)
            }
            val measurement = verified.getOrNull()
            Log.i(TAG, "file $kind available=${verified.isSuccess} $measurement")
            result.put(kind, JSONObject().put("available", verified.isSuccess).put("measurement", measurement))
        }
        report(result.toString())
    }

    private fun measure(input: InputStream): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = input.copyTo(object : OutputStream() {
            override fun write(value: Int) = digest.update(value.toByte())
            override fun write(buffer: ByteArray, offset: Int, length: Int) = digest.update(buffer, offset, length)
        })
        return "$bytes B ${digest.digest().joinToString("") { "%02x".format(it) }}"
    }

    private companion object {
        val executor = Executors.newSingleThreadExecutor()
    }
}
