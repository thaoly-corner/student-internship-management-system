# Review and Approval Criteria

[Tiếng Việt](REVIEW_PROCESS.vi.md)

The development and feedback loop is documented in [Contributing](../CONTRIBUTING.md); branch targets are defined in [Version Control Procedures](VERSION_CONTROL.md).

## Review Criteria

Authors self-check and reviewers assess:

- **Requirement compliance:** the change matches the Jira scope and acceptance criteria.
- **Functional correctness:** intended behavior works and existing behavior is preserved.
- **Coding standards:** names, responsibilities, and implementation follow [Coding Standards](CODING_STANDARDS.md).
- **Maintainability:** the change is understandable, focused, and avoids duplicated logic.
- **Testing / verification:** relevant local checks and CI pass; verification is recorded in the PR.
- **Security / configuration safety:** no secrets or sensitive technical details are exposed; environment configuration is safe.
- **Documentation impact:** affected setup or usage guidance is updated, including bilingual counterparts.

## PR Content and Approval

Use the repository PR template: Jira work item, summary, changes, verification/testing, documentation impact, and checklist. Jira-linked titles use `[SIMS-12] Implement student login` and retain the same ID as the branch and commits.

Keep review feedback specific and constructive. Resolve required changes, push updates, let CI rerun, and obtain re-review before merge. Important changes require approval from at least one team member other than the author. Merge only after applicable checks pass and required feedback is resolved, into the target specified by the branching policy.
