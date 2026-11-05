package com.sims.term;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TermRepository extends JpaRepository<Term, Long> {

    /** Newest first: the term list a user scans starts with the current term. */
    List<Term> findAllByOrderByStartDateDesc();

    List<Term> findByStatusOrderByStartDateDesc(TermStatus status);
}
