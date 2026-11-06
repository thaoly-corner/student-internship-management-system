package com.sims.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * The real browser flow over HTTP with real cookies: fetch the CSRF cookie, log in with the header, read /me,
 * log out. Proves the cookie attributes the SPA relies on (FR-01, FR-02, NFR-09).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class AuthHttpFlowTest {

    @LocalServerPort int port;
    @Autowired AppUserRepository users;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @Autowired PasswordEncoder encoder;

    @Tag("FR-01")
    @Tag("FR-02")
    @Test
    void csrfLoginMeLogoutOverRealCookies() throws Exception {
        TestData.reset(jdbc);
        users.save(new AppUser("dpv.flow@sims.example.edu", encoder.encode("Thu-nghiem-2026"), "Điều Phối Luồng",
                Role.COORDINATOR, UserStatus.ACTIVE));

        CookieManager cookies = new CookieManager();
        HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        String base = "http://localhost:" + port + "/api/v1/auth";

        HttpResponse<String> csrf = http.send(HttpRequest.newBuilder(URI.create(base + "/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(csrf.statusCode()).isEqualTo(204);
        String token = cookie(cookies, "XSRF-TOKEN");
        assertThat(token).isNotBlank();

        HttpResponse<String> login = http.send(HttpRequest.newBuilder(URI.create(base + "/login"))
                .header("Content-Type", "application/json").header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString(
                        "{\"email\":\"dpv.flow@sims.example.edu\",\"password\":\"Thu-nghiem-2026\"}"))
                .build(), HttpResponse.BodyHandlers.ofString());
        assertThat(login.statusCode()).isEqualTo(200);
        String sessionHeader = login.headers().allValues("Set-Cookie").stream()
                .filter(value -> value.startsWith("SIMS_SESSION=")).findFirst().orElseThrow();
        assertThat(sessionHeader).contains("HttpOnly").containsIgnoringCase("SameSite=Lax");

        HttpResponse<String> me = http.send(HttpRequest.newBuilder(URI.create(base + "/me")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("COORDINATOR");

        String freshToken = cookie(cookies, "XSRF-TOKEN");
        HttpResponse<String> logout = http.send(HttpRequest.newBuilder(URI.create(base + "/logout"))
                .header("X-XSRF-TOKEN", freshToken).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(logout.statusCode()).isEqualTo(204);

        HttpResponse<String> after = http.send(HttpRequest.newBuilder(URI.create(base + "/me")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(after.statusCode()).isEqualTo(401);
    }

    private static String cookie(CookieManager cookies, String name) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals(name)).map(HttpCookie::getValue).findFirst().orElse(null);
    }
}
