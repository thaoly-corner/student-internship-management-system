package com.sims.term;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M03 evidence: FR-78 (terms as data), SRS 5.2 "Terms" row (Student/Company: Open only; Lecturer/Coordinator: all). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TermApiTest {

    private static final String PASSWORD = "Thu-nghiem-2026"; // gitleaks:allow (throwaway Testcontainers account)

    @Autowired MockMvc mvc;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @Autowired TermRepository terms;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired PasswordEncoder encoder;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        Long companyId = companies.save(new Company("Công ty Kỳ Thử", null, null)).getId();
        String hash = encoder.encode(PASSWORD);
        users.save(new AppUser("sv.ky@sims.example.edu", hash, "Sinh Viên Kỳ", Role.STUDENT, UserStatus.ACTIVE));
        users.save(new AppUser("dn.ky@sims.example.edu", hash, "Doanh Nghiệp Kỳ", Role.COMPANY, UserStatus.ACTIVE, companyId));
        users.save(new AppUser("gv.ky@sims.example.edu", hash, "Giảng Viên Kỳ", Role.LECTURER, UserStatus.ACTIVE));
        users.save(new AppUser("dpv.ky@sims.example.edu", hash, "Điều Phối Kỳ", Role.COORDINATOR, UserStatus.ACTIVE));
        terms.save(new Term("HK1 2026–2027", LocalDate.of(2026, 8, 3), LocalDate.of(2027, 1, 15),
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 7, 15), TermStatus.OPEN));
        terms.save(new Term("HK2 2025–2026", LocalDate.of(2026, 1, 12), LocalDate.of(2026, 6, 5),
                LocalDate.of(2025, 11, 1), LocalDate.of(2025, 12, 15), TermStatus.CLOSED));
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    @Tag("FR-78")
    @ParameterizedTest
    @CsvSource({"sv.ky@sims.example.edu", "dn.ky@sims.example.edu"})
    void studentsAndCompaniesSeeOpenTermsOnly(String email) throws Exception {
        MockHttpSession session = login(email);
        mvc.perform(get("/api/v1/terms").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("HK1 2026–2027"))
                .andExpect(jsonPath("$[0].status").value("OPEN"))
                .andExpect(jsonPath("$[0].applicationCloseDate").value("2026-07-15"));
        // Asking for Closed terms does not widen the scope.
        mvc.perform(get("/api/v1/terms").param("status", "CLOSED").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Tag("FR-78")
    @Tag("FR-79")
    @ParameterizedTest
    @CsvSource({"gv.ky@sims.example.edu", "dpv.ky@sims.example.edu"})
    void lecturersAndCoordinatorsAlsoReadEarlierClosedTerms(String email) throws Exception {
        MockHttpSession session = login(email);
        mvc.perform(get("/api/v1/terms").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].name").value("HK1 2026–2027"))   // newest first
                .andExpect(jsonPath("$[1].status").value("CLOSED"));
        mvc.perform(get("/api/v1/terms").param("status", "CLOSED").session(session))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("HK2 2025–2026"));
    }

    @Tag("FR-02")
    @Test
    void termsNeedASession() throws Exception {
        mvc.perform(get("/api/v1/terms")).andExpect(status().isUnauthorized());
    }

    @Tag("FR-03")
    @Test
    void studentsCannotWriteTerms() throws Exception {
        // M10 opens K-08 writes to Coordinators only; TermManagementApiTest covers the complete write matrix.
        mvc.perform(post("/api/v1/terms").with(csrf()).session(login("sv.ky@sims.example.edu"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }
}
