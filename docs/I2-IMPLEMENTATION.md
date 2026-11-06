# I2 implementation handoff

Delivery date: 2026-11-06. Branch: `feature/SIMS-00-implementation`.

The branch incorporates Vinh's M07/M08 commit `a974c42` from `chore/SIMS-00-requirements-baseline`, followed by M09 and M10. This completes the I2 module scope in [IMPLEMENTATION-BACKLOG.md](IMPLEMENTATION-BACKLOG.md). Shared screens continue to receive their I3/I4 features under DEC-06; this delivery does not mark the entire system complete.

## Delivered workflows

| Module | Screens/behaviour | Requirements |
|---|---|---|
| M07, existing baseline | Published/Open posting browse, filters, apply, duplicate/deadline refusals, own applications and withdrawal | FR-16–23 |
| M08, existing baseline | Coordinator decisions, BR2 and capacity checks, placement creation, template copying, read-only student profile | FR-08, FR-24–30, FR-35, FR-75 at approval |
| M09 | K-05 filters/pagination; K-06 dossier, initial Lecturer assignment, cancellation and audit; C-04/L-02 scoped lists; placement panels/counts on all role homes | FR-31, FR-32, FR-75, FR-80; FR-65 I2 panels |
| M10 | Company/Coordinator close Published postings; K-08 term create/edit/Open/Closed; K-02 historical term filter, counts and pagination; Open-term filter on S-03 | FR-15, FR-79, FR-80 |

K-06 exposes the implemented history tab and I2 actions. Company evaluation, Lecturer changes, progress, completion strips and X-03 trace links remain in their scheduled modules. L-02 links to the existing X-04 profile; C-04 shows its permitted placement facts without a destination to an unimplemented screen.

## Backend and concurrency

- `PlacementQueryService` applies Student ownership, Company ownership or Lecturer assignment in the database predicate before pagination. Students see Open-term placements; staff can look up historical scoped records. Detail requests outside scope return 404.
- Placement references are mapped into DTOs using batched lookups. Raw entities and audit JSON are not serialized to the browser. Only the Coordinator can read placement audit history or the company filter directory.
- Initial Lecturer assignment requires an active Lecturer, an editable placement and the current `version`. Existing assignments cannot be overwritten through this I2 action; changing a Lecturer is M14. Concurrent assignments yield one success and one 409.
- Cancellation accepts Approved/In-progress placements only, requires a reason, and stores the Coordinator and timestamp. Its audit row commits with the status change. Application decisions and copied milestones remain historical records; cancelled placements no longer consume BR2 or posting capacity.
- Closing a posting takes the same posting row lock as submission/approval. Intake also holds a shared term lock until commit; term editing/closing takes an exclusive lock. A request waiting behind a close re-checks the committed status and is refused instead of adding a late record.
- Term date validation requires start < end and application open <= close. The application window is independent of the term period and Open/Closed status. Duplicate names and stale versions produce field/409 errors. Term updates never silently change child statuses.
- Existing V6 tables already contain the placement/cancellation columns. M09/M10 add no migration or schema reset requirement. Normal startup applies Flyway migrations.

The role homes reuse the same scoped placement list totals as the lists they link to. As with M06, there is no separate `/home/summary` endpoint yet.

### Added/extended API

All paths are under `/api/v1`; mutating requests require the session and CSRF token.

| API | Access |
|---|---|
| `GET /placements?termId=&companyId=&lecturerId=&status=&lecturerNeeded=&q=&page=&size=` | Role-scoped reads |
| `GET /placements/{id}` | Role-scoped detail |
| `GET /placements/{id}/audit`, `GET /placements/companies` | Coordinator |
| `PUT /placements/{id}/lecturer {lecturerId, version}` | Coordinator |
| `POST /placements/{id}/cancel {reason, version}` | Coordinator |
| `GET /terms/{id}` | Same term read scope as the list |
| `POST /terms`, `PUT /terms/{id}` | Coordinator; name, dates/window, and version on edit |
| `POST /terms/{id}/open`, `POST /terms/{id}/close {version}` | Coordinator |
| `POST /postings/{id}/close {version}` | Own Company or Coordinator |
| `GET /postings?termId=`, `GET /postings/counts?termId=` | Existing role scope plus term filter |

## Seed and environment

The repeatable seed now contains 10 applications (4 Approved, 4 Pending, 1 Rejected, 1 Withdrawn), four placements including one Cancelled, and copied milestones for every placement. It retains the BR2, full-slot and Lecturer-needed scenarios. The earlier-term posting is closed through `PostingService`.

Useful accounts, all using `SIMS_SEED_PASSWORD`:

- `sv.2212346@sims.example.edu`: placement needing a Lecturer.
- `sv.2212357@sims.example.edu`: cancelled placement with its reason/history retained.
- `dpv.pham.thuha@sims.example.edu`: assign/cancel and term management.
- `dn.nguyen.vantai@sims.example.edu`: own postings/placements and closing postings.

The supplied parent-workspace `.env` was loaded for local execution. QA used a separate PostgreSQL 16 container/database; the database named in the supplied `.env` was not seeded or reset. Environment values, QA credentials, logs and screenshots are outside the committed source. See [README.md](../README.md) or [README.vi.md](../README.vi.md) for PowerShell loading instructions.

## Verification

| Check | Evidence/result |
|---|---|
| Backend suite | 108 tests, zero failures/errors/skips, Java 21 + PostgreSQL 16 Testcontainers. Maven package succeeds. |
| M09 API | [PlacementApiTest](../backend/src/test/java/com/sims/placement/PlacementApiTest.java): scope matrix, assignment, stale/concurrent writes, cancellation, BR2/slot release, read-only states, audit. |
| M10 API | [TermManagementApiTest](../backend/src/test/java/com/sims/term/TermManagementApiTest.java): validation/CRUD/status, historical lookup, closed intake, retained decisions and two-thread closing races. |
| Frontend | 105 tests across 11 files; ESLint and production Vite build pass. Includes field validation, refusal/retry/empty states, URL filters, unsaved edits and role guards. |
| Browser | 52 distinct Chrome/Edge checks verified at 1366×768 using the real backend/database. M09/M10 journeys pass, including axe checks with no serious/critical findings. Existing I1/M07/M08 checks are included; the multiple-term regressions were rechecked after correcting legacy seed-count assumptions. |
| Repeatable data | `SeedRunnerTest` verifies two loads produce the same dataset, all placements retain copied milestones and cancellation metadata is present. |

Browser specifications: [placements.spec.js](../frontend/e2e/placements.spec.js), [terms.spec.js](../frontend/e2e/terms.spec.js), plus the existing `frontend/e2e/` suite. Generated screenshots are under `frontend/test-results/` and are ignored by Git. Legacy browser assertions that assumed exactly one Open/two total terms now check the actual Open-only visibility rule, because K-08 can create more terms.

## Working assumptions and next increment

These remain team working assumptions under [PROPOSED_ANSWERS.md](PROPOSED_ANSWERS.md), not client-confirmed rules:

- PA-18: any prior application blocks re-application to that posting.
- PA-19: closing a posting stops new applications but keeps Pending applications decidable; closing a term preserves records and allows rejection, while publication/approval waits for reopening.
- PA-22: inclusive date-only intake rules in Asia/Ho_Chi_Minh.
- PA-32: any active Lecturer is eligible, with no capacity limit.

Date-driven placement start/completion remains in M17, as recorded in the M08 baseline. The next scheduled module is M11 (files/documents); I3 also adds milestones, progress reporting, Lecturer changes and cancellation requests. The coverage checklist records these remaining features explicitly.
