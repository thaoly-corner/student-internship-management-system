package com.sims.auth;

import com.sims.user.Role;

/** What the SPA needs to route and label the shell (GET /auth/me). No password or hash is ever returned. */
public record SessionUser(Long id, String email, String fullName, Role role, Long companyId, String companyName) {
}
