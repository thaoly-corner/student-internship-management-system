# SIMS — Page Layout Specifications

> Prompt 3 deliverable, 2026-11-03. It covers **all 31 inventory screens** (5 X, 9 S, 5 C, 4 L, 8 K). No screen or feature is added. Tokens and rules are in [DESIGN.md](../DESIGN.md); components in [COMPONENT-INVENTORY.md](COMPONENT-INVENTORY.md).
> **When each part ships:** a screen is first built in its inventory increment, and later FRs join it in their own SRS increment (DEC-06; schedule in [REQUIREMENT_COVERAGE_BASELINE.md §2a](REQUIREMENT_COVERAGE_BASELINE.md)). Regions marked *(I3)* or *(I4)* below do not render, and leave no placeholder, until that increment.
> **Labels:** (S) Should, (C) Could, PA-xx a proposed answer pending team review. Routes are **proposals**; Prompt 4 (architecture) confirms them.
> **Permissions:** the layouts show what each role can see. Enforcement is server-side on every call (FR-03); a hidden control is never the only protection.

## 1. Page templates

All templates live inside `AppShell` (232px sidebar, then the white sheet inset 8px with 24px padding). Numbers are at 1366×768, which leaves a 1078px content column.

| Template | Regions, top to bottom | First-viewport rule |
|---|---|---|
| **T1 Home** | `PageHeader` (h1 is the role's home name, the subline is scope); a `CountGroup` row (DEC-07 panels, links to filtered lists); one or two short lists capped at 5 rows with "Xem tất cả"; shortcuts as a plain link list | The most frequent job of the role is one click away (NFR-12) |
| **T2 List** | `Breadcrumb` (when nested); `PageHeader` (h1 is the list name, the primary action on the right); `Tabs` for status views when the inventory names status filtering; `FilterBar`; `DataTable` on the sheet; `LoadMore` | The header row and the first 8 rows are visible at 768px height |
| **T3 Dossier detail** | `Breadcrumb`; a two-column grid with a 738px main column and a 316px action rail, 24px gap. The main column holds the `DossierCover`, then `Tabs` and the active tab's content. The rail holds an attention `Notice` (if any), then `ActionRow` groups, with the destructive action last. | The cover, including its completion strip, plus the first rows of the active tab |
| **T4 Form** | `Breadcrumb`; `PageHeader` (h1 names the object being created or edited); `ErrorSummary` (on failure); a 720px form column of `FormSection`s. The right side holds rules and context (status, rejection reason, constraints) in a 316px column. A sticky footer within the sheet holds the actions: Lưu nháp / primary. | Every required field of the first section, and the primary action, visible without scrolling, or reachable in the sticky footer |
| **T5 Decision** | `Breadcrumb` with the queue position ("Đơn 3/12 chờ xét duyệt"); a two-column grid. The main column shows the object being decided (profile and posting). The rail shows the decision panel: eligibility checks as rows, a note field, then Từ chối (danger) and Duyệt (primary). | Both the object and the decision buttons are visible |
| **T6 Standalone** | No shell: a centred 400px panel on the frame card stock, with the SIMS mark above | — |

## 2. Navigation per role

> **Superseded in part by DEC-16, DEC-17 and DEC-18 (2026-11-25):** milestones and weekly reports share one "Tiến độ" tab (DEC-18). X-03 is the "Tiến trình thực tập" panel on each dossier's Tổng quan (DEC-17). the screens of one placement are now tabs of one dossier page per role (Student: "Kỳ thực tập của tôi" with S-06, S-07, S-08, X-03, S-09; Coordinator: K-06 with a Truy vết tab; Lecturer and Company: `/gv|/dn/thuc-tap/:id`). See [DECISION_LOG.md](DECISION_LOG.md).

These follow the inventory §3 navigation. Indented items are reached from their parent screen, not from the sidebar. Every Must function is within 3 clicks of home (NFR-12).

**Sinh viên** (Student)
- Trang chủ (S-01)
- Tin thực tập (S-03) → Chi tiết tin và ứng tuyển (S-04)
- Đơn ứng tuyển của tôi (S-05)
- Kỳ thực tập của tôi (S-06)
  - → Báo cáo tiến độ (S-07) → Chi tiết báo cáo (X-05)
  - → Tài liệu và báo cáo cuối kỳ (S-08)
  - → Truy vết quá trình (X-03)
- Kết quả thực tập (S-09, S)
- Hồ sơ của tôi (S-02)

S-07 and S-08 are also sidebar items, because the inventory lists them at the top level of Student navigation. X-03 is reached from the S-06 cover ("Xem truy vết") and is a sidebar item too, per the inventory.

**Doanh nghiệp** (Company)
- Trang chủ (C-01)
- Tin thực tập của tôi (C-02) → Tạo/sửa tin (C-03)
- Sinh viên thực tập (C-04)
  - → Đánh giá của doanh nghiệp (C-05)
  - → Truy vết, limited view (X-03)

**Giảng viên** (Lecturer)
- Trang chủ (L-01)
- Sinh viên hướng dẫn (L-02), from which:
  - Truy vết (X-03)
  - Hồ sơ sinh viên (X-04)
  - Báo cáo tiến độ (X-05)
  - Mốc công việc (L-03, S)
  - Đánh giá (L-04)

**Điều phối viên** (Coordinator)
- Tổng quan (K-01)
- Duyệt tin thực tập (K-02), with a count badge for Pending postings
- Đơn ứng tuyển (K-03), with a count badge for Pending applications
  - → Xét duyệt đơn (K-04), which embeds Hồ sơ sinh viên (X-04)
- Danh sách thực tập (K-05)
  - → Quản lý thực tập (K-06)
  - → Truy vết (X-03)
- Mẫu mốc công việc (K-07, S)
- Kỳ thực tập (K-08, S)

Should screens appear in the sidebar only once they are built (DEC-06: no placeholder destinations).

---

## 3. Shared screens (X)

### X-01 Đăng nhập · `/dang-nhap` · All roles · T6 · I1 · Must · FR-01, FR-02
- **Question:** "Can I get in?"
- **Layout:** SIMS mark and "Hệ thống Quản lý Thực tập Sinh viên" above an `h1` "Đăng nhập". Below it, the fields *Email trường* and *Mật khẩu*, then the primary button "Đăng nhập". There is no registration link and no "forgot password" link (both excluded).
- **States:**
  - Wrong credentials: `ErrorSummary` "Email hoặc mật khẩu không đúng." The message deliberately does not say which one was wrong.
  - While signing in: the button shows "Đang đăng nhập…".
  - Arriving after logout: the info notice "Bạn đã đăng xuất."
  - Arriving after session expiry: the warning notice "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." (NFR-09, 30 min).
- **After login:** routes to the role's home (FR-01).

### X-02 Không có quyền truy cập / Lỗi · `/loi/:ma` · All · `ErrorPage` · I1 · Must · FR-04
- **Variants:** 403 *Không có quyền truy cập*: "Bạn không có quyền xem trang hoặc hồ sơ này." with "Về trang chủ". 401 *Phiên đăng nhập đã hết hạn* with "Đăng nhập lại". 404 *Không tìm thấy trang*. 500 *Đã xảy ra lỗi* with "Thử lại".
- **Layout:** inside the shell when a session exists (the nav stays usable), standalone otherwise. It never reveals whether a forbidden record exists.

### X-03 Truy vết quá trình thực tập · `/thuc-tap/:id/truy-vet` · Student (own), Lecturer (assigned), Coordinator (all), Company (limited) · T3 without a rail · I4 · Must · FR-64, FR-62, FR-63
- **Question:** "Where is this placement in its life, and what is missing?"
- **Layout:**
  - `DossierCover`, with the full completion strip (FR-62).
  - Main column: the `LifecycleTrace` steps, in the order Sinh viên → Đơn ứng tuyển → Thực tập đã duyệt → Tiến độ (counts of updates, comments and milestones) → Báo cáo cuối kỳ (current version, with a download for staff per PA-11) → Đánh giá DN → Đánh giá GV → Hoàn thành.
  - In place of the rail, a 316px column with the `ScoreSummary` (FR-63), shown only when the placement is *Hoàn thành*. Before that it reads "Tổng hợp kết quả hiển thị khi thực tập hoàn thành."
- **Role scope:**
  - Student: no scores before *Hoàn thành* (PA-13).
  - Company: only the summary steps and its own Company evaluation (FR-64). The Applications and Progress steps are not rendered.
  - Lecturer: assigned placements only; any other placement returns X-02 403.
- **States:** *Đã hủy* shows the cancellation step with its reason, actor and date, and the strip as "Không áp dụng".

### X-04 Hồ sơ sinh viên (chỉ xem) · `/sinh-vien/:id` · Lecturer (assigned students), Coordinator · read-only page · I2 · Must · FR-08
- **Layout:** `PageHeader` with h1 the student's name and subline "MSSV · Lớp · Ngành". A `FactsGrid` shows Họ tên, MSSV, Email trường, Lớp, Ngành, Số điện thoại (or —), Kỹ năng (or —). It is also **embedded** as the left column of K-04, without its own header.
- **States:** a Lecturer opening a non-assigned student gets 403. Missing optional values show as "—".

### X-05 Chi tiết báo cáo tiến độ và nhận xét · `/thuc-tap/:id/bao-cao/:tuan` · Student (own), Lecturer (assigned), Coordinator · detail page · I3 · Must · FR-42, FR-43, FR-46
- **Question:** "What happened this week, and what did the Lecturer say?"
- **Layout:**
  - A compact dossier header (name, company, Lecturer, status).
  - `h1` "Báo cáo tuần n · dd/MM – dd/MM/yyyy", with the subline "Nộp dd/MM/yyyy HH:mm".
  - Main column (738px): four read-only sections, in order: Kỳ báo cáo, Công việc đã làm, Vướng mắc, Kế hoạch tiếp theo. Then the attachments, with downloads. Then the `CommentThread`, whose composer appears for the assigned Lecturer only.
  - Rail: "Tài liệu và báo cáo cuối kỳ" (PA-11), which lists the placement's documents and the **current** final report with downloads, for Lecturer and Coordinator (FR-46). Below it, "Báo cáo khác": a previous/next week navigation.
- **States:**
  - Student viewing: comments are read-only, and "Sửa báo cáo" appears until the next week begins (FR-41, S; PA-17).
  - Empty thread: "Chưa có nhận xét."
  - After a Lecturer comment: the notice "Đã thêm nhận xét." and the comment appears with author and time.

## 4. Student screens (S)

### S-01 Trang chủ sinh viên · `/sv` · T1 · I1 core; panels I2–I3 · Must · FR-22, FR-68
- **Question:** "What is the status of my applications and my internship, and what do I do next?"
- **Built in I1:** `PageHeader` with h1 "Trang chủ" and subline "{Họ tên} · {MSSV}", plus the shortcut links Tìm tin thực tập, Đơn ứng tuyển của tôi, Hồ sơ của tôi.
- **Panels (DEC-07):**
  - *(I2)* Đơn ứng tuyển: up to 5 rows, each with posting, company, status pill and decision date, then "Xem tất cả" (FR-22).
  - *(I2)* Trạng thái thực tập: a compact cover (company, Lecturer or the *Cần phân công giảng viên* flag, status), linking to S-06.
  - *(I3)* Mốc công việc tiếp theo: the title and due date, or *Quá hạn*.
- **Empty states:**
  - No applications: "Bạn chưa nộp đơn ứng tuyển nào. **Xem tin thực tập**".
  - No placement: "Chưa có thực tập được duyệt trong kỳ này."

### S-02 Hồ sơ của tôi · `/sv/ho-so` · T4 · I1 · Must · FR-05 (+FR-06, FR-07)
- **Layout:** one `FormSection` with the fields *Mã số sinh viên*, *Họ và tên*, *Email trường*, *Lớp*, *Ngành* (all required), *Số điện thoại* and *Kỹ năng* (optional; textarea). The primary button is "Lưu hồ sơ".
- **Rules column:** "Email trường cũng là email đăng nhập. Đổi email sẽ đổi tài khoản đăng nhập." (PA-21), and the uniqueness rules.
- **States:**
  - Field errors (FR-06): "Email không đúng định dạng.", "Mã số sinh viên đã được sử dụng."
  - Saving the email warns in a `ConfirmDialog`.
  - After saving: the notice "Đã lưu hồ sơ."
  - The data persists (FR-07, server-side).

### S-03 Danh sách tin thực tập · `/sv/tin` · T2 · I2 · Must · FR-16, FR-17 (S)
- **Question:** "Which open positions can I apply to?"
- **Layout:**
  - `PageHeader` with h1 "Tin thực tập" and subline "Kỳ {tên} · {n} tin đang đăng".
  - (S) a `FilterBar` with search by keyword, *Doanh nghiệp* and *Hình thức làm việc*.
  - A table: Vị trí (link, plus the company as subline), Địa điểm / hình thức, Số chỗ, Hạn nộp hồ sơ, and a Trạng thái column.
- **The Trạng thái column holds one of three marks only:**
  - "Đã ứng tuyển" (pill), when the student already applied;
  - "Đã hết hạn ứng tuyển" (ended), when past the deadline (PA-31);
  - otherwise empty.
- **Scope:** only Published postings of Open terms (FR-13, FR-16); the server filters.
- **Empty states:**
  - No postings: "Hiện chưa có tin thực tập nào đang đăng."
  - Filtered to empty: the FilterBar empty state.

### S-04 Chi tiết tin và ứng tuyển · `/sv/tin/:id` · T3 variant (no dossier) · I2 · Must · FR-18, FR-16 (+FR-19–21)
- **Layout:**
  - Main column: h1 the position title, subline the company, then a `FactsGrid` with Kỳ thực tập, Địa điểm / hình thức, Số chỗ, Hạn nộp hồ sơ, Thời gian thực tập. Below that, the sections Mô tả and Yêu cầu / kỹ năng.
  - Rail: the apply panel.
- **Apply panel states:**
  - Eligible: primary "Ứng tuyển". Clicking it opens a `ConfirmDialog` "Ứng tuyển vị trí {…} tại {…}?". On success: the notice "Đã gửi đơn ứng tuyển. Trạng thái: Chờ xét duyệt." with a link to S-05.
  - Already applied: "Bạn đã ứng tuyển tin này ngày dd/MM/yyyy · {status pill}" (FR-19, PA-18). No button.
  - Deadline passed or window closed: the button is disabled with the reason "Đã hết hạn ứng tuyển (dd/MM/yyyy)." (FR-21, S).
  - Server refusal: a `RefusalMessage` inside the dialog.
- **Read-only access:** reachable from S-05 even after the posting is Closed (PA-31).

### S-05 Đơn ứng tuyển của tôi · `/sv/don` · T2 · I2 · Must · FR-22, FR-23 (S)
- **Layout:** h1 "Đơn ứng tuyển của tôi". Table columns: Vị trí / doanh nghiệp (link to S-04), Kỳ, Ngày nộp, Trạng thái, Ngày quyết định, Ghi chú quyết định (or "—"), and an action column.
- **Action column:** "Rút đơn" on *Chờ xét duyệt* rows only (S). It opens a `ConfirmDialog` with the consequence "Đơn sẽ chuyển sang Đã rút và không thể ứng tuyển lại tin này." (PA-18). On success: the notice and the row status updates.
- **Empty state:** "Bạn chưa có đơn ứng tuyển nào."

### S-06 Kỳ thực tập của tôi · `/sv/thuc-tap` · T3 · I3 · Must · FR-38, FR-39 (S), FR-77 (S) (+FR-76)
- **Question:** "Where is my internship, and what must I do?"
- **Main column:** the `DossierCover`, including the completion strip, then `Tabs`: Mốc công việc (default), Báo cáo tiến độ (link to S-07), Tài liệu (link to S-08).
  - Mốc công việc is a `MilestoneList` with due date, status and *Quá hạn* (S).
  - "Đánh dấu hoàn thành" opens an inline form with *Minh chứng* (text and/or a file, PA-29).
- **Rail:**
  - A "Việc cần làm" list: the next milestone, this week's report status, and the final-report status.
  - (S) Yêu cầu hủy: "Gửi yêu cầu hủy" opens an inline `ReasonField`. Once an Open request exists: "Đã gửi yêu cầu hủy ngày … · Đang chờ điều phối viên xử lý." (PA-27). The Student never sees a status change control.
  - "Xem truy vết" link (X-03, I4).
- **States:**
  - **No Lecturer assigned:** a warning `Notice` at the top: "Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ." Every completion action is disabled with that reason (BR8, FR-76).
  - **No placement:** an empty state: "Bạn chưa có thực tập được duyệt trong kỳ đang mở." with a link to S-05.
  - **Cancelled:** a cover in the cancelled state, everything read-only.

### S-07 Báo cáo tiến độ · `/sv/bao-cao` · T2 + T4 · I3 · Must · FR-40, FR-41 (S), FR-42
- **Layout:**
  - h1 "Báo cáo tiến độ" with the primary action "Viết báo cáo tuần này".
  - A table: Tuần báo cáo, Ngày nộp, Nhận xét (count, or "Chưa có"), and the action "Xem" (X-05) or "Sửa" (until the next week, per PA-17).
- **The form** opens on a sub-route `/sv/bao-cao/moi` (T4).
  - Fields: `WeekSelect`, then *Công việc đã làm*, *Vướng mắc*, *Kế hoạch tiếp theo* (all required, FR-40), then `FileField` attachments (optional).
  - Primary: "Gửi báo cáo".
- **States:**
  - A week that already has an update gets a refusal (FR-41, S): "Tuần này đã có báo cáo. Bạn có thể sửa báo cáo đã gửi."
  - No Lecturer: the form is blocked with the BR8 notice.
  - Empty list: "Chưa có báo cáo tiến độ nào."

### S-08 Tài liệu và báo cáo cuối kỳ · `/sv/tai-lieu` · T2 sections · I3 (documents); I4 (final report) · Must · FR-45, FR-47, FR-48, FR-49 (C)
- **Section "Tài liệu liên quan"** (I3):
  - Upload with *Tiêu đề* (required) plus a `FileField`.
  - Table: Tiêu đề, Tệp, Ngày tải lên, then "Tải xuống" and "Xóa" (PA-30; Xóa only while the placement is not Completed or Cancelled, and confirmed).
- **Section "Báo cáo cuối kỳ"** *(I4)*:
  - The current version card: "Phiên bản n · nộp dd/MM/yyyy HH:mm · bản hiện hành".
  - The primary "Nộp báo cáo cuối kỳ", which becomes "Nộp lại" once a version exists (FR-47, FR-48).
  - The `VersionList`, metadata only (PA-12). Downloading earlier versions is FR-49 (C) and is not built unless approved.
- **States:**
  - Completed: the read-only banner "Thực tập đã hoàn thành · không thể nộp lại."
  - Invalid file: `FileField` errors (FR-44).

### S-09 Kết quả thực tập · `/sv/ket-qua` · read-only page · I4 · **Should** · FR-57
- **Layout:**
  - A compact dossier header.
  - Two panels side by side (527px each): Đánh giá của doanh nghiệp and Đánh giá của giảng viên. Each lists its criteria and scores (decimal comma), its comments (or "Không có nhận xét") and its submission date.
  - Below them, the `ScoreSummary`, with the overall result rounded to one decimal place (PA-05 as confirmed 2026-11-23; supersedes the 0,5 rounding of DEC-04) and the note "chỉ mang tính tham khảo".
- **States:** before *Hoàn thành*: "Kết quả hiển thị sau khi thực tập hoàn thành." with no scores shown (FR-57, PA-13).

## 5. Company screens (C)

### C-01 Trang chủ doanh nghiệp · `/dn` · T1 · I1 core; panels I1–I4 · Must · FR-68
- **Built in I1:** h1 "Trang chủ" with subline "{Tên doanh nghiệp}", and the primary "Tạo tin thực tập".
- **Panels (DEC-07):**
  - Tin thực tập theo trạng thái: a `CountGroup` of Chờ duyệt / Đã đăng / Bị từ chối / Đã đóng, each linking to C-02 filtered.
  - *(I2)* Sinh viên thực tập: the count, linking to C-04.
  - *(I4)* Đánh giá cần nộp: a list of up to 5 placements without a Submitted Company evaluation.
- **Rejected postings:** they show the rejection reason inline in a short list, "Tin bị từ chối cần sửa".

### C-02 Tin thực tập của tôi · `/dn/tin` · T2 · I1 · Must · FR-11, FR-15 (S)
- **Layout:**
  - h1 "Tin thực tập của tôi" with the primary "Tạo tin thực tập".
  - `Tabs`: Tất cả, Chờ duyệt, Đã đăng, Bị từ chối, Đã đóng.
  - A table: Vị trí (link), Kỳ, Số chỗ, Hạn nộp, Trạng thái, Lý do từ chối (or "—"), and an action column.
- **Actions per status:**
  - "Sửa" on Pending and Rejected postings (FR-14).
  - *(I2)* "Đóng tin" on Published postings (S). It opens a `ConfirmDialog`: "Tin đã đóng sẽ không nhận đơn mới."
- **Scope:** own company only (FR-11).

### C-03 Tạo/sửa tin thực tập · `/dn/tin/moi`, `/dn/tin/:id/sua` · T4 · I1 · Must · FR-09, FR-14 (S) (+FR-10)
- **Fields:** *Kỳ thực tập* (select of Open terms), *Vị trí*, *Mô tả*, *Yêu cầu / kỹ năng*, *Số chỗ* (≥1), *Địa điểm / hình thức làm việc*, *Hạn nộp hồ sơ*, *Ngày bắt đầu thực tập*, *Ngày kết thúc thực tập*. The company is fixed from the user's account and shown as read-only text.
- **Rules column:** "Tin mới ở trạng thái Chờ duyệt cho đến khi điều phối viên duyệt." When editing a Rejected posting, it shows the rejection reason and "Lưu sẽ gửi lại tin để duyệt (Chờ duyệt)."
- **Validation messages (FR-10):**
  - "Số chỗ phải từ 1 trở lên."
  - "Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu."
  - "Ngày bắt đầu phải trước ngày kết thúc."
- **Primary action:** "Gửi tin để duyệt".
- **States:** a Published or Closed posting opens read-only with the reason "Tin đã đăng không thể sửa."

### C-04 Sinh viên thực tập tại công ty · `/dn/sinh-vien` · T2 · I2; evaluation link I4 · Must · FR-52 (+FR-31)
- **Table:** Sinh viên (name, MSSV), Vị trí, Kỳ, Giảng viên, Thời gian, Trạng thái, and `CompletionMini`. In *(I4)* an action column is added, holding "Đánh giá" or "Xem đánh giá".
- **Scope:** the company's placements only (FR-31). The row link opens the X-03 limited view.
- **Empty state:** "Chưa có sinh viên nào được duyệt thực tập tại công ty."

### C-05 Đánh giá của doanh nghiệp · `/dn/danh-gia/:thucTapId` · T4 · I4 · Must · FR-50, FR-51
- **Layout:**
  - A compact dossier header.
  - A form with one `ScoreField` row per criterion (Appendix A proposal, OI-4), *Nhận xét* (optional, per DEC-04), and a muted mean "Điểm trung bình: 8,25".
  - Footer actions: "Lưu nháp" (secondary) and "Nộp đánh giá" (primary). The primary is enabled only when every criterion is scored, otherwise the reason "Cần chấm đủ 5 tiêu chí." shows.
  - Submitting opens a `ConfirmDialog`: "Sau khi nộp, đánh giá chỉ xem được, không sửa."
- **States:**
  - Draft: the status *Bản nháp* plus "lưu lúc …".
  - Submitted: a `ReadOnlyBanner`, with the scores as text.
  - Reopened by the Coordinator: a waiting notice "Điều phối viên đã mở lại đánh giá ngày … · Lý do: …".
- **Scope:** own-company users only (FR-52).

## 6. Lecturer screens (L)

### L-01 Trang chủ giảng viên · `/gv` · T1 · I1 core; panels I2–I4 · Must · FR-68
- **Built in I1:** h1 "Trang chủ" with subline "{Họ tên giảng viên}".
- **Panels (DEC-07):**
  - *(I2)* Sinh viên được phân công: the count, linking to L-02.
  - *(I3)* Báo cáo chờ nhận xét: up to 5 rows (student, week, submitted date), each linking to X-05.
  - *(I4)* Đánh giá cần nộp: the list.
- **Empty state:** "Bạn chưa được phân công hướng dẫn sinh viên nào."

### L-02 Sinh viên hướng dẫn · `/gv/sinh-vien` · T2 · I2; columns I3–I4 · Must · FR-54, FR-74 (S) (+FR-31)
- **Table:** Sinh viên (name, then the MSSV and class as subline), Doanh nghiệp / vị trí, Kỳ, Trạng thái plus flags, Báo cáo chờ nhận xét *(I3)*, and `CompletionMini` *(I4)*. Each row has links to Hồ sơ (X-04), Báo cáo (X-05, I3), Mốc công việc (L-03, S, I3), Truy vết (X-03, I4) and Đánh giá (L-04, I4).
- *(I3, S)* `FilterBar` filters and sorts by class, status and overdue milestones (FR-74).
- **Scope:** assigned placements only.

### L-03 Quản lý mốc công việc · `/gv/thuc-tap/:id/moc` · T3 · I3 · **Should** · FR-37
- **Layout:** a compact dossier header, then the `MilestoneList` in edit mode. Actions: "Thêm mốc công việc" (an inline row form with *Tiêu đề*, *Mô tả*, *Hạn*), plus "Sửa" and "Xóa" on **open** milestones only (PA-29). Xóa is confirmed.
- **States:** completed milestones are read-only with their evidence. After a save: "Đã cập nhật mốc công việc."

### L-04 Đánh giá của giảng viên · `/gv/danh-gia/:thucTapId` · T4 · I4 · Must · FR-53 (+FR-54)
- **Layout:** the same anatomy as C-05, with the 4 Lecturer criteria (Appendix A proposal).
- **States:** the same as C-05. A previous Lecturer's voided draft is not shown (PA-20). A non-assigned Lecturer gets 403.

## 7. Coordinator screens (K)

### K-01 Trang chủ điều phối viên · `/dpv` · T1 · I1 core; FR-65 panels I1–I4 · Must · FR-65 (S)
- **Question:** "What is waiting on me?"
- **Built in I1:** h1 "Tổng quan" with subline "{Kỳ đang mở}".
- **The `CountGroup`** (DEC-07, FR-65), each cell linking to its filtered list:
  - Tin chờ duyệt (I1), linking to K-02.
  - *(I2)* Đơn chờ xét duyệt, linking to K-03.
  - *(I2)* Thực tập chưa có giảng viên, linking to K-05 with the *Cần phân công* filter.
  - *(I3)* Yêu cầu hủy đang mở.
  - *(I4)* Thực tập cần chú ý.
- **Below it:** "Tin chờ duyệt gần đây", up to 5 rows.
- **No charts** (exclusion).

### K-02 Duyệt tin thực tập · `/dpv/tin` and `/dpv/tin/:id` · T2 + T5 · I1 · Must · FR-12 (+FR-15 S at I2)
- **List:** `Tabs` (Chờ duyệt (default), Đã đăng, Bị từ chối, Đã đóng, Tất cả) and a `FilterBar` (Kỳ thực tập (FR-80, S), Doanh nghiệp, search). Table columns: Vị trí / doanh nghiệp, Kỳ, Số chỗ, Hạn nộp, Ngày gửi, Trạng thái.
- **Review** (`/dpv/tin/:id`, T5):
  - Main column: the posting facts and its description.
  - Rail: "Duyệt và đăng" (primary) and "Từ chối" (danger). Từ chối opens a `ConfirmDialog` with a required `ReasonField`.
  - *(I2)* "Đóng tin" on Published postings (S).
  - `QueueNext` loads the next Pending posting.
- **States:**
  - Already decided by someone else: a refusal "Tin này đã được xử lý bởi {người} lúc …", and the view refreshes.
  - Closed term: Publish is disabled with the reason "Kỳ thực tập đã đóng" (PA-19).

### K-03 Danh sách đơn ứng tuyển · `/dpv/don` · T2 · I2 · Must · FR-24, FR-80 (S)
- **Layout:** `Tabs` (Chờ xét duyệt (default), Đã duyệt, Bị từ chối, Đã rút, Tất cả), then a `FilterBar` (Kỳ thực tập, Tin thực tập, Sinh viên (search by name or MSSV)).
- **Table:** Sinh viên (name, MSSV), Tin thực tập / doanh nghiệp, Kỳ, Ngày nộp, Trạng thái, and a flag column showing "Đã có thực tập trong kỳ" where BR2 applies (BA-13, PA-04). Row link: K-04.

### K-04 Xét duyệt đơn ứng tuyển · `/dpv/don/:id` · T5 · I2 · Must · FR-25, FR-26 (+FR-27–30)
- **Main column:** the embedded X-04 student profile, then the posting summary (title, company, term, slots "Còn 2/5 chỗ", dates).
- **Rail, "Kiểm tra điều kiện":** each check is a row with its state, shown with a pattern glyph and words, never colour alone:
  - Đơn đang chờ xét duyệt;
  - Sinh viên chưa có thực tập hiệu lực trong kỳ (BR2);
  - Tin còn chỗ (FR-28, S).
- **Decision controls:**
  - *Giảng viên hướng dẫn*: a select, optional, labelled "có thể phân công sau" (FR-25, FR-75).
  - *Ghi chú quyết định*: optional.
  - "Từ chối" (danger) and "Duyệt" (primary), each confirmed in a `ConfirmDialog` that names the student and the posting.
- **After a decision:** the notice "Đã duyệt đơn. Đã tạo thực tập TT-…" plus the decision date, user and note (FR-30), then `QueueNext`.
- **States:** a failed check disables "Duyệt" and shows the `RefusalMessage`. For example, BR2: "Sinh viên đã có thực tập còn hiệu lực trong kỳ này (TT-2026-0101). Không thể duyệt." Rejecting is still allowed.

### K-05 Danh sách thực tập · `/dpv/thuc-tap` · T2 · I2; columns I4 · Must · FR-62, FR-80 (S) (+FR-75)
- **Layout:**
  - `Tabs`: Tất cả, Cần phân công giảng viên, Cần chú ý *(I4)*, Đã hủy.
  - `FilterBar`: Kỳ thực tập, Doanh nghiệp, Giảng viên, search.
  - Table: Sinh viên, Doanh nghiệp / vị trí, Giảng viên (or the *Cần phân công giảng viên* flag), Ngày kết thúc dự kiến, Trạng thái plus the *Đã hết đợt* flag *(I4)*, `CompletionMini` with missing conditions *(I4, FR-62)*.
  - Row link: K-06.
- **"Needs attention" (Cần chú ý):** period ended and not *Hoàn thành*.

### K-06 Quản lý thực tập · `/dpv/thuc-tap/:id` · T3 (reference sketch: `.impeccable/mocks/decision/assigned.html`) · I2; rows I3–I4 · Must · FR-75, FR-32 (I2); FR-33 (S), FR-77 handling (I3); FR-59, FR-56 (S) (I4)
- **Main column:** the `DossierCover`, then `Tabs`: Tiến độ, Mốc công việc, Tài liệu và báo cáo, Đánh giá, Lịch sử thao tác (`AuditList`).
- **Rail:**
  - An attention `Notice`, when one applies.
  - The group "Thao tác của điều phối viên", made of `ActionRow`s, each expanding inline:
    - Giảng viên hướng dẫn: "Phân công" (I2), or "Đổi" once assigned (I3, S).
    - *(I4)* Ngày kết thúc dự kiến: "Đổi ngày" with a `DateField` and `ReasonField` (FR-59).
    - *(I4)* Trạng thái kết thúc đợt: "Điều chỉnh" with a `RadioGroup` (PA-07) and `ReasonField`.
    - *(I4, S)* Đánh giá doanh nghiệp / giảng viên: "Mở lại", only on Submitted evaluations before *Hoàn thành* (PA-22b), with a `ReasonField`.
  - *(I3)* Group "Yêu cầu hủy": an open request shows the reason, the date, and "Hủy thực tập theo yêu cầu" or "Từ chối yêu cầu" (with a required note, PA-27).
  - Last: "Hủy thực tập…" (danger). It opens a `ConfirmDialog` with a required reason: "Thực tập sẽ chuyển sang Đã hủy và không tính vào giới hạn một thực tập mỗi kỳ hay số chỗ của tin." (FR-32).
- **States:**
  - *Hoàn thành* or *Đã hủy*: the rail is read-only, with history only.
  - Each saved action appends to the `AuditList` with the actor and time (FR-69).

### K-07 Mẫu mốc công việc · `/dpv/mau-moc` · T2 with inline editing · I3 · **Should** · FR-36
- **Table:** Tiêu đề, Mô tả, Hạn (số ngày sau ngày bắt đầu). Actions: "Thêm mốc", plus Sửa and Xóa per row, inline.
- **Rules note:** "Thay đổi áp dụng cho thực tập được duyệt sau thời điểm lưu; không thay đổi mốc của thực tập đã có." See PA-33, pending team review.

### K-08 Quản lý kỳ thực tập · `/dpv/ky` · T2 + T4 · I2 · **Should** · FR-79
- **Table:** Tên kỳ, Thời gian, Thời gian nhận đơn, Trạng thái (*Đang mở* / *Đã đóng*), and the actions Sửa and Mở / Đóng kỳ.
- **Closing a term** asks for confirmation: "Kỳ đã đóng không nhận tin và đơn mới; dữ liệu vẫn xem được." (PA-19).
- **Form fields:** *Tên kỳ*, *Ngày bắt đầu*, *Ngày kết thúc*, *Ngày mở nhận đơn*, *Ngày đóng nhận đơn* (all required; start < end).
- **Closed terms** stay listed and readable.

---

## 8. Coverage check

| Group | Screens specified | Inventory count |
|---|---|---|
| Shared | X-01, X-02, X-03, X-04, X-05 | 5 ✅ |
| Student | S-01 … S-09 | 9 ✅ |
| Company | C-01 … C-05 | 5 ✅ |
| Lecturer | L-01 … L-04 | 4 ✅ |
| Coordinator | K-01 … K-08 | 8 ✅ |
| **Total** | **31** (27 Must, 4 Should: S-09, L-03, K-07, K-08) | 31 ✅ |

No additional screens are specified. Sub-routes (S-07's form, K-02's review view) are parts of their inventory screen, not new screens.

## 9. Design choices that rest on assumptions (team review)

| Choice | Rests on |
|---|---|
| The Student sees no scores before *Hoàn thành*; X-03 shows only the presence of each condition | PA-13 |
| Staff download documents and the final report from X-05 and X-03 | PA-11 |
| S-08 shows version metadata only | PA-12 |
| Reporting weeks are Monday–Sunday in `WeekSelect` | PA-17 |
| Re-applying is blocked after a withdrawal (S-05 dialog text) | PA-18 |
| A declined cancellation request needs a note | PA-27 |
| K-07 changes apply to future placements only | PA-33 |
| Evaluation criteria lists in C-05 and L-04 | Appendix A proposal (OI-4) |
| Labels for home-screen panels | DEC-07 working labels |
