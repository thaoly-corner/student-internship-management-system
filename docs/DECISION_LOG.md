# SIMS — Decision Log

> Records the answers to [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) and the decisions that follow from them.
> **Source of each decision:**
> - *Project owner*: answered directly in review.
> - *Delegated*: the project owner asked Claude to decide (2026-11-03, on OQ-09 and OQ-10: "Bạn tự quyết định sao cho hợp lý rồi tự cập nhật những gì đã quyết định vào các files liên quan").
>
> Neither kind is **client-confirmed**. A delegated decision may be revised by the team at any time, and every revision is logged here.

## Precedence

**SIMS-SRS v0.3 takes priority over every derived or secondary document**, including `PRODUCT.md`, the `requirements/` index, the design brief and the implementation plan. Where SIMS-UI-Screen-Inventory v0.3 and the SRS disagree on *behaviour or increment*, the SRS FR row wins. The inventory still governs *screen identity* (which 31 screens exist, their IDs, titles, roles and screen priority).
— Project owner, 2026-11-03 (stated in the OQ-02 answer)

## Decisions

| ID | Question | Decision | Source | Date |
|---|---|---|---|---|
| DEC-01 | OQ-01 | **Full stack**: React (Vite) + Spring Boot + PostgreSQL, per the SRS. No mock-only delivery. Permissions, validation, persistence, uploads and audit are implemented on the server. | Project owner | 2026-11-03 |
| DEC-02 | OQ-02 | `PRODUCT.md` was rewritten from SRS v0.3 (the SRS takes precedence). | Project owner | 2026-11-03 |
| DEC-03 | OQ-03 | `docs/DESIGN-BRIEF.md` and `docs/IMPLEMENTATION-PLAN.md` were supplied by the owner. The plan's increment list conflicted with the inventory: it placed K-06 in I3, while the inventory has I2. This is resolved by DEC-06, and the plan has been updated. | Project owner + audit | 2026-11-03 |
| DEC-04 | OQ-05 (part) | Evaluation criterion scores are **decimals**. Comments are **optional**. The overall result is **rounded to the nearest 0.5 point** (rounding superseded on 2026-11-23: one decimal place, see "Confirmation for PA-05" below). Still open: the criteria list, the 0–10 scale, the 50/50 weights (OI-4), the decimal precision of criterion scores, and the tie rule for 0.5 rounding (e.g. 7.25 and 7.75). | Project owner | 2026-11-03 |
| DEC-05 | OQ-24 (part) | Work is committed on a new branch created from `dev` and pushed when finished. Branch: `chore/SIMS-00-requirements-baseline`. **`SIMS-00` is a placeholder** following the existing `chore/SIMS-00-test-ci` branch. Replace it with the real Jira ID when one is assigned. | Project owner (branch name: Claude) | 2026-11-03 |
| DEC-06 | OQ-10 | **Increment rule**, delivered incrementally per FR. See below. | Delegated | 2026-11-03 |
| DEC-07 | OQ-09 | **Home screens**: the Must core plus Should summary panels. See below. | Delegated | 2026-11-03 |
| DEC-08 | OQ-06 | **BA-08 is confirmed.** The Company and Term entities, the term application window (open and close date) and the Open/Closed status set by the Coordinator are adopted. Students see postings of Open terms only. | Project owner ("kêu nó confirm đi") | 2026-11-03 |
| DEC-09 | OQ-22 (part) | **Completion is evaluated after the period has ended.** A placement can become Completed only once its period has ended (FR-58: planned end date reached, or the Coordinator's override). The four conditions are checked from then on. The trigger mechanism is a proposal: PA-22b in [PROPOSED_ANSWERS.md](PROPOSED_ANSWERS.md). | Project owner ("chắc nên để là đánh giá hoàn thành sau thời gian kết thúc") | 2026-11-03 |
| DEC-10 | Prompt 2 (art direction) | Visual direction **1, "Hồ sơ thực tập" (the placement dossier)**, with the palette changed **from green to blue**. The direction contract is in `.impeccable/surfaces/frontend-src.md`, and the reference sketch is `.impeccable/mocks/decision/assigned.html` (the green original is kept as `assigned-green.html`). | Project owner ("Chọn 1 nhưng muốn đổi màu xanh lá thành xanh dương") | 2026-11-03 |
| DEC-11 | Prompt 3 review | A completion cell turns **green** (`#247B50`, the done-tone family) when its condition is met, instead of data blue. Blue stays for actions, focus and the today marker. | Project owner ("Mấy ô status chắc nên chuyển thành xanh lá nếu đã hoàn thành") | 2026-11-03 |
| DEC-12 | Prompt 4 (architecture) A1–A9 | **Architecture approved** (`docs/ARCHITECTURE.md`). A1: keep JavaScript (JSX) with JSDoc where useful, with no TypeScript migration. A2: the listed dependencies. A3: server session cookie with CSRF and a 30-minute idle timeout. A5: Testcontainers integration tests. A7: append-only audit log. A8: split posting `location` and `work_mode` (PA-34 accepted). A9: FR-35 milestone copy in M08 (I2), and FR-34 template data in M03 (I1). | Project owner | 2026-11-04 |
| DEC-13 | A4 file storage | **Provisionally approved:** local disk for file contents, PostgreSQL for metadata, because the current scope is local development and demo. To be re-evaluated by the team if real deployment is required. | Project owner | 2026-11-04 |
| DEC-14 | A6 demo packaging | **The official demo is two processes:** React/Vite and Spring Boot run separately, with local PostgreSQL or Docker Compose. A single JAR is an optional enhancement, done only if time allows. | Project owner | 2026-11-04 |
| DEC-15 | Figures font (raised in M02) | Be Vietnam Pro has no tabular figures (measured). **Option (a):** keep Be Vietnam Pro for all text and add **"SIMS Figures"**, Noto Sans restricted by `unicode-range` to digits and number punctuation, applied through `.num`. A regression test in `frontend/e2e/auth.spec.js` checks it. | Project owner ("continue with option (a)"); face chosen by Claude from a measured comparison | 2026-11-05 |
| DEC-16 | UX review: screens of one placement were split across many pages (raised by the project owner, 2026-11-25) | **One placement, one page, with the inventory screens as tabs.** No business rule, permission, API or validation changes: each tab calls the same endpoint as the screen it replaces and the server still decides the scope. **Student:** the sidebar item "Kỳ thực tập của tôi" holds S-06 (Tổng quan), S-07, S-08, X-03 and S-09 as tabs, so the sidebar has 5 items instead of 9; the cover and the four conditions appear only in Tổng quan and the result only in Kết quả. **Coordinator:** X-03 is the "Truy vết" tab of K-06 (its default), with the audited "Lịch sử thao tác" as the one history. **Lecturer:** a dossier `/gv/thuc-tap/:id` with tabs Tổng quan (incl. X-04), Báo cáo tiến độ, Mốc công việc (L-03), Đánh giá (L-04), Truy vết (X-03). **Company:** a dossier `/dn/thuc-tap/:id` with Tổng quan, Đánh giá (C-05), Truy vết. L-02 and C-04 rows open the dossier from the student's name. Every screen ID is kept as a tab and its old address keeps working (`/thuc-tap/:id/truy-vet` and `/lich-su` lead to the role's Truy vết tab; the Student keeps the full page for earlier placements). Audit actions now use one set of Vietnamese labels in both lists. Supersedes the navigation of PAGE-LAYOUTS §2 for these screens. | Project owner ("gộp lại những phần đó để trực quan hơn"; "nếu không thay đổi nghiệp vụ thì thực hiện toàn bộ") | 2026-11-25 |
| DEC-17 | After DEC-16 the "Truy vết" tab repeated the cover, the completion conditions and the other tabs (raised by the project owner, 2026-11-25) | **X-03 lives on Tổng quan as one "Tiến trình thực tập" panel; there is no separate Truy vết tab.** The panel is the FR-64 chain (Đơn ứng tuyển → Thực tập được duyệt → Tiến độ → Kết thúc thời gian thực tập → Báo cáo cuối kỳ → Đánh giá DN → Đánh giá GV → Hoàn thành/Đã hủy; the cover above it is the Student step) with the four FR-62 conditions as marked steps ("n/4 điều kiện hoàn tất"), each with its date and actor, so the separate conditions list is gone. Unchanged: role scope from the server (Company: summary steps and its own evaluation), no scores before Completed (PA-13), the Coordinator's period controls (FR-59, PA-07, PA-35, now at the period step), staff download of the current final report (PA-11), the FR-63 result for Student/Lecturer/Coordinator after Completed (Student: Kết quả tab; staff: under the panel). The log, or the audited "Lịch sử thao tác" for the Coordinator, stays folded on Tổng quan / above the K-06 tabs. K-06 opens on Tiến độ. Former Truy vết addresses lead to Tổng quan; the Student keeps `/thuc-tap/:id/truy-vet` for earlier placements. No business rule changes. | Project owner ("phần truy vết … hơi dư hoặc trùng lặp"; chose "Gộp vào Tổng quan") | 2026-11-25 |
| DEC-18 | Milestones and weekly progress reports were placed differently per role (Student: milestones on Tổng quan, reports in a tab; Lecturer and Coordinator: two tabs) (raised by the project owner, 2026-11-25) | **One "Tiến độ" tab per dossier holds both, milestones first.** They stay two features: milestones (FR-34–FR-39, L-03) are the plan with due dates, completed with evidence; weekly progress reports (FR-40–FR-43, S-07, X-05) are the journal with the Lecturer's comments. Both are the Progress step of the trace (FR-64). Student: Tổng quan keeps the next milestone and this week's report in its "Việc cần làm" rail. Lecturer: tabs Tổng quan · Tiến độ · Đánh giá (`/gv/thuc-tap/:id/moc` leads to Tiến độ). Coordinator (K-06): tabs Tiến độ · Tài liệu và báo cáo · Thao tác điều phối (`?muc=moc` leads to Tiến độ). Company unchanged (no access to progress). No business rule changes. Open point for the team, not changed: the seeded milestone template has "Nộp báo cáo cuối kỳ", which the Student completes separately from uploading the final report (FR-34, A9). | Project owner ("Mốc công việc và báo cáo tiến độ … bị rời rạc"; chose "Gộp thành 1 tab Tiến độ") | 2026-11-25 |

---

## DEC-06 — Increment rule (OQ-10)

**Problem.** 13 FRs fall in a later increment than the screen that hosts them. For example, K-06 is I2 but FR-59 and FR-56 are I4.

**Decision.**

1. **The FR increment is authoritative for behaviour.** This follows the precedence rule above. A screen's increment is when the screen is **first built**: its route, role guard, navigation entry, layout, and every mapped FR whose increment is ≤ the screen's increment.
2. **Later FRs are added to the existing screen in their own increment.** For example, K-06 is built in I2 with FR-75 and FR-32. FR-33 and cancellation-request handling are added in I3, and FR-59 and FR-56 in I4.
3. **No placeholder controls.** A button, tab or panel for a not-yet-built FR does not appear until it works, so there are no disabled "coming soon" controls (CLAUDE.md rule 8).
4. **Status tracking.** A screen is *Partial* until all of its mapped **Must** FRs are Done. Should and Could FRs are tracked on their own rows. The screen's source priority (Must or Should) never changes.
5. **Order within an increment:** server rules and data first, then Must FRs, then Should FRs. **Could** FRs are implemented only after you confirm them; FR-49 also depends on OQ-12.
6. **Non-screen FRs** (inventory §5) are delivered in their own SRS increment. The seed script (FR-70) is extended in every increment so that each increment can be demonstrated.

**Why.** This keeps the SRS's priority and increment data intact, gives every screen a stable home from its listed increment, and avoids shipping inert UI. The resulting schedule is in [REQUIREMENT_COVERAGE_BASELINE.md §2a](REQUIREMENT_COVERAGE_BASELINE.md#2a-increment-delivery-schedule-dec-06--dec-07).

## DEC-07 — Home screens S-01, C-01, L-01, K-01 (OQ-09)

**Problem.** K-01, C-01 and L-01 are Must screens whose only mapped FRs (FR-65, FR-68) are Should.

**Decision.**

1. **The Must core of every role home**, delivered in I1:
   - it is the landing page after login (FR-01: "open the home screen of the user's role");
   - it has role-scoped navigation and shortcuts that reach every Must function of the role within 3 clicks (NFR-12);
   - it shows status labels and confirmations (FR-68).
2. **The summary panels** listed in each screen's inventory purpose are **Should** content, traced to FR-68 (S-01, C-01, L-01) and FR-65 (K-01). Each panel is added when the data it summarises exists (schedule in §2a).
3. **Counts and short lists only.** No charts (an SRS 2.3 exclusion). Each count links to the corresponding filtered list.
4. **S-01 is different:** its application summary also carries FR-22, which is **Must** in I2.

**Panel definitions.** These are delegated interpretations, not stated in the source.

| Screen | Panel | Definition | From |
|---|---|---|---|
| S-01 | Đơn ứng tuyển | The Student's own applications in Open terms, with their status (FR-22). | I2 |
| S-01 | Trạng thái thực tập | The Student's valid (not Cancelled) placement in the current Open term, if any, with its status. A "Lecturer needed" notice is shown when no Lecturer is assigned. | I2 |
| S-01 | Mốc công việc tiếp theo | The open milestone of that placement with the earliest due date, flagged if overdue (FR-39). | I3 |
| C-01 | Tin thực tập theo trạng thái | Count of the company's postings per status (Pending, Published, Rejected, Closed) in Open terms (FR-11). | I1 |
| C-01 | Sinh viên thực tập | Count of the company's non-cancelled placements (FR-31), linking to C-04. | I2 |
| C-01 | Đánh giá cần nộp | Company placements that are neither Cancelled nor Completed and have no **Submitted** Company evaluation. Drafts count as not submitted (FR-55). | I4 |
| L-01 | Sinh viên được phân công | Count of the Lecturer's assigned non-cancelled placements (FR-31), linking to L-02. | I2 |
| L-01 | Báo cáo chờ nhận xét | Progress updates of the assigned placements that have **no comment from this Lecturer yet** (FR-43). | I3 |
| L-01 | Đánh giá cần nộp | Assigned placements, neither Cancelled nor Completed, without a Submitted Lecturer evaluation. | I4 |
| K-01 | Tin chờ duyệt | Count of Pending postings (FR-65, FR-12). | I1 |
| K-01 | Đơn chờ xét duyệt | Count of Pending applications (FR-65, FR-24). | I2 |
| K-01 | Thực tập chưa có giảng viên | Count of placements flagged "Lecturer needed" (FR-65, FR-75). | I2 |
| K-01 | Yêu cầu hủy đang mở | Count of Open cancellation requests (FR-65, FR-77). | I3 |
| K-01 | Thực tập cần chú ý | Count of placements whose period has ended but which are not Completed (FR-65, FR-58). This completes FR-65. | I4 |

The Vietnamese panel labels are working labels. The final wording is set with `DESIGN.md` (Prompt 3), and the terminology must stay consistent.

**Why.** The source makes these screens Must, but their content Should. The only Must obligations that can be traced are the landing behaviour of FR-01 and the navigation target of NFR-12. Treating summaries as Must would raise Should FRs without approval. Leaving the home screens empty would leave the four roles without a usable landing page.

## Change history

| Date | Change |
|---|---|
| 2026-11-03 | Created: DEC-01 … DEC-07. |
| 2026-11-25 | Added DEC-18 (one Tiến độ tab with milestones and weekly reports).
| 2026-11-25 | Added DEC-17 (X-03 as the "Tiến trình thực tập" panel of Tổng quan).
| 2026-11-25 | Added DEC-16 (one page per placement, inventory screens as tabs).
| 2026-11-05 | Added DEC-15 (figures font).
| 2026-11-04 | Added DEC-12 to DEC-14 (architecture approval).
| 2026-11-03 | Added DEC-11 (green completion cells).
| 2026-11-03 | Added DEC-10 (visual direction).
| 2026-11-03 | Added DEC-08 and DEC-09. Remaining open questions answered as proposals in PROPOSED_ANSWERS.md (PA-xx), pending team review. |

## Confirmation for PA-05 (2026-11-23)

The project owner confirmed equal 50/50 Company and Lecturer weights and subsequently specified rounding the overall result to one decimal place, with ties rounded up (7.25 → 7.3). The Company mean, Lecturer mean and overall result are displayed to one decimal place, rounded half up; the overall result is calculated from the unrounded means. This supersedes the earlier 0.5 rounding proposal.
