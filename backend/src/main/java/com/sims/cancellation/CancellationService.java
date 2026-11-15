package com.sims.cancellation;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.placement.Placement;
import com.sims.placement.PlacementQueryService;
import com.sims.placement.PlacementRepository;
import com.sims.placement.PlacementService;
import com.sims.security.SimsUserDetails;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/**
 * FR-77 (Should) with PA-27: the placement's Student asks for cancellation with a reason, at most one Open request
 * per placement, while the placement is Approved or In progress. The Coordinator accepts (the placement is cancelled
 * with that reason, FR-32) or declines with a required note. The Student never changes the placement status.
 */
@Service
public class CancellationService {

    static final int TEXT_MAX = 2000;

    private final CancellationRequestRepository requests;
    private final PlacementQueryService placementScope;
    private final PlacementRepository placements;
    private final PlacementService placementService;
    private final AppUserRepository users;
    private final AuditService audit;
    private final Clock clock;

    public CancellationService(CancellationRequestRepository requests, PlacementQueryService placementScope,
            PlacementRepository placements, PlacementService placementService, AppUserRepository users, AuditService audit, Clock clock) {
        this.requests = requests;
        this.placementScope = placementScope;
        this.placements = placements;
        this.placementService = placementService;
        this.users = users;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Listing list(SimsUserDetails user, Long placementId) {
        if (user == null || (user.role() != Role.STUDENT && user.role() != Role.COORDINATOR)) throw forbidden();
        Placement p = placementScope.requireVisible(user, placementId);
        List<CancellationRequest> rows = requests.findByPlacementIdOrderByCreatedAtDescIdDesc(placementId);
        Map<Long, AppUser> people = users.findAllById(rows.stream().map(CancellationRequest::getDecidedBy).filter(Objects::nonNull).toList())
                .stream().collect(Collectors.toMap(AppUser::getId, Function.identity()));
        boolean open = rows.stream().anyMatch(r -> CancellationRequest.OPEN.equals(r.getStatus()));
        boolean owner = user.role() == Role.STUDENT && Objects.equals(user.id(), p.getStudentId());
        return new Listing(rows.stream().map(r -> view(r, people.get(r.getDecidedBy()))).toList(),
                owner && p.isActive() && !open, user.role() == Role.COORDINATOR && p.isActive());
    }

    @Transactional(readOnly = true)
    public long openCount(SimsUserDetails user) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
        return requests.countOpenOnActivePlacements();
    }

    @Transactional
    public View request(SimsUserDetails user, Long placementId, String reason) {
        if (user == null || user.role() != Role.STUDENT) throw forbidden();
        placementScope.requireVisible(user, placementId);
        Placement p = placements.lockById(placementId).orElseThrow(CancellationService::notFound);
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY_WORK");
        String clean = text("reason", reason);
        if (requests.existsByPlacementIdAndStatus(placementId, CancellationRequest.OPEN)) throw new ApiException(HttpStatus.CONFLICT, "OPEN_REQUEST_EXISTS");
        CancellationRequest r;
        try {
            r = requests.saveAndFlush(new CancellationRequest(placementId, user.id(), clean, clock.instant()));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "OPEN_REQUEST_EXISTS");
        }
        audit.record(user.id(), "CANCELLATION_REQUESTED", "placement", placementId, clean, null, Map.of("requestId", r.getId()));
        return view(r, null);
    }

    @Transactional
    public View accept(SimsUserDetails user, Long requestId, Long version) {
        CancellationRequest r = openRequest(user, requestId, version);
        Placement p = placements.findById(r.getPlacementId()).orElseThrow(CancellationService::notFound);
        // FR-32 path: locks the posting and placement, checks the status and frees the slot; its audit row follows.
        placementService.cancel(user, p.getId(), r.getReason(), p.getVersion());
        r.decide(true, user.id(), null, clock.instant());
        requests.saveAndFlush(r);
        audit.record(user.id(), "CANCELLATION_REQUEST_ACCEPTED", "placement", p.getId(), r.getReason(), null, Map.of("requestId", r.getId()));
        return view(r, users.findById(user.id()).orElse(null));
    }

    @Transactional
    public View decline(SimsUserDetails user, Long requestId, Long version, String note) {
        CancellationRequest r = openRequest(user, requestId, version);
        String clean = text("note", note);
        Placement p = placements.lockById(r.getPlacementId()).orElseThrow(CancellationService::notFound);
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY");
        r.decide(false, user.id(), clean, clock.instant());
        requests.saveAndFlush(r);
        audit.record(user.id(), "CANCELLATION_REQUEST_DECLINED", "placement", p.getId(), clean, null, Map.of("requestId", r.getId()));
        return view(r, users.findById(user.id()).orElse(null));
    }

    private CancellationRequest openRequest(SimsUserDetails user, Long requestId, Long version) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
        CancellationRequest r = requests.findById(requestId).orElseThrow(CancellationService::notFound);
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (r.getVersion() != version) throw new ObjectOptimisticLockingFailureException(CancellationRequest.class, requestId);
        if (!CancellationRequest.OPEN.equals(r.getStatus())) throw new ApiException(HttpStatus.CONFLICT, "REQUEST_NOT_OPEN");
        return r;
    }

    private static String text(String field, String value) {
        String clean = value == null ? "" : value.strip();
        if (clean.isEmpty()) throw FieldRuleException.of(field, "REQUIRED");
        if (clean.length() > TEXT_MAX) throw FieldRuleException.of(field, "TOO_LONG");
        return clean;
    }

    private static View view(CancellationRequest r, AppUser decidedBy) {
        return new View(r.getId(), r.getPlacementId(), r.getReason(), r.getStatus(), r.getCreatedAt(), r.getDecidedAt(),
                decidedBy == null ? null : decidedBy.getFullName(), r.getDecisionNote(), r.getVersion());
    }

    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    public record View(Long id, Long placementId, String reason, String status, Instant createdAt, Instant decidedAt,
            String decidedBy, String decisionNote, long version) { }
    /** {@code canRequest}: the owning Student, now. {@code canDecide}: the Coordinator while the placement is active. */
    public record Listing(List<View> items, boolean canRequest, boolean canDecide) { }
}
