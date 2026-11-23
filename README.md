# Student Internship Management System

[Tiếng Việt](README.vi.md)

## Project Overview

SIMS manages a university internship from posting to completion for four roles: Student, Company, Lecturer and Internship Coordinator. The user interface is Vietnamese only. Requirements come from SIMS-SRS v0.3 and SIMS-UI-Screen-Inventory v0.3 (drafts, in `source/`), indexed in `requirements/`. Design and architecture are in `DESIGN.md`, `docs/ARCHITECTURE.md` and `docs/IMPLEMENTATION-BACKLOG.md`.

## Course Information

- Course: CO3011 - Software Project Management
- Project type: Five-person university software project

## Current Status

Increments I1 and I2 are implemented (M00–M10). I2 covers browsing/applying, application decisions, role-scoped placement lists, Lecturer assignment, cancellation with audit, closing postings, and term management. See the [I2 handoff](docs/I2-IMPLEMENTATION.md), [backlog](docs/IMPLEMENTATION-BACKLOG.md) and [coverage checklist](docs/REQUIREMENT_COVERAGE_BASELINE.md). I3 starts at M11; later-increment features inside shared screens follow DEC-06.

## Technology Stack

- Backend: Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Flyway, Maven (wrapper included)
- Frontend: React 19 with Vite, React Router, TanStack Query
- Database: PostgreSQL 16 or later
- Testing: JUnit 5 with Testcontainers (backend), Vitest and Testing Library (frontend), Playwright with axe (end-to-end, Chrome and Edge)
- Version control: Git and GitHub

## Repository Structure

```text
.
├── backend/             Spring Boot application, Flyway migrations, tests
├── frontend/            React and Vite application, unit tests, e2e/ Playwright specs
├── requirements/        Derived requirement index (drafts)
├── source/              Original SRS and screen inventory (drafts)
├── docs/                Audit, decisions, design specs, architecture, backlog, standards
├── docker-compose.yml   Optional local PostgreSQL 16
└── .github/             GitHub Actions CI and PR template
```

## Prerequisites

- JDK 21 or later (CI uses 21). Maven is not needed: use `./mvnw`.
- Node.js 24 (matches CI and dependency engine requirements)
- PostgreSQL 16 or later: a local service, or Docker for `docker compose up -d db`
- Docker, also needed for the backend integration tests (Testcontainers)

## Environment Configuration

```bash
cp .env.example .env
```

Fill in `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `SIMS_SEED_PASSWORD`. `SIMS_SEED_PASSWORD` is the plain password given to every demo account and must be at least 8 characters. Never commit `.env`. The application does not read `.env` itself, so export it in the shell first:

```bash
set -a; . ./.env; set +a
```

PowerShell, from the repository root (also accepts the supplied `.env` in the parent workspace):

```powershell
$taskEnvFile = if (Test-Path -LiteralPath '.env') { '.env' } else { '..\.env' }
Get-Content -LiteralPath $taskEnvFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$') {
        $taskValue = $matches[2].Trim().Trim('"').Trim("'")
        Set-Item -LiteralPath ('Env:' + $matches[1]) -Value $taskValue
    }
}
```

From `backend`, run `.\mvnw.cmd spring-boot:run`. Use `npm.cmd` when PowerShell blocks the `npm.ps1` shim. Load the environment separately in each terminal that needs it.

## Run Locally (two processes)

```bash
docker compose up -d db                                     # optional: PostgreSQL 16 on POSTGRES_PORT (default 5433)
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=seed      # reset the database and load the demo data, then exit
./mvnw spring-boot:run                                      # API on http://localhost:8080
```

```bash
cd frontend
npm ci
npm run dev                                                 # http://localhost:5173, proxies /api to :8080
```

- **Database updates:** normal startup applies Flyway migrations and preserves records. The seed resets the schema; use it only on a disposable demo database when fresh sample data is wanted.
- **Port 8080 already taken:** run the backend with `SERVER_PORT=8081` and the frontend with `SIMS_API_TARGET=http://localhost:8081`.
- **Demo accounts:** every account uses the `SIMS_SEED_PASSWORD` value. The full list is in `backend/src/main/java/com/sims/seed/SeedData.java`, for example:
  - `dpv.pham.thuha@sims.example.edu` (Coordinator)
  - `gv.le.hoangphuc@sims.example.edu` (Lecturer)
  - `dn.nguyen.vantai@sims.example.edu` (Company)
  - `sv.2212345@sims.example.edu` (Student)
- **Sample data:** all people, companies and addresses in it are fictional.
- **I3 demo (M14):** the Coordinator changes a Lecturer in K-06 (*Đổi*) and handles cancellation requests that students send from *Kỳ thực tập của tôi*; the open-request count is on the Coordinator home. The Lecturer filters *Sinh viên hướng dẫn* by class, status and overdue milestones.
- **I4 demo (M15–M18):** the seed adds the closed posting *Thực tập sinh Kiểm thử tự động* (Sông Xanh, Lecturer `gv.nguyen.thimai@sims.example.edu`) whose period ended two days ago. `sv.2212349@sims.example.edu` is **Completed** (final report, both evaluations submitted: see *Kết quả thực tập* and X-03). `sv.2212352@sims.example.edu` and `sv.2212355@sims.example.edu` are still In progress with a Draft Lecturer evaluation: they appear in the Coordinator's *Cần chú ý* tab and in the Lecturer's *Đánh giá cần nộp*. All go through the real services (SeedRunnerTest); `e2e/completion.spec.js` finishes one of the two waiting placements per browser.
- **I3 demo (M13):** `sv.2212358@sims.example.edu` has a running placement (moved back 38 days by the seed, In progress) with three weekly reports; `gv.tran.quocbao@sims.example.edu` sees *Báo cáo chờ nhận xét* on the home page and comments in X-05.
- **I3 demo (M12):** `sv.2212345@sims.example.edu` (Lecturer `gv.le.hoangphuc@sims.example.edu`) completes milestones with evidence in *Kỳ thực tập của tôi*; `sv.2212346@sims.example.edu` shows the no-Lecturer block (BR8). The Lecturer tailors milestones from *Sinh viên hướng dẫn* → *Mốc công việc*; the Coordinator edits *Mẫu mốc công việc*.
- **I3 demo (M11):** sign in as `sv.2212346@sims.example.edu` and open *Tài liệu và báo cáo* to upload, download and delete related documents. Uploaded files are stored under `SIMS_STORAGE_ROOT` (default `backend/data/files`, git-ignored); the seed does not create files.
- **I2 demo:** `sv.2212346@sims.example.edu` has a placement awaiting Lecturer assignment; `sv.2212357@sims.example.edu` has a cancelled placement with its reason/history. The seed also covers BR2, full slots, a withdrawn application, an expired posting and an earlier Closed term/posting. All sample accounts use `SIMS_SEED_PASSWORD`.

## Testing and Verification

```bash
cd backend && ./mvnw verify                      # unit and integration tests (needs Docker)
cd frontend && npm run lint && npm test && npm run build
cd frontend && npm run test:e2e                  # needs both processes running and a fresh seed; reads SIMS_SEED_PASSWORD
```

## Continuous Integration

GitHub Actions runs [CI](.github/workflows/ci.yml) on every pull request, on pushes to `main`, `dev`, `release/*` and `hotfix/*`, and on manual runs. Three jobs run:

- **Backend test and build:** JDK 21 and `./mvnw verify`, including the Testcontainers PostgreSQL tests.
- **Frontend lint, test and build:** Node.js 24, `npm ci`, `npm run lint`, `npm test`, `npm run build`.
- **Secret scan:** gitleaks over the full history. Reviewed false positives are listed in `.gitleaksignore`.

The end-to-end suite needs a running backend, a database and browsers, so it is run locally.

## Repository Workflow

`main` holds stable, release-ready code; `dev` is the integration branch. Do not develop directly on `main` or perform normal development directly on `dev`.

```text
Jira → feature/bugfix/chore branch from dev → self-check → commit/push
     → PR to dev → CI → review/revisions → merge → integration/testing → Jira update
```

Branch patterns: `feature/<JIRA-ID>-<description>`, `bugfix/<JIRA-ID>-<description>`, `chore/<JIRA-ID>-<description>`, `hotfix/<JIRA-ID>-<description>`, and `release/<version>`.

Commit: `<type>(<optional-scope>): <JIRA-ID> <description>`; PR title: `[SIMS-12] Implement student login`. Keep the same Jira ID across the work item, branch, commits, PR, and integrated change.

Normal feature/bugfix work targets `dev`. Releases go from `dev` through `release/vX.Y.Z`, CI/verification and review, then to `main`, a release tag, and synchronization back to `dev`. Hotfixes start from `main`, pass testing/CI/review, and merge into `main` and `dev`.

See [Contributing](docs/CONTRIBUTING.md), the [branching policy](docs/standards/VERSION_CONTROL.md), and [review criteria](docs/standards/REVIEW_PROCESS.md).
