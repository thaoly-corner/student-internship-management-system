package com.sims.progress;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProgressUpdateRepository extends JpaRepository<ProgressUpdate, Long> {

    List<ProgressUpdate> findByPlacementIdOrderByWeekStartDesc(Long placementId);

    boolean existsByPlacementIdAndWeekStart(Long placementId, LocalDate weekStart);

    /**
     * L-01 / L-02 (FR-43, DECISION_LOG L-01): updates of the given placements that have no comment from this
     * Lecturer yet, oldest submission first.
     */
    @Query("select u from ProgressUpdate u where u.placementId in :placementIds and not exists ("
            + "select c.id from LecturerComment c where c.progressUpdateId = u.id and c.lecturerId = :lecturerId) "
            + "order by u.submittedAt asc, u.id asc")
    List<ProgressUpdate> awaitingComment(@Param("placementIds") Collection<Long> placementIds, @Param("lecturerId") Long lecturerId);
}
