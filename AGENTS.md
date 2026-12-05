# AGENTS.md — Study & Assignment Harness

## Commands
- Backend dev: `cd server && npm run dev`
- Backend typecheck: `cd server && npm run typecheck`
- Backend tests: `cd server && npm test`
- Frontend dev: `cd client && npm run dev`
- Frontend typecheck + build: `cd client && npm run build`

## Project Structure
- `specs/spec-01-ears.md`: Canonical EARS requirements (`REQ-01` .. `REQ-10`).
- `ARCHITECTURE.md`: Dependency graph, execution tiers (`T0`–`T3`), and invariants.
- `server/src/`: `contracts → config → repos → services → routes`.
- `client/src/`: `types → api → context → components → pages`.

## Code Style
- Strict TypeScript (`strict: true`), Zod validation at all external boundaries (HTTP body, env, LLM output).
- Parameterized SQLite queries only; every user-owned query MUST scope by `user_id` from verified JWT.
- No business logic inside Express route handlers or React UI components.

## Three-Tier Boundaries
- **Always do:**
  - Validate request payloads with Zod in `routes/` or `contracts/`.
  - Map every new requirement or bugfix to a `REQ-XX` test in `server/tests/`.
  - Keep `specs/spec-01-ears.md` and `ARCHITECTURE.md` in sync with code changes.
- **Ask first:**
  - Changing SQLite schema migrations in production or removing existing `REQ-XX` clauses.
  - Adding new external LLM providers or third-party paid dependencies.
- **Never do:**
  - Bypass the HITL approval gate (`ai_proposals` `pending_review` -> `approved`) so AI mutates user tasks/schedules directly.
  - Trust `user_id` from request body or LLM output instead of `req.user.id`.
  - Delete or relax failing tests to make a build pass.
