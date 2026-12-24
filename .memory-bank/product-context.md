# Product Context

- **Người dùng:** Chủ sở hữu máy Windows có nhu cầu tải hàng loạt ảnh (~8.000 ảnh mỗi thư mục) từ ổ đĩa local lên kênh Discord.
- **Vấn đề cũ:** Script CLI `uploadImage.js` chỉ hiện console log, hardcode bot token, không thể tạm dừng/tiếp tục an toàn và bị treo vòng lặp vô hạn nếu gặp ảnh lỗi hoặc vượt dung lượng Discord.
- **Giải pháp:** Ứng dụng web local (Next.js App Router + Tailwind CSS v4) với giao diện Tiếng Việt, Dark/Light Mode lấy cảm hứng Discord, theo dõi thời gian thực qua SSE, xem trước ảnh batch đang gửi, kiểm soát hàng đợi đầy đủ và chế độ Dry-Run an toàn.
