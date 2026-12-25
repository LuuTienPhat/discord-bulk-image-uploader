# Discord Bulk Image Uploader

Ứng dụng desktop Windows (Electron + Next.js 15 + TypeScript + Tailwind CSS v4) chạy cục bộ giúp tải hàng nghìn ảnh từ máy tính lên kênh Discord thông qua Discord REST API v10.

## Tải về & Sử dụng (Windows x64)

Mở mục **[Releases](https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases)** và chọn 1 trong 2 bản (cả hai đều mở cực nhanh ~1.5–2.5 giây và lưu dữ liệu gọn gàng trong `%APPDATA%\Discord Bulk Image Uploader\`):

1. **Bản Cài đặt (`Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-Setup.exe`) — Khuyên dùng:**
   - Cài đặt 1 lần, tự tạo shortcut ngoài Desktop / Start Menu.
   - Hỗ trợ **Auto-Update** tải vi sai (`.blockmap`) trực tiếp trong **Side Panel Cài đặt (⚙️)** với 2 chế độ: **Hỏi trước khi tải** hoặc **Tự động tải ngầm (kiểu Discord / VS Code)**.
2. **Bản Portable (`.zip`) (`Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-portable.zip`) — Không cần cài đặt:**
   - Giải nén 1 lần duy nhất ra một thư mục và chạy trực tiếp `Discord Bulk Image Uploader.exe` (không mất thời gian giải nén lại mỗi lần mở).

### Cấu hình Discord Bot Token (Zero-Config)
- Nhấp biểu tượng **chìa khóa (🔑)** cạnh trạng thái Bot hoặc mở **Side Panel Cài đặt (⚙️)** → dán Discord Bot Token → **Xác minh & Lưu Token** (lưu cục bộ tại `%APPDATA%\Discord Bulk Image Uploader\data\bot-token.local`).
- *(Tuỳ chọn)* Vẫn hỗ trợ đọc file `.env.local` với `DISCORD_BOT_TOKEN=...`.

## Tính năng chính

- **Quét thư mục lớn (8.000+ ảnh):** Sắp xếp tự nhiên (`img2` trước `img10`), duyệt ổ đĩa Windows trực quan, xóa từng thư mục gần đây (`×`) hoặc xóa tất cả.
- **Thư viện ảnh linh hoạt:** Chọn `12 / 24 / 36 / 48` ảnh/trang (mặc định `24`), chọn mật độ thẻ ảnh (`Gọn / Chuẩn / Lớn`), phân trang 3 phần (ngang + combobox dọc + nhập số trang), lọc trạng thái, tìm kiếm, Lightbox.
- **Chọn kênh Discord an toàn:** Phân cấp 3 tầng `Server → Danh mục → Kênh / Active Thread` kèm nút Làm mới, tách biệt hoàn toàn với tab Nhập Channel ID thủ công, luôn xác thực kênh trước khi upload.
- **Động cơ Upload bền bỉ:** Chế độ **Dry-Run** an toàn, tự xử lý Discord Rate Limit `429 Retry-After`, Tạm dừng / Tiếp tục / Dừng hẳn / Thử lại riêng batch lỗi, tự chuyển ảnh đã gửi sang `uploaded/`, Xem trước trực tiếp có thể thu gọn.
- **Hành động nguồn sau upload:** Hẹn giờ `Sleep` / `Hibernate` / `Shutdown` kèm đếm ngược an toàn 60 giây có nút Hủy ngay.
- **Nhật ký & Lịch sử chạy:** Tự reset thông số khi reload sau phiên đã xong, phân trang lịch sử chạy kèm hộp thoại **Xem log trực tiếp** phân màu và nút tải `.log`.
- **Side Panel Tài liệu & Side Panel Cài đặt (⚙️):** Mở trượt mượt mà kèm làm mờ nền, hỗ trợ song ngữ **VI / EN** và **Dark / Light Mode**.

## Phát hành bản mới tự động qua GitHub Actions (CI/CD)

1. Vào tab **Releases** → **Draft a new release** → tạo tag mới (VD: `v1.0.0`, `v1.1.0`) → nhấn **Publish release**.
2. Workflow `.github/workflows/release.yml` tự động chạy trên `windows-latest`:
   - Kiểm tra `typecheck`, `lint`, `vitest`.
   - Build Next.js standalone tối ưu dung lượng (cắt `locales/` thừa, bỏ `@img`/`sharp`/`typescript`, nén `maximum`).
   - Đóng gói song song **`Setup.exe` + `.blockmap` + `latest.yml`** (cho Auto-Update) và **`portable.zip`**.
   - Chạy **smoke-test thực tế** ngay trên binary vừa build rồi tự đính kèm toàn bộ tài sản + `SHA256SUMS.txt` lên trang Release.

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

# 5. Đóng gói NSIS Setup.exe + Portable .zip trên Windows
npm.cmd run electron:pack:win
```

---

© 2026 Phat Luu. All rights reserved.
