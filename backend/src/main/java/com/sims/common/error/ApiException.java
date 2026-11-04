package com.sims.common.error;

import org.springframework.http.HttpStatus;

/**
 * A refusal the user should see. The code selects the Vietnamese title and detail in messages.properties
 * (error.{code}.title / error.{code}.detail), so callers never write user-facing text themselves.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public ApiException(HttpStatus status, String code) {
        super(code);
        this.status = status;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }
}
