# I3 implementation handoff

Delivery date: 2026-11-13. Branch: `feature/SIMS-00-i3` (from `main` after PR #2). It completes the I3 module scope in [IMPLEMENTATION-BACKLOG.md](IMPLEMENTATION-BACKLOG.md): M11, M12, M13 and M14, one commit each. I4 (final report, evaluations, completion, trace) is not started.

## Delivered workflows

| Module | Screens/behaviour | Requirements |
|---|---|---|
| M11 | Local-disk file storage with PDF/DOCX content checks (≤10 MB); authorized `GET /files/{id}`; S-08 "Tài liệu liên quan" upload, list, download, confirmed delete | FR-44, FR-45, NFR-05, FR-46 (API) |
| M12 | S-06 cover and milestones with overdue flag, completion with text/file evidence, BR8 block; S-01 next-milestone panel; L-03 Lecturer tailoring; K-07 template | FR-34, FR-36 (S), FR-37 (S), FR-38, FR-39 (S), FR-76 |
| M13 | S-07 weekly reports (PA-17 weeks, one per week, edit until next Monday); X-05 detail, attachments, comments, documents rail; L-01 awaiting panel; L-02 awaiting column; K-06 read-only tabs | FR-40, FR-41 (S), FR-42, FR-43, FR-46 (UI), FR-76 |
| M14 | K-06 change Lecturer; S-06 cancellation request; K-06 accept/decline (note required); K-01 open-request count and K-05 tab; L-02 filters/sort and overdue flag | FR-33 (S), FR-77 (S), FR-74 (S), FR-65 (part) |

## Backend notes

- Migrations V7–V10: `stored_file`, `document`; milestone completion columns (template link `ON DELETE SET NULL`); `progress_update`, `progress_update_file`, `lecturer_comment`; `cancellation_request` with a partial unique index for one Open request.
- Every placement-owned record reuses `PlacementQueryService.requireVisible`: Student own (Open term), assigned Lecturer, Coordinator; outside scope is 404. Company users are refused (403) for documents, files, milestones and progress because the SRS does not list them.
- Writes lock the placement row and refuse Completed/Cancelled placements. File bytes are written only after validation, removed if the transaction rolls back and deleted after commit.
- Uploads: `SIMS_STORAGE_ROOT` (default `backend/data/files`, git-ignored). Tomcat's 10 MB part limit answers with the same field error as the validator.

## Seed

A 15th student, `sv.2212358@sims.example.edu`, has a running placement with `gv.tran.quocbao`: its posting, placement and milestones are moved back 38 days together, the placement is In progress (the date-driven start is M17), and three weekly reports, two comments and a completed milestone are created through the real services. Other seeded accounts are unchanged.

## Verification

| Check | Result |
|---|---|
| Backend | 141 tests, 0 failures (Java 21 target, PostgreSQL 16 Testcontainers): `DocumentApiTest`, `MilestoneApiTest`, `ProgressApiTest`, `M14ApiTest`, extended `SeedRunnerTest` |
| Frontend unit | 139 tests; ESLint and Vite build pass |
| Browser | Full Playwright suite 70/70 on Chrome and Edge at 1366×768 against the real backend and a separate PostgreSQL container, including axe (no serious/critical) on the new screens |

Test infrastructure: Testing Library `asyncUtilTimeout` 3 s and Vitest `testTimeout` 15 s, because the existing K-05 and form tests timed out intermittently under a full parallel run on Windows (the K-05 flake also reproduced on the M12 commit).

## Working assumptions used (not client-confirmed)

PA-11, PA-17, PA-20, PA-27, PA-29, PA-30, PA-33 and BA-03 (10 MB). See [PROPOSED_ANSWERS.md](PROPOSED_ANSWERS.md).

## Known gaps

- FR-46: the current final report joins the X-05 rail and K-06 tab with M15.
- PA-20 voiding of a previous Lecturer's Draft evaluation applies once evaluations exist (M16).
- Progress updates: attachments can be added on edit but not removed; there is no per-update file limit (none in the SRS).
- A Coordinator's direct cancellation leaves an Open request Open but no longer counted or actionable (the placement is read-only).
