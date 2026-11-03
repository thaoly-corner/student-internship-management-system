# Product

<!-- impeccable:product-schema 1 -->

> Rewritten on 2026-11-03 from SIMS-SRS v0.3 (draft) and SIMS-UI-Screen-Inventory v0.3 (draft), on the project owner's instruction (OQ-02): the SRS takes priority. Both sources are drafts, and items marked *BA assumption*, *team proposal* or *open* are not client-confirmed. The detailed rules are in `requirements/` and `docs/OPEN_QUESTIONS.md`.

## Platform

web

## Users

SIMS has four roles. Every account is created by the seed script; there is no self-registration and no administrator role.

- **Student (Sinh viên):** maintains their own profile, browses published postings, applies to several of them, and follows each application. Once placed, they mark milestones complete, submit weekly progress updates, upload documents and the final report, and see their result after completion.
- **Company (Doanh nghiệp):** a supervisor or representative of a host company. Creates and edits the company's postings, sees the students placed at the company, and submits the Company evaluation. **A Company user does not see or decide applications.**
- **Lecturer (Giảng viên):** supervises the placements the Coordinator assigns to them. Views those students' profiles, progress and documents, comments on progress updates, may tailor milestones (Should), and submits the Lecturer evaluation.
- **Internship Coordinator (Điều phối viên):** the university's **single approver**. Confirms or rejects postings, approves or rejects applications, assigns or changes Lecturers, manages placements and terms, overrides the period-ended status, cancels placements, and reopens evaluations (Should).

The users work in an operational setting. Company, Lecturer and Coordinator users work through dense lists. Students need approachable, step-by-step tasks.

## Product Purpose

SIMS manages a university internship (course project CO3011) from start to finish: posting → application → Coordinator approval → placement and Lecturer assignment → milestones and progress updates → documents and final report → Company and Lecturer evaluations → completion.

Success means:
- every role can do its own part in the system;
- the status and next action of each record are always visible;
- an authorized user can trace a placement's whole lifecycle, including which of the four completion conditions are met (AC13).

## Positioning

The university, not the company, decides placements. A company publishes a posting, and the Coordinator confirms it before students can see it. Students apply. **Only the Coordinator approves an application**, and a student can hold at most one valid placement per term.

A placement is Completed by presence, not by score. It needs:
1. the period has ended;
2. a current final report exists;
3. a Submitted Company evaluation exists;
4. a Submitted Lecturer evaluation exists.

Scores never decide completion (BR6, BR7).

## Operating Context

- Several terms (kỳ thực tập) exist. Each term has an application window and an Open or Closed status. Earlier terms stay readable, and placements cannot be transferred between terms. The Term entity and its status were a BA addition (BA-08), confirmed by the project owner on 2026-11-03 (DEC-08).
- A Lecturer can be assigned at approval or later. Until one is assigned, the placement is flagged "Lecturer needed", and progress updates and milestone completion are refused (BR8).
- A Student may withdraw a Pending application (Should) and may request cancellation of a placement. Only the Coordinator cancels a placement, and must give a reason.
- The demo runs locally from the repository, with seed data. The target environment is the latest Chrome and Edge at 1366×768. No mobile layout is required.

## Capabilities and Constraints

- **Stack (SRS, confirmed by the project owner 2026-11-03, OQ-01):** full stack. The frontend is React (Vite); the backend is Spring Boot 3 on Java 21 with Maven; the database is PostgreSQL. Permissions are enforced on the server for every API call, not only by hiding navigation.
- **Scope:** 31 screens (27 Must, 4 Should) and 80 functional requirements (57 Must, 19 Should, 4 Could). They are built in increments I1 → I4.
- **Statuses:**
  - Posting: Pending → Published / Rejected → Closed
  - Application: Pending / Approved / Rejected / Withdrawn
  - Placement: Approved → In progress → Completed / Cancelled
  - Evaluation: Draft → Submitted
  - Term: Open / Closed
  - "Pending" names two different objects, a posting and an application (BA-01).
- **Evaluations:**
  - Per-criterion scores are **decimals** and comments are **optional**. The overall result is **rounded to the nearest 0.5 point**. These three points are a project-owner decision of 2026-11-03.
  - The criteria themselves, the 0–10 scale and the 50% Company / 50% Lecturer weights remain a *team proposal (OI-4, Appendix A)*.
  - The result is informational only.
- **Attachments:** PDF or DOCX, up to 10 MB each (*team assumption BA-03*).
- **Excluded:**
  - notifications screen, CSV import screen, user administration and password change;
  - dashboard charts, attendance and percentage progress;
  - Excel/PDF export, and one-time evaluation email links;
  - any administrator role;
  - integration with university systems;
  - transfer between terms;
  - mobile layout;
  - a language switch.
- **Working assumptions:** `docs/PROPOSED_ANSWERS.md` (PA-xx) holds proposed answers pending team review. Cite the PA ID when relying on one.
- **Open (do not design around invented answers):** see `docs/OPEN_QUESTIONS.md`. Examples: other Pending applications after an approval (BA-13), the placement start date, the reporting-week definition, and where audit reasons are stored.

## Brand Commitments

- Product name: Student Internship Management System, **SIMS** (Hệ thống Quản lý Thực tập Sinh viên).
- **The entire user interface is Vietnamese, with no language switch** (NFR-08; client Q15, A23). English screen names such as "S-04 Posting Detail and Apply" are internal identifiers only.
- Repository documentation may still use the team's English/Vietnamese `.md` / `.vi.md` pairs. That convention concerns the docs, not the UI.

## Evidence on Hand

- The sources are `source/SIMS-SRS.docx` and `source/SIMS-UI-Screen-Inventory.docx` (v0.3 drafts). Their derived index is in `requirements/`.
- No real companies, students, lecturers, university branding or logos exist in the repository. Seed data must be clearly fictional and must not present invented organisations or people as real.

## Product Principles

1. **Status and next action first.** Every record shows where it is in its lifecycle and what the current user can do next. Invalid transitions are visibly unavailable, not hidden behind errors.
2. **The Coordinator decides; the system shows why.** Approvals, rejections, cancellations, overrides and reopenings show who acted, when, and with what reason or note.
3. **Each role works in its own scope.** Navigation, lists and actions follow the permission matrix (SRS §5.2), and the server enforces the same scope. Shared screens show role-appropriate content.
4. **Completion is a checklist, not a grade.** The four completion conditions are shown explicitly, and scores never imply pass or fail.
5. **Leave open decisions open.** BA assumptions and team proposals stay labelled until they are confirmed. Excluded features are not built.

## Accessibility & Inclusion

- Vietnamese text with full diacritics must render correctly everywhere: labels, validation messages and status badges.
- Each Must function should be reachable within 3 clicks of the role's home screen (NFR-12).
- No product-specific accessibility standard is stated in the SRS. The team's default practice applies (keyboard-operable controls, sufficient contrast, labelled form fields), but it is not a client requirement.
