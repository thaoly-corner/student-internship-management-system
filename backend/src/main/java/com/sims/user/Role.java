package com.sims.user;

/** The four SIMS roles (SRS 5.1). There is no administrator role (A7, BA-12). */
public enum Role {
    STUDENT,
    COMPANY,
    LECTURER,
    COORDINATOR;

    /** Spring Security authority name, e.g. ROLE_STUDENT. */
    public String authority() {
        return "ROLE_" + name();
    }
}
