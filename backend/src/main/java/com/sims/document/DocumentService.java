package com.sims.document;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.files.FileService;
import com.sims.files.StoredFile;
import com.sims.files.StoredFileRepository;
import com.sims.placement.Placement;
import com.sims.placement.PlacementQueryService;
import com.sims.placement.PlacementRepository;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

/**
 * M11 Tài liệu liên quan (FR-45; FR-44 via FileService; PA-30). Only the placement's own Student uploads or deletes,
 * and only while the placement is neither Completed nor Cancelled. The assigned Lecturer and the Coordinator read
 * the list (FR-46, PA-11). Company users are not in the documents scope.
 */
@Service
public class DocumentService {

    static final int TITLE_MAX = 200;

    private final DocumentRepository documents;
    private final StoredFileRepository storedFiles;
    private final FileService files;
    private final PlacementQueryService placementScope;
    private final PlacementRepository placements;
    private final AuditService audit;
    private final Clock clock;

    public DocumentService(DocumentRepository documents, StoredFileRepository storedFiles, FileService files,
            PlacementQueryService placementScope, PlacementRepository placements, AuditService audit, Clock clock) {
        this.documents = documents;
        this.storedFiles = storedFiles;
        this.files = files;
        this.placementScope = placementScope;
        this.placements = placements;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Listing list(SimsUserDetails user, Long placementId) {
        requireReader(user);
        Placement placement = placementScope.requireVisible(user, placementId);
        List<Document> rows = documents.findByPlacementIdOrderByUploadedAtDescIdDesc(placementId);
        Map<Long, StoredFile> fileMap = storedFiles.findAllById(rows.stream().map(Document::getFileId).toList())
                .stream().collect(Collectors.toMap(StoredFile::getId, Function.identity()));
        boolean canManage = isOwner(user, placement) && placement.isActive();
        return new Listing(rows.stream().map(d -> view(d, fileMap.get(d.getFileId()))).toList(), canManage);
    }

    @Transactional
    public View upload(SimsUserDetails user, Long placementId, String title, String fileName, byte[] bytes) {
        requireStudent(user);
        Placement placement = lockOwnActive(user, placementId);
        String cleanTitle = title == null ? "" : title.strip();
        if (cleanTitle.isEmpty()) throw FieldRuleException.of("documentTitle", "REQUIRED");
        if (cleanTitle.length() > TITLE_MAX) throw FieldRuleException.of("documentTitle", "TOO_LONG");
        StoredFile file = files.store("file", placement.getId(), fileName, bytes, user.id());
        Instant now = clock.instant();
        Document document = documents.saveAndFlush(new Document(placement.getId(), cleanTitle, file.getId(), now));
        audit.record(user.id(), "DOCUMENT_UPLOADED", "placement", placement.getId(), null, null,
                Map.of("documentId", document.getId(), "title", cleanTitle, "fileName", file.getOriginalName(),
                        "sizeBytes", file.getSizeBytes()));
        return view(document, file);
    }

    @Transactional
    public void delete(SimsUserDetails user, Long documentId) {
        requireStudent(user);
        Document document = documents.findById(documentId).orElseThrow(DocumentService::notFound);
        Placement placement = lockOwnActive(user, document.getPlacementId());
        StoredFile file = storedFiles.findById(document.getFileId()).orElseThrow(DocumentService::notFound);
        documents.delete(document);
        documents.flush();
        files.delete(file);
        audit.record(user.id(), "DOCUMENT_DELETED", "placement", placement.getId(), null,
                Map.of("documentId", document.getId(), "title", document.getTitle(), "fileName", file.getOriginalName()),
                null);
    }

    /**
     * Own placement (otherwise 404, as for any read outside scope), then a row lock so a concurrent cancellation
     * cannot slip between the status check and the write.
     */
    private Placement lockOwnActive(SimsUserDetails user, Long placementId) {
        placementScope.requireVisible(user, placementId);
        Placement placement = placements.lockById(placementId).orElseThrow(DocumentService::notFound);
        if (!placement.isActive()) throw new ApiException(HttpStatus.CONFLICT, "DOCUMENTS_READ_ONLY");
        return placement;
    }

    private static boolean isOwner(SimsUserDetails user, Placement placement) {
        return user.role() == Role.STUDENT && Objects.equals(user.id(), placement.getStudentId());
    }

    private static View view(Document d, StoredFile f) {
        return new View(d.getId(), d.getTitle(), d.getUploadedAt(),
                new FileRef(f.getId(), f.getOriginalName(), f.getContentType(), f.getSizeBytes()));
    }

    private static void requireReader(SimsUserDetails user) {
        if (user == null || user.role() == Role.COMPANY) throw forbidden();
    }

    private static void requireStudent(SimsUserDetails user) {
        if (user == null || user.role() != Role.STUDENT) throw forbidden();
    }

    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    public record FileRef(Long id, String name, String contentType, long sizeBytes) { }
    public record View(Long id, String title, Instant uploadedAt, FileRef file) { }
    /** {@code canManage}: the server's answer to "may this user upload and delete here now?" (the UI only renders it). */
    public record Listing(List<View> items, boolean canManage) { }
}
