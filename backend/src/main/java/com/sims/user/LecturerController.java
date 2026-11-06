package com.sims.user;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sims.security.SecurityConfig;

/** The K-04 "Giảng viên hướng dẫn" choices (FR-25, FR-75). PA-32: every active Lecturer, no capacity limit. */
@RestController
public class LecturerController {

    private final AppUserRepository users;

    public LecturerController(AppUserRepository users) {
        this.users = users;
    }

    @GetMapping(SecurityConfig.API + "/lecturers")
    List<LecturerRef> list() {
        return users.findByRoleAndStatusOrderByFullNameAsc(Role.LECTURER, UserStatus.ACTIVE).stream()
                .map(u -> new LecturerRef(u.getId(), u.getFullName())).toList();
    }

    record LecturerRef(Long id, String fullName) {
    }
}
