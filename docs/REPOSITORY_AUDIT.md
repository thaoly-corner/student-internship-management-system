# SIMS — Repository and Requirement Audit

> Phase 0 / Prompt 1 deliverable. Audit date: 2026-11-03. Branch inspected: `main` at `56323cd` (working tree has untracked files, listed in §1.3).
> No application code was changed. The only side effect was `npm ci` and `npm run build` in `frontend/`, which created `frontend/node_modules/` and `frontend/dist/`. Both are git-ignored.
> Companion documents: [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) and [REQUIREMENT_COVERAGE_BASELINE.md](REQUIREMENT_COVERAGE_BASELINE.md).

## Post-review update (2026-11-03)

The project owner answered the blocking questions. Every decision is recorded in [DECISION_LOG.md](DECISION_LOG.md).

| Finding | Resolution |
|---|---|
| Delivery scope (OQ-01) | **Full stack** (DEC-01). Audit §8 now lists requirements that must be server-implemented, not mock limits. |
| `PRODUCT.md` conflict (§5.1) | **Resolved:** `PRODUCT.md` was rewritten from SRS v0.3. The SRS takes precedence (DEC-02). |
| Missing files (§5.2) | **Resolved:** `docs/DESIGN-BRIEF.md` and `docs/IMPLEMENTATION-PLAN.md` were supplied. *New finding:* the plan put K-06 in I3, but the inventory lists I2. This is resolved by DEC-06 and the plan has been corrected (DEC-03). |
| RA-D1 Must home screens with Should FRs | Resolved by DEC-07 (delegated). |
| RA-D2 Increment mismatches | Resolved by DEC-06 (delegated). The schedule is in the coverage baseline §2a. |
| RA-D5 Evaluation criteria | Partly resolved by DEC-04 (decimals, optional comments, rounding to 0.5). Criteria, scale and weights are still open. |
| Branch / commit (§1.3) | DEC-05: branch `chore/SIMS-00-requirements-baseline` from `dev`. `SIMS-00` is a placeholder Jira ID. |

The rest of this audit is unchanged and reflects the repository as it stood on 2026-11-03, before review.

## 0. Summary

| Topic | Finding |
|---|---|
| Stack | React 19 + Vite 8 (frontend), Java 21 + Spring Boot 3.5.16 + Maven (backend), PostgreSQL driver. **This matches the SRS stack (React, Spring Boot, PostgreSQL).** |
| Implementation state | Skeleton only. **0 of 80 FRs and 0 of 31 screens are implemented.** There are no business classes, routes, entities, migrations, seed data, security or tests beyond a context-load test. |
| Count checks | 31 screens (5 X / 9 S / 5 C / 4 L / 8 K) ✅ · 27 Must / 4 Should screens ✅ · 57 Must / 19 Should / 4 Could FRs ✅ (all checked against the original DOCX sources) |
| Source discrepancies | The inventory says 30 FRs have no screen; the real count is 29 (FR-02 is double-listed). 13 screen/FR increment mismatches. 3 Must screens contain only Should FRs. A Could item (FR-49) appears in a Must screen. Details in §4. |
| Blocking document conflicts | **`PRODUCT.md` contradicts the SRS** on who approves applications, UI language, the admin role, progress reporting and grading. `docs/DESIGN-BRIEF.md` and `docs/IMPLEMENTATION-PLAN.md` are referenced but **missing**. Details in §5. |
| Delivery-scope decision needed | Full stack (SRS) or frontend-only mock demo. Not yet decided; see OQ-01. |

---

## 1. Repository inventory

### 1.1 Structure (tracked and untracked, excluding `.git`)

```text
.
├── backend/                     Spring Boot skeleton (tracked); target/ present locally (ignored)
│   ├── pom.xml
│   └── src/{main,test}/java/com/sims/SimsApplication*.java, application.properties
├── frontend/                    React + Vite skeleton (tracked)
│   ├── package.json, package-lock.json, vite.config.js, index.html
│   └── src/{main.jsx, App.jsx, App.css, index.css}
├── postman/collections/.gitkeep
├── docs/                        Team process docs (EN + .vi.md pairs) — tracked
│   ├── CONTRIBUTING(.vi).md
│   ├── project-management/COMMUNICATION_PLAN(.vi).md
│   └── standards/{CODING,DOCUMENTATION,REVIEW_PROCESS,VERSION_CONTROL}_STANDARDS(.vi).md
├── .github/workflows/ci.yml, pull_request_template.md
├── .env.example, .gitignore, README.md, README.vi.md
│
├── CLAUDE.md                    ── untracked ──
├── PRODUCT.md                   ── untracked (Impeccable product file) ──
├── README_Loan.md               ── untracked (prep-pack readme) ──
├── prompts/01..07-*.md          ── untracked ──
├── requirements/01..06-*.md, screen-inventory.csv  ── untracked ──
├── source/SIMS-SRS.docx, SIMS-UI-Screen-Inventory.docx  ── untracked ──
└── .claude/ (skills, agents, settings), .impeccable/  ── untracked ──
```

### 1.2 Package manifests and configuration

| File | Contents | Observations |
|---|---|---|
| `frontend/package.json` | `react ^19.3.0`, `react-dom ^19.3.0`; dev: `vite ^8.3.1`, `@vitejs/plugin-react ^6.1.1`. Scripts: `dev`, `build`, `preview`. | No router, no state or data library, no form or validation library, **no test runner, no linter**, no TypeScript. Plain `.jsx`. |
| `frontend/index.html` | `<html lang="en">`, English title | Conflicts with NFR-08 (Vietnamese-only UI). Must change to `lang="vi"` once implementation starts. |
| `frontend/src/App.jsx` | Placeholder heading "Student Internship Management System" / "Initial project setup" | English placeholder text; nothing to reuse. |
| `backend/pom.xml` | Parent `spring-boot-starter-parent 3.5.16`; Java 21; starters `web`, `validation`, `data-jpa`; `postgresql` (runtime); `spring-boot-starter-test`. | **No `spring-boot-starter-security`** (needed for FR-02/03, NFR-01, NFR-09). **No Flyway or Liquibase** (schema and seeds for FR-67, FR-70, NFR-04). No Maven wrapper (`mvnw`). |
| `backend/.../application.properties` | Datasource from `${DB_URL}`, `${DB_USERNAME}`, `${DB_PASSWORD}`; `ddl-auto=none` | No schema-management strategy yet. No session-timeout configuration (NFR-09: 30 min). No multipart limits (FR-44: 10 MB). |
| `backend/.../SimsApplicationTests.java` | `contextLoads()` with DataSource and JPA auto-config excluded | The only test in the repository. |
| `.env.example` | `DB_URL=`, `DB_USERNAME=`, `DB_PASSWORD=` | Placeholders only, no secrets. ✅ NFR-09 "no secrets in repository" holds today. |
| `.github/workflows/ci.yml` | Backend: JDK 21 Temurin, `mvn verify`. Frontend: Node 24, `npm ci`, `npm run build`. | CI has no frontend tests or lint, no DB service, no browser tests. |
| `.claude/settings.local.json` | Impeccable hooks on SessionStart, PostToolUse (Edit/Write) and Stop | Design-detector hook is active for this project. |
| `.claude/settings.json` | Enables `taste-skill` plugin | — |

### 1.3 Git state

- Branch: `main`, which is the same commit as `origin/main` and `origin/dev` (`56323cd`, "chore: initialize SIMS project structure"). There is also a remote `chore/SIMS-00-test-ci` branch.
- The team workflow (README, `docs/CONTRIBUTING.md`, `docs/standards/VERSION_CONTROL.md`) forbids development directly on `main` or `dev`. Work must go through `feature/<JIRA-ID>-…` branches from `dev`, with Jira-linked commits and PRs.
- **All of the AI preparation material is untracked**: `CLAUDE.md`, `PRODUCT.md`, `README_Loan.md`, `prompts/`, `requirements/`, `source/`, `.claude/`, `.impeccable/`. Nothing in it is committed yet. Whether to commit it, and under which Jira ID, is OQ-24.
- `source/*.docx` are the original drafts. Committing them is a team decision (OQ-24).

### 1.4 Local toolchain (this machine)

| Tool | Found | Required by repository | Status |
|---|---|---|---|
| Node.js | v24.11.1 | README: 20.19+ or 22.12+; CI: 24 | ✅ |
| npm | 11.6.2 | — | ✅ |
| Java | 25.0.1 | `java.version` 21 (Boot parent sets `release 21`) | ⚠ This should compile for release 21, but it differs from CI's JDK 21 and has not been verified. |
| Maven | **not on PATH**, and no `mvnw` | README: Maven 3.6.3+ | ❌ The backend cannot be built or tested on this machine as-is. |
| PostgreSQL | Windows service `postgresql-x64-18` **Running**; `psql` not on PATH | "PostgreSQL configured by the team" (version unspecified) | ⚠ A server is available. The version the team targets is unspecified. |
| Docker | Installed | Not used by the repository | Optional |

### 1.5 Verification run during audit

| Check | Command | Result |
|---|---|---|
| Frontend install | `npm ci --no-audit --no-fund` | ✅ 19 packages |
| Frontend build | `npm run build` | ✅ Built in 195 ms; JS bundle 219.75 kB (68.65 kB gzipped) |
| Backend test | `mvn verify` | ⛔ **Not run**, because Maven is not installed and there is no wrapper. CI is the only evidence the backend builds. `backend/target/` contains previously compiled classes from an unknown earlier build. |

---

## 2. Stack verdict

| SRS constraint (§2 Constraints, Task 1.7/1.8) | In repository? | Gap |
|---|---|---|
| React | ✅ React 19.3 + Vite 8 | No router, no tests, no lint. |
| Spring Boot | ✅ 3.5.16, Java 21 | Missing Spring Security, migrations, seed mechanism, multipart config, and every domain module. |
| PostgreSQL | ✅ JDBC driver plus env-based datasource | No schema, migrations, constraints (NFR-04) or seed data (FR-70). |

**Recommendation:** keep this stack. Nothing in the repository conflicts with the SRS stack, and nothing should be substituted.

The tooling needed later should be proposed in Prompt 4 (architecture), not added now:
- Frontend: router, test runner, browser E2E for NFR-07.
- Backend: Spring Security, Flyway or Liquibase, a seed runner, and the Maven wrapper.

Per `docs/standards/CODING_STANDARDS.md`, each new dependency needs an approved work item.

---

## 3. Count verification (against the original DOCX sources)

The DOCX files under `source/` were extracted and parsed. All FR rows and screen rows were counted programmatically.

### 3.1 Screen inventory — confirmed ✅

| Area | Expected | Found in `SIMS-UI-Screen-Inventory.docx` | Found in `requirements/screen-inventory.csv` and `03-screen-inventory.md` |
|---|---|---|---|
| Total screens | 31 | 31 | 31 (CSV is identical row-for-row to the DOCX tables) |
| Shared (X) / Student (S) / Company (C) / Lecturer (L) / Coordinator (K) | 5 / 9 / 5 / 4 / 8 | 5 / 9 / 5 / 4 / 8 | same |
| Must / Should | 27 / 4 | 27 / 4 | same |
| Should screens | — | S-09 (I4), L-03 (I3), K-07 (I3), K-08 (I2) | same |
| Must screens per increment | — | I1: 10 · I2: 10 · I3: 4 · I4: 3 | same |

Must screens by increment, which is the proposed build order:
- **I1 (10):** X-01, X-02, S-01, S-02, C-01, C-02, C-03, L-01, K-01, K-02
- **I2 (10):** X-04, S-03, S-04, S-05, C-04, L-02, K-03, K-04, K-05, K-06
- **I3 (4):** X-05, S-06, S-07, S-08
- **I4 (3):** X-03, C-05, L-04

### 3.2 SRS functional priorities — confirmed ✅

| Priority | Expected | Counted FR rows in `SIMS-SRS.docx` §6 | SRS §8 statement |
|---|---|---|---|
| Must | 57 | 57 (MUST-01 … MUST-15) | "57 Must" |
| Should | 19 | 19 (SHOULD-01 … SHOULD-10) | "19 Should" |
| Could | 4 | 4 (COULD-01 … COULD-04) | "4 Could" |
| **Total** | 80 | **80**. FR-01 … FR-80 are all present, with no gaps or duplicates. | — |

FR count by priority and increment:

| | I1 | I2 | I3 | I4 |
|---|---|---|---|---|
| Must | 16 | 16 | 10 | 15 |
| Should | 2 | 7 | 7 | 3 |
| Could | — | — | — | 4 |

Other SRS IDs present: NFR-01 … NFR-12; BR1 … BR9; AC1 … AC13; F1 … F10; BA-01 … BA-13; OI-4 and OI-8 (open).

---

## 4. Discrepancies found in the sources

These are reported, not reconciled. Each one links to an open question.

| ID | Discrepancy | Evidence | Question |
|---|---|---|---|
| RA-D1 | **Must screens whose mapped FRs are all Should.** K-01 (Must, I1) maps only to FR-65 (Should, I4). C-01 and L-01 (Must, I1) map only to FR-68 (Should, I1). | Inventory §2 vs SRS §6 | OQ-09 |
| RA-D2 | **Screen increment earlier than its FR increment.** S-01 (I1) ← FR-22 (I2); S-08 (I3) ← FR-47, FR-48 (I4) and FR-49 (I4, Could); C-02 (I1) ← FR-15 (I2); C-04 (I2) ← FR-52 (I4); L-02 (I2) ← FR-54 (I4), FR-74 (I3); K-01 (I1) ← FR-65 (I4); K-05 (I2) ← FR-62 (I4); K-06 (I2) ← FR-59 (I4), FR-33 (I3), FR-56 (I4). That makes 13 FR/screen pairs. Taken literally, an "I2" K-06 would ship with only FR-32 and FR-75. | Inventory §2 vs SRS §6 | OQ-10 |
| RA-D3 | **"Requirements without a screen: 30" is actually 29.** FR-02 is listed in inventory §5 (no screen), but §6 and the SRS map it to X-01. The derived `03-screen-inventory.md` copies the 30-row list. | Inventory §1, §5, §6 | OQ-08 |
| RA-D4 | **A Could feature sits inside a Must screen and the wrong role.** S-08 (Student, Must, I3) purpose includes "version list" via FR-49 (Could, I4). FR-49 says earlier versions are shown to the **Coordinator and assigned Lecturer**, not the Student. | Inventory S-08; SRS FR-49 | OQ-12 |
| RA-D5 | **Must results depend on an unconfirmed proposal.** FR-50 and FR-53 (criteria) and FR-63 (result summary, Must) depend on Appendix A, which is a team proposal with weights "to confirm" (OI-4, BA-07). | SRS FR-63, App. A, §10 | OQ-05 |
| RA-D6 | **FR-46 is mapped only to X-05** (Progress Update Detail). It covers downloading *documents and the current final report*, which are not part of a progress update. No Lecturer or Coordinator screen is named for this. | Inventory §6 | OQ-11 |
| RA-D7 | **The data model has no field for audit reasons or an audit log.** FR-59 needs a reason for the period override, FR-56 a reopen reason, and FR-69 and NFR-10 need actor and time for "approvals, rejections, overrides, reopenings and submissions". Placement and Evaluation entities have no such fields, and there is no audit entity. | SRS §3 vs FR-56/59/69 | OQ-14 |
| RA-D8 | **The placement start date is undefined.** FR-35 computes milestone due dates from "placement start date", and §3.1 says a placement is "In progress once the start date has been reached". The Placement entity has only `planned end date`. | SRS §3, §3.1, FR-35 | OQ-15 |
| RA-D9 | **User has no name field.** Lecturer, Company and Coordinator users have only email, role and status, yet screens show the assigned Lecturer, the deciding user and comment authors. | SRS §3 | OQ-16 |
| RA-D10 | **Term status is both confirmed and unconfirmed.** SRS §2.1 says multiple terms are client-confirmed (Q14, A22). BA-08 says the Term entity and its Open/Closed status are a "BA addition, confirm". FR-78 (Must) depends on Term. | SRS §2.1 vs §2.2 BA-08 | OQ-06 |
| RA-D11 | **The derived navigation is flattened.** `03-screen-inventory.md` writes role navigation as a single → chain, e.g. S-01 → S-03 → S-04 → S-05 …. The source uses `·` for top-level menu items and `→` for drill-down (S-03 → S-04, S-06 → S-07 → X-05). | Inventory §3 vs derived file | — (a correction to the derived file; see §6) |
| RA-D12 | **Derived business rules drop priority labels.** `02-business-rules.md` states FR-14 (edit), FR-15 (close), FR-21 (deadline and window), FR-28 (slot limit) and FR-23 (withdraw) as plain rules with no Should marker. The SRS classes them as Should. | SRS SHOULD-05, SHOULD-06 | — (a correction to the derived file; see §6) |
| RA-D13 | **K-02 omits FR-15.** K-02's purpose includes "close a posting" (FR-15, Coordinator may close), but its requirement column lists only FR-12. | Inventory K-02 | — (traceability note) |
| RA-D14 | **The Student can see the result before S-09 exists.** X-03 (Must, I4, Student role) shows the result summary (FR-63). S-09 (Should) is the Student's "result" screen. The Student therefore sees scores in X-03 even if S-09 is not built, but only for Completed placements per FR-63 and the permission matrix. | Inventory X-03, S-09; SRS §5.2 | OQ-13 |

---

## 5. Conflicts between project documents

CLAUDE.md requires stopping and reporting when a derived file conflicts with an original source.

### 5.1 `PRODUCT.md` vs SRS v0.3 / Screen Inventory v0.3 — **blocking for design phase**

`PRODUCT.md` is the Impeccable product context file. Impeccable reads it during design work, so if it stays wrong the design phase will start from wrong assumptions.

| `PRODUCT.md` says | SRS v0.3 says | Severity |
|---|---|---|
| "Company mentors … review applications, accept or reject students"; "Placement is decided by the companies, not by the university"; "The company approves which students join it." | **The Coordinator is the single approver; the Company has no approval step** (client-confirmed A2, A21, BR3; FR-25, FR-29). Company has **no access to applications** (§5.2: "-"). | ❌ Contradicts a client-confirmed decision |
| "The UI must be **bilingual, Vietnamese and English**"; principle 4 "Equal in both languages". | **The whole UI is Vietnamese; there is no language switch** (NFR-08, Q15, A23, E12; inventory §4 "not built"). | ❌ Contradicts a client-confirmed decision |
| "Admin / department staff … exact responsibilities undecided." | The **Internship Coordinator** role is fully specified. There is **no admin role** (A7, BA-12, inventory §4). | ❌ Contradicts the SRS |
| "Whether periodic progress reports … are in scope … not selected as a core workflow." | Progress updates are **MUST-06** (FR-40, FR-42, FR-43). | ❌ Contradicts the SRS |
| "How faculty supervisors are linked to students" is open. | **The Coordinator assigns the Lecturer** at or after approval (FR-75, BR8; client Q11). | ❌ Contradicts the SRS |
| Evaluations "lead to the student's grade" / "produce the grade". | The result is "shown for information only" and is **not a completion condition** (BR7, FR-61, App. A). The weights are unconfirmed. | ⚠ Misleading |
| "Authentication method, the domain model, the API, and the database schema are all still undecided." | The SRS defines the data model (§3), status models (§4) and auth (FR-01–04). The API and schema design are still to come. | ⚠ Stale |
| Principle 3 "not a shared screen filtered by permissions". | The inventory defines 5 shared X-screens (X-03, X-04, X-05) with role-scoped content. | ⚠ Tension |

**Recommendation (not applied):** rewrite `PRODUCT.md` from the SRS before Prompt 2 (art direction). This edits a non-code file that you own, so I need your approval first (OQ-02).

### 5.2 Missing referenced files

| Referenced file | Referenced by | Status |
|---|---|---|
| `docs/DESIGN-BRIEF.md` | `CLAUDE.md` (source-of-truth list), `README_Loan.md`, `prompts/02-art-direction.md` | **Missing.** It cannot be read, and the design constraints it was meant to hold are unknown (OQ-03). |
| `docs/IMPLEMENTATION-PLAN.md` | `README_Loan.md` | **Missing** (OQ-03). |
| `DESIGN.md` | `CLAUDE.md`, prompts 03–05 | Not expected yet; it is produced in Prompt 3. |

### 5.3 Other repository-document tensions

| Item | Detail | Question |
|---|---|---|
| `README.md` / `README.vi.md` | They say business requirements, domain model, schema, endpoints and auth "remain undecided", and that no business modules exist. They will be stale once the requirements are adopted. | OQ-24 |
| `docs/standards/DOCUMENTATION_STANDARDS.md` | It says "Do not document unapproved requirements … schemas …". `requirements/` is derived from **draft** v0.3 sources and is uncommitted. The team needs to decide whether those files may be committed as drafts. | OQ-24 |
| Bilingual doc convention | Repository docs use `.md` + `.vi.md` pairs ("may be bilingual"). These audit documents are English-only. | OQ-25 |
| Branch / Jira workflow | All work must be on a `feature/<JIRA-ID>-…` branch from `dev`. The current checkout is `main`, and there is no Jira ID for this AI-assisted work. | OQ-24 |
| `index.html lang="en"` | Conflicts with NFR-08. Fix during implementation; it is noted, not changed. | — |
| CI vs local | CI uses JDK 21 and Node 24. Locally there is JDK 25, no Maven, and Postgres 18. The team has not stated a PostgreSQL version. | OQ-23 |

---

## 6. Accuracy of derived `requirements/` files vs. sources

| File | Verdict | Issues |
|---|---|---|
| `01-product-overview.md` | Accurate | — |
| `02-business-rules.md` | Mostly accurate | RA-D12: Should items are not marked. It lists BA-03…BA-08 and BA-13 but omits BA-01, BA-02 and BA-09…BA-12. These are mostly scope exclusions that appear elsewhere. |
| `03-screen-inventory.md` / `screen-inventory.csv` | Screen table identical to source ✅ | RA-D11: navigation flattened. RA-D3: inherited "30" count. Inventory §6 (FR→screen map) is not reproduced; it is now in REQUIREMENT_COVERAGE_BASELINE.md. |
| `04-user-flows.md` | Business-level, consistent | Flow 2 step 4 states the deadline and window check (FR-21, Should) without marking it Should. |
| `05-data-model.md` | Accurate abridgement | It omits the override enum values (none / ended / not ended) and the "Handled when Coordinator cancels or declines" rule for cancellation requests. |
| `06-traceability-and-qa.md` | Consistent | K-01 is checked as "(Should)" while the screen is Must (RA-D1). |

I made no edits to these files. Corrections need your approval.

---

## 7. Assumptions, proposals and open items in the sources (not client-confirmed)

These must stay visibly unresolved in design and code (CLAUDE.md rule 5).

| ID | Item | Source status | Affects |
|---|---|---|---|
| BA-01 | "Pending" used for both applications and postings (different objects) | BA naming | Status labels and Vietnamese terms |
| BA-02 | Accounts from seed; no registration, user admin or password change | Team | X-01, FR-70 |
| BA-03 | PDF/DOCX, 10 MB per file | Team assumption | FR-44, NFR-05 |
| BA-04 | Weekly progress updates, at most one per week | Team (Should) | FR-41 |
| BA-05 | Evaluation Draft → Submitted; Coordinator reopen | Team (Should) | FR-51, FR-53, FR-56 |
| BA-06 | Planned end date per placement; `period_ended` separate from Completed | **BA interpretation, confirm** | FR-58, FR-59, K-06 |
| BA-07 | Evaluation criteria (Appendix A); weights not fixed | **Team proposal** | FR-50, FR-53, FR-63 |
| BA-08 | Company and Term entities; Term window plus Open/Closed status | **BA addition, confirm** | FR-78–80, K-08 |
| BA-09 | No notification screen; simulated email is Could | Team | FR-71 |
| BA-10 | Company users always log in (no one-time link) | Team | C-05 |
| BA-11 | No Excel/PDF export; CSV import via seed | Team | FR-70, FR-72 |
| BA-12 | RBAC, hashing and audit built; HTTPS and backup only recommended | Team | NFR-01, NFR-09, NFR-10 |
| BA-13 | Other Pending applications stay Pending after one is approved | **BA default (OI-8)** | FR-25, FR-27, K-04 |
| OI-4 | Criteria and result weights (50/50 proposed) | **Open** | FR-63, X-03, S-09 |
| OI-8 | Same as BA-13 | **Open (not blocking)** | — |
| NFR-06/07/09/11/12 targets | 2 s response, Chrome/Edge 1366×768, 30 min idle, 30 min setup, 3 clicks | Team targets, not client requirements | QA plan |
| Q11–Q15 numbering | "Adjust if the Client Interaction Log numbers them differently" | BA caveat | Traceability |

---

## 8. Frontend-only mock vs. full stack — what a mock cannot honestly claim

If the agreed deliverable is a frontend demo (OQ-01), the following requirements **cannot be satisfied** by mock services. They must be reported as backend-only and not complete:

- **FR-02 / FR-03 / NFR-01:** server-side session refusal and RBAC on every API call. A mock guard is UI behaviour only.
- **FR-66 / NFR-02:** server-side validation. Client validation is not equivalent.
- **FR-67 / NFR-03:** persistence across server restart. Browser storage is not a database.
- **NFR-04:** DB-level uniqueness of one non-cancelled placement per student and term, under concurrent approvals.
- **FR-44 / NFR-05:** real file storage and server-side size and type enforcement.
- **NFR-09:** salted password hashing, and session expiry enforced by the server.
- **NFR-10 / FR-69:** a tamper-resistant audit trail.
- **FR-70:** a seed *script* against PostgreSQL. A mock fixture only approximates it.
- **NFR-11:** clean-checkout start of the actual system.

---

## 9. Proposed next step (awaiting your review)

1. Answer the blocking questions in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md), especially OQ-01 (delivery scope), OQ-02 (PRODUCT.md), OQ-03 (missing design brief), OQ-05 (evaluation criteria) and OQ-24 (branch and commit policy).
2. After approval, proceed to Prompt 2 (art direction). Per CLAUDE.md and the prompt, I will not design or code until you say so.
