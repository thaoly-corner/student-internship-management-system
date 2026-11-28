# SIMS — Architecture

> Prompt 4 deliverable, 2026-11-03. **Status: APPROVED** by the project owner on 2026-11-04 (DEC-12 to DEC-14). A4 (file storage) is provisional, and A6 (demo) is fixed as two processes, with the single JAR optional.
>
> **Inputs:**
> - SIMS-SRS v0.3 (takes precedence);
> - [DECISION_LOG.md](DECISION_LOG.md): DEC-01 full stack, DEC-06/07 increments and home screens, DEC-09 completion timing, DEC-10/11 design;
> - [PROPOSED_ANSWERS.md](PROPOSED_ANSWERS.md): PA-xx working assumptions, cited where used;
> - [DESIGN.md](../DESIGN.md), [COMPONENT-INVENTORY.md](COMPONENT-INVENTORY.md) and [PAGE-LAYOUTS.md](PAGE-LAYOUTS.md).
>
> Implementation order and tasks: [IMPLEMENTATION-BACKLOG.md](IMPLEMENTATION-BACKLOG.md). Items needing your approval are collected in **§13**.

## 1. System overview

```text
Browser (Chrome / Edge, 1366×768)
  └─ React 19 SPA (Vite 8)   ── same-origin /api/v1/* (JSON, multipart) ──┐
                                                                         ▼
                                     Spring Boot 3.5 (Java 21) — one deployable
                                       ├─ Spring Security: session cookie, CSRF, RBAC
                                       ├─ Domain modules (services own every business rule)
                                       ├─ Scheduler (daily completion / in-progress check)
                                       ├─ File storage (local disk, metadata in DB)
                                       └─ Spring Data JPA ── PostgreSQL 16+ (Flyway migrations)
```

- **The stack is kept as the SRS and the repository define it** (DEC-01). The repo is already a monorepo with `frontend/` (React 19.3, Vite 8, plain JSX) and `backend/` (Spring Boot 3.5.16, Java 21, Maven, JPA, Validation, the PostgreSQL driver). Nothing is substituted.
- **The backend is the source of truth for permissions, validation, persistence, files and audit.** The SPA never decides whether an action is allowed. It renders what the API allows and shows the API's refusal. Hidden navigation is cosmetic (FR-03, NFR-01).
- **No mock backend in the product.** Frontend component tests use MSW fixtures as a test tool only. They are never shipped and never described as backend behaviour.

## 2. Repository layout (target)

```text
backend/
  pom.xml                       + security, flyway, testcontainers (§13 A2)
  mvnw, .mvn/                   Maven wrapper (PA-23)
  src/main/java/com/sims/
    SimsApplication.java
    common/   config, clock (Asia/Ho_Chi_Minh), error (ProblemDetail), web (paging), validation
    security/ SecurityConfig, CurrentUser, AccessPolicy (scope checks), password hashing
    audit/    AuditLog entity, AuditService (append-only)
    files/    StoredFile entity, FileStorage (local disk), FileValidator (PDF/DOCX ≤10 MB)
    user/ term/ company/ student/
    posting/ application/ placement/ cancellation/
    milestone/ progress/ document/ finalreport/ evaluation/ completion/
    home/     role summaries (DEC-07)
    seed/     SeedRunner (profile "seed")
  src/main/resources/
    application.properties, application-dev.properties, application-seed.properties
    db/migration/V1__app_user.sql …   (Flyway; one migration per module, added with the module that owns the tables)
    messages_vi.properties             (every user-facing error message)
  src/test/java/com/sims/…              unit, web (MockMvc), integration (Testcontainers)
frontend/
  package.json                  + react-router, @tanstack/react-query, lucide-react, @fontsource/be-vietnam-pro,
                                  vitest, @testing-library/react, msw, @playwright/test, eslint (§13 A2)
  src/
    app/        main.jsx, router.jsx, providers, AppShell, route guards
    api/        http.js (fetch wrapper, CSRF, error mapping), one file per module (postings.js …)
    features/   auth, home, postings, applications, placements, milestones, progress,
                documents, final-report, evaluations, trace, terms, template
    components/ design-system components (COMPONENT-INVENTORY names)
    styles/     tokens.css (DESIGN.md frontmatter), base.css
    strings/    vi.js: the UI string catalogue (glossary terms, messages)
    lib/        format.js (dd/MM/yyyy, decimal comma, week labels), dates.js
  e2e/          Playwright specs (Chrome + Edge, 1366×768)
docker-compose.yml              optional PostgreSQL 16 for local dev (§13 A6)
```

## 3. Backend architecture

### 3.1 Layers per module

`web` (controller + request/response DTOs) → `service` (transaction, business rules, authorization scope) → `domain` (JPA entities, enums, invariants) → `repository` (Spring Data JPA).

- Controllers stay thin: they bind, validate shape (`@Valid`) and call one service method. They never return entities; responses are DTOs that carry what the role may see.
- **Services own every rule**: BR1–BR9, state transitions and the FR refusals. Each rule check throws a `BusinessRuleException(code)`, which maps to a Vietnamese message (§6).
- Modules call each other only through services. For example, `ApplicationService.approve` calls `PlacementService.createFromApplication`, which calls `MilestoneService.copyTemplate` (FR-35). Repositories are not shared across modules.
- **State machines** are written as explicit transition methods on the entities. An illegal transition throws, which gives a single place to test it (status models, SRS §4):
  - `Posting.publish()`, `reject(reason)`, `close()`, `resubmit()`;
  - `Application.approve()`, `reject()`, `withdraw()`;
  - `Placement.start()`, `complete()`, `cancel(reason)`;
  - `Evaluation.submit()`, `reopen()`.

### 3.2 Time

A `Clock` bean is fixed to `Asia/Ho_Chi_Minh`. Every "today" comparison goes through it: deadlines (inclusive, PA-22), `period_ended`, weeks (PA-17), and the In progress transition. Tests inject a fixed clock.

### 3.3 Completion engine (DEC-09, PA-22b)

`CompletionService.evaluate(placementId)` runs only when the period has ended (FR-58: override first, otherwise today ≥ planned end date). It checks the four conditions by presence (FR-60):
1. the period has ended;
2. a current final report exists;
3. a Submitted Company evaluation exists;
4. a Submitted Lecturer evaluation exists.

Scores are never read (FR-61). When all four hold, the placement is set to `COMPLETED` and audited with the actor "Hệ thống".

**Triggers:**
- **After the commit** of a final-report submission, an evaluation submit or reopen, a period override, or a planned-end-date change. These run synchronously, inside the same request after the main change.
- **A daily scheduled job** at 00:05 Asia/Ho_Chi_Minh, also run once when the application starts (not under the seed profile). It covers placements whose period ends purely by date, and it moves Approved placements to In progress on their start date (PA-15).

Completed is final: reopening an evaluation is refused after Completed (PA-22b).

### 3.4 Concurrency and integrity

| Rule | Mechanism |
|---|---|
| One valid placement per student per term (BR2, NFR-04) | Partial unique index `ux_placement_student_term_active` on `(student_id, term_id) WHERE status <> 'CANCELLED'`. The service checks first and returns a friendly message; the DB guarantees it under concurrent approvals. |
| Slot limit (FR-28, S) | `SELECT … FOR UPDATE` on the posting row inside the approval transaction, then count the non-cancelled placements. |
| "Already decided by someone else" | `@Version` optimistic locking on posting, application, placement, evaluation and cancellation request. A conflict maps to error `STALE_STATE` ("Hồ sơ đã được người khác cập nhật. Vui lòng tải lại."). |
| One application per student per posting (FR-19, PA-18) | Unique `(student_id, posting_id)` |
| One update per placement per week (FR-41, S) | Unique `(placement_id, week_start)` |
| One open cancellation request (PA-27) | Partial unique `(placement_id) WHERE status = 'OPEN'` |
| One live evaluation per type (FR-50, FR-53) | Partial unique `(placement_id, type) WHERE status <> 'VOIDED'` |

### 3.5 Audit (FR-69, NFR-10, PA-14)

`AuditService.record(actor, action, entityType, entityId, reason, old, new)` writes to the append-only `audit_log` table in the same transaction as the change. It covers:
- posting publish and reject;
- application approve and reject;
- Lecturer assign and change;
- planned-end-date change and period override;
- placement cancel;
- cancellation-request accept and decline;
- evaluation submit and reopen;
- final-report submit;
- completion.

Entities also keep the current-state audit columns the SRS names (`decided_by`, `decided_at`, `cancelled_by` and so on). The database role used by the application has no UPDATE or DELETE privilege on `audit_log` (§13 A7).

### 3.6 Files (FR-44, NFR-05)

- **Storage:** local disk under `sims.storage.root` (default `./data/files`, which is git-ignored). Files are kept under a random UUID key, and the original name is stored in the DB. This is the "real file storage" the SRS needs for a local demo; the design leaves room to swap in object storage later.
- **Validation:**
  - **Limits:** `spring.servlet.multipart.max-file-size=10MB` and `max-request-size=50MB`. The SRS sets only a per-file limit, so no file-count limit is invented; the request cap only guards the server. A size of exactly 10 MB (10,485,760 bytes) is accepted; 10 MB + 1 byte is rejected (NFR-05).
  - **Type check:** the file must have a `.pdf` or `.docx` extension, and its first bytes must match. A PDF starts with `%PDF-`. A DOCX is a ZIP archive (starts with `PK\x03\x04`) that contains `[Content_Types].xml` and `word/document.xml`.
  - **Integrity:** a SHA-256 hash is stored.
- **Download:** `GET /api/v1/files/{id}` streams the file with `Content-Disposition: attachment`, after an `AccessPolicy` check that the file's placement is in the caller's scope. File URLs never bypass authorization.
- **Orphan cleanup:** an upload that fails validation is never written to disk.

### 3.7 Seed (FR-70)

- **How to run:** `SeedRunner` runs under the Spring profile `seed`, with the command `./mvnw spring-boot:run -Dspring-boot.run.profiles=seed`. It **resets** the schema (Flyway `clean` + `migrate`, enabled only in that profile) and inserts a deterministic data set.
- **Dates:** they are relative to a seed anchor of "today, Asia/Ho_Chi_Minh", so each scenario stays in the intended state whenever the seed is run. That makes it repeatable.
- **Data set:**
  - **Terms:** one Open (HK1 2026–2027) and one Closed (HK2 2025–2026, readable).
  - **Users:** 1 Coordinator, 3 Lecturers, 3 fictional companies with 1–2 users each (PA-28), and 15 students (the 15th, sv.2212358, was added in M13 for the running-placement demo). I4 adds one Completed placement (sv.2212349) and two ended placements waiting for their Lecturer evaluation (sv.2212352, sv.2212355), both on a back-dated Sông Xanh posting.
  - **Milestone template:** 5 items.
  - **Evaluation criteria:** the Appendix A proposal, 5 Company and 4 Lecturer criteria (OI-4).
  - **Postings in every status:** Pending, Published, Rejected (with a reason) and Closed, including one past its deadline.
  - **Applications in every status:** Pending, Approved, Rejected and Withdrawn, plus one case that triggers BR2 and one where the posting's slots are full.
  - **Placements:**
    - approved and not started;
    - In progress without a Lecturer (BR8);
    - In progress with a Lecturer, with weekly updates and comments;
    - period ended with 3 of 4 conditions (draft Lecturer evaluation), matching the K-06 reference sketch;
    - Completed;
    - Cancelled, with a reason and a handled request;
    - one with an Open cancellation request.
- **Credentials:** passwords are BCrypt-hashed at seed time. The plain demo password comes from the environment variable `SIMS_SEED_PASSWORD`, so no credential is committed (NFR-09). The README documents it.
- **Names are clearly fictional.** No real organisation is presented as real (PRODUCT.md).

## 4. Security and RBAC (FR-01–04, FR-29, FR-31, NFR-01, NFR-09)

### 4.1 Authentication and session
- `POST /api/v1/auth/login` takes an email and password. Spring Security authenticates, issues an **HttpOnly, SameSite=Lax** session cookie, and regenerates the session ID on login. The session idle timeout is `server.servlet.session.timeout=30m` (NFR-09).
- `POST /api/v1/auth/logout` invalidates the session (FR-02). `GET /api/v1/auth/me` returns `{ id, fullName, role, companyId? }`.
- **CSRF** is enabled: `CookieCsrfTokenRepository`, with the SPA sending the `X-XSRF-TOKEN` header on every mutating request.
- **Passwords** are hashed with BCrypt (strength 12, salted). Login errors are generic (X-01), and failed logins are not counted or locked (out of scope).
- **Unauthenticated** API calls return 401 and the SPA routes to X-02 "phiên hết hạn". A call outside the caller's role or scope returns 403 (X-02), or 404 when revealing that the record exists would itself leak scope.

### 4.2 Two layers of authorization, both server-side
1. **Role gate:** `@PreAuthorize("hasRole('COORDINATOR')")` and so on, on every service method, following the SRS §5.2 matrix. **Default deny:** any endpoint without an explicit rule is refused (`anyRequest().denyAll()` after the explicit matchers).
2. **Scope check:** `AccessPolicy` checks ownership on every read and write of a scoped record.
   - Student: only their own profile, applications and placement.
   - Lecturer: only placements where `lecturer_id = me` (FR-31). The previous Lecturer loses access after a change (PA-20).
   - Company: only postings and placements of their own company (FR-11, FR-31, FR-52).
   - Coordinator: everything.

   List queries apply the scope **in the SQL predicate**. They do not filter after loading.

### 4.3 Permission matrix → endpoints

Every row of SRS §5.2 becomes a parameterized MockMvc test (§9.2), with each role × endpoint expecting 200/201, 403 or 404.

| Capability (SRS §5.2) | Student | Company | Lecturer | Coordinator |
|---|---|---|---|---|
| Own profile | `GET/PUT /me/student-profile` | — | — | — |
| Student profiles | — | — | `GET /students/{id}` (assigned) | `GET /students/{id}` |
| Postings | `GET /postings` (Published, Open terms) | `GET/POST/PUT /postings` (own), `POST …/close` | — | `GET /postings`, `POST …/publish \| reject \| close` |
| Applications | `POST /postings/{id}/applications`, `GET /applications` (own), `POST …/withdraw` | — | — | `GET /applications`, `POST …/approve \| reject` |
| Placements | `GET /placements` (own), `POST …/cancellation-requests` | `GET /placements` (own company) | `GET /placements` (assigned) | all, plus `PUT …/lecturer`, `POST …/cancel` |
| Terms | `GET /terms` (Open) | `GET /terms` (Open) | `GET /terms` | `GET/POST/PUT /terms`, `POST …/open \| close` |
| Milestones | `POST /milestones/{id}/complete` (own) | — | `POST/PUT/DELETE` (assigned) | `GET/POST/PUT/DELETE /milestone-template/items` |
| Progress updates | `POST/PUT` (own) | — | `GET` (assigned), `POST …/comments` | `GET` |
| Documents and final report | `POST/DELETE` (own) | — | `GET` (assigned) | `GET` |
| Company evaluation | `GET` (after Completed) | `PUT/POST submit` (own company) | `GET` (assigned) | `GET`, `POST …/reopen` |
| Lecturer evaluation | `GET` (after Completed) | — | `PUT/POST submit` (assigned) | `GET`, `POST …/reopen` |
| Completion / period status | `GET` (own) | `GET` (own company, limited) | `GET` (assigned) | `PUT …/planned-end-date`, `PUT …/period-override` |
| Lifecycle trace | `GET …/trace` (own) | `GET …/trace` (limited: FR-64) | `GET …/trace` (assigned) | `GET …/trace` |

## 5. REST API (`/api/v1`, JSON; multipart where files are sent)

**Conventions:**
- Plural nouns. State changes use explicit action sub-resources (`POST …/approve`), not a generic PATCH of `status`. A client therefore cannot set a status directly (FR-29).
- **Lists:** `?page=0&size=50&sort=field,dir` plus filters. The response is `{ items, page, size, total }`.
- **Dates:** ISO `yyyy-MM-dd` and ISO-8601 date-times with offset in the API. The UI formats them as `dd/MM/yyyy` (DESIGN.md).
- **Scores:** numeric with one decimal in JSON (`8.5`). The UI shows `8,5`.
- **Errors:** RFC 7807 `ProblemDetail`, as described in §6.
- **Concurrency:** mutations carry the entity `version` and return 409 `STALE_STATE` on conflict.

| Module | Endpoints | FRs |
|---|---|---|
| auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | FR-01, FR-02 |
| home | `GET /home/summary`: role-scoped counts and short lists for the DEC-07 panels | FR-65, FR-68, FR-22 |
| terms | `GET /terms?status=`, `POST /terms`, `PUT /terms/{id}`, `POST /terms/{id}/open`, `POST /terms/{id}/close` | FR-78, FR-79 |
| students | `GET /me/student-profile`, `PUT /me/student-profile`, `GET /students/{id}` | FR-05–08 |
| postings | `GET /postings?status=&termId=&companyId=&q=&workMode=`, `GET /postings/{id}`, `POST /postings`, `PUT /postings/{id}`, `POST /postings/{id}/publish`, `POST /postings/{id}/reject {reason}`, `POST /postings/{id}/close` | FR-09–17, FR-80 |
| applications | `POST /postings/{id}/applications`, `GET /applications?status=&termId=&postingId=&student=`, `GET /applications/{id}`, `GET /applications/{id}/eligibility`, `POST /applications/{id}/withdraw`, `POST /applications/{id}/approve {lecturerId?, note?}`, `POST /applications/{id}/reject {note?}` | FR-18–30 |
| lecturers | `GET /lecturers`: for the assign select (Coordinator) | FR-75 |
| placements | `GET /placements?termId=&status=&lecturerNeeded=&attention=&companyId=&lecturerId=&class=&overdue=`, `GET /placements/{id}`, `PUT /placements/{id}/lecturer {lecturerId}`, `PUT /placements/{id}/planned-end-date {date, reason}`, `PUT /placements/{id}/period-override {value, reason}`, `POST /placements/{id}/cancel {reason}`, `GET /placements/{id}/audit`, `GET /placements/{id}/trace`, `GET /placements/{id}/trace/steps` (X-03 LifecycleTrace, scoped per role) | FR-31–33, FR-58–59, FR-62–64, FR-74–75, FR-80 |
| cancellation | `POST /placements/{id}/cancellation-requests {reason}`, `GET /cancellation-requests?status=OPEN`, `POST /cancellation-requests/{id}/accept {reason}`, `POST /cancellation-requests/{id}/decline {note}` | FR-77, FR-32 |
| milestones | `GET /placements/{id}/milestones`, `POST /milestones/{id}/complete` (multipart: `evidenceText?`, `file?`), `POST /placements/{id}/milestones`, `PUT /milestones/{id}`, `DELETE /milestones/{id}`; template: `GET/POST /milestone-template/items`, `PUT/DELETE /milestone-template/items/{id}` | FR-34–39, FR-76 |
| progress | `GET /placements/{id}/progress-updates`, `POST /placements/{id}/progress-updates` (multipart), `GET /progress-updates/{id}`, `PUT /progress-updates/{id}`, `POST /progress-updates/{id}/comments {text}`, `GET /placements/{id}/reporting-weeks` | FR-40–43, FR-76 |
| documents | `GET /placements/{id}/documents` (`{items, canManage}`), `POST /placements/{id}/documents` (multipart: `documentTitle`, `file`; the part is named `documentTitle` so its field errors do not reuse the posting `title` messages), `DELETE /documents/{id}` | FR-44–46 |
| final report | `GET /placements/{id}/final-reports` (version metadata), `POST /placements/{id}/final-reports` (multipart) | FR-47–49 |
| evaluations | `GET /evaluation-criteria?type=`, `GET /placements/{id}/evaluations/{type}`, `PUT /placements/{id}/evaluations/{type}` (save draft), `POST /placements/{id}/evaluations/{type}/submit`, `POST /evaluations/{id}/reopen {reason}` | FR-50–57 |
| files | `GET /files/{id}`: authorized download | FR-46 |

## 6. Validation and error handling (FR-66, NFR-02)

- **Shape:** Bean Validation on request DTOs (`@NotBlank`, `@Email`, `@Min(1)`, `@Size`, `@DecimalMin("0.0") @DecimalMax("10.0") @Digits(integer=2, fraction=1)`).
- **Cross-field rules:**
  - postings: deadline ≤ start < end (FR-10);
  - terms: start < end, and application window open ≤ close.
- **Rules** are checked in services, by code: `ALREADY_APPLIED`, `POSTING_NOT_PUBLISHED`, `DEADLINE_PASSED`, `APPLICATION_WINDOW_CLOSED`, `TERM_CLOSED`, `ACTIVE_PLACEMENT_IN_TERM` (BR2), `NO_SLOTS_LEFT`, `NOT_PENDING`, `LECTURER_REQUIRED` (BR8), `WEEK_ALREADY_REPORTED`, `WEEK_NOT_ALLOWED`, `EDIT_WINDOW_CLOSED`, `CRITERIA_INCOMPLETE`, `EVALUATION_LOCKED`, `PLACEMENT_COMPLETED`, `FILE_TYPE`, `FILE_TOO_LARGE`, `REASON_REQUIRED`, `STALE_STATE`, `OPEN_REQUEST_EXISTS`.
- **One error contract:**

```json
{ "type": "about:blank", "status": 422, "code": "ACTIVE_PLACEMENT_IN_TERM",
  "title": "Không thể duyệt đơn",
  "detail": "Sinh viên đã có một thực tập còn hiệu lực trong kỳ HK1 2026–2027.",
  "fieldErrors": [ { "field": "deadline", "code": "DEADLINE_AFTER_START",
                     "message": "Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập." } ] }
```

- **Status codes:** 400 malformed; 401 unauthenticated; 403 forbidden; 404 not found or out of scope; 409 stale; 413 too large; 422 rule or field violation.
- **Vietnamese messages:** every `message` and `detail` is Vietnamese and comes from `messages_vi.properties` (NFR-08). Stack traces and SQL are never returned. Nothing is saved when validation fails.
- **The client** validates the same shapes for immediate feedback (required, formats, ranges, file type and size before upload), but **the server result is authoritative**. Server `fieldErrors` map onto the form fields, and `ErrorSummary` lists them.

## 7. Frontend architecture

### 7.1 Libraries (additions need approval, §13 A2)

| Need | Choice | Why |
|---|---|---|
| Routing and guards | `react-router` v7 (data router) | Nested layouts per role; loaders for guards |
| Server state | `@tanstack/react-query` | Caching, refetch after mutations, loading and error states per block |
| Client state | React context only: `SessionContext` (from `/auth/me`) | There is no other global state. Forms keep local state; filters live in the URL query. |
| Forms | Controlled components plus a small `useForm` hook in `lib/` | Few forms; server errors map to fields; avoids a form library |
| Icons | `lucide-react` | One outline set (DESIGN.md Shapes) |
| Font | `@fontsource/be-vietnam-pro` (400/500/600, Vietnamese subset) | Self-hosted (DESIGN.md) |
| Styling | Plain CSS with tokens (`tokens.css` generated by hand from the DESIGN.md frontmatter) plus CSS Modules per component | No CSS framework; tokens are the single source |

**Language (§13 A1):** keep **JavaScript (JSX)** as in the repository, with JSDoc typedefs for the domain types in `src/api/types.js`. Moving to TypeScript would be a stack change, so it is offered as an option and not assumed.

### 7.2 Route map (Vietnamese paths, PAGE-LAYOUTS)

| Path | Screen | Role guard |
|---|---|---|
| `/dang-nhap` | X-01 | public; an authenticated user is redirected to their home |
| `/loi/403`, `/loi/401`, `/loi/404`, `/loi/500` and `*` | X-02 | any |
| `/sv` | S-01 | STUDENT |
| `/sv/ho-so` | S-02 | STUDENT |
| `/sv/tin`, `/sv/tin/:id` | S-03, S-04 | STUDENT |
| `/sv/don` | S-05 | STUDENT |
| `/sv/thuc-tap` | S-06 | STUDENT |
| `/sv/bao-cao`, `/sv/bao-cao/moi`, `/sv/bao-cao/:id/sua` | S-07 | STUDENT |
| `/sv/tai-lieu` | S-08 | STUDENT |
| `/sv/ket-qua` | S-09 (S) | STUDENT |
| `/dn`, `/dn/tin`, `/dn/tin/moi`, `/dn/tin/:id/sua` | C-01, C-02, C-03 | COMPANY |
| `/dn/sinh-vien`, `/dn/danh-gia/:placementId` | C-04, C-05 | COMPANY |
| `/gv`, `/gv/sinh-vien` | L-01, L-02 | LECTURER |
| `/gv/thuc-tap/:id/moc`, `/gv/danh-gia/:placementId` | L-03 (S), L-04 | LECTURER |
| `/dpv`, `/dpv/tin`, `/dpv/tin/:id` | K-01, K-02 | COORDINATOR |
| `/dpv/don`, `/dpv/don/:id` | K-03, K-04 | COORDINATOR |
| `/dpv/thuc-tap`, `/dpv/thuc-tap/:id` | K-05, K-06 | COORDINATOR |
| `/dpv/mau-moc`, `/dpv/ky` | K-07 (S), K-08 (S) | COORDINATOR |
| `/thuc-tap/:id/truy-vet` | X-03 | STUDENT, COMPANY, LECTURER, COORDINATOR (the server scopes it) |
| `/sinh-vien/:id` | X-04 | LECTURER, COORDINATOR |
| `/thuc-tap/:id/bao-cao/:updateId` | X-05 | STUDENT, LECTURER, COORDINATOR |

**Guards:**
- `RequireSession` loads `/auth/me` and redirects to `/dang-nhap` on 401.
- `RequireRole` renders X-02 (403) for a wrong role.
- Any API 401 or 403 inside a page routes to the matching X-02 variant.
- Should screens are registered only once they are built (DEC-06).

### 7.3 Data flow
- `api/http.js` is a single fetch wrapper. It adds the CSRF header, parses `ProblemDetail` into an `ApiError(code, message, fieldErrors)`, and handles 401 globally.
- Each feature module exposes React Query hooks such as `usePlacement(id)` and `useApproveApplication()`. After a mutation, the hook invalidates the affected queries, so the dossier, the lists and the home counts all refresh.
- **States per block** follow COMPONENT-INVENTORY §7:
  - `isPending` renders a `Skeleton`;
  - `isError` renders a `BlockError` with "Thử lại";
  - an empty result renders an `EmptyState`;
  - a successful mutation renders a `Notice`.

### 7.4 Strings and formatting
- `strings/vi.js` is the catalogue: glossary terms, status labels and button verbs. Components never hard-code an alternative wording, which keeps the terminology consistent (CLAUDE.md rule 2). Server messages are shown as they come.
- `lib/format.js` provides `formatDate` (`dd/MM/yyyy`), `formatDateTime`, `formatScore` (decimal comma), `parseScore` (accepts `8,5` and `8.5`) and `weekLabel` ("Tuần n · dd/MM – dd/MM/yyyy").
- `index.html` gets `lang="vi"`.

## 8. Database (PostgreSQL 16+, Flyway)

The table names are English; the UI is Vietnamese.

**Status columns** are `varchar` with `CHECK` constraints, mapped with `@Enumerated(STRING)`:
- `posting.status`: `PENDING`, `PUBLISHED`, `REJECTED`, `CLOSED`
- `application.status`: `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`
- `placement.status`: `APPROVED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`
- `evaluation.status`: `DRAFT`, `SUBMITTED`, `VOIDED`
- `term.status`: `OPEN`, `CLOSED`

**Columns:**
- Every table has `id bigint generated always as identity` and, where it is edited, `created_at`, `updated_at` and `version`.
- Emails are compared case-insensitively through a unique index on `lower(email)`.

| Table | Key columns and constraints | Notes |
|---|---|---|
| `app_user` | `email` (unique, lower), `password_hash`, `full_name` (PA-16), `role` (STUDENT, COMPANY, LECTURER, COORDINATOR), `status` (ACTIVE, INACTIVE), `company_id` (FK, required when role = COMPANY) | Accounts come only from the seed (BA-02) |
| `student_profile` | `user_id` (PK and FK), `student_code` (unique), `class_name`, `major`, `phone`, `skills` | The university email **is** `app_user.email` (PA-21), a single source with no copy to drift. The full name lives on `app_user`. |
| `term` | `name` (unique), `start_date`, `end_date`, `application_open_date`, `application_close_date`, `status`; `CHECK start_date < end_date`, `CHECK open ≤ close` | DEC-08 |
| `company` | `name`, `address`, `contact_person` | |
| `posting` | `company_id`, `term_id`, `title`, `description`, `requirements`, `slots` (`CHECK ≥ 1`), `location`, `work_mode` (PA-34), `application_deadline`, `start_date`, `end_date`, `status`, `rejection_reason`, `decided_by`, `decided_at`, `created_by`; `CHECK deadline ≤ start_date < end_date` | |
| `application` | `student_id`, `posting_id`, `submitted_at`, `status`, `decided_at`, `decided_by`, `decision_note`, `withdrawn_at`; `UNIQUE (student_id, posting_id)` | PA-18 |
| `placement` | `code` (unique, `TT-yyyy-nnnn`), `application_id` (unique), `student_id`, `posting_id`, `company_id`, `term_id`, `lecturer_id` (nullable), `start_date` (PA-15), `planned_end_date`, `period_override` (NONE, ENDED, NOT_ENDED), `period_override_reason`, `status`, `approved_at`, `completed_at`, `cancelled_at`, `cancelled_by`, `cancellation_reason`; partial unique `(student_id, term_id) WHERE status <> 'CANCELLED'` | NFR-04. `lecturer_needed` is derived (`lecturer_id IS NULL`). |
| `cancellation_request` | `placement_id`, `student_id`, `reason`, `requested_at`, `status` (OPEN, HANDLED), `outcome` (ACCEPTED, DECLINED), `handled_by`, `handled_at`, `handling_note`; partial unique `(placement_id) WHERE status = 'OPEN'` | PA-27 |
| `milestone_template_item` | `title`, `description`, `due_offset_days` (`CHECK ≥ 0`), `sort_order` | PA-33 |
| `milestone` | `placement_id`, `title`, `description`, `due_date`, `status` (OPEN, COMPLETED), `completed_at`, `evidence_text`, `evidence_file_id`, `template_item_id` | Overdue is derived |
| `progress_update` | `placement_id`, `week_start` (a Monday), `completed_work`, `blockers`, `next_steps` (all NOT NULL), `submitted_at`, `updated_at`; `UNIQUE (placement_id, week_start)` | PA-17 |
| `progress_update_file` | `progress_update_id`, `file_id` | |
| `lecturer_comment` | `progress_update_id`, `lecturer_id`, `text`, `created_at` | |
| `stored_file` | `placement_id`, `original_name`, `content_type`, `size_bytes` (`CHECK ≤ 10485760`), `storage_key` (unique), `sha256`, `uploaded_by`, `uploaded_at` | |
| `document` | `placement_id`, `title`, `file_id`, `uploaded_at` | Deletable by the Student before Completed (PA-30) |
| `final_report` | `placement_id`, `version`, `file_id`, `submitted_at`, `submitted_by`; `UNIQUE (placement_id, version)` | Current = max(version) |
| `evaluation_criterion` | `type` (COMPANY, LECTURER), `code`, `label_vi`, `sort_order`, `active` | Appendix A proposal (OI-4); changeable by data, not code |
| `evaluation` | `placement_id`, `type`, `evaluator_id`, `status`, `comments` (nullable, DEC-04), `submitted_at`; partial unique `(placement_id, type) WHERE status <> 'VOIDED'` | PA-20 |
| `evaluation_score` | `evaluation_id`, `criterion_id`, `score numeric(3,1)` (`CHECK 0–10`); `PK (evaluation_id, criterion_id)` | |
| `audit_log` | `at`, `actor_id` (nullable for "Hệ thống"), `action`, `entity_type`, `entity_id`, `reason`, `old_value jsonb`, `new_value jsonb` | Append-only |

**Indexes** support the main list filters: `posting(term_id, status)`, `application(status, posting_id)`, `placement(term_id, status)`, `placement(lecturer_id)`, `placement(company_id)` and `audit_log(entity_type, entity_id)`.

**Derived values are computed, not stored:**
- `period_ended`;
- overdue milestones;
- the completion-condition set;
- the Company and Lecturer means;
- the overall result (0.5 × Company mean + 0.5 × Lecturer mean, rounded to one decimal place with halves rounded up; PA-05 as confirmed by the project owner on 2026-11-23, which supersedes the 0,5 rounding of DEC-04).

## 9. Testing strategy

Every test names the FR, BR, NFR or AC it proves, in its name or a tag (for example `@Tag("FR-27")`), so that [REQUIREMENT_COVERAGE_BASELINE.md](REQUIREMENT_COVERAGE_BASELINE.md) can link to the evidence.

| Level | Tool | What it proves |
|---|---|---|
| Domain unit | JUnit 5 | State transitions and illegal transitions; FR-58 and FR-60 logic; rounding (DEC-04); week computation (PA-17); deadline inclusivity (PA-22); file validator (PDF/DOCX magic bytes) |
| Service and integration | Spring Boot Test + **Testcontainers PostgreSQL 16** | Every business rule against a real DB: BR1–BR9, slots, the cancelled placement freed for BR2 (FR-32), template copy (FR-35), versioned final reports, completion triggers and the scheduler (fixed `Clock`), audit rows written for every FR-69 action |
| API and RBAC | MockMvc + Testcontainers | **The full §4.3 matrix**, role × endpoint, both allowed and denied (NFR-01: 0 successful unauthorized calls); scope leaks (another company, an unassigned lecturer, another student); default-deny on an unknown endpoint; CSRF required; the 30-minute session timeout setting |
| NFR checks | Integration | NFR-03: data survives a context restart (restart the app against the same container). NFR-04: two concurrent approvals, exactly one succeeds. NFR-05: exactly 10 MB accepted, +1 byte rejected, wrong types rejected. NFR-09: the password column is a BCrypt hash, and a secret scan (gitleaks in CI) finds 0. NFR-02: invalid input is not saved and returns Vietnamese messages. |
| Frontend unit and component | Vitest + Testing Library (+ MSW **in tests only**) | Formatting and parsing (dates, decimal comma); every component's states (loading, empty, error, disabled with reason, read-only); field-error mapping from `ProblemDetail`; guards redirecting on 401/403 |
| End to end | Playwright against the real backend, seeded DB, **Chrome and Edge channels at 1366×768** (NFR-07) | One Must scenario per role and per AC1–AC13, using seed accounts. It also checks the NFR-12 three-click reach and NFR-06 timings (95% of loads ≤ 2 s on the seeded set). |
| Accessibility | `@axe-core/playwright` on every screen | No critical violations; focus order; labelled controls |
| Language | A unit test over `strings/vi.js` plus a Playwright text scan | NFR-08: no English UI strings |

**CI** (extends `.github/workflows/ci.yml`):
- backend `./mvnw verify`, including Testcontainers;
- frontend `npm run lint`, `npm test` and `npm run build`;
- gitleaks;
- an E2E job, which can run on demand or nightly because it needs the backend, Postgres and browsers.

## 10. Module dependencies

```text
I1  M00 Foundation-BE ─┐
    M01 Foundation-FE ─┴─ M02 Auth/RBAC, X-01, X-02 ─ M03 Seed + reference data ─┬─ M04 Profile (S-02)
                                                                                ├─ M05 Postings (C-02, C-03, K-02)
                                                                                └─ M06 Homes core (needs M04, M05)
I2  M05 + M06 ─ M07 Browse/Apply ─ M08 Decision (+FR-35) ─ M09 Placements core
    M05 + M07 ─ M10 Close postings + Terms (S)
I3  M09 ─ M11 Files + Documents ─ M12 Milestones ─ M13 Progress + comments ─ M14 Change Lecturer + cancellation (S)
I4  M11 ─ M15 Final report;  M09 + M14 ─ M16 Evaluations;  M15 + M16 ─ M17 Completion ─ M18 Trace + Results ─ M19 QA
```

Each module ships backend, API, frontend and tests together, and completes before the next starts (CLAUDE.md working protocol). The full list, FR mapping and acceptance checks are in [IMPLEMENTATION-BACKLOG.md](IMPLEMENTATION-BACKLOG.md).

## 11. Run and demo (NFR-11)

1. Install the prerequisites: JDK 21+, Node 20.19+ or 24, and PostgreSQL 16+ (the local service, or `docker compose up -d db`).
2. Copy `.env.example` to `.env` and set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SIMS_SEED_PASSWORD` and `SIMS_STORAGE_ROOT`.
3. Seed the database: `./mvnw spring-boot:run -Dspring-boot.run.profiles=seed`. This resets and loads the demo data.
4. Start the backend: `./mvnw spring-boot:run`.
5. Start the frontend: `npm ci` then `npm run dev`. Vite proxies `/api` to `:8080`, so the browser sees one origin and cookies and CSRF work.
6. *Optional enhancement, only if time allows (DEC-14):* a single-port demo, where `npm run build` copies `dist/` into `backend/src/main/resources/static` through a Maven profile. The official demo is the two-process run above.

The README and README.vi pair is updated after approval (PA-24).

## 12. What is deliberately not built

- **Excluded features:** charts, notifications (FR-71, Could), CSV import (FR-72), dashboards and alerts (FR-73), export, registration, password change, an admin role, read-access logs, a language switch, a mobile layout, transfer between terms, attendance, and percentage progress (SRS 2.3).
- **FR-49 (Could),** downloading earlier final-report versions, is only built with your approval. The schema already keeps every version, so the cost is UI work only.
- **HTTPS and backups** are deployment recommendations, not in scope (BA-12).

## 13. Decisions (approved 2026-11-04: DEC-12, DEC-13 provisional for A4, DEC-14 for A6)

| ID | Decision | Recommendation | Alternative |
|---|---|---|---|
| A1 | Frontend language | Keep **JavaScript (JSX) + JSDoc types**, as the repository already is | Switch to TypeScript: better type safety across 19 entities, but a stack change |
| A2 | New dependencies | Backend: `spring-boot-starter-security`, `flyway-core` + `flyway-database-postgresql`, `testcontainers` (postgresql, junit-jupiter). Frontend: `react-router`, `@tanstack/react-query`, `lucide-react`, `@fontsource/be-vietnam-pro`; dev: `vitest`, `@testing-library/react`, `msw`, `@playwright/test`, `@axe-core/playwright`, `eslint` | Fewer libraries (hand-rolled router and fetch cache): more code to test |
| A3 | Authentication | Server session with an HttpOnly cookie, CSRF and a 30-minute idle timeout | JWT: no benefit for a same-origin SPA, and logout and timeout are harder |
| A4 | File storage | Local disk plus metadata in PostgreSQL | Store the bytes in PostgreSQL `bytea`: simpler backup, heavier DB |
| A5 | Integration tests | Testcontainers. It needs Docker, which is installed here and present on GitHub runners | A CI PostgreSQL service plus a local DB: no Docker needed, but less isolated |
| A6 | Demo packaging | Two processes in development; an optional Maven profile that bundles the SPA into the Spring Boot jar for a one-command demo; an optional `docker-compose.yml` for the DB only | — |
| A7 | Audit hardening | The application's DB role lacks UPDATE and DELETE on `audit_log` | Rely on the code only |
| A9 | FR-35 (SRS I3) and FR-34's data built early | Copy milestones when a placement is created (M08, I2), because they cannot be copied later without a back-fill; seed the template in M03 | Back-fill milestones in I3 for placements created in I2 |
| A8 | PA-34 (new): posting location and work mode | Split the SRS field "location/work mode" into `location` (text) and `work_mode` (Tại văn phòng, Từ xa or Kết hợp), so FR-17 (S) can filter by work mode | Keep one text field and filter by keyword only |
