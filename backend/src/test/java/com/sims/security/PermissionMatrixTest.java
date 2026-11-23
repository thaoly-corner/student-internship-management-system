package com.sims.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * M19 · FR-03, NFR-01, ARCHITECTURE §4.3: the role gate of every API endpoint, in one place.
 * <ul>
 * <li>{@link #everyEndpointHasADeclaredRule()} fails when a controller adds an endpoint that this matrix does not
 * declare, so no endpoint can ship without a reviewed permission.</li>
 * <li>{@link #everyRoleOutsideTheMatrixIsRefusedAndAnonymousCallsAre401()} calls each endpoint as each role that the
 * matrix does not allow: the answer must be 403, before any body or record is looked at. Anonymous calls get 401.</li>
 * </ul>
 * Record scope inside an allowed role (own, assigned, own company) is a service rule; the module tests cover it
 * (PlacementApiTest, DocumentApiTest, MilestoneApiTest, ProgressApiTest, M14ApiTest, ApplicationApiTest, PostingApiTest).
 */
@SpringBootTest(properties = "sims.storage.root=target/test-files/matrix")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("FR-03")
class PermissionMatrixTest {

    private static final Set<Role> ALL = EnumSet.allOf(Role.class);
    private static final Set<Role> S = EnumSet.of(Role.STUDENT), C = EnumSet.of(Role.COMPANY),
            L = EnumSet.of(Role.LECTURER), K = EnumSet.of(Role.COORDINATOR);
    private static final Set<Role> PUBLIC = Set.of(); // marker: no session needed

    /** METHOD path → roles the gate lets through. Paths use {*} for any path variable. Mirrors SRS §5.2. */
    private static final Map<String, Set<Role>> MATRIX = new LinkedHashMap<>();
    private static void rule(String method, String path, Set<Role> roles) { MATRIX.put(method + " /api/v1" + path, roles); }
    private static Set<Role> of(Set<?>... parts) {
        EnumSet<Role> roles = EnumSet.noneOf(Role.class);
        for (Set<?> part : parts) for (Object r : part) roles.add((Role) r);
        return roles;
    }
    static {
        rule("GET", "/auth/csrf", PUBLIC);
        rule("POST", "/auth/login", PUBLIC);
        rule("GET", "/auth/me", ALL);
        // Terms (M03, M10): everyone reads (scope in TermService); the Coordinator manages.
        rule("GET", "/terms", ALL);
        rule("GET", "/terms/{*}", ALL);
        rule("POST", "/terms", K);
        rule("PUT", "/terms/{*}", K);
        rule("POST", "/terms/{*}/open", K);
        rule("POST", "/terms/{*}/close", K);
        // Own profile (M04).
        rule("GET", "/me/student-profile", S);
        rule("PUT", "/me/student-profile", S);
        // Postings (M05, M10).
        rule("GET", "/postings", of(S, C, K));
        rule("GET", "/postings/{*}", of(S, C, K));
        rule("GET", "/postings/counts", of(C, K));
        rule("POST", "/postings", C);
        rule("PUT", "/postings/{*}", C);
        rule("POST", "/postings/{*}/publish", K);
        rule("POST", "/postings/{*}/reject", K);
        rule("POST", "/postings/{*}/close", of(C, K));
        // Applications (M07, M08).
        rule("POST", "/postings/{*}/applications", S);
        rule("POST", "/applications/{*}/withdraw", S);
        rule("GET", "/applications", of(S, K));
        rule("GET", "/applications/counts", K);
        rule("GET", "/applications/{*}", K);
        rule("POST", "/applications/{*}/approve", K);
        rule("POST", "/applications/{*}/reject", K);
        rule("GET", "/lecturers", K);
        rule("GET", "/students/{*}/profile", of(L, K));
        // Placements (M09, M14, M17, M18): every role lists its own scope.
        rule("GET", "/placements", ALL);
        rule("GET", "/placements/{*}", ALL);
        rule("GET", "/placements/companies", K);
        rule("GET", "/placements/classes", L);
        rule("GET", "/placements/{*}/audit", K);
        rule("PUT", "/placements/{*}/lecturer", K);
        rule("PUT", "/placements/{*}/lecturer/change", K);
        rule("POST", "/placements/{*}/cancel", K);
        rule("GET", "/placements/{*}/cancellation-requests", of(S, K));
        rule("POST", "/placements/{*}/cancellation-requests", S);
        rule("GET", "/cancellation-requests/open-count", K);
        rule("POST", "/cancellation-requests/{*}/accept", K);
        rule("POST", "/cancellation-requests/{*}/decline", K);
        rule("GET", "/placements/{*}/completion", ALL);
        rule("PUT", "/placements/{*}/planned-end-date", K);
        rule("PUT", "/placements/{*}/period-override", K);
        rule("GET", "/placements/{*}/trace", ALL);
        rule("GET", "/placements/{*}/trace/steps", ALL);
        rule("GET", "/placements/{*}/result", of(S, L, K));
        rule("GET", "/placements/{*}/result/evaluations", S);
        rule("GET", "/placements/mine/results", S);
        // Documents, files and final report (M11, M15).
        rule("GET", "/placements/{*}/documents", of(S, L, K));
        rule("POST", "/placements/{*}/documents", S);
        rule("DELETE", "/documents/{*}", S);
        rule("GET", "/files/{*}", of(S, L, K));
        rule("GET", "/placements/{*}/final-reports", of(S, L, K));
        rule("POST", "/placements/{*}/final-reports", S);
        // Evaluations (M16).
        rule("GET", "/placements/{*}/evaluations/{*}", of(C, L, K));
        rule("PUT", "/placements/{*}/evaluations/{*}", of(C, L));
        rule("POST", "/placements/{*}/evaluations/{*}/submit", of(C, L));
        rule("POST", "/placements/{*}/evaluations/{*}/reopen", K);
        // Milestones and template (M12).
        rule("GET", "/placements/{*}/milestones", of(S, L, K));
        rule("POST", "/placements/{*}/milestones", L);
        rule("PUT", "/milestones/{*}", L);
        rule("DELETE", "/milestones/{*}", L);
        rule("POST", "/milestones/{*}/complete", S);
        rule("GET", "/milestone-template/items", K);
        rule("POST", "/milestone-template/items", K);
        rule("PUT", "/milestone-template/items/{*}", K);
        rule("DELETE", "/milestone-template/items/{*}", K);
        // Progress updates (M13).
        rule("GET", "/placements/{*}/progress-updates", of(S, L, K));
        rule("POST", "/placements/{*}/progress-updates", S);
        rule("GET", "/placements/{*}/reporting-weeks", S);
        rule("GET", "/progress-updates/{*}", of(S, L, K));
        rule("PUT", "/progress-updates/{*}", S);
        rule("GET", "/progress-updates/awaiting-comment", L);
        rule("POST", "/progress-updates/{*}/comments", L);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired @Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping mappings;
    private final Map<Role, SimsUserDetails> principals = new LinkedHashMap<>();

    @BeforeEach
    void accounts() {
        TestData.reset(jdbc);
        Company company = companies.save(new Company("Công ty ma trận quyền", null, null));
        for (Role role : Role.values()) {
            AppUser saved = users.save(new AppUser("matrix." + role.name().toLowerCase() + "@sims.example.edu", "$2a$12$x", "Ma trận " + role,
                    role, UserStatus.ACTIVE, role == Role.COMPANY ? company.getId() : null));
            principals.put(role, new SimsUserDetails(saved));
        }
    }

    /** Every /api/v1 handler as "METHOD path", path variables normalized to {*}. */
    private Set<String> endpoints() {
        Set<String> found = new TreeSet<>();
        mappings.getHandlerMethods().forEach((info, handler) -> {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            for (String pattern : info.getPatternValues()) {
                if (!pattern.startsWith("/api/v1/")) continue;
                String path = pattern.replaceAll("\\{[^}]+}", "{*}");
                for (RequestMethod method : methods) found.add(method.name() + " " + path);
            }
        });
        return found;
    }

    @Test
    void everyEndpointHasADeclaredRule() {
        Set<String> found = endpoints();
        assertThat(found).hasSizeGreaterThan(60);
        assertThat(found).as("endpoints without a rule in PermissionMatrixTest.MATRIX").isSubsetOf(MATRIX.keySet());
        assertThat(MATRIX.keySet()).as("rules for endpoints that do not exist").isSubsetOf(found);
    }

    @Test
    void everyRoleOutsideTheMatrixIsRefusedAndAnonymousCallsAre401() throws Exception {
        List<String> leaks = new ArrayList<>();
        int refused = 0;
        for (var entry : MATRIX.entrySet()) {
            String method = entry.getKey().substring(0, entry.getKey().indexOf(' '));
            // A record that does not exist and a valid evaluation type: a refusal must come from the gate, not the data.
            String path = entry.getKey().substring(method.length() + 1).replace("/evaluations/{*}", "/evaluations/COMPANY").replace("{*}", "999999");
            if (entry.getValue() == PUBLIC) continue;
            int anonymous = call(method, path, null);
            if (anonymous != 401) leaks.add("anonymous " + method + " " + path + " → " + anonymous);
            for (Role role : Role.values()) {
                if (entry.getValue().contains(role)) continue;
                int status = call(method, path, principals.get(role));
                if (status != 403) leaks.add(role + " " + method + " " + path + " → " + status);
                refused++;
            }
        }
        assertThat(leaks).as("calls outside SRS §5.2 that were not refused with 403/401").isEmpty();
        assertThat(refused).isGreaterThan(150);
    }

    private int call(String method, String path, SimsUserDetails who) throws Exception {
        var builder = request(HttpMethod.valueOf(method), path).with(csrf()).contentType("application/json").content("{}");
        if (who != null) builder = builder.with(user(who));
        return mvc.perform(builder).andReturn().getResponse().getStatus();
    }
}
