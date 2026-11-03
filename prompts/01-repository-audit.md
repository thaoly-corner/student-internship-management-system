# Prompt 1 — Repository and requirement audit

Read `CLAUDE.md` and every file under `requirements/` and `docs/`. Inspect the existing repository, package manifests and current code.

Do not modify application code.

Produce:
- `docs/REPOSITORY_AUDIT.md`
- `docs/OPEN_QUESTIONS.md`
- `docs/REQUIREMENT_COVERAGE_BASELINE.md`

Identify the actual stack and whether the repository already has React, Spring Boot and PostgreSQL. Preserve the SRS stack. Identify every mismatch, ambiguous rule, BA assumption and team proposal. Do not invent answers. Confirm the 31-screen inventory, the 57 Must / 19 Should / 4 Could SRS functional priority counts, and the 27 Must / 4 Should screen inventory counts. Report discrepancies rather than silently reconciling them.

Stop and wait for my review before designing or coding.