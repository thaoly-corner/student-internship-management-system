# SIMS — Requirement Coverage Baseline

> Phase 0 / Prompt 1 deliverable. Baseline date: 2026-11-03, at commit `56323cd`.
> This is the starting point of the coverage checklist that CLAUDE.md rule 10 requires. Update it after every module.
> Tables were generated from the original `source/SIMS-SRS.docx` (§6, §7, §9) and `source/SIMS-UI-Screen-Inventory.docx` (§2, §6). FR text is abridged; the SRS remains authoritative.

## Status legend

| Status | Meaning |
|---|---|
| Not started | Nothing exists in the repository. |
| Partial | Some of the workflow, state, validation, permission or feedback exists. The notes must say what is missing. |
| Done (mock) | *Not used.* Delivery is full stack (DEC-01). The status is kept only so that any temporary stub can be reported honestly. |
| Done | Works end-to-end on React + Spring Boot + PostgreSQL, with test evidence linked. |
| Excluded / Not planned | Out of scope per source (inventory §4, SRS 2.3) unless you approve otherwise. |

Per CLAUDE.md's completion standard, a screen that renders is not "Done". Its workflow, state changes, validation, permissions, feedback and edge cases must work, and test evidence must be linked.

## 1. Current coverage totals (2026-11-06)

| | Total | Not started | Partial | Done (mock) | Done | Excluded / Not planned |
|---|---|---|---|---|---|---|
| FR — Must | 57 | 23 | 7 | 0 | 27 | 0 |
| FR — Should | 19 | 9 | 2 | 0 | 8 | 0 |
| FR — Could | 4 | 1 (FR-49) | 0 | 0 | 0 | 3 (FR-71, FR-72, FR-73) |
| Screens — Must | 27 | 7 | 4 | 0 | 16 | 0 |
| Screens — Should | 4 | 3 | 0 | 0 | 1 | 0 |
| NFR | 12 | 4 | 6 (NFR-01, NFR-03, NFR-07, NFR-08, NFR-10, NFR-12) | 0 | 2 (NFR-04, NFR-09) | 0 |

The repository contains only a React placeholder page and an empty Spring Boot application (see audit §1). FR-71 is Could with no planned screen, and FR-72 and FR-73 are listed as "not built" in inventory §4. Their status was taken from the source, not decided here.

## 2. Screens (31) — ordered Must first, then by increment

Build order for Must screens: I1 (10) → I2 (10) → I3 (4) → I4 (3). The increment mismatches inside screens are tracked as OQ-10.

| ID | Screen | Tiêu đề (UI) | Roles | FRs | Incr. | Priority | Status |
|---|---|---|---|---|---|---|---|
| C-01 | Company Home | Trang chủ doanh nghiệp | Company | FR-68 | I1 | Must | Done for I2 (M06 posting panels and M09 company-placement count; evaluations panel in M16) |
| C-02 | My Postings | Tin thực tập của tôi | Company | FR-11, FR-15 | I1 | Must | Done (M05 own posting list; M10 close Published postings) |
| C-03 | Posting Form | Tạo/sửa tin thực tập | Company | FR-09, FR-14 | I1 | Must | Done (M05 create/edit form; M10 closed-term intake serialization) |
| K-01 | Coordinator Home / Overview | Trang chủ điều phối viên | Coordinator | FR-65 | I1 | Must | Done for I3 (Pending postings/applications, Lecturer-needed and M14 open cancellation requests; attention in M17) |
| K-02 | Postings Review | Duyệt tin thực tập | Coordinator | FR-12 | I1 | Must | Done (M05 review; M10 closing, historical term filter and pagination) |
| L-01 | Lecturer Home | Trang chủ giảng viên | Lecturer | FR-68 | I1 | Must | Done for I3 (M09 assigned-placement count; M13 "Báo cáo chờ nhận xét" panel; evaluations panel in I4) |
| S-01 | Student Home | Trang chủ sinh viên | Student | FR-22, FR-68 | I1 | Must | Done for I3 milestones (M07 applications, M09 placement panel, M12 next-milestone panel) |
| S-02 | My Profile | Hồ sơ của tôi | Student | FR-05 | I1 | Must | Done (M04) |
| X-01 | Login | Đăng nhập | All | FR-01, FR-02 | I1 | Must | Done (M02) |
| X-02 | Access Denied / Error | Không có quyền truy cập / Lỗi | All | FR-04 | I1 | Must | Done (M02) |
| C-04 | Interns at My Company | Sinh viên thực tập tại công ty | Company | FR-52 | I2 | Must | Partial (M09 I2 scoped company-placement list Done; FR-52 evaluation action in M16, X-03 in M18) |
| K-03 | Applications List | Danh sách đơn ứng tuyển | Coordinator | FR-24, FR-80 | I2 | Must | Done (M08) |
| K-04 | Application Decision | Xét duyệt đơn ứng tuyển | Coordinator | FR-25, FR-26 | I2 | Must | Done (M08) |
| K-05 | Placements List | Danh sách thực tập | Coordinator | FR-62, FR-80 | I2 | Must | Partial (M09 I2 list, filters and Lecturer-needed flag Done; completion/attention columns in M17) |
| K-06 | Placement Management | Quản lý thực tập | Coordinator | FR-59, FR-32, FR-75, FR-33, FR-56 | I2 | Must | Done for I3 (M09 dossier, assign/cancel, audit; M13 read-only tabs; M14 change Lecturer and cancellation requests; I4 rows later) |
| L-02 | My Students | Sinh viên hướng dẫn | Lecturer | FR-54, FR-74 | I2 | Must | Done for I3 (M09 scoped list and X-04 link; M12 Mốc công việc link; M13 awaiting column and Báo cáo link; M14 filters/sort and overdue flag; evaluation in I4) |
| S-03 | Browse Postings | Danh sách tin thực tập | Student | FR-16, FR-17 | I2 | Must | Done (M07) |
| S-04 | Posting Detail and Apply | Chi tiết tin và ứng tuyển | Student | FR-18, FR-16 | I2 | Must | Done (M07) |
| S-05 | My Applications | Đơn ứng tuyển của tôi | Student | FR-22, FR-23 | I2 | Must | Done (M07) |
| X-04 | Student Profile (read-only) | Hồ sơ sinh viên | Lecturer, Coordinator | FR-08 | I2 | Must | Done (M08) |
| S-06 | My Internship | Kỳ thực tập của tôi | Student | FR-38, FR-39, FR-77 | I3 | Must | Done (M12 cover, milestones, completion and BR8 notice; M13 progress tab and this-week status; M14 cancellation request) |
| S-07 | Progress Updates | Báo cáo tiến độ | Student | FR-40, FR-41, FR-42 | I3 | Must | Done (M13) |
| S-08 | Documents and Final Report | Tài liệu và báo cáo cuối kỳ | Student | FR-45, FR-47, FR-48, FR-49 | I3 | Must | Partial (M11 "Tài liệu liên quan" Done; final report is I4/M15) |
| X-05 | Progress Update Detail and Comments | Chi tiết báo cáo tiến độ và nhận xét | Student, Lecturer, Coordinator | FR-42, FR-43, FR-46 | I3 | Must | Done for I3 (M13; current final report in the rail joins with M15) |
| C-05 | Company Evaluation Form | Đánh giá của doanh nghiệp | Company | FR-50, FR-51 | I4 | Must | Not started |
| L-04 | Lecturer Evaluation Form | Đánh giá của giảng viên | Lecturer | FR-53 | I4 | Must | Not started |
| X-03 | Internship Trace | Truy vết quá trình thực tập | Student, Lecturer, Coordinator (Company: limited) | FR-64, FR-62, FR-63 | I4 | Must | Not started |
| K-08 | Term Management | Quản lý kỳ thực tập | Coordinator | FR-79 | I2 | Should | Done (M10 term CRUD/status and historical lookup) |
| K-07 | Milestone Template | Mẫu mốc công việc | Coordinator | FR-36 | I3 | Should | Done (M12) |
| L-03 | Milestone Management | Quản lý mốc công việc | Lecturer | FR-37 | I3 | Should | Done (M12) |
| S-09 | My Result | Kết quả thực tập | Student | FR-57 | I4 | Should | Not started |

## 2a. Increment delivery schedule (DEC-06 / DEC-07)

The rules are in [DECISION_LOG.md](DECISION_LOG.md):
- A screen is first built in its inventory increment, with every mapped FR whose increment is ≤ that increment.
- Each later FR is added in its own SRS increment.
- No placeholder controls are added.
- (S), (C) mark Should and Could FRs. Every other FR is Must. "Panel" means a home-screen summary panel under DEC-07.

| Screen | Built in | I1 | I2 | I3 | I4 | Must-complete in |
|---|---|---|---|---|---|---|
| X-01 | I1 | FR-01, FR-02 | | | | I1 |
| X-02 | I1 | FR-04 | | | | I1 |
| S-01 | I1 | Landing, navigation, FR-68 (S) | FR-22 applications panel; placement-status panel | Next-milestone panel | | I2 |
| S-02 | I1 | FR-05 (+FR-06, FR-07) | | | | I1 |
| C-01 | I1 | Landing, navigation, FR-68 (S); postings-by-status panel | Interns panel | | Evaluations-to-submit panel | I1 (core) |
| C-02 | I1 | FR-11 | FR-15 (S) close | | | I1 |
| C-03 | I1 | FR-09, FR-14 (S) (+FR-10) | | | | I1 |
| L-01 | I1 | Landing, navigation, FR-68 (S) | Assigned-students panel | Updates-awaiting-comments panel | Evaluations-to-submit panel | I1 (core) |
| K-01 | I1 | Landing, navigation; FR-65 (S) pending-postings count | FR-65 pending applications, "Lecturer needed" | FR-65 open cancellation requests | FR-65 needs-attention (FR-65 complete) | I1 (core) |
| K-02 | I1 | FR-12 | FR-15 (S) close | | | I1 |
| X-04 | I2 | | FR-08 | | | I2 |
| S-03 | I2 | | FR-16, FR-17 (S) | | | I2 |
| S-04 | I2 | | FR-18, FR-16 (+FR-19, FR-20, FR-21 (S)) | | | I2 |
| S-05 | I2 | | FR-22, FR-23 (S) | | | I2 |
| C-04 | I2 | | List scoped by FR-31 | | FR-52 evaluation link | I4 |
| L-02 | I2 | | List scoped by FR-31; link to X-04 | FR-74 (S) filter/sort; link to X-05 | FR-54; completion conditions (FR-62); link to X-03 | I4 |
| K-03 | I2 | | FR-24, FR-80 (S) | | | I2 |
| K-04 | I2 | | FR-25, FR-26 (+FR-27, FR-28 (S), FR-29, FR-30) | | | I2 |
| K-05 | I2 | | Status, "Lecturer needed" flag (FR-75), FR-80 (S) term filter | | Period-ended flag (FR-58), missing conditions (FR-62), attention filter | I4 |
| K-06 | I2 | | FR-75 assign Lecturer, FR-32 cancel | FR-33 (S) change Lecturer; handle cancellation requests (FR-77) | FR-59 planned end date / period override, FR-56 (S) reopen | I4 |
| K-08 (Should) | I2 | | FR-79 (S) | | | — |
| X-05 | I3 | | | FR-42, FR-43, FR-46 | | I3 |
| S-06 | I3 | | | FR-38, FR-39 (S), FR-77 (S) (+FR-76) | | I3 |
| S-07 | I3 | | | FR-40, FR-41 (S), FR-42 (+FR-76) | | I3 |
| S-08 | I3 | | | FR-45 (+FR-44) | FR-47, FR-48, FR-49 (C, needs confirmation, OQ-12) | I4 |
| L-03 (Should) | I3 | | | FR-37 (S) | | — |
| K-07 (Should) | I3 | | | FR-36 (S) | | — |
| X-03 | I4 | | | | FR-64, FR-62, FR-63 | I4 |
| C-05 | I4 | | | | FR-50, FR-51 | I4 |
| L-04 | I4 | | | | FR-53 | I4 |
| S-09 (Should) | I4 | | | | FR-57 (S) | — |

Non-screen FRs by increment (inventory §5, SRS increments):
- **I1:** FR-03, FR-06, FR-07, FR-10, FR-13, FR-66, FR-67, FR-70 (seed, extended every increment), FR-78
- **I2:** FR-19, FR-20, FR-21 (S), FR-27, FR-28 (S), FR-29, FR-30, FR-31, FR-69
- **I3:** FR-34, FR-35, FR-44, FR-76
- **I4:** FR-55, FR-58, FR-60, FR-61
- **Could, not planned:** FR-71, FR-72, FR-73

## 3. Functional requirements (80)

Columns: Group and Priority from SRS §6 and §8. Incr. and Verif. (T test, D demonstration, I inspection) from SRS §6. Screens from inventory §6, where "—" means no own screen: the FR is satisfied by server rules, seed data or cross-screen behaviour, and still has to be implemented.

| FR | Group | Priority | Incr. | Verif. | Screens (inventory §6) | Requirement (SRS v0.3, abridged) | Status | Notes |
|---|---|---|---|---|---|---|---|---|
| FR-01 | MUST-01 | Must | I1 | T | X-01 | The system shall authenticate a user by university email and password and open the home screen of the user's role. | Done | M02 + M06: login opens the role home, which now carries the role’s shortcuts and I1 panels. Evidence: `AuthApiTest`, `AuthHttpFlowTest`, `e2e/auth.spec.js`, `e2e/home.spec.js`. |
| FR-02 | MUST-01 | Must | I1 | T | X-01 | The system shall end the session on logout and shall refuse every screen and API call without a valid session. | Done | M02. Evidence: `withoutASessionEveryProtectedCallIsRefused`, `logoutEndsTheSession`, `AuthHttpFlowTest` (logout then 401), `frontend/e2e/auth.spec.js` (Chrome + Edge, 1366×768) FR-02. |
| FR-03 | MUST-01 | Must | I1 | T | — (no screen) | The system shall enforce the role permissions of Section 5.2 on the server for every API call, not only by hiding … | Partial | M02 built the framework: server-side default deny (`SecurityConfig`), role authorities, 401/403 contract (`unlistedEndpointsAreDeniedByDefault`). Each later module adds its endpoints, role gates and `AccessPolicy` scope checks; the full §4.3 matrix test grows with them. |
| FR-04 | MUST-01 | Must | I1 | T | X-02 | The system shall show an access-denied message when a user requests a function or record outside his/her role or scope. | Partial | M02: X-02 (403/401/404/500) and the 403 ProblemDetail work (`frontend/src/app/guards.test.jsx`, `frontend/e2e/auth.spec.js` (Chrome + Edge, 1366×768)). Record-level "outside scope" denials are verified per module as scoped records appear. |
| FR-05 | MUST-02 | Must | I1 | T | S-02 | A Student shall view and update the own profile: student ID, full name, university email, class, major, contact number … | Done | M04 S-02. Evidence: `backend/src/test/java/com/sims/student/StudentProfileApiTest.java` (read own profile, update, clear optional field, email change moves the login, own record only); `frontend/src/features/profile/ProfilePage.test.jsx`; `frontend/e2e/profile.spec.js` (Chrome + Edge). |
| FR-06 | MUST-02 | Must | I1 | T | — (no screen) | The system shall validate the profile: mandatory fields present, email format valid, student ID and email unique. | Done | M04: required fields, email format, length limits; student ID and email unique (case-insensitive, across every role), both reported at once; DB indexes as backstop. Evidence: `backend/src/test/java/com/sims/student/StudentProfileApiTest.java` `missingMandatoryFields…`, `studentIdAndEmailMustBeUnique…`, `anEmailUsedByAnotherRole…`; `frontend/src/features/profile/ProfilePage.test.jsx`; `frontend/e2e/profile.spec.js` (Chrome + Edge). |
| FR-07 | MUST-02 | Must | I1 | T | — (no screen) | Profile data shall persist after logout and login. | Done | M04: profile persists across logout/login (`backend/src/test/java/com/sims/student/StudentProfileApiTest.java` `anUpdatePersistsAcrossLogoutAndLogin`, `frontend/e2e/profile.spec.js` (Chrome + Edge)) and across a server restart (NFR-03 harness). |
| FR-08 | MUST-02 | Must | I2 | T | X-04 | The Coordinator, and the assigned Lecturer for the own students, shall view a Student profile read-only. | Done | M08: `GET /students/{id}/profile`, Coordinator all, Lecturer only own students (403 otherwise); X-04 page and the K-04 embed. `ApplicationDecisionApiTest`.theReadOnlyProfileIs…, `applications.test.jsx` X-04, `e2e/applications.spec.js`. |
| FR-09 | MUST-03 | Must | I1 | T | C-03 | A Company user shall create an internship posting with: company, term, title, description, requirements/skills, … | Done | M05 C-03: a Company creates a posting (all SRS fields; location and work mode per PA-34) that starts Pending for its own company; audited. Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `aCompanyCreatesAPosting…`; `frontend/src/features/postings/postings.test.jsx`; `frontend/e2e/postings.spec.js` (Chrome + Edge). |
| FR-10 | MUST-03 | Must | I1 | T | — (no screen) | The system shall validate a posting: mandatory fields present; slots at least 1; application deadline on or before the … | Done | M05: mandatory fields, slots ≥ 1, deadline ≤ start < end (Vietnamese field messages; DB CHECK backstop); deadline on the start day allowed. Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `invalidPostingsAreRefused…`, `theDeadlineMayFallOnTheStartDate`; `frontend/src/features/postings/postings.test.jsx`; `frontend/e2e/postings.spec.js` (Chrome + Edge). |
| FR-11 | MUST-03 | Must | I1 | T | C-02 | A Company user shall see only the postings of the own company and their status. | Done | M05 C-02: a Company lists, reads and edits only its own company’s postings (another company’s posting is 404). Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `aCompanySeesAndTouchesOnlyItsOwnPostings`; `frontend/src/features/postings/postings.test.jsx`. |
| FR-12 | MUST-03 | Must | I1 | T | K-02 | The Coordinator shall list postings by status and confirm (publish) or reject a Pending posting; a rejection requires a … | Done | M05 K-02: the Coordinator lists by status (Pending queue oldest first) and publishes or rejects (reason required); a second decision is refused; decided-by and time recorded and audited; QueueNext. Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `theCoordinatorPublishes…`, `aRejectionNeedsAReason…`, `theReviewQueueIsOldestFirst…`, `aDecisionOnAStaleVersionIsRefused`; `frontend/src/features/postings/postings.test.jsx`; `frontend/e2e/postings.spec.js` (Chrome + Edge). |
| FR-13 | MUST-03 | Must | I1 | T | — (no screen) | Only Published postings shall be visible to Students. | Done | M05: Students get only Published postings of Open terms; a status filter cannot widen it; Pending and Rejected are 404; review details hidden. Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `studentsSeeOnlyPublishedPostingsOfOpenTerms…`; `frontend/e2e/postings.spec.js` (Chrome + Edge). The S-03 screen itself is M07. |
| FR-14 | SHOULD-05 | Should | I1 | T | C-03 | A Company user shall edit a posting while it is Pending or Rejected; saving a Rejected posting returns it to Pending. | Done | M05 (Should): edit while Pending or Rejected; saving a Rejected posting returns it to Pending (audited); Published postings cannot be edited. Evidence: `backend/src/test/java/com/sims/posting/PostingApiTest.java` `editingARejectedPostingSendsItBackForReview`, `aPublishedPostingCannotBeEdited`; `frontend/e2e/postings.spec.js` (Chrome + Edge). |
| FR-15 | SHOULD-05 | Should | I2 | T | C-02 | A Company user or the Coordinator shall close a Published posting; a Closed posting accepts no new applications. | Done | M10: Company own-scope or Coordinator closes Published postings with version checks, confirmation and audit; existing Pending applications remain decidable (PA-19). Evidence: `TermManagementApiTest`, `terms.test.jsx`, `e2e/terms.spec.js`. |
| FR-16 | MUST-04 | Must | I2 | T | S-03, S-04 | A Student shall see a list of Published postings of the Open terms and the detail of each. | Done | M07: S-03 list + S-04 detail; Published postings of Open terms only (FR-13). `ApplicationApiTest`.theStudentList…, …StaysReadableAfterItCloses (PA-31), `e2e/applications.spec.js`. |
| FR-17 | SHOULD-01 | Should | I2 | T | S-03 | A Student shall filter/search Published postings by keyword, company or work mode. | Done | M07 (S): keyword (title, company, requirements), company and work-mode filters in the URL. `ApplicationApiTest`.theStudentList…, `applications.test.jsx` S-03, `e2e/applications.spec.js`. |
| FR-18 | MUST-04 | Must | I2 | T | S-04 | A Student shall apply to a Published posting; the application starts with status Pending and records the submission … | Done | M07: apply with confirmation; starts Pending with submission date; audited. `ApplicationApiTest`.aStudentApplies…, `applications.test.jsx` S-04, `e2e/applications.spec.js`. |
| FR-19 | MUST-04 | Must | I2 | T | — (no screen) | A Student shall be able to hold several applications in the same term, but at most one application per posting. | Done | M07: unique (student, posting) in DB + service check; any earlier application blocks a new one (PA-18). `ApplicationApiTest`.severalApplicationsPerTerm… |
| FR-20 | MUST-04 | Must | I2 | T | — (no screen) | The system shall refuse an application to a posting that is not Published. | Done | M07: Closed posting gives 422 `POSTING_NOT_PUBLISHED`; Pending/Rejected postings (never shown to Students) give 404. `ApplicationApiTest`.applyingToAPostingThatIsNotPublished… |
| FR-21 | SHOULD-05 | Should | I2 | T | — (no screen) | The system shall refuse an application after the application deadline of the posting or when the application window of … | Done | M07 (S): deadline inclusive (PA-22) `DEADLINE_PASSED`; outside the term window `APPLICATION_WINDOW_CLOSED`; S-04 shows the same sentence before the click. `ApplicationApiTest`.theDeadlineIsInclusive…, `applications.test.jsx`, `e2e/applications.spec.js`. |
| FR-22 | MUST-04 | Must | I2 | T | S-01, S-05 | A Student shall see the own applications with status, decision date and decision note. | Done | M07: S-05 table and the S-01 "Đơn ứng tuyển" panel; own applications in Open terms (FR-80). `ApplicationApiTest`.aStudentSeesOnlyTheirOwn…, `RoleHome.test.jsx`, `e2e/applications.spec.js`. |
| FR-23 | SHOULD-06 | Should | I2 | T | S-05 | A Student shall withdraw an own Pending application; its status becomes Withdrawn and the record is kept. | Done | M07 (S): withdraw Pending only, record kept, audited. `ApplicationApiTest`.withdrawingAPending…, `applications.test.jsx` S-05, `e2e/applications.spec.js`. |
| FR-24 | MUST-05 | Must | I2 | T | K-03 | The Coordinator shall list applications filtered by status, posting and student. | Done | M08: K-03 tabs by status, filters term/posting/student (name or MSSV), BR2 flag column. `ApplicationDecisionApiTest`.theCoordinatorListFilters…, `applications.test.jsx` K-03, `e2e/applications.spec.js`. |
| FR-25 | MUST-05 | Must | I2 | T | K-04 | The Coordinator shall approve a Pending application; approval creates a Placement linked to the student, posting, … | Done | M08: approval creates the placement (start = posting start PA-15, planned end = posting end, term of the posting), optional Lecturer. `ApplicationDecisionApiTest`.approvingCreatesThePlacement…, `applications.test.jsx` K-04, `e2e/applications.spec.js`. |
| FR-26 | MUST-05 | Must | I2 | T | K-04 | The Coordinator shall reject a Pending application with an optional note. | Done | M08: reject with optional note. `ApplicationDecisionApiTest`.rejectingNeedsNoNote…, `applications.test.jsx` K-04. |
| FR-27 | MUST-05 | Must | I2 | T | — (no screen) | The system shall refuse to approve an application when the student already has a valid (not Cancelled) approved … | Done | M08: service check + partial unique index `ux_placement_student_term_active`; K-04 disables "Duyệt" with the server sentence; other Pending applications stay Pending (PA-04). `ApplicationDecisionApiTest`.aSecondApprovalInTheSameTerm…, `e2e/applications.spec.js`. |
| FR-28 | SHOULD-05 | Should | I2 | T | — (no screen) | The system shall refuse an approval when the number of non-cancelled placements of the posting already equals its … | Done | M08 (S): posting row lock (`SELECT … FOR UPDATE`) then count. `ApplicationDecisionApiTest`.aFullPostingRefusesApproval, …concurrentApprovalsCannotOverrunTheSlots, `e2e/applications.spec.js`. |
| FR-29 | MUST-05 | Must | I2 | T | — (no screen) | Only the Coordinator shall approve or reject; a Student shall never change the status of an own application except by … | Done | M07/M08: decide endpoints are Coordinator-only; the Student can only withdraw. `ApplicationApiTest`.aStudentCanChangeAnApplicationOnlyByWithdrawing… |
| FR-30 | MUST-05 | Must | I2 | T | — (no screen) | The system shall record decision date and decision note, and the deciding user, for each approval or rejection. | Done | M08: `decided_at`, `decided_by`, `decision_note` (DB CHECK ties them to the status), shown in K-04 and S-05; audited. `ApplicationDecisionApiTest`.approvingCreates…, `applications.test.jsx` K-04 decided view. |
| FR-31 | MUST-01 | Must | I2 | T | — (no screen) | A Lecturer shall list only the placements assigned to him/her; a Company user only the placements of the own company's … | Done | M09: SQL predicates scope lists before pagination; detail checks ownership/assignment for Student, Company and Lecturer. Evidence: `PlacementApiTest.listAndDetailApplyRoleScopeBeforeFiltersAndPagination`, `e2e/placements.spec.js`. |
| FR-32 | MUST-14 | Must | I2 | T | K-06 | The Coordinator shall cancel an approved, non-completed placement with a mandatory reason; the system records the … | Done | M09: cancellation requires reason and fresh version; stores actor/time/reason and audits atomically; retains historical records, frees BR2 and slots. Evidence: `PlacementApiTest.cancellationKeepsHistoryAndApplicationAndFreesBothBr2AndSlots`, `placements.test.jsx`, `e2e/placements.spec.js`. |
| FR-33 | SHOULD-06 | Should | I3 | T | K-06 | The Coordinator shall change the supervising Lecturer of a placement that already has one. | Done | M14 K-06 "Đổi": Coordinator only, active placement with a Lecturer, different active Lecturer, version-checked and audited (`LECTURER_CHANGED`); the previous Lecturer gets 404 at once (PA-20). PA-20's voiding of a Draft evaluation applies when evaluations exist (M16). Evidence: `M14ApiTest.changingTheLecturerMovesAccessAndIsAudited`, `m14.test.jsx`, `e2e/requests.spec.js`. |
| FR-34 | MUST-06 | Must | I3 | D | — (no screen) | The system shall hold a standard milestone template (title, description, due-date offset in days from placement start), … | Done | M03 data + M12: the template is held as data, copied into each placement at approval (M08) and editable in K-07. Evidence: `SeedRunnerTest`, `MilestoneApiTest.templateEditsReachOnlyLaterPlacementsAndRemovingAnItemKeepsCopies`. |
| FR-35 | MUST-06 | Must | I3 | T | — (no screen) | When a placement is created, the system shall copy the template milestones to it and compute their due dates from the … | Done | M08 (A9): `MilestoneService.copyTemplate` in the approval transaction; due = start + offset. `ApplicationDecisionApiTest`.approvingCreates…, `SeedRunnerTest.everySeededPlacementHasItsTemplateMilestones…`. Completion and evidence are M12. |
| FR-36 | SHOULD-07 | Should | I3 | D | K-07 | The Coordinator shall edit the standard milestone template. | Done | M12 K-07: add, edit, delete template items (title, description, offset 0–3650) with version checks and audit; edits reach only later placements and deleting keeps copies (PA-33, pending team review). Evidence: `MilestoneApiTest`, `milestones.test.jsx`, `e2e/milestones.spec.js`. |
| FR-37 | SHOULD-07 | Should | I3 | T | L-03 | The assigned Lecturer shall add, edit or remove milestones of a placement. | Done | M12 L-03: only the assigned Lecturer adds, edits and removes Open milestones (others 404, other roles 403); completed milestones are immutable (PA-29); audited. Evidence: `MilestoneApiTest.assignedLecturerAddsEditsAndRemovesOpenMilestones`, `e2e/milestones.spec.js`. |
| FR-38 | MUST-06 | Must | I3 | T | S-06 | A Student shall mark a milestone completed and may attach completion evidence (text or file). | Done | M12 S-06: the owning Student marks an Open milestone completed with optional text and/or file (FR-44); Open → Completed only (PA-29); actor/time stored and audited. Evidence: `MilestoneApiTest.studentCompletesWithTextAndFileAndTheMilestoneBecomesImmutable`, `milestones.test.jsx`, `e2e/milestones.spec.js`. |
| FR-39 | SHOULD-03 | Should | I3 | D | S-06 | The system shall show each milestone's due date and status and flag overdue milestones. | Done | M12: due date, status and a server-derived Quá hạn flag (Open and due before today, Asia/Ho_Chi_Minh) on S-06, L-03 and the S-01 next-milestone panel. Evidence: `MilestoneApiTest.listIsScopedAndOrderedWithDueDateStatusAndOverdueFlag`, `milestones.test.jsx`. |
| FR-40 | MUST-06 | Must | I3 | T | S-07 | A Student shall submit a progress update with reporting date/period, work completed, issues/blockers and next steps … | Done | M13 S-07: reporting week (PA-17) plus completed work, blockers and next steps, all required (client, service and DB CHECK); optional attachments follow FR-44. Evidence: `ProgressApiTest.oneUpdatePerAllowedWeekWithAllFieldsRequired`, `progress.test.jsx`, `e2e/progress.spec.js`. |
| FR-41 | SHOULD-08 | Should | I3 | T | S-07 | The system shall accept at most one progress update per placement per reporting week; the Student may edit it until the … | Done | M13 with PA-17 (pending team review): one update per placement per Monday–Sunday week (service + `UNIQUE`, 409 `WEEK_ALREADY_REPORTED`); editable until the following Monday 00:00 (409 `EDIT_WINDOW_CLOSED`). Evidence: `ProgressApiTest`, `e2e/progress.spec.js`. |
| FR-42 | MUST-06 | Must | I3 | T | X-05, S-07 | The Student (own), the assigned Lecturer and the Coordinator shall see the progress updates of a placement. | Done | M13: the owning Student (S-07, X-05), the assigned Lecturer (L-02 → Báo cáo, L-01, X-05) and the Coordinator (K-06 Tiến độ, X-05) read updates; others 404, Company 403. Evidence: `ProgressApiTest.readScopeAndTheCommentMatrix`, `e2e/progress.spec.js`. |
| FR-43 | MUST-06 | Must | I3 | T | X-05 | The assigned Lecturer shall add comments to a progress update; each comment keeps author, text and date; the Student … | Done | M13 X-05: only the currently assigned Lecturer comments (others 404/403); author, text and time kept, no edit; the Student sees comments read-only; L-01 panel and L-02 column list updates without this Lecturer's comment. Evidence: `ProgressApiTest`, `progress.test.jsx`, `e2e/progress.spec.js`. |
| FR-44 | MUST-07 | Must | I3 | T | — (no screen) | The system shall accept attachments only as PDF or DOCX up to 10 MB per file and shall reject other files with a … | Done (documents) | M11: `FileValidator` checks extension + content signature (PDF `%PDF-`; DOCX ZIP with `[Content_Types].xml` and `word/document.xml`) and ≤10,485,760 bytes before any disk write; Tomcat's part limit maps to the same field error; DB `CHECK`. Reused by M12 evidence, M13 attachments and M15 final report. Evidence: `DocumentApiTest`, `documents.test.jsx`, `e2e/documents.spec.js`. |
| FR-45 | MUST-07 | Must | I3 | T | S-08 | A Student shall upload related documents to the own placement with a title. | Done | M11: S-08 upload with required title, list, authorized download and confirmed delete while the placement is active (PA-30); audit `DOCUMENT_UPLOADED`/`DOCUMENT_DELETED`. Evidence: `DocumentApiTest`, `documents.test.jsx`, `e2e/documents.spec.js`. |
| FR-46 | MUST-07 | Must | I3 | T | X-05 | The assigned Lecturer and the Coordinator shall download the documents and the current final report of placements in … | Partial | M11 API + M13 UI: X-05 rail "Tài liệu và báo cáo cuối kỳ" (PA-11) and K-06 "Tài liệu và báo cáo" list documents with authorized downloads for the Lecturer and Coordinator. The current final report joins with M15 (I4). |
| FR-47 | MUST-07 | Must | I4 | T | S-08 | A Student shall submit the final report file for the own placement; the system records submission date and version … | Not started |  |
| FR-48 | MUST-07 | Must | I4 | T | S-08 | A Student shall resubmit the final report while the placement is not Completed; the latest version is the current one. | Not started |  |
| FR-49 | COULD-04 | Could | I4 | D | S-08 | The system shall keep earlier versions of the final report and show them to the Coordinator and the assigned Lecturer. | Not started | Could, but the version list appears in Must screen S-08 (I3). See OQ-12. |
| FR-50 | MUST-08 | Must | I4 | T | C-05 | A Company user of the placement's company shall create a Draft Company Evaluation with a score per criterion (Appendix … | Not started | DEC-04: decimal scores, optional comments. The criteria list and scale are still a proposal (OI-4). |
| FR-51 | MUST-08 | Must | I4 | T | C-05 | The Company user shall submit the evaluation; submission requires all criteria scored and makes the evaluation … | Not started |  |
| FR-52 | MUST-08 | Must | I4 | T | C-04 | Only a Company user of the placement's own company shall evaluate that placement. | Not started |  |
| FR-53 | MUST-09 | Must | I4 | T | L-04 | The assigned Lecturer shall create, submit and lock a Lecturer Evaluation in the same way (criteria of Appendix A, … | Not started | DEC-04: decimal scores, optional comments. The criteria list and scale are still a proposal (OI-4). |
| FR-54 | MUST-09 | Must | I4 | T | L-02 | Only the assigned Lecturer shall evaluate the placement. | Not started |  |
| FR-55 | MUST-08 | Must | I4 | T | — (no screen) | An evaluation shall show its status (Draft or Submitted) and submission date; a Draft is not counted as present. | Not started |  |
| FR-56 | SHOULD-04 | Should | I4 | T | K-06 | The Coordinator shall reopen a Submitted evaluation to Draft with a reason; the reopening is recorded. | Not started | No field for the reopen reason in the data model (OQ-14). |
| FR-57 | SHOULD-09 | Should | I4 | D | S-09 | A Student shall see both evaluations (scores and comments) of the own placement after the placement is Completed. | Not started |  |
| FR-58 | MUST-10 | Must | I4 | T | — (no screen) | The system shall treat the placement period as ended when its planned end date has been reached, unless the Coordinator … | Not started |  |
| FR-59 | MUST-10 | Must | I4 | T | K-06 | The Coordinator shall change the planned end date of an individual placement and confirm or adjust its period-ended … | Not started | No field for the override reason in the data model (OQ-14). |
| FR-60 | MUST-10 | Must | I4 | T | — (no screen) | The system shall set a placement to Completed only when (a) the period has ended, (b) a current final report exists, … | Not started |  |
| FR-61 | MUST-10 | Must | I4 | T | — (no screen) | The completion rule shall not depend on any minimum score or pass/fail result (BR7). | Not started |  |
| FR-62 | MUST-12 | Must | I4 | T | X-03, K-05 | The system shall show, for a placement, which of the four completion conditions are met and which are missing. | Not started |  |
| FR-63 | MUST-10 | Must | I4 | D | X-03 | The system shall show the result summary of a Completed placement: Company score, Lecturer score and the overall result … | Not started | Must. DEC-04: the overall result is rounded to the nearest 0.5. Weights (OI-4) and the tie rule are still open. |
| FR-64 | MUST-12 | Must | I4 | T | X-03 | An authorized user shall open a lifecycle trace of a placement: Student, Applications, Approved Placement, Progress, … | Not started |  |
| FR-65 | SHOULD-02 | Should | I4 | D | K-01 | The Coordinator shall see an overview of pending postings, pending applications, placements without a Lecturer, open … | Partial | M06 Pending postings, M08 Pending applications and M09 Lecturer-needed count are implemented and link to the matching lists. Open cancellation requests (M14) and attention counts (M17) remain. Evidence: `RoleHome.test.jsx`, `placements.test.jsx`, `e2e/home.spec.js`, `e2e/placements.spec.js`. |
| FR-66 | MUST-11 | Must | I1 | T | — (no screen) | The system shall validate all mandatory input on the server and show a meaningful Vietnamese message; invalid or … | Partial | M02: the validation and error contract (Vietnamese ProblemDetail, field errors; `invalidInputIsRejectedWithVietnameseFieldMessages`). Applies to login only so far. |
| FR-67 | MUST-11 | Must | I1 | T | — (no screen) | The system shall store all records in the database so that they persist across sessions and server restarts. | Partial | M02: accounts persist in PostgreSQL via Flyway V1. The server-restart persistence test is M00 work, still open. |
| FR-68 | SHOULD-03 | Should | I1 | D | S-01, C-01, L-01 | The system shall show status labels and confirmation messages after save, submit, approve and reject. | Partial | M02–M06 (Should): status pills and confirmation notices after save, submit, publish and reject (`Notice`, `StatusPill`; S-02, C-03, K-02); C-01 postings-by-status panel (DEC-07). Evidence: `frontend/src/features/home/RoleHome.test.jsx`, `frontend/e2e/home.spec.js`. Panels for applications, placements and evaluations join with their modules. |
| FR-69 | MUST-11 | Must | I2 | T | — (no screen) | The system shall record the acting user and time for approvals, rejections, overrides, reopenings and submissions. | Partial | M00: audit infrastructure ready (`AuditServiceTest`); the decision, override and submission actions are recorded by M05, M08, M09, M14, M16 and M17. M07/M08: application submitted, withdrawn, approved, rejected; placement created; Lecturer assigned (`ApplicationApiTest`, `ApplicationDecisionApiTest`). |
| FR-70 | MUST-13 | Must | I1 | D | — (no screen) | A seed script shall create repeatable demo and test data: one Open term and one Closed term, users of the four roles, a … | Partial | M03: `SeedRunner` and `SeedData` load one Open and one Closed term (relative to the seed day), 3 fictional companies, 22 accounts of all four roles (2 users at one company, PA-28; 1 inactive), the milestone template and the Appendix A criteria. Repeatable: `SeedRunnerTest.runningTheSeedTwiceGivesTheSameData`; also verified against the local database. Postings, applications and placements are added by M05, M07, M08 and later. |
| FR-71 | COULD-01 | Could | I4 | D | — (no screen) | The system shall send simulated email notifications for key events (A13). | Not planned (Could) | Could. No notification screen (inventory §4). Not scheduled. |
| FR-72 | COULD-02 | Could | I4 | D | — (no screen) | The Coordinator shall import users or students from a CSV file through a screen. | Excluded (screen not built) | Could. CSV import screen is listed as not built (inventory §4); seed script instead. |
| FR-73 | COULD-03 | Could | I4 | D | — (no screen) | The system shall show dashboard charts and overdue alerts. | Excluded (screen not built) | Could. Dashboard charts not built (inventory §4, SRS 2.3). |
| FR-74 | SHOULD-03 | Should | I3 | D | L-02 | A Lecturer shall filter and sort the list of assigned placements by class, status and overdue milestones (no charts). | Done | M14 L-02: server-side filters by class (choices limited to own students), status and overdue milestones, sorts by name, class or status; filters live in the URL; rows show a Quá hạn flag. Evidence: `M14ApiTest.lecturerListFiltersAndSortsByClassStatusAndOverdue`, `m14.test.jsx`, `e2e/requests.spec.js`. |
| FR-75 | MUST-14 | Must | I2 | T | K-06 | The Coordinator shall assign the supervising Lecturer to a placement, at approval or afterwards; a placement without a … | Done | M08 assignment at approval; M09 assignment afterwards, active Lecturer validation, Lecturer-needed flag/filter and home count. Completed/Cancelled placements are read-only. Evidence: `ApplicationDecisionApiTest`, `PlacementApiTest`, `placements.test.jsx`, `e2e/placements.spec.js`. |
| FR-76 | MUST-14 | Must | I3 | T | — (no screen) | The system shall refuse progress updates and milestone completion for a placement that has no supervising Lecturer, … | Done | M12 + M13: milestone completion and progress updates (create and edit) are refused with `LECTURER_REQUIRED` while no Lecturer is assigned; S-06/S-07 show the BR8 notice. Evidence: `MilestoneApiTest`, `ProgressApiTest.submissionIsRefusedWithoutALecturer`, `e2e/milestones.spec.js`. |
| FR-77 | SHOULD-06 | Should | I3 | T | S-06 | A Student shall send a request to cancel an approved placement, with a reason; the request is listed for the … | Done | M14 with PA-27: the Student requests from S-06 with a reason; one Open request per placement (service + partial unique index); K-06 accepts (placement cancelled with the request reason via FR-32) or declines with a required note; all audited; the Student never changes the status. Evidence: `M14ApiTest`, `m14.test.jsx`, `e2e/requests.spec.js`. |
| FR-78 | MUST-15 | Must | I1 | T | — (no screen) | Every posting belongs to a term and every placement takes the term of its posting; the rule of BR2 is applied per term, … | Done | M03/M05/M08: term FKs, placement inherits the posting term, BR2 per term. M09/M10 add historical scoped lookup and term management. Evidence: `SeedRunnerTest`, `ApplicationDecisionApiTest`, `PlacementApiTest`, `TermManagementApiTest`. |
| FR-79 | SHOULD-10 | Should | I2 | T | K-08 | The Coordinator shall create and edit terms (name, start and end date, application window) and set a term to Open or … | Done | M10 K-08: create/edit/Open/Closed, required/date/name validation, optimistic versions and audited changes. Shared intake locks serialize closing/editing with posting creation/publication and application submission/approval. Closing preserves child statuses and historical data (PA-19). Evidence: `TermManagementApiTest`, `terms.test.jsx`, `e2e/terms.spec.js`. |
| FR-80 | SHOULD-10 | Should | I2 | D | K-03, K-05 | Lists of postings, applications and placements shall be filterable by term so that data of earlier terms can be looked … | Done | M08 K-03 application term filter; M09 K-05 placement term filter and role scope; M10 postings term filter/counts, K-02 tabs/pagination retain the term. Students remain restricted to Open terms. Evidence: `ApplicationDecisionApiTest`, `PlacementApiTest`, `TermManagementApiTest`, `terms.test.jsx`, `e2e/terms.spec.js`. |

## 4. Non-functional requirements (12)

| NFR | Topic | Measurable target (SRS §7) | Status | Notes |
|---|---|---|---|---|
| NFR-01 | Access control | 100% of access-control tests pass; 0 successful unauthorized access | Partial | M02: default deny and CSRF required (`mutatingRequestsWithoutACsrfTokenAreRefused`); 0 unauthorized successes in M02 tests. The full matrix grows per module. |
| NFR-02 | Validation | 100% of validation cases rejected with a Vietnamese message; nothing saved | Not started | Server-side. |
| NFR-03 | Persistence | 100% of persistence tests pass (logout/login, server restart) | Partial | M00: `backend/src/test/java/com/sims/common/PersistenceAcrossRestartTest.java` proves a record survives a full application restart. Re-checked as each module adds its records. |
| NFR-04 | Integrity | Two simultaneous approvals for one student and term: exactly one succeeds | Done | M08: partial unique index + row locks; `ApplicationDecisionApiTest.twoConcurrentApprovalsForOneStudentAndTermLetExactlyOneSucceed` and `…concurrentApprovalsCannotOverrunTheSlots` (Testcontainers, real threads). |
| NFR-05 | Upload limits | Exactly 10 MB accepted; 10 MB + 1 byte and other types rejected | Done | BA-03 assumption. M11 API test and Chrome/Edge E2E through the real servlet: 10 MB accepted, 10 MB + 1 byte, PNG renamed `.pdf`, `.exe`, plain ZIP named `.docx` and empty files refused with nothing written to disk. |
| NFR-06 | Response time | 95% of loads and calls ≤ 2 s on the demo machine | Not started | Team target. |
| NFR-07 | Compatibility | All Must scenarios pass in Chrome and Edge at 1366×768 | Partial | M02: 9 auth scenarios pass in Chrome and Edge at 1366×768 (`frontend/e2e/auth.spec.js` (Chrome + Edge, 1366×768)). |
| NFR-08 | Language | 100% of UI labels and messages in Vietnamese; no language switch | Partial | M02: `lang="vi"`, string catalogue `frontend/src/strings/vi.js`, Vietnamese server messages (`messages.properties`). Automated string scan is planned in M19. |
| NFR-09 | Security basics | Salted hash; 0 secrets found by scan; 30-min idle expiry | Done | M02 and M00: BCrypt-12 salted hashes, 30-minute idle timeout, HttpOnly cookie, session-ID rotation (`AuthApiTest`, `AuthHttpFlowTest`); the gitleaks scan finds 0 secrets in history (CI job `secrets`; two reviewed test-fixture false positives in `.gitleaksignore`). |
| NFR-10 | Auditability | 100% of listed actions carry user and timestamp | Partial | M00: append-only `audit_log` and `AuditService` (`AuditServiceTest`: actor, time, reason, snapshots; rolls back with its change; the DB refuses UPDATE, DELETE and TRUNCATE). Each audited action is added by its module. |
| NFR-11 | Runnability | Clean checkout → running and seeded in ≤ 30 min (checked by a non-author) | Not started | Locally there is no Maven or mvnw (OQ-23). |
| NFR-12 | Navigation | Each Must function reachable within 3 clicks from role home | Partial | M06: every built Must function is within 3 clicks of its role home (counted in `e2e/home.spec.js`: C-03 in 1, C-03 edit in 2, K-02 decision in 2, S-02 in 1). Re-checked as screens are added; full audit in M19. |

## 5. Acceptance criteria (13) → FRs (SRS §9.1)

Each AC is satisfied only when all of its FRs are Done.

| AC | FRs | Status |
|---|---|---|
| AC1 | FR-05, FR-06, FR-07, FR-67, FR-70 | Not started |
| AC2 | FR-09, FR-11, FR-12, FR-13, FR-14, FR-15, FR-16, FR-20, FR-70, FR-79 | Partial (I2 posting/term workflows Done through M10; FR-70 seed coverage grows with later increments) |
| AC3 | FR-16, FR-17, FR-18, FR-19, FR-20, FR-21, FR-22, FR-23, FR-70 | Done (M07; `e2e/applications.spec.js`) |
| AC4 | FR-24, FR-25, FR-26, FR-28, FR-30, FR-33, FR-65, FR-70, FR-75 | Partial (M08 decisions, M09 later assignment, M14 change Lecturer Done; FR-65 completes in M17) |
| AC5 | FR-27, FR-32, FR-70, FR-77, FR-78 | Done (M08/M09 BR2/cancel and per-term data; M14 cancellation requests) |
| AC6 | FR-34, FR-35, FR-36, FR-37, FR-38, FR-39, FR-40, FR-41, FR-42, FR-43, FR-45, FR-46, FR-70, FR-74, FR-76 | Done for I3 (M11–M14; FR-46 final-report download joins in M15) |
| AC7 | FR-46, FR-47, FR-48, FR-49, FR-70 | Not started |
| AC8 | FR-50, FR-51, FR-52, FR-55, FR-56, FR-70 | Not started |
| AC9 | FR-53, FR-54, FR-55, FR-56, FR-70 | Not started |
| AC10 | FR-55, FR-57, FR-58, FR-59, FR-60, FR-61, FR-62, FR-63, FR-65, FR-70 | Not started |
| AC11 | FR-01, FR-02, FR-03, FR-04, FR-11, FR-29, FR-31, FR-42, FR-52, FR-54, FR-70 | Partial (I2 placement scope covered in M09; later progress/evaluation scopes remain) |
| AC12 | FR-06, FR-10, FR-21, FR-27, FR-40, FR-44, FR-51, FR-53, FR-66, FR-68, FR-70, FR-76 | Not started |
| AC13 | FR-08, FR-22, FR-30, FR-32, FR-62, FR-64, FR-69, FR-70, FR-80 | Partial (I2 application decisions, cancellation, audit and term filters Done; completion/trace in I4) |

Several ACs include Should FRs (e.g. AC2 ← FR-14, FR-15, FR-79; AC4 ← FR-28, FR-33, FR-65). An AC cannot be shown as fully met while only Must FRs are built. Prompt 4 should decide whether these are reported per FR.

## 6. Business rules (9) → FRs (SRS §9.2)

| BR | FRs | Status |
|---|---|---|
| BR1 | FR-18, FR-19 | Done (M07; `ApplicationApiTest`) |
| BR2 | FR-27, FR-78 | Done (M08 uniqueness and M09 cancellation release; `ApplicationDecisionApiTest`, `PlacementApiTest`) |
| BR3 | FR-03, FR-29 | Partial (I2 Coordinator-only decisions/assignment/cancel enforced; global FR-03 grows with later modules) |
| BR4 | FR-09, FR-12, FR-13 | Done (M05/M10; `PostingApiTest`, `TermManagementApiTest`) |
| BR5 | FR-38, FR-40 | Done (M12, M13) |
| BR6 | FR-47, FR-55, FR-58, FR-60, FR-62 | Not started |
| BR7 | FR-61 | Not started |
| BR8 | FR-75, FR-76 | Done (M09 assignment and flag; M12/M13 gates) |
| BR9 | FR-23, FR-32, FR-77 | Done (M07 withdrawal, M09 cancellation, M14 student requests) |

## 7. Explicitly excluded (do not build without approval)

These come from inventory §4 and SRS §2.3: notification screen; CSV import screen; user administration and registration; change or reset password; dashboard charts, attendance and percentage progress; language switch or bilingual UI; transfer between terms; Excel/PDF export; one-time evaluation email link; system administrator role, read access log and backup tooling; integration with university systems; mobile layout.

## 8. Change log

| Date | Change | By |
|---|---|---|
| 2026-11-06 | M09/M10 complete I2: placement scope/assignment/cancellation, role-home panels, closing postings, term management and historical filters. See `I2-IMPLEMENTATION.md` for evidence and assumptions. | Codex (M09/M10) |
| 2026-11-05 | M06 Role homes: C-01 and K-01 done for I1; S-01 and L-01 landing only; FR-65 and FR-68 Partial; NFR-12 checked for built screens. | Claude (M06) |
| 2026-11-05 | M05 Postings: FR-09 to FR-14 Done; C-02, C-03 and K-02 Done (I1 scope). | Claude (M05) |
| 2026-11-05 | M04 Student profile: FR-05, FR-06, FR-07 and S-02 Done. | Claude (M04) |
| 2026-11-05 | M03 Seed and reference data: FR-34, FR-70 and FR-78 Partial with evidence. | Claude (M03) |
| 2026-11-05 | M00 and M01 completed: NFR-09 Done; NFR-03, NFR-10 and FR-69 Partial (infrastructure). | Claude (M00/M01) |
| 2026-11-05 | M02 Authentication implemented: FR-01, FR-02 and X-01, X-02 Done; FR-03, FR-04, FR-66, FR-67, FR-70 and four NFRs Partial; four home screens Partial (landing header only). | Claude (M02) |
| 2026-11-03 | Baseline created from SRS v0.3 and Inventory v0.3; nothing implemented. | Claude (Prompt 1 audit) |
| 2026-11-03 | Added §2a increment schedule (DEC-06, DEC-07); FR notes updated for DEC-04 and DEC-07. Delivery is full stack (DEC-01), so the "Done (mock)" status is not used. | Claude (post-review) |
| 2026-11-13 | I3 (M11–M14): documents and files, milestones and template, progress updates and comments, change Lecturer, cancellation requests and L-02 filters. Evidence per FR above; full suites: 141 backend, 139 frontend unit, Playwright on Chrome and Edge. | M11–M14 |
