package com.sims.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.web.ServerProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M02 evidence: FR-01, FR-02, FR-03, FR-04, NFR-01, NFR-09 (X-01, X-02 API side). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AuthApiTest {

    private static final String PASSWORD = "Thu-nghiem-2026"; // gitleaks:allow (throwaway Testcontainers account)
    private static final String WRONG = "Email hoặc mật khẩu không đúng.";

    @Autowired MockMvc mvc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired ServerProperties server;

    @BeforeEach
    void accounts() {
        TestData.reset(jdbc);
        Long companyId = companies.save(new Company("Công ty Thử Nghiệm", null, null)).getId();
        String hash = encoder.encode(PASSWORD);
        users.save(new AppUser("sv.test@sims.example.edu", hash, "Sinh Viên Thử", Role.STUDENT, UserStatus.ACTIVE));
        users.save(new AppUser("dn.test@sims.example.edu", hash, "Doanh Nghiệp Thử", Role.COMPANY, UserStatus.ACTIVE, companyId));
        users.save(new AppUser("gv.test@sims.example.edu", hash, "Giảng Viên Thử", Role.LECTURER, UserStatus.ACTIVE));
        users.save(new AppUser("dpv.test@sims.example.edu", hash, "Điều Phối Thử", Role.COORDINATOR, UserStatus.ACTIVE));
        users.save(new AppUser("khoa@sims.example.edu", hash, "Tài Khoản Khóa", Role.STUDENT, UserStatus.INACTIVE));
    }

    private MvcResult login(String email, String password) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andReturn();
    }

    @Tag("FR-01")
    @ParameterizedTest
    @CsvSource({"sv.test@sims.example.edu,STUDENT", "dn.test@sims.example.edu,COMPANY",
            "gv.test@sims.example.edu,LECTURER", "dpv.test@sims.example.edu,COORDINATOR"})
    void loginReturnsTheUsersRoleAndOpensASession(String email, String role) throws Exception {
        MvcResult result = login(email, PASSWORD);
        assertThat(result.getResponse().getStatus()).isEqualTo(200);
        assertThat(result.getResponse().getContentAsString()).contains("\"role\":\"" + role + "\"").doesNotContain("password");

        MockHttpSession session = (MockHttpSession) result.getRequest().getSession(false);
        mvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value(role))
                .andExpect(jsonPath("$.email").value(email));
    }

    @Tag("FR-01")
    @Test
    void emailIsCaseInsensitiveAndTrimmed() throws Exception {
        assertThat(login("  SV.Test@SIMS.example.edu ", PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Tag("FR-01")
    @Test
    void wrongPasswordUnknownEmailAndInactiveAccountGetTheSameVietnameseMessage() throws Exception {
        for (MvcResult result : new MvcResult[] {
                login("sv.test@sims.example.edu", "sai-mat-khau"),
                login("khong-ton-tai@sims.example.edu", PASSWORD),
                login("khoa@sims.example.edu", PASSWORD)}) {
            assertThat(result.getResponse().getStatus()).isEqualTo(401);
            String body = result.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
            assertThat(body).contains("\"code\":\"INVALID_CREDENTIALS\"").contains(WRONG);
            assertThat(result.getRequest().getSession(false)).isNull();
        }
    }

    @Tag("FR-66")
    @Test
    void invalidInputIsRejectedWithVietnameseFieldMessages() throws Exception {
        mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"khong-phai-email\",\"password\":\"\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION"))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='email')].message").value("Email không đúng định dạng."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='password')].message").value("Vui lòng nhập mật khẩu."));

        mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{nope"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Tag("FR-02")
    @Test
    void withoutASessionEveryProtectedCallIsRefused() throws Exception {
        mvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
                .andExpect(jsonPath("$.title").value("Phiên đăng nhập đã hết hạn"));
    }

    @Tag("FR-02")
    @Test
    void logoutEndsTheSession() throws Exception {
        MockHttpSession session = (MockHttpSession) login("gv.test@sims.example.edu", PASSWORD).getRequest().getSession(false);
        mvc.perform(post("/api/v1/auth/logout").with(csrf()).session(session)).andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
        mvc.perform(get("/api/v1/auth/me").session(session)).andExpect(status().isUnauthorized());
    }

    @Tag("NFR-01")
    @Test
    void mutatingRequestsWithoutACsrfTokenAreRefused() throws Exception {
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sv.test@sims.example.edu\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF"));
    }

    @Tag("FR-03")
    @Tag("FR-04")
    @Test
    void unlistedEndpointsAreDeniedByDefault() throws Exception {
        mvc.perform(get("/api/v1/khong-co-dich-vu-nay")).andExpect(status().isUnauthorized());

        MockHttpSession session = (MockHttpSession) login("dpv.test@sims.example.edu", PASSWORD).getRequest().getSession(false);
        mvc.perform(get("/api/v1/khong-co-dich-vu-nay").session(session))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.title").value("Không có quyền truy cập"));
    }

    @Tag("NFR-09")
    @Test
    void sessionIdChangesOnLogin() throws Exception {
        MockHttpSession before = new MockHttpSession();
        String originalId = before.getId();
        MvcResult result = mvc.perform(post("/api/v1/auth/login").with(csrf()).session(before)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sv.test@sims.example.edu\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn();
        assertThat(result.getRequest().getSession(false).getId()).isNotEqualTo(originalId);
    }

    @Tag("NFR-09")
    @Test
    void passwordsAreStoredAsSaltedBcryptHashes() {
        var hashes = jdbc.queryForList("select password_hash from app_user", String.class);
        assertThat(hashes).allSatisfy(hash -> assertThat(hash).startsWith("$2a$12$").doesNotContain(PASSWORD));
        assertThat(hashes.get(0)).isNotEqualTo(encoder.encode(PASSWORD)); // salted: same password, different hash
    }

    @Tag("NFR-09")
    @Test
    void sessionExpiresAfterThirtyMinutesIdle() {
        assertThat(server.getServlet().getSession().getTimeout()).isEqualTo(Duration.ofMinutes(30));
        assertThat(server.getServlet().getSession().getCookie().getHttpOnly()).isTrue();
    }
}
