# Discord Bulk Image Uploader

Ứng dụng desktop (Electron + Next.js 15 + TypeScript + Tailwind CSS v4) chạy cục bộ giúp tải hàng nghìn ảnh từ máy tính lên kênh Discord thông qua Discord REST API v10.

## Chạy nhanh bằng file Portable `.exe` (Không cần cài đặt)

1. Mở mục **Releases** trên GitHub và tải file `Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-portable.exe`.
2. Nhấp đúp để chạy trực tiếp — **không cần cài đặt**, không cần cài Node.js.
3. Cấu hình Discord Bot Token theo một trong hai cách:
   - **Cách 1 (Khuyên dùng):** Nhấn biểu tượng chìa khóa (🔑) trên thanh Header ngay trong ứng dụng, dán Bot Token và nhấn **Xác minh & Lưu Token**.
   - **Cách 2:** Tạo file `.env.local` nằm cùng thư mục với file `.exe` với nội dung `DISCORD_BOT_TOKEN=your_token_here`.
4. Toàn bộ dữ liệu cài đặt (`data/`) và nhật ký (`logs/`) được tự động lưu ngay cạnh file `.exe` (hoặc `%APPDATA%` nếu thư mục chứa `.exe` chỉ cho phép đọc).

## Tính năng chính

- **Quét thư mục lớn (8.000+ ảnh):** Sắp xếp tự nhiên (`img2` trước `img10`), duyệt ổ đĩa Windows trực quan, xóa từng thư mục gần đây (`×`) hoặc xóa tất cả.
- **Thư viện ảnh linh hoạt:** Chọn `12 / 24 / 36 / 48` ảnh/trang (mặc định `24`), chọn mật độ thẻ ảnh (`Gọn / Chuẩn / Lớn`), phân trang 3 phần (ngang + combobox dọc + nhập số trang), lọc trạng thái, tìm kiếm, Lightbox.
- **Chọn kênh Discord an toàn:** Phân cấp 3 tầng `Server → Danh mục → Kênh / Active Thread` kèm nút Làm mới, tách biệt hoàn toàn với tab Nhập Channel ID thủ công, luôn xác thực kênh trước khi upload.
- **Động cơ Upload bền bỉ:** Chế độ **Dry-Run** an toàn, tự động xử lý Discord Rate Limit `429 Retry-After`, Tạm dừng / Tiếp tục / Dừng hẳn / Thử lại riêng batch lỗi, tự chuyển ảnh đã gửi sang `uploaded/`, Xem trước trực tiếp có thể thu gọn.
- **Hành động nguồn sau upload:** Hẹn giờ `Sleep` / `Hibernate` / `Shutdown` kèm đếm ngược an toàn 60 giây có nút Hủy ngay.
- **Nhật ký & Lịch sử chạy:** Tự reset thông số khi reload sau phiên đã xong, phân trang lịch sử chạy kèm hộp thoại **Xem log trực tiếp** phân màu và nút tải `.log`.
- **Song ngữ VI / EN, Dark / Light Mode & Trang Tài liệu (`/docs`)** tích hợp sẵn.

## Phát hành bản `.exe` tự động qua GitHub Actions (CI/CD)

1. Trên GitHub, vào tab **Releases** → **Draft a new release**.
2. Tạo tag mới dạng `v1.0.0` (hoặc `v1.1.0`, ...) → đặt tiêu đề → nhấn **Publish release**.
3. Workflow `.github/workflows/release.yml` sẽ tự động chạy trên `windows-latest`:
   - Kiểm tra `typecheck`, `lint` và toàn bộ bộ test `vitest`.
   - Build Next.js standalone và đóng gói **Windows x64 Portable `.exe`**.
   - Tự động đính kèm file `.exe` và `SHA256SUMS.txt` vào chính bản Release vừa tạo để tải về.

## Phát triển cục bộ (Local Development)

```powershell
# 1. Cài dependencies
npm.cmd install

# 2. Sao chép .env.example -> .env.local và dán DISCORD_BOT_TOKEN
Copy-Item .env.example .env.local

# 3. Chạy bản web dev trên http://127.0.0.1:3000
npm.cmd run dev

# 4. Kiểm thử đầy đủ
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:e2e

# 5. Đóng gói file Portable .exe ngay trên máy Windows
npm.cmd run electron:pack:win
```

---

© 2026 Phat Luu. All rights reserved.
