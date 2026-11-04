package com.sims.security;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.user.AppUserRepository;

@Service
public class SimsUserDetailsService implements UserDetailsService {

    private final AppUserRepository users;

    public SimsUserDetailsService(AppUserRepository users) {
        this.users = users;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        return users.findByEmailIgnoreCase(email.trim())
                .map(SimsUserDetails::new)
                .orElseThrow(() -> new UsernameNotFoundException("unknown account"));
    }
}
