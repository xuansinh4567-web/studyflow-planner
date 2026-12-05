# ADR-001: Hybrid T0/T1/T3 Architecture & AI Output/HITL Gates

- **Status**: `Accepted`
- **Date**: `2026-12-05`
- **Execution Tier**: `T0 Deterministic + T1 Single LLM Call + T3 HITL Gate`

## 1. Context & Problem

Ứng dụng StudyFlow kết hợp dữ liệu có cấu trúc (môn học, bài tập, lịch học cố định, khung giờ rảnh) với 2 tính năng AI có tính mơ hồ ngữ nghĩa (chia bài tập lớn thành bước nhỏ và gợi ý xếp phiên tự học vào khung giờ rảnh). Nếu dùng agent tự trị hoặc cho LLM ghi thẳng vào SQLite, hệ thống dễ bị hallucinate ID môn/bài tập, xếp trùng giờ học trên trường, xếp vào ngày đã qua hoặc ghi dữ liệu khi người dùng chưa đồng ý.

## 2. Deterministic vs. Inferential Split

| Responsibility | Assigned Owner (`Code` vs `LLM` vs `Human`) | Rationale |
| :--- | :--- | :--- |
| Auth JWT, tenant isolation (`user_id`), CRUD, `[start, end)` overlap check, `priorityScore`, stats | Deterministic Code (`T0`) | Exact, zero-token, non-bypassable invariants |
| Chia nhỏ bài tập thành `steps` & gợi ý phân bổ `study_sessions` trong giờ rảnh | Single LLM Call (`T1`) + Deterministic Fallback | Unstructured task titles benefit from LLM; fallback keeps app 100% usable offline |
| Schema validation, max-2 repair, `finish_reason` guard, non-overlap & past-date filtering | 5-Step Output Gate (`Code`) | Prevents malformed JSON, truncation, or illegal schedules reaching `ai_proposals` |
| Xác nhận áp dụng đề xuất AI vào `subtasks` / `study_sessions` | Human Control Point (`T3` HITL) | Prevents unwanted schedule overrides; binds approval to `payload_sha256` |

## 3. Module Seam & Interface Choice ("Design It Twice" Summary)

- **Chosen Interface**: `LlmCaller` (`{ providerName, modelName, generate(prompt): Promise<{ text, finishReason, inputTokens, outputTokens }> }`) truyền vào `AiService`, kết hợp `TraceRepo` ghi mỗi lượt chạy (`run_id`) và `HitlService` thực hiện duyệt nguyên tử.
- **Rejected Alternative**: Gắn cứng Gemini/OpenAI SDK trực tiếp trong route handler hoặc dùng agent multi-step gọi tool ghi DB trực tiếp. Cách đó khó test offline, không kiểm soát được retry/repair và phá vỡ nguyên tắc HITL.
- **Adapters at Seam**: `GeminiCaller` / `OpenAICaller` (Production via `env`) + `MockLlmCaller` / `null` fallback (Test & Offline).

## 4. Guides & Sensors Plan

- **Feedforward Guides**: [SRS.md](./SRS.md), [user-stories.md](./user-stories.md), [decisions.md](./decisions.md), [ARCHITECTURE.md](./ARCHITECTURE.md).
- **Computational Sensors**: `tsc --noEmit`, `eslint` (kèm rule cấm import ngược tầng), `server/tests/architecture.test.ts`, Vitest unit & E2E tests gắn `@spec REQ-XX`.
- **Inferential Sensors**: `server/eval/run-eval.ts` chạy bộ 5 golden tasks (kèm negative/vague prompt) trên fallback và real Gemini provider.
- **Pause, Timeout & Rollback**: LLM `timeout = 12000ms`, tối đa `2` lần sửa JSON, proposal hết hạn sau `24h` (`410 Gone`), ghi DB trong `BEGIN/COMMIT/ROLLBACK` với idempotency check (`WHERE status = 'pending_review'`).
