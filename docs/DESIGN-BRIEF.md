# SIMS — Design Brief (for Impeccable + Taste Skill)

> This file is a design brief, not an approved visual specification. Requirements determine behavior; the design skills may propose visual direction but must not invent product scope.

## Product context
SIMS is a multi-role university internship management system. Primary UI users are Student, Company, Lecturer and Internship Coordinator. The interface must be Vietnamese-only.

## UX priorities
1. Make role and current workflow context immediately clear.
2. Make status and next action easy to understand.
3. Prioritize dense operational lists for Company, Lecturer and Coordinator while keeping Student tasks approachable.
4. Make lifecycle and completion conditions understandable without implying score-based completion.
5. Prevent invalid transitions through clear disabled states, validation and confirmation.
6. Maintain consistent navigation, terminology, status labels and feedback across roles.

## Design constraints
- 31 screens are listed in `03-screen-inventory.md`.
- Must screens first, in increments I1 → I4.
- No mobile layout is required by the SRS; still avoid broken layout at the required desktop viewport.
- NFR-07: latest stable Chrome and Edge, all Must scenarios at 1366x768.
- UI language must be Vietnamese. English screen names are internal references only.
- No dashboard charts; this is an explicit exclusion, despite Coordinator overview counts and attention indicators.

## Design-system deliverables
Create `DESIGN.md` with:
- Art direction rationale and visual principles.
- Color tokens with semantic status colors.
- Typography scale and Vietnamese font support.
- Spacing, sizing, radius, border and elevation tokens.
- Navigation patterns for four roles.
- Table/list patterns, filters, pagination and detail layouts.
- Form patterns and validation/error feedback.
- Status badge semantics for Posting, Application, Placement, Term, Milestone and Evaluation.
- Modal/drawer/confirmation patterns.
- Empty, loading, error, success, disabled and read-only states.
- Responsive behavior only where needed to prevent layout failure; do not expand scope into a mobile product.

## Use of skills
- Use Impeccable primarily for information hierarchy, usability, accessibility, consistency and interface critique.
- Use Taste Skill for art direction and distinctive visual choices where it improves this enterprise workflow product.
- Do not force a marketing/landing-page aesthetic onto data-heavy admin workflows.
- Avoid generic dashboard filler, decorative charts, invented metrics, fake notifications or unsupported functionality.
- Before coding, present 2–3 visual directions and explain trade-offs; wait for user selection.
