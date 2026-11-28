package com.sims.evaluation;

import static org.assertj.core.api.Assertions.assertThat;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import com.sims.TestcontainersConfiguration;

/** Exercises V13 against V12-shaped legacy rows, without changing the application's schema. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class EvaluationSnapshotMigrationTest {
    @Autowired JdbcTemplate jdbc;
    @Test void backfillsOnlySubmittedRowsAndMarksProvenance() throws Exception {
        String migration = new String(new ClassPathResource("db/migration/V13__evaluation_submission_snapshot.sql").getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        jdbc.execute((ConnectionCallback<Void>) connection -> {
            try (var sql=connection.createStatement()) {
                sql.execute("CREATE SCHEMA snapshot_migration_test");
                try {
                    sql.execute("SET search_path TO snapshot_migration_test");
                    sql.execute("CREATE TABLE evaluation (id bigint primary key, status varchar(10) not null)");
                    sql.execute("CREATE TABLE evaluation_criterion (id bigint primary key, code varchar(40), label_vi varchar(200), sort_order int)");
                    sql.execute("CREATE TABLE evaluation_score (evaluation_id bigint, criterion_id bigint)");
                    sql.execute("INSERT INTO evaluation VALUES (1,'SUBMITTED'),(2,'DRAFT')");
                    sql.execute("INSERT INTO evaluation_criterion VALUES (7,'A','Tên còn lưu',1),(8,'B','Nháp',2)");
                    sql.execute("INSERT INTO evaluation_score VALUES (1,7),(2,8)");
                    for (String statement : migration.split(";")) if (!statement.isBlank()) sql.execute(statement);
                    try (var rows=sql.executeQuery("SELECT evaluation_id,criterion_id,submission_revision,label_vi FROM evaluation_submission_criterion")) {
                        assertThat(rows.next()).isTrue(); assertThat(rows.getLong(1)).isEqualTo(1); assertThat(rows.getLong(2)).isEqualTo(7);
                        assertThat(rows.getInt(3)).isEqualTo(1); assertThat(rows.getString(4)).isEqualTo("Tên còn lưu"); assertThat(rows.next()).isFalse();
                    }
                    try (var rows=sql.executeQuery("SELECT snapshot_source,snapshot_revision FROM evaluation WHERE id=1")) {
                        assertThat(rows.next()).isTrue(); assertThat(rows.getString(1)).isEqualTo("LEGACY"); assertThat(rows.getInt(2)).isEqualTo(1);
                    }
                    try (var rows=sql.executeQuery("SELECT snapshot_source,snapshot_revision FROM evaluation WHERE id=2")) {
                        assertThat(rows.next()).isTrue(); assertThat(rows.getString(1)).isNull(); assertThat(rows.getInt(2)).isZero();
                    }
                } finally { sql.execute("SET search_path TO public"); sql.execute("DROP SCHEMA snapshot_migration_test CASCADE"); }
            }
            return null;
        });
    }
}
