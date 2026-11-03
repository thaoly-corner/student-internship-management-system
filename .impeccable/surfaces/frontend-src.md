---
version: 1
slug: "frontend-src"
primary_target: "frontend/src"
related_targets: []
---

# SIMS app — surface brief

Scope: every authenticated SIMS screen (31 inventory screens, four roles). Visitor mode: Operate. Desktop target 1366×768 in Chrome and Edge; no mobile layout is required (layouts must not break). The UI is Vietnamese only.

Audience and job: Coordinators, Lecturers and Company users work through dense queues and lists; Students follow one placement step by step. The most frequent jobs are deciding Pending items (K-02, K-04), reading a placement's state (K-05/K-06, L-02, S-06), and submitting updates, reports and evaluations.

Chosen direction: "Hồ sơ thực tập", the placement dossier. Chosen by the project owner on 2026-11-03 (DEC-10), with one change: **blue instead of green**.

Unresolved: the final Vietnamese wording of labels (to be set in DESIGN.md); evaluation criteria (OI-4); PA-xx assumptions pending team review.

## Direction contract

THESIS: Every placement is a university office dossier. Its cover always says whose it is, who supervises it, and which of the four completion conditions are filled. This refuses the category default of KPI tiles above a generic detail table.

OWN-WORLD: Pale blue card-stock ground (#EEF2F7) with white working sheets (1px #D9E0EA edge, no shadow). Dossier covers on a deeper card stock (#E1E9F3) with a folder tab at the top-left. Ink #141B26, muted #526075. Dossier blue #1D4F91 only on actions available now, and #2A66B0 on filled checklist cells and data. Status pills are pale tint with dark ink. Be Vietnam Pro, one family, scale 12/14/16/24. Tight radii (4–10px).

STORY: The user opens a placement and immediately knows its owner, its company, its Lecturer, and how many of the four conditions remain. They act from the right-hand column; a blocked action stays visible, uncoloured, with the reason.

FIRST VIEWPORT: Left nav (232px) on the ground, with the SIMS mark, the term switcher and role destinations. A white sheet holds: breadcrumb; dossier cover (h1 name 24px, identity line, a 3×2 facts grid, a four-cell completion strip); divider tabs; the active tab's table. Right column (316px): attention notice, action rows, cancellation request, destructive action last.

FORM: Grounded candidate 3 of 7 (office dossier), raised by: fixed filled/hollow completion cells (timetable), colour only on actionable controls (warm app), one dominant work area per screen (guide map), next Pending item preloaded in review queues (video feed), conflicts as pattern plus sentence (darkroom). seed:b24256519c746825

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
