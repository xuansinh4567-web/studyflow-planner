# SPEC-01: Quản lý bài tập và lịch học cá nhân (EARS)

- **Version:** `1.0.0`
- **Source:** `SPEC-01 - Quản lý bài tập và lịch học cá nhân.md`

## Requirements

- **REQ-01 (Auth & Isolation):** WHEN a user registers or logs in with valid credentials, the system SHALL issue a signed JWT and scope all subsequent course, assignment, schedule, and AI proposal queries strictly to that authenticated `user_id`.
  - *Rationale:* Multi-user personal data isolation.

- **REQ-02 (Courses CRUD):** WHEN an authenticated user creates, updates, or deletes a course with a name and color, the system SHALL persist the change in SQLite and reflect it on associated assignments and schedules.
  - *Rationale:* Core subject organization.

- **REQ-03 (Assignments & Subtasks Lifecycle):** WHEN an authenticated user creates an assignment linked to a course with a title, due date, estimated minutes, and priority, the system SHALL persist it with status `todo` and allow transitioning between `todo`, `in_progress`, and `done`, as well as toggling individual subtasks.
  - *Rationale:* End-to-end flow: create -> track -> complete.

- **REQ-04 (Deterministic Priority Ranking):** WHILE listing active assignments, the system SHALL compute a deterministic priority score from deadline urgency, user priority (`high`/`medium`/`low`), and remaining workload so urgent tasks surface first.
  - *Rationale:* Help students focus on what matters most.

- **REQ-05 (Progress Statistics):** WHEN the user requests dashboard statistics, the system SHALL compute total assignments, completed count, completion rate, overdue count, weekly due count, and per-course breakdown deterministically from SQLite state.
  - *Rationale:* Track weekly and per-subject progress.

- **REQ-06 (Fixed Weekly Schedule & Availability):** WHEN the user configures weekly fixed classes (`fixed_schedules`) or free time windows (`availability_slots`), the system SHALL validate `start_time < end_time` AND reject overlapping intervals on the same day (`409 Conflict`), persisting valid entries for weekly calendar rendering and AI planning.
  - *Rationale:* Ground weekly planning in real, conflict-free availability.

- **REQ-07 (AI Output Gate & Deterministic Fallback):** WHEN the user requests an AI task breakdown or weekly study plan, the system SHALL route any LLM response through Wire -> Domain Zod schema validation (with at most 2 repair attempts, rejecting `finish_reason=length`) and automatically fall back to a deterministic rule-based planner if no API key is configured or the LLM fails.
  - *Rationale:* Reliability and zero unvalidated LLM writes.

- **REQ-08 (HITL Approval Gate):** WHEN an AI breakdown or weekly plan is generated, the system SHALL persist it in `ai_proposals` with `status = 'pending_review'`, `payload_sha256`, and `expires_at`, and SHALL NOT mutate `subtasks` or `study_sessions` until the user explicitly approves it.
  - *Rationale:* User reviews and approves AI plans before applying.

- **REQ-09 (HITL Fail-Closed & Idempotency):** IF an approval request targets an expired, already-decided, or hash-mismatched proposal, THEN the system SHALL reject the mutation without modifying tasks or schedules.
  - *Rationale:* Prevent duplicate or tampered plan application.

- **REQ-10 (Weekly Calendar Integration):** WHEN viewing the weekly schedule, the system SHALL display fixed classes, availability slots, approved study sessions, and assignment deadlines in a unified Monday–Sunday view.
  - *Rationale:* Turn scattered deadlines and classes into one clear weekly plan.

- **REQ-11 (Demo Seed Data):** WHEN an authenticated user triggers demo data seeding, the system SHALL populate sample courses, assignments with subtasks, fixed schedules, and availability slots scoped strictly to that `user_id` (and reject or skip duplicate seeding if courses already exist when `force` is false).
  - *Rationale:* Allow immediate end-to-end exploration and testing without manual data entry.

- **REQ-12 (AI Trace & Secret Redaction):** WHEN any AI breakdown or weekly plan invocation finishes, the system SHALL persist a secret-redacted execution record in `ai_traces` (`run_id`, `provider`, `model`, `prompt_version`, `input_hash`, `attempts`, `latency_ms`, `tokens`, `decision`) and expose it via `GET /api/ai/traces` and the UI Traces view.
  - *Rationale:* Full observability and safe runtime diagnosis (`harness-ops`).
