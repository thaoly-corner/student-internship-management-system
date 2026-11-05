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
            new SeedProfile("sv.2112001@sims.example.edu", "2112001", "MT21KH02", "Khoa học Máy tính", null, null));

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
