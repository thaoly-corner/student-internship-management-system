# SIMS — Business Rules & Domain Constraints

> Source-derived from SIMS-SRS v0.3. Items marked assumption/proposal/open must remain visibly unresolved until the team confirms them.

## Confirmed/client decisions
1. Coordinator is the only approver and makes the final application decision. Company has no approval step.
2. A Student may submit several applications, but may have at most one valid (not Cancelled) approved placement per term.
3. Coordinator assigns the supervising Lecturer at approval or later, but before progress reporting begins.
4. A Student may withdraw an application only while it is Pending.
5. An approved placement is cancelled by the Coordinator, with a recorded reason; the Student may submit a cancellation request but cannot change placement status.
6. Multiple terms are managed; earlier terms remain readable. Internship transfer between terms is excluded.
7. Company creates a posting; Coordinator confirms it before it becomes visible to Students.
8. Completion depends on the presence of four conditions, not on scores.
9. UI is Vietnamese-only.
10. Closed terms accept no new postings or applications and remain readable.

## Workflow rules
### Posting
- New Company posting starts Pending.
- Coordinator confirms/publishes or rejects a Pending posting; rejection requires a reason.
- Company may edit a Pending or Rejected posting; saving a Rejected posting returns it to Pending.
- Company or Coordinator may close a Published posting.
- Only Published postings from Open terms are visible to Students.
- Application deadline must be on or before internship start date; start date must be before end date.
- Closed postings accept no new applications.

### Application
- Student can have multiple applications in the same term, but at most one application per posting.
- Application to non-Published posting is refused.
- Application after posting deadline or after term application window closes is refused.
- Only Coordinator approves/rejects; Student cannot directly alter status.
- Approval is refused if Student already has a valid approved placement in that term.
- Approval is refused if posting's non-cancelled placement count has reached available slots.
- Decision date, decision note and deciding user are recorded.
- On approval, a Placement is created with planned end date initially equal to posting end date.
- BA-13 default: other Pending applications of the same Student and term remain Pending while the approved placement is valid; they cannot be approved during that time, and may be reconsidered if placement is cancelled. Coordinator may reject them. This is a BA default, not a client-confirmed decision.

### Placement / Lecturer / cancellation
- Placement inherits term from its posting.
- Lecturer can be assigned at approval or later; until assigned, lecturer_needed is true.
- Progress update submission and milestone completion are refused while no Lecturer is assigned (BR8 / FR-75 / FR-76).
- Coordinator may change the assigned Lecturer.
- Student cancellation request includes a reason; Coordinator handles it.
- Coordinator cancellation requires a recorded reason and actor/time audit.

### Milestones / progress
- Standard milestone template is seeded; on Placement creation its milestones are copied and due dates are calculated from placement start date.
- Student marks own milestone complete and may attach evidence.
- Assigned Lecturer may add/edit/remove milestones (Should).
- Progress update contains reporting date/period, work completed, issues/blockers and next steps; all listed fields are mandatory.
- At most one progress update per placement per reporting week; Student may edit it until next week begins (Should).
- Lecturer comments retain author, text and date.

### Documents / evaluations / completion
- Attachments accept PDF or DOCX, maximum 10 MB per file.
- Final report may be submitted/resubmitted until placement is Completed; each resubmission increments version and latest version is current.
- Company evaluation is only by a Company user belonging to the placement's company.
- Lecturer evaluation is only by the assigned Lecturer.
- Evaluation starts Draft; submission requires all criteria scored and makes it read-only. Coordinator reopening is Should and requires reason/audit.
- Project-owner decision DEC-04 (2026-11-03, not client-confirmed):
  - Criterion scores are decimals.
  - Evaluation comments are optional.
  - The overall result is rounded to the nearest 0.5 point. **Superseded by the project owner on 2026-11-23:** one decimal place, ties rounded up (`docs/DECISION_LOG.md`, "Confirmation for PA-05").
  - Still open: the criteria list, the scale and the weights (OI-4).
- Completion requires all four: (1) period ended, (2) current final report exists, (3) Submitted Company Evaluation exists, (4) Submitted Lecturer Evaluation exists.
- Completion does not depend on minimum score or pass/fail.
- DEC-09 (project owner, 2026-11-03): completion is evaluated only after the period has ended. The trigger mechanism is proposed in PA-22b (`docs/PROPOSED_ANSWERS.md`).
- Period is ended on/after planned end date unless Coordinator override is present. Coordinator may change planned end date or confirm/adjust period-ended status with a reason; change is per placement only.

## Security, persistence and audit
- RBAC applies to every API call, not just hidden navigation.
- Unlisted access is denied.
- Passwords are stored hashed with salted algorithm; no secrets in repository.
- Session expires after 30 minutes idle (team target).
- Records persist across logout/login and server restart.
- Record actor and timestamp for approvals, rejections, overrides, reopenings and submissions.

## Assumptions / proposals / open items — do not treat as confirmed
- BA-03: PDF/DOCX 10 MB is a team assumption documented for testing.
- BA-04: weekly update cadence and one-update-per-week rule is a team assumption/Should.
- BA-05: evaluation Draft → Submitted and Coordinator reopen is a team assumption/Should.
- BA-06: period_ended and planned_end_date interpretation is a BA interpretation requiring confirmation.
- BA-07: evaluation criteria are team proposals; weights are not fixed.
- BA-08: Company and Term entities and Open/Closed term behavior. **Confirmed by the project owner on 2026-11-03 (DEC-08).**
- BA-13: handling of other Pending applications after one is approved is a BA default (OI-8), not confirmed.
- OI-4: Company/Lecturer evaluation criteria and result weights remain a team proposal. Appendix A suggests 50% Company mean + 50% Lecturer mean, but weights need confirmation.
