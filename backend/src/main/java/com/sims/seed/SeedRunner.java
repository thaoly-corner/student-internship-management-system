package com.sims.seed;

import java.util.List;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * Repeatable demo data (FR-70). Resets the schema, then loads the same records every run.
 * M02 scope: login accounts of all four roles only; M03 extends this with terms, companies and the rest.
 * The plain password comes from SIMS_SEED_PASSWORD so no credential is committed (NFR-09).
 * All people and domains are fictional; example.edu is a reserved domain.
 */
@Component
@Profile("seed")
public class SeedRunner implements CommandLineRunner {

    private static final Logger LOG = LoggerFactory.getLogger(SeedRunner.class);

    static final List<SeedAccount> ACCOUNTS = List.of(
            new SeedAccount("dpv.pham.thuha@sims.example.edu", "ThS. Phạm Thu Hà", Role.COORDINATOR, UserStatus.ACTIVE),
            new SeedAccount("gv.le.hoangphuc@sims.example.edu", "TS. Lê Hoàng Phúc", Role.LECTURER, UserStatus.ACTIVE),
            new SeedAccount("gv.nguyen.thimai@sims.example.edu", "TS. Nguyễn Thị Mai", Role.LECTURER, UserStatus.ACTIVE),
            new SeedAccount("gv.tran.quocbao@sims.example.edu", "ThS. Trần Quốc Bảo", Role.LECTURER, UserStatus.ACTIVE),
            new SeedAccount("dn.nguyen.vantai@sims.example.edu", "Nguyễn Văn Tài", Role.COMPANY, UserStatus.ACTIVE),
            new SeedAccount("dn.vo.thanhtruc@sims.example.edu", "Võ Thanh Trúc", Role.COMPANY, UserStatus.ACTIVE),
            new SeedAccount("sv.2212345@sims.example.edu", "Trần Thị Bảo Ngọc", Role.STUDENT, UserStatus.ACTIVE),
            new SeedAccount("sv.2212346@sims.example.edu", "Lê Minh Khang", Role.STUDENT, UserStatus.ACTIVE),
            new SeedAccount("sv.2212347@sims.example.edu", "Đặng Thu Trang", Role.STUDENT, UserStatus.ACTIVE),
            new SeedAccount("sv.2112001@sims.example.edu", "Hồ Văn Lộc", Role.STUDENT, UserStatus.INACTIVE));

    private final Flyway flyway;
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final String seedPassword;

    public SeedRunner(Flyway flyway, AppUserRepository users, PasswordEncoder encoder,
            @Value("${SIMS_SEED_PASSWORD:}") String seedPassword) {
        this.flyway = flyway;
        this.users = users;
        this.encoder = encoder;
        this.seedPassword = seedPassword;
    }

    @Override
    public void run(String... args) {
        if (seedPassword == null || seedPassword.length() < 8) {
            throw new IllegalStateException("Set SIMS_SEED_PASSWORD (at least 8 characters) before seeding.");
        }
        flyway.clean();
        flyway.migrate();
        String hash = encoder.encode(seedPassword);
        users.saveAll(ACCOUNTS.stream()
                .map(account -> new AppUser(account.email(), hash, account.fullName(), account.role(), account.status()))
                .toList());
        LOG.info("Seed complete: {} accounts", ACCOUNTS.size());
    }

    record SeedAccount(String email, String fullName, Role role, UserStatus status) {
    }
}
