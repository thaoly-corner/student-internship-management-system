package com.sims.milestone;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MilestoneRepository extends JpaRepository<Milestone, Long> {

    List<Milestone> findByPlacementIdOrderBySortOrderAscIdAsc(Long placementId);
}
