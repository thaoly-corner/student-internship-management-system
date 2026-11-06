package com.sims.common.error;

import org.springframework.http.HttpStatus;

/**
 * A refusal the user should see. The code selects the Vietnamese title and detail in messages.properties
 * (error.{code}.title / error.{code}.detail), so callers never write user-facing text themselves.
 * Optional {@code args} fill the detail's {0}, {1}… placeholders (for example the term name or a placement code).
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final Object[] args;

    public ApiException(HttpStatus status, String code, Object... args) {
        super(code);
        this.status = status;
        this.code = code;
        this.args = args == null ? new Object[0] : args.clone();
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public Object[] args() {
        return args.clone();
    }
}
