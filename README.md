# StudyFlow — Quản lý bài tập & lịch học cá nhân

Ứng dụng web full-stack TypeScript (React + Vite + Express + `node:sqlite`) giúp học sinh/sinh viên quản lý môn học, bài tập, lịch học cố định, khung giờ rảnh và lên kế hoạch tuần với AI (có Output Gate, HITL duyệt trước khi áp dụng, fallback xác định và truy vết AI Trace).

## Cấu trúc chính
- `docs/`: [decisions.md](./docs/decisions.md), [SRS.md](./docs/SRS.md), [user-stories.md](./docs/user-stories.md), [ARCHITECTURE.md](./docs/ARCHITECTURE.md), [adr-001-ai-harness.md](./docs/adr-001-ai-harness.md), [business-rules-checklist.md](./docs/business-rules-checklist.md), [diagrams/studyflow.drawio](./docs/diagrams/studyflow.drawio), [error-kb.jsonl](./docs/error-kb.jsonl), [delivery-report.md](./docs/delivery-report.md).
- `server/`: Express API + `node:sqlite` (`contracts → domain → config → repos → services → routes`).
- `client/`: React 19 + Vite + Tailwind CSS v4 (responsive desktop & mobile `375px`).

## Biến môi trường
Copy [.env.example](./.env.example) thành `.env` (hoặc export biến môi trường):
- `PORT=3001`, `JWT_SECRET`, `DB_PATH=./data/study.db`
- `GEMINI_API_KEY` (tuỳ chọn), `GEMINI_MODEL=gemini-3.5-flash-lite`
- `OPENAI_API_KEY` (tuỳ chọn), `OPENAI_MODEL=gpt-4o-mini`
*(Nếu không cấu hình API key, hệ thống tự động fallback về bộ lập lịch xác định `rule-based-v1`.)*

## Lệnh phát triển & kiểm thử
```bash
# Backend
cd server
npm run dev         # Chạy API dev tại http://localhost:3001
npm run typecheck   # Kiểm tra TypeScript strict
npm run lint        # ESLint + kiểm tra ranh giới import giữa các tầng
npm test            # Vitest (architecture, planner, output-gate, api-e2e)
npm run eval        # Chạy 5 golden eval tasks (fallback + real provider nếu có key)

# Frontend
cd client
npm run dev         # Chạy Vite dev tại http://localhost:5173
npm run build       # Typecheck + Vite production build
```
