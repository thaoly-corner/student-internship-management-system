# SIMS — Data Model Reference

> Entity and field names are normalized for readability from SRS v0.3. This is not a replacement for the full SRS schema or database design.

| Entity | Fields / relationships | Notes |
|---|---|---|
| User | user ID, email, password hash, role (Student, Company, Lecturer, Coordinator), status | Company users link to Company; Student users link to Student profile. |
| Term | term ID, name, start date, end date, application open/close dates, status (Open, Closed) | Earlier terms remain readable. |
| Company | company ID, name, optional address, contact person/supervisor | Referenced by postings and Company users. |
| Student profile | student ID, full name, university email, class, major, optional contact number, optional skills | Student-owned profile. |
| Internship posting | posting ID, company, term, title, description, requirements/skills, available slots, location/work mode, application deadline, internship start/end date, status | Deadline differs from internship start/end. |
| Application | application ID, student, posting, submission date, status (Pending, Approved, Rejected, Withdrawn), decision date, optional decision note, decided by, withdrawal date | At most one application per Student per posting. |
| Placement | placement ID, application, student, posting, company, term, optional supervising Lecturer, planned end date, period-ended override, internship status, approved date, cancellation reason/date/by | Created on application approval. |
| Cancellation request | request ID, placement, student, reason, request date, status (Open, Handled), handled by | Student requests; Coordinator handles. |
| Milestone | milestone ID, placement, title, description, due date, completion status, optional completion evidence | Copied from standard template when Placement created. |
| Progress update | update ID, placement, reporting period/date, completed work, blockers, next steps, attachments | Comments are separate records. |
| Lecturer comment | comment ID, progress update, Lecturer, text, date | Multiple comments may exist per update. |
| Document | document ID, placement, title, file, upload date | Related placement documents. |
| Final report | report ID, placement, file, submission date, version, submission status | Latest version is current. |
| Company evaluation | evaluation ID, placement, evaluator, criterion scores, comments, submission date, status | Criterion scores are one row per criterion. |
| Lecturer evaluation | evaluation ID, placement, Lecturer, criterion scores, comments, submission date, status | Only assigned Lecturer evaluates. |
| Milestone template item | item ID, title, description, due-date offset (days) | Standard template maintained by Coordinator. |

## Derived concepts
- `planned_end_date`: expected end date for one placement; initially copied from posting end date.
- `period_ended`: true when today is on/after planned end date unless a Coordinator override is set.
- `internship_status`: Approved, In progress, Completed or Cancelled. Completed only when all four completion conditions hold.
- `lecturer_needed`: true while supervising Lecturer is empty; progress update and milestone completion are blocked.

## Status models
- Posting: Pending → Published / Rejected; Rejected → Pending after edit; Published → Closed.
- Application: Pending → Approved / Rejected / Withdrawn. Only Student withdraws, and only while Pending.
- Placement: Approved → In progress → Completed; Approved/In progress → Cancelled by Coordinator with reason.
- Cancellation request: Open → Handled.
- Term: Open ↔ Closed.
- Evaluation: Draft → Submitted (read-only); Submitted → Draft only when Coordinator reopens (Should).
- Milestone: Open → Completed.
- Final report: Not submitted → Submitted (version n); resubmission increments version until Completed.
