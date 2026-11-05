package com.sims.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sims.common.error.ApiException;
import com.sims.company.CompanyRepository;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

/** X-01 login, logout (handled by the security filter) and the current session (FR-01, FR-02). */
@RestController
@RequestMapping(SecurityConfig.API + "/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final CsrfAuthenticationStrategy csrfStrategy;
    private final CompanyRepository companies;

    public AuthController(AuthenticationManager authenticationManager, SecurityContextRepository contextRepository,
            CookieCsrfTokenRepository csrfRepository, CompanyRepository companies) {
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.csrfStrategy = new CsrfAuthenticationStrategy(csrfRepository);
        this.companies = companies;
    }

    /** Issues the XSRF-TOKEN cookie before the first mutating request. */
    @GetMapping("/csrf")
    ResponseEntity<Void> csrf() {
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    SessionUser login(@Valid @RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(body.email().trim(), body.password()));
        } catch (AuthenticationException ex) {
            // One generic message for unknown email, wrong password and inactive account (X-01).
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS");
        }
        if (request.getSession(false) != null) {
            request.changeSessionId(); // session fixation protection
        }
        csrfStrategy.onAuthentication(authentication, request, response); // new CSRF token after login
        if (request.getAttribute(CsrfToken.class.getName()) instanceof CsrfToken fresh) {
            fresh.getToken(); // write the new XSRF-TOKEN cookie in this response
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
        return toSessionUser((SimsUserDetails) authentication.getPrincipal());
    }

    @GetMapping("/me")
    SessionUser me(@AuthenticationPrincipal SimsUserDetails user) {
        return toSessionUser(user);
    }

    private SessionUser toSessionUser(SimsUserDetails user) {
        String companyName = user.companyId() == null ? null
                : companies.findById(user.companyId()).map(c -> c.getName()).orElse(null);
        return new SessionUser(user.id(), user.getUsername(), user.fullName(), user.role(), user.companyId(), companyName);
    }
}
