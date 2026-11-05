package com.sims.student;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.sims.common.error.ApiException;
import com.sims.placement.PlacementService;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

/**
 * X-04 Hồ sơ sinh viên, read-only (FR-08; SRS 5.2 "Own profile": Lecturer R (assigned), Coordinator R (all)).
 * A Lecturer sees only students of placements assigned to them, and is refused with 403 otherwise (backlog M08).
 */
@RestController
public class StudentDirectoryController {

    private final StudentProfileService profiles;
    private final PlacementService placements;

    public StudentDirectoryController(StudentProfileService profiles, PlacementService placements) {
        this.profiles = profiles;
        this.placements = placements;
    }

    @GetMapping(SecurityConfig.API + "/students/{id}/profile")
    StudentProfileView get(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) {
        if (user.role() == Role.LECTURER && !placements.lecturerSupervises(user.id(), id)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        var view = profiles.readOnly(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"));
        return new StudentProfileView(id, view.fullName(), view.email(), view.studentCode(), view.className(),
                view.major(), view.phone(), view.skills());
    }

    record StudentProfileView(Long id, String fullName, String email, String studentCode, String className,
            String major, String phone, String skills) {
    }
}
