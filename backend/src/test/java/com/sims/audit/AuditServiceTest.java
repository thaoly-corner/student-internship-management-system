package com.sims.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import com.sims.TestcontainersConfiguration;

/** M00 evidence: FR-69 / NFR-10 infrastructure and DEC-12 A7 (append-only). */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class AuditServiceTest {

    @Autowired AuditService audit;
    @Autowired TransactionTemplate tx;
    @Autowired JdbcTemplate jdbc;

    @Tag("FR-69")
    @Test
    void recordsActorTimeReasonAndSnapshotsInTheCallersTransaction() {
        AuditLog entry = tx.execute(status -> audit.record(null, "TEST_DECISION", "posting", 42L, "Lý do thử",
                Map.of("status", "PENDING"), Map.of("status", "PUBLISHED")));

        var history = audit.history("posting", 42L);
        assertThat(history).extracting(AuditLog::getId).contains(entry.getId());
        AuditLog saved = history.get(0);
        assertThat(saved.getAt()).isNotNull();
        assertThat(saved.getReason()).isEqualTo("Lý do thử");
        assertThat(saved.getOldValue()).contains("PENDING");
        assertThat(saved.getNewValue()).contains("PUBLISHED");
    }

    @Tag("FR-69")
    @Test
    void anAuditRowRollsBackWithTheChangeItRecords() {
        long before = count();
        try {
            tx.executeWithoutResult(status -> {
                audit.record(null, "TEST_ROLLBACK", "posting", 7L, null, null, null);
                throw new IllegalStateException("the business change failed");
            });
        } catch (IllegalStateException expected) {
            // the surrounding change failed, so its audit row must not survive
        }
        assertThat(count()).isEqualTo(before);
    }

    @Tag("FR-69")
    @Test
    void cannotBeWrittenOutsideABusinessTransaction() {
        assertThatThrownBy(() -> audit.record(null, "TEST", "posting", 1L, null, null, null))
                .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Tag("NFR-10")
    @Test
    void theDatabaseRefusesToEditOrEraseTheTrail() {
        tx.execute(status -> audit.record(null, "TEST_APPEND_ONLY", "posting", 99L, "gốc", null, null));
        assertThatThrownBy(() -> jdbc.update("update audit_log set reason = 'sửa' where entity_id = 99"))
                .rootCause().hasMessageContaining("append-only");
        assertThatThrownBy(() -> jdbc.update("delete from audit_log where entity_id = 99"))
                .rootCause().hasMessageContaining("append-only");
        assertThatThrownBy(() -> jdbc.execute("truncate audit_log"))
                .rootCause().hasMessageContaining("append-only");
        assertThat(jdbc.queryForObject("select reason from audit_log where entity_id = 99", String.class)).isEqualTo("gốc");
    }

    private long count() {
        return jdbc.queryForObject("select count(*) from audit_log", Long.class);
    }
}
