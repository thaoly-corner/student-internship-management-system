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
        return problem(status, code, fieldErrors, new Object[0]);
    }

    /** @param args values for the detail's {0}, {1}… placeholders; none means the text is used as written */
    public ProblemDetail problem(HttpStatus status, String code, List<FieldError> fieldErrors, Object[] args) {
        ProblemDetail problem = ProblemDetail.forStatus(status);
        problem.setTitle(message("error." + code + ".title", code, null));
        problem.setDetail(message("error." + code + ".detail", code, args.length == 0 ? null : args));
        problem.setProperty("code", code);
        if (!fieldErrors.isEmpty()) {
            problem.setProperty("fieldErrors", fieldErrors.stream()
                    .map(error -> Map.of("field", error.field(), "code", error.code(), "message", error.message()))
                    .toList());
        }
        return problem;
    }

    /** The Vietnamese detail of a refusal, for showing a rule before the user acts (e.g. BR2 in K-04, FR-21 in S-04). */
    public String detail(String code, Object... args) {
        return message("error." + code + ".detail", code, args == null || args.length == 0 ? null : args);
    }

    public FieldError fieldError(String field, String code) {
        return new FieldError(field, code, message("field." + field + "." + code, "field." + field + "." + code, null));
    }

    private String message(String key, String fallback, Object[] args) {
        return messages.getMessage(key, args, fallback, VIETNAMESE);
    }

    public record FieldError(String field, String code, String message) {
    }
}
