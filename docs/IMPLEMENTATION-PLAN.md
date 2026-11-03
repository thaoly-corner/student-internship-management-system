# SIMS — Claude Code Implementation Plan

## Phase 0 — Repository and source audit (no code changes)
- Inspect repository structure, package manifests and current stack.
- Read all requirement files and this `CLAUDE.md`.
- Confirm whether deliverable is full-stack (React + Spring Boot + PostgreSQL) or frontend-only demo with mock services.
- List conflicts, missing information, assumptions and open items.
- Produce `docs/REPOSITORY_AUDIT.md` and `docs/OPEN_QUESTIONS.md`.

## Phase 1 — Product/requirement baseline
- Confirm 31 screens and their role/increment/priority.
- Confirm 57 Must, 19 Should, 4 Could functional requirements from SRS.
- Map each screen and non-screen FR to implementation module and test.
- Do not build anything until discrepancies are reviewed.

## Phase 2 — Art direction and UX
- Use Taste Skill to propose 2–3 directions appropriate to a university internship-management system.
- Use Impeccable to critique hierarchy, navigation, usability, accessibility and data-heavy screens.
- User selects one direction.
- Produce approved `DESIGN.md`, component inventory and page layout specs.
- No application code yet.

## Phase 3 — Architecture
- Preserve React + Spring Boot + PostgreSQL if full-stack.
- Define route structure, role guards, data contracts, services, state strategy, validation, file handling and seed data.
- For frontend-only demo, define mock repositories and local persistence explicitly; do not imply server-side security.
- Produce architecture and implementation backlog.

## Phase 4 — Incremental implementation
Increment rule (DEC-06 in `docs/DECISION_LOG.md`):
- A screen is first built in its inventory increment, with every mapped FR whose SRS increment is ≤ that increment.
- Each later FR is added to the existing screen in its own SRS increment.
- No placeholder controls are added.
- The full per-FR schedule is in `docs/REQUIREMENT_COVERAGE_BASELINE.md` §2a.

The home screens (S-01, C-01, L-01, K-01) follow DEC-07: the Must core first, then Should summary panels as their data becomes available.

1. **I1 — screens first built:**
   - X-01 Login, X-02 Error
   - S-01 Student Home, S-02 Profile
   - C-01 Company Home, C-02 Postings, C-03 Posting Form
   - L-01 Lecturer Home
   - K-01 Coordinator Home, K-02 Postings Review
   - Server foundation: FR-03, FR-66, FR-67, FR-70 seed, FR-78 terms as data.
2. **I2 — screens first built:**
   - X-04 Student Profile, S-03 Browse, S-04 Detail and Apply, S-05 My Applications
   - C-04 Interns, L-02 My Students
   - K-03 Applications, K-04 Decision, K-05 Placements, **K-06 Placement Management** (FR-75, FR-32)
   - K-08 Terms (Should)
   - Later FRs added in I2: FR-15 close (C-02, K-02), FR-22 (S-01).
3. **I3 — screens first built:**
   - X-05 Progress Detail, S-06 My Internship, S-07 Progress Updates, S-08 Documents (FR-45)
   - L-03 Milestones (Should), K-07 Template (Should)
   - Later FRs added in I3: FR-33 and cancellation-request handling (K-06), FR-74 (L-02).
4. **I4 — screens first built:**
   - X-03 Trace, C-05 and L-04 Evaluations, S-09 Result (Should)
   - Later FRs added in I4: FR-47 and FR-48 (S-08), FR-52 (C-04), FR-54 and FR-62 (L-02, K-05), FR-59 and FR-56 (K-06), FR-65 complete (K-01).
   - FR-49 (Could) only with confirmation (OQ-12).

- Note: the screen inventory has 31 screens and priorities. Preserve the exact source priority even if an item appears in a later increment.
- Correction (2026-11-03): an earlier version of this list put Coordinator Placement Management (K-06) in I3. The inventory lists K-06 as I2.
- Complete each module end-to-end before moving on.

## Phase 5 — QA
- Functional tests against business rules and FR IDs.
- Role and data-scope checks.
- Visual browser QA at 1366x768 in Chrome and Edge.
- Validate Vietnamese labels/messages.
- Verify seed/reset behavior, empty/error/loading/success states.
- Create final requirement coverage report and known limitations.

## Gate conditions
Do not move to the next phase until:
- Deliverables for current phase exist.
- Open questions are either answered or explicitly marked as assumptions.
- User has reviewed and approved the outputs that require product/design decisions.
