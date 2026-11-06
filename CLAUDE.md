# CLAUDE.md — SIMS project instructions

## Source of truth
Read these files before implementation:
- `requirements/01-product-overview.md`
- `requirements/02-business-rules.md`
- `requirements/03-screen-inventory.md`
- `requirements/04-user-flows.md`
- `requirements/05-data-model.md`
- `requirements/06-traceability-and-qa.md`
- `docs/DESIGN-BRIEF.md`
- `docs/DECISION_LOG.md` (answered open questions and delegated decisions; SIMS-SRS v0.3 takes precedence over derived documents)
- `docs/PROPOSED_ANSWERS.md` (working assumptions PA-xx, pending team review; cite the PA ID, never present them as confirmed)

The original source documents are SIMS-SRS v0.3 (draft) and SIMS-UI-Screen-Inventory v0.3 (draft). If a derived file conflicts with an original source, stop and report the conflict; do not silently choose one.

## Non-negotiable rules
1. Do not invent or silently change business rules.
2. Keep the Vietnamese UI terminology consistent. User-visible UI must be Vietnamese.
3. Preserve IDs such as FR-01, BR2, AC1 and screen IDs such as S-01, K-06 for traceability.
4. Distinguish Must, Should and Could. Do not implement excluded features without approval.
5. Do not treat BA assumptions or team proposals as client-confirmed requirements.
6. Enforce role permissions in the service/backend layer, not only by hiding navigation.
7. Do not claim frontend mock behavior provides real backend authorization, database persistence, file storage or server validation.
8. Every implemented feature must have working interactions and test evidence; no decorative/inert buttons.
9. Use realistic, repeatable seed/mock data. Keep demo data and business logic separate from UI components.
10. Keep a requirement coverage checklist updated as implementation progresses.

## Technology constraints
The SRS specifies React + Spring Boot + PostgreSQL. Inspect the existing repository first and preserve the established stack. If this task is explicitly frontend-only, use mock services behind a service/repository abstraction and document what remains backend-only. Do not substitute another stack without approval.

## Working protocol
- First analyze the repository and requirements; do not code immediately.
- Report missing/ambiguous requirements and conflicts.
- Propose architecture and module sequence before implementation.
- Implement one module at a time, prioritizing Must screens by increment I1 → I4.
- After each module, run relevant tests and browser checks before proceeding.
- Keep components reusable and accessible.
- Use Impeccable for UX hierarchy, usability, consistency and critique.
- Use `design-taste-frontend` for art direction where appropriate; do not force landing-page styling onto data-heavy enterprise workflows.
- Read and follow `DESIGN.md` after it is approved.
- After changes, report files changed, requirements covered, tests run, remaining gaps and assumptions.

## Completion standard
A screen is not complete merely because it renders. Its required workflow, state changes, validation, permissions, feedback and edge cases must work. Mark mocked behavior clearly. Never claim production readiness for a mock-only demo.
