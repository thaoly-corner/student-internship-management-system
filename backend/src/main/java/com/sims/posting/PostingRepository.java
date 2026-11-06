package com.sims.posting;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sims.term.TermStatus;

/**
 * Every list query carries the caller's scope in its WHERE clause (ARCHITECTURE.md 4.2): Company by company_id,
 * Student by Published + Open term, Coordinator unscoped. Nothing is filtered after loading.
 */
public interface PostingRepository extends JpaRepository<Posting, Long> {

    @EntityGraph(attributePaths = {"company", "term"})
    @Query("""
            select p from Posting p
            where (:companyId is null or p.company.id = :companyId)
              and (:termId is null or p.term.id = :termId)
              and (:status is null or p.status = :status)
              and (:q is null or lower(p.title) like lower(concat('%', cast(:q as string), '%'))
                   or lower(p.company.name) like lower(concat('%', cast(:q as string), '%')))
            """)
    Page<Posting> search(@Param("companyId") Long companyId, @Param("status") PostingStatus status,
            @Param("q") String q, @Param("termId") Long termId, Pageable pageable);

    /** FR-13 / FR-16: what a Student may see, with the FR-17 (S) filters: keyword, company, work mode. */
    @EntityGraph(attributePaths = {"company", "term"})
    @Query("""
            select p from Posting p
            where p.status = com.sims.posting.PostingStatus.PUBLISHED and p.term.status = :open
              and (:termId is null or p.term.id = :termId)
              and (:companyId is null or p.company.id = :companyId)
              and (:workMode is null or p.workMode = :workMode)
              and (:q is null or lower(p.title) like lower(concat('%', cast(:q as string), '%'))
                   or lower(p.company.name) like lower(concat('%', cast(:q as string), '%'))
                   or lower(p.requirements) like lower(concat('%', cast(:q as string), '%')))
            """)
    Page<Posting> visibleToStudents(@Param("open") TermStatus open, @Param("q") String q,
            @Param("companyId") Long companyId, @Param("workMode") WorkMode workMode, @Param("termId") Long termId, Pageable pageable);

    /** FR-28: the approval holds this row lock while it counts the posting's placements, so slots cannot be overrun. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Posting p where p.id = :id")
    Optional<Posting> lockById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"company", "term"})
    @Query("select p from Posting p where p.id = :id")
    Optional<Posting> findWithCompanyAndTerm(@Param("id") Long id);

    @Query("""
            select p.status as status, count(p) as total from Posting p
            where (:companyId is null or p.company.id = :companyId)
              and (:termId is null or p.term.id = :termId)
            group by p.status
            """)
    List<StatusCount> countByStatus(@Param("companyId") Long companyId, @Param("termId") Long termId);

    /** The Coordinator's review queue (K-02): oldest submission first. */
    @Query("select p.id from Posting p where p.status = com.sims.posting.PostingStatus.PENDING order by p.submittedAt asc, p.id asc")
    List<Long> pendingQueue();

    interface StatusCount {
        PostingStatus getStatus();

        long getTotal();
    }
}
