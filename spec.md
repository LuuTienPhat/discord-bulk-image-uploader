# Product & Technical Specification (`spec.md`)

## 1. Mục tiêu sản phẩm
Xây dựng ứng dụng web chạy nội bộ trên máy tính cá nhân (**Local Folder Mode**) giúp người dùng tải hàng loạt ảnh (lên tới **8.000+ ảnh**) từ một thư mục trên ổ đĩa lên kênh Discord với giao diện trực quan bằng Tiếng Việt, hỗ trợ theo dõi thời gian thực, tạm dừng/tiếp tục an toàn và kiểm thử chặt chẽ.

## 2. Phạm vi MVP
### Làm trong bản MVP
1. **Local Folder Mode:**
   - Chọn thư mục local bằng ô nhập/dán đường dẫn hoặc **Folder Browser Modal** (duyệt ổ đĩa Windows, breadcrumb, hiển thị số ảnh hợp lệ).
   - Quét ảnh `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` ở cấp gốc thư mục (bỏ qua thư mục con `uploaded/`), đếm ảnh đã chuyển vào `uploaded/`.
   - Tự động di chuyển ảnh đã upload thành công vào `<folder>/uploaded/` (có thể bật/tắt; tự động tránh trùng tên file).
2. **Xác thực Bot & Chọn Kênh Discord:**
   - Đọc `DISCORD_BOT_TOKEN` từ `.env.local` (chỉ ở phía server).
   - Nút kiểm tra kết nối hiển thị tên & avatar Bot.
   - Tách biệt hoàn toàn state giữa 2 tab **Dropdown** (không tự chọn default channel) và **Nhập ID**; Backend `UploadManager.start()` luôn xác minh `getChannel()` (chặn kênh không tồn tại hoặc không phải kênh văn bản/thread) trước khi khởi chạy job.
3. **Upload Engine thông minh & Chống treo:**
   - Điều khiển: **Start / Pause / Resume / Stop / Retry Failed**.
   - Cấu hình: `batchSize` (1–10, mặc định `10`), `uploadDelayMs` (`4000`), `retryDelayMs` (`10000`), `maxRetries` (`3`), `maxFileSizeMb` (`10`), `maxBatchPayloadMb` (`25`), `moveToUploaded` (`true`).
   - Tự động gắn nhãn ảnh `oversized` trước khi gửi và chia batch theo cả số file lẫn tổng MB để tránh lỗi `413` / `40005`.
   - Tôn trọng header `X-RateLimit-Remaining` và `429 retry_after` (tính bằng giây) từ Discord REST v10.
   - Hết số lần retry thì chuyển batch sang danh sách `Failed` và tiếp tục hàng đợi.
4. **Giao diện trực quan (Visual Dashboard):**
   - Tiếng Việt, Dark Mode mặc định lấy cảm hứng Discord + nút chuyển Light/Dark Mode.
   - SSE real-time: Progress Bar tổng, 4 thẻ KPI (Đã gửi / Còn lại / Thất bại / Tốc độ & ETA), đồng hồ chờ Delay/Rate-Limit.
   - **Live Batch Preview:** Hiển thị thumbnail của đúng batch đang gửi cùng badge trạng thái trực tiếp.
   - **Gallery phân trang (48 ảnh/trang) + lazy-load** theo trạng thái (`Tất cả / Chờ gửi / Đã gửi / Lỗi / Quá dung lượng`), tìm kiếm theo tên file và Lightbox phóng to.
   - **Live Activity Log** có màu theo cấp độ + lọc level + tải file `.log` (ghi ra `./logs/`).
   - **Lịch sử chạy (History)** lưu gọn nhẹ trong `./data/history.json` và cấu hình/thư mục gần đây trong `./data/settings.json`.
5. **Chế độ chạy thử an toàn (Dry-Run) & Kiểm thử 4 lớp:**
   - Công tắc **Dry-Run** trên UI (và `DISCORD_MOCK_MODE=true`) mô phỏng gửi Discord mà không spam kênh thật và không di chuyển file gốc.
   - Vitest Unit/Integration Tests + Playwright E2E (`npm.cmd run test:e2e`) + Chrome DevTools verification.

### Không làm ở bản MVP
- Không lưu database nặng (PostgreSQL/SQLite).
- Không triển khai lên server công cộng (ứng dụng khóa cứng trên `127.0.0.1`).
- Không nén/resize lại ảnh gốc làm giảm chất lượng ảnh.
- Không hỗ trợ đa người dùng / đăng nhập tài khoản web.

## 3. Ranh giới an toàn
- **Always:** Bind `127.0.0.1`, chống path traversal cho thumbnail & log download, chạy đủ `typecheck + lint + test`.
- **Ask First:** Thêm package ngoài kế hoạch, đổi format file JSON lưu trữ.
- **Never:** Lộ `DISCORD_BOT_TOKEN` ra client/log/Git, gian lận test, di chuyển ảnh gốc trong chế độ Dry-Run UI.
