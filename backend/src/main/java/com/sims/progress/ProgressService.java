package com.sims.progress;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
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
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/**
 * M13 progress updates (FR-40 to FR-43, FR-76, PA-17). The placement's Student writes one update per reporting week
 * while a Lecturer is assigned and the placement is active; the Student, the assigned Lecturer and the Coordinator
 * read them (FR-42); only the assigned Lecturer comments (FR-43). Company users are outside this scope.
 */
@Service
public class ProgressService {

    static final int TEXT_MAX = 5000;
    static final int COMMENT_MAX = 2000;

    private final ProgressUpdateRepository updates;
    private final LecturerCommentRepository comments;
    private final PlacementQueryService placementScope;
    private final PlacementRepository placements;
    private final FileService files;
    private final StoredFileRepository storedFiles;
    private final AppUserRepository users;
    private final AuditService audit;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public ProgressService(ProgressUpdateRepository updates, LecturerCommentRepository comments,
            PlacementQueryService placementScope, PlacementRepository placements, FileService files,
            StoredFileRepository storedFiles, AppUserRepository users, AuditService audit, JdbcTemplate jdbc, Clock clock) {
        this.updates = updates;
        this.comments = comments;
        this.placementScope = placementScope;
        this.placements = placements;
        this.files = files;
        this.storedFiles = storedFiles;
        this.users = users;
        this.audit = audit;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    // ---- reads (FR-42) -------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public Listing list(SimsUserDetails user, Long placementId) {
        requireReader(user);
        Placement p = placementScope.requireVisible(user, placementId);
        LocalDate today = LocalDate.now(clock);
        List<ProgressUpdate> rows = updates.findByPlacementIdOrderByWeekStartDesc(placementId);
        Map<Long, Long> counts = comments.findByProgressUpdateIdIn(rows.stream().map(ProgressUpdate::getId).toList()).stream()
                .collect(Collectors.groupingBy(LecturerComment::getProgressUpdateId, Collectors.counting()));
        boolean owner = isOwner(user, p);
        String blocked = createBlocked(p);
        List<Summary> items = rows.stream().map(u -> new Summary(u.getId(), u.getWeekStart(),
                ReportingWeeks.number(p.getStartDate(), u.getWeekStart()), u.getSubmittedAt(), u.getUpdatedAt(),
                counts.getOrDefault(u.getId(), 0L), owner && blocked == null && ReportingWeeks.editable(u.getWeekStart(), today))).toList();
        return new Listing(items, owner && blocked == null, owner ? blocked : null);
    }

    /** The weeks the owning Student may write for now (WeekSelect, PA-17), each with its existing update if any. */
    @Transactional(readOnly = true)
    public List<Week> weeks(SimsUserDetails user, Long placementId) {
        if (user == null || user.role() != Role.STUDENT) throw forbidden();
        Placement p = placementScope.requireVisible(user, placementId);
        LocalDate today = LocalDate.now(clock);
        Map<LocalDate, ProgressUpdate> existing = updates.findByPlacementIdOrderByWeekStartDesc(placementId).stream()
                .collect(Collectors.toMap(ProgressUpdate::getWeekStart, Function.identity()));
        return ReportingWeeks.allowed(p.getStartDate(), p.getPlannedEndDate(), today).stream()
                .map(w -> new Week(w, ReportingWeeks.number(p.getStartDate(), w),
                        existing.containsKey(w) ? existing.get(w).getId() : null,
                        existing.containsKey(w) && ReportingWeeks.editable(w, today)))
                .toList().reversed();
    }

    @Transactional(readOnly = true)
    public Detail detail(SimsUserDetails user, Long id) {
        requireReader(user);
        ProgressUpdate u = updates.findById(id).orElseThrow(ProgressService::notFound);
        Placement p = placementScope.requireVisible(user, u.getPlacementId());
        return detail(user, p, u);
    }

    /** L-01 "Báo cáo chờ nhận xét" and the L-02 column: assigned placements' updates this Lecturer has not commented. */
    @Transactional(readOnly = true)
    public List<Awaiting> awaiting(SimsUserDetails user) {
        if (user == null || user.role() != Role.LECTURER) throw forbidden();
        List<Long> ids = placements.idsForLecturer(user.id());
        if (ids.isEmpty()) return List.of();
        List<ProgressUpdate> rows = updates.awaitingComment(ids, user.id());
        Map<Long, Placement> placementMap = byId(placements.findAllById(rows.stream().map(ProgressUpdate::getPlacementId).collect(Collectors.toSet())), Placement::getId);
        Map<Long, AppUser> students = byId(users.findAllById(placementMap.values().stream().map(Placement::getStudentId).collect(Collectors.toSet())), AppUser::getId);
        return rows.stream().map(u -> {
            Placement p = placementMap.get(u.getPlacementId());
            return new Awaiting(u.getId(), p.getId(), students.get(p.getStudentId()).getFullName(), u.getWeekStart(),
                    ReportingWeeks.number(p.getStartDate(), u.getWeekStart()), u.getSubmittedAt());
        }).toList();
    }

    // ---- writes ------------------------------------------------------------------------------------------------

    @Transactional
    public Detail create(SimsUserDetails user, Long placementId, LocalDate weekStart, String completedWork, String blockers,
            String nextSteps, List<Upload> uploads) {
        requireStudent(user);
        Placement p = lockForStudentWork(user, placementId);
        LocalDate today = LocalDate.now(clock);
        ProgressUpdate.Content content = content(weekStart, completedWork, blockers, nextSteps);
        if (!ReportingWeeks.isAllowed(weekStart, p.getStartDate(), p.getPlannedEndDate(), today))
            throw FieldRuleException.of("weekStart", "WEEK_NOT_ALLOWED");
        if (updates.existsByPlacementIdAndWeekStart(p.getId(), weekStart)) throw new ApiException(HttpStatus.CONFLICT, "WEEK_ALREADY_REPORTED");
        ProgressUpdate u;
        try {
            u = updates.saveAndFlush(new ProgressUpdate(p.getId(), weekStart, content, user.id(), clock.instant()));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "WEEK_ALREADY_REPORTED"); // a concurrent submit for the same week
        }
        List<String> names = attach(user, p, u, uploads);
        audit.record(user.id(), "PROGRESS_UPDATE_SUBMITTED", "placement", p.getId(), null, null,
                Map.of("progressUpdateId", u.getId(), "weekStart", weekStart.toString(), "files", names));
        return detail(user, p, u);
    }

    @Transactional
    public Detail edit(SimsUserDetails user, Long id, Long version, String completedWork, String blockers, String nextSteps,
            List<Upload> uploads) {
        requireStudent(user);
        ProgressUpdate u = updates.findById(id).orElseThrow(ProgressService::notFound);
        Placement p = lockForStudentWork(user, u.getPlacementId());
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (u.getVersion() != version) throw new ObjectOptimisticLockingFailureException(ProgressUpdate.class, id);
        if (!ReportingWeeks.editable(u.getWeekStart(), LocalDate.now(clock))) throw new ApiException(HttpStatus.CONFLICT, "EDIT_WINDOW_CLOSED");
        u.apply(content(u.getWeekStart(), completedWork, blockers, nextSteps));
        updates.saveAndFlush(u);
        List<String> names = attach(user, p, u, uploads);
        audit.record(user.id(), "PROGRESS_UPDATE_EDITED", "placement", p.getId(), null, null,
                Map.of("progressUpdateId", u.getId(), "weekStart", u.getWeekStart().toString(), "files", names));
        return detail(user, p, u);
    }

    @Transactional
    public Detail comment(SimsUserDetails user, Long id, String text) {
        if (user == null || user.role() != Role.LECTURER) throw forbidden();
        ProgressUpdate u = updates.findById(id).orElseThrow(ProgressService::notFound);
        placementScope.requireVisible(user, u.getPlacementId()); // the assigned Lecturer only; others get 404
        Placement p = placements.lockById(u.getPlacementId()).orElseThrow(ProgressService::notFound);
        if (!Objects.equals(p.getLecturerId(), user.id())) throw notFound(); // reassigned meanwhile
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY_WORK");
        String clean = text == null ? "" : text.strip();
        if (clean.isEmpty()) throw FieldRuleException.of("commentText", "REQUIRED");
        if (clean.length() > COMMENT_MAX) throw FieldRuleException.of("commentText", "TOO_LONG");
        LecturerComment c = comments.saveAndFlush(new LecturerComment(u.getId(), user.id(), clean, clock.instant()));
        audit.record(user.id(), "PROGRESS_COMMENT_ADDED", "placement", p.getId(), null, null,
                Map.of("progressUpdateId", u.getId(), "commentId", c.getId()));
        return detail(user, p, u);
    }

    // ---- helpers -----------------------------------------------------------------------------------------------

    /** FR-76 / BR8 and PA-17: own placement, row-locked, active, with a Lecturer. */
    private Placement lockForStudentWork(SimsUserDetails user, Long placementId) {
        placementScope.requireVisible(user, placementId);
        Placement p = placements.lockById(placementId).orElseThrow(ProgressService::notFound);
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY_WORK");
        if (p.getLecturerId() == null) throw new ApiException(HttpStatus.CONFLICT, "LECTURER_REQUIRED");
        return p;
    }

    private List<String> attach(SimsUserDetails user, Placement p, ProgressUpdate u, List<Upload> uploads) {
        List<String> names = new ArrayList<>();
        for (Upload upload : uploads == null ? List.<Upload>of() : uploads) {
            StoredFile f = files.store("file", p.getId(), upload.name(), upload.bytes(), user.id());
            jdbc.update("insert into progress_update_file (progress_update_id, file_id) values (?, ?)", u.getId(), f.getId());
            names.add(f.getOriginalName());
        }
        return names;
    }

    private Detail detail(SimsUserDetails user, Placement p, ProgressUpdate u) {
        LocalDate today = LocalDate.now(clock);
        List<Long> fileIds = jdbc.queryForList("select file_id from progress_update_file where progress_update_id = ? order by file_id",
                Long.class, u.getId());
        List<FileRef> fileRefs = storedFiles.findAllById(fileIds).stream()
                .sorted(java.util.Comparator.comparing(StoredFile::getId))
                .map(f -> new FileRef(f.getId(), f.getOriginalName(), f.getSizeBytes())).toList();
        List<LecturerComment> thread = comments.findByProgressUpdateIdOrderByCreatedAtAscIdAsc(u.getId());
        Map<Long, AppUser> authors = byId(users.findAllById(thread.stream().map(LecturerComment::getLecturerId).collect(Collectors.toSet())), AppUser::getId);
        List<Comment> commentViews = thread.stream().map(c -> new Comment(c.getId(),
                authors.containsKey(c.getLecturerId()) ? authors.get(c.getLecturerId()).getFullName() : "Tài khoản không còn tồn tại",
                c.getText(), c.getCreatedAt())).toList();
        List<ProgressUpdate> siblings = updates.findByPlacementIdOrderByWeekStartDesc(p.getId());
        int index = siblings.stream().map(ProgressUpdate::getId).toList().indexOf(u.getId());
        Long newer = index > 0 ? siblings.get(index - 1).getId() : null;
        Long older = index >= 0 && index < siblings.size() - 1 ? siblings.get(index + 1).getId() : null;
        boolean canEdit = isOwner(user, p) && createBlocked(p) == null && ReportingWeeks.editable(u.getWeekStart(), today);
        boolean canComment = user.role() == Role.LECTURER && Objects.equals(user.id(), p.getLecturerId()) && p.isActive();
        return new Detail(u.getId(), p.getId(), u.getWeekStart(), ReportingWeeks.number(p.getStartDate(), u.getWeekStart()),
                u.getCompletedWork(), u.getBlockers(), u.getNextSteps(), u.getSubmittedAt(), u.getUpdatedAt(), fileRefs,
                commentViews, canEdit, canComment, older, newer, u.getVersion());
    }

    private static ProgressUpdate.Content content(LocalDate weekStart, String completedWork, String blockers, String nextSteps) {
        List<FieldRuleException.Violation> errors = new ArrayList<>();
        if (weekStart == null) errors.add(new FieldRuleException.Violation("weekStart", "REQUIRED"));
        String work = required(errors, "completedWork", completedWork);
        String issues = required(errors, "blockers", blockers);
        String next = required(errors, "nextSteps", nextSteps);
        if (!errors.isEmpty()) throw new FieldRuleException(errors);
        return new ProgressUpdate.Content(work, issues, next);
    }

    private static String required(List<FieldRuleException.Violation> errors, String field, String value) {
        String clean = value == null ? "" : value.strip();
        if (clean.isEmpty()) errors.add(new FieldRuleException.Violation(field, "REQUIRED"));
        else if (clean.length() > TEXT_MAX) errors.add(new FieldRuleException.Violation(field, "TOO_LONG"));
        return clean;
    }

    private static String createBlocked(Placement p) {
        return !p.isActive() ? "PLACEMENT_READ_ONLY" : p.getLecturerId() == null ? "LECTURER_REQUIRED" : null;
    }

    private static boolean isOwner(SimsUserDetails user, Placement p) {
        return user.role() == Role.STUDENT && Objects.equals(user.id(), p.getStudentId());
    }

    private static <T> Map<Long, T> byId(Collection<T> values, Function<T, Long> id) {
        return values.stream().collect(Collectors.toMap(id, Function.identity()));
    }

    private static void requireReader(SimsUserDetails user) {
        if (user == null || user.role() == Role.COMPANY) throw forbidden();
    }

    private static void requireStudent(SimsUserDetails user) {
        if (user == null || user.role() != Role.STUDENT) throw forbidden();
    }

    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    public record Upload(String name, byte[] bytes) { }
    public record Summary(Long id, LocalDate weekStart, int weekNumber, Instant submittedAt, Instant updatedAt,
            long commentCount, boolean editable) { }
    /** {@code canCreate} / {@code createBlocked} answer the owning Student only (LECTURER_REQUIRED, PLACEMENT_READ_ONLY). */
    public record Listing(List<Summary> items, boolean canCreate, String createBlocked) { }
    public record Week(LocalDate weekStart, int weekNumber, Long updateId, boolean editable) { }
    public record FileRef(Long id, String name, long sizeBytes) { }
    public record Comment(Long id, String author, String text, Instant createdAt) { }
    public record Detail(Long id, Long placementId, LocalDate weekStart, int weekNumber, String completedWork, String blockers,
            String nextSteps, Instant submittedAt, Instant updatedAt, List<FileRef> files, List<Comment> comments,
            boolean canEdit, boolean canComment, Long previousId, Long nextId, long version) { }
    public record Awaiting(Long id, Long placementId, String studentName, LocalDate weekStart, int weekNumber, Instant submittedAt) { }
}
