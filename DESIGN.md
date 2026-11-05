---
name: SIMS — Hồ sơ thực tập
description: Placement-dossier design system for the Vietnamese-only SIMS internship management app (four roles, desktop-first operate surfaces).
colors:
  frame-cardstock: "#EEF2F7"
  sheet: "#FFFFFF"
  cover-cardstock: "#E1E9F3"
  cover-cardstock-deep: "#D0DCEC"
  raised: "#F6F8FB"
  edge: "#D9E0EA"
  rule: "#E8EDF3"
  control-edge: "#C6D0DD"
  field-edge: "#7A8699"
  ink: "#141B26"
  ink-muted: "#526075"
  ink-disabled: "#5E6B80"
  surface-disabled: "#F1F4F8"
  dossier-blue: "#1D4F91"
  dossier-blue-hover: "#173F74"
  dossier-blue-pressed: "#123360"
  data-blue: "#2A66B0"
  condition-met: "#247B50"
  focus-ring: "#2A66B0"
  danger: "#B4232A"
  danger-hover: "#951D23"
  tone-waiting-bg: "#FFF4DB"
  tone-waiting-ink: "#5B3A00"
  tone-done-bg: "#E3F5E8"
  tone-done-ink: "#14532D"
  tone-active-bg: "#E4ECF8"
  tone-active-ink: "#1E3A6E"
  tone-negative-bg: "#FDECEC"
  tone-negative-ink: "#831C1E"
  tone-ended-bg: "#EEF0F3"
  tone-ended-ink: "#374151"
  notice-attention-bg: "#FBECEC"
  notice-attention-ink: "#6E1A1E"
typography:
  title:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "32px"
    letterSpacing: "-0.01em"
  section:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "24px"
    letterSpacing: "0em"
  figure:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 500
    lineHeight: "28px"
    letterSpacing: "0em"
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "22px"
    letterSpacing: "0em"
  label:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "22px"
    letterSpacing: "0em"
  meta:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
    letterSpacing: "0em"
  figures:
    fontFamily: "SIMS Figures, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "22px"
    letterSpacing: "0em"
rounded:
  chip: "4px"
  control: "6px"
  panel: "10px"
  sheet: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.dossier-blue}"
    textColor: "{colors.sheet}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.dossier-blue-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.surface-disabled}"
    textColor: "{colors.ink-disabled}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.danger}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  status-pill:
    typography: "{typography.meta}"
    rounded: "{rounded.chip}"
    padding: "2px 8px"
    height: "22px"
  nav-item-active:
    backgroundColor: "{colors.cover-cardstock-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "36px"
  dossier-cover:
    backgroundColor: "{colors.cover-cardstock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "20px 24px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "24px"
---

# Design System: SIMS — Hồ sơ thực tập

> **Status: approved direction, pre-implementation seed** (2026-11-03). Direction: DEC-10 in `docs/DECISION_LOG.md`, which is visual direction 1, *Hồ sơ thực tập*, recoloured from green to blue by the project owner. The direction contract is in `.impeccable/surfaces/frontend-src.md` and the reference sketch is `.impeccable/mocks/decision/assigned.html`.
> This file is written **before** any UI code, at the project owner's request (Prompt 3). Once the first screens are built, Impeccable's documenter re-derives it from the shipped code (scan mode) and writes `.impeccable/design.json`. Where the build and this file disagree, the build is reviewed against this file first.
> Companion specs: [docs/COMPONENT-INVENTORY.md](docs/COMPONENT-INVENTORY.md) and [docs/PAGE-LAYOUTS.md](docs/PAGE-LAYOUTS.md).

## Overview

**Every placement is a dossier.** SIMS is modelled on the paper *hồ sơ thực tập* that Vietnamese university offices keep. The dossier has a card-stock cover that always says whose it is (student, company, term, supervising Lecturer), and the four completion conditions are printed on that cover as cells that are either filled or not. Each lifecycle stage sits behind its own divider tab. The interface carries that object into the screen, and nothing else.

The surface is an **Operate** surface, so the world contributes exactly four things: type, palette, density and one signature move (the dossier cover with its completion strip). It never supplies the layout, navigation model or controls, which are standard web components that any user of an admin tool already knows. The screens are worked in for long sessions (Coordinator queues), checked daily (Lecturer, Company), or followed step by step (Student), on a desktop at 1366×768 in Chrome and Edge.

**What this design refuses:**
- KPI tiles with icons in tinted circles;
- charts (an SRS exclusion);
- a dark or saturated sidebar;
- a greeting banner;
- colour used as decoration;
- any UI text that is not Vietnamese (NFR-08).

Its principles come straight from PRODUCT.md:
1. status and next action first;
2. the Coordinator decides and the screen shows who, when and why;
3. each role works in its own scope;
4. completion is a checklist, not a grade;
5. open decisions stay labelled.

## Colors

The strategy is **restrained, with a tinted world**. A pale blue card-stock frame holds white working sheets. Dossier blue appears only on what can be acted on now and on the main data mark. Coloured pixels stay at about 3% of a screen.

### Primary
- **Dossier blue** `#1D4F91` (8.1:1 on white) is used for the one primary action per view, the active tab underline, links in identity cells, and the SIMS mark. Its hover is `#173F74` and its pressed state `#123360`.
- **Data blue** `#2A66B0` (5.8:1 on white) is used for the "today" marker, selected checkboxes and the focus ring.
- **Condition met** `#247B50` (5.2:1 on white) is green, matching the *done* tone. It fills a completion cell once its condition is met (DEC-11, project owner).

### Neutral
- **Frame card stock** `#EEF2F7` is the application frame: the sidebar and the ground around the sheet.
- **Sheet** `#FFFFFF` is the working sheet. There is one sheet per screen.
- **Cover card stock** `#E1E9F3` is the dossier cover and folder tab. **Cover deep** `#D0DCEC` is used for the active nav item and the tab's selected state.
- **Raised** `#F6F8FB` is for wells inside the sheet: key–value wells and table hover.
- **Lines:**
  - *edge* `#D9E0EA` for the sheet and panel borders;
  - *rule* `#E8EDF3` for table row rules;
  - *control edge* `#C6D0DD` for outlined buttons;
  - *field edge* `#7A8699` (3.7:1, which meets the 3:1 non-text contrast requirement) for text inputs, selects and checkboxes.
- **Text:**
  - *ink* `#141B26` (17.3:1);
  - *ink muted* `#526075` (6.4:1 on white, 5.2:1 on the cover, 4.6:1 on cover deep);
  - *ink disabled* `#5E6B80` on *surface disabled* `#F1F4F8`, which stays readable (≥4.5:1).
- **Danger** `#B4232A` (6.5:1) is used only for destructive actions (Hủy thực tập, Từ chối) and the hatch on a missing completion condition.

### Status tones (pale tint with dark ink of the same hue; every pair is ≥6.7:1)

| Tone | Background / ink | Meaning | Used for |
|---|---|---|---|
| waiting | `#FFF4DB` / `#5B3A00` | Waiting on someone's decision or action | Posting *Chờ duyệt*; Application *Chờ xét duyệt*; Evaluation *Bản nháp*; Cancellation request *Đang mở*; flag *Cần phân công giảng viên* |
| active | `#E4ECF8` / `#1E3A6E` | Running now | Placement *Đang thực tập*; Placement *Đã duyệt · chưa bắt đầu*; Term *Đang mở* |
| done | `#E3F5E8` / `#14532D` | Accepted, submitted or completed | Posting *Đã đăng*; Application *Đã duyệt*; Evaluation *Đã nộp*; Final report *Đã nộp*; Milestone *Đã hoàn thành*; Placement *Hoàn thành* |
| negative | `#FDECEC` / `#831C1E` | Refused, cancelled or late | Posting *Bị từ chối*; Application *Bị từ chối*; Placement *Đã hủy*; flag *Quá hạn* (milestone) |
| ended | `#EEF0F3` / `#374151` | Closed without a verdict | Posting *Đã đóng*; Application *Đã rút*; Term *Đã đóng*; Cancellation request *Đã xử lý*; flag *Đã hết đợt* |

### Named Rules
- **Blue is a verb.** Dossier blue marks something you can do now or the screen's main data mark. A control that cannot be used loses the blue and shows its reason in words beside it.
- **Colour never carries a state alone.** Every status pill has its Vietnamese word, and every condition cell is filled or hollow (a hatch pattern when missing). A refusal is a sentence, never only red. This was raised from the darkroom challenger and covers colour-blind users.
- **One red thing per object.** At most one negative mark per row or dossier. A list of thirteen red pills is a design failure, not an alert.
- **"Pending" is two words.** A posting awaiting confirmation is *Chờ duyệt*; an application awaiting decision is *Chờ xét duyệt* (BA-01). The two never share a label.

## Typography

**Be Vietnam Pro** carries all text. It was designed for Vietnamese and has full support for stacked diacritics (Ệ, Ỗ, Ử). It is self-hosted from the project (WOFF2 at weights 400, 500 and 600), with `system-ui` as a fallback only while it loads, and the Vietnamese subset is required.

**SIMS Figures** is a second face with exactly one job: digits (DEC-15).
- **Why:** Be Vietnam Pro has no tabular figures. Measured on 2026-11-05, `tabular-nums` left "1111" at 21.6px and "0000" at 37.9px, so columns could not align.
- **What it is:** Noto Sans (SIL Open Font License), self-hosted through `@fontsource/noto-sans`. A `unicode-range` limits it to digits and number punctuation (`0–9 . , / : - + % –`).
- **How it applies:** an element with `.num` takes digits from SIMS Figures and letters from Be Vietnam Pro, so "MSSV 2212345" mixes the two cleanly.
- **Why Noto Sans:** it was chosen over Public Sans (too wide next to Be Vietnam Pro) and Source Sans 3 (visibly smaller) by a side-by-side render.

### Hierarchy

| Token | Size / line | Weight | Use |
|---|---|---|---|
| title | 24 / 32 | 600 | The one `h1` per screen: a person, object or list name, never a greeting |
| section | 16 / 24 | 600 | Panel and section headings (`h2`), dialog titles |
| figure | 20 / 28 | 500 | Home-screen counts (DEC-07); nothing larger than the title |
| body | 14 / 22 | 400 | Table cells, paragraphs, field values |
| label | 14 / 22 | 500 | Field labels, nav items, buttons, tab labels |
| meta | 12 / 18 | 400 | Table headers, sublines, timestamps, pills; the floor is 12px |

The scale has five sizes in total. Line heights are 1.5–1.6× rather than the usual 1.4×, because Vietnamese stacks tone marks above circumflexes and they must never clip. Body text in paragraphs is limited to a 72ch measure, while tables can run wider.

### Named Rules
- **Tabular figures everywhere numbers sit in columns.** Put the `.num` class on MSSV, IDs, dates, counts and scores. It applies the `figures` token: the SIMS Figures face plus `tabular-nums`. The test `frontend/e2e/auth.spec.js` › DEC-15 checks in Chrome and Edge that the digits really are equal width, and that letters stay Be Vietnam Pro.
- **Vietnamese number and date formats.**
  - Dates are `dd/MM/yyyy`, times `HH:mm` (24h), and date ranges `03/08 – 31/10/2026` (PA-22).
  - Decimal scores use a comma: **8,5**. Score inputs accept either `8,5` or `8.5` and display the comma (PA-05: one decimal, 0–10).
  - The overall result is shown rounded to 0,5 (DEC-04), with its unrounded means beside it.
- **Sentence case.** No uppercase labels, no letter-spaced captions, no eyebrows above headings.
- **No monospace** except IDs such as `TT-2026-0147`, which use the same face with tabular figures.

## Layout

**The frame and the sheet** (from the Taste framed-sheet style):
- The window is the frame card stock.
- A **232px sidebar** sits on the frame, with no border.
- The page is one **white sheet** inset **8px** from the top, right and bottom window edges, with a 16px radius, a 1px edge `#D9E0EA` and no shadow.
- There is no top bar: SIMS has no global search, and account and logout live at the foot of the sidebar.

**Geometry at the reference viewport of 1366×768** (all values are measured from the window edges):
- Sheet: 1366 − 232 − 8 = **1126px** wide, with 24px inner padding, which leaves a **1078px** content column.
- **Detail screens** (dossier): a main column of 1078 − 24 − 316 = **738px** plus a **316px action rail**.
- **List screens:** the table uses the full 1078px. Filters sit above it in one row.
- **Form screens:** the form column is capped at 720px. Help and constraint text (for example "PDF hoặc DOCX, tối đa 10 MB") sits beside the field, not in a tooltip.
- At 1440 and wider, the sheet grows. Content stays left-aligned with a 1280px cap, and the action rail stays at 316px.

**Spacing** uses a 4px base: 8 inside groups, 16 between fields, 24 between blocks, 32 between page sections. There is one gutter per screen, 24px. Headings have more space above than below (24 above, 8 below).

**Density:**
- Coordinator and Lecturer lists are medium density: 48px single-line rows, or 64px for two-line rows.
- Student screens are calmer, at the same type sizes: 56px rows and more space between blocks.
- Density changes row pitch and padding together; it never shrinks type below the scale.

**Narrow widths.** No mobile layout is required (SRS 2.3), so none is designed. Layouts must not break between 1280 and 1920px. Below 1280px the action rail drops beneath the main column. The page never scrolls sideways; a wide table scrolls inside its own frame with its identity column fixed.

### Named Rules
- **One dominant area per screen.** That is the dossier on detail screens, the queue on list screens and the form on form screens. Everything else is visibly secondary (raised from the zoo-map challenger).
- **Every Must function is within 3 clicks of the role's home** (NFR-12). Navigation never hides a Must destination behind a menu.

## Elevation & Depth

The design is flat by default. Depth comes from **tone steps**: frame card stock, then the white sheet, then cover card stock or a raised well. There is no fourth level.

- **No shadows on anything at rest:** not on cards, panels, the sheet or the dossier cover.
- **Shadows only on things that float:** menus, popovers, dialogs and date pickers. Use `0 8px 24px rgba(20,27,38,.12)` plus a 1px edge.
- **Dialogs** use a scrim of `rgba(20,27,38,.40)`, with no blur.
- **Focus** is a 2px `#2A66B0` ring with a 2px offset on every interactive element. It is never removed, and it also applies to table rows that act as links.

## Shapes

- **Radii** are tight and nested: sheet 16, then panels, the dossier cover and dialogs 10, then controls 6, then pills and checkboxes 4.
- **The folder tab** is the one non-rectangular shape: the dossier cover's top-left tab, 26px tall with 8px top radii and a square bottom. It joins the cover with no line between them.
- **Completion cells** are 18×18 squares with a 4px radius and a 2px stroke:
  - met: filled with condition-met green `#247B50`, the same family as the *Hoàn thành* status;
  - missing: hollow, with a 45° hatch in danger red and the word beside it;
  - not yet applicable: hollow with a muted stroke.
- **Icons** come from one outline set at 16px with a 1.5px stroke, in ink-muted. They appear only before labels in the nav, as single affordances (chevron, kebab, close, upload) and as status glyphs. They never sit in tinted squares. The library is chosen in Prompt 4 (architecture); the proposal is Lucide.

## Components

Full inventory, states and accessibility notes: [docs/COMPONENT-INVENTORY.md](docs/COMPONENT-INVENTORY.md).

### Buttons
- **Primary**: dossier blue, white label, 36px tall. There is **one primary per view**.
- **Secondary**: white with a 1px control edge, 32px.
- **Tertiary**: a text button in dossier blue.
- **Danger**: white with a 1px `#E3B7B9` edge and a danger label. Destructive actions always come last in their group.
- Every button has default, hover, focus, pressed, disabled and busy states.
  - *Disabled* keeps a readable label and shows the reason as a meta line beside the button.
  - *Busy* keeps the button's width and replaces the label with "Đang lưu…", "Đang gửi…" and so on.

### Chips
- **Status pills** are 22px tall with a 4px radius, a pale tone background, a 12/500 label and a 12px glyph. There is one status pill per row.
- **Flags** (*Cần phân công giảng viên*, *Đã hết đợt*, *Quá hạn*, *Cần chú ý*) use the same anatomy and sit after the status pill.
- Chips never wrap or squeeze (`white-space: nowrap; flex: none`).

### Cards / Containers
- **Panels** are bordered (1px edge, 10px radius, 16px padding) with no shadow. They are used only for distinct work areas: action rail groups, form sections and home summary groups.
- **Lists and tables sit directly on the sheet**, not inside cards.
- **No nested cards.** One exception: the dossier cover may hold one white inner well, the completion strip.

### Inputs / Fields
- **Label above** the field (14/500, 8px gap). The field itself:
  - is 40px tall, white, with a 1px field edge and a 6px radius;
  - has a 2px dossier-blue edge plus the focus ring when focused;
  - has a 2px danger edge plus an error message below when invalid.
- **Required fields** carry "(bắt buộc)" in the label; optional fields carry nothing.
- **Help and limits** sit under the label, linked with `aria-describedby`.
- **Errors** say what is wrong and how to fix it, in Vietnamese. Example: "Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập."
- **Read-only values** render as plain text in the field's position, not as disabled inputs.

### Navigation
- The sidebar has, from top to bottom:
  - the SIMS mark and wordmark ("SIMS · Quản lý thực tập");
  - the role's destinations (16px icon plus label);
  - and at its foot, the user's name, role and "Đăng xuất".
- The active item is a cover-deep fill with an ink label and no left bar.
- **A count badge only on a queue that needs action**, for example "Duyệt tin thực tập 3". It shows the number in ink on white and is computed from the server.
- A breadcrumb sits above the `h1` on every screen deeper than a nav destination.
- Per-role destinations are in [docs/PAGE-LAYOUTS.md §2](docs/PAGE-LAYOUTS.md).

### Dossier cover (signature component)
- The top of every placement-scoped screen (S-06, K-06, X-03, and the placement header of S-07, S-08, X-05, L-03, L-04, C-05, S-09) is a cover-card-stock block. Its folder tab reads "Hồ sơ thực tập · {placement ID}".
- **Contents:**
  - the student's name (`h1`) and identity line;
  - a facts grid: Doanh nghiệp, Vị trí, Trạng thái, Giảng viên hướng dẫn, Thời gian, Kỳ thực tập;
  - the **completion strip**: four fixed cells, always in this order:
    1. Đã kết thúc đợt
    2. Báo cáo cuối kỳ
    3. Đánh giá doanh nghiệp
    4. Đánh giá giảng viên
  - a count, such as "3/4 đã có · tự hoàn thành khi đủ 4".
- **Compressed form:** in placement lists (K-05, L-02, C-04), the strip shrinks to four 12px cells in one column, with an accessible label such as "3 trên 4 điều kiện".
- **Role scope:** the cover is the same for every role, with role-scoped facts.
  - A **Company** user sees the limited trace (FR-64).
  - A **Student** never sees scores before *Hoàn thành* (PA-13).
- **Unassigned Lecturer:** when no Lecturer is assigned, the Lecturer fact reads *Cần phân công giảng viên* as a waiting flag. Progress and milestone actions are then blocked with that reason (BR8).

## Do's and Don'ts

### Do:
- **Do** write every user-visible string in Vietnamese, with one term per concept (see the glossary in COMPONENT-INVENTORY §1).
- **Do** show who acted and when beside every decision, cancellation, override, reopening and submission (FR-69).
- **Do** keep blocked actions visible, uncoloured, with the reason. Do not hide them, except where the role may never perform the action (FR-03). In that case the control does not exist for that role.
- **Do** confirm irreversible or locking actions in a dialog that names the object: submitting an evaluation, cancelling a placement, rejecting, withdrawing, closing. A reason field is mandatory where the rules require one.
- **Do** load the next Pending item after a decision in the K-02 and K-04 queues, and say how many remain (raised from the video-feed challenger).
- **Do** print real zeros ("0") and missing values as a grey em dash ("—").
- **Do** label working assumptions where the UI depends on them, in the team-facing specs and not the UI. For example, the evaluation criteria are an Appendix A proposal (OI-4).

### Don't:
- **Don't** add charts, attendance, percentage progress bars, export buttons, a language switch, notifications or any screen outside the 31 (SRS 2.3; inventory §4).
- **Don't** imply that completion depends on a score. No pass/fail colour on scores; the result is informational (BR7).
- **Don't** use gradients, glass, glows, coloured left borders on cards or alerts, icons in tinted squares, emoji, eyebrows, uppercase tracked labels or section numbers.
- **Don't** use violet or indigo, or cream with terracotta. The palette is the blue card-stock family above.
- **Don't** open a modal for an edit that can happen inline. Changing the planned end date, for instance, expands inline in the action rail.
- **Don't** use placeholder text as a label, or a tooltip to carry a limit or a rule.
- **Don't** describe mock or client-side behaviour as server-enforced. Permission, validation and persistence are backend responsibilities (DEC-01).
