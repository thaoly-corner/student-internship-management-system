package com.sims.files;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;

import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.sims.common.error.ApiException;
import com.sims.finalreport.FinalReportRepository;
import com.sims.placement.PlacementQueryService;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

/**
 * Stores and serves placement files (FR-44, FR-46). Callers decide who may upload; this service validates the file,
 * writes it, and decides who may download it: the placement's Student, its assigned Lecturer and the Coordinator.
 * Company users are not listed for documents in the SRS (FR-46, user flow §6), so they are refused.
 */
@Service
public class FileService {

    private final StoredFileRepository files;
    private final FinalReportRepository finalReports;
    private final FileValidator validator;
    private final FileStorage storage;
    private final PlacementQueryService placements;
    private final Clock clock;

    public FileService(StoredFileRepository files, FileValidator validator, FileStorage storage,
            PlacementQueryService placements, Clock clock, FinalReportRepository finalReports) {
        this.files = files;
        this.finalReports = finalReports;
        this.validator = validator;
        this.storage = storage;
        this.placements = placements;
        this.clock = clock;
    }

    /** Validates first, so a refused file is never written. Must join the caller's transaction (rollback cleanup). */
    @Transactional(propagation = Propagation.MANDATORY)
    public StoredFile store(String field, Long placementId, String originalName, byte[] bytes, Long uploaderId) {
        String contentType = validator.validate(field, originalName, bytes);
        String key = storage.write(bytes);
        return files.saveAndFlush(new StoredFile(placementId, cleanName(originalName), contentType, bytes.length, key,
                sha256(bytes), uploaderId, clock.instant()));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void delete(StoredFile file) {
        files.delete(file);
        files.flush();
        storage.deleteAfterCommit(file.getStorageKey());
    }

    @Transactional(readOnly = true)
    public Download download(SimsUserDetails user, Long id) {
        if (user == null || user.role() == Role.COMPANY) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        StoredFile file = files.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"));
        placements.requireVisible(user, file.getPlacementId());
        finalReports.findByStoredFileId(id).ifPresent(report -> {
            var current = finalReports.findFirstByPlacementIdOrderByVersionDesc(report.getPlacementId());
            if (current.isEmpty() || !current.get().getId().equals(report.getId()))
                throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND");
        });
        return new Download(file, storage.read(file.getStorageKey()));
    }

    /** The browser's name without any path, trimmed to the column size; never used to build a disk path. */
    static String cleanName(String name) {
        String base = name == null ? "" : name.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).strip();
        if (base.isEmpty()) base = "tep";
        return base.length() <= 255 ? base : base.substring(base.length() - 255);
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public record Download(StoredFile file, Resource resource) { }
}
