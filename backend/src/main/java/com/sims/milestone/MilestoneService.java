package com.sims.milestone;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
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
 * Milestones (M12). The copy at placement creation is M08 (FR-35, A9). Here: the scoped list with due date, status
 * and overdue flag (FR-39), completion by the placement's Student with optional evidence (FR-38, PA-29), refused
 * while no Lecturer is assigned (FR-76, BR8), tailoring of Open milestones by the assigned Lecturer (FR-37), and the
 * Coordinator's template (FR-36) whose edits reach only later placements (PA-33).
 */
@Service
public class MilestoneService {

    static final int TITLE_MAX = 200;
    static final int TEXT_MAX = 2000;
    static final int OFFSET_MAX = 3650;

    private final MilestoneTemplateItemRepository template;
    private final MilestoneRepository milestones;
    private final PlacementQueryService placementScope;
    private final PlacementRepository placements;
    private final FileService files;
    private final StoredFileRepository storedFiles;
    private final AppUserRepository users;
    private final AuditService audit;
    private final Clock clock;

    public MilestoneService(MilestoneTemplateItemRepository template, MilestoneRepository milestones,
            PlacementQueryService placementScope, PlacementRepository placements, FileService files,
            StoredFileRepository storedFiles, AppUserRepository users, AuditService audit, Clock clock) {
        this.template = template;
        this.milestones = milestones;
        this.placementScope = placementScope;
        this.placements = placements;
        this.files = files;
        this.storedFiles = storedFiles;
        this.users = users;
        this.audit = audit;
        this.clock = clock;
    }

    /**
     * Copies the current template into a new placement, in the creating transaction (FR-35). Template edits made
     * later do not reach this copy (PA-33).
     * @return how many milestones were copied
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public int copyTemplate(Long placementId, LocalDate placementStart) {
        List<Milestone> copies = template.findAllByOrderBySortOrderAsc().stream()
                .map(item -> Milestone.fromTemplate(placementId, item, placementStart))
                .toList();
        milestones.saveAll(copies);
        return copies.size();
    }

    @Transactional(readOnly = true)
    public List<Milestone> forPlacement(Long placementId) {
        return milestones.findByPlacementIdOrderBySortOrderAscIdAsc(placementId);
    }

    // ---- S-06 / L-03: the placement's milestones -------------------------------------------------------------

    @Transactional(readOnly = true)
    public Listing list(SimsUserDetails user, Long placementId) {
        if (user == null || user.role() == Role.COMPANY) throw forbidden();
        Placement placement = placementScope.requireVisible(user, placementId);
        List<Milestone> rows = milestones.findByPlacementIdOrderByDueDateAscSortOrderAscIdAsc(placementId);
        LocalDate today = LocalDate.now(clock);
        Map<Long, StoredFile> evidence = byId(storedFiles.findAllById(rows.stream().map(Milestone::getEvidenceFileId)
                .filter(Objects::nonNull).toList()), StoredFile::getId);
        Map<Long, AppUser> people = byId(users.findAllById(rows.stream().map(Milestone::getCompletedBy)
                .filter(Objects::nonNull).toList()), AppUser::getId);
        boolean owner = user.role() == Role.STUDENT && Objects.equals(user.id(), placement.getStudentId());
        String blocked = !placement.isActive() ? "PLACEMENT_READ_ONLY" : placement.getLecturerId() == null ? "LECTURER_REQUIRED" : null;
        boolean canEdit = user.role() == Role.LECTURER && Objects.equals(user.id(), placement.getLecturerId()) && placement.isActive();
        List<View> items = rows.stream().map(m -> view(m, today, evidence.get(m.getEvidenceFileId()),
                people.get(m.getCompletedBy()))).toList();
        return new Listing(items, owner && blocked == null, owner ? blocked : null, canEdit);
    }

    @Transactional
    public View complete(SimsUserDetails user, Long milestoneId, Long version, String evidenceText, String fileName, byte[] fileBytes) {
        if (user == null || user.role() != Role.STUDENT) throw forbidden();
        Milestone milestone = milestones.findById(milestoneId).orElseThrow(MilestoneService::notFound);
        Placement placement = lockActive(user, milestone.getPlacementId());
        if (placement.getLecturerId() == null) throw new ApiException(HttpStatus.CONFLICT, "LECTURER_REQUIRED");
        requireVersion(milestone, version);
        if (!milestone.isOpen()) throw new ApiException(HttpStatus.CONFLICT, "MILESTONE_COMPLETED");
        String text = optionalText("evidenceText", evidenceText, TEXT_MAX);
        StoredFile file = fileBytes == null ? null : files.store("file", placement.getId(), fileName, fileBytes, user.id());
        milestone.complete(user.id(), clock.instant(), text, file == null ? null : file.getId());
        milestones.saveAndFlush(milestone);
        audit.record(user.id(), "MILESTONE_COMPLETED", "placement", placement.getId(), null, null, evidenceSummary(milestone, file));
        AppUser me = users.findById(user.id()).orElse(null);
        return view(milestone, LocalDate.now(clock), file, me);
    }

    @Transactional
    public View add(SimsUserDetails user, Long placementId, String title, String description, LocalDate dueDate) {
        requireLecturer(user);
        Placement placement = lockActive(user, placementId);
        Content content = content(title, description, dueDate);
        Milestone milestone = milestones.saveAndFlush(Milestone.added(placement.getId(), content.title(),
                content.description(), content.dueDate(), milestones.maxSortOrder(placement.getId()) + 1));
        audit.record(user.id(), "MILESTONE_ADDED", "placement", placement.getId(), null, null, snapshot(milestone));
        return view(milestone, LocalDate.now(clock), null, null);
    }

    @Transactional
    public View edit(SimsUserDetails user, Long milestoneId, Long version, String title, String description, LocalDate dueDate) {
        requireLecturer(user);
        Milestone milestone = milestones.findById(milestoneId).orElseThrow(MilestoneService::notFound);
        Placement placement = lockActive(user, milestone.getPlacementId());
        requireVersion(milestone, version);
        if (!milestone.isOpen()) throw new ApiException(HttpStatus.CONFLICT, "MILESTONE_COMPLETED");
        Content content = content(title, description, dueDate);
        Map<String, Object> before = snapshot(milestone);
        milestone.edit(content.title(), content.description(), content.dueDate());
        milestones.saveAndFlush(milestone);
        audit.record(user.id(), "MILESTONE_UPDATED", "placement", placement.getId(), null, before, snapshot(milestone));
        return view(milestone, LocalDate.now(clock), null, null);
    }

    @Transactional
    public void remove(SimsUserDetails user, Long milestoneId, Long version) {
        requireLecturer(user);
        Milestone milestone = milestones.findById(milestoneId).orElseThrow(MilestoneService::notFound);
        Placement placement = lockActive(user, milestone.getPlacementId());
        requireVersion(milestone, version);
        if (!milestone.isOpen()) throw new ApiException(HttpStatus.CONFLICT, "MILESTONE_COMPLETED");
        Map<String, Object> before = snapshot(milestone);
        milestones.delete(milestone);
        milestones.flush();
        audit.record(user.id(), "MILESTONE_REMOVED", "placement", placement.getId(), null, before, null);
    }

    // ---- K-07: the standard template ---------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<TemplateView> templateItems(SimsUserDetails user) {
        requireCoordinator(user);
        return template.findAllByOrderByDueOffsetDaysAscSortOrderAscIdAsc().stream().map(MilestoneService::templateView).toList();
    }

    @Transactional
    public TemplateView addTemplateItem(SimsUserDetails user, String title, String description, Integer offset) {
        requireCoordinator(user);
        TemplateContent content = templateContent(title, description, offset);
        MilestoneTemplateItem item = template.saveAndFlush(new MilestoneTemplateItem(content.title(), content.description(),
                content.offset(), template.maxSortOrder() + 1));
        audit.record(user.id(), "TEMPLATE_ITEM_ADDED", "milestone_template", item.getId(), null, null, templateSnapshot(item));
        return templateView(item);
    }

    @Transactional
    public TemplateView editTemplateItem(SimsUserDetails user, Long id, Long version, String title, String description, Integer offset) {
        requireCoordinator(user);
        MilestoneTemplateItem item = template.findById(id).orElseThrow(MilestoneService::notFound);
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (item.getVersion() != version) throw new ObjectOptimisticLockingFailureException(MilestoneTemplateItem.class, id);
        TemplateContent content = templateContent(title, description, offset);
        Map<String, Object> before = templateSnapshot(item);
        item.edit(content.title(), content.description(), content.offset());
        template.saveAndFlush(item);
        audit.record(user.id(), "TEMPLATE_ITEM_UPDATED", "milestone_template", id, null, before, templateSnapshot(item));
        return templateView(item);
    }

    @Transactional
    public void removeTemplateItem(SimsUserDetails user, Long id, Long version) {
        requireCoordinator(user);
        MilestoneTemplateItem item = template.findById(id).orElseThrow(MilestoneService::notFound);
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (item.getVersion() != version) throw new ObjectOptimisticLockingFailureException(MilestoneTemplateItem.class, id);
        Map<String, Object> before = templateSnapshot(item);
        template.delete(item);
        template.flush();
        audit.record(user.id(), "TEMPLATE_ITEM_REMOVED", "milestone_template", id, null, before, null);
    }

    // ---- helpers -----------------------------------------------------------------------------------------------

    /** In scope (404 otherwise), row-locked against a concurrent cancellation, and neither Completed nor Cancelled. */
    private Placement lockActive(SimsUserDetails user, Long placementId) {
        placementScope.requireVisible(user, placementId);
        Placement placement = placements.lockById(placementId).orElseThrow(MilestoneService::notFound);
        if (!placement.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY_WORK");
        return placement;
    }

    private static Content content(String title, String description, LocalDate dueDate) {
        var errors = new java.util.ArrayList<FieldRuleException.Violation>();
        String cleanTitle = title == null ? "" : title.strip();
        if (cleanTitle.isEmpty()) errors.add(new FieldRuleException.Violation("milestoneTitle", "REQUIRED"));
        else if (cleanTitle.length() > TITLE_MAX) errors.add(new FieldRuleException.Violation("milestoneTitle", "TOO_LONG"));
        String cleanDescription = description == null || description.isBlank() ? null : description.strip();
        if (cleanDescription != null && cleanDescription.length() > TEXT_MAX)
            errors.add(new FieldRuleException.Violation("milestoneDescription", "TOO_LONG"));
        if (dueDate == null) errors.add(new FieldRuleException.Violation("dueDate", "REQUIRED"));
        if (!errors.isEmpty()) throw new FieldRuleException(errors);
        return new Content(cleanTitle, cleanDescription, dueDate);
    }

    private static TemplateContent templateContent(String title, String description, Integer offset) {
        var errors = new java.util.ArrayList<FieldRuleException.Violation>();
        String cleanTitle = title == null ? "" : title.strip();
        if (cleanTitle.isEmpty()) errors.add(new FieldRuleException.Violation("milestoneTitle", "REQUIRED"));
        else if (cleanTitle.length() > TITLE_MAX) errors.add(new FieldRuleException.Violation("milestoneTitle", "TOO_LONG"));
        String cleanDescription = description == null || description.isBlank() ? null : description.strip();
        if (cleanDescription != null && cleanDescription.length() > TEXT_MAX)
            errors.add(new FieldRuleException.Violation("milestoneDescription", "TOO_LONG"));
        if (offset == null) errors.add(new FieldRuleException.Violation("dueOffsetDays", "REQUIRED"));
        else if (offset < 0 || offset > OFFSET_MAX) errors.add(new FieldRuleException.Violation("dueOffsetDays", "RANGE"));
        if (!errors.isEmpty()) throw new FieldRuleException(errors);
        return new TemplateContent(cleanTitle, cleanDescription, offset);
    }

    private static String optionalText(String field, String value, int max) {
        if (value == null || value.isBlank()) return null;
        String clean = value.strip();
        if (clean.length() > max) throw FieldRuleException.of(field, "TOO_LONG");
        return clean;
    }

    private static void requireVersion(Milestone milestone, Long version) {
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (milestone.getVersion() != version) throw new ObjectOptimisticLockingFailureException(Milestone.class, milestone.getId());
    }

    private static Map<String, Object> snapshot(Milestone m) {
        Map<String, Object> values = new HashMap<>();
        values.put("milestoneId", m.getId());
        values.put("title", m.getTitle());
        values.put("dueDate", m.getDueDate().toString());
        return values;
    }

    private static Map<String, Object> evidenceSummary(Milestone m, StoredFile file) {
        Map<String, Object> values = snapshot(m);
        values.put("evidenceText", m.getEvidenceText() != null);
        if (file != null) values.put("evidenceFile", file.getOriginalName());
        return values;
    }

    private static Map<String, Object> templateSnapshot(MilestoneTemplateItem item) {
        return Map.of("title", item.getTitle(), "dueOffsetDays", item.getDueOffsetDays());
    }

    private static View view(Milestone m, LocalDate today, StoredFile file, AppUser completedBy) {
        return new View(m.getId(), m.getTitle(), m.getDescription(), m.getDueDate(), m.getStatus(), m.isOverdue(today),
                m.getCompletedAt(), completedBy == null ? null : completedBy.getFullName(), m.getEvidenceText(),
                file == null ? null : new FileRef(file.getId(), file.getOriginalName(), file.getSizeBytes()), m.getVersion());
    }

    private static TemplateView templateView(MilestoneTemplateItem item) {
        return new TemplateView(item.getId(), item.getTitle(), item.getDescription(), item.getDueOffsetDays(), item.getVersion());
    }

    private static <T> Map<Long, T> byId(List<T> values, Function<T, Long> id) {
        return values.stream().collect(Collectors.toMap(id, Function.identity()));
    }

    private static void requireLecturer(SimsUserDetails user) {
        if (user == null || user.role() != Role.LECTURER) throw forbidden();
    }

    private static void requireCoordinator(SimsUserDetails user) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
    }

    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    private record Content(String title, String description, LocalDate dueDate) { }
    private record TemplateContent(String title, String description, int offset) { }

    public record FileRef(Long id, String name, long sizeBytes) { }
    public record View(Long id, String title, String description, LocalDate dueDate, String status, boolean overdue,
            Instant completedAt, String completedBy, String evidenceText, FileRef evidenceFile, long version) { }
    /**
     * The server's answer for this user: {@code canComplete} (the owning Student, now), {@code completeBlocked}
     * (why the owning Student cannot: LECTURER_REQUIRED or PLACEMENT_READ_ONLY) and {@code canEdit} (the assigned
     * Lecturer). The UI only renders these.
     */
    public record Listing(List<View> items, boolean canComplete, String completeBlocked, boolean canEdit) { }
    public record TemplateView(Long id, String title, String description, int dueOffsetDays, long version) { }
}
