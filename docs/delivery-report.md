# Delivery report

> Validate: `node "C:/Users/xuan sinh/.gemini/config/skills/verify-delivery/scripts/validate-delivery-report.mjs" docs/delivery-report.md --ai`

## 1. Commands

| Command | Exit | Summary |
|---|---|---|
| `node "C:/Users/xuan sinh/.gemini/config/skills/project-router/scripts/route.mjs" --validate project-profile.json` | 0 | preset P3, 15 steps valid |
| `node "C:/Users/xuan sinh/.gemini/config/skills/clarify/scripts/validate-decisions.mjs" docs/decisions.md --require-closed` | 0 | 11 decisions (5 confirmed, 6 assumed, 0 open) |
| `node "C:/Users/xuan sinh/.gemini/config/skills/se-requirements-docs/scripts/validate-srs-doc.mjs" docs/SRS.md --require-rtm --strict` | 0 | FR=12, NFR=5, BR=7, TC=12, 0 warnings |
| `node "C:/Users/xuan sinh/.gemini/config/skills/user-stories/scripts/validate-user-stories.mjs" docs/user-stories.md --strict --require-req --require-ready` | 0 | 8 stories, 0 warnings |
| `node "C:/Users/xuan sinh/.gemini/config/skills/drawio-diagrams/scripts/validate-drawio.mjs" docs/diagrams/studyflow.drawio --strict-warnings --audit-crossings` | 0 | hitl_flow 17v/11e, schedule_flow 11v/6e, 0 warnings |
| `node "C:/Users/xuan sinh/.gemini/config/skills/business-rules-checklist/scripts/validate-checklist.mjs" docs/business-rules-checklist.md` | 0 | 32 with evidence, 6 N/A (38 required items) |
| `node "C:/Users/xuan sinh/.gemini/config/skills/ui-identity/scripts/identity.mjs" check design-tokens.json` | 0 | studyflow passes contrast, brand-distance (124 refs) and uniqueness (2 past projects) |
| `node "C:/Users/xuan sinh/.gemini/config/skills/ui-motion/scripts/lint-motion.mjs" client/src --strict` | 0 | 15 files, 0 warning(s) |
| `cd server && npm run typecheck` | 0 | tsc --noEmit, 0 errors |
| `cd server && npm run lint` | 0 | eslint src --max-warnings 0 |
| `cd server && npm test` | 0 | 4 test files passed, 15/15 tests passed |
| `cd server && npm run build` | 0 | tsc exit 0 |
| `cd server && npm run eval` | 0 | fallback 5/5 (p95=3ms); real gemini/gemini-3.5-flash-lite 5/5 (p95=2678ms) |
| `cd client && npm run build` | 0 | tsc && vite build (1599 modules, 4.96s) |

## 2. Browser flows

| Flow | Viewport | Result | Evidence |
|---|---|---|---|
| Desktop Dashboard (`Tổng quan`): sliding tab pill + 2px teal bottom underline, editorial `Lora` heading, stat cards, priority list, `scaleX` course progress bars | desktop | PASS | docs/delivery/01-main-flow.png |
| Overlap error flow (`Lịch tuần` Time-Grid + fixed schedule overlap Thứ 2 07:30–09:00 → HTTP 409 inline persistent error alert) | desktop | PASS | docs/delivery/02-error-overlap.png |
| AI Weekly Plan HITL approval (`POST /api/ai/weekly-plan` → modal review → `POST /api/ai/proposals/8/approve`) + AI Trace ledger (`Nhật ký AI`) | desktop | PASS | docs/delivery/04-ai-traces.png |
| Mobile `375px` responsive layout (`Tổng quan`, `.sf-tablist` hidden, mobile 4-tab bar fits within `360px`, zero horizontal overflow) | 375px | PASS | docs/delivery/03-mobile-375px.png |

Console errors: 0

## 3. Real provider check

| Provider | Model | Result | Latency | Trace |
|---|---|---|---|---|
| gemini | gemini-3.5-flash-lite | PASS | 4.75 s | run 5bf373dd… (browser live trigger, 783 in / 359 out) |
| gemini | gemini-3.5-flash-lite | PASS | 2.68 s | npm run eval p95 (5/5 passed, pass@1=100%) |

## 4. Assumed decisions

- D-06: Quy tắc trùng giờ giữa các lịch cố định & khung giờ rảnh? → Kiểm tra giao khoảng nửa mở `[start, end)`; từ chối trùng giờ bằng HTTP 409 kèm tên lịch xung đột.
- D-07: AI có được xếp phiên học vào ngày đã qua trong tuần hiện tại không? → Không — lọc bỏ mọi ngày `< todayLocalDate()` ở cả deterministic planner lẫn Output Gate.
- D-08: Cơ chế duyệt HITL cho đề xuất AI? → Lưu `pending_review` gắn `payload_sha256` & `expires_at` (24h); fail-closed khi hết hạn/lệch hash/duyệt lại.
- D-09: Xóa môn học có xóa dữ liệu con không? → Hard delete môn học cascade bài tập/lịch liên quan, UI yêu cầu xác nhận trước khi xóa.
- D-10: Dữ liệu mẫu khởi tạo khi mới tạo tài khoản? → Cung cấp nút 1-click "Dữ liệu mẫu" (`POST /api/demo/seed`), không tự ghi khi đăng ký để tránh làm bẩn tài khoản.
- D-11: Model LLM mặc định khi dùng Gemini? → Đọc từ `GEMINI_MODEL` env, mặc định `gemini-3.5-flash-lite`, xác minh bằng 1 lời gọi thật trong `verify-delivery`.

## 5. Known gaps

- `ui-motion/scripts/measure-transition.js` in-browser runtime transition telemetry (`Dropped`, `Max frame`, `CLS`): not measured because the `webview_browser` subagent sandbox disables `evaluate` / `evaluateHandle` / `$eval`, and neither Playwright nor Puppeteer is installed in the workspace. Static motion checks (`lint-motion.mjs --strict` across 15 files, `0` warnings; `scaleX`/`translateX`/`opacity` compositor-only animations; `@media (prefers-reduced-motion: reduce)`) passed instead.

## 6. Motion

- `ui-motion/scripts/lint-motion.mjs client/src --strict`: **PASS** (`15 files, 0 warning(s)`).
- Runtime `measure-transition.js` (`Dropped`, `Max frame`, `CLS`): omitted (see `## 5. Known gaps`).
