# Contributing Guidelines

[Tiếng Việt](CONTRIBUTING.vi.md)

## Normal Development Workflow

1. Select or receive a Jira work item and confirm its scope.
2. Update local `dev` from remote `dev` before starting normal work:

   ```bash
   git switch dev
   git pull --ff-only origin dev
   git switch -c feature/SIMS-12-student-login
   ```

3. Create the appropriate working branch using the [branching policy](standards/VERSION_CONTROL.md); the command above is only a naming example.
4. Implement a focused change.
5. Self-review and run relevant local tests/builds using the [README](../README.md#testing-and-verification).
6. Commit using the Jira-linked commit convention, then push the branch.
7. Open a PR to the appropriate target; normal feature, bugfix, and chore work targets `dev`. Use the repository PR template and a title such as `[SIMS-12] Implement student login`.
8. CI runs. Obtain peer review against the [Review and Approval Criteria](standards/REVIEW_PROCESS.md).
9. If changes are requested, revise, commit, and push; CI runs again and reviewers re-review.
10. Merge after required feedback is resolved, CI passes, and review approval is obtained. Important changes need approval from at least one other team member.
11. Integrate and test the merged change on `dev`, update the Jira work item, and delete the completed working branch when no longer needed.

Normal Jira work does not automatically promote `dev` to `main`. Release and hotfix flows are separate and follow the [version control procedures](standards/VERSION_CONTROL.md).

Do not develop directly on `main` or perform normal development directly on `dev`. Never commit secrets or `.env`; use environment variables and placeholder-only `.env.example`.

## Traceability

For Jira-linked work, keep the same ID across the Jira work item, branch, commits, PR, and integrated change. Preserve the ID in the final merge/squash commit or linked PR so integration remains traceable.

Commit format: `<type>(<optional-scope>): <JIRA-ID> <description>`; omit the parentheses when there is no scope. Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

```text
feat(auth): SIMS-12 add student login
fix(auth): SIMS-18 validate login input
docs: SIMS-20 update setup instructions
```

These examples illustrate naming only; they do not define approved features. Branch names and release/hotfix targets are maintained in the version control procedures.

## Detailed Standards

- [Coding Standards](standards/CODING_STANDARDS.md)
- [Version Control Procedures](standards/VERSION_CONTROL.md)
- [Review and Approval Criteria](standards/REVIEW_PROCESS.md)
- [Documentation Standards](standards/DOCUMENTATION_STANDARDS.md)

Shared project-management reports and meeting records belong in Google Drive; keep repository documentation focused on practical developer guidance.
