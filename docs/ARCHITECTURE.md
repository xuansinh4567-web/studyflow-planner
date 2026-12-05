# Architecture Map (`docs/ARCHITECTURE.md`)

> Bản đồ kiến trúc đồng bộ với [AGENTS.md](../AGENTS.md) và được kiểm tra tự động bằng `server/tests/architecture.test.ts` + ESLint.

## 1. System Overview & Execution Tier

- **Primary Stack:** TypeScript Monorepo (`server/`: Node.js 24 + Express + `node:sqlite` + Zod; `client/`: React 19 + Vite + Tailwind CSS v4)
- **AI Execution Tier:** `T0` (Deterministic Core ~85%) + `T1` (Single Augmented LLM Call + 5-Step Output Gate) + `T3` (HITL Approval Seam)
- **Core Architectural Style:** Layered Modular Architecture với luồng phụ thuộc 1 chiều nghiêm ngặt

---

## 2. Domain & Workspace Map

| Path | Role | Owns | Allowed Internal Dependencies |
| :--- | :--- | :--- | :--- |
| `server/src/contracts/` | Wire & Domain DTOs, Zod schemas, `AppError` | Edge validation & shared types | None (zero inner imports) |
| `server/src/domain/` | Pure domain policies (`planner.ts`) | Priority scoring, `[start, end)` overlap math, stats, deterministic fallback plans | `contracts` only (zero DB/HTTP/`fetch`) |
| `server/src/config/` | Environment & SQLite DDL (`env.ts`, `db.ts`) | Env Zod parsing, WAL & schema initialization | `contracts` |
| `server/src/repos/` | Parameterized SQLite repositories | Tenant-scoped (`user_id`) CRUD cho 9 bảng | `contracts`, `config` |
| `server/src/services/` | Application services & AI runtime gates | `AuthService`, `StudyService`, `ScheduleService`, `AiService` (Output Gate + Trace), `HitlService`, `DemoSeedService` | `contracts`, `domain`, `config`, `repos` |
| `server/src/routes/` | Express routers, JWT middleware | Transport parsing (`Zod`) & HTTP status mapping | `contracts`, `services` (NO direct `repos` imports) |
| `client/src/` | React SPA (`types → api → context → components → pages`) | Dashboard, Tasks, Time-Grid Schedule, HITL Modal, AI Traces drawer | HTTP API only |

---

## 3. Unidirectional Dependency Graph (Enforced Mechanically)

```text
contracts ──▶ domain (pure) ──▶ config ──▶ repos ──▶ services ──▶ routes ──▶ client
```

### Forbidden Edges
1. **`routes/` -X-> `repos/` hoặc `config/db`:** Route controller không được truy vấn SQLite hay gọi repo trực tiếp; phải đi qua `services/`.
2. **`domain/` -X-> `repos/`, `config/`, `services/`, `fetch`:** Logic nghiệp vụ thuần phải chạy offline và test độc lập không cần I/O.
3. **`contracts/` -X-> bất kỳ tầng nào khác:** Tránh phụ thuộc vòng.
4. **Cross-tenant access:** Không service/repo nào được bỏ qua tham số `userId` lấy từ `req.user.id` (JWT).

---

## 4. Explicit Cross-Cutting Seams (`Providers / Ports`)

| Seam / Port | Production Adapter | Test / Local Adapter | Notes |
| :--- | :--- | :--- | :--- |
| `AuthContext` (`createAuthMiddleware`) | JWT HS256 (`req.user.id`) | Test-registered JWT via `supertest` | Never trust `userId` from body or LLM |
| `LlmCaller` (`aiService.ts`) | Gemini (`GEMINI_MODEL` env) / OpenAI (`OPENAI_MODEL` env) via `fetch` | `MockLlmCaller` / `null` (deterministic fallback) | Enforces 12s timeout, `finish_reason` check, max 2 repairs |
| `TraceRepo` (`traceRepo.ts`) | SQLite `ai_traces` table | In-memory `:memory:` SQLite | Secret-redacted run ledger (`run_id`, latency, tokens, decision) |

---

## 5. Golden Invariants

1. **Parse at the Edge:** Mọi HTTP body, env var và JSON từ LLM phải parse qua Zod trước khi vào domain/DB.
2. **Output Gate 5 bước:** `Raw Output → Extract & Schema (+max 2 repair, chặn finish_reason=length) → Business Rules (ID sở hữu, ngày >= today, không trùng lịch) → Safety/Policy → Decision (EXECUTED | ESCALATE_HUMAN | FALLBACK | REJECTED)`.
3. **HITL Fail-Closed:** AI chỉ tạo bản ghi `ai_proposals` (`pending_review`), không ghi `subtasks` hay `study_sessions` trước khi người dùng duyệt hợp lệ (khớp `payload_sha256`, chưa quá 24h `expires_at`, atomic `WHERE status = 'pending_review'`).

---

## 6. Architectural Fitness Sensors (Commands)

```bash
cd server && npm run typecheck
cd server && npm run lint
cd server && npm test
cd server && npm run eval
cd client && npm run build
```
