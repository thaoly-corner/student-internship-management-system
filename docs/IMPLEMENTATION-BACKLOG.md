# SIMS — Implementation Backlog

> Prompt 4 deliverable, 2026-11-03. **Status: APPROVED** with [ARCHITECTURE.md](ARCHITECTURE.md) on 2026-11-04 (DEC-12).
>
> **How to use it:**
> - **One module per Prompt 5 run.** Run them in order; a module is finished only when its "Done when" checks pass and their test evidence is linked in [REQUIREMENT_COVERAGE_BASELINE.md](REQUIREMENT_COVERAGE_BASELINE.md).
> - **Order and screens:** modules follow increments I1 → I4. Must FRs come before Should FRs inside a module. Screens grow per DEC-06 (later FRs join an existing screen in their own increment, with no placeholders).
> - **Labels:** (S) Should, (C) Could. PA-xx is a working assumption pending team review.
> - **Every module includes** backend, API, frontend, Vietnamese strings, tests and a browser check at 1366×768. "Mock" never counts as Done (DEC-01).
> - **Jira:** module IDs (M00…) are proposals. Replace them with Jira IDs when the team creates them, and keep the FR IDs alongside.

## Increment I1 — foundation, access, postings, homes core

### M00 · Backend foundation

> **Status: DONE (2026-11-05).** Beyond what M02 delivered:
> - `audit_log` (V2), append-only through a DB trigger that refuses UPDATE, DELETE and TRUNCATE (A7);
> - `AuditService` with MANDATORY transaction propagation;
> - the 409 `STALE_STATE` mapping;
> - the restart-persistence test (`PersistenceAcrossRestartTest`);
> - a gitleaks secret scan in CI, with two reviewed test-fixture false positives in `.gitleaksignore`.
>
> **Deviation:** A7 is enforced with a trigger rather than DB role privileges, so it also holds on a single-user local or demo database.
- **Scope:**
  - **Dependencies and build:** add Spring Security, Flyway and Testcontainers (A2) and the Maven wrapper (PA-23).
  - **Configuration:** profiles `dev` and `seed`; `Clock` bean for Asia/Ho_Chi_Minh; CSRF.
  - **Error model:** `ProblemDetail` handler with `messages_vi.properties`; `BusinessRuleException`.
  - **Data and infrastructure:** `audit_log` table and `AuditService`; Flyway `V1__baseline.sql` with every table in ARCHITECTURE §8.
  - **CI:** run `./mvnw verify` with Testcontainers and add gitleaks.
- **FR / NFR:** FR-66 (framework), FR-67, FR-69 (infrastructure), NFR-02 (framework), NFR-03, NFR-09 (no secrets), NFR-10 (infrastructure)
- **Done when:**
  - the migration applies on PostgreSQL 16 in Testcontainers;
  - an unknown `/api/**` path returns 403 (default deny);
  - an error response has the contract shape with a Vietnamese message;
  - a context restart against the same DB keeps the rows (NFR-03 harness);
  - CI is green.
- **Depends on:** —

### M01 · Frontend foundation and design system base

> **Status: DONE (2026-11-05).**
> - **Helpers:** `lib/format.js` (dates, decimal comma, counts, week labels).
> - **Components:** `Field` frame, `Select`, `TextArea`, `DateField`, `StatusPill`/`FlagChip`, `Skeleton`, `EmptyState`, `BlockError`, `ReadOnlyBanner`, `ConfirmDialog`, `Tabs` (query-aware), `FilterBar`, `DataTable`.
> - **Gallery:** a dev-only gallery at `/_thu-vien`, excluded from production builds.
> - **Tests:** component state tests; a Playwright and axe gallery check in Chrome and Edge.
>
> **Deferred:** the `DateField` calendar button, a typed field ships first (it accepts `3/8/2026`, `03-08-2026` and ISO).
- **Scope:**
  - **Dependencies and tooling:** add the libraries (A2); configure ESLint and Vitest; add the Vite `/api` proxy.
  - **Base files:** `index.html` with `lang="vi"`; self-hosted Be Vietnam Pro; `tokens.css` from the DESIGN.md frontmatter; `strings/vi.js` glossary; `lib/format.js`; the `api/http.js` wrapper (CSRF, `ApiError`, 401 handling).
  - **Base components:** `AppShell`, `SideNav`, `Breadcrumb`, `PageHeader`, `Button`, `TextField`, `TextArea`, `Select`, `DateField`, `StatusPill`, `FlagChip`, `Notice`, `Skeleton`, `EmptyState`, `BlockError`, `ErrorSummary`, `ConfirmDialog`, `DataTable`, `FilterBar`, `Tabs`.
  - **Accessibility:** a Playwright and axe smoke test.
- **FR / NFR:** NFR-08 (catalogue), NFR-07 (harness), DESIGN.md
- **Done when:**
  - every base component has a test for its states;
  - `npm run lint`, `npm test` and `npm run build` pass;
  - the component gallery route (dev only, excluded from the production build) renders all states at 1366×768;
  - axe reports no critical issues.
- **Depends on:** —

### M02 · Authentication, session, RBAC, X-01, X-02

> **Status: DONE (2026-11-05).** Evidence is in REQUIREMENT_COVERAGE_BASELINE (FR-01 to FR-04).
> - **Built first, out of order:** M02 was requested before M00 and M01, so it built only the parts of them that login needs.
>   - From **M00:** the Maven wrapper; the Security, Flyway and Testcontainers dependencies; the `ProblemDetail` error contract with `messages.properties`; the `Clock` bean; the `app_user` migration; CI using `./mvnw`.
>   - From **M01:** the router, React Query, tokens and fonts, the string catalogue, the `http.js` wrapper, and `AppShell`, `Button`, `TextField`, `Notice`, `ErrorSummary` and `PageHeader`.
> - **Still open in M00:** `audit_log`, the restart-persistence test, gitleaks.
> - **Still open in M01:** the remaining base components and the component gallery.
> - **Deviation:** the schema is built **one migration per module** (`V1__app_user.sql` …) instead of a single all-tables baseline. Tables appear with the module that owns them.
- **Scope:**
  - **Authentication:** login, logout and `me`; BCrypt; 30-minute idle timeout; session fixation protection.
  - **Authorization:** `AccessPolicy` scaffolding; the RBAC test harness (role × endpoint matrix).
  - **Frontend:** `RequireSession` and `RequireRole` guards; role nav maps (PAGE-LAYOUTS §2); X-01; X-02 with its 401, 403, 404 and 500 variants.
- **FR / NFR:** FR-01, FR-02, FR-03, FR-04, NFR-01, NFR-09
- **Done when:**
  - each role logs in and lands on its home route (an empty core is fine);
  - a wrong password shows "Email hoặc mật khẩu không đúng.";
  - after logout every API call returns 401;
  - a direct URL to another role's screen shows X-02 (403), and its API call is refused;
  - the session-timeout setting is tested;
  - the password column holds BCrypt hashes.
- **Depends on:** M00, M01

### M03 · Seed and reference data

> **Status: DONE (2026-11-05).**
> - **Data:** V3 migration with `term`, `company` (plus `app_user.company_id`, which must be set for Company users only), `milestone_template_item` and `evaluation_criterion`.
> - **Read API:** `GET /api/v1/terms`, scoped per role on the server.
> - **Seed:** `SeedData` (fictional, dates relative to the seed day) loaded by `SeedRunner`. In the seed profile, the start-up migration resets the schema first, so a database left from an older seed cannot fail a new constraint.
> - **Docs:** the README and README.vi pair now include the run and seed steps.
> - **Deferred:** student profile data belongs to M04 (`student_profile` table).
- **Scope:**
  - **Seed runner:** `SeedRunner` with the `seed` profile and the anchor date; `SIMS_SEED_PASSWORD`.
  - **Data:** terms (one Open, one Closed; DEC-08), companies, users of every role, the milestone template (5 items), and the evaluation criteria (Appendix A proposal).
  - **Growth:** the seed is extended in every later module with that module's scenarios.
  - **Read API:** `GET /terms` (role-scoped).
- **FR / NFR:** FR-70 (base), FR-78, FR-34 (data)
- **Done when:**
  - running the seed twice gives the same data set (a test compares the counts and key records);
  - the README seed steps are drafted;
  - names are visibly fictional.
- **Depends on:** M00, M02

### M04 · Student profile (S-02)

> **Status: DONE (2026-11-05).**
> - **Data:** V4 `student_profile` (unique student ID); full name and email stay on `app_user` (PA-16, PA-21).
> - **API:** `GET/PUT /api/v1/me/student-profile`, for Students only, always using the caller's own id.
>   - Uniqueness: both fields are reported in one response, with a DB backstop.
>   - Conflicts: a stale version gets 409 `STALE_STATE`.
>   - Session: it is refreshed so the shell shows the saved name and email.
> - **S-02 screen:**
>   - a 720px form and a rules column;
>   - client checks that mirror the server's;
>   - a confirmation before the login email changes (PA-21);
>   - an unsaved-changes guard, including browser reload;
>   - loading, error, stale and saved states.
> - **Seed:** 14 student profiles. Classes, majors and skills are sample values; phones are left empty.
- **Scope:** `GET/PUT /me/student-profile`, with email = login email (PA-21) and uniqueness checks, and the S-02 form with its email-change confirmation.
- **FR:** FR-05, FR-06, FR-07
- **Done when:**
  - edits persist across logout and login and across a server restart;
  - a duplicate MSSV or email, or a bad email format, is refused with a Vietnamese field message and nothing is saved;
  - other roles get 403.
- **Depends on:** M03

### M05 · Postings: company create, edit and list; coordinator review (C-02, C-03, K-02)

> **Status: DONE (2026-11-05).**
> - **Data:** V5 `posting`, with DB CHECKs for FR-10 and for a rejection needing its reason.
> - **API:** `/api/v1/postings` list, counts, detail, create, update, publish and reject, scoped per role on the server.
>   - Company: its own company only. Student: Published postings of Open terms only. Lecturer: no access.
>   - Refusals: a closed term is refused (PA-19); optimistic version checks; review-queue info for the Coordinator.
> - **Audit:** submitted, resubmitted, published and rejected postings are recorded.
> - **Screens:**
>   - C-02 with status tabs and counts;
>   - a read-only Company posting view;
>   - the C-03 create/edit form, with an unsaved-changes guard;
>   - the K-02 queue list (search plus tabs) and the K-02 review page (confirm dialogs, reason required, QueueNext);
>   - a sidebar count badge for Pending postings.
> - **Seed:** postings in every review status go through `PostingService`, so they leave real audit rows.
> - **Session:** `/auth/me` now includes `companyId` and `companyName`.
> - **Deviation:** `audit_log.actor_id` no longer has a foreign key (V5). An append-only trail must outlive the rows it names.
> - **Deferred, per DEC-06:** Closed postings and FR-15 "Đóng tin" (M10); the FR-80 term filter on K-02 (M10).
- **Scope:**
  - **Model:** the posting entity and its transitions; `location` and `work_mode` (PA-34).
  - **Company endpoints:** create (Pending), edit while Pending or Rejected (a Rejected posting returns to Pending), and list its own postings.
  - **Coordinator endpoints:** list by status and publish or reject (reason required), with `QueueNext`.
  - **Screens:** C-02 tabs, C-03 form with the FR-10 messages, K-02 list and review.
  - **Rules:** Students see Published postings of Open terms only (an API test even before S-03 exists); closed terms accept no new postings (PA-19).
  - **Audit:** publish and reject are audited.
- **FR:** FR-09, FR-10, FR-11, FR-12, FR-13, FR-14 (S)
- **Done when:**
  - every transition is tested, including the illegal ones;
  - rejecting without a reason is refused;
  - company A cannot see or edit company B's postings;
  - the K-02 queue loads the next Pending posting after a decision.
- **Depends on:** M03

### M06 · Role homes, core and I1 panels (S-01, C-01, L-01, K-01)

> **Status: DONE (2026-11-05).**
> - **Homes (`RoleHome`):**
>   - every role lands on its home with its built shortcuts;
>   - C-01: a postings-by-status `CountGroup` (each count links to the filtered C-02 list) and "Tin bị từ chối cần sửa";
>   - K-01: the open term, the Pending-postings count (links to K-02) and the oldest Pending postings;
>   - S-01 and L-01: landing page only in I1, with no placeholder panels (DEC-06).
> - **Tests:**
>   - counts equal list totals: a backend test plus an E2E check against the real database;
>   - NFR-12 three-click paths in E2E;
>   - an axe check on every home.
> - **Deviation:** no separate `/home/summary` endpoint yet. The I1 panels reuse `/postings/counts` and `/postings`, so the home numbers come from the same queries as the lists they open. A summary endpoint is added when a home first needs data from several modules (I2).
> - **Accessibility fix:** a count link's name now starts with its visible text (`label-content-name-mismatch`).
- **Scope:** `GET /home/summary`, landing pages with navigation and shortcuts (DEC-07), C-01's postings-by-status panel, K-01's Pending-postings count, and the FR-68 `Notice` pattern wired into M04 and M05.
- **FR:** FR-68 (S), FR-65 (S, part)
- **Done when:**
  - each Must function of M02–M05 is reachable within 3 clicks of its home (NFR-12);
  - the counts equal the filtered list totals (a test);
  - real zeros show "0".
- **Depends on:** M04, M05

## Increment I2 — applications, decisions, placements, terms

### M07 · Browse, apply and my applications (S-03, S-04, S-05)

> **Status: DONE (2026-11-05).** Evidence: `ApplicationApiTest`, `applications.test.jsx`, `e2e/applications.spec.js`.
> - **Data:** V6 `application` with unique (student, posting) (PA-18), and CHECKs tying the decided and withdrawn fields to the status.
> - **API:** `POST /postings/{id}/applications`, `GET /applications` (own, Open terms only, FR-80), `POST /applications/{id}/withdraw`. Posting responses for Students carry `student.myApplication` and `student.applyBlock`, the server's own refusal sentence, so S-03 and S-04 state the rule the POST enforces.
> - **Screens:** S-03 (filters in the URL), S-04 (apply panel, confirmation, refusal inside the dialog), S-05 (withdraw), and the S-01 "Đơn ứng tuyển" panel.
> - **Refusal codes:** `ALREADY_APPLIED`, `POSTING_NOT_PUBLISHED`, `TERM_CLOSED_FOR_APPLICATIONS`, `DEADLINE_PASSED`, `APPLICATION_WINDOW_CLOSED`, `APPLICATION_NOT_PENDING`. The error contract now fills `{0}` placeholders (dates, term name).
> - **Choices to review:** applying to a Pending or Rejected posting answers 404 (Students never see them); only a Closed posting gives `POSTING_NOT_PUBLISHED`. S-05 lists Open-term applications only (FR-80 read literally).
- **Scope:** browsing with (S) filters by keyword, company and work mode; apply with confirmation; refusals for not Published (FR-20), duplicate (FR-19, PA-18), deadline or window closed (FR-21, S, inclusive per PA-22) and closed terms; S-05 with (S) withdraw; read-only posting detail from S-05 (PA-31); S-01 applications panel.
- **FR:** FR-16, FR-17 (S), FR-18, FR-19, FR-20, FR-21 (S), FR-22, FR-23 (S)
- **Done when:**
  - every refusal is tested at the API and shown in the UI with its Vietnamese message;
  - an application starts Pending with a submission date;
  - withdrawing changes it to Withdrawn and keeps the record;
  - a Student cannot change status by any other route (FR-29 test).
- **Depends on:** M05, M06

### M08 · Application decision (K-03, K-04, X-04)

> **Status: DONE (2026-11-05).** Evidence: `ApplicationDecisionApiTest` (including NFR-04 with real threads), `SeedRunnerTest`, `applications.test.jsx`, `e2e/applications.spec.js`.
> - **Data:** V6 `placement` (code `TT-yyyy-nnnn`; partial unique `(student_id, term_id) WHERE status <> 'CANCELLED'`) and `milestone` (copied from the template, FR-35).
> - **Approve:** locks the application, then the posting row; re-checks the closed term (PA-19), BR2 and slots; creates the placement and its milestones in one transaction. A concurrent BR2 race is caught at the index (`ACTIVE_PLACEMENT_IN_TERM_NOW`).
> - **API:** `GET /applications` (filters), `/applications/counts`, `/applications/{id}`, `approve`, `reject`, `GET /lecturers`, `GET /students/{id}/profile` (X-04).
> - **Screens:** K-03; K-04 (checks, Lecturer select, note, QueueNext with the decision summary); the X-04 page; the K-01 "Đơn chờ xét duyệt" count and the K-03 sidebar badge.
> - **Seed:** 9 applications through `ApplicationService`: every status, the BR2 case, the slots-full case, and one placement without a Lecturer.
> - **Deviation:** no separate `/eligibility` endpoint; the checks and the refusal sentence are part of `GET /applications/{id}`.
> - **Deferred:** new placements stay `APPROVED`; the move to In progress on the start date is M17 (PA-15, PA-22b).
- **Scope:**
  - **Coordinator list:** filters by status, posting, student and term (FR-80, S).
  - **Eligibility endpoint:** checks BR2 (FR-27), slots (FR-28, S) and Pending.
  - **Approve:** approval runs in one transaction. It creates the placement (planned end = posting end; start = posting start, PA-15) and copies the milestone template with due dates (FR-35, implemented here because placements are born here). The Lecturer can be assigned now or later (FR-75 part).
  - **Reject:** an optional note.
  - **Audit:** the decision record (FR-30) is audited.
  - **Screens:** X-04 read-only and embedded; `QueueNext`; the BA-13 behaviour (PA-04).
- **FR / NFR:** FR-08, FR-24, FR-25, FR-26, FR-27, FR-28 (S), FR-29, FR-30, FR-35, FR-69 (decisions), FR-80 (S, applications), NFR-04
- **Done when:**
  - two concurrent approvals for one student and term: exactly one succeeds (Testcontainers);
  - the BR2 message shows in K-04;
  - a full posting refuses approval;
  - an approved application has a placement with copied milestones;
  - a Lecturer opening a non-assigned student's X-04 gets 403.
- **Depends on:** M07

### M09 · Placements core (K-05, K-06 base, C-04, L-02 base)

> **Status: DONE (2026-11-06).** `PlacementApiTest` verifies role-scoped SQL lists/details, initial Lecturer assignment, stale/concurrent writes, cancellation with reason/actor/time, terminal read-only states, and BR2/slot release. `placements.test.jsx` and `e2e/placements.spec.js` cover the real screens and Chrome/Edge journeys with axe checks.
> - K-05 filters and pagination; K-06 dossier, assignment, cancellation and audit; C-04/L-02 scoped lists; placement panels/counts on all role homes.
> - Seed includes a cancelled placement with its approved application and copied milestones retained.
> - Later-increment tabs, completion strips, evaluation actions and X-03 links remain scheduled in their owning modules (DEC-06).
- **Scope:**
  - **Placement API:** list and detail, scoped per role (FR-31); assign a Lecturer (FR-75), with the "Lecturer needed" flag and filter; cancel a placement (reason required; it no longer counts for BR2 or slots; FR-32).
  - **K-05:** tabs and filters (term, FR-80, S).
  - **K-06:** dossier cover and tabs (Lịch sử: `AuditList`), with the action rail rows for "Phân công" and "Hủy thực tập".
  - **C-04 and L-02:** scoped lists.
  - **Panels:** S-01 placement panel; C-01 and L-01 counts; K-01 counts for Pending applications and Lecturer needed.
- **FR:** FR-31, FR-32, FR-75, FR-80 (S, placements), FR-22 (panel), FR-65 (S, part)
- **Done when:**
  - a Lecturer sees only assigned placements and a Company only its own (API matrix);
  - cancelling frees BR2 so a new approval succeeds;
  - a cancelled placement is read-only with its reason, actor and date;
  - the audit rows exist.
- **Depends on:** M08

### M10 · Close postings and manage terms (FR-15, K-08)

> **Status: DONE (2026-11-06).** `TermManagementApiTest` verifies CRUD/status, field validation, stale versions, role scope, historical filters, and concurrent closing/intake. `terms.test.jsx` and `e2e/terms.spec.js` cover K-08, closing Published postings and the K-02 term filter.
> - Company/Coordinator close Published postings with confirmation; Pending applications remain decidable (PA-19).
> - K-08 creates/edits terms and opens/closes them. Closing is independent of the date window and preserves child records/statuses.
> - Intake holds shared term locks; term edits/closing take exclusive locks. Closing a posting shares the posting lock used by intake/approval, so checks and writes remain atomic.
> - Postings list/count endpoints accept `termId`; K-02 retains it across tabs and pagination. Student visibility stays limited to Open terms.
> - The earlier-term seed posting is Closed through the real service. Full I2 handoff: `docs/I2-IMPLEMENTATION.md`.
- **Scope:** Company or Coordinator close a Published posting, after which it accepts no applications; K-08 create, edit, open and close terms, where a closed term stays readable and blocks new postings and applications (PA-19); FR-80 term filter on K-02.
- **FR:** FR-15 (S), FR-79 (S), FR-80 (S, postings)
- **Done when:**
  - applying to a Closed posting is refused;
  - a Closed term refuses new postings and applications but lists its data;
  - Students never see Closed terms.
- **Depends on:** M05, M07

## Increment I3 — progress, documents, milestones

### M11 · Files and documents (S-08 documents)
- **Scope:** `stored_file`, `FileStorage` and `FileValidator`; authorized download; S-08 "Tài liệu liên quan" upload with title, list, download and delete (PA-30); the `FileField` component.
- **FR / NFR:** FR-44, FR-45, NFR-05
- **Done when:**
  - exactly 10 MB is accepted;
  - 10 MB + 1 byte, a `.pdf` that is really a PNG, and a `.exe` are refused with messages;
  - another student's file returns 403 or 404;
  - nothing is written to disk on refusal.
- **Depends on:** M09

### M12 · Milestones (S-06, K-07, L-03)
- **Scope:**
  - **S-06:** the dossier with `MilestoneList` (due dates and overdue flag, FR-39, S); "Đánh dấu hoàn thành" with text or file evidence (PA-29), refused without a Lecturer (FR-76, BR8) with the S-06 notice; the S-01 next-milestone panel.
  - **K-07 (S):** template editing; changes apply to new placements only (PA-33).
  - **L-03 (S):** add, edit and remove open milestones.
- **FR:** FR-34, FR-36 (S), FR-37 (S), FR-38, FR-39 (S), FR-76 (milestones)
- **Done when:**
  - completing a milestone with no Lecturer is refused at the API and in the UI;
  - completed milestones are immutable;
  - editing the template does not change existing placements.
- **Depends on:** M09, M11 (file evidence)

### M13 · Progress updates and comments (S-07, X-05)
- **Scope:**
  - **Updates:** reporting weeks (PA-17); create and edit with all fields required (FR-40); one per week (FR-41, S); edit until the next Monday; refusal without a Lecturer (FR-76).
  - **X-05:** read view and Lecturer comments (FR-43); documents and current final report section for staff (FR-46, PA-11).
  - **Panels:** L-01 "Báo cáo chờ nhận xét"; L-02 column.
- **FR:** FR-40, FR-41 (S), FR-42, FR-43, FR-46, FR-76 (updates)
- **Done when:**
  - a second update in the same week is refused;
  - an edit after the week closes is refused;
  - only the assigned Lecturer can comment, and each comment keeps author, text and date;
  - the Student sees the comments.
- **Depends on:** M11, M12

### M14 · Change Lecturer, cancellation requests, lecturer list filters
- **Scope:**
  - **Change Lecturer (FR-33, S):** voids the old Lecturer's draft evaluation and removes their access (PA-20).
  - **Cancellation request (FR-77, S):** the Student sends it from S-06; K-06 accepts it (cancel with reason) or declines it (note required, PA-27); one Open request at a time; the K-01 "Yêu cầu hủy đang mở" count.
  - **Filters:** L-02 filter and sort by class, status and overdue (FR-74, S).
- **FR:** FR-33 (S), FR-77 (S), FR-74 (S), FR-65 (S, part)
- **Done when:**
  - after a change the old Lecturer gets 403;
  - a second Open request is refused;
  - the Student cannot change placement status;
  - the audit rows exist.
- **Depends on:** M13

## Increment I4 — final report, evaluations, completion, trace

### M15 · Final report (S-08 final report)
- **Scope:** submit and resubmit (version n+1, latest current) until Completed (FR-47, FR-48); the `VersionList` with metadata only (PA-12). **FR-49 (C) is not built unless you approve it**: earlier versions are kept in the DB, but the UI does not offer downloads of earlier versions.
- **FR:** FR-47, FR-48 (FR-49 C, gated)
- **Done when:**
  - each resubmission increments the version;
  - submitting after Completed is refused;
  - the current version is downloadable by staff in scope.
- **Depends on:** M11

### M16 · Evaluations (C-05, L-04, reopen)
- **Scope:**
  - **Evaluation API:** criteria from `evaluation_criterion`; Draft save, then submit only when all criteria are scored (decimal, 0–10, one decimal; DEC-04, PA-05); read-only after submission; status and date shown (FR-55).
  - **Who can evaluate:** only own-company users (FR-52) and the assigned Lecturer (FR-54).
  - **Reopen (FR-56, S):** a Coordinator reopen with a reason, only before Completed (PA-22b).
  - **Screens:** C-04 evaluation links; L-02 links; C-01 and L-01 "Đánh giá cần nộp" panels.
- **FR:** FR-50, FR-51, FR-52, FR-53, FR-54, FR-55, FR-56 (S)
- **Done when:**
  - submitting with a missing criterion is refused;
  - a submitted evaluation cannot be edited;
  - another company's user gets 403;
  - a draft does not count for completion.
- **Depends on:** M09, M14

### M17 · Completion engine and period control (K-06 I4 rows, K-05 attention)
- **Scope:**
  - **Engine:** `CompletionService` triggers and the daily scheduler (DEC-09, PA-22b); Approved → In progress on the start date (PA-15).
  - **K-06 rows:** change the planned end date (FR-59, reason required, affects only that placement); the period-ended override (PA-07).
  - **Display:** completion conditions shown per placement (FR-62) in the cover and `CompletionMini`; the K-05 "Cần chú ý" tab and flag; the K-01 attention count, which completes FR-65.
- **FR:** FR-58, FR-59, FR-60, FR-61, FR-62, FR-65 (S, complete)
- **Done when:**
  - with a fixed clock, a placement completes exactly when all four conditions hold after the period ends, and never before;
  - scores are never consulted (a test with a minimum score of 0);
  - an override flips `period_ended` and is audited;
  - changing one placement's end date does not touch the posting or other placements.
- **Depends on:** M15, M16

### M18 · Trace and results (X-03, S-09)
- **Scope:** `GET /placements/{id}/trace` scoped per role (FR-64; Company limited; no scores for the Student before Completed, PA-13); X-03 `LifecycleTrace` and `ScoreSummary` (FR-63: Company mean, Lecturer mean, overall result rounded to 0,5); S-09 (S) with both evaluations after Completed (FR-57).
- **FR:** FR-57 (S), FR-62, FR-63, FR-64
- **Done when:**
  - each role's trace matches its scope in API tests;
  - the rounding test cases pass (8.25 → 8.5, 7.75 → 8.0, 7.2 → 7.0);
  - the result is labelled informational.
- **Depends on:** M17

### M19 · Final QA and hardening
- **Scope:**
  - **End-to-end suite:** Playwright E2E across AC1–AC13 on Chrome and Edge at 1366×768.
  - **Accessibility:** an axe pass on every screen.
  - **Performance:** an NFR-06 timing run on the seed set.
  - **Navigation:** an NFR-12 click audit.
  - **Language:** an NFR-08 string scan.
  - **Runnability:** a clean-checkout run by a team member who did not write the README (NFR-11).
  - **Docs:** update the README and README.vi pair; complete the coverage checklist; run Prompts 06 and 07.
- **FR / NFR:** NFR-06, NFR-07, NFR-08, NFR-11, NFR-12, FR-70 (complete)
- **Done when:** every Must FR is Done with linked evidence, and the gaps are listed honestly.
- **Depends on:** all

## Not scheduled

These are not scheduled unless you approve them:
- **FR-71 (C)** simulated email: not planned.
- **FR-72 (C)** CSV import screen and **FR-73 (C)** dashboard charts: excluded by inventory §4.
- **FR-49 (C)** earlier final-report versions: gated inside M15.

## FR → module coverage check

Every FR from FR-01 to FR-80 has exactly one owning module. Partial deliveries are noted.

| FRs | Module |
|---|---|
| FR-01, FR-02, FR-03, FR-04 | M02 |
| FR-05, FR-06, FR-07 | M04 |
| FR-08 | M08 |
| FR-09, FR-10, FR-11, FR-12, FR-13, FR-14 | M05 |
| FR-15 | M10 |
| FR-16 to FR-23 | M07 |
| FR-24 to FR-30, FR-35 | M08 |
| FR-31, FR-32, FR-75 | M09 |
| FR-33, FR-74, FR-77 | M14 |
| FR-34 | M03 (data), M12 |
| FR-36, FR-37, FR-38, FR-39 | M12 |
| FR-40, FR-41, FR-42, FR-43, FR-46 | M13 |
| FR-44, FR-45 | M11 |
| FR-47, FR-48, FR-49 (C, gated) | M15 |
| FR-50 to FR-56 | M16 |
| FR-57, FR-63, FR-64 | M18 |
| FR-58, FR-59, FR-60, FR-61, FR-62 | M17 (FR-62 shown again in M18) |
| FR-65 | M06 (started) → M09 → M14 → M17 (complete) |
| FR-66, FR-67 | M00 (framework), enforced in every module |
| FR-68 | M06, then every module's confirmations |
| FR-69 | M00 (infrastructure), then each module's audited actions |
| FR-70 | M03, extended each module, completed in M19 |
| FR-71, FR-72, FR-73 | Not scheduled (Could) |
| FR-76 | M12 (milestones), M13 (updates) |
| FR-78 | M03 |
| FR-79 | M10 |
| FR-80 | M08 (applications), M09 (placements), M10 (postings) |

**Note on increments.** Two FRs move earlier than their SRS increment because they depend on records created there:
- FR-35 (SRS I3) moves to M08 (I2), because milestones must be copied the moment a placement is created.
- FR-34's data moves to M03 (I1).

Both follow DEC-06 (FR increment is authoritative for behaviour, but data a later FR needs must exist). Please confirm (A9 in ARCHITECTURE §13).
