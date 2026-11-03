# SIMS — Component Inventory

> Prompt 3 deliverable, 2026-11-03. Visual rules and tokens: [DESIGN.md](../DESIGN.md). Screen-by-screen use: [PAGE-LAYOUTS.md](PAGE-LAYOUTS.md).
> This is a **specification**, not code. Component names are proposed identifiers for the React implementation; the architecture (Prompt 4) may rename them, but must keep the anatomy and states.
> Every component must be keyboard-operable, have an accessible name, and expose its state in text (not colour alone). Every interactive component ships the states **default, hover, focus, pressed/active, disabled (with its reason), busy/loading, error** where they apply.

## 1. Terminology glossary (UI strings)

One Vietnamese term per concept, used identically on every screen, in messages and in pills. The English column is the SRS identifier, for traceability only, and is never shown in the UI.

| Concept (SRS) | UI term | Notes |
|---|---|---|
| Term | Kỳ thực tập | "Đang mở" / "Đã đóng" |
| Application window | Thời gian nhận đơn | "từ dd/MM đến dd/MM/yyyy" |
| Internship posting | Tin thực tập | |
| Posting Pending | Chờ duyệt | BA-01: never "Chờ xét duyệt" |
| Posting Published | Đã đăng | |
| Posting Rejected | Bị từ chối | Always with "Lý do: …" |
| Posting Closed | Đã đóng | |
| Application | Đơn ứng tuyển | |
| Application Pending | Chờ xét duyệt | BA-01 |
| Application Approved | Đã duyệt | |
| Application Rejected | Bị từ chối | With the decision note if one exists |
| Application Withdrawn | Đã rút | |
| Placement | Thực tập (an internship placement); the record is a "hồ sơ thực tập" | ID format `TT-yyyy-nnnn` (display only) |
| Placement Approved (not started) | Đã duyệt · chưa bắt đầu | Disambiguates it from the application status |
| Placement In progress | Đang thực tập | |
| Placement Completed | Hoàn thành | Set by the system only |
| Placement Cancelled | Đã hủy | With "Lý do: …", who and when |
| lecturer_needed | Cần phân công giảng viên | Flag |
| period_ended | Đã hết đợt | Flag. The override is shown as "(điều chỉnh bởi điều phối viên)" |
| Needs attention (period ended, not Completed) | Cần chú ý | Flag (FR-65) |
| Planned end date | Ngày kết thúc dự kiến | |
| Cancellation request | Yêu cầu hủy | "Đang mở" / "Đã xử lý" |
| Milestone | Mốc công việc | "Chưa hoàn thành" / "Đã hoàn thành"; "Quá hạn" flag |
| Milestone template | Mẫu mốc công việc | |
| Progress update | Báo cáo tiến độ | One per reporting week (PA-17) |
| Reporting week | Tuần báo cáo | "Tuần n · dd/MM – dd/MM" |
| Lecturer comment | Nhận xét của giảng viên | |
| Document | Tài liệu | |
| Final report | Báo cáo cuối kỳ | "Phiên bản n", "bản hiện hành" |
| Company evaluation | Đánh giá của doanh nghiệp | |
| Lecturer evaluation | Đánh giá của giảng viên | |
| Evaluation Draft | Bản nháp | "chưa tính vào hoàn thành" |
| Evaluation Submitted | Đã nộp | Read-only |
| Reopen evaluation | Mở lại đánh giá | |
| Completion conditions | Điều kiện hoàn thành | Four, in the fixed order of DESIGN.md |
| Lifecycle trace | Truy vết quá trình thực tập | |
| Result summary | Tổng hợp kết quả | Informational only (BR7) |
| Roles | Sinh viên · Doanh nghiệp · Giảng viên · Điều phối viên | |

Verbs on buttons name the action: *Ứng tuyển, Rút đơn, Duyệt, Từ chối, Đăng tin, Lưu nháp, Nộp đánh giá, Gửi báo cáo, Hủy thực tập, Đổi giảng viên, Đổi ngày, Điều chỉnh, Đóng tin, Mở lại, Thêm nhận xét, Tải lên, Tải xuống, Đăng nhập, Đăng xuất*. The words "OK", "Xác nhận" or "Gửi" are never used alone where a specific verb exists.

## 2. Shell and navigation

| Component | Anatomy | States and behaviour | Accessibility | Used in |
|---|---|---|---|---|
| `AppShell` | Frame card stock, `SideNav` (232px), one white `Sheet` inset 8px with a 16px radius | Renders only for an authenticated session. On 401 it routes to X-02 (session expired). | `<nav>` landmark plus a `<main>` holding the sheet; a skip link "Bỏ qua đến nội dung chính" | Every screen except X-01 and X-02 |
| `SideNav` | Mark and wordmark; role destinations (icon + label); a `UserBlock` at the foot | Items come from the role's nav map (PAGE-LAYOUTS §2). The active item has the cover-deep fill. A count badge appears only on queues. | `aria-current="page"` on the active item. The badge's accessible text is "3 tin chờ duyệt". | All roles |
| `NavCount` | An ink number on a white chip | Hidden when the count is 0. Counts come from the server; no count is invented. | Part of the link name | K-02, K-03 nav items |
| `UserBlock` | Full name (PA-16), role, "Đăng xuất" text button | Logout ends the session (FR-02) and returns to X-01 with "Bạn đã đăng xuất." | A real button | All roles |
| `Breadcrumb` | Parent links in muted text, then the current item | The current item matches the `h1` text | `<nav aria-label="Đường dẫn">`, `aria-current` | Every non-root screen |
| `PageHeader` | `h1` (title 24/32), an optional one-line muted subline about the data, actions on the right | At most one primary action. The subline states scope ("HK1 2026–2027 · 12 đơn chờ xét duyệt"). | One `h1` per screen | All |
| `Tabs` | Underline tabs on a full-width rule, with a 2px dossier-blue indicator | Each tab is a URL-addressable view. A count appears in the label when it is meaningful ("Tiến độ 12"). | `role="tablist"` with arrow-key navigation; or links with `aria-current` when tabs are routes | X-03, K-06, S-06, K-02, K-03, K-05, C-02 |

## 3. Dossier family (signature)

| Component | Anatomy | States and behaviour | Accessibility | Used in |
|---|---|---|---|---|
| `DossierCover` | Folder tab "Hồ sơ thực tập · TT-…", `h1` student name, identity line (MSSV · Lớp · Ngành), `FactsGrid` (3×2), `CompletionStrip` | **Role-scoped facts:** Company sees the limited set (FR-64). **Lecturer unassigned:** the Lecturer fact shows the flag *Cần phân công giảng viên*. **Cancelled:** a status *Đã hủy* plus a "Lý do: …, {người}, {ngày}" line, and the strip greyed with the label "Không áp dụng — thực tập đã hủy". **Completed:** status *Hoàn thành*, all four cells filled. | The tab is decorative text inside the cover's heading group. The cover is `<section aria-labelledby=h1>`. | S-06, K-06, X-03; compact header on S-07, S-08, X-05, L-03, L-04, C-05, S-09 |
| `CompletionStrip` | A white well; heading "Điều kiện hoàn thành" plus the count "n/4 đã có"; four `ConditionCell`s in fixed order | Recomputed from server state. It never shows "Completed" by itself, because completion is the system's decision (FR-60, DEC-09). | `role="list"`. Each cell is a `listitem` whose text includes the state ("Báo cáo cuối kỳ: đã có, phiên bản 2"). | Inside `DossierCover`; X-03; K-05 rows (compact) |
| `ConditionCell` | An 18px square, the label, and a 12px detail line | **met:** filled condition-met green `#247B50` (DEC-11). **missing:** hollow with a danger hatch. **pending-time:** "Chưa hết đợt (còn n ngày)", hollow with a muted stroke. **draft:** "Bản nháp, chưa tính", hollow with a hatch. | The state is in the text; the square is `aria-hidden` | Same |
| `CompletionMini` | Four 12px squares in a row | Same states, compact. The tooltip lists the four conditions, and a visible text alternative appears on focus. | `aria-label="3 trên 4 điều kiện hoàn thành"` | K-05, L-02, C-04 |
| `FactsGrid` | `<dl>` of muted 12px labels over 14/500 values | A missing value is an em dash. Long values wrap to two lines at most, then truncate with a `title` attribute. | Semantic `dl` | Cover, X-04, K-04, S-04 |

## 4. Data display

| Component | Anatomy | States and behaviour | Accessibility | Used in |
|---|---|---|---|---|
| `DataTable` | Header row of 12px muted sentence-case labels; 48px rows (64px for two lines); 1px rules; identity column widest; numbers right-aligned | **Sortable** columns show a glyph on the active column only. **Row as link:** the identity cell is the link, and the row shows a raised hover. **Row action:** one trailing column, only when most rows have the action. **Loading:** skeleton rows at their real pitch. **Empty:** one sentence spanning all columns, plus the next step. **Error:** a `BlockError` in place of the body. **Filtered to empty:** "Không có kết quả phù hợp với bộ lọc." plus "Xóa bộ lọc". | `<table>` with `<th scope>`; `aria-sort`; a caption that is visually hidden but read | K-02, K-03, K-05, C-02, C-04, L-02, S-05, K-07, K-08, S-07, S-08 |
| `FilterBar` | One row: search (280×36), selects (Kỳ thực tập, Trạng thái, Tin thực tập …), "Xóa bộ lọc", and the result count on the right ("28 đơn") | Filters are reflected in the URL query. The count is computed from the current view. The term filter defaults to the Open term(s) (FR-80), and earlier terms stay selectable for staff roles. | Each control is labelled; the count is in an `aria-live="polite"` region | K-02, K-03, K-05, L-02 (Should FR-74), S-03 (Should FR-17) |
| `LoadMore` | "Hiển thị 1–50 / 128" plus a "Tải thêm" button | Only on full lists. Overview lists are capped with "Xem tất cả". | A button; the new rows receive focus | Long lists |
| `StatusPill` | Tone background, glyph and Vietnamese word | Tone per DESIGN.md. One per row. Never squeezed. | The text is the state; the glyph is `aria-hidden` | Everywhere |
| `FlagChip` | Same anatomy as the pill, with flag tones | *Cần phân công giảng viên*, *Đã hết đợt*, *Cần chú ý*, *Quá hạn* | Same | K-05, K-06, L-02, S-06, S-01 |
| `CountGroup` | One bordered panel split by 1px dividers into 2–5 cells: a label (14 muted) over a figure (20/500), each cell a link to its filtered list | Real zeros are shown as "0". **Loading:** a grey bar at the figure's size. **Error:** inside the panel, with "Thử lại". | Each cell is a link with the name "Tin chờ duyệt: 3" | S-01, C-01, L-01, K-01 (DEC-07 panels) |
| `KeyValueWell` | A raised well with 32px rows (label on the left, value on the right) | Read-only values | `dl` | K-06 rail, X-04, S-09 |
| `LifecycleTrace` | A vertical sequence of steps: Sinh viên → Đơn ứng tuyển → Thực tập đã duyệt → Tiến độ → Báo cáo → Đánh giá DN → Đánh giá GV → Hoàn thành. Each step shows its status, date and actor. | Steps not yet reached are muted with "Chưa đến bước này". **Company:** only the placement summary and its own evaluation (FR-64). **Student:** scores hidden until *Hoàn thành* (PA-13). | An ordered list (`<ol>`), because the sequence carries meaning | X-03 |
| `AuditList` | Rows "{hành động} · {người} · {dd/MM/yyyy HH:mm}" with the reason or note on a second line | Read-only. Newest first. Coverage per FR-69 (PA-14). | A list | K-06 "Lịch sử thao tác", X-03 |
| `CommentThread` | Comments (author full name, date-time, text), oldest first, then the composer (Lecturer only) | The composer exists only for the assigned Lecturer (FR-43). Empty: "Chưa có nhận xét." Posting adds the comment in place and shows a confirmation. | The composer is a labelled textarea; the new comment is announced politely | X-05 |
| `MilestoneList` | Rows: title, due date, status pill or *Quá hạn* flag, evidence (text or file link), action | **Student:** "Đánh dấu hoàn thành" opens an inline evidence form; it is blocked with a reason when no Lecturer is assigned (FR-76). **Lecturer** (L-03): edit and remove only on open milestones (PA-29). Completed milestones are read-only. | Each row is a list item; the action names the milestone ("Đánh dấu hoàn thành: Báo cáo giữa kỳ") | S-06, L-03, X-03 |
| `VersionList` | Final-report submission history: "Phiên bản n · dd/MM/yyyy HH:mm", with a "bản hiện hành" marker | **Student:** metadata only (PA-12). Downloading earlier versions is FR-49 (Could) and is not built unless approved. | A list | S-08 |
| `ScoreSummary` | Per-criterion score rows, the Company mean, the Lecturer mean (2 decimals), and the overall result rounded to 0,5 with its formula in words | Shown only for *Hoàn thành* placements to Students (FR-57, PA-13). Carries the label "Kết quả chỉ mang tính tham khảo, không quyết định hoàn thành". Criteria and weights follow OI-4 (proposal). | A table | X-03, S-09 |

## 5. Forms and input

| Component | Anatomy | States and behaviour | Accessibility | Used in |
|---|---|---|---|---|
| `FormSection` | A panel with a section heading, fields in one 720px column, and the section's Save at the bottom right | One save model per view. Unsaved changes trigger a "Bạn có thay đổi chưa lưu" prompt when the user navigates away. | `fieldset` and `legend` | S-02, C-03, S-07, C-05, L-04, K-07, K-08 |
| `TextField` / `TextArea` | Label above, help line, a 40px field (textarea min 96px, auto-grow), error line | **Required:** "(bắt buộc)" in the label. **Invalid:** a 2px danger edge plus an error message. Validation runs on blur and on submit; the server is authoritative (FR-66), and its errors map to fields. | `aria-describedby` points to the help and error lines; `aria-invalid` | All forms |
| `Select` | A native `<select>` styled to the field tokens | Same as fields | Native | Filters, C-03, K-04, K-06 |
| `DateField` | A field accepting `dd/MM/yyyy`, with a calendar button | Parses common inputs (`3/8/2026`, `03-08-2026`) and displays `03/08/2026`. Range rules are shown as help text (FR-10: deadline ≤ start < end). | The calendar dialog is keyboard-operable; the field stays typable | C-03, K-06, K-08 |
| `ScoreField` | A 96px numeric field with the suffix "/10" | Accepts `8,5` or `8.5`, keeps one decimal, 0–10 (PA-05). Out of range: "Điểm phải từ 0 đến 10." | `inputmode="decimal"`; the label is the criterion name | C-05, L-04 |
| `FileField` | "Chọn tệp" button plus the constraint line **"PDF hoặc DOCX, tối đa 10 MB"** beside it, then a list of chosen files (name, size, remove) and a per-file progress bar while uploading | Wrong type: "Chỉ chấp nhận tệp PDF hoặc DOCX." Too large: "Tệp vượt quá 10 MB (hiện 12,4 MB)." The server re-validates (FR-44, NFR-05). | The constraint is linked by `aria-describedby`; progress uses `role="progressbar"` | S-07, S-08, S-06 (evidence) |
| `WeekSelect` | A select of reporting weeks, "Tuần n · dd/MM – dd/MM/yyyy" | Only weeks allowed by PA-17 are listed. A week that already has an update shows "đã có báo cáo — sửa". | Native select | S-07 |
| `RadioGroup` | Vertical options with descriptions | Used for the period-ended override: "Theo ngày dự kiến (không điều chỉnh)" / "Đã kết thúc" / "Chưa kết thúc" (PA-07) | `fieldset` + `legend` | K-06 |
| `ReasonField` | A required textarea titled "Lý do (bắt buộc)" | It blocks the submit while empty, with the message "Vui lòng nhập lý do." | Same as `TextArea` | Reject posting, cancel placement, period override, planned-date change, reopen evaluation, decline cancellation request (PA-27) |
| `ErrorSummary` | A box at the top of the form: "Chưa lưu được. Vui lòng sửa n lỗi:" followed by links to each field | Appears on a failed submit and receives focus | `role="alert"`; the links move focus to the fields | All forms |

## 6. Actions and decisions

| Component | Anatomy | States and behaviour | Accessibility | Used in |
|---|---|---|---|---|
| `Button` | Primary, secondary, tertiary or danger (DESIGN.md) | **Disabled:** a readable label with the reason as a meta line beside it ("Chưa có giảng viên hướng dẫn"). **Busy:** keeps its width and shows "Đang …". | Native `<button>`; a disabled button still exposes its reason through `aria-describedby` | All |
| `ActionRow` | In the action rail: a label and a current value (with a muted subline), and a secondary button on the right | Clicking the button expands an inline form **in place** (for example Đổi ngày: `DateField` + `ReasonField` + "Lưu" / "Hủy bỏ"). After saving, the row shows the new value plus "Đã lưu · {người} · {giờ}". Blocked rows show the reason. | The expanded region is linked by `aria-expanded` / `aria-controls` | K-06, S-06 |
| `ConfirmDialog` | A `<dialog>`: title naming the action **and the object** ("Hủy thực tập của Trần Thị Bảo Ngọc?"), a consequence sentence, an optional `ReasonField`, then the cancel and confirm buttons (confirm last; danger style for destructive actions) | Used **only** for locking, irreversible or consequential actions: approve and reject (K-04), reject a posting (K-02), cancel a placement, submit an evaluation (it becomes read-only), withdraw an application, close a posting or term, reopen an evaluation, apply (S-04 confirmation, per the inventory). Escape cancels. The server's refusal message shows inside the dialog. | Focus is trapped; it returns to the trigger on close; `aria-labelledby` and `aria-describedby` | K-02, K-04, K-06, S-04, S-05, C-02, C-05, L-04, K-08 |
| `QueueNext` | After a decision in K-02 or K-04: a notice "Đã duyệt đơn của …" and the next Pending item loaded, with "Còn n đơn chờ xét duyệt" and a link "Về danh sách" | When the queue is empty: "Đã xử lý hết đơn chờ xét duyệt." plus a link back | The notice is `role="status"`; focus moves to the new item's `h1` | K-02, K-04 |

## 7. Feedback and system states

| Component | Anatomy | When | Accessibility |
|---|---|---|---|
| `Notice` | A sheet-width bar under the `PageHeader`: icon, one sentence, an optional link, and dismiss. Tones: success (done), info (active), warning (waiting), error (negative). | Confirmation after save, submit, approve or reject (FR-68), for example "Đã nộp báo cáo tiến độ tuần 13." It persists until dismissed or the user navigates away. No toasts. | `role="status"`; `role="alert"` for errors |
| `RefusalMessage` | Inline, beside the blocked action or inside the dialog: a hatch glyph plus a sentence naming the rule and the recovery | Server refusals: BR2 ("Sinh viên đã có một thực tập còn hiệu lực trong kỳ HK1 2026–2027. Không thể duyệt thêm đơn này."), slots full (FR-28), deadline passed (FR-21), posting not published (FR-20), no Lecturer (FR-76), duplicate application (FR-19) | `role="alert"` |
| `Skeleton` | Flat grey bars (`#E8EDF3`) at each value's real size; labels and headers render immediately; no shimmer | Initial load of any block. A refresh keeps the old values. | `aria-busy="true"` on the block |
| `EmptyState` | The frame and heading stay; one sentence plus the next action, for example "Chưa có tin thực tập nào. **Tạo tin thực tập**" | Each list and block | Plain text |
| `BlockError` | Inside the failed block: "Không tải được danh sách đơn. Lần cập nhật gần nhất 09:14." plus "Thử lại" | Network or server failure of one block | `role="alert"` |
| `ReadOnlyBanner` | Muted text above a locked form: "Đã nộp lúc 30/10/2026 14:05 · chỉ xem" | Submitted evaluations, a Completed placement's final report, Closed terms | Plain text |
| `ErrorPage` | Inside the shell when authenticated (otherwise standalone): `h1`, one sentence, and one way out | X-02 variants: *Không có quyền truy cập* (403), *Phiên đăng nhập đã hết hạn* (401, link to log in), *Không tìm thấy trang* (404), *Đã xảy ra lỗi* (500, "Thử lại") | One `h1`; the link is focused |

## 8. What is deliberately not in the inventory

These are excluded by SRS 2.3 and inventory §4, and must not be added without approval:
- charts and chart components;
- a notification centre or toasts used as notifications;
- a language switch;
- export buttons;
- a registration form or a password-change form;
- an admin or user-management UI;
- a CSV import UI;
- progress-percentage bars;
- an attendance UI;
- a mobile navigation pattern (beyond not breaking at narrow widths).
