package com.sims.security;

import java.io.IOException;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.common.error.ProblemFactory;

/** 401 and 403 responses in the same Vietnamese ProblemDetail contract as every other error (FR-04). */
@Component
public class ProblemSecurityHandlers {

    private final ProblemFactory problems;
    private final ObjectMapper json;

    public ProblemSecurityHandlers(ProblemFactory problems, ObjectMapper json) {
        this.problems = problems;
        this.json = json;
    }

    public AuthenticationEntryPoint entryPoint() {
        return (request, response, ex) -> write(response, problems.problem(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
    }

    public AccessDeniedHandler accessDenied() {
        return (request, response, ex) -> write(response, ex instanceof CsrfException
                ? problems.problem(HttpStatus.FORBIDDEN, "CSRF")
                : problems.problem(HttpStatus.FORBIDDEN, "FORBIDDEN"));
    }

    void write(HttpServletResponse response, ProblemDetail problem) throws IOException {
        response.setStatus(problem.getStatus());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        json.writeValue(response.getOutputStream(), problem);
    }
}
