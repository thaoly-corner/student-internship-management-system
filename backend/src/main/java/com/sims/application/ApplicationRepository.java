package com.sims.application;

import java.util.Collection;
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

/** Every list carries the caller's scope in its WHERE clause (ARCHITECTURE.md 4.2). */
public interface ApplicationRepository extends JpaRepository<Application, Long> {

    /** S-05, S-01: a Student's own applications, in Open terms only (FR-22, FR-80). */
    @EntityGraph(attributePaths = {"posting", "posting.company", "posting.term"})
    @Query("""
            select a from Application a
            where a.student.id = :studentId and a.posting.term.status = :open
            """)
    Page<Application> ownInTerms(@Param("studentId") Long studentId, @Param("open") TermStatus open, Pageable pageable);

    /** S-03 / S-04 marks: the Student's applications to these postings. */
    @Query("select a from Application a where a.student.id = :studentId and a.posting.id in :postingIds")
    List<Application> ownForPostings(@Param("studentId") Long studentId, @Param("postingIds") Collection<Long> postingIds);

    boolean existsByStudentIdAndPostingId(Long studentId, Long postingId);

    /** K-03 (FR-24, FR-80): filtered by status, term, posting and student name or student ID. */
    @EntityGraph(attributePaths = {"student", "posting", "posting.company", "posting.term"})
    @Query("""
            select a from Application a
            where (:status is null or a.status = :status)
              and (:termId is null or a.posting.term.id = :termId)
              and (:postingId is null or a.posting.id = :postingId)
              and (:student is null
                   or lower(a.student.fullName) like lower(concat('%', cast(:student as string), '%'))
                   or exists (select 1 from StudentProfile sp where sp.userId = a.student.id
                              and lower(sp.studentCode) like lower(concat('%', cast(:student as string), '%'))))
            """)
    Page<Application> search(@Param("status") ApplicationStatus status, @Param("termId") Long termId,
            @Param("postingId") Long postingId, @Param("student") String student, Pageable pageable);

    /** K-03 tabs, K-01 and the sidebar badge. Counted with the same term filter as the list. */
    @Query("""
            select a.status as status, count(a) as total from Application a
            where (:termId is null or a.posting.term.id = :termId)
            group by a.status
            """)
    List<StatusCount> countByStatus(@Param("termId") Long termId);

    @EntityGraph(attributePaths = {"student", "posting", "posting.company", "posting.term"})
    @Query("select a from Application a where a.id = :id")
    Optional<Application> findDetailed(@Param("id") Long id);

    /** Serialises decisions on one application: a second Coordinator waits, then sees it is no longer Pending. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Application a where a.id = :id")
    Optional<Application> lockById(@Param("id") Long id);

    /** The K-04 queue (QueueNext): Pending applications, oldest submission first. */
    @Query("select a.id from Application a where a.status = com.sims.application.ApplicationStatus.PENDING order by a.submittedAt asc, a.id asc")
    List<Long> pendingQueue();

    interface StatusCount {
        ApplicationStatus getStatus();

        long getTotal();
    }
}
