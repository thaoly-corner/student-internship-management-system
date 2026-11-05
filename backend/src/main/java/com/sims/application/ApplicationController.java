package com.sims.application;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sims.application.ApplicationService.Eligibility;
import com.sims.common.error.ProblemFactory;
import com.sims.placement.Placement;
import com.sims.placement.PlacementService;
import com.sims.posting.Posting;
import com.sims.posting.PostingStatus;
import com.sims.posting.WorkMode;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import com.sims.student.StudentProfile;
import com.sims.student.StudentProfileService;
import com.sims.student.StudentProfileService.ProfileView;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/**
 * Applications API: S-04 apply, S-05 own list and withdraw (Student); K-03 list and K-04 decision (Coordinator).
 * The role gate is in SecurityConfig; the scope and every rule are in ApplicationService.
 */
@RestController
@RequestMapping(SecurityConfig.API)
public class ApplicationController {

    private final ApplicationService service;
    private final PlacementService placements;
    private final StudentProfileService profiles;
    private final AppUserRepository users;
    private final ProblemFactory problems;

    public ApplicationController(ApplicationService service, PlacementService placements, StudentProfileService profiles,
            AppUserRepository users, ProblemFactory problems) {
        this.service = service;
        this.placements = placements;
        this.profiles = profiles;
        this.users = users;
        this.problems = problems;
    }

    // ---- Student ----------------------------------------------------------------------------------------------

    /** FR-18. The applicant is always the signed-in Student; the body carries nothing. */
    @PostMapping("/postings/{postingId}/applications")
    @ResponseStatus(HttpStatus.CREATED)
    StudentApplication apply(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long postingId) {
        Application created = service.apply(user, postingId);
        return StudentApplication.of(service.get(created.getId()));
    }

    @PostMapping("/applications/{id}/withdraw")
    StudentApplication withdraw(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestBody(required = false) VersionRequest body) {
        service.withdraw(user, id, body == null ? null : body.version());
        return StudentApplication.of(service.get(id));
    }

    // ---- Both roles: the list is scoped by role ------------------------------------------------------------------

    @GetMapping("/applications")
    PageResponse<?> list(@AuthenticationPrincipal SimsUserDetails user,
            @RequestParam(required = false) ApplicationStatus status, @RequestParam(required = false) Long termId,
            @RequestParam(required = false) Long postingId, @RequestParam(required = false) String student,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        if (user.role() == Role.STUDENT) {
            Page<Application> own = service.own(user, page, size); // FR-22: only their own, in Open terms (FR-80)
            return new PageResponse<>(own.map(StudentApplication::of).getContent(), own.getNumber(), own.getSize(),
                    own.getTotalElements());
        }
        if (user.role() != Role.COORDINATOR) {
            throw new AccessDeniedException("no application access");
        }
        Page<Application> result = service.search(status, termId, postingId, student, page, size);
        List<Application> items = result.getContent();
        Set<Long> studentIds = items.stream().map(a -> a.getStudent().getId()).collect(Collectors.toSet());
        Map<Long, StudentProfile> byStudent = profiles.profilesOf(studentIds);
        // "Đã có thực tập trong kỳ" (K-03 flag, BA-13/PA-04): the student holds a valid placement in this term.
        Map<Long, Set<Long>> activeTerms = placements.activeForStudents(studentIds).stream().collect(Collectors.groupingBy(
                Placement::getStudentId, Collectors.mapping(Placement::getTermId, Collectors.toSet())));
        List<ApplicationRow> rows = items.stream().map(a -> ApplicationRow.of(a, byStudent.get(a.getStudent().getId()),
                a.isPending() && activeTerms.getOrDefault(a.getStudent().getId(), Set.of())
                        .contains(a.getPosting().getTerm().getId()))).toList();
        return new PageResponse<>(rows, result.getNumber(), result.getSize(), result.getTotalElements());
    }

    // ---- Coordinator --------------------------------------------------------------------------------------------

    @GetMapping("/applications/counts")
    Map<ApplicationStatus, Long> counts(@RequestParam(required = false) Long termId) {
        return service.counts(termId);
    }

    @GetMapping("/applications/{id}")
    ApplicationDetail get(@PathVariable Long id) {
        return detail(service.get(id));
    }

    @PostMapping("/applications/{id}/approve")
    ApplicationDetail approve(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @Valid @RequestBody(required = false) ApproveRequest body) {
        ApproveRequest request = body == null ? new ApproveRequest(null, null, null) : body;
        service.approve(user, id, request.lecturerId(), request.note(), request.version());
        return detail(service.get(id));
    }

    @PostMapping("/applications/{id}/reject")
    ApplicationDetail reject(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @Valid @RequestBody(required = false) RejectRequest body) {
        RejectRequest request = body == null ? new RejectRequest(null, null) : body;
        service.reject(user, id, request.note(), request.version());
        return detail(service.get(id));
    }

    private ApplicationDetail detail(Application a) {
        Eligibility e = service.eligibility(a);
        EligibilityView eligibility = new EligibilityView(e.pending(), e.termOpen(), e.activePlacementCode(),
                e.slotsFilled(), e.slotsTotal(), e.pending() && e.refusal() == null,
                e.refusal() == null ? null : problems.detail(e.refusal().code(), e.refusal().args()));
        ProfileView profile = profiles.readOnly(a.getStudent().getId()).orElseThrow();
        PlacementRef placement = placements.forApplication(a.getId())
                .map(p -> new PlacementRef(p.getId(), p.getCode(), p.getStatus().name(), nameOf(p.getLecturerId())))
                .orElse(null);
        List<Long> queue = service.pendingQueue();
        int index = queue.indexOf(a.getId());
        Long next = queue.stream().filter(qid -> !qid.equals(a.getId())).findFirst().orElse(null);
        return new ApplicationDetail(a.getId(), a.getStatus(), a.getSubmittedAt(), a.getDecidedAt(),
                nameOf(a.getDecidedBy()), a.getDecisionNote(), a.getWithdrawnAt(), a.getVersion(),
                StudentView.of(a.getStudent().getId(), profile), PostingView.of(a.getPosting()), eligibility, placement,
                new QueueInfo(index >= 0 ? index + 1 : null, queue.size(), next));
    }

    private String nameOf(Long userId) {
        return userId == null ? null : users.findById(userId).map(AppUser::getFullName).orElse(null);
    }

    // ---- request and response shapes ---------------------------------------------------------------------------

    record VersionRequest(Long version) {
    }

    /** lecturerId is optional: "có thể phân công sau" (FR-25, FR-75). The note is optional (FR-30). */
    record ApproveRequest(Long lecturerId, @Size(max = 2000, message = "TOO_LONG") String note, Long version) {
    }

    record RejectRequest(@Size(max = 2000, message = "TOO_LONG") String note, Long version) {
    }

    record PageResponse<T>(List<T> items, int page, int size, long total) {
    }

    record TermRef(Long id, String name, String status) {
        static TermRef of(Posting p) {
            return new TermRef(p.getTerm().getId(), p.getTerm().getName(), p.getTerm().getStatus().name());
        }
    }

    record PostingRef(Long id, String title, String companyName, PostingStatus status) {
        static PostingRef of(Posting p) {
            return new PostingRef(p.getId(), p.getTitle(), p.getCompany().getName(), p.getStatus());
        }
    }

    /** S-05 row (FR-22): status, decision date and decision note. Who decided is not shown to the Student. */
    record StudentApplication(Long id, PostingRef posting, TermRef term, Instant submittedAt, ApplicationStatus status,
            Instant decidedAt, String decisionNote, Instant withdrawnAt, long version) {
        static StudentApplication of(Application a) {
            return new StudentApplication(a.getId(), PostingRef.of(a.getPosting()), TermRef.of(a.getPosting()),
                    a.getSubmittedAt(), a.getStatus(), a.getDecidedAt(), a.getDecisionNote(), a.getWithdrawnAt(),
                    a.getVersion());
        }
    }

    record StudentRef(Long id, String fullName, String studentCode, String className) {
    }

    /** K-03 row. hasPlacementInTerm drives the "Đã có thực tập trong kỳ" flag (PA-04). */
    record ApplicationRow(Long id, StudentRef student, PostingRef posting, TermRef term, Instant submittedAt,
            ApplicationStatus status, Instant decidedAt, boolean hasPlacementInTerm) {
        static ApplicationRow of(Application a, StudentProfile profile, boolean hasPlacementInTerm) {
            return new ApplicationRow(a.getId(), new StudentRef(a.getStudent().getId(), a.getStudent().getFullName(),
                    profile == null ? null : profile.getStudentCode(), profile == null ? null : profile.getClassName()),
                    PostingRef.of(a.getPosting()), TermRef.of(a.getPosting()), a.getSubmittedAt(), a.getStatus(),
                    a.getDecidedAt(), hasPlacementInTerm);
        }
    }

    /** The embedded X-04 (FR-08). */
    record StudentView(Long id, String fullName, String email, String studentCode, String className, String major,
            String phone, String skills) {
        static StudentView of(Long id, ProfileView p) {
            return new StudentView(id, p.fullName(), p.email(), p.studentCode(), p.className(), p.major(), p.phone(), p.skills());
        }
    }

    record PostingView(Long id, String title, String companyName, TermRef term, PostingStatus status, int slots,
            String location, WorkMode workMode, LocalDate applicationDeadline, LocalDate startDate, LocalDate endDate) {
        static PostingView of(Posting p) {
            return new PostingView(p.getId(), p.getTitle(), p.getCompany().getName(), TermRef.of(p), p.getStatus(),
                    p.getSlots(), p.getLocation(), p.getWorkMode(), p.getApplicationDeadline(), p.getStartDate(), p.getEndDate());
        }
    }

    /** K-04 "Kiểm tra điều kiện". refusal is the server's own sentence for the first failing rule. */
    record EligibilityView(boolean pending, boolean termOpen, String activePlacementCode, long slotsFilled,
            int slotsTotal, boolean canApprove, String refusal) {
    }

    record PlacementRef(Long id, String code, String status, String lecturerName) {
    }

    record QueueInfo(Integer position, int total, Long nextPendingId) {
    }

    record ApplicationDetail(Long id, ApplicationStatus status, Instant submittedAt, Instant decidedAt,
            String decidedByName, String decisionNote, Instant withdrawnAt, long version, StudentView student,
            PostingView posting, EligibilityView eligibility, PlacementRef placement, QueueInfo queue) {
    }
}
