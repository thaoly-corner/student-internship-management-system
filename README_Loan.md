# SIMS Claude Code Preparation Pack

This pack reorganizes the two SIMS source specifications into Claude-friendly Markdown documents and phased prompts.

## Contents
- `CLAUDE.md`: persistent project instructions for Claude Code.
- `requirements/`: product overview, business rules, screen inventory, user flows, data model and QA traceability.
- `docs/DESIGN-BRIEF.md`: design constraints and how to use Impeccable + Taste Skill.
- `docs/IMPLEMENTATION-PLAN.md`: gated phases from audit to final QA.
- `prompts/`: prompts to run one phase at a time.

## Important source status
Both source documents are drafts v0.3. The SRS has BA assumptions and open items. Do not treat them as approved requirements. The derived Markdown is a working index/normalization, not a replacement for the original documents. Keep the original DOCX files in the project under `source/` if available.

## Setup in your local project
1. Create/open your SIMS repository.
2. Copy this pack's `CLAUDE.md`, `requirements/`, `docs/` and `prompts/` into the repository root.
3. Keep the original source DOCX files in `source/` for traceability.
4. Ensure Impeccable and Taste Skill are installed in Claude Code.
5. Open Claude Code from the repository root.
6. Run `/impeccable init` if Impeccable requires project initialization.
7. Run `/design-taste-frontend` only in the design phase; check installed skill invocation if the command differs in your version.
8. Paste `prompts/01-repository-audit.md` first.
9. Review the audit and answer open questions. Do not let Claude skip this gate.
10. Continue prompts 02 → 07 one at a time, approving each phase before moving on.

## Critical technical note
The SRS requires React + Spring Boot + PostgreSQL. A frontend-only demo using mock services is a different delivery scope. Decide this explicitly during Phase 0. Do not let Claude silently replace the specified architecture or describe mock behavior as production backend behavior.

## First action
Run only `prompts/01-repository-audit.md`. Do not ask Claude to generate the whole application in one shot.
