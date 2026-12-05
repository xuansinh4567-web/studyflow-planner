# Design brief — StudyFlow

## Context
- Domain / users: Học sinh & sinh viên quản lý môn học, bài tập theo độ ưu tiên, lịch tuần và kế hoạch tự học đề xuất bởi AI (`project-profile.json`: preset `P3`, domains `booking` + `lms`).
- What users do most often:
  1. Theo dõi bài tập sắp đến hạn / quá hạn và cập nhật tiến độ bước nhỏ.
  2. Xem lưới lịch tuần `07:00–22:00`, khai báo khung giờ rảnh và duyệt kế hoạch học AI đề xuất.
- Tone: **ấm áp, mạch lạc, học thuật** (*warm, crisp, focused*).

## Metaphor & signature element
- Metaphor: **Sổ tay kế hoạch trên bàn học ấm áp** (*Warm Academic Planner Desk*) — nền giấy kem dịu mắt (`#f7f4ec`), trang thẻ trắng ngà (`#fffdf9`) phân tách bằng đường kẻ mảnh (`#ddd5c6`), mực chính xanh rừng sâu (`#18534f`), và điểm nhấn đất nung (`#b8431e`) cho hạn nộp & kiểm duyệt AI.
- Signature element (the one thing people remember): **Chỉ dấu gáy sổ môn học & lưới giờ kẻ tay** — mỗi bài tập và tiết học gắn dải màu môn ở mép trái như tab đánh dấu trang vở; đề xuất AI xuất hiện với tem kiểm duyệt (`pending_review`) và các bước hiện dần mượt mà thay vì tràn bảng dữ liệu thô.

## References (inspiration, not imitation)
| Reference (DESIGN.md) | Take | Change |
|---|---|---|
| `cal` | Bố cục lịch đặt chỗ thoáng, nhóm điều hướng pill-nav-group rõ ràng, phân tách hành động chính & phụ mạch lạc | Đổi bảng màu đơn sắc đen/trắng sang giấy kem ấm + mực xanh rừng `#18534f`; dùng serif học thuật cho tiêu đề |
| `netlify` | Nền off-white ấm nâng đỡ các stage trắng bo góc lớn, hạn chế drop-shadow nặng, nhãn mono in hoa cho số liệu/mã | Bỏ cyan neon và gradient cầu vồng; dùng điểm nhấn đất nung `#b8431e` tiết chế cho deadline & AI trigger |
| `huggingface` | Nhãn metadata nhỏ gọn dạng mono, bảng phân bổ hairline sạch mắt | Thay nền trắng tinh sang bề mặt giấy ấm `#fffdf9` để giảm mỏi mắt khi học buổi tối |

## Decisions
- Mode: light (`#f7f4ec` canvas, `#fffdf9` surface)
- Density: medium (thoáng ở trang Tổng quan, chặt có trật tự ở Lịch tuần `07:00–22:00`)
- Type: display `"Lora", Georgia, serif` (weight 600) / body `"Be Vietnam Pro", system-ui, sans-serif` / mono `"JetBrains Mono", ui-monospace, monospace` (hỗ trợ đầy đủ dấu tiếng Việt `ă â đ ê ô ơ ư`)
- Shape: radius `sm: 6px`, `md: 10px`, `lg: 16px`, `pill: 999px`; ưu tiên viền mảnh `1px solid var(--color-border)` thay vì đổ bóng dày
- Motion personality: chuyển động dứt khoát, không nảy lố (`fast: 140ms`, `base: 210ms`, `slow: 320ms`, `cubic-bezier(0.2, 0, 0, 1)`), chỉ animate `transform` & `opacity`, có chỉ thị trượt mượt dưới tab và hỗ trợ `prefers-reduced-motion` → xem `ui-motion`

## Anti-goals
- Không dùng gradient tím-xanh SaaS AI đại trà làm màu chủ đạo hoặc nền hero.
- Không nhồi thẻ nổi đổ bóng dày đặc giống mẫu dashboard AI tự sinh.
- Không thêm hiệu ứng bounce/pulse trang trí gây xao nhãng khi học.
