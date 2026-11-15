package com.sims.milestone;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MilestoneRepository extends JpaRepository<Milestone, Long> {

    List<Milestone> findByPlacementIdOrderBySortOrderAscIdAsc(Long placementId);

    /** The order every milestone list uses: by due date, then the template order. */
    List<Milestone> findByPlacementIdOrderByDueDateAscSortOrderAscIdAsc(Long placementId);

    @Query("select coalesce(max(m.sortOrder), 0) from Milestone m where m.placementId = :placementId")
    int maxSortOrder(@Param("placementId") Long placementId);
}
