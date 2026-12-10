package com.pagepace.reader;

import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

final class PdfCopy implements AutoCloseable {
    record Published(String id, Path path, boolean created) {}

    private final Path partial;

    PdfCopy(Path directory) throws IOException {
        Files.createDirectories(directory);
        partial = Files.createTempFile(directory, "import-", ".part");
    }

    String write(InputStream source, long expectedSize, Runnable checkCancelled) throws IOException {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }

        long copied = 0;
        try (var file = new FileOutputStream(partial.toFile());
             var output = new DigestOutputStream(file, digest)) {
            byte[] buffer = new byte[64 * 1024];
            while (true) {
                checkCancelled.run();
                int count = source.read(buffer);
                if (count == -1) break;
                output.write(buffer, 0, count);
                copied += count;
            }
            checkCancelled.run();
            file.getFD().sync();
        }
        if (copied == 0 || (expectedSize >= 0 && copied != expectedSize)) {
            throw new IOException("Incomplete PDF source");
        }
        StringBuilder id = new StringBuilder(64);
        for (byte part : digest.digest()) id.append(String.format(Locale.ROOT, "%02x", part & 0xff));
        return id.toString();
    }

    Published publish(String id) throws IOException {
        Path target = partial.resolveSibling(id + ".pdf");
        // The Android worker serializes imports and both paths are on the same filesystem.
        if (Files.exists(target)) return new Published(id, target, false);
        try {
            Files.move(partial, target, StandardCopyOption.ATOMIC_MOVE);
            return new Published(id, target, true);
        } catch (FileAlreadyExistsException error) {
            return new Published(id, target, false);
        }
    }

    @Override
    public void close() throws IOException {
        Files.deleteIfExists(partial);
    }
}
