package com.sims.student;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.common.error.FieldRuleException;
import com.sims.common.error.FieldRuleException.Violation;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;

/**
 * S-02 Hồ sơ của tôi (FR-05 to FR-07). A Student reads and updates only their OWN profile: the user id always
 * comes from the server session, never from the request (FR-03). Validation and uniqueness are enforced here and
 * by the database (FR-06, FR-66); nothing is saved when any check fails.
 */
@Service
public class StudentProfileService {

    private final StudentProfileRepository profiles;
    private final AppUserRepository users;

    public StudentProfileService(StudentProfileRepository profiles, AppUserRepository users) {
        this.profiles = profiles;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public ProfileView get(Long userId) {
        AppUser user = studentAccount(userId);
        return profiles.findById(userId)
                .map(profile -> ProfileView.of(user, profile))
                .orElseGet(() -> ProfileView.empty(user));
    }

    /**
     * X-04 and the K-04 embed (FR-08): any Student's profile, read-only. The CALLER decides scope (Coordinator: all;
     * Lecturer: own students). Empty when the id is not a Student account.
     */
    @Transactional(readOnly = true)
    public java.util.Optional<ProfileView> readOnly(Long userId) {
        return users.findById(userId).filter(u -> u.getRole() == Role.STUDENT)
                .map(user -> profiles.findById(userId).map(p -> ProfileView.of(user, p)).orElseGet(() -> ProfileView.empty(user)));
    }

    /** Student IDs (MSSV) and classes for list rows, keyed by user id. */
    @Transactional(readOnly = true)
    public java.util.Map<Long, StudentProfile> profilesOf(java.util.Collection<Long> userIds) {
        java.util.Map<Long, StudentProfile> byId = new java.util.HashMap<>();
        profiles.findAllById(userIds).forEach(p -> byId.put(p.getUserId(), p));
        return byId;
    }

    @Transactional
    public Updated update(Long userId, ProfileChange change) {
        AppUser user = studentAccount(userId);
        StudentProfile existing = profiles.findById(userId).orElse(null);

        // Someone (another tab, another device) saved this profile since it was loaded.
        if (existing != null && !Objects.equals(change.version(), existing.getVersion())) {
            throw new ObjectOptimisticLockingFailureException(StudentProfile.class, userId);
        }

        List<Violation> violations = new ArrayList<>();
        if (profiles.studentCodeTakenByOther(change.studentCode(), userId)) {
            violations.add(new Violation("studentCode", "DUPLICATE"));
        }
        if (users.emailTakenByOther(change.email(), userId)) {
            violations.add(new Violation("email", "DUPLICATE"));
        }
        if (!violations.isEmpty()) {
            throw new FieldRuleException(violations);
        }

        boolean emailChanged = !user.getEmail().equalsIgnoreCase(change.email());
        user.changeIdentity(change.email(), change.fullName());
        StudentProfile profile = existing;
        if (profile == null) {
            profile = new StudentProfile(userId, change.studentCode(), change.className(), change.major(),
                    change.phone(), change.skills());
        } else {
            profile.update(change.studentCode(), change.className(), change.major(), change.phone(), change.skills());
        }

        try {
            users.saveAndFlush(user);
            profile = profiles.saveAndFlush(profile);
        } catch (DataIntegrityViolationException ex) {
            // A concurrent save took the same ID or email between our check and our write.
            throw duplicateFrom(ex);
        }
        return new Updated(ProfileView.of(user, profile), user, emailChanged);
    }

    private AppUser studentAccount(Long userId) {
        AppUser user = users.findById(userId).orElseThrow();
        if (user.getRole() != Role.STUDENT) {
            throw new IllegalStateException("Only Student accounts have a student profile");
        }
        return user;
    }

    private static RuntimeException duplicateFrom(DataIntegrityViolationException ex) {
        String message = String.valueOf(ex.getMostSpecificCause().getMessage());
        if (message.contains("ux_student_profile_code")) {
            return FieldRuleException.of("studentCode", "DUPLICATE");
        }
        if (message.contains("ux_app_user_email")) {
            return FieldRuleException.of("email", "DUPLICATE");
        }
        return ex;
    }

    /** Normalised input: trimmed, optional blanks stored as null. */
    public record ProfileChange(String studentCode, String fullName, String email, String className, String major,
            String phone, String skills, Long version) {
    }

    public record ProfileView(String studentCode, String fullName, String email, String className, String major,
            String phone, String skills, Long version) {

        static ProfileView of(AppUser user, StudentProfile profile) {
            return new ProfileView(profile.getStudentCode(), user.getFullName(), user.getEmail(), profile.getClassName(),
                    profile.getMajor(), profile.getPhone(), profile.getSkills(), profile.getVersion());
        }

        static ProfileView empty(AppUser user) {
            return new ProfileView(null, user.getFullName(), user.getEmail(), null, null, null, null, null);
        }
    }

    public record Updated(ProfileView view, AppUser user, boolean emailChanged) {
    }
}
