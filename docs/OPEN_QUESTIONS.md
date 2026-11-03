# SIMS — Open Questions

> Phase 0 / Prompt 1 deliverable. Audit date: 2026-11-03. Answers recorded 2026-11-03; see §E and [DECISION_LOG.md](DECISION_LOG.md). Every remaining question has a **proposed** answer in [PROPOSED_ANSWERS.md](PROPOSED_ANSWERS.md). Proposals are working assumptions pending team review. See [REPOSITORY_AUDIT.md](REPOSITORY_AUDIT.md) for the evidence behind each question.
> None of these is answered here. Where the source states a default, it is quoted as **source default** and is still not client-confirmed. Until an item is answered, design and code must not assume an answer.
>
> **Blocking** means the next phase (art direction, design system or architecture) cannot proceed correctly without an answer.
> **Before module** means the question must be answered before the named module or screen is implemented.

## A. Delivery scope and project documents

| ID | Question | Why it matters | Blocks |
|---|---|---|---|
| OQ-01 | **Is the deliverable the full SRS stack (React + Spring Boot + PostgreSQL), or a frontend-only demo with mock services?** If both, which comes first? | The SRS requires the full stack. A mock cannot satisfy FR-02/03, FR-66/67, NFR-01–05, 09–11 (audit §8). This determines the architecture, the test strategy and what may be called "complete". | **Answered → DEC-01** (full stack) |
| OQ-02 | **`PRODUCT.md` contradicts the SRS** on application approval (Company vs Coordinator), bilingual vs Vietnamese-only UI, admin role, progress reports, Lecturer linking and grading (audit §5.1). May I rewrite it from SRS v0.3? Or is `PRODUCT.md` describing a different, newer client direction? | Impeccable uses `PRODUCT.md` as design context. If it is left as is, the design phase would build the Company approval flow and a language switch, and both are excluded. | **Answered → DEC-02** (rewritten from SRS) |
| OQ-03 | **`docs/DESIGN-BRIEF.md` and `docs/IMPLEMENTATION-PLAN.md` are missing**, although CLAUDE.md lists the design brief as a source of truth. Can you supply them, or should the design phase proceed without them? | Prompt 2 says to read the design brief first. | **Answered → DEC-03** (files supplied) |
| OQ-24 | **Repository and process.** (a) Should the prep material (`CLAUDE.md`, `requirements/`, `prompts/`, `source/*.docx`, `.claude/`, new `docs/*`) be committed? (b) Under which Jira ID and `feature/…` branch from `dev`? (c) May `README.md` / `README.vi.md` be updated, since they currently say requirements are "undecided"? (d) Does `DOCUMENTATION_STANDARDS.md` ("do not document unapproved requirements") allow committing **draft** v0.3 requirements? | The team workflow forbids work on `main`/`dev`, and all prep files are currently untracked. | **Partly answered → DEC-05** (a, b). (c) README update and (d) the draft-docs policy are still open. Local tooling (`.claude/`, `.impeccable/`) is not committed. |
| OQ-25 | Should new docs follow the `.md` + `.vi.md` bilingual pair convention, or stay English-only? | `DOCUMENTATION_STANDARDS.md` says docs "may be" bilingual. | *Proposed → PA-25* (pending team review) |
| OQ-23 | **Toolchain targets.** Which PostgreSQL version does the team target? Locally there is service `postgresql-x64-18`. May a Maven wrapper (`mvnw`) be added? Locally there is no Maven, so `mvn verify` cannot run here. Is JDK 21 mandatory locally (this machine has JDK 25)? | NFR-11 requires a clean-checkout start within 30 min. Backend tests cannot run on this machine today. | *Proposed → PA-23* (pending team review) |

## B. Source discrepancies (inventory vs SRS)

| ID | Question | Evidence | Blocks |
|---|---|---|---|
| OQ-08 | The inventory says "Requirements without a screen: 30", but FR-02 is mapped to X-01 in §6 and in the SRS. Is the correct count **29**, with FR-02 on X-01? | Audit RA-D3 | *Proposed → PA-08* (pending team review) |
| OQ-09 | **K-01, C-01 and L-01 are Must screens whose only FRs are Should** (FR-65; FR-68). What is the Must content of these home screens? Options: (a) a minimal landing page with navigation only, and Should summaries added later; (b) treat the summaries as Must for these screens. | Audit RA-D1 | **Answered → DEC-07** (delegated) |
| OQ-10 | **13 FR/screen increment mismatches** (e.g. K-06 is I2, but FR-59 and FR-56 are I4 and FR-33 is I3; S-08 is I3, but FR-47/48 are I4). Is a screen delivered incrementally, shipping each FR in its own increment, or is the whole screen built in the screen's increment? | Audit RA-D2 | **Answered → DEC-06** (delegated) |
| OQ-11 | **FR-46 is mapped only to X-05**, but it concerns downloading *placement documents and the current final report*. On which screen do the Lecturer and Coordinator download these? Options: X-03, X-05, or K-06. The answer must not invent a new screen. | Audit RA-D6 | *Proposed → PA-11* (pending team review) |
| OQ-12 | **S-08 (Student, Must) includes a "version list"**, but FR-49 (Could) shows earlier versions to the **Coordinator and Lecturer**. (a) Does the Student see a version list? (b) Is a Could item intended inside a Must screen? (c) Where do the Coordinator and Lecturer see versions? | Audit RA-D4 | *Proposed → PA-12* (pending team review) |
| OQ-13 | **X-03 (Must) shows the result summary to the Student**, which overlaps S-09 (Should). If S-09 is not built, is X-03 the Student's result view? Confirm that the Student sees scores only after Completed (FR-57 and §5.2 "after completion"). | Audit RA-D14 | *Proposed → PA-13* (pending team review) |

## C. Unconfirmed BA assumptions and team proposals (need client or team confirmation)

| ID | Question | Source status | Blocks |
|---|---|---|---|
| OQ-04 | **BA-13 / OI-8.** When one application is approved, do the student's other Pending applications in the same term stay Pending? The source default is that they stay Pending and cannot be approved while the placement is valid. The Coordinator may reject them, and they become approvable if the placement is cancelled. Is this confirmed? And what happens to them when the term's application window closes? | BA default, **not confirmed** | *Proposed → PA-04* (pending team review) |
| OQ-05 | **OI-4 / BA-07.** What are the evaluation criteria, score scale and result weights? The proposal in Appendix A is 5 Company criteria and 4 Lecturer criteria, scored 0–10, with a 50/50 mean. Are scores integers or decimals? Are comments mandatory? How is the overall result rounded? FR-50, FR-53 and FR-63 are **Must** but depend on this. | **Team proposal** | **Partly answered → DEC-04.** Open: criteria list, 0–10 scale, weights, decimal precision, 0.5 tie rule. Before I4. |
| OQ-06 | **BA-08.** Are the Term and Company entities, the term application window and the Open/Closed status confirmed? SRS §2.1 treats multiple terms as client-confirmed (Q14), but BA-08 asks for confirmation. FR-78 (Must) depends on Term. | **BA addition, confirm** | **Answered → DEC-08** (confirmed) |
| OQ-07 | **BA-06.** Confirm the interpretation of `period_ended`: an override value (none / ended / not ended) takes precedence; otherwise it is true when today ≥ planned end date. The planned end date changes per placement only. Can the Coordinator clear an override back to "none"? | **BA interpretation, confirm** | *Proposed → PA-07* (pending team review) |
| OQ-26 | **BA-03 / BA-04 / BA-05.** Are the 10 MB PDF/DOCX limit, the weekly cadence (one update per week) and the Draft→Submitted→reopen evaluation lifecycle accepted by the client, or are they team-only? | Team assumptions | *Proposed → PA-26* (pending team review) |

## D. Ambiguous business rules (source silent or unclear)

| ID | Question | Related IDs | Blocks |
|---|---|---|---|
| OQ-14 | **The data model has no audit or reason storage.** Where are these recorded: the period-override reason (FR-59), the evaluation reopen reason (FR-56), the actor and time of overrides, reopenings and submissions (FR-69, NFR-10), and the reason for declining a cancellation request? Should it be a separate audit-log entity, or fields on each entity? | FR-56, FR-59, FR-69, NFR-10 | *Proposed → PA-14* (pending team review) |
| OQ-15 | **Placement start date.** FR-35 computes milestone due dates from the "placement start date", and internship_status becomes In progress "once the start date has been reached". The Placement entity has no start date. Is it always the posting's internship start date? Can the Coordinator change it? | FR-25, FR-35, §3.1 | *Proposed → PA-15* (pending team review) |
| OQ-16 | **User display names.** The User entity has no name field. How are Lecturer, Company-user and Coordinator names shown (assigned Lecturer, "decided by", comment author, evaluator)? Should a name field be added? | §3, FR-30, FR-43 | *Proposed → PA-16* (pending team review) |
| OQ-17 | **Reporting week (FR-41, Should).** Is a week Monday–Sunday (calendar) or a 7-day window from the placement start? Is the "reporting date/period" in FR-40 one field or two? May updates be submitted before the placement start date or after the planned end date? | FR-40, FR-41, BA-04 | *Proposed → PA-17* (pending team review) |
| OQ-18 | **Re-applying to the same posting.** FR-19 allows "at most one application per posting". Does a **Withdrawn** or **Rejected** application block a new application to the same posting? | FR-19, FR-23 | *Proposed → PA-18* (pending team review) |
| OQ-19 | **Effects of closing.** When a **posting** is closed (FR-15), what happens to its Pending applications? When a **term** is closed (FR-79), what happens to its Pending postings, Pending applications and active placements? And is the term application window separate from Open/Closed, i.e. can an Open term have a closed window? | FR-15, FR-21, FR-79 | *Proposed → PA-19* (pending team review) |
| OQ-20 | **Changing the Lecturer (FR-33).** What happens to the previous Lecturer's Draft or Submitted evaluation and their comments? Does the previous Lecturer keep read access? | FR-33, FR-53, FR-54 | *Proposed → PA-20* (pending team review) |
| OQ-21 | **Student profile edits (FR-05/06).** May a Student edit their **university email**, which is also the login email, and their **student ID**? Both must be unique. Are class and major free text or seeded lists? Can the profile be edited after a placement exists? | FR-05, FR-06 | *Proposed → PA-21* (pending team review) |
| OQ-22 | **Date and time semantics.** Is the application deadline inclusive, i.e. can a student apply *on* the deadline day? Are the dates date-only, or date-time in Asia/Ho_Chi_Minh? Is Completed evaluated on every relevant change (event-driven) or by a scheduled job, given that the period can end purely by time passing? Which date format is shown (e.g. dd/MM/yyyy)? | FR-21, FR-58, FR-60 | **Partly answered → DEC-09** (completion after the period ends); the rest is proposed in PA-22 / PA-22b |
| OQ-27 | **Cancellation requests (FR-77).** May a Student have more than one Open request? Must the Coordinator give a reason when **declining** a request? Can a Student request cancellation of a placement that is Approved but not yet In progress? | FR-32, FR-77 | *Proposed → PA-27* (pending team review) |
| OQ-28 | **Account cardinality.** Can several Company users belong to one company, each able to evaluate (FR-52)? Is there exactly one Coordinator account, or several users with the Coordinator role ("single approver" = role or person)? | FR-52, BR3 | *Proposed → PA-28* (pending team review) |
| OQ-29 | **Milestones.** Is completion evidence (FR-38, "text or file") a free-text field, a file subject to FR-44, or both? Can a Student un-complete a milestone? If the Lecturer edits milestones (FR-37), may they delete a completed one? | FR-37, FR-38 | *Proposed → PA-29* (pending team review) |
| OQ-30 | **Documents.** Can a Student delete or replace an uploaded related document (FR-45)? Does FR-44 also apply to the final report file? | FR-44, FR-45, FR-47 | *Proposed → PA-30* (pending team review) |
| OQ-31 | **Visibility of postings to Students.** After a posting closes or its deadline passes, can a Student who applied still open its detail from S-05? Are postings past their deadline still listed in S-03 (visible, but Apply disabled)? | FR-13, FR-16, FR-21 | *Proposed → PA-31* (pending team review) |
| OQ-32 | **Lecturer pool and capacity.** Are all Lecturer accounts eligible for any placement? Is there a maximum number of students per Lecturer? The source is silent; no default is assumed. | FR-75 | *Proposed → PA-32* (pending team review) |

## E. Answer log

| ID | Answer | Decided by / date | Recorded in |
|---|---|---|---|
| OQ-01 | Full stack (React + Spring Boot + PostgreSQL). | Project owner, 2026-11-03 | DEC-01 |
| OQ-02 | Rewrite `PRODUCT.md` from the SRS; the SRS takes precedence. | Project owner, 2026-11-03 | DEC-02, `PRODUCT.md` |
| OQ-03 | Missing files added by the owner. | Project owner, 2026-11-03 | DEC-03 |
| OQ-05 (part) | Decimal scores, optional comments, overall result rounded to the nearest 0.5. | Project owner, 2026-11-03 | DEC-04 |
| OQ-09 | Home screens: the Must core (landing, navigation, FR-68) plus Should summary panels added per increment. | Delegated to Claude, 2026-11-03 | DEC-07 |
| OQ-10 | The FR increment is authoritative. A screen is built in its own increment, and later FRs are added in their increment. | Delegated to Claude, 2026-11-03 | DEC-06 |
| OQ-24 (part) | New branch, pushed when finished. | Project owner, 2026-11-03 | DEC-05 |
| OQ-06 | Confirm BA-08 (Company and Term entities, application window, Open/Closed). | Project owner, 2026-11-03 | DEC-08 |
| OQ-22 (part) | Completion is evaluated after the period has ended. | Project owner, 2026-11-03 | DEC-09 |
