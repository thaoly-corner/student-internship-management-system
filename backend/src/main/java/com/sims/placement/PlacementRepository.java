package com.sims.placement;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlacementRepository extends JpaRepository<Placement, Long> {

    /** BR2 / FR-27: the student's valid (not Cancelled) placement in a term, if any. */
    @Query("""
            select p from Placement p
            where p.studentId = :studentId and p.termId = :termId
              and p.status <> com.sims.placement.PlacementStatus.CANCELLED
            """)
    Optional<Placement> activeInTerm(@Param("studentId") Long studentId, @Param("termId") Long termId);

    /** K-03 flag column: which of these students already hold a valid placement, per term. */
    @Query("""
            select p from Placement p
            where p.studentId in :studentIds and p.status <> com.sims.placement.PlacementStatus.CANCELLED
            """)
    List<Placement> activeForStudents(@Param("studentIds") Collection<Long> studentIds);

    /** FR-28: non-cancelled placements of a posting. */
    @Query("""
            select count(p) from Placement p
            where p.postingId = :postingId and p.status <> com.sims.placement.PlacementStatus.CANCELLED
            """)
    long countActiveForPosting(@Param("postingId") Long postingId);

    Optional<Placement> findByApplicationId(Long applicationId);

    /** X-04 scope for a Lecturer (FR-08, FR-31): the Lecturer is assigned to a placement of this student. */
    boolean existsByStudentIdAndLecturerId(Long studentId, Long lecturerId);

    @Query(value = "select nextval('placement_code_seq')", nativeQuery = true)
    long nextCodeNumber();
}
