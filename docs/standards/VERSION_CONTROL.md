# Version Control Procedures

[Tiếng Việt](VERSION_CONTROL.vi.md)

## Long-Lived Branches

- `main`: stable, release-ready code; no direct development or force-pushes.
- `dev`: integration branch; no normal direct development or force-pushes.

Submit changes through PRs. The normal development steps are in [Contributing](../CONTRIBUTING.md).

## Branch Naming and Targets

Use a short, lowercase, hyphen-separated description after the Jira ID.

| Pattern | Example | Start from | PR target(s) |
| --- | --- | --- | --- |
| `feature/<JIRA-ID>-<description>` | `feature/SIMS-12-student-login` | `dev` | `dev` |
| `bugfix/<JIRA-ID>-<description>` | `bugfix/SIMS-18-login-validation` | `dev` | `dev` |
| `chore/<JIRA-ID>-<description>` | `chore/SIMS-30-update-dependencies` | `dev` | `dev` |
| `release/<version>` | `release/v1.0.0` | `dev` | `main`, then sync back to `dev` |
| `hotfix/<JIRA-ID>-<description>` | `hotfix/SIMS-25-security-patch` | `main` | `main`, then `dev` |

Use `chore/*` for standalone documentation, maintenance, refactoring, or test work; commit types still describe the actual change. Examples illustrate names, not approved features.

## Release and Hotfix Flows

Normal feature/bugfix work merges into `dev` for integration/testing; it does not automatically merge `dev` directly into `main`.

```text
dev → release/vX.Y.Z → CI / release verification → final review
    → main → tag vX.Y.Z → merge/sync release changes back to dev

main → hotfix/* → implement/test → CI/review → main → dev
```

Use PRs for both the main merge and synchronization back to `dev`. Tag the approved release commit on `main`; resolve synchronization conflicts and rerun relevant checks. Delete completed branches when no longer required.

## Commit and Traceability Rules

Use `<type>(<optional-scope>): <JIRA-ID> <description>` for Jira-linked work. Omit parentheses when there is no scope. Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

```text
feat(auth): SIMS-12 add student login
fix(auth): SIMS-18 validate login input
docs: SIMS-20 update setup instructions
```

PR title: `[SIMS-12] Implement student login`. Keep the same Jira ID across the work item, branch, commits, PR, and integrated change; retain it in the final merge/squash commit or linked PR.

Make meaningful, focused commits. Resolve merge conflicts carefully, rerun relevant checks, and never commit credentials or `.env`.
