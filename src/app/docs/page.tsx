import type { Metadata } from "next";
import { DocsClient } from "@/components/DocsClient";

export const metadata: Metadata = {
  title: "Hướng dẫn sử dụng — Discord Bulk Image Uploader",
  description:
    "Tài liệu hướng dẫn thiết lập Discord Bot, sử dụng bảng điều khiển upload hàng loạt ảnh và xử lý các lỗi thường gặp.",
};

export default function DocsPage() {
  return <DocsClient />;
}
