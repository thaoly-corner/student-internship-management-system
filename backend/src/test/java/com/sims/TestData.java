package com.sims;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Clears business data between integration tests that share one Testcontainers database, child tables first.
 * audit_log is append-only by design (A7) and is never cleared; tests that write audit rows use a null actor.
 */
public final class TestData {

    private TestData() {
    }

    public static void reset(JdbcTemplate jdbc) {
        jdbc.update("delete from cancellation_request");
        jdbc.update("delete from lecturer_comment");
        jdbc.update("delete from progress_update_file");
        jdbc.update("delete from progress_update");
        jdbc.update("delete from document");
        jdbc.update("delete from final_report");
        jdbc.update("delete from evaluation_submission_criterion");
        jdbc.update("delete from evaluation_score");
        jdbc.update("delete from evaluation");
        jdbc.update("delete from milestone");
        jdbc.update("delete from stored_file");
        jdbc.update("delete from placement");
        jdbc.update("delete from application");
        jdbc.update("delete from posting");
        jdbc.update("delete from student_profile");
        jdbc.update("delete from app_user");
        jdbc.update("delete from company");
        jdbc.update("delete from term");
    }
}
