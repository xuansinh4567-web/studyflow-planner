# Tài liệu Đặc tả Yêu cầu Phần mềm (SRS) — StudyFlow

- **Phiên bản:** `2.0.0`
- **Nguồn gốc:** [SPEC-01 - Quản lý bài tập và lịch học cá nhân.md](../SPEC-01%20-%20Qu%E1%BA%A3n%20l%C3%BD%20b%C3%A0i%20t%E1%BA%ADp%20v%C3%A0%20l%E1%BB%8Bch%20h%E1%BB%8Dc%20c%C3%A1%20nh%C3%A2n.md)
- **Quyết định liên quan:** [decisions.md](./decisions.md)

---

## 1. Phạm vi & Mục tiêu Kinh doanh (Vision & Scope)

- **BO-01:** Tập trung toàn bộ môn học, bài tập, lịch học cố định và khung giờ rảnh của một học sinh/sinh viên vào 1 lịch tuần thống nhất, giảm >= 90% lỗi xung đột giờ học tự sắp.
- **BO-02:** Tự động hóa việc chia nhỏ bài tập và đề xuất phiên tự học từ thời gian rảnh thông qua AI có kiểm soát (Output Gate + Human-in-the-Loop duyệt 100% trước khi ghi dữ liệu).

**Phạm vi IN-SCOPE:** Đăng ký/đăng nhập JWT, quản lý môn học, bài tập & bước nhỏ (`subtasks`), lịch cố định hàng tuần, khung giờ rảnh, tính điểm ưu tiên & thống kê tiến độ, AI chia nhỏ bài tập & lập kế hoạch tuần (Gemini/OpenAI + deterministic fallback), HITL duyệt trước khi áp dụng, AI Trace (`ai_traces`) & nạp dữ liệu mẫu.  
**Phạm vi OUT-SCOPE:** Đồng bộ Google Calendar bên ngoài, thông báo đẩy di động, chia sẻ lịch nhóm giữa nhiều người dùng.

**Nhóm người dùng:** Học sinh / Sinh viên (người dùng đã xác thực qua JWT; mỗi tài khoản chỉ đọc/ghi dữ liệu của chính `user_id` mình).

---

## 2. Danh mục Quy tắc Nghiệp vụ (Business Rules Catalog)

| Mã | Loại (Taxonomy) | Mô tả quy tắc | Nguồn |
|---|---|---|---|
| **BR-01** | Constraint | Mọi truy vấn và thao tác ghi dữ liệu phải lọc theo `user_id` trích từ JWT đã xác thực; trả HTTP 404 nếu bản ghi thuộc người dùng khác. | D-03 |
| **BR-02** | Constraint | Lịch học cố định và khung giờ rảnh trên cùng một thứ trong tuần phải thỏa mãn `start_time < end_time` và không được giao nhau theo khoảng nửa mở `[start, end)` (trả HTTP 409 khi trùng). | D-06 |
| **BR-03** | Computation | Điểm ưu tiên bài tập chưa hoàn thành (`priorityScore`) được tính xác định từ độ khẩn hạn nộp (`diffDays`), mức ưu tiên (`high`/`medium`/`low`), và thời lượng ước lượng (`estimated_minutes`); bài đã xong (`done`) luôn có điểm `0`. | SPEC-01 |
| **BR-04** | Constraint | AI đề xuất lịch tuần không được tạo phiên học vào các ngày `< todayLocalDate()`, không vượt tuần đang xét, và không trùng với lịch học cố định hoặc phiên học đã có. | D-07 |
| **BR-05** | Action Enabler | Mọi đầu ra từ LLM phải vượt qua 5 bước Output Gate (trích JSON + Zod wire schema với tối đa 2 lần sửa lỗi có giới hạn, kiểm tra nghiệp vụ, chính sách) trước khi lưu đề xuất; khi lỗi hoặc thiếu API key phải fallback về thuật toán xác định. | D-02 |
| **BR-06** | Constraint | Đề xuất AI lưu ở trạng thái `pending_review` kèm `payload_sha256` và `expires_at` (+24 giờ); mọi thao tác áp dụng phải kiểm tra khớp hash, chưa hết hạn, chưa xử lý trước đó (idempotency), nếu vi phạm trả HTTP 409/410. | D-08 |
| **BR-07** | Fact | Mỗi lần gọi LLM hoặc fallback phải ghi 1 bản ghi truy vết vào bảng `ai_traces` (`run_id`, `provider`, `model`, `prompt_version`, `input_hash`, `attempts`, `latency_ms`, `tokens`, `decision`), đã lọc bỏ toàn bộ secret. | harness-ops |

---

## 3. Yêu cầu Chức năng (Functional Requirements — EARS)

- **FR-01** (REQ-01): WHEN người dùng đăng ký hoặc đăng nhập với thông tin hợp lệ, hệ thống phải cấp JWT đã ký và cô lập mọi truy vấn môn học, bài tập, lịch tuần, đề xuất AI theo đúng `user_id` trong token (Origin: BR-01).
- **FR-02** (REQ-02): WHEN người dùng đã xác thực tạo, cập nhật hoặc xóa môn học kèm tên và mã màu hex, hệ thống phải lưu thay đổi vào SQLite và yêu cầu xác nhận trước khi xóa môn học có dữ liệu con (Origin: BR-01).
- **FR-03** (REQ-03): WHEN người dùng tạo bài tập gắn với môn học kèm tiêu đề, hạn nộp, độ ưu tiên và thời lượng ước lượng, hệ thống phải lưu trạng thái mặc định `todo`, cho phép chuyển đổi giữa `todo`, `in_progress`, `done`, và thêm/đánh dấu hoàn thành từng bước nhỏ (Origin: BR-01).
- **FR-04** (REQ-04): WHILE liệt kê bài tập, hệ thống phải tính điểm ưu tiên xác định `priorityScore` và sắp xếp bài tập chưa hoàn thành có mức khẩn cấp cao nhất lên đầu (Origin: BR-03).
- **FR-05** (REQ-05): WHEN người dùng mở trang Tổng quan, hệ thống phải tính và hiển thị tổng số bài tập, số đã hoàn thành, tỷ lệ phần trăm, số bài quá hạn, số bài hạn trong 7 ngày tới, và tiến độ theo từng môn học (Origin: BR-03).
- **FR-06** (REQ-06): WHEN người dùng thêm lịch học cố định hoặc khung giờ rảnh trong tuần, hệ thống phải kiểm tra `start_time < end_time` và từ chối mọi khoảng thời gian giao nhau `[start, end)` trong cùng ngày bằng HTTP 409 (Origin: BR-02).
- **FR-07** (REQ-07): WHEN người dùng yêu cầu AI chia nhỏ bài tập hoặc lập kế hoạch tuần, hệ thống phải kiểm định phản hồi LLM bằng Output Gate (tối đa 2 lần sửa lỗi JSON, từ chối phản hồi bị cắt cụt `length`) và tự động fallback sang bộ lập lịch xác định nếu thiếu key hoặc LLM lỗi (Origin: BR-04, BR-05).
- **FR-08** (REQ-08): WHEN đề xuất AI được tạo thành công, hệ thống phải lưu ở trạng thái `pending_review` kèm `payload_sha256` và `expires_at`, không được ghi vào bảng `subtasks` hay `study_sessions` trước khi người dùng duyệt (Origin: BR-06).
- **FR-09** (REQ-09): IF yêu cầu duyệt đề xuất AI nhắm tới bản ghi quá hạn, đã duyệt/từ chối trước đó, hoặc lệch `payload_sha256`, THEN hệ thống phải từ chối thao tác bằng HTTP 409/410 và giữ nguyên dữ liệu hiện có (Origin: BR-06).
- **FR-10** (REQ-10): WHEN người dùng xem Lịch tuần, hệ thống phải hiển thị lưới thời gian `07:00`–`22:00` từ Thứ 2 đến Chủ nhật gồm lịch học cố định theo màu môn, khung giờ rảnh, phiên tự học đã duyệt và hạn nộp bài tập trong ngày (Origin: BR-02).
- **FR-11** (REQ-11): WHEN người dùng kích hoạt nạp dữ liệu mẫu, hệ thống phải tạo bộ 4 môn học, 6 bài tập, lịch học cố định và khung giờ rảnh trong 1 transaction cho `user_id` hiện tại và chặn ghi đè nếu không có cờ `replaceExisting` (Origin: BR-01).
- **FR-12** (REQ-12): WHEN một lượt gọi AI chia nhỏ hoặc lập kế hoạch tuần kết thúc, hệ thống phải lưu nhật ký truy vết vào `ai_traces` và cung cấp endpoint/giao diện để người dùng xem `run_id`, `model`, `latency_ms`, `tokens`, `decision` và lỗi đã khử secret (Origin: BR-07).

---

## 4. Yêu cầu Phi chức năng (Non-Functional Requirements)

- **NFR-01 (Hiệu năng API xác định):** Thời gian phản hồi `p95 <= 200 ms` đối với toàn bộ endpoint CRUD bài tập, môn học, lịch tuần và thống kê trên SQLite cục bộ.
- **NFR-02 (Giới hạn gọi LLM):** Mỗi lời gọi LLM phải có `timeout <= 12000 ms` và tối đa `2` lần thử sửa lỗi schema (`attempts <= 3`), sau đó fallback xác định trong `< 50 ms`.
- **NFR-03 (Bảo mật & Cô lập dữ liệu):** Mật khẩu phải băm bằng `bcryptjs` (`cost >= 10`), API trả `HTTP 401` khi thiếu JWT, `HTTP 404` khi truy cập chéo tài khoản, và `0` secret (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `JWT_SECRET`) xuất hiện trong phản hồi HTTP hoặc bảng `ai_traces`.
- **NFR-04 (Độ tin cậy giao diện):** Giao diện phải hiển thị thông báo lỗi bền vững cho tới khi người dùng đóng, hoạt động không tràn ngang trên viewport desktop `1280px` và mobile `375px` với `0` lỗi console.
- **NFR-05 (Chất lượng kiểm thử AI):** Bộ golden eval gồm `>= 5` kịch bản phải đạt `pass@1 >= 80%` trên chế độ fallback và chạy được trên real provider khi có API key.

---

## 5. Kịch bản Kiểm thử Chức năng (Functional Test Cases)

### TC-01: Đăng ký, đăng nhập và cô lập dữ liệu giữa 2 tài khoản
- **Objective:** Xác minh cấp JWT hợp lệ và chặn truy cập dữ liệu của tài khoản khác (REQ-01).
- **Precondition:** Hệ thống khởi tạo DB sạch; chưa đăng nhập.
- **Steps:** 1) Gửi GET `/api/courses` không có token. 2) Đăng ký User A và User B. 3) User A tạo 1 môn học. 4) User B gọi GET `/api/courses` và DELETE môn của User A.
- **Expected Result:** Bước 1 trả HTTP 401; User B thấy 0 môn và nhận HTTP 404 khi xóa môn của User A.

### TC-02: Quản lý môn học và xác nhận xóa dữ liệu con
- **Objective:** Xác minh CRUD môn học và xác nhận trước khi xóa cascade (REQ-02).
- **Precondition:** Người dùng đã đăng nhập.
- **Steps:** 1) Tạo môn "Giải tích 2" với màu `#10b981`. 2) Cập nhật tên/màu. 3) Bấm xóa môn trên UI khi đã có bài tập.
- **Expected Result:** Môn lưu đúng vào SQLite; UI bật hộp thoại xác nhận trước khi xóa.

### TC-03: Vòng đời bài tập và bước nhỏ (subtasks)
- **Objective:** Xác minh luồng tạo, theo dõi, hoàn thành bài tập và bước nhỏ (REQ-03).
- **Precondition:** Có ít nhất 1 môn học.
- **Steps:** 1) Tạo bài tập mới (`todo`). 2) Thêm bước nhỏ và đánh dấu hoàn thành bước nhỏ. 3) Chuyển trạng thái bài tập sang `in_progress` rồi `done`.
- **Expected Result:** Bài tập lưu đúng trạng thái và `completed_at` được gán khi chuyển sang `done`.

### TC-04: Xếp hạng điểm ưu tiên xác định
- **Objective:** Xác minh bài quá hạn và ưu tiên cao có điểm cao hơn bài tương lai, bài xong điểm 0 (REQ-04).
- **Precondition:** Có tập bài tập quá hạn, hạn hôm nay, hạn tương lai và đã xong.
- **Steps:** Gọi `computePriorityScore` và GET `/api/assignments`.
- **Expected Result:** Bài quá hạn đứng đầu (`score > 120`), bài đã xong đứng cuối (`score = 0`).

### TC-05: Thống kê tiến độ Tổng quan
- **Objective:** Xác minh số liệu tổng hợp và theo từng môn học (REQ-05).
- **Precondition:** Tài khoản có bài tập ở nhiều trạng thái khác nhau.
- **Steps:** Gọi GET `/api/assignments/stats` và mở tab Tổng quan.
- **Expected Result:** Trả đúng `total`, `done`, `overdue`, `dueThisWeek`, `completionRate` và `byCourse`.

### TC-06: Chặn trùng giờ lịch cố định và khung giờ rảnh
- **Objective:** Xác minh từ chối khoảng giao nhau `[start, end)` (REQ-06).
- **Precondition:** Đã có lịch cố định Thứ 2 `07:30`–`09:30`.
- **Steps:** 1) Gửi POST `/api/schedules/fixed` Thứ 2 `08:30`–`10:30`. 2) Gửi POST `/api/schedules/availability` Thứ 2 `07:00`–`08:00`. 3) Thêm giờ rảnh `19:00`–`21:00` rồi thêm tiếp `20:00`–`22:00`.
- **Expected Result:** Cả 3 ca trùng giờ trả HTTP 409 kèm tên lịch/khung giờ xung đột.

### TC-07: Output Gate sửa lỗi tối đa 2 lần, chặn cắt cụt và fallback
- **Objective:** Xác minh 5 bước Output Gate và cơ chế fallback (REQ-07).
- **Precondition:** Mock LLM trả JSON hỏng hoặc `finish_reason = "length"`.
- **Steps:** 1) Mock LLM hỏng 2 lần rồi đúng ở lần 3 (`attempts = 3`). 2) Mock LLM trả `finish_reason = "length"`. 3) Không cấu hình API key.
- **Expected Result:** Lần 1 pass sau 2 lần sửa; lần 2 bị từ chối và fallback sang thuật toán xác định; không lưu dữ liệu lỗi.

### TC-08: Đề xuất AI không tự ghi dữ liệu khi chưa duyệt
- **Objective:** Xác minh HITL lưu trạng thái `pending_review` trước khi áp dụng (REQ-08).
- **Precondition:** Có bài tập chưa xong và khung giờ rảnh.
- **Steps:** 1) Gọi POST `/api/ai/breakdown`. 2) Kiểm tra danh sách `subtasks` của bài tập trước khi duyệt.
- **Expected Result:** Đề xuất ở trạng thái `pending_review`; số lượng `subtasks` trước khi duyệt bằng `0`.

### TC-09: Fail-closed khi lệch hash, quá hạn hoặc duyệt lại
- **Objective:** Xác minh bảo vệ toàn vẹn và idempotency của HITL (REQ-09).
- **Precondition:** Có 1 đề xuất AI ở trạng thái `pending_review`.
- **Steps:** 1) Gửi approve với `payloadSha256` sai. 2) Duyệt hợp lệ rồi gửi approve lần 2. 3) Chỉnh `expires_at` về quá khứ rồi gửi approve.
- **Expected Result:** Bước 1 và 2 trả HTTP 409; bước 3 trả HTTP 410; không phát sinh bản ghi trùng.

### TC-10: Hiển thị Lịch tuần Time-Grid và luồng duyệt trên UI
- **Objective:** Xác minh lịch tuần `07:00`–`22:00` và nút duyệt kế hoạch AI (REQ-10).
- **Precondition:** Đã nạp dữ liệu mẫu và chạy browser ở kích thước desktop và `375px`.
- **Steps:** Mở tab Lịch tuần, bấm "AI Lập kế hoạch tuần", duyệt trên modal.
- **Expected Result:** Time-Grid hiển thị lịch cố định theo màu môn, khung giờ rảnh, hạn nộp và các phiên tự học vừa duyệt với 0 lỗi console.

### TC-11: Nạp dữ liệu mẫu an toàn cho tài khoản test
- **Objective:** Xác minh endpoint `/api/demo/seed` và bảo vệ chống nạp trùng (REQ-11).
- **Precondition:** Tài khoản đã đăng nhập.
- **Steps:** 1) Gọi POST `/api/demo/seed` trên tài khoản trống. 2) Gọi lại lần 2 với `replaceExisting: false`. 3) Gọi với `replaceExisting: true`.
- **Expected Result:** Lần 1 tạo 4 môn và 6 bài tập; lần 2 trả HTTP 409; lần 3 thay thế sạch không nhân đôi dữ liệu.

### TC-12: Ghi nhận và hiển thị AI Trace khử secret
- **Objective:** Xác minh mọi lượt gọi AI ghi log vào `ai_traces` và hiển thị qua API/UI (REQ-12).
- **Precondition:** Người dùng đã đăng nhập.
- **Steps:** 1) Gọi `/api/ai/breakdown` và `/api/ai/weekly-plan`. 2) Gọi GET `/api/ai/traces` và mở bảng Nhật ký AI trên giao diện.
- **Expected Result:** Bản ghi có đủ `run_id`, `provider`, `model`, `prompt_version`, `input_hash`, `attempts`, `latency_ms`, `decision`; không chứa API key.

---

## 6. Ma trận Truy vết Yêu cầu (RTM)

| BO | User Story | Requirement | Business Rule | Test Case | Automated Test / Evidence |
|---|---|---|---|---|---|
| BO-01 | US-001 | FR-01 | BR-01 | TC-01 | `api-e2e.test.ts` (`@spec REQ-01`) |
| BO-01 | US-002 | FR-02 | BR-01 | TC-02 | `api-e2e.test.ts` (`@spec REQ-02`) |
| BO-01 | US-003 | FR-03 | BR-01 | TC-03 | `api-e2e.test.ts` (`@spec REQ-03`) |
| BO-01 | US-004 | FR-04 | BR-03 | TC-04 | `planner.test.ts` (`@spec REQ-04`) |
| BO-01 | US-004 | FR-05 | BR-03 | TC-05 | `planner.test.ts` (`@spec REQ-05`) |
| BO-01 | US-005 | FR-06 | BR-02 | TC-06 | `api-e2e.test.ts` (`@spec REQ-06`) |
| BO-02 | US-006 | FR-07 | BR-04, BR-05 | TC-07 | `planner.test.ts` (`@spec REQ-07`) |
| BO-02 | US-006 | FR-08 | BR-06 | TC-08 | `api-e2e.test.ts` (`@spec REQ-08`) |
| BO-02 | US-006 | FR-09 | BR-06 | TC-09 | `api-e2e.test.ts` (`@spec REQ-09`) |
| BO-01 | US-005 | FR-10 | BR-02 | TC-10 | `delivery-report.md` (Time-Grid flow) |
| BO-01 | US-007 | FR-11 | BR-01 | TC-11 | `api-e2e.test.ts` (`@spec REQ-11`) |
| BO-02 | US-008 | FR-12 | BR-07 | TC-12 | `api-e2e.test.ts` (`@spec REQ-12`) |
| BO-01 | US-001..05 | NFR-01 | BR-01 | TC-01, TC-05 | `planner.test.ts` + benchmark |
| BO-02 | US-006 | NFR-02 | BR-05 | TC-07 | `output-gate.test.ts` (`@spec REQ-07`) |
| BO-01 | US-001, US-008 | NFR-03 | BR-01, BR-07 | TC-01, TC-12 | `api-e2e.test.ts` (`@spec REQ-01`, `REQ-12`) |
| BO-01 | US-005..08 | NFR-04 | BR-02 | TC-10 | `delivery-report.md` (desktop + 375px) |
| BO-02 | US-006 | NFR-05 | BR-05 | TC-07 | `server/eval/run-eval.ts` |
