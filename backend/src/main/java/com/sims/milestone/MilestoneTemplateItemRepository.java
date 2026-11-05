package com.sims.milestone;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MilestoneTemplateItemRepository extends JpaRepository<MilestoneTemplateItem, Long> {

    List<MilestoneTemplateItem> findAllByOrderBySortOrderAsc();
}
