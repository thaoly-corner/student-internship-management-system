# SIMS — Product Overview

> Source: `SIMS-SRS v0.3 (draft)` and `SIMS-UI-Screen-Inventory v0.3 (draft)`.
> These are draft specifications, not a final approved baseline. Do not silently resolve open items or BA assumptions.

## Product
Student Internship Management System (SIMS), project CO3011. The system supports the internship lifecycle from company posting through student application, coordinator approval, placement supervision, progress reporting, document/final-report submission, evaluations and completion.

## Actors
- **Student**: maintains own profile, browses published postings, applies, tracks own placement, milestones, progress updates, documents and final report.
- **Company**: creates/manages its own internship postings and evaluates interns at its company.
- **Lecturer**: supervises assigned placements, views assigned students, manages placement milestones (Should), comments on progress updates and submits lecturer evaluation.
- **Internship Coordinator**: single approver; reviews postings and applications, manages placements, assigns lecturers, manages terms and milestone templates, and handles cancellation/period overrides.

## Scope and product constraints
- UI language: Vietnamese consistently; no language switch (NFR-08).
- Required stack in SRS: React, Spring Boot, PostgreSQL.
- Local demonstration from repository with run instructions.
- Roles: Student, Company, Lecturer, Coordinator. No System Administrator role.
- Accounts are created by seed script; no self-registration, user administration or password-change screen.
- No mobile layout is required by the SRS.
- Exclusions: attendance, percentage progress, dashboard charts, university-system integration, Excel/PDF export, one-time Company evaluation links, and transfer between terms.

## Scale and priority
- Screen Inventory: 31 screens: 5 shared, 9 Student, 5 Company, 4 Lecturer, 8 Coordinator.
- Screen Inventory priority: 27 Must, 4 Should.
- SRS functional priority: 57 Must, 19 Should, 4 Could.
- Build increments are I1 → I4. Implement Must screens first, by increment.

## Key product concepts
- **Term (kỳ thực tập)**: semester-level window, including application window and Open/Closed status.
- **Placement (đợt thực tập)**: one approved internship for one student at one posting; inherits the posting's term.
- **Planned end date**: expected end date of one placement; Coordinator may change it for that placement only.
- **Period ended**: derived from planned end date unless Coordinator overrides.
- **Completed**: system state only after all four completion conditions are satisfied; it is not determined by score.
- **Pending**: used for both a new application and a posting awaiting Coordinator confirmation, but these are different objects.

## Important implementation boundary
The SRS describes a full system with Spring Boot and PostgreSQL. If the immediate deliverable is a frontend demo with mocked services, label it as a demo implementation. Do not claim server-side authorization, persistent database storage, or backend validation are implemented by frontend-only mock behavior.
