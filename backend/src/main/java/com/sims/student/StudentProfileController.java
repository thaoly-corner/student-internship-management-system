package com.sims.student;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import com.sims.student.StudentProfileService.ProfileChange;
import com.sims.student.StudentProfileService.ProfileView;
import com.sims.student.StudentProfileService.Updated;

/** S-02: GET and PUT /api/v1/me/student-profile. "me" is the session user; there is no id to tamper with. */
@RestController
@RequestMapping(SecurityConfig.API + "/me/student-profile")
public class StudentProfileController {

    private final StudentProfileService service;
    private final SecurityContextRepository contextRepository;

    public StudentProfileController(StudentProfileService service, SecurityContextRepository contextRepository) {
        this.service = service;
        this.contextRepository = contextRepository;
    }

    @GetMapping
    ProfileView get(@AuthenticationPrincipal SimsUserDetails user) {
        return service.get(user.id());
    }

    @PutMapping
    ProfileView update(@AuthenticationPrincipal SimsUserDetails user, @Valid @RequestBody ProfileRequest body,
            HttpServletRequest request, HttpServletResponse response) {
        Updated updated = service.update(user.id(), body.normalised());
        // The shell shows the name and the login email from the session; refresh it so it matches the saved data.
        SimsUserDetails refreshed = new SimsUserDetails(updated.user());
        refreshed.eraseCredentials();
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(refreshed, null, refreshed.getAuthorities()));
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
        return updated.view();
    }

    /** FR-05 fields; FR-06 checks. Codes resolve to Vietnamese field messages (messages.properties). */
    record ProfileRequest(
            @NotBlank(message = "REQUIRED") @Size(max = 20, message = "TOO_LONG") String studentCode,
            @NotBlank(message = "REQUIRED") @Size(max = 150, message = "TOO_LONG") String fullName,
            @NotBlank(message = "REQUIRED") @Email(message = "EMAIL_FORMAT") @Size(max = 254, message = "TOO_LONG") String email,
            @NotBlank(message = "REQUIRED") @Size(max = 50, message = "TOO_LONG") String className,
            @NotBlank(message = "REQUIRED") @Size(max = 150, message = "TOO_LONG") String major,
            @Size(max = 20, message = "TOO_LONG") String phone,
            @Size(max = 2000, message = "TOO_LONG") String skills,
            Long version) {

        /** Trim before validation so "  2212345 " is valid and stored as "2212345". */
        ProfileRequest {
            studentCode = trim(studentCode);
            fullName = trim(fullName);
            email = trim(email);
            className = trim(className);
            major = trim(major);
            phone = trim(phone);
            skills = skills == null ? null : skills.strip();
        }

        ProfileChange normalised() {
            return new ProfileChange(studentCode, fullName, email, className, major, blankToNull(phone),
                    blankToNull(skills), version);
        }

        private static String trim(String value) {
            return value == null ? null : value.trim();
        }

        private static String blankToNull(String value) {
            return value == null || value.isBlank() ? null : value;
        }
    }
}
