# SIMS — Screen Inventory

> Source: SIMS-UI-Screen-Inventory v0.3 (draft). Names and Vietnamese labels are preserved. One screen per inventory item. Priorities and increments are source values.

## Summary
- 31 screens: 5 Shared, 9 Student, 5 Company, 4 Lecturer, 8 Coordinator.
- Inventory priority: 27 Must, 4 Should.
- Implement Must screens first, ordered by increment I1 → I4.
- User-visible interface is Vietnamese. English names below are identifiers/reference names only.

## Delivery decisions (not part of the source inventory)
- **DEC-06:** A screen is first built in the increment listed below. Mapped FRs with a later SRS increment are added in their own increment, without placeholder controls.
- **DEC-07:** For the home screens S-01, C-01, L-01 and K-01, the Must core is the landing page, navigation and FR-68 feedback. The summary panels are Should and are added as their data becomes available.
- The schedule is in `docs/REQUIREMENT_COVERAGE_BASELINE.md` §2a, and the rationale in `docs/DECISION_LOG.md`.

## Screens
| ID | Screen | Vietnamese title | Roles | Purpose | Requirements | Increment | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| X-01 | Login | Đăng nhập | All | Email and password form; Vietnamese error message for wrong credentials; logout is a menu action. | FR-01, FR-02 | I1 | Must |
| X-02 | Access Denied / Error | Không có quyền truy cập / Lỗi | All | Message page for forbidden access, expired session and unknown pages. | FR-04 | I1 | Must |
| X-03 | Internship Trace | Truy vết quá trình thực tập | Student, Lecturer, Coordinator (Company: limited) | Lifecycle chain of a placement, the four completion conditions, result summary (Appendix A). | FR-64, FR-62, FR-63 | I4 | Must |
| X-04 | Student Profile (read-only) | Hồ sơ sinh viên | Lecturer, Coordinator | Read-only view of a Student's profile; embedded in the application decision. | FR-08 | I2 | Must |
| X-05 | Progress Update Detail and Comments | Chi tiết báo cáo tiến độ và nhận xét | Student, Lecturer, Coordinator | Update fields, attachments, Lecturer comment thread; Lecturer adds comments. | FR-42, FR-43, FR-46 | I3 | Must |
| S-01 | Student Home | Trang chủ sinh viên | Student | Summary: applications and their status, placement status, next milestone, shortcuts. | FR-22, FR-68 | I1 | Must |
| S-02 | My Profile | Hồ sơ của tôi | Student | View and edit the own profile (fields of Section 3). | FR-05 | I1 | Must |
| S-03 | Browse Postings | Danh sách tin thực tập | Student | List of Published postings; keyword/company/work-mode filter (Should). | FR-16, FR-17 | I2 | Must |
| S-04 | Posting Detail and Apply | Chi tiết tin và ứng tuyển | Student | Posting detail; Apply button with confirmation and validation messages. | FR-18, FR-16 | I2 | Must |
| S-05 | My Applications | Đơn ứng tuyển của tôi | Student | Applications with status (Pending, Approved, Rejected, Withdrawn), decision date and note; withdraw a Pending application (Should). | FR-22, FR-23 | I2 | Must |
| S-06 | My Internship | Kỳ thực tập của tôi | Student | Placement overview (company, Lecturer, dates, status), milestone list with mark-complete and evidence; request cancellation (Should); message when no Lecturer is assigned yet. | FR-38, FR-39, FR-77 | I3 | Must |
| S-07 | Progress Updates | Báo cáo tiến độ | Student | List of own updates and the new/edit update form with attachments. | FR-40, FR-41, FR-42 | I3 | Must |
| S-08 | Documents and Final Report | Tài liệu và báo cáo cuối kỳ | Student | Upload related documents; submit or resubmit the final report; version list. | FR-45, FR-47, FR-48, FR-49 | I3 | Must |
| S-09 | My Result | Kết quả thực tập | Student | Both evaluations and the result summary after completion. | FR-57 | I4 | Should |
| C-01 | Company Home | Trang chủ doanh nghiệp | Company | Summary: postings by status, interns, evaluations still to submit. | FR-68 | I1 | Must |
| C-02 | My Postings | Tin thực tập của tôi | Company | List of the company's postings with status and rejection reason; close a posting (Should). | FR-11, FR-15 | I1 | Must |
| C-03 | Posting Form | Tạo/sửa tin thực tập | Company | Create or edit a posting (fields of Section 3). | FR-09, FR-14 | I1 | Must |
| C-04 | Interns at My Company | Sinh viên thực tập tại công ty | Company | Placements approved at the company's postings; link to the evaluation form. | FR-52 | I2 | Must |
| C-05 | Company Evaluation Form | Đánh giá của doanh nghiệp | Company | Score per criterion, comments; Save draft and Submit; read-only after submission. | FR-50, FR-51 | I4 | Must |
| L-01 | Lecturer Home | Trang chủ giảng viên | Lecturer | Summary of assigned students, updates awaiting comments, evaluations still to submit. | FR-68 | I1 | Must |
| L-02 | My Students | Sinh viên hướng dẫn | Lecturer | Assigned placements with status and completion conditions; links to trace and updates. | FR-54, FR-74 | I2 | Must |
| L-03 | Milestone Management | Quản lý mốc công việc | Lecturer | Add, edit, remove milestones of an assigned placement. | FR-37 | I3 | Should |
| L-04 | Lecturer Evaluation Form | Đánh giá của giảng viên | Lecturer | Score per criterion, comments; Save draft and Submit; read-only after submission. | FR-53 | I4 | Must |
| K-01 | Coordinator Home / Overview | Trang chủ điều phối viên | Coordinator | Counts of pending postings and applications; placements needing attention (Should). | FR-65 | I1 | Must |
| K-02 | Postings Review | Duyệt tin thực tập | Coordinator | Postings by status and term; confirm or reject with reason; close a posting. | FR-12 | I1 | Must |
| K-03 | Applications List | Danh sách đơn ứng tuyển | Coordinator | Applications filtered by status, posting, student and term. | FR-24, FR-80 | I2 | Must |
| K-04 | Application Decision | Xét duyệt đơn ứng tuyển | Coordinator | Student profile and posting; approve (choose a Lecturer now or later) or reject (note); shows BR2 refusal message. | FR-25, FR-26 | I2 | Must |
| K-05 | Placements List | Danh sách thực tập | Coordinator | Placements with status, period-ended flag, missing completion conditions, "Lecturer needed" flag; filter by term and for attention. | FR-62, FR-80 | I2 | Must |
| K-06 | Placement Management | Quản lý thực tập | Coordinator | Assign or change the Lecturer; change planned end date; confirm/adjust period-ended status; cancel a placement (with reason) and handle cancellation requests; reopen an evaluation (Should items marked). | FR-59, FR-32, FR-75, FR-33, FR-56 | I2 | Must |
| K-07 | Milestone Template | Mẫu mốc công việc | Coordinator | Edit the standard milestone template. | FR-36 | I3 | Should |
| K-08 | Term Management | Quản lý kỳ thực tập | Coordinator | Create and edit terms, set the application window, open or close a term. | FR-79 | I2 | Should |

## Role navigation (source)
- **Student**: S-01 Home → S-03 Browse Postings → S-04 Detail and Apply → S-05 My Applications → S-06 My Internship → S-07 Progress Updates → X-05 → S-08 Documents and Final Report → S-09 My Result → S-02 My Profile → X-03 Trace → Logout.
- **Company**: C-01 Home → C-02 My Postings → C-03 Posting Form → C-04 Interns → C-05 Evaluation Form → Logout.
- **Lecturer**: L-01 Home → L-02 My Students → X-03 Trace, X-04 Profile, X-05 Updates, L-03 Milestones, L-04 Evaluation → Logout.
- **Coordinator**: K-01 Overview → K-02 Postings Review → K-03 Applications → K-04 Decision (X-04 Profile) → K-05 Placements → K-06 Management, X-03 Trace → K-07 Milestone Template → K-08 Term Management → Logout.

## Not built / excluded screens (source)
| Item | Reason |
| --- | --- |
| Notification screen | No screen; simulated email is COULD-01 (decision 1). |
| CSV import screen | Not built; seed script instead (COULD-02, decision 2). |
| User administration / registration | Accounts come from seed data (A19); no self-registration or user-management screen. |
| Change/reset password | Not built; passwords are set by the seed script. |
| Dashboard charts, attendance, percentage progress | Not built (COULD-03; E6, E7). |
| Language switch or bilingual UI | Not built; the whole UI is Vietnamese (Q15, A23, E12). |
| Transfer of an internship between terms | Not built (Q14, E11). |
| Excel/PDF export of lists or results | Not built; excluded by the Finance and Stakeholder analysis (team decision, 2026-10-18). |
| One-time email link for Company evaluation | Not built; Company users log in (team decision, 2026-10-18). |
| System administrator role, access log of reads, backup tooling | Not built; no admin role (A7). HTTPS and backup are deployment recommendations only. |

## Requirements without their own screen
These requirements are handled by server rules, seed data, or cross-screen behavior rather than a dedicated page. Do not invent additional screens solely for these items.
| Requirement ID | Requirement summary | Handled by (inventory) |
| --- | --- | --- |
| FR-02 | The system shall end the session on logout and shall refuse every screen and API call with… | server rule / seed / not built |
| FR-03 | The system shall enforce the role permissions of Section 5.2 on the server for every API c… | server rule / seed / not built |
| FR-06 | The system shall validate the profile: mandatory fields present, email format valid, stude… | server rule / seed / not built |
| FR-07 | Profile data shall persist after logout and login. | server rule / seed / not built |
| FR-10 | The system shall validate a posting: mandatory fields present; slots at least 1; applicati… | server rule / seed / not built |
| FR-13 | Only Published postings shall be visible to Students. | server rule / seed / not built |
| FR-19 | A Student shall be able to hold several applications in the same term, but at most one app… | server rule / seed / not built |
| FR-20 | The system shall refuse an application to a posting that is not Published. | server rule / seed / not built |
| FR-21 | The system shall refuse an application after the application deadline of the posting or wh… | server rule / seed / not built |
| FR-27 | The system shall refuse to approve an application when the student already has a valid (no… | server rule / seed / not built |
| FR-28 | The system shall refuse an approval when the number of non-cancelled placements of the pos… | server rule / seed / not built |
| FR-29 | Only the Coordinator shall approve or reject; a Student shall never change the status of a… | server rule / seed / not built |
| FR-30 | The system shall record decision date and decision note, and the deciding user, for each a… | server rule / seed / not built |
| FR-31 | A Lecturer shall list only the placements assigned to him/her; a Company user only the pla… | server rule / seed / not built |
| FR-34 | The system shall hold a standard milestone template (title, description, due-date offset i… | server rule / seed / not built |
| FR-35 | When a placement is created, the system shall copy the template milestones to it and compu… | server rule / seed / not built |
| FR-44 | The system shall accept attachments only as PDF or DOCX up to 10 MB per file and shall rej… | server rule / seed / not built |
| FR-55 | An evaluation shall show its status (Draft or Submitted) and submission date; a Draft is n… | server rule / seed / not built |
| FR-58 | The system shall treat the placement period as ended when its planned end date has been re… | server rule / seed / not built |
| FR-60 | The system shall set a placement to Completed only when (a) the period has ended, (b) a cu… | server rule / seed / not built |
| FR-61 | The completion rule shall not depend on any minimum score or pass/fail result (BR7). | server rule / seed / not built |
| FR-66 | The system shall validate all mandatory input on the server and show a meaningful Vietname… | server rule / seed / not built |
| FR-67 | The system shall store all records in the database so that they persist across sessions an… | server rule / seed / not built |
| FR-69 | The system shall record the acting user and time for approvals, rejections, overrides, reo… | server rule / seed / not built |
| FR-70 | A seed script shall create repeatable demo and test data: one Open term and one Closed ter… | server rule / seed / not built |
| FR-71 | The system shall send simulated email notifications for key events (A13). | server rule / seed / not built |
| FR-72 | The Coordinator shall import users or students from a CSV file through a screen. | server rule / seed / not built |
| FR-73 | The system shall show dashboard charts and overdue alerts. | server rule / seed / not built |
| FR-76 | The system shall refuse progress updates and milestone completion for a placement that has… | server rule / seed / not built |
| FR-78 | Every posting belongs to a term and every placement takes the term of its posting; the rul… | server rule / seed / not built |

## Screen coverage
The original inventory contains a complete FR-to-screen mapping in its Section 6. Preserve that mapping when adding implementation traceability. Do not treat a requirement marked `none` as out of scope; it may still require service/business logic.
