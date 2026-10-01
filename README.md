# Student Internship Management System

[Tiếng Việt](README.vi.md)

## Project Overview

Student Internship Management System is a university software project developed as a monorepo. This repository currently provides only a runnable backend and frontend foundation; business requirements, the domain model, database schema, API endpoints, authentication, and detailed architecture remain undecided.

## Course Information

- Course: CO3011 - Software Project Management
- Project type: Five-person university software project

## Current Status

Initial Monorepo and Infrastructure Setup

## Technology Stack

- Backend: Java 21, Spring Boot 3.x, and Maven
- Frontend: React with Vite
- Database: PostgreSQL
- Backend testing: JUnit 5
- API testing: Postman
- Version control: Git and GitHub

## Repository Structure

```text
.
├── backend/                 Spring Boot application and tests
├── frontend/                React and Vite application
├── postman/collections/     Future Postman collections
├── docs/                    Contribution and project standards
└── .github/                 GitHub Actions CI and PR template
```

No business modules or API collections are included yet.

## Prerequisites

- Java 21
- Maven 3.6.3 or later
- Node.js 20.19+ or 22.12+
- npm
- Access to a PostgreSQL database configured by the team
- Postman, when API definitions become available

## Environment Configuration

Create a local environment file and add values for your PostgreSQL instance:

```bash
cp .env.example .env
```

```dotenv
DB_URL=
DB_USERNAME=
DB_PASSWORD=
```

Do not commit `.env` or real credentials. The application does not automatically read `.env`; export its values in the shell before starting the backend.

## Backend Setup and Run

From the repository root, load the configured environment and start Spring Boot:

```bash
set -a
. ./.env
set +a
cd backend
mvn spring-boot:run
```

The backend starts on `http://localhost:8080` by default. No application endpoints are defined yet.

## Frontend Setup and Run

```bash
cd frontend
npm ci
npm run dev
```

Vite reports the local development URL, normally `http://localhost:5173`.

## Testing and Verification

Run backend tests and verify packaging:

```bash
cd backend
mvn --batch-mode --no-transfer-progress verify
```

No frontend test framework has been selected. Verify the current frontend skeleton with a production build:

```bash
cd frontend
npm ci
npm run build
```

## Continuous Integration

GitHub Actions runs [CI](.github/workflows/ci.yml) on every pull request, pushes to `main`, `dev`, `release/*`, and `hotfix/*`, and manual runs from the Actions tab. Two jobs run in parallel:

- **Backend test and build:** Java 21, cached Maven dependencies, and `mvn --batch-mode --no-transfer-progress verify` to run tests and package the application.
- **Frontend build:** Node.js 24, cached npm dependencies, `npm ci --no-audit --no-fund`, and `npm run build`.

The current backend context-load test excludes database auto-configuration, so CI does not require PostgreSQL or repository secrets. The frontend currently has no test or lint scripts. New runs cancel older runs for the same pull request or branch.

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
