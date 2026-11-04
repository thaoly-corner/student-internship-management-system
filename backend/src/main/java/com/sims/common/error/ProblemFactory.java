package com.sims.common.error;

import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;

/**
 * Builds the single error contract of ARCHITECTURE.md section 6: an RFC 7807 ProblemDetail with a stable
 * {@code code}, a Vietnamese title and detail, and optional field errors. Internals are never exposed.
 */
@Component
public class ProblemFactory {

    public static final Locale VIETNAMESE = Locale.forLanguageTag("vi");

    private final MessageSource messages;

    public ProblemFactory(MessageSource messages) {
        this.messages = messages;
    }

    public ProblemDetail problem(HttpStatus status, String code) {
        return problem(status, code, List.of());
    }

    public ProblemDetail problem(HttpStatus status, String code, List<FieldError> fieldErrors) {
        ProblemDetail problem = ProblemDetail.forStatus(status);
        problem.setTitle(message("error." + code + ".title", code));
        problem.setDetail(message("error." + code + ".detail", code));
        problem.setProperty("code", code);
        if (!fieldErrors.isEmpty()) {
            problem.setProperty("fieldErrors", fieldErrors.stream()
                    .map(error -> Map.of("field", error.field(), "code", error.code(), "message", error.message()))
                    .toList());
        }
        return problem;
    }

    public FieldError fieldError(String field, String code) {
        return new FieldError(field, code, message("field." + field + "." + code, "field." + field + "." + code));
    }

    private String message(String key, String fallback) {
        return messages.getMessage(key, null, fallback, VIETNAMESE);
    }

    public record FieldError(String field, String code, String message) {
    }
}
