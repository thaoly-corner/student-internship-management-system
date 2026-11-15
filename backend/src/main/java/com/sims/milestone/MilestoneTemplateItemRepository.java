package com.sims.milestone;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MilestoneTemplateItemRepository extends JpaRepository<MilestoneTemplateItem, Long> {

    List<MilestoneTemplateItem> findAllByOrderBySortOrderAsc();

    /** K-07 shows the template in the order its due dates fall. */
    List<MilestoneTemplateItem> findAllByOrderByDueOffsetDaysAscSortOrderAscIdAsc();

    @Query("select coalesce(max(t.sortOrder), 0) from MilestoneTemplateItem t")
    int maxSortOrder();
}
