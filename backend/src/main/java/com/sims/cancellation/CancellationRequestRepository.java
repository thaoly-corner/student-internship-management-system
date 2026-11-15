package com.sims.cancellation;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CancellationRequestRepository extends JpaRepository<CancellationRequest, Long> {

    List<CancellationRequest> findByPlacementIdOrderByCreatedAtDescIdDesc(Long placementId);

    boolean existsByPlacementIdAndStatus(Long placementId, String status);

    /** K-01 "Yêu cầu hủy đang mở" (FR-65): Open requests on placements that can still be cancelled. */
    @Query("select count(r) from CancellationRequest r, Placement p where p.id = r.placementId and r.status = 'OPEN' "
            + "and p.status in (com.sims.placement.PlacementStatus.APPROVED, com.sims.placement.PlacementStatus.IN_PROGRESS)")
    long countOpenOnActivePlacements();

}
