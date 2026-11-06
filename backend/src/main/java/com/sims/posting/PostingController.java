package com.sims.posting;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sims.application.Application;
import com.sims.application.ApplicationService;
import com.sims.application.ApplicationStatus;
import com.sims.common.error.ProblemFactory;
import com.sims.posting.Posting.PostingContent;
import com.sims.posting.PostingService.PostingInput;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/** /api/v1/postings: C-02, C-03 (Company), K-02 (Coordinator) and the Student visibility rule (FR-13). */
@RestController
@RequestMapping(SecurityConfig.API + "/postings")
public class PostingController {

    private final PostingService service;
    private final AppUserRepository users;
    private final ApplicationService applications;
    private final ProblemFactory problems;

    public PostingController(PostingService service, AppUserRepository users, ApplicationService applications,
            ProblemFactory problems) {
        this.service = service;
        this.users = users;
        this.applications = applications;
        this.problems = problems;
    }

    /** companyId and workMode are the Student's S-03 filters (FR-17, S). */
    @GetMapping
    PageResponse<PostingSummary> list(@AuthenticationPrincipal SimsUserDetails user,
            @RequestParam(required = false) PostingStatus status, @RequestParam(required = false) String q,
            @RequestParam(required = false) Long companyId, @RequestParam(required = false) WorkMode workMode,
            @RequestParam(required = false) Long termId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        Page<Posting> result = service.list(user, status, q, companyId, workMode, termId, page, size);
        Map<Long, Application> mine = user.role() == Role.STUDENT
                ? applications.ownForPostings(user.id(), result.map(Posting::getId).getContent()) : Map.of();
        return new PageResponse<>(result.map(p -> PostingSummary.of(p, user.role(), studentView(p, mine.get(p.getId()), user)))
                .getContent(), result.getNumber(), result.getSize(), result.getTotalElements());
    }

    /**
     * For a Student only: their application to this posting, and the sentence that explains why "Ứng tuyển" is not
     * offered (FR-19 to FR-21, PA-31). The same rule refuses the POST, so the page and the server agree.
     */
    private StudentView studentView(Posting posting, Application mine, SimsUserDetails user) {
        if (user.role() != Role.STUDENT) {
            return null;
        }
        MyApplication own = mine == null ? null : new MyApplication(mine.getId(), mine.getStatus(), mine.getSubmittedAt());
        var refusal = applications.applyRefusal(posting, mine != null);
        return new StudentView(own, refusal.map(r -> r.code()).orElse(null),
                refusal.map(r -> problems.detail(r.code(), r.args())).orElse(null));
    }

    @GetMapping("/counts")
    Map<PostingStatus, Long> counts(@AuthenticationPrincipal SimsUserDetails user, @RequestParam(required = false) Long termId) {
        return service.counts(user, termId);
    }

    @GetMapping("/{id}")
    PostingDetail get(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        return detail(service.get(user, id), user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    PostingDetail create(@AuthenticationPrincipal SimsUserDetails user, @Valid @RequestBody PostingRequest body) {
        return detail(service.create(user, body.input()), user);
    }

    @PutMapping("/{id}")
    PostingDetail update(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @Valid @RequestBody PostingRequest body) {
        return detail(service.update(user, id, body.input(), body.version()), user);
    }

    @PostMapping("/{id}/publish")
    PostingDetail publish(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestBody(required = false) DecisionRequest body) {
        return detail(service.publish(user, id, body == null ? null : body.version()), user);
    }

    @PostMapping("/{id}/close")
    PostingDetail close(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @RequestBody DecisionRequest body) {
        service.close(user, id, body.version());
        return detail(service.get(user, id), user);
    }

    @PostMapping("/{id}/reject")
    PostingDetail reject(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @Valid @RequestBody RejectRequest body) {
        return detail(service.reject(user, id, body.reason(), body.version()), user);
    }

    private PostingDetail detail(Posting posting, SimsUserDetails user) {
        StudentView student = user.role() == Role.STUDENT
                ? studentView(posting, applications.ownForPostings(user.id(), List.of(posting.getId())).get(posting.getId()), user)
                : null;
        QueueInfo queue = null;
        if (user.role() == Role.COORDINATOR) {
            List<Long> pending = service.pendingQueue();
            int index = pending.indexOf(posting.getId());
            Long next = pending.stream().filter(pid -> !pid.equals(posting.getId())).findFirst().orElse(null);
            queue = new QueueInfo(index >= 0 ? index + 1 : null, pending.size(), next);
        }
        String decidedByName = user.role() == Role.STUDENT || posting.getDecidedBy() == null ? null
                : users.findById(posting.getDecidedBy()).map(u -> u.getFullName()).orElse(null);
        return PostingDetail.of(posting, user.role(), decidedByName, queue, student);
    }

    // ---- request and response shapes -------------------------------------------------------------------------

    record PostingRequest(
            @NotNull(message = "REQUIRED") Long termId,
            @NotBlank(message = "REQUIRED") @Size(max = 200, message = "TOO_LONG") String title,
            @NotBlank(message = "REQUIRED") @Size(max = 5000, message = "TOO_LONG") String description,
            @NotBlank(message = "REQUIRED") @Size(max = 5000, message = "TOO_LONG") String requirements,
            @NotNull(message = "REQUIRED") @Min(value = 1, message = "MIN") @Max(value = 1000, message = "MAX") Integer slots,
            @NotBlank(message = "REQUIRED") @Size(max = 200, message = "TOO_LONG") String location,
            @NotNull(message = "REQUIRED") WorkMode workMode,
            @NotNull(message = "REQUIRED") LocalDate applicationDeadline,
            @NotNull(message = "REQUIRED") LocalDate startDate,
            @NotNull(message = "REQUIRED") LocalDate endDate,
            Long version) {

        PostingRequest {
            title = strip(title);
            description = strip(description);
            requirements = strip(requirements);
            location = strip(location);
        }

        PostingInput input() {
            return new PostingInput(termId, new PostingContent(title, description, requirements, slots, location,
                    workMode, applicationDeadline, startDate, endDate));
        }

        private static String strip(String value) {
            return value == null ? null : value.strip();
        }
    }

    record DecisionRequest(Long version) {
    }

    record RejectRequest(@Size(max = 2000, message = "TOO_LONG") String reason, Long version) {
    }

    record PageResponse<T>(List<T> items, int page, int size, long total) {
    }

    record CompanyRef(Long id, String name) {
    }

    record TermRef(Long id, String name, String status, LocalDate applicationOpenDate, LocalDate applicationCloseDate) {
        static TermRef of(Posting p) {
            return new TermRef(p.getTerm().getId(), p.getTerm().getName(), p.getTerm().getStatus().name(),
                    p.getTerm().getApplicationOpenDate(), p.getTerm().getApplicationCloseDate());
        }
    }

    record MyApplication(Long id, ApplicationStatus status, Instant submittedAt) {
    }

    /** Student-only part of a posting: myApplication (S-03 "Đã ứng tuyển") and why applying is blocked, if it is. */
    record StudentView(MyApplication myApplication, String applyBlockCode, String applyBlock) {
    }

    record QueueInfo(Integer position, int total, Long nextPendingId) {
    }

    record PostingSummary(Long id, String title, CompanyRef company, TermRef term, int slots, String location,
            WorkMode workMode, LocalDate applicationDeadline, LocalDate startDate, LocalDate endDate,
            PostingStatus status, String rejectionReason, Instant submittedAt, StudentView student) {

        static PostingSummary of(Posting p, Role role, StudentView student) {
            boolean staff = role != Role.STUDENT; // review details are not shown to Students
            return new PostingSummary(p.getId(), p.getTitle(),
                    new CompanyRef(p.getCompany().getId(), p.getCompany().getName()),
                    TermRef.of(p),
                    p.getSlots(), p.getLocation(), p.getWorkMode(), p.getApplicationDeadline(), p.getStartDate(),
                    p.getEndDate(), p.getStatus(), staff ? p.getRejectionReason() : null,
                    staff ? p.getSubmittedAt() : null, student);
        }
    }

    record PostingDetail(Long id, String title, CompanyRef company, TermRef term, String description,
            String requirements, int slots, String location, WorkMode workMode, LocalDate applicationDeadline,
            LocalDate startDate, LocalDate endDate, PostingStatus status, String rejectionReason, Instant submittedAt,
            Instant decidedAt, String decidedByName, boolean editable, long version, QueueInfo queue, StudentView student) {

        static PostingDetail of(Posting p, Role role, String decidedByName, QueueInfo queue, StudentView student) {
            boolean staff = role != Role.STUDENT;
            return new PostingDetail(p.getId(), p.getTitle(),
                    new CompanyRef(p.getCompany().getId(), p.getCompany().getName()),
                    TermRef.of(p),
                    p.getDescription(), p.getRequirements(), p.getSlots(), p.getLocation(), p.getWorkMode(),
                    p.getApplicationDeadline(), p.getStartDate(), p.getEndDate(), p.getStatus(),
                    staff ? p.getRejectionReason() : null, staff ? p.getSubmittedAt() : null,
                    staff ? p.getDecidedAt() : null, decidedByName,
                    role == Role.COMPANY && p.isEditable(), p.getVersion(), queue, student);
        }
    }
}
