package com.sims.security;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Server-side authentication and the role gate (FR-01 to FR-04, NFR-01, NFR-09; DEC-12 A3).
 * Default deny: every endpoint not listed here is refused, 401 for anonymous callers and 403 for signed-in users.
 * Later modules add their endpoints explicitly with their role rules.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    public static final String API = "/api/v1";

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET) // not in the seed profile
    SecurityFilterChain securityFilterChain(HttpSecurity http, ProblemSecurityHandlers handlers,
            SecurityContextRepository contextRepository, CookieCsrfTokenRepository csrfRepository) throws Exception {
        http
            .csrf(csrf -> csrf
                .csrfTokenRepository(csrfRepository)
                .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()))
            .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
            .securityContext(context -> context.securityContextRepository(contextRepository))
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                .sessionFixation(fixation -> fixation.changeSessionId()))
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable())
            .logout(logout -> logout
                .logoutUrl(API + "/auth/logout")
                .invalidateHttpSession(true)
                .clearAuthentication(true)
                .deleteCookies("SIMS_SESSION")
                .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint(handlers.entryPoint())
                .accessDeniedHandler(handlers.accessDenied()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, API + "/auth/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, API + "/auth/login").permitAll()
                .requestMatchers(HttpMethod.GET, API + "/auth/me").authenticated()
                // M03: every role may list terms; TermService applies each role's scope (SRS 5.2).
                .requestMatchers(HttpMethod.GET, API + "/terms").hasAnyRole("STUDENT", "COMPANY", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/terms/*").authenticated()
                .requestMatchers(HttpMethod.POST, API + "/terms", API + "/terms/*/open", API + "/terms/*/close").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.PUT, API + "/terms/*").hasRole("COORDINATOR")
                // M04 S-02: a Student reads and edits only their own profile (SRS 5.2 "Own profile").
                .requestMatchers(HttpMethod.GET, API + "/me/student-profile").hasRole("STUDENT")
                .requestMatchers(HttpMethod.PUT, API + "/me/student-profile").hasRole("STUDENT")
                // M05 postings (SRS 5.2 "Postings"): Student reads Published only; Company writes its own; the
                // Coordinator confirms or rejects. Lecturers have no posting access. Scope is applied in PostingService.
                .requestMatchers(HttpMethod.GET, API + "/postings/counts").hasAnyRole("COMPANY", "COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/postings", API + "/postings/*").hasAnyRole("STUDENT", "COMPANY", "COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/postings").hasRole("COMPANY")
                .requestMatchers(HttpMethod.PUT, API + "/postings/*").hasRole("COMPANY")
                .requestMatchers(HttpMethod.POST, API + "/postings/*/publish", API + "/postings/*/reject").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/postings/*/close").hasAnyRole("COMPANY", "COORDINATOR")
                // M07/M08 applications (SRS 5.2 "Applications"): Student W (own: apply, withdraw Pending);
                // Coordinator R/W (decide). Company and Lecturer have no access. Scope is applied in ApplicationService.
                .requestMatchers(HttpMethod.POST, API + "/postings/*/applications").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, API + "/applications/*/withdraw").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/applications").hasAnyRole("STUDENT", "COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/applications/counts", API + "/applications/*").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/applications/*/approve", API + "/applications/*/reject").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/lecturers").hasRole("COORDINATOR")
                // X-04 (FR-08): Coordinator all students; Lecturer own students only (checked in the controller).
                .requestMatchers(HttpMethod.GET, API + "/students/*/profile").hasAnyRole("LECTURER", "COORDINATOR")
                // M09: scope is also enforced in PlacementQueryService/PlacementService.
                .requestMatchers(HttpMethod.GET, API + "/placements/companies", API + "/placements/*/audit").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/placements/classes").hasRole("LECTURER")
                .requestMatchers(HttpMethod.GET, API + "/placements", API + "/placements/*").authenticated()
                .requestMatchers(HttpMethod.PUT, API + "/placements/*/lecturer").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/cancel").hasRole("COORDINATOR")
                // M11: documents and authorized downloads; ownership/assignment is enforced in DocumentService/FileService.
                .requestMatchers(HttpMethod.GET, API + "/placements/*/documents", API + "/files/*").hasAnyRole("STUDENT", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/documents").hasRole("STUDENT")
                .requestMatchers(HttpMethod.DELETE, API + "/documents/*").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/final-reports").hasAnyRole("STUDENT", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/final-reports").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/evaluations/*").hasAnyRole("COMPANY", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.PUT, API + "/placements/*/evaluations/*").hasAnyRole("COMPANY", "LECTURER")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/evaluations/*/submit").hasAnyRole("COMPANY", "LECTURER")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/evaluations/*/reopen").hasRole("COORDINATOR")
                // M12: milestones (scope and assignment enforced in MilestoneService).
                .requestMatchers(HttpMethod.GET, API + "/placements/mine/results").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/trace", API + "/placements/*/trace/steps").authenticated()
                .requestMatchers(HttpMethod.GET, API + "/placements/*/result").hasAnyRole("STUDENT", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/result/evaluations").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/completion").authenticated()
                .requestMatchers(HttpMethod.PUT, API + "/placements/*/planned-end-date", API + "/placements/*/period-override").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/milestones").hasAnyRole("STUDENT", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/milestones/*/complete").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/milestones").hasRole("LECTURER")
                .requestMatchers(HttpMethod.PUT, API + "/milestones/*").hasRole("LECTURER")
                .requestMatchers(HttpMethod.DELETE, API + "/milestones/*").hasRole("LECTURER")
                .requestMatchers(API + "/milestone-template/items", API + "/milestone-template/items/*").hasRole("COORDINATOR")
                // M13: progress updates and comments (scope, ownership and assignment enforced in ProgressService).
                .requestMatchers(HttpMethod.GET, API + "/progress-updates/awaiting-comment").hasRole("LECTURER")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/progress-updates", API + "/progress-updates/*").hasAnyRole("STUDENT", "LECTURER", "COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/reporting-weeks").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/progress-updates").hasRole("STUDENT")
                .requestMatchers(HttpMethod.PUT, API + "/progress-updates/*").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, API + "/progress-updates/*/comments").hasRole("LECTURER")
                // M14: change Lecturer, class choices, cancellation requests (ownership enforced in the services).
                .requestMatchers(HttpMethod.PUT, API + "/placements/*/lecturer/change").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.GET, API + "/placements/*/cancellation-requests").hasAnyRole("STUDENT", "COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/placements/*/cancellation-requests").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, API + "/cancellation-requests/open-count").hasRole("COORDINATOR")
                .requestMatchers(HttpMethod.POST, API + "/cancellation-requests/*/accept", API + "/cancellation-requests/*/decline").hasRole("COORDINATOR")
                .requestMatchers("/error").permitAll()
                .anyRequest().denyAll());
        return http.build();
    }

    /** BCrypt is salted per hash (NFR-09). Strength 12 per ARCHITECTURE.md 4.1. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    AuthenticationManager authenticationManager(SimsUserDetailsService userDetails, PasswordEncoder encoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetails);
        provider.setPasswordEncoder(encoder);
        return new ProviderManager(provider);
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    /** The SPA reads XSRF-TOKEN and echoes it in X-XSRF-TOKEN on every mutating request. */
    @Bean
    CookieCsrfTokenRepository csrfTokenRepository() {
        CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repository.setCookieCustomizer(cookie -> cookie.sameSite("Lax").path("/"));
        return repository;
    }

    /** Forces the deferred CSRF token to load so the cookie is written on every response. */
    static final class CsrfCookieFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                throws ServletException, IOException {
            CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
            if (token != null) {
                token.getToken();
            }
            chain.doFilter(request, response);
        }
    }
}
