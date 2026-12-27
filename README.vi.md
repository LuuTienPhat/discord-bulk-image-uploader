<div align="center">
  <img src="./src/app/icon.svg" width="84" height="84" alt="Logo Discord Bulk Image Uploader" />
  <h1>Discord Bulk Image Uploader</h1>
  <p><strong>Ứng dụng desktop Windows chạy cục bộ giúp tải hàng nghìn ảnh từ máy tính lên kênh Discord an toàn — theo dõi tiến độ realtime, tự xử lý giới hạn tốc độ (429) và không cần cấu hình phức tạp.</strong></p>

  <p>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases/latest">
      <img src="https://img.shields.io/github/v/release/LuuTienPhat/discord-bulk-image-uploader?color=5865F2&style=flat-square&label=Phi%C3%AAn%20b%E1%BA%A3n" alt="Phiên bản mới nhất" />
    </a>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/LuuTienPhat/discord-bulk-image-uploader/ci.yml?style=flat-square&label=CI" alt="Trạng thái CI" />
    </a>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/LuuTienPhat/discord-bulk-image-uploader/release.yml?style=flat-square&label=Windows%20Build" alt="Release Build" />
    </a>
    <img src="https://img.shields.io/badge/N%E1%BB%81n%20t%E1%BA%A3ng-Windows%20x64-0078D6?style=flat-square&logo=windows" alt="Windows x64" />
    <img src="https://img.shields.io/badge/C%C3%B4ng%20ngh%E1%BB%87-Electron%20%7C%20Next.js%2015%20%7C%20TypeScript-111827?style=flat-square" alt="Tech Stack" />
  </p>

  <p>
    <a href="#-t%E1%BA%A3i-v%E1%BB%81--c%C3%A0i-%C4%91%E1%BA%B7t"><strong>Tải về</strong></a> ·
    <a href="#-t%C3%ADnh-n%C4%83ng-n%E1%BB%95i-b%E1%BA%ADt">Tính năng</a> ·
    <a href="#-b%E1%BA%AFt-%C4%91%E1%BA%A7u-nhanh-3-b%C6%B0%E1%BB%9Bc">Bắt đầu nhanh</a> ·
    <a href="#%EF%B8%8F-b%E1%BA%A3ng-tham-s%E1%BB%91-c%E1%BA%A5u-h%C3%ACnh">Tham số</a> ·
    <a href="#-ph%C3%A1t-tri%E1%BB%83n-c%E1%BB%A5c-b%E1%BB%99">Phát triển</a>
  </p>

  <p>
    <a href="./README.md">English</a> | <strong>Tiếng Việt</strong>
  </p>
</div>

<br />

<p align="center">
  <img src="./docs/images/dashboard-dark-vi.png" alt="Giao diện Discord Bulk Image Uploader (Dark Mode)" width="100%" />
</p>

---

## ✨ Tính năng nổi bật

- **Tối ưu cho thư viện 8.000+ ảnh:** Quét nhanh theo thứ tự tự nhiên (`img2` đứng trước `img10`), duyệt ổ đĩa Windows trực quan, xóa lẻ (`×`) hoặc xóa toàn bộ thư mục gần đây, tự tách riêng ảnh quá dung lượng và hiển thị thumbnail tức thì.
- **Thư viện ảnh linh hoạt:** Chọn `12 / 24 / 36 / 48` ảnh/trang (mặc định `24`), chuyển nhanh mật độ `Gọn / Chuẩn / Lớn`, phân trang 3 phần (dãy số ngang, combobox dọc liệt kê mọi trang, ô nhập số trang tự chuyển), lọc theo trạng thái, tìm theo tên file và xem cỡ lớn bằng Lightbox.
- **Động cơ Upload Discord REST API v10 bền bỉ:** Tự động đọc `HTTP 429 Retry-After` và chủ động giãn cách theo `X-RateLimit-Remaining`, hỗ trợ Tạm dừng / Tiếp tục / Dừng hẳn, bấm 1 nút để **Thử lại các batch lỗi**, tự chuyển ảnh đã gửi vào `uploaded/` tránh gửi trùng, và khung **Xem trước trực tiếp** có thể thu gọn thành 1 thanh nhỏ.
- **Chọn kênh Discord 3 tầng an toàn:** Lọc trực quan `Server (Guild) → Danh mục (Category) → Kênh / Active Thread` kèm nút Làm mới. Tự động nhớ Server & Danh mục lần dùng trước nhưng luôn để Kênh chưa chọn để tránh gửi nhầm; tách biệt hoàn toàn với tab Nhập Channel ID thủ công có kiểm tra trước khi gửi.
- **Hành động nguồn sau upload (đổi được ngay khi đang chạy):** Hẹn giờ `Sleep`, `Hibernate` hoặc `Tắt máy (Shutdown)` khi hoàn tất upload — **cho phép chọn hoặc đổi ngay trong lúc đang upload**, kèm đếm ngược an toàn tùy chỉnh được trong Cài đặt (mặc định `60s`, tối thiểu `10s`) và nút **Hủy ngay**.
- **Side Panel Tài liệu & Cài đặt (nền làm mờ):** Bảng Tài liệu tích hợp sẵn tìm kiếm highlight vàng, lọc mục con và nút cuộn lên đầu trang; bảng Cài đặt hỗ trợ cập nhật tự động ghi đè im lặng (`Hỏi trước khi tải` hoặc `Tự động tải dưới nền`), nút bật/tắt **Dry-Run**, quản lý Bot Token hoàn toàn trong app (có hỏi xác nhận trước khi xóa), chuyển đổi song ngữ VI/EN, Dark/Light Mode và mở nhanh thư mục `%APPDATA%`.
- **Trải nghiệm Desktop Windows mượt mà:** Tự mở phóng to toàn màn hình tương thích độ phân giải/scaling, ghi nhớ vị trí & kích thước cửa sổ trên cả hệ thống nhiều màn hình, lưu trọn vẹn mọi tùy chọn người dùng trong `%APPDATA%` (không tạo thư mục rác cạnh `.exe`), và tự đồng bộ tiêu đề cửa sổ theo ngôn ngữ đang chọn.

<table>
  <tr>
    <td width="50%">
      <img src="./docs/images/settings-drawer.png" alt="Side Panel Cài đặt" />
      <p align="center"><em>Side Panel Cài đặt — Auto-Update, Dry-Run, Đếm ngược an toàn & Bot Token</em></p>
    </td>
    <td width="50%">
      <img src="./docs/images/docs-search-highlight.png" alt="Side Panel Tài liệu có Highlight tìm kiếm" />
      <p align="center"><em>Side Panel Tài liệu — Highlight từ khóa tìm kiếm & nút cuộn lên đầu trang</em></p>
    </td>
  </tr>
</table>

---

## 📦 Tải về & Cài đặt

Tải phiên bản mới nhất tại **[GitHub Releases](https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases/latest)** (Windows x64). Cả hai bản đều khởi động nhanh ~1.5–2.5 giây và lưu gọn cài đặt, Bot Token, lịch sử & nhật ký trong `%APPDATA%\Discord Bulk Image Uploader\`.

| Phiên bản | Tên tệp | Phù hợp với | Cập nhật tự động |
| :--- | :--- | :--- | :--- |
| **Bản Cài đặt (Khuyên dùng)** | `Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-Setup.exe` | Cài đặt 1-click, tự tạo shortcut Desktop & Start Menu | ✅ Tự tải & ghi đè im lặng trong app |
| **Bản Portable (ZIP)** | `Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-portable.zip` | Không cần cài đặt — giải nén 1 lần rồi chạy `.exe` | Báo có bản mới để tải tay |

> [!NOTE]
> **Lưu ý Windows SmartScreen:** Vì đây là phần mềm mã nguồn mở chưa mua chứng chỉ ký số thương mại, lần đầu mở có thể hiện cảnh báo *"Windows protected your PC"*. Bạn chỉ cần nhấn **More info → Run anyway** (và có thể đối chiếu mã băm với tệp `SHA256SUMS.txt` đi kèm mỗi bản phát hành).

---

## 🚀 Bắt đầu nhanh (3 bước)

### 1. Tạo Discord Bot & mời vào Server
1. Truy cập [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → mục **Bot** → nhấn **Reset Token** và sao chép Bot Token.
2. Vào **OAuth2 → URL Generator**, tích scope `bot` và cấp đủ 5 quyền tối thiểu sau:
   - `View Channels`
   - `Send Messages`
   - `Attach Files`
   - `Send Messages in Threads`
   - `Read Message History`
3. Mở đường link mời vừa tạo để thêm Bot vào Server Discord của bạn.

### 2. Nhập Bot Token ngay trong ứng dụng
- Mở **Discord Bulk Image Uploader**.
- Nhấp biểu tượng **chìa khóa (🔑)** ở thanh trên cùng (hoặc mở **Cài đặt ⚙️ → Cài đặt / Đổi Token**).
- Dán Bot Token rồi nhấn **Xác minh & Lưu Token**. Ứng dụng xác thực trực tiếp với Discord API và lưu cục bộ trong `%APPDATA%\Discord Bulk Image Uploader\data\bot-token.local`.

### 3. Quét thư mục, chạy thử Dry-Run rồi Upload thật
1. Chọn thư mục ảnh tại mục **1. Thư mục ảnh nguồn** (`Duyệt máy...` hoặc dán đường dẫn → **Quét**).
2. Chọn **Server → Danh mục → Kênh / Thread** tại mục **2. Kênh Discord đích** (hoặc chuyển sang tab **Nhập ID** rồi nhấn **Kiểm tra**).
3. *(Tùy chọn)* Mở **Cài đặt (⚙️)** và bật **Chế độ Dry-Run** để chạy mô phỏng an toàn mà không gửi lên Discord hay di chuyển file gốc.
4. Tắt **Dry-Run** và nhấn **Bắt đầu Upload**.

---

## ⚙️ Bảng tham số cấu hình

6 tham số số học nằm gọn trong mục đóng/mở **Cấu hình nâng cao (Batch & Giới hạn)** (mặc định đóng, tự ghi nhớ trạng thái) kèm nút **Khôi phục mặc định**:

| Tham số | Mặc định | Giới hạn | Khuyến nghị sử dụng |
| :--- | :---: | :---: | :--- |
| **Số ảnh / Batch** | `10` | `1 – 10` | Giữ `10` để tối ưu số tin nhắn ít nhất; giảm còn `4–5` nếu ảnh nặng gần 8–10 MB. |
| **Nghỉ giữa batch (ms)** | `4000 ms` | `0 – 600000 ms` | `3000–5000 ms` giúp chạy 8.000+ ảnh ổn định, hạn chế chạm Discord Rate Limit `429`. |
| **Chờ retry (ms)** | `10000 ms` | `0 – 600000 ms` | Thời gian chờ trước khi gửi lại khi gặp lỗi mạng tạm thời hoặc lỗi `5xx` từ Discord. |
| **Số lần retry tối đa** | `3` | `1 – 10` | Mức cân bằng tốt; các batch lỗi kéo dài sẽ được gom riêng để thử lại sau. |
| **Max / ảnh (MB)** | `10 MB` | `1 – 100 MB` | Discord miễn phí giới hạn `10 MB/file`; chỉ tăng `25–50 MB` trên Server Boost Level 2/3. |
| **Max / batch (MB)** | `100 MB` | `1 – 200 MB` | Tự động tách nhỏ batch nếu tổng dung lượng vượt giới hạn để tránh lỗi `HTTP 413`. |
| **Đếm ngược an toàn** *(Cài đặt ⚙️)* | `60 giây` | `10 – 600 giây` | Thời gian chờ kèm nút Hủy trước khi thực thi Sleep / Hibernate / Shutdown sau khi xong. |

---

## 🔒 Bảo mật & Quyền riêng tư

- **Chạy hoàn toàn nội bộ:** Máy chủ Next.js nhúng chỉ lắng nghe trên `127.0.0.1` và kiểm tra `Host` header trên mọi API route.
- **Bảo vệ truy cập tệp cục bộ:** Mọi yêu cầu đọc thumbnail hoặc file `.log` đều kiểm tra đường dẫn chặt chẽ để chống Path Traversal.
- **Token tuyệt đối riêng tư:** Bot Token chỉ lưu cục bộ trong `%APPDATA%`, không bao giờ in ra log, không gửi về giao diện và chỉ truyền thẳng tới `https://discord.com/api/v10`.

---

## 🛠️ Phát triển cục bộ

Yêu cầu **Node.js 22+** trên Windows (PowerShell):

```powershell
# 1. Cài dependencies
npm.cmd install

# 2. Chạy bản web dev tại http://127.0.0.1:3000
npm.cmd run dev

# 3. Chạy đầy đủ kiểm thử (TypeScript, ESLint, Vitest, Playwright E2E)
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:e2e

# 4. Đóng gói bản Windows x64 NSIS Setup.exe + Portable ZIP tối ưu
npm.cmd run electron:pack:win
```

### Phát hành tự động (GitHub Actions)
Khi bạn tạo và xuất bản GitHub Release với tag `vX.Y.Z`, workflow `.github/workflows/release.yml` tự động chạy trên `windows-latest`: kiểm tra chất lượng mã nguồn, build bản Electron + Next.js standalone đã tối ưu dung lượng, chạy smoke-test trực tiếp trên file `.exe`, tạo `SHA256SUMS.txt` và tự đính kèm `Setup.exe`, `.blockmap`, `latest.yml` cùng `portable.zip` lên trang Release.

---

<p align="center">© 2026 Phat Luu. All rights reserved.</p>
