package com.sims.student;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface StudentProfileRepository extends JpaRepository<StudentProfile, Long> {

    /** FR-06: another student already uses this ID (compared case-insensitively, like the unique index). */
    @Query("select count(p) > 0 from StudentProfile p where lower(p.studentCode) = lower(?1) and p.userId <> ?2")
    boolean studentCodeTakenByOther(String studentCode, Long userId);
}
