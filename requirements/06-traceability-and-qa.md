# SIMS — Traceability and QA Checklist

## Requirement-to-screen traceability
Use the authoritative mapping in `03-screen-inventory.md` and Section 6 of the original Screen Inventory. Keep all FR IDs intact. Some FRs have no dedicated screen but still require service, validation, authorization, audit, seed-data or cross-screen implementation.

## Definition of demo completeness
A feature is not complete merely because a screen exists. It must include:
- The correct role and authorized data scope.
- The relevant business state and transitions.
- Validation and meaningful Vietnamese feedback.
- A working interaction and resulting state update.
- Empty, loading, error, success and disabled states where relevant.
- A test or repeatable manual verification path.

## Role-based smoke test checklist
### Shared
- [ ] Login routes to correct role home.
- [ ] Invalid credentials show Vietnamese error.
- [ ] Logout ends session.
- [ ] Forbidden/expired/unknown routes show correct error state.
- [ ] Menus expose only role-appropriate destinations.
- [ ] Each role home (S-01, C-01, L-01, K-01) opens after login and reaches every Must function of the role within 3 clicks (Must core, DEC-07 / NFR-12).
- [ ] Home summary panels show counts that match the linked filtered lists (Should, DEC-07). No charts.

### Student
- [ ] Edit own profile; validation and persistence.
- [ ] Browse only Published postings in Open terms.
- [ ] Search/filter by keyword, company, work mode (Should).
- [ ] Apply to eligible posting; prevent duplicate/late/closed applications.
- [ ] View own applications and decision details.
- [ ] Withdraw Pending application (Should).
- [ ] View own placement and milestones; block progress if Lecturer unassigned.
- [ ] Mark milestone complete with optional evidence.
- [ ] Submit/update weekly progress; enforce one per week (Should).
- [ ] Upload PDF/DOCX within 10 MB; reject invalid file.
- [ ] Submit/resubmit final report until Completed.
- [ ] View evaluations/result only after Completed (Should).

### Company
- [ ] View only own postings and company placements.
- [ ] Create posting as Pending.
- [ ] Edit Pending/Rejected posting; Rejected returns to Pending.
- [ ] Close Published posting.
- [ ] Evaluate only own-company placement.
- [ ] Draft save; submit only after all criteria scored; submitted is read-only.

### Lecturer
- [ ] View only assigned placements.
- [ ] Filter/sort by class, status, overdue milestones (Should).
- [ ] View student profile, trace and progress updates.
- [ ] Add progress comments with author/date.
- [ ] Manage placement milestones (Should).
- [ ] Evaluate only assigned placement; submitted is read-only.

### Coordinator
- [ ] View overview and attention counts (Should).
- [ ] Publish/reject posting; rejection requires reason.
- [ ] Filter applications by status/posting/student/term.
- [ ] Approve/reject with all eligibility and slot checks.
- [ ] Assign/change Lecturer.
- [ ] View placements, lifecycle trace and completion conditions.
- [ ] Change planned end date / period-ended override with reason.
- [ ] Cancel placement with reason; handle cancellation requests.
- [ ] Reopen evaluation with reason (Should).
- [ ] Manage milestone template (Should).
- [ ] Manage Open/Closed terms; historical term lookup.

## Cross-cutting QA
- [ ] RBAC checked on every API/service operation, not only navigation.
- [ ] Vietnamese user-facing labels and validation messages.
- [ ] Data persists across logout/login and server restart (backend requirement).
- [ ] Actor and timestamp recorded for audited actions.
- [ ] Seed script creates repeatable demo data, including one Open and one Closed term.
- [ ] Latest stable Chrome and Edge at 1366x768.
- [ ] Local clean-checkout setup documented and reproducible.
- [ ] No excluded feature is added without explicit scope approval.
