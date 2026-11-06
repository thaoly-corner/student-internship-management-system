# SIMS — User Flows

> Derived only from SRS v0.3 and Screen Inventory v0.3. Where the source does not specify UI interaction details, this document records the workflow at business level and leaves presentation decisions to the design phase.

## 1. Authentication and role routing
1. User opens Login (X-01).
2. Enters university email and password.
3. System authenticates and routes to the home screen for the user's role.
4. Logout ends the session.
5. Invalid/expired session, forbidden access or unknown page uses X-02 / error state.
6. Role permissions must be enforced on every API request; hiding a menu item is not sufficient.

## 2. Student — apply for internship
1. Student maintains own profile (S-02).
2. Student browses Published postings belonging to Open terms (S-03).
3. Student opens posting detail and applies (S-04).
4. System validates posting status, application deadline, term application window and duplicate application constraints.
5. Application is created as Pending.
6. Student reviews application statuses and decision information (S-05); Home (S-01) summarizes applications and placement status.
7. Student may withdraw own Pending application (Should).

## 3. Company — create and maintain posting
1. Company signs in and views own dashboard (C-01).
2. Company views own postings and statuses (C-02).
3. Company creates/edits posting (C-03); new posting is Pending.
4. Coordinator reviews posting (K-02), publishes or rejects with reason.
5. Rejected posting may be edited by Company; saving returns it to Pending.
6. Published posting may be closed by Company or Coordinator.

## 4. Coordinator — review application and create placement
1. Coordinator filters applications by status, posting, student and term (K-03).
2. Coordinator opens decision view (K-04), including Student profile (X-04) and posting details.
3. Coordinator approves or rejects a Pending application.
4. Approval checks: one valid approved placement per Student per term; available posting slots; application still eligible.
5. On approval, create Placement; planned end date initially equals posting end date.
6. Coordinator may assign Lecturer immediately or later, but before progress reporting.
7. Decision date, note and deciding user are recorded.

## 5. Student — placement progress
1. Student opens own placement (S-06).
2. Views placement details, milestones and completion state.
3. Marks milestone complete and may attach evidence.
4. Submits progress update (S-07) with reporting period/date, completed work, blockers and next steps.
5. Assigned Lecturer reviews update and comments through X-05.
6. Progress and milestone completion are blocked until a Lecturer is assigned.
7. Student may request cancellation with reason (Should); Coordinator handles request in K-06.

## 6. Documents and final report
1. Student uploads placement documents and final report in S-08.
2. File type and size are validated (PDF/DOCX, up to 10 MB).
3. Final report can be resubmitted until placement is Completed; latest version is current.
4. Lecturer and Coordinator can access/download documents in their authorized scope.

## 7. Evaluations and completion
1. Company evaluates placement at C-05; only own-company user can evaluate.
2. Assigned Lecturer evaluates at L-04.
3. Evaluations are Draft until all criteria are scored and submitted; submitted evaluations become read-only.
4. Coordinator may reopen a submitted evaluation (Should) with reason.
5. System checks four completion conditions: period ended, current final report, submitted Company evaluation, submitted Lecturer evaluation.
6. When all four are present, placement becomes Completed; scores do not affect completion.
7. Student views both evaluations and result after completion (Should) in S-09; trace and completion summary appear in X-03.

## 8. Coordinator — manage placement and term
1. Coordinator views placements and filters by term/attention (K-05).
2. Coordinator manages placement: assign/change Lecturer, adjust planned end date, confirm/adjust period-ended state, cancel with reason, handle cancellation requests, and reopen evaluation where applicable (K-06).
3. Coordinator manages milestone template (K-07) and terms (K-08).
4. Earlier terms remain readable; Closed terms accept no new postings or applications.
