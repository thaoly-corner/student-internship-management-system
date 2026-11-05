package com.sims.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    /** Emails are compared case-insensitively, matching the lower(email) unique index. */
    @Query("select u from AppUser u where lower(u.email) = lower(?1)")
    Optional<AppUser> findByEmailIgnoreCase(String email);

    /** FR-06: another account already uses this email (login emails are unique across every role). */
    @Query("select count(u) > 0 from AppUser u where lower(u.email) = lower(?1) and u.id <> ?2")
    boolean emailTakenByOther(String email, Long userId);

    /** K-04 Lecturer select (FR-25, FR-75; PA-32: every active Lecturer is eligible, no capacity limit). */
    List<AppUser> findByRoleAndStatusOrderByFullNameAsc(Role role, UserStatus status);
}
