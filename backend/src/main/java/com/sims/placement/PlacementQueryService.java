package com.sims.placement;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.JpaSort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.posting.Posting;
import com.sims.posting.PostingRepository;
import com.sims.security.SimsUserDetails;
import com.sims.student.StudentProfile;
import com.sims.student.StudentProfileRepository;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/** M09 read model: batched identity lookups, role scope in SQL, and no entity serialization. */
@Service
@Transactional(readOnly = true)
public class PlacementQueryService {
    private final PlacementRepository placements;
    private final AppUserRepository users;
    private final StudentProfileRepository profiles;
    private final PostingRepository postings;
    private final CompanyRepository companies;
    private final TermRepository terms;
    private final AuditService audit;
    private final java.time.Clock clock;

    public PlacementQueryService(PlacementRepository placements, AppUserRepository users,
            StudentProfileRepository profiles, PostingRepository postings, CompanyRepository companies,
            TermRepository terms, AuditService audit, java.time.Clock clock) {
        this.placements = placements; this.users = users; this.profiles = profiles; this.postings = postings;
        this.companies = companies; this.terms = terms; this.audit = audit; this.clock = clock;
    }

    public Page<View> list(SimsUserDetails user, Long termId, Long companyId, Long lecturerId,
            PlacementStatus status, boolean lecturerNeeded, String q, int page, int size) {
        return list(user, new Filter(termId, companyId, lecturerId, status, lecturerNeeded, q, null, false, false, null, false, false), page, size);
    }

    /** M14 adds the L-02 filters and sorts (FR-74: class, status, overdue) and the K-05 open-request filter (FR-77). */
    public Page<View> list(SimsUserDetails user, Filter f, int page, int size) {
        requireUser(user);
        Sort sort = switch (f.sort() == null ? "" : f.sort()) {
            case "lop" -> JpaSort.unsafe(Sort.Direction.ASC, "sp.className").and(JpaSort.unsafe(Sort.Direction.ASC, "s.fullName"));
            case "trang-thai" -> JpaSort.unsafe(Sort.Direction.ASC, "p.status").and(JpaSort.unsafe(Sort.Direction.ASC, "s.fullName"));
            case "ten" -> JpaSort.unsafe(Sort.Direction.ASC, "s.fullName");
            default -> Sort.by(Sort.Order.desc("approvedAt"), Sort.Order.desc("id"));
        };
        Page<Placement> result = placements.search(user.role() == Role.STUDENT ? user.id() : null,
                user.role() == Role.COMPANY ? user.companyId() : null,
                user.role() == Role.LECTURER ? user.id() : null, user.role() == Role.STUDENT,
                f.termId(), f.companyId(), f.lecturerId(), f.status(), f.lecturerNeeded(),
                f.q() == null || f.q().isBlank() ? null : f.q().strip(),
                f.className() == null || f.className().isBlank() ? null : f.className().strip(),
                f.overdue(), LocalDate.now(clock), f.openRequest() && user.role() == Role.COORDINATOR,
                f.attention(), f.evaluationDue() ? dueType(user) : null,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100), sort));
        Map<Long, View> views = views(result.getContent());
        return result.map(p -> views.get(p.getId()));
    }

    /**
     * C-01 / L-01 "Đánh giá cần nộp" (DEC-07): the evaluation type is the caller's own, never a parameter, so a Company
     * user cannot list placements that wait for a Lecturer evaluation and vice versa.
     */
    private static com.sims.evaluation.EvaluationType dueType(SimsUserDetails user) {
        return switch (user.role()) {
            case COMPANY -> com.sims.evaluation.EvaluationType.COMPANY;
            case LECTURER -> com.sims.evaluation.EvaluationType.LECTURER;
            default -> throw forbidden();
        };
    }

    /** L-02 class filter choices: the classes of the Lecturer's own assigned students only. */
    public List<String> lecturerClasses(SimsUserDetails user) {
        if (user == null || user.role() != Role.LECTURER) throw forbidden();
        return placements.classesForLecturer(user.id()).stream().filter(Objects::nonNull).toList();
    }

    public View detail(SimsUserDetails user, Long id) {
        return views(List.of(scoped(user, id))).get(id);
    }

    public List<History> history(SimsUserDetails user, Long id) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
        scoped(user, id);
        var rows = audit.history("placement", id);
        var actors = byId(users.findAllById(rows.stream().map(a -> a.getActorId()).filter(Objects::nonNull).toList()), AppUser::getId);
        return rows.stream().map(a -> new History(a.getId(), a.getAt(), a.getAction(),
                a.getActorId() == null ? "Hệ thống" : actors.containsKey(a.getActorId())
                        ? actors.get(a.getActorId()).getFullName() : "Tài khoản không còn tồn tại", a.getReason())).toList();
    }

    /** Stable filter choices, independent of the current page, without exposing another company's data. */
    public List<Ref> companyOptions(SimsUserDetails user) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
        return companies.findAll().stream().sorted(java.util.Comparator.comparing(Company::getName))
                .map(c -> new Ref(c.getId(), c.getName())).toList();
    }

    /**
     * The single placement read-scope rule, reused by every module whose records belong to a placement (documents,
     * files, milestones, progress). Outside scope answers 404 so another user's placement is not even confirmed.
     */
    public Placement requireVisible(SimsUserDetails user, Long id) {
        return scoped(user, id);
    }

    private Placement scoped(SimsUserDetails user, Long id) {
        requireUser(user);
        Placement p = placements.findById(id).orElseThrow(PlacementQueryService::notFound);
        boolean visible = switch (user.role()) {
            case COORDINATOR -> true;
            case STUDENT -> Objects.equals(p.getStudentId(), user.id()) && terms.findById(p.getTermId()).orElseThrow().isOpen();
            case COMPANY -> Objects.equals(p.getCompanyId(), user.companyId());
            case LECTURER -> Objects.equals(p.getLecturerId(), user.id());
        };
        if (!visible) throw notFound();
        return p;
    }

    private Map<Long, View> views(List<Placement> items) {
        if (items.isEmpty()) return Map.of();
        var ids = new HashSet<Long>();
        items.forEach(p -> { ids.add(p.getStudentId()); ids.add(p.getApprovedBy());
            if (p.getLecturerId() != null) ids.add(p.getLecturerId());
            if (p.getCancelledBy() != null) ids.add(p.getCancelledBy()); });
        var accounts = byId(users.findAllById(ids), AppUser::getId);
        var studentProfiles = byId(profiles.findAllById(items.stream().map(Placement::getStudentId).toList()), StudentProfile::getUserId);
        var postingMap = byId(postings.findAllById(items.stream().map(Placement::getPostingId).toList()), Posting::getId);
        var companyMap = byId(companies.findAllById(items.stream().map(Placement::getCompanyId).toList()), Company::getId);
        var termMap = byId(terms.findAllById(items.stream().map(Placement::getTermId).toList()), Term::getId);
        var placementIds = items.stream().map(Placement::getId).toList();
        LocalDate today = LocalDate.now(clock);
        var overdue = new HashSet<>(placements.withOverdueMilestones(placementIds, today));
        var reported = new HashSet<>(placements.withFinalReport(placementIds));
        var submitted = new HashSet<String>();
        placements.submittedEvaluations(placementIds).forEach(row -> submitted.add(row[0] + ":" + row[1]));
        return items.stream().collect(Collectors.toMap(Placement::getId, p -> {
            var profile = studentProfiles.get(p.getStudentId());
            var student = accounts.get(p.getStudentId());
            var company = companyMap.get(p.getCompanyId());
            var term = termMap.get(p.getTermId());
            var lecturer = accounts.get(p.getLecturerId());
            var cancelledBy = accounts.get(p.getCancelledBy());
            return new View(p.getId(), p.getCode(), new StudentRef(student.getId(), student.getFullName(),
                    profile == null ? null : profile.getStudentCode(), profile == null ? null : profile.getClassName()),
                    new Ref(company.getId(), company.getName()), new Ref(p.getPostingId(), postingMap.get(p.getPostingId()).getTitle()),
                    new TermRef(term.getId(), term.getName(), term.getStatus().name()),
                    lecturer == null ? null : new Ref(lecturer.getId(), lecturer.getFullName()),
                    p.isLecturerNeeded(), p.getStatus(), p.getStartDate(), p.getPlannedEndDate(), p.getApprovedAt(),
                    p.getCancelledAt() == null ? null : new Cancellation(p.getCancelledAt(), cancelledBy == null ? null : cancelledBy.getFullName(), p.getCancellationReason()),
                    overdue.contains(p.getId()), new Completion(p.isPeriodEnded(today), reported.contains(p.getId()),
                            submitted.contains(p.getId() + ":COMPANY"), submitted.contains(p.getId() + ":LECTURER")), p.getVersion());
        }));
    }

    private static <T> Map<Long, T> byId(Collection<T> values, Function<T, Long> id) {
        return values.stream().collect(Collectors.toMap(id, Function.identity()));
    }
    private static void requireUser(SimsUserDetails user) { if (user == null) throw forbidden(); }
    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    public record Ref(Long id, String name) { }
    public record TermRef(Long id, String name, String status) { }
    public record StudentRef(Long id, String fullName, String studentCode, String className) { }
    public record Cancellation(Instant at, String by, String reason) { }
    public record History(Long id, Instant at, String action, String actor, String reason) { }
    public record View(Long id, String code, StudentRef student, Ref company, Ref posting, TermRef term, Ref lecturer,
            boolean lecturerNeeded, PlacementStatus status, LocalDate startDate, LocalDate plannedEndDate,
            Instant approvedAt, Cancellation cancellation, boolean overdueMilestones, Completion completion, long version) { }
    /** FR-62: the four completion conditions of FR-60, as list rows need them (K-05, C-04, L-02). */
    public record Completion(boolean periodEnded, boolean finalReport, boolean companyEvaluation, boolean lecturerEvaluation) { }
    public record Filter(Long termId, Long companyId, Long lecturerId, PlacementStatus status, boolean lecturerNeeded, String q,
            String className, boolean overdue, boolean openRequest, String sort, boolean attention, boolean evaluationDue) { }
}
