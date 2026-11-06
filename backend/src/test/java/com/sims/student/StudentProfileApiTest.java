package com.sims.student;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.LinkedHashMap;
import java.util.Map;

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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M04 evidence: FR-05, FR-06, FR-07 (S-02), FR-03 (own profile only), FR-66 (Vietnamese field messages). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class StudentProfileApiTest {

    private static final String PASSWORD = "Thu-nghiem-2026"; // gitleaks:allow (throwaway Testcontainers account)
    private static final String ME = "/api/v1/me/student-profile";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired StudentProfileRepository profiles;
    @Autowired PasswordEncoder encoder;
    @Autowired ObjectMapper json;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        String hash = encoder.encode(PASSWORD);
        Long ngoc = users.save(new AppUser("sv.ngoc@sims.example.edu", hash, "Trần Thị Bảo Ngọc", Role.STUDENT, UserStatus.ACTIVE)).getId();
        Long khang = users.save(new AppUser("sv.khang@sims.example.edu", hash, "Lê Minh Khang", Role.STUDENT, UserStatus.ACTIVE)).getId();
        users.save(new AppUser("gv.hs@sims.example.edu", hash, "Giảng Viên", Role.LECTURER, UserStatus.ACTIVE));
        users.save(new AppUser("dpv.hs@sims.example.edu", hash, "Điều Phối", Role.COORDINATOR, UserStatus.ACTIVE));
        Long companyId = companies.save(new Company("Công ty Hồ Sơ", null, null)).getId();
        users.save(new AppUser("dn.hs@sims.example.edu", hash, "Doanh Nghiệp", Role.COMPANY, UserStatus.ACTIVE, companyId));
        profiles.save(new StudentProfile(ngoc, "2212345", "MT22KH03", "Khoa học Máy tính", null, "Java"));
        profiles.save(new StudentProfile(khang, "2212346", "MT22KH03", "Khoa học Máy tính", null, null));
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    private Map<String, Object> body(Map<String, Object> overrides) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("studentCode", "2212345");
        body.put("fullName", "Trần Thị Bảo Ngọc");
        body.put("email", "sv.ngoc@sims.example.edu");
        body.put("className", "MT22KH03");
        body.put("major", "Khoa học Máy tính");
        body.put("phone", null);
        body.put("skills", "Java");
        body.put("version", 0);
        body.putAll(overrides);
        return body;
    }

    private ResultActions save(MockHttpSession session, Map<String, Object> body) throws Exception {
        return mvc.perform(put(ME).with(csrf()).session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body)));
    }

    @Tag("FR-05")
    @Test
    void aStudentReadsTheirOwnProfile() throws Exception {
        mvc.perform(get(ME).session(login("sv.ngoc@sims.example.edu")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentCode").value("2212345"))
                .andExpect(jsonPath("$.fullName").value("Trần Thị Bảo Ngọc"))
                .andExpect(jsonPath("$.email").value("sv.ngoc@sims.example.edu"))
                .andExpect(jsonPath("$.className").value("MT22KH03"))
                .andExpect(jsonPath("$.phone").doesNotExist())
                .andExpect(jsonPath("$.version").value(0));
    }

    @Tag("FR-05")
    @Tag("FR-07")
    @Test
    void anUpdatePersistsAcrossLogoutAndLogin() throws Exception {
        MockHttpSession session = login("sv.ngoc@sims.example.edu");
        save(session, body(Map.of("className", "  MT22KH05 ", "phone", "0900000000", "skills", "Java, Docker")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.className").value("MT22KH05"))
                .andExpect(jsonPath("$.version").value(1));
        mvc.perform(post("/api/v1/auth/logout").with(csrf()).session(session)).andExpect(status().isNoContent());

        mvc.perform(get(ME).session(login("sv.ngoc@sims.example.edu")))
                .andExpect(jsonPath("$.className").value("MT22KH05"))
                .andExpect(jsonPath("$.phone").value("0900000000"))
                .andExpect(jsonPath("$.skills").value("Java, Docker"));
    }

    @Tag("FR-05")
    @Test
    void clearingAnOptionalFieldStoresNothing() throws Exception {
        save(login("sv.ngoc@sims.example.edu"), body(Map.of("skills", "   ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills").doesNotExist());
        assertThat(jdbc.queryForObject("select skills from student_profile where student_code = '2212345'", String.class)).isNull();
    }

    @Tag("FR-06")
    @Tag("FR-66")
    @Test
    void missingMandatoryFieldsAndABadEmailAreRefusedAndNothingIsSaved() throws Exception {
        save(login("sv.ngoc@sims.example.edu"), body(Map.of("studentCode", " ", "fullName", "", "email", "khong-phai-email",
                        "className", "", "major", "")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION"))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='studentCode')].message").value("Vui lòng nhập mã số sinh viên."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='fullName')].message").value("Vui lòng nhập họ và tên."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='email')].message").value("Email không đúng định dạng."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='className')].message").value("Vui lòng nhập lớp."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='major')].message").value("Vui lòng nhập ngành."));
        assertThat(jdbc.queryForObject("select class_name from student_profile where student_code = '2212345'", String.class))
                .isEqualTo("MT22KH03");
    }

    @Tag("FR-06")
    @Test
    void studentIdAndEmailMustBeUniqueAndBothAreReportedAtOnce() throws Exception {
        save(login("sv.ngoc@sims.example.edu"), body(Map.of("studentCode", "2212346", "email", "SV.KHANG@sims.example.edu")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors.length()").value(2))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='studentCode')].message").value("Mã số sinh viên đã được sử dụng."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='email')].message").value("Email đã được sử dụng."));
    }

    @Tag("FR-06")
    @Test
    void anEmailUsedByAnotherRoleIsAlsoTaken() throws Exception {
        save(login("sv.ngoc@sims.example.edu"), body(Map.of("email", "dpv.hs@sims.example.edu")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("email"));
    }

    @Tag("FR-05")
    @Test
    void changingTheUniversityEmailChangesTheLoginEmailAndTheSession() throws Exception {
        MockHttpSession session = login("sv.ngoc@sims.example.edu");
        save(session, body(Map.of("email", "ngoc.moi@sims.example.edu", "fullName", "Trần Bảo Ngọc"))).andExpect(status().isOk());

        mvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(jsonPath("$.email").value("ngoc.moi@sims.example.edu"))
                .andExpect(jsonPath("$.fullName").value("Trần Bảo Ngọc"));
        mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sv.ngoc@sims.example.edu\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());
        login("ngoc.moi@sims.example.edu");
    }

    @Test
    void aStaleVersionIsRefusedSoAnOlderTabCannotOverwrite() throws Exception {
        MockHttpSession session = login("sv.ngoc@sims.example.edu");
        save(session, body(Map.of("className", "MT22KH04"))).andExpect(status().isOk());
        save(session, body(Map.of("className", "MT22KH09", "version", 0)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STALE_STATE"))
                .andExpect(jsonPath("$.detail").value("Hồ sơ đã được người khác cập nhật. Vui lòng tải lại."));
        assertThat(jdbc.queryForObject("select class_name from student_profile where student_code = '2212345'", String.class))
                .isEqualTo("MT22KH04");
    }

    @Tag("FR-03")
    @ParameterizedTest
    @CsvSource({"gv.hs@sims.example.edu", "dpv.hs@sims.example.edu", "dn.hs@sims.example.edu"})
    void otherRolesHaveNoOwnStudentProfile(String email) throws Exception {
        MockHttpSession session = login(email);
        mvc.perform(get(ME).session(session)).andExpect(status().isForbidden());
        save(session, body(Map.of())).andExpect(status().isForbidden());
    }

    @Tag("FR-02")
    @Test
    void theProfileNeedsASession() throws Exception {
        mvc.perform(get(ME)).andExpect(status().isUnauthorized());
    }

    @Tag("FR-03")
    @Test
    void aStudentCanOnlyEverChangeTheirOwnRecord() throws Exception {
        // The request carries no user id: even a body copied from another student only changes the caller's row.
        save(login("sv.khang@sims.example.edu"), body(Map.of("studentCode", "2212346", "email", "sv.khang@sims.example.edu",
                        "fullName", "Lê Minh Khang", "className", "MT22KT01")))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select class_name from student_profile where student_code = '2212345'", String.class))
                .isEqualTo("MT22KH03");
        assertThat(jdbc.queryForObject("select class_name from student_profile where student_code = '2212346'", String.class))
                .isEqualTo("MT22KT01");
    }
}
