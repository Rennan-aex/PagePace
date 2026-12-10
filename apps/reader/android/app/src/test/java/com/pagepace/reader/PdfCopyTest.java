package com.pagepace.reader;

import static org.junit.Assert.*;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.CancellationException;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class PdfCopyTest {
    @Rule public TemporaryFolder temporary = new TemporaryFolder();

    @Test
    public void keepsAnIdenticalPrivateCopyAfterTheSourceIsGone() throws IOException {
        Path source = temporary.newFile().toPath();
        Path directory = temporary.newFolder().toPath();
        byte[] bytes = "abc".getBytes(StandardCharsets.UTF_8);
        Files.write(source, bytes);
        PdfCopy.Published first;
        try (var copy = new PdfCopy(directory); var input = Files.newInputStream(source)) {
            String id = copy.write(input, Files.size(source), () -> {});
            assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", id);
            assertFalse(Files.exists(directory.resolve(id + ".pdf")));
            first = copy.publish(id);
            assertTrue(first.created());
        }
        try (var copy = new PdfCopy(directory); var input = Files.newInputStream(source)) {
            String id = copy.write(input, -1, () -> {});
            PdfCopy.Published duplicate = copy.publish(id);
            assertEquals(first.path(), duplicate.path());
            assertFalse(duplicate.created());
        }
        Files.delete(source);
        assertArrayEquals(bytes, Files.readAllBytes(first.path()));
        try (var files = Files.list(directory)) {
            assertEquals(1, files.count());
        }
    }

    @Test
    public void dropsPartialDataOnProviderFailure() throws IOException {
        Path directory = temporary.newFolder().toPath();
        var input = new InputStream() {
            int chunks;

            @Override public int read() throws IOException {
                throw new IOException("Read by chunk");
            }

            @Override public int read(byte[] buffer) throws IOException {
                if (chunks++ > 0) throw new IOException("Provider disconnected");
                return 1;
            }
        };
        assertThrows(IOException.class, () -> {
            try (var copy = new PdfCopy(directory)) {
                copy.write(input, -1, () -> {});
            }
        });
        assertEmpty(directory);
    }

    @Test
    public void dropsPartialDataOnCancellation() throws IOException {
        Path directory = temporary.newFolder().toPath();
        var input = new ByteArrayInputStream(new byte[128 * 1024]);
        assertThrows(CancellationException.class, () -> {
            try (var copy = new PdfCopy(directory)) {
                copy.write(input, -1, () -> {
                    if (input.available() < 128 * 1024) throw new CancellationException();
                });
            }
        });
        assertEmpty(directory);
    }

    @Test
    public void rejectsAnEarlyEndFromAKnownSizeSource() throws IOException {
        Path directory = temporary.newFolder().toPath();
        assertThrows(IOException.class, () -> {
            try (var copy = new PdfCopy(directory)) {
                copy.write(new ByteArrayInputStream(new byte[8]), 9, () -> {});
            }
        });
        assertEmpty(directory);
    }

    private static void assertEmpty(Path directory) throws IOException {
        try (var files = Files.list(directory)) {
            assertEquals(0, files.count());
        }
    }
}
