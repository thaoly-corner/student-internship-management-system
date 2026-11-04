package com.sims.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** X-01 form. Messages are codes resolved to Vietnamese in messages.properties (field.{name}.{code}). */
public record LoginRequest(
        @NotBlank(message = "REQUIRED") @Email(message = "EMAIL_FORMAT") @Size(max = 254, message = "TOO_LONG")
        String email,
        @NotBlank(message = "REQUIRED") @Size(max = 128, message = "TOO_LONG")
        String password) {

    /** Users often paste emails with surrounding spaces; trim before validation. Passwords are kept as typed. */
    public LoginRequest {
        email = email == null ? null : email.trim();
    }
}
