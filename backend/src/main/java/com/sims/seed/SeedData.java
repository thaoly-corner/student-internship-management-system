package com.sims.seed;

import java.time.LocalDate;
import java.util.List;

import com.sims.evaluation.EvaluationType;
import com.sims.term.TermStatus;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * The demo data set (FR-70), kept apart from the code that loads it (CLAUDE.md rule 9).
 * Every person, company, address and domain is FICTIONAL; example.edu is a reserved domain.
 * Dates are relative to an anchor (the seed day, Asia/Ho_Chi_Minh) so each scenario stays in the intended state
 * whenever the seed runs. Later modules add their scenarios here.
 */
final class SeedData {

    private SeedData() {
    }

    record SeedTerm(String name, LocalDate start, LocalDate end, LocalDate applicationOpen, LocalDate applicationClose,
            TermStatus status) {
    }

    record SeedCompany(String key, String name, String address, String contactPerson) {
    }

    record SeedAccount(String email, String fullName, Role role, UserStatus status, String companyKey) {
    }

    record SeedTemplateItem(String title, String description, int dueOffsetDays) {
    }

    record SeedCriterion(EvaluationType type, String code, String label) {
    }

    /**
     * One Open and one Closed term (FR-70). The Open term is under way and still taking applications, so later
     * modules can seed applications and placements in it; the Closed term is the readable earlier term (FR-79).
     * Names follow the academic year of the anchor date (HK1 starts in August).
     */
    static List<SeedTerm> terms(LocalDate anchor) {
        int year = anchor.getMonthValue() >= 8 ? anchor.getYear() : anchor.getYear() - 1;
        boolean firstHalf = anchor.getMonthValue() >= 8;
        String open = firstHalf ? "HK1 %d–%d".formatted(year, year + 1) : "HK2 %d–%d".formatted(year, year + 1);
        String closed = firstHalf ? "HK2 %d–%d".formatted(year - 1, year) : "HK1 %d–%d".formatted(year, year + 1);
        return List.of(
                new SeedTerm(open, anchor.minusDays(60), anchor.plusDays(90), anchor.minusDays(90), anchor.plusDays(14),
                        TermStatus.OPEN),
                new SeedTerm(closed, anchor.minusDays(240), anchor.minusDays(90), anchor.minusDays(270),
                        anchor.minusDays(220), TermStatus.CLOSED));
    }

    static final List<SeedCompany> COMPANIES = List.of(
            new SeedCompany("la-me", "Công ty TNHH Công nghệ Lá Me", "Số 12 đường Mẫu, phường Thử Nghiệm (địa chỉ mẫu)",
                    "Nguyễn Văn Tài"),
            new SeedCompany("song-xanh", "Công ty CP Phần mềm Sông Xanh", "Số 45 đường Mẫu, phường Thử Nghiệm (địa chỉ mẫu)",
                    "Phan Quốc Huy"),
            new SeedCompany("may-trang", "Công ty TNHH Giải pháp Mây Trắng", "Số 7 đường Mẫu, phường Thử Nghiệm (địa chỉ mẫu)",
                    "Lý Ngọc Hân"));

    /** All four roles; two users at one company (PA-28); 14 students including one inactive account. */
    static final List<SeedAccount> ACCOUNTS = List.of(
            new SeedAccount("dpv.pham.thuha@sims.example.edu", "ThS. Phạm Thu Hà", Role.COORDINATOR, UserStatus.ACTIVE, null),
            new SeedAccount("gv.le.hoangphuc@sims.example.edu", "TS. Lê Hoàng Phúc", Role.LECTURER, UserStatus.ACTIVE, null),
            new SeedAccount("gv.nguyen.thimai@sims.example.edu", "TS. Nguyễn Thị Mai", Role.LECTURER, UserStatus.ACTIVE, null),
            new SeedAccount("gv.tran.quocbao@sims.example.edu", "ThS. Trần Quốc Bảo", Role.LECTURER, UserStatus.ACTIVE, null),
            new SeedAccount("dn.nguyen.vantai@sims.example.edu", "Nguyễn Văn Tài", Role.COMPANY, UserStatus.ACTIVE, "la-me"),
            new SeedAccount("dn.vo.thanhtruc@sims.example.edu", "Võ Thanh Trúc", Role.COMPANY, UserStatus.ACTIVE, "la-me"),
            new SeedAccount("dn.phan.quochuy@sims.example.edu", "Phan Quốc Huy", Role.COMPANY, UserStatus.ACTIVE, "song-xanh"),
            new SeedAccount("dn.ly.ngochan@sims.example.edu", "Lý Ngọc Hân", Role.COMPANY, UserStatus.ACTIVE, "may-trang"),
            new SeedAccount("sv.2212345@sims.example.edu", "Trần Thị Bảo Ngọc", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212346@sims.example.edu", "Lê Minh Khang", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212347@sims.example.edu", "Đặng Thu Trang", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212348@sims.example.edu", "Nguyễn Hoàng Nam", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212349@sims.example.edu", "Phạm Ngọc Ánh", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212350@sims.example.edu", "Vũ Đức Thịnh", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212351@sims.example.edu", "Bùi Khánh Linh", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212352@sims.example.edu", "Đỗ Quang Huy", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212353@sims.example.edu", "Hoàng Thị Mỹ Duyên", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212354@sims.example.edu", "Trương Gia Bảo", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212355@sims.example.edu", "Ngô Thanh Tùng", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212356@sims.example.edu", "Lâm Thảo Vy", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212357@sims.example.edu", "Dương Minh Trí", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2212358@sims.example.edu", "Phan Minh Châu", Role.STUDENT, UserStatus.ACTIVE, null),
            new SeedAccount("sv.2112001@sims.example.edu", "Hồ Văn Lộc", Role.STUDENT, UserStatus.INACTIVE, null));

    record SeedProfile(String email, String studentCode, String className, String major, String phone, String skills) {
    }

    /** Student profiles (FR-05, M04). Classes, majors and skills are sample values; phones are left empty. */
    static final List<SeedProfile> PROFILES = List.of(
            new SeedProfile("sv.2212345@sims.example.edu", "2212345", "MT22KH03", "Khoa học Máy tính", null, "Java, Spring Boot, PostgreSQL"),
            new SeedProfile("sv.2212346@sims.example.edu", "2212346", "MT22KH03", "Khoa học Máy tính", null, "React, JavaScript"),
            new SeedProfile("sv.2212347@sims.example.edu", "2212347", "MT22KT01", "Kỹ thuật Máy tính", null, "C, hệ thống nhúng"),
            new SeedProfile("sv.2212348@sims.example.edu", "2212348", "MT22KT01", "Kỹ thuật Máy tính", null, null),
            new SeedProfile("sv.2212349@sims.example.edu", "2212349", "MT22HT02", "Hệ thống Thông tin", null, "SQL, phân tích nghiệp vụ"),
            new SeedProfile("sv.2212350@sims.example.edu", "2212350", "MT22HT02", "Hệ thống Thông tin", null, null),
            new SeedProfile("sv.2212351@sims.example.edu", "2212351", "MT22KH03", "Khoa học Máy tính", null, "Python, học máy"),
            new SeedProfile("sv.2212352@sims.example.edu", "2212352", "MT22KH01", "Khoa học Máy tính", null, null),
            new SeedProfile("sv.2212353@sims.example.edu", "2212353", "MT22KH01", "Khoa học Máy tính", null, "Kiểm thử phần mềm"),
            new SeedProfile("sv.2212354@sims.example.edu", "2212354", "MT22KT01", "Kỹ thuật Máy tính", null, null),
            new SeedProfile("sv.2212355@sims.example.edu", "2212355", "MT22HT02", "Hệ thống Thông tin", null, "Thiết kế giao diện"),
            new SeedProfile("sv.2212356@sims.example.edu", "2212356", "MT22KH03", "Khoa học Máy tính", null, null),
            new SeedProfile("sv.2212357@sims.example.edu", "2212357", "MT22KH01", "Khoa học Máy tính", null, "Go, Docker"),
            new SeedProfile("sv.2212358@sims.example.edu", "2212358", "MT22HT02", "Hệ thống Thông tin", null, "SQL, PostgreSQL"),
            new SeedProfile("sv.2112001@sims.example.edu", "2112001", "MT21KH02", "Khoa học Máy tính", null, null));

    enum SeedDecision { PENDING, PUBLISHED, REJECTED }

    /**
     * M05 postings. Offsets are days from the anchor. One Published posting is past its deadline (PA-31) and one
     * belongs to the Closed term (readable by staff only). Closed postings arrive with M10 (FR-15).
     */
    record SeedPosting(String companyKey, boolean openTerm, String title, String description, String requirements,
            int slots, String location, com.sims.posting.WorkMode workMode, int deadlineOffset, int startOffset,
            int endOffset, SeedDecision decision, String rejectionReason) {
    }

    static final List<SeedPosting> POSTINGS = List.of(
            new SeedPosting("la-me", true, "Thực tập sinh Phát triển Backend (Java)",
                    "Tham gia phát triển dịch vụ thanh toán cùng nhóm backend; viết API, kiểm thử tích hợp.",
                    "Java, Spring Boot, SQL cơ bản; đọc hiểu tài liệu tiếng Anh.", 3, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.HYBRID, 10, 30, 114, SeedDecision.PUBLISHED, null),
            new SeedPosting("la-me", true, "Thực tập sinh Kiểm thử phần mềm",
                    "Viết và chạy ca kiểm thử cho ứng dụng di động; báo lỗi và theo dõi khắc phục.",
                    "Hiểu quy trình kiểm thử; cẩn thận, tỉ mỉ.", 2, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.ONSITE, 12, 30, 114, SeedDecision.PENDING, null),
            new SeedPosting("song-xanh", true, "Thực tập sinh Phát triển Web (React)",
                    "Xây dựng giao diện quản trị nội bộ bằng React; phối hợp với nhóm thiết kế.",
                    "JavaScript, React, HTML/CSS.", 2, "Làm việc từ xa",
                    com.sims.posting.WorkMode.REMOTE, 14, 35, 119, SeedDecision.PUBLISHED, null),
            new SeedPosting("song-xanh", true, "Thực tập sinh Phân tích dữ liệu",
                    "Hỗ trợ phân tích dữ liệu bán hàng.",
                    "SQL, Excel.", 1, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.ONSITE, 14, 35, 119, SeedDecision.REJECTED,
                    "Mô tả công việc chưa nêu rõ nhiệm vụ và người hướng dẫn tại doanh nghiệp."),
            new SeedPosting("may-trang", true, "Thực tập sinh DevOps",
                    "Hỗ trợ vận hành hệ thống CI/CD và giám sát dịch vụ.",
                    "Linux, Docker, Git.", 2, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.HYBRID, 16, 35, 119, SeedDecision.PENDING, null),
            new SeedPosting("may-trang", true, "Thực tập sinh Thiết kế UI/UX",
                    "Thiết kế giao diện cho sản phẩm học trực tuyến; kiểm thử khả dụng với người dùng.",
                    "Figma, nguyên tắc thiết kế giao diện.", 1, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.ONSITE, -5, 20, 104, SeedDecision.PUBLISHED, null),
            // M13 demo: the posting of the running placement (SeedRunner.simulateRunningPlacement back-dates it).
            new SeedPosting("may-trang", true, SeedData.RUNNING_POSTING,
                    "Theo dõi hiệu năng và sao lưu cơ sở dữ liệu PostgreSQL của hệ thống học trực tuyến.",
                    "SQL, PostgreSQL cơ bản.", 1, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.ONSITE, 3, 8, 92, SeedDecision.PUBLISHED, null),
            // I4 demo: the posting of the two finished placements (SeedRunner.simulateFinishedPlacements back-dates it).
            new SeedPosting("song-xanh", true, SeedData.FINISHED_POSTING,
                    "Viết kiểm thử tự động cho API và giao diện của hệ thống bán hàng; tích hợp vào quy trình CI.",
                    "Java hoặc JavaScript; hiểu biết cơ bản về kiểm thử phần mềm.", 3, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.HYBRID, 2, 5, 61, SeedDecision.PUBLISHED, null),
            new SeedPosting("la-me", false, "Thực tập sinh Hệ thống nhúng",
                    "Phát triển phần mềm điều khiển thiết bị đo trong kỳ trước.",
                    "C, vi điều khiển.", 2, "TP. Thử Nghiệm",
                    com.sims.posting.WorkMode.ONSITE, -230, -225, -100, SeedDecision.PUBLISHED, null));

    enum SeedOutcome { PENDING, APPROVED, REJECTED, WITHDRAWN }

    /**
     * M07/M08 applications, created through ApplicationService in list order (so the K-04 queue is oldest first).
     * They cover every status plus the two refusal cases of the backlog (ARCHITECTURE.md 3.7):
     * - BR2: Bảo Ngọc is approved at Lá Me and still has a Pending application at Sông Xanh;
     * - slots full: both places of the Sông Xanh posting are taken while Hoàng Nam is still Pending;
     * - one approved placement has no Lecturer yet (FR-75, "Cần phân công giảng viên").
     * Students 2212353 to 2212356 have no application, for hands-on demos and the end-to-end runs.
     */
    record SeedApplication(String studentEmail, String postingTitle, SeedOutcome outcome, String lecturerEmail,
            String note, boolean cancelPlacement) {
        SeedApplication(String studentEmail, String postingTitle, SeedOutcome outcome, String lecturerEmail, String note) {
            this(studentEmail, postingTitle, outcome, lecturerEmail, note, false);
        }
    }

    static final String JAVA_POSTING = "Thực tập sinh Phát triển Backend (Java)";
    static final String REACT_POSTING = "Thực tập sinh Phát triển Web (React)";
    static final String RUNNING_POSTING = "Thực tập sinh Quản trị cơ sở dữ liệu";
    /** Days the running placement is moved back so it has past reporting weeks (start = anchor - 30). */
    static final int RUNNING_SHIFT_DAYS = 38;
    static final String RUNNING_STUDENT = "sv.2212358@sims.example.edu"; // M13 only; 2212353–2212356 stay application-free
    static final String RUNNING_LECTURER = "gv.tran.quocbao@sims.example.edu";
    /**
     * I4 demo (M15–M18): three placements whose period ended two days before the anchor (start = anchor - 58,
     * planned end = anchor - 2). One is Completed (final report and both evaluations Submitted); the other two still
     * wait for their Lecturer evaluation (a Draft), so they show in K-05 "Cần chú ý" and in L-01 "Đánh giá cần nộp".
     * There are two waiting placements so e2e/completion.spec.js can finish one per browser (Chrome, Edge).
     */
    static final String FINISHED_POSTING = "Thực tập sinh Kiểm thử tự động";
    static final int FINISHED_SHIFT_DAYS = 63;
    static final String COMPLETED_STUDENT = "sv.2212349@sims.example.edu";
    static final List<String> ATTENTION_STUDENTS = List.of("sv.2212352@sims.example.edu", "sv.2212355@sims.example.edu");
    static final String FINISHED_LECTURER = "gv.nguyen.thimai@sims.example.edu";
    static final String FINISHED_COMPANY_USER = "dn.phan.quochuy@sims.example.edu";

    static final List<SeedApplication> APPLICATIONS = List.of(
            new SeedApplication("sv.2212345@sims.example.edu", JAVA_POSTING, SeedOutcome.APPROVED,
                    "gv.le.hoangphuc@sims.example.edu", "Phù hợp yêu cầu vị trí; đã trao đổi với doanh nghiệp."),
            new SeedApplication("sv.2212346@sims.example.edu", REACT_POSTING, SeedOutcome.APPROVED, null, null),
            new SeedApplication("sv.2212347@sims.example.edu", REACT_POSTING, SeedOutcome.APPROVED,
                    "gv.nguyen.thimai@sims.example.edu", null),
            new SeedApplication("sv.2212349@sims.example.edu", JAVA_POSTING, SeedOutcome.REJECTED, null,
                    "Hồ sơ chưa thể hiện kinh nghiệm với Spring Boot theo yêu cầu của tin."),
            new SeedApplication("sv.2212350@sims.example.edu", JAVA_POSTING, SeedOutcome.WITHDRAWN, null, null),
            new SeedApplication("sv.2212345@sims.example.edu", REACT_POSTING, SeedOutcome.PENDING, null, null),
            new SeedApplication("sv.2212348@sims.example.edu", REACT_POSTING, SeedOutcome.PENDING, null, null),
            new SeedApplication("sv.2212351@sims.example.edu", JAVA_POSTING, SeedOutcome.PENDING, null, null),
            new SeedApplication("sv.2212352@sims.example.edu", JAVA_POSTING, SeedOutcome.PENDING, null, null),
            new SeedApplication(RUNNING_STUDENT, RUNNING_POSTING, SeedOutcome.APPROVED, RUNNING_LECTURER,
                    "Phù hợp vị trí quản trị cơ sở dữ liệu."),
            new SeedApplication("sv.2212357@sims.example.edu", JAVA_POSTING, SeedOutcome.APPROVED,
                    "gv.tran.quocbao@sims.example.edu", "Hồ sơ mẫu để xem lịch sử hủy thực tập.", true),
            new SeedApplication(COMPLETED_STUDENT, FINISHED_POSTING, SeedOutcome.APPROVED, FINISHED_LECTURER,
                    "Phù hợp vị trí kiểm thử tự động."),
            new SeedApplication(ATTENTION_STUDENTS.get(0), FINISHED_POSTING, SeedOutcome.APPROVED, FINISHED_LECTURER, null),
            new SeedApplication(ATTENTION_STUDENTS.get(1), FINISHED_POSTING, SeedOutcome.APPROVED, FINISHED_LECTURER, null));

    record SeedScore(String code, String score, String comment) {
    }

    /** I4 demo evaluations; one-decimal scores (DEC-04). Values are sample data. */
    static final List<SeedScore> COMPLETED_COMPANY_SCORES = List.of(
            new SeedScore("KNOWLEDGE", "8.5", "Nắm vững kiểm thử API với JUnit."),
            new SeedScore("QUALITY", "8.0", null),
            new SeedScore("RESPONSIBILITY", "9.0", "Luôn đúng hạn."),
            new SeedScore("TEAMWORK", "8.5", null),
            new SeedScore("INITIATIVE", "9.0", "Tự đề xuất đưa kiểm thử vào quy trình CI."));
    static final String COMPLETED_COMPANY_COMMENTS = "Chủ động, tiến bộ nhanh; đã bàn giao bộ kiểm thử hồi quy cho nhóm.";
    static final List<SeedScore> COMPLETED_LECTURER_SCORES = List.of(
            new SeedScore("PROGRESS", "8.0", null),
            new SeedScore("REPORTS", "8.5", "Báo cáo cuối kỳ trình bày rõ phương pháp và kết quả."),
            new SeedScore("ATTITUDE", "9.0", null),
            new SeedScore("GOALS", "8.0", null));
    static final String COMPLETED_LECTURER_COMMENTS = "Hoàn thành tốt mục tiêu học tập của kỳ thực tập.";
    static final List<SeedScore> ATTENTION_COMPANY_SCORES = List.of(
            new SeedScore("KNOWLEDGE", "7.5", null),
            new SeedScore("QUALITY", "7.0", "Cần kiểm tra kỹ hơn trước khi bàn giao."),
            new SeedScore("RESPONSIBILITY", "8.0", null),
            new SeedScore("TEAMWORK", "7.5", null),
            new SeedScore("INITIATIVE", "7.0", null));
    /** A Draft with only part of the criteria scored: it does not count as present (FR-55). */
    static final List<SeedScore> ATTENTION_LECTURER_DRAFT = List.of(
            new SeedScore("PROGRESS", "7.5", null),
            new SeedScore("REPORTS", "7.0", null));

    /** The standard template (FR-34). Offsets are days after the placement start; values are sample data. */
    static final List<SeedTemplateItem> TEMPLATE = List.of(
            new SeedTemplateItem("Nộp kế hoạch thực tập", "Kế hoạch công việc đã thống nhất với doanh nghiệp.", 7),
            new SeedTemplateItem("Báo cáo giữa kỳ", "Tóm tắt kết quả nửa đầu kỳ thực tập.", 42),
            new SeedTemplateItem("Hoàn thành nhiệm vụ chính", "Hoàn thành phần việc chính được giao.", 70),
            new SeedTemplateItem("Bản nháp báo cáo cuối kỳ", "Gửi bản nháp để giảng viên góp ý.", 77),
            new SeedTemplateItem("Nộp báo cáo cuối kỳ", "Nộp bản báo cáo cuối kỳ hoàn chỉnh.", 84));

    /** Appendix A criteria, a TEAM PROPOSAL (OI-4): 5 Company and 4 Lecturer criteria, each scored 0–10. */
    static final List<SeedCriterion> CRITERIA = List.of(
            new SeedCriterion(EvaluationType.COMPANY, "KNOWLEDGE", "Kiến thức và kỹ năng chuyên môn"),
            new SeedCriterion(EvaluationType.COMPANY, "QUALITY", "Chất lượng công việc và khả năng giải quyết vấn đề"),
            new SeedCriterion(EvaluationType.COMPANY, "RESPONSIBILITY", "Tinh thần trách nhiệm và kỷ luật"),
            new SeedCriterion(EvaluationType.COMPANY, "TEAMWORK", "Giao tiếp và làm việc nhóm"),
            new SeedCriterion(EvaluationType.COMPANY, "INITIATIVE", "Chủ động và thái độ học hỏi"),
            new SeedCriterion(EvaluationType.LECTURER, "PROGRESS", "Tiến độ và mức độ hoàn thành mốc công việc"),
            new SeedCriterion(EvaluationType.LECTURER, "REPORTS", "Chất lượng báo cáo tiến độ và báo cáo cuối kỳ"),
            new SeedCriterion(EvaluationType.LECTURER, "ATTITUDE", "Thái độ làm việc trong quá trình thực tập"),
            new SeedCriterion(EvaluationType.LECTURER, "GOALS", "Mức độ đạt mục tiêu học tập của kỳ thực tập"));
}
