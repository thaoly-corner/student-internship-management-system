package com.sims.term;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;

public interface TermRepository extends JpaRepository<Term, Long> {

    /** Newest first: the term list a user scans starts with the current term. */
    List<Term> findAllByOrderByStartDateDesc();

    List<Term> findByStatusOrderByStartDateDesc(TermStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Term t where t.id = ?1")
    Optional<Term> lockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select t from Term t where t.id = ?1")
    Optional<Term> lockForRead(Long id);
}
