# Business rules checklist

> Mark every item: `- [x] … — evidence: <test name | BR-XX | screenshot>` or `- [N/A] … — reason: <why>`. Do not delete items.
> Validate: `node "C:/Users/xuan sinh/.gemini/config/skills/business-rules-checklist/scripts/validate-checklist.mjs" docs/business-rules-checklist.md`

## A. Identity & permissions
- [x] BRC-A1 Every mutating endpoint checks who the caller is and what they may change (no IDOR via id in URL/body) — evidence: server/tests/api-e2e.test.ts::"@spec REQ-01 enforces JWT auth and strict tenant isolation between users"
- [x] BRC-A2 Role rules are enforced server-side, not only hidden in the UI — evidence: server/src/routes/middleware.ts::createAuthMiddleware + server/tests/api-e2e.test.ts::"@spec REQ-01"
- [N/A] BRC-A3 Self-approval / separation of duties rule decided (allowed or blocked) — reason: Single personal student role per account; user approves their own AI study proposals (BR-06, D-03)

## B. Time & dates
- [x] BRC-B1 Timestamps stored in UTC, displayed in the business time zone (e.g. Asia/Ho_Chi_Minh) — evidence: server/src/domain/planner.ts::todayLocalDate + client/src/utils/date.ts::getTodayLocal + ISO UTC expires_at/created_at
- [x] BRC-B2 Past dates/times rejected or explicitly allowed (create and edit) — evidence: server/tests/planner.test.ts::"@spec REQ-07 deterministic weekly planner skips past dates before minDate" + D-07
- [x] BRC-B3 Deadline/cutoff inclusivity defined and tested at the exact boundary (e.g. 24h before start) — evidence: server/tests/planner.test.ts::"@spec REQ-04 ranks overdue and high-priority tasks higher, and done tasks as 0" (diffDays === 0 boundary) + server/tests/api-e2e.test.ts::"@spec REQ-09" (expires_at <= now)
- [x] BRC-B4 Day/week/month boundaries (midnight, end of month) produce correct grouping in reports — evidence: server/tests/planner.test.ts::"@spec REQ-05 computes accurate dashboard completion and per-course stats" + addDaysIso UTC date math

## C. Uniqueness & conflicts
- [x] BRC-C1 Duplicate definition (which fields) enforced by a DB unique constraint, not only app code — evidence: server/src/config/db.ts (`users.email UNIQUE`) + server/tests/api-e2e.test.ts::"@spec REQ-01"
- [x] BRC-C2 Interval overlap rule uses half-open `[start, end)` and is safe under concurrent requests (transaction/constraint) — evidence: server/src/domain/planner.ts::hasTimeOverlap + server/src/services/scheduleService.ts (BEGIN IMMEDIATE transaction) + server/tests/api-e2e.test.ts::"@spec REQ-06"
- [x] BRC-C3 Conflict response is explicit (HTTP 409 + message) and the UI shows it — evidence: server/tests/api-e2e.test.ts::"@spec REQ-06" + docs/delivery/02-error-overlap.png

## D. Lifecycle & state machine
- [x] BRC-D1 Allowed state transitions listed; illegal transitions rejected — evidence: server/src/config/db.ts CHECK constraints (`todo|in_progress|done`, `pending_review|approved|rejected`) + server/tests/api-e2e.test.ts::"@spec REQ-09"
- [x] BRC-D2 Status cannot be set directly by clients when it must be derived (e.g. approved only via approve action) — evidence: server/src/services/hitlService.ts::approve + server/tests/api-e2e.test.ts::"@spec REQ-08"
- [x] BRC-D3 Editing an approved/submitted/paid record has a defined effect (reset status, new version, or blocked) — evidence: server/src/services/hitlService.ts (`409 Conflict` once decided; partial approval uses `selectedIndices` before approval) + server/tests/api-e2e.test.ts::"@spec REQ-09"
- [x] BRC-D4 Delete: soft vs hard decided; cascade/orphan behaviour defined; destructive delete asks for confirmation — evidence: server/src/config/db.ts (`ON DELETE CASCADE`) + client/src/components/TasksView.tsx (`window.confirm`) + D-09
- [N/A] BRC-D5 Human-readable codes (US-001, ORD-1001) are never reused after deletion — reason: Entities use SQLite AUTOINCREMENT primary keys with no external sequential display codes

## E. Quantities & money
- [x] BRC-E1 Zero, negative and maximum values validated for every numeric input — evidence: server/src/contracts/schemas.ts (`estimatedMinutes min(10).max(2400)`, subtask `min(5).max(600)`) + server/tests/output-gate.test.ts
- [N/A] BRC-E2 Money stored as integer minor units (or VND integers); rounding rule defined — reason: Personal study planner has no monetary/currency amounts
- [N/A] BRC-E3 Totals/prices recomputed server-side; client-sent prices ignored — reason: No pricing, billing, or payment calculations in scope
- [x] BRC-E4 Per-user limits/quotas (max items, max bookings) enforced and tested at limit and limit+1 — evidence: server/src/contracts/schemas.ts (`steps.max(10)`, `sessions.max(35)`) + server/tests/output-gate.test.ts

## F. Input & text
- [x] BRC-F1 Length limits on every text field (DB and API) with clear errors — evidence: server/src/contracts/schemas.ts (`max(100..2000)`) + server/tests/api-e2e.test.ts
- [x] BRC-F2 Vietnamese/Unicode text stored and searched correctly (accents, NFC), trimming of whitespace — evidence: server/src/services/authService.ts (`trim()`) + server/tests/api-e2e.test.ts (Vietnamese course/task titles in SQLite UTF-8)
- [x] BRC-F3 User text rendered safely (no HTML/script injection) — evidence: React JSX auto-escaping + server/src/services/aiService.ts prompt-data fencing

## G. Idempotency & retries
- [x] BRC-G1 Double-click / double-submit cannot create duplicates (disabled button + server-side guard) — evidence: client/src/components/AiProposalModal.tsx (`disabled={busy}`) + server/src/services/hitlService.ts (`WHERE status = 'pending_review'`)
- [x] BRC-G2 Retried external calls cannot double-charge/double-send (idempotency key) — evidence: server/tests/api-e2e.test.ts::"@spec REQ-09" (double approve returns 409)
- [x] BRC-G3 Long operations cannot run twice concurrently for the same entity (in-flight lock → 409) — evidence: server/src/services/hitlService.ts atomic SQLite transaction (`BEGIN IMMEDIATE`) + client disabled state while awaiting AI

## H. Lists & UI states
- [x] BRC-H1 Empty state for every list (first use, after filters) — evidence: client/src/components/DashboardView.tsx, TasksView.tsx, WeeklyScheduleView.tsx
- [x] BRC-H2 Loading and error states visible; errors persist until dismissed (not only a 3-second toast) — evidence: client/src/App.tsx (`errorMsg` persistent banner) + AiProposalModal.tsx (`modalError`) + docs/delivery/02-error-overlap.png
- [x] BRC-H3 Large lists paginated or bounded; sort order stable — evidence: server/src/repos/traceRepo.ts (`LIMIT 50`) + server/src/domain/planner.ts::rankAssignments deterministic sort
- [x] BRC-H4 No horizontal scrolling at 375px (grid tracks use minmax(0, 1fr); long words wrap; tables scroll inside their own box) — evidence: client/src/index.css (`sf-panels` `minmax(0, 1fr)`), client/src/App.tsx (`overflow-x-hidden`), WeeklyScheduleView.tsx (`overflow-x-auto`) + docs/delivery/03-mobile-375px.png

## I. External dependencies
- [x] BRC-I1 Timeout + bounded retry for every external call; failure keeps previous data intact — evidence: server/src/services/aiService.ts (`AbortSignal.timeout(12000)`, max 2 repairs + fallback) + server/tests/output-gate.test.ts
- [x] BRC-I2 Real provider/model/API version verified with one live call (mocks do not prove the model name exists) — evidence: docs/delivery-report.md Section 3 (live Gemini call trace)
- [x] BRC-I3 Secrets only server-side; never in responses, logs or traces — evidence: server/src/services/aiService.ts::redactSecrets + server/tests/output-gate.test.ts::"@spec REQ-12 redacts secrets from traces"

## J. Derived data & references
- [x] BRC-J1 Records that reference editable source data (IDs, sentences, prices) are flagged/revalidated when the source changes — evidence: server/src/services/hitlService.ts (re-checks assignment existence + schedule overlap at approval time)
- [x] BRC-J2 Deleting a referenced entity is blocked or references are handled explicitly — evidence: server/src/config/db.ts (`ON DELETE CASCADE` / `ON DELETE SET NULL`) + server/src/services/hitlService.ts (`404` if target deleted before approval)

## K. Import / export
- [N/A] BRC-K1 Export encoding (UTF-8 BOM for Excel CSV), quoting of commas/newlines/quotes — reason: Out of MVP scope (no CSV/Excel export in SPEC-01)
- [N/A] BRC-K2 Export contains only the allowed subset (e.g. approved items) and is reproducible — reason: Out of MVP scope (no export feature in SPEC-01)

## L. Audit & traceability
- [x] BRC-L1 Who/when/what recorded for approvals, deletions and other irreversible actions — evidence: server/src/config/db.ts (`ai_proposals.decided_at`, `ai_traces`, `assignments.completed_at`) + server/tests/api-e2e.test.ts::"@spec REQ-12"
- [x] BRC-L2 Each business rule `BR-XX` maps to at least one test — evidence: docs/SRS.md Section 6 RTM (`BR-01..BR-07` mapped to Vitest + eval)
