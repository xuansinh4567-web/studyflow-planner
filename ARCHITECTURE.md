# ARCHITECTURE.md — Study & Assignment Planner

## 1. Execution Tiers (`T0`–`T3`)
- **T0 (Deterministic Core):**
  - Auth (JWT + bcryptjs), tenant-isolated SQLite CRUD for `courses`, `assignments`, `subtasks`, `fixed_schedules`, `availability_slots`, `study_sessions`.
  - Schedule overlap validation (`ScheduleService`: rejects overlapping fixed classes and availability windows).
  - Deterministic priority scoring (`priorityScore`), weekly progress statistics, and idempotent demo data seeding (`DemoSeedService`).
- **T1 (Single Augmented LLM Call + 5-Step Output Gate):**
  - `POST /api/ai/breakdown`: Suggests subtasks + estimated minutes for an assignment.
  - `POST /api/ai/weekly-plan`: Suggests `study_sessions` inside free `availability_slots` without overlapping `fixed_schedules`.
  - Output Gate pipeline: `Raw LLM -> Extract JSON -> Zod Wire + Domain Schema (+max 2 bounded repairs, reject finish_reason=length) -> Business Rules Gate (ownership, non-overlap, bounds) -> Proposal + Trace`.
  - Automatic deterministic fallback when `GEMINI_API_KEY` / `OPENAI_API_KEY` is absent or LLM fails.
- **T3 (Human-in-the-Loop Gate):**
  - All AI outputs are persisted in `ai_proposals` (`status = 'pending_review'`, `payload_sha256`, `expires_at`).
  - Mutations to `subtasks` or `study_sessions` happen only on explicit `POST /api/ai/proposals/:id/approve` with hash verification and idempotency check.

## 2. Forward-Only Dependency Graph
```
contracts  ──▶  domain (pure)  ──▶  config  ──▶  repos  ──▶  services  ──▶  routes
```
- `contracts/`: Zod schemas, domain entities, error classes. Zero imports from inner layers.
- `domain/`: Pure domain logic (`planner.ts`: priority, overlap, stats, deterministic fallback). Imports `contracts` only.
- `config/`: Env parsing (`zod`), SQLite connection & DDL initialization.
- `repos/`: Pure data access (`node:sqlite`). Every query requires `userId`.
- `services/`: Application & AI services (`StudyService`, `ScheduleService`, `AiService` with 5-Step Output Gate & `TraceRepo`, `HitlService`, `DemoSeedService`).
- `routes/`: Express routers, JWT auth middleware, HTTP status mapping (zero direct `repos/` imports).

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) and [docs/adr-001-ai-harness.md](./docs/adr-001-ai-harness.md) for the full architectural map and ADR.

## 3. Invariants
1. **Tenant Isolation:** Cross-user access returns `404` or `403`, never leaks another user's rows.
2. **HITL Fail-Closed:** Expired (`expires_at < now`), already-processed, or hash-mismatched proposals are rejected (`409`/`410`).
3. **Schedule Non-Overlap:** Approved study sessions are validated against fixed schedules and existing sessions.
