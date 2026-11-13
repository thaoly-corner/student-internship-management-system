package com.sims.placement;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;

public interface PlacementRepository extends JpaRepository<Placement, Long> {

    /** FR-31/80: ownership is part of the SQL predicate, even when a caller supplies another filter. */
    @Query("""
            select p from Placement p join AppUser s on s.id = p.studentId
            left join StudentProfile sp on sp.userId = p.studentId
            join Company c on c.id = p.companyId join Posting j on j.id = p.postingId
            join Term t on t.id = p.termId
            where (:studentId is null or p.studentId = :studentId)
              and (:scopeCompany is null or p.companyId = :scopeCompany)
              and (:scopeLecturer is null or p.lecturerId = :scopeLecturer)
              and (:openOnly = false or t.status = com.sims.term.TermStatus.OPEN)
              and (:termId is null or p.termId = :termId)
              and (:companyId is null or p.companyId = :companyId)
              and (:lecturerId is null or p.lecturerId = :lecturerId)
              and (:status is null or p.status = :status)
              and (:needed = false or (p.lecturerId is null and p.status in
                   (com.sims.placement.PlacementStatus.APPROVED, com.sims.placement.PlacementStatus.IN_PROGRESS)))
              and (:q is null or lower(s.fullName) like lower(concat('%', cast(:q as string), '%'))
                   or lower(sp.studentCode) like lower(concat('%', cast(:q as string), '%'))
                   or lower(p.code) like lower(concat('%', cast(:q as string), '%'))
                   or lower(c.name) like lower(concat('%', cast(:q as string), '%'))
                   or lower(j.title) like lower(concat('%', cast(:q as string), '%')))
            """)
    Page<Placement> search(@Param("studentId") Long studentId, @Param("scopeCompany") Long scopeCompany,
            @Param("scopeLecturer") Long scopeLecturer, @Param("openOnly") boolean openOnly,
            @Param("termId") Long termId, @Param("companyId") Long companyId, @Param("lecturerId") Long lecturerId,
            @Param("status") PlacementStatus status, @Param("needed") boolean needed, @Param("q") String q,
            Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Placement p where p.id = :id")
    Optional<Placement> lockById(@Param("id") Long id);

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

    /** L-01 / L-02 (M13): the placements this Lecturer is assigned to now (FR-31). */
    @Query("select p.id from Placement p where p.lecturerId = :lecturerId")
    List<Long> idsForLecturer(@Param("lecturerId") Long lecturerId);
}
