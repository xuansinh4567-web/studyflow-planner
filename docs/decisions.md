# Decisions log

> Status: `CONFIRMED` (user answered) · `ASSUMED` (default chosen by agent — must be repeated in the final report) · `REJECTED` (option declined) · `OPEN` (still waiting; not allowed at handoff).
> Validate: `node "C:/Users/xuan sinh/.gemini/config/skills/clarify/scripts/validate-decisions.mjs" docs/decisions.md --require-closed`

| ID | Question | Decision | Status | Source | Date |
|---|---|---|---|---|---|
| D-01 | Tech stack cho Web & DB? | TypeScript full-stack (React + Vite + Express + `node:sqlite`) | CONFIRMED | user chat | 2026-12-05 |
| D-02 | Tích hợp AI theo chế độ nào? | Hỗ trợ LLM API thật (`GEMINI_API_KEY` / `OPENAI_API_KEY` qua env) + tự động fallback sang deterministic planner khi lỗi hoặc chưa có key | CONFIRMED | user chat | 2026-12-05 |
| D-03 | Phạm vi người dùng & xác thực? | Multi-user có Đăng ký / Đăng nhập bằng JWT (`bcryptjs`), mọi query lọc theo `user_id` từ token | CONFIRMED | user chat | 2026-12-05 |
| D-04 | Mô hình lịch học & thời gian rảnh? | Khai báo lịch học cố định hàng tuần + khung giờ rảnh theo ngày trong tuần | CONFIRMED | user chat | 2026-12-05 |
| D-05 | Ngôn ngữ & UI framework? | Tiếng Việt, Tailwind CSS + Lucide icons | CONFIRMED | user chat | 2026-12-05 |
| D-06 | Quy tắc trùng giờ giữa các lịch cố định & khung giờ rảnh? | Kiểm tra giao khoảng nửa mở `[start, end)`; từ chối trùng giờ bằng HTTP 409 kèm tên lịch xung đột | ASSUMED | agent (booking domain default) | 2026-12-05 |
| D-07 | AI có được xếp phiên học vào ngày đã qua trong tuần hiện tại không? | Không — lọc bỏ mọi ngày `< todayLocalDate()` ở cả deterministic planner lẫn Output Gate | ASSUMED | agent (booking domain default) | 2026-12-05 |
| D-08 | Cơ chế duyệt HITL cho đề xuất AI? | Lưu `pending_review` gắn `payload_sha256` & `expires_at` (24h); fail-closed khi hết hạn/lệch hash/duyệt lại | ASSUMED | agent (HITL policy default) | 2026-12-05 |
| D-09 | Xóa môn học có xóa dữ liệu con không? | Hard delete môn học cascade bài tập/lịch liên quan, UI yêu cầu xác nhận trước khi xóa | ASSUMED | agent (BRC-D4 default) | 2026-12-05 |
| D-10 | Dữ liệu mẫu khởi tạo khi mới tạo tài khoản? | Cung cấp nút 1-click "Dữ liệu mẫu" (`POST /api/demo/seed`), không tự ghi khi đăng ký để tránh làm bẩn tài khoản | ASSUMED | agent (UX default) | 2026-12-05 |
| D-11 | Model LLM mặc định khi dùng Gemini? | Đọc từ `GEMINI_MODEL` env, mặc định `gemini-3.5-flash-lite`, xác minh bằng 1 lời gọi thật trong `verify-delivery` | ASSUMED | agent (runtime-ai default) | 2026-12-05 |
