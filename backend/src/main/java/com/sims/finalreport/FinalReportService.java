package com.sims.finalreport;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.files.FileService;
import com.sims.files.StoredFile;
import com.sims.files.StoredFileRepository;
import com.sims.placement.Placement;
import com.sims.placement.CompletionService;
import com.sims.placement.PlacementQueryService;
import com.sims.placement.PlacementRepository;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

@Service
public class FinalReportService {
    private final FinalReportRepository reports;
    private final StoredFileRepository storedFiles;
    private final FileService files;
    private final PlacementQueryService scope;
    private final PlacementRepository placements;
    private final AuditService audit;
    private final Clock clock;
    private final CompletionService completion;
    public FinalReportService(FinalReportRepository reports, StoredFileRepository storedFiles, FileService files,
            PlacementQueryService scope, PlacementRepository placements, AuditService audit, Clock clock, CompletionService completion) {
        this.reports = reports; this.storedFiles = storedFiles; this.files = files; this.scope = scope;
        this.placements = placements; this.audit = audit; this.clock = clock; this.completion = completion;
    }
    @Transactional(readOnly = true)
    public Listing list(SimsUserDetails user, Long placementId) {
        requireReader(user);
        Placement p = scope.requireVisible(user, placementId);
        List<View> items = reports.findByPlacementIdOrderByVersionDesc(placementId).stream().map(r -> view(r,
                storedFiles.findById(r.getStoredFileId()).orElseThrow())).toList();
        return new Listing(items, user.role() == Role.STUDENT && p.isActive());
    }
    @Transactional
    public View submit(SimsUserDetails user, Long placementId, String name, byte[] bytes) {
        if (user == null || user.role() != Role.STUDENT) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        Placement p = placements.lockById(placementId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"));
        scope.requireVisible(user, placementId);
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "FINAL_REPORT_READ_ONLY");
        int version = reports.findFirstByPlacementIdOrderByVersionDesc(placementId).map(r -> r.getVersion() + 1).orElse(1);
        StoredFile file = files.store("file", placementId, name, bytes, user.id());
        FinalReport report = reports.saveAndFlush(new FinalReport(placementId, file.getId(), version, clock.instant(), user.id()));
        audit.record(user.id(), version == 1 ? "FINAL_REPORT_SUBMITTED" : "FINAL_REPORT_RESUBMITTED", "placement",
                placementId, null, null, Map.of("reportId", report.getId(), "version", version, "fileName", file.getOriginalName()));
        completion.processLocked(p);
        return view(report, file);
    }
    private static void requireReader(SimsUserDetails user) {
        if (user == null || user.role() == Role.COMPANY) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
    }
    private static View view(FinalReport report, StoredFile file) {
        return new View(report.getId(), report.getVersion(), report.getSubmittedAt(), report.getSubmittedBy(),
                new FileRef(file.getId(), file.getOriginalName(), file.getContentType(), file.getSizeBytes()));
    }
    public record FileRef(Long id, String name, String contentType, long sizeBytes) { }
    public record View(Long id, int version, Instant submittedAt, Long submittedBy, FileRef file) { }
    public record Listing(List<View> items, boolean canManage) { }
}
