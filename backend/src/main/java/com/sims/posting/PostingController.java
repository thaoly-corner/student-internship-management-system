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

    public PostingController(PostingService service, AppUserRepository users) {
        this.service = service;
        this.users = users;
    }

    @GetMapping
    PageResponse<PostingSummary> list(@AuthenticationPrincipal SimsUserDetails user,
            @RequestParam(required = false) PostingStatus status, @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        Page<Posting> result = service.list(user, status, q, page, size);
        return new PageResponse<>(result.map(p -> PostingSummary.of(p, user.role())).getContent(),
                result.getNumber(), result.getSize(), result.getTotalElements());
    }

    @GetMapping("/counts")
    Map<PostingStatus, Long> counts(@AuthenticationPrincipal SimsUserDetails user) {
        return service.counts(user);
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

    @PostMapping("/{id}/reject")
    PostingDetail reject(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id,
            @Valid @RequestBody RejectRequest body) {
        return detail(service.reject(user, id, body.reason(), body.version()), user);
    }

    private PostingDetail detail(Posting posting, SimsUserDetails user) {
        QueueInfo queue = null;
        if (user.role() == Role.COORDINATOR) {
            List<Long> pending = service.pendingQueue();
            int index = pending.indexOf(posting.getId());
            Long next = pending.stream().filter(pid -> !pid.equals(posting.getId())).findFirst().orElse(null);
            queue = new QueueInfo(index >= 0 ? index + 1 : null, pending.size(), next);
        }
        String decidedByName = user.role() == Role.STUDENT || posting.getDecidedBy() == null ? null
                : users.findById(posting.getDecidedBy()).map(u -> u.getFullName()).orElse(null);
        return PostingDetail.of(posting, user.role(), decidedByName, queue);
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

    record TermRef(Long id, String name, String status) {
    }

    record QueueInfo(Integer position, int total, Long nextPendingId) {
    }

    record PostingSummary(Long id, String title, CompanyRef company, TermRef term, int slots, String location,
            WorkMode workMode, LocalDate applicationDeadline, LocalDate startDate, LocalDate endDate,
            PostingStatus status, String rejectionReason, Instant submittedAt) {

        static PostingSummary of(Posting p, Role role) {
            boolean staff = role != Role.STUDENT; // review details are not shown to Students
            return new PostingSummary(p.getId(), p.getTitle(),
                    new CompanyRef(p.getCompany().getId(), p.getCompany().getName()),
                    new TermRef(p.getTerm().getId(), p.getTerm().getName(), p.getTerm().getStatus().name()),
                    p.getSlots(), p.getLocation(), p.getWorkMode(), p.getApplicationDeadline(), p.getStartDate(),
                    p.getEndDate(), p.getStatus(), staff ? p.getRejectionReason() : null,
                    staff ? p.getSubmittedAt() : null);
        }
    }

    record PostingDetail(Long id, String title, CompanyRef company, TermRef term, String description,
            String requirements, int slots, String location, WorkMode workMode, LocalDate applicationDeadline,
            LocalDate startDate, LocalDate endDate, PostingStatus status, String rejectionReason, Instant submittedAt,
            Instant decidedAt, String decidedByName, boolean editable, long version, QueueInfo queue) {

        static PostingDetail of(Posting p, Role role, String decidedByName, QueueInfo queue) {
            boolean staff = role != Role.STUDENT;
            return new PostingDetail(p.getId(), p.getTitle(),
                    new CompanyRef(p.getCompany().getId(), p.getCompany().getName()),
                    new TermRef(p.getTerm().getId(), p.getTerm().getName(), p.getTerm().getStatus().name()),
                    p.getDescription(), p.getRequirements(), p.getSlots(), p.getLocation(), p.getWorkMode(),
                    p.getApplicationDeadline(), p.getStartDate(), p.getEndDate(), p.getStatus(),
                    staff ? p.getRejectionReason() : null, staff ? p.getSubmittedAt() : null,
                    staff ? p.getDecidedAt() : null, decidedByName,
                    role == Role.COMPANY && p.isEditable(), p.getVersion(), queue);
        }
    }
}
