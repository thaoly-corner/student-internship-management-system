package com.sims.files;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Local-disk storage (ARCHITECTURE.md 3.6, A4 provisional). Keys are random UUIDs; the original name is kept only in
 * the database, so a file name can never choose a path. Bytes are written inside the caller's transaction and removed
 * again if it rolls back; a delete happens only after the deleting transaction commits.
 */
@Component
public class FileStorage {

    private static final Logger LOG = LoggerFactory.getLogger(FileStorage.class);

    private final Path root;

    public FileStorage(@Value("${sims.storage.root}") String root) {
        this.root = Path.of(root == null || root.isBlank() ? "./data/files" : root).toAbsolutePath().normalize();
    }

    /** Writes the (already validated) bytes and returns their key. Requires an active transaction. */
    public String write(byte[] bytes) {
        String key = UUID.randomUUID().toString();
        Path target = resolve(key);
        try {
            Files.createDirectories(root);
            Path temp = Files.createTempFile(root, "upload-", ".part");
            try {
                Files.write(temp, bytes);
                Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not store file", ex);
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) deleteQuietly(key);
            }
        });
        return key;
    }

    /** Removes the bytes once the current transaction commits (the row is gone by then). */
    public void deleteAfterCommit(String key) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                deleteQuietly(key);
            }
        });
    }

    public Resource read(String key) {
        Path path = resolve(key);
        if (!Files.isRegularFile(path)) throw new IllegalStateException("Stored file is missing: " + key);
        return new FileSystemResource(path);
    }

    public boolean exists(String key) {
        return Files.isRegularFile(resolve(key));
    }

    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.getParent().equals(root)) throw new IllegalArgumentException("Invalid storage key");
        return path;
    }

    private void deleteQuietly(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException ex) {
            LOG.warn("Could not delete stored file {}", key, ex);
        }
    }
}
