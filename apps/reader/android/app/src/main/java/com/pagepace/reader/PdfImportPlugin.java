package com.pagepace.reader;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.OperationCanceledException;
import android.provider.OpenableColumns;
import android.system.ErrnoException;
import android.system.OsConstants;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "PdfImport")
public class PdfImportPlugin extends Plugin {
    private static final String PDF = "application/pdf";
    private static final String TAG = "PdfImport";
    private final ConcurrentLinkedQueue<Uri> sources = new ConcurrentLinkedQueue<>();
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile CopyJob active;
    private Path directory;

    @Override
    public void load() {
        directory = getContext().getFilesDir().toPath().resolve("pdfs");
        worker.execute(() -> {
            if (!Files.isDirectory(directory)) return;
            try (var partials = Files.newDirectoryStream(directory, "import-*.part")) {
                for (Path partial : partials) Files.deleteIfExists(partial);
            } catch (IOException error) {
                Log.w(TAG, "Could not remove stale PDF data", error);
            }
        });
    }

    @PluginMethod
    public void pick(PluginCall call) {
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(PDF)
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(call, picker, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (result.getResultCode() == Activity.RESULT_OK) enqueue(result.getData());
        if (call != null) call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        boolean view = Intent.ACTION_VIEW.equals(action);
        boolean share = Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action);
        if ((view || share) && (PDF.equalsIgnoreCase(type) || (view && type == null))) enqueue(intent);
    }

    private void enqueue(Intent intent) {
        Set<Uri> batch = new LinkedHashSet<>();
        if (intent != null) {
            batch.add(intent.getData());
            var clip = intent.getClipData();
            if (clip != null) {
                for (int i = 0; i < clip.getItemCount(); i++) batch.add(clip.getItemAt(i).getUri());
            }
            if (Intent.ACTION_SEND.equals(intent.getAction())) {
                batch.add(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class));
            } else if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
                var shared = IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri.class);
                if (shared != null) batch.addAll(shared);
            }
        }
        batch.removeIf(uri -> uri == null || !"content".equals(uri.getScheme()));
        sources.addAll(batch);
        if (!batch.isEmpty()) notifyListeners("sourcesAvailable", new JSObject());
    }

    @PluginMethod
    public void copyNext(PluginCall call) {
        if (active != null) {
            call.reject("Another PDF is being imported", "BUSY");
            return;
        }
        Uri source = sources.poll();
        if (source == null) {
            call.resolve();
            return;
        }
        CopyJob job = new CopyJob();
        active = job;
        worker.execute(() -> copy(call, source, job));
    }

    private void copy(PluginCall call, Uri source, CopyJob job) {
        try {
            String fileName = displayName(source);
            var resolver = getContext().getContentResolver();
            try (var partial = new PdfCopy(directory)) {
                String id;
                try (var descriptor = resolver.openAssetFileDescriptor(source, "r", job.signal)) {
                    if (descriptor == null) throw new IOException("Missing PDF source");
                    long size = descriptor.getLength();
                    if (size > directory.toFile().getUsableSpace()) {
                        throw new IOException(new ErrnoException("write", OsConstants.ENOSPC));
                    }
                    try (var input = descriptor.createInputStream()) {
                        id = partial.write(input, size, job.signal::throwIfCanceled);
                    }
                }
                job.publish(partial, id);
            }
            JSObject record = new JSObject();
            record.put("id", job.published.id());
            record.put("title", fileName.replaceFirst("(?i)\\.pdf$", "").trim());
            if (!fileName.isEmpty()) record.put("fileName", fileName);
            record.put("pdfPath", "pdfs/" + job.published.path().getFileName());
            call.resolve(record);
        } catch (IOException | RuntimeException error) {
            active = null;
            String code = job.signal.isCanceled() || error instanceof OperationCanceledException
                ? "CANCELLED" : isNoSpace(error) ? "NO_SPACE" : "COPY_FAILED";
            call.reject("Could not copy PDF", code);
        }
    }

    private String displayName(Uri source) {
        try (Cursor cursor = getContext().getContentResolver().query(
            source, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null
        )) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) {
                return cursor.getString(0);
            }
        } catch (RuntimeException ignored) {
            // Some providers support opening a stream without exposing metadata.
        }
        return "";
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        CopyJob job = active;
        if (job != null) job.cancel();
        call.resolve();
    }

    @PluginMethod
    public void finish(PluginCall call) {
        CopyJob job = active;
        PdfCopy.Published published = job == null ? null : job.published;
        if (published == null || !published.id().equals(call.getString("id"))) {
            call.reject("No matching PDF import");
            return;
        }
        try {
            if (published.created() && Boolean.FALSE.equals(call.getBoolean("keep"))) {
                Files.deleteIfExists(published.path());
            }
            call.resolve();
        } catch (IOException error) {
            call.reject("Could not remove the unpublished PDF");
        } finally {
            active = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        CopyJob job = active;
        if (job != null) job.cancel();
        worker.shutdown();
    }

    private static boolean isNoSpace(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof ErrnoException errno && errno.errno == OsConstants.ENOSPC) return true;
        }
        return false;
    }

    private static class CopyJob {
        private final CancellationSignal signal = new CancellationSignal();
        private volatile PdfCopy.Published published;

        synchronized void publish(PdfCopy partial, String id) throws IOException {
            signal.throwIfCanceled();
            published = partial.publish(id);
        }

        synchronized void cancel() {
            if (published == null) signal.cancel();
        }
    }
}
