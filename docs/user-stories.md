# User Stories — StudyFlow

> Validate: `node "C:/Users/xuan sinh/.gemini/config/skills/user-stories/scripts/validate-user-stories.mjs" docs/user-stories.md --strict --require-req --require-ready`

### US-001: Đăng ký và đăng nhập tài khoản học tập riêng tư
**Là một** Học sinh, **tôi muốn** tạo tài khoản và đăng nhập bằng email/mật khẩu, **để** dữ liệu bài tập và lịch học của tôi được tách biệt hoàn toàn với người học khác (`REQ-01`).

- **AC-1 (Happy path):** Cho rằng tôi đang ở màn hình Đăng ký với email chưa tồn tại và mật khẩu `>= 6` ký tự, Khi tôi gửi biểu mẫu đăng ký, Thì hệ thống trả về `HTTP 201` kèm JWT token và chuyển vào trang Tổng quan của riêng tôi.
- **AC-2 (Negative / Auth):** Cho rằng tôi chưa đăng nhập hoặc dùng token của Học sinh B, Khi tôi truy vấn hoặc xóa môn học của Học sinh A, Thì hệ thống từ chối với `HTTP 401` (nếu thiếu token) hoặc `HTTP 404` (nếu khác tài khoản).

### US-002: Quản lý môn học theo mã màu
**Là một** Học sinh, **tôi muốn** thêm, sửa màu và xóa các môn đang theo học, **để** phân biệt trực quan bài tập và lịch học từng môn (`REQ-02`).

- **AC-1 (Happy path):** Cho rằng tôi đã đăng nhập, Khi tôi tạo môn "Giải tích 2" với mã màu hex `#10b981`, Thì môn học được lưu trong danh sách và xuất hiện trong bộ chọn khi tạo bài tập hoặc lịch học.
- **AC-2 (Negative / Destructive):** Cho rằng tôi bấm nút xóa một môn học đã có bài tập, Khi hộp thoại xác nhận xuất hiện và tôi chọn hủy, Thì môn học cùng toàn bộ bài tập liên quan vẫn được giữ nguyên (`0` bản ghi bị xóa).

### US-003: Tạo, theo dõi và hoàn thành bài tập cùng bước nhỏ
**Là một** Học sinh, **tôi muốn** ghi nhận bài tập kèm hạn nộp, độ ưu tiên và các bước nhỏ cần làm, **để** theo dõi tiến độ từ lúc bắt đầu đến khi hoàn tất (`REQ-03`).

- **AC-1 (Happy path):** Cho rằng tôi có ít nhất 1 môn học, Khi tôi tạo bài tập mới với hạn nộp và thời lượng ước lượng `>= 10` phút, Thì bài tập được lưu ở trạng thái `todo` và cho phép tôi đánh dấu hoàn thành từng bước nhỏ cũng như chuyển sang `in_progress` hoặc `done`.
- **AC-2 (Negative / Validation):** Cho rằng tôi gửi yêu cầu tạo bài tập với môn học không tồn tại hoặc định dạng ngày sai `YYYY-MM-DD`, Khi backend kiểm tra dữ liệu đầu vào, Thì hệ thống trả `HTTP 400` hoặc `HTTP 404` và hiển thị thông báo lỗi bền vững trên màn hình.

### US-004: Xem điểm ưu tiên và thống kê tiến độ tuần
**Là một** Học sinh, **tôi muốn** nhìn thấy bài tập được sắp theo mức độ khẩn cấp và biểu đồ tỷ lệ hoàn thành, **để** biết ngay việc nào cần xử lý trước trong tuần (`REQ-04`, `REQ-05`).

- **AC-1 (Happy path):** Cho rằng tài khoản có bài tập quá hạn, bài hạn hôm nay và bài đã hoàn thành, Khi tôi mở Tổng quan hoặc Danh sách bài tập, Thì bài quá hạn đứng đầu danh sách với `priorityScore > 120`, bài đã xong có điểm `0` và thống kê hiển thị đúng số liệu theo từng môn.
- **AC-2 (Empty state):** Cho rằng tài khoản mới tạo chưa có bài tập nào (`0` bài), Khi tôi mở trang Tổng quan, Thì tỷ lệ hoàn thành hiển thị `0%` không chia cho zero và giao diện hiển thị banner gợi ý nạp dữ liệu mẫu.

### US-005: Thiết lập lịch học cố định và khung giờ rảnh không trùng lặp
**Là một** Học sinh, **tôi muốn** khai báo lịch học cố định trên trường và khung giờ rảnh trong tuần trên lưới thời gian `07:00`–`22:00`, **để** quan sát toàn cảnh tuần học mà không bị chồng chéo giờ (`REQ-06`, `REQ-10`).

- **AC-1 (Happy path):** Cho rằng tôi ở tab Lịch tuần, Khi tôi thêm lịch học cố định Thứ 2 `07:30`–`09:30` gắn với môn học và khung giờ rảnh `19:00`–`21:30`, Thì lịch tuần hiển thị khối lịch cố định theo màu môn và vùng giờ rảnh nét đứt ở đúng tọa độ giờ.
- **AC-2 (Negative / Conflict):** Cho rằng Thứ 2 đã có lịch cố định `07:30`–`09:30`, Khi tôi cố thêm lịch cố định `08:30`–`10:30` hoặc khung giờ rảnh `07:00`–`08:00` vào Thứ 2, Thì hệ thống trả `HTTP 409` kèm tên lịch xung đột và hiển thị lỗi rõ ràng trên UI.

### US-006: Dùng AI chia nhỏ bài tập và lập kế hoạch tuần có duyệt trước khi áp dụng
**Là một** Học sinh, **tôi muốn** AI đề xuất các bước làm bài hoặc sắp phiên tự học vào khung giờ rảnh để tôi kiểm tra, chọn lọc và duyệt, **để** kế hoạch phù hợp thực tế mà không bị AI tự ý sửa dữ liệu (`REQ-07`, `REQ-08`, `REQ-09`).

- **AC-1 (Happy path):** Cho rằng tôi bấm "AI Chia nhỏ" hoặc "AI Lập kế hoạch tuần", Khi AI hoàn tất đề xuất, Thì đề xuất lưu ở trạng thái `pending_review` kèm `payload_sha256`, mở hộp thoại cho phép tôi bỏ chọn từng mục và bấm "Duyệt & Áp dụng" để ghi các mục đã chọn vào DB.
- **AC-2 (Negative / Fail-closed & Fallback):** Cho rằng đề xuất bị lệch `payload_sha256`, đã quá `24` giờ (`expires_at`), hoặc đã duyệt trước đó, Khi gửi yêu cầu duyệt, Thì hệ thống trả `HTTP 409` hoặc `HTTP 410` và không ghi trùng dữ liệu; đồng thời nếu thiếu API key hoặc LLM lỗi quá `2` lần sửa JSON, hệ thống tự động fallback sang bộ lập lịch xác định.

### US-007: Nạp nhanh dữ liệu mẫu để kiểm thử ứng dụng
**Là một** Học sinh mới trải nghiệm ứng dụng, **tôi muốn** bấm nút "Dữ liệu mẫu" để tạo ngay bộ môn học, bài tập và lịch tuần mẫu, **để** thử nghiệm các tính năng trong `< 5` giây mà không phải nhập tay từ đầu (`REQ-11`).

- **AC-1 (Happy path):** Cho rằng tài khoản đang trống, Khi tôi bấm "Nạp dữ liệu mẫu", Thì hệ thống tạo `4` môn học, `6` bài tập, `6` lịch cố định và `8` khung giờ rảnh trong 1 transaction SQLite.
- **AC-2 (Negative / Guard):** Cho rằng tài khoản đã có sẵn dữ liệu, Khi gọi `/api/demo/seed` với `replaceExisting = false`, Thì hệ thống trả `HTTP 409` và UI yêu cầu xác nhận trước khi thay thế dữ liệu cũ.

### US-008: Theo dõi nhật ký thực thi AI (Traces)
**Là một** Học sinh muốn kiểm soát trợ lý AI, **tôi muốn** xem lại lịch sử mỗi lần gọi AI gồm model, độ trễ, số lần sửa lỗi và quyết định của Output Gate, **để** biết AI vừa chạy bằng LLM thật hay chế độ dự phòng và chẩn đoán khi có lỗi (`REQ-12`).

- **AC-1 (Happy path):** Cho rằng tôi vừa chạy "AI Chia nhỏ" hoặc "AI Lập kế hoạch tuần", Khi tôi mở bảng Nhật ký AI (`GET /api/ai/traces`), Thì hệ thống hiển thị bản ghi mới nhất kèm `run_id`, `provider`, `model`, `latency_ms`, `attempts`, và `decision` (`ESCALATE_HUMAN` hoặc `FALLBACK`).
- **AC-2 (Negative / Security):** Cho rằng lời gọi LLM thất bại do lỗi mạng hoặc cấu hình key, Khi xem bản ghi trace qua API hoặc UI, Thì thông điệp lỗi được hiển thị ngắn gọn và chứa `0` ký tự API key hay token bí mật.
