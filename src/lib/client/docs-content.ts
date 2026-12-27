import { Locale } from "@/lib/client/i18n";

export interface DocsSectionMeta {
  id: string;
  label: string;
  badge: string;
}

export interface DocsStepItem {
  number: string;
  title: string;
  description: string;
  codeLabel?: string;
  code?: string;
}

export interface DocsFeatureItem {
  title: string;
  summary: string;
  bullets: string[];
}

export interface DocsParamRow {
  name: string;
  defaultValue: string;
  range: string;
  recommendation: string;
}

export interface DocsTroubleshootingItem {
  code: string;
  title: string;
  cause: string;
  fix: string;
}

export interface DocsContentBundle {
  pageTitle: string;
  pageBadge: string;
  pageSubtitle: string;
  searchPlaceholder: string;
  tocHeading: string;
  copyLabel: string;
  copiedLabel: string;
  noSearchResults: string;
  clearSearchLabel: string;
  sections: DocsSectionMeta[];
  quickStart: {
    heading: string;
    intro: string;
    steps: DocsStepItem[];
    tipTitle: string;
    tipBody: string;
  };
  botSetup: {
    heading: string;
    intro: string;
    steps: string[];
    permissionsHeading: string;
    permissions: string[];
    channelIdHeading: string;
    channelIdSteps: string[];
    securityWarningTitle: string;
    securityWarningBody: string;
  };
  features: {
    heading: string;
    intro: string;
    items: DocsFeatureItem[];
  };
  reference: {
    heading: string;
    intro: string;
    columns: {
      param: string;
      defaultVal: string;
      range: string;
      advice: string;
    };
    rows: DocsParamRow[];
  };
  troubleshooting: {
    heading: string;
    intro: string;
    causeLabel: string;
    fixLabel: string;
    items: DocsTroubleshootingItem[];
  };
}

export const DOCS_CONTENT: Record<Locale, DocsContentBundle> = {
  vi: {
    pageTitle: "Hướng dẫn sử dụng",
    pageBadge: "Tài liệu chính thức",
    pageSubtitle:
      "Tất cả những gì bạn cần để thiết lập Discord Bot, tải hàng nghìn ảnh an toàn và tối ưu tốc độ trên máy tính cá nhân.",
    searchPlaceholder: "Tìm nhanh trong tài liệu (vd: 429, token, batch, uploaded)...",
    tocHeading: "Trên trang này",
    copyLabel: "Sao chép",
    copiedLabel: "Đã chép",
    noSearchResults: "Không tìm thấy mục hướng dẫn nào khớp với từ khóa của bạn.",
    clearSearchLabel: "Xóa bộ lọc tìm kiếm",
    sections: [
      { id: "quick-start", label: "1. Bắt đầu nhanh (3 bước)", badge: "Tutorial" },
      { id: "bot-setup", label: "2. Thiết lập Discord Bot & Quyền", badge: "How-To" },
      { id: "features", label: "3. Hướng dẫn từng tính năng", badge: "Guide" },
      { id: "reference", label: "4. Bảng tham số cấu hình", badge: "Reference" },
      { id: "troubleshooting", label: "5. Xử lý lỗi & Bảo mật (FAQ)", badge: "FAQ" },
    ],
    quickStart: {
      heading: "1. Bắt đầu nhanh trong 3 bước",
      intro:
        "Discord Bulk Image Uploader chạy hoàn toàn nội bộ trên 127.0.0.1. Bạn có thể thử nghiệm ngay bằng chế độ Dry-Run mà không cần gửi ảnh thật.",
      steps: [
        {
          number: "01",
          title: "Cài đặt Discord Bot Token ngay trong ứng dụng",
          description:
            "Nhấp biểu tượng chìa khóa (🔑) ở thanh trên cùng hoặc mở Side Panel Cài đặt (⚙️) → Cài đặt / Đổi Token → dán Bot Token từ Discord Developer Portal và nhấn Xác minh & Lưu Token. Token được lưu an toàn trong thư mục dữ liệu ứng dụng trên máy bạn.",
        },
        {
          number: "02",
          title: "Chọn thư mục ảnh & Kênh Discord đích",
          description:
            "Chọn thư mục ảnh ở mục 1 (nhấn Duyệt máy... hoặc dán đường dẫn rồi bấm Quét) → Chọn Server / Danh mục / Kênh ở mục 2 (hoặc dán Channel ID thủ công rồi bấm Kiểm tra).",
        },
        {
          number: "03",
          title: "Chạy thử Dry-Run trong Cài đặt rồi Upload thật",
          description:
            "Mở Cài đặt (⚙️) → bật Chế độ Dry-Run để chạy thử 1 lượt xác nhận thứ tự batch an toàn → tắt Dry-Run để gửi ảnh thật lên Discord. Mọi cài đặt ngôn ngữ, giao diện, Server/Danh mục, kích thước cửa sổ và tham số batch đều được ghi nhớ tự động.",
        },
      ],
      tipTitle: "Mẹo tiết kiệm thời gian cho thư viện 8.000+ ảnh",
      tipBody:
        "Hãy bật sẵn tùy chọn Tự chuyển ảnh đã gửi vào thư mục uploaded/. Nếu bạn cần dừng giữa chừng hoặc mất mạng, lần chạy tiếp theo sẽ chỉ quét những ảnh chưa gửi mà không bao giờ gửi trùng lên Discord.",
    },
    botSetup: {
      heading: "2. Thiết lập Discord Bot & Cấp quyền tối thiểu",
      intro:
        "Để công cụ có thể đọc danh sách kênh và gửi ảnh trực tiếp qua Discord REST API v10, bạn chỉ cần tạo một Bot miễn phí trên Discord Developer Portal.",
      steps: [
        "Truy cập discord.com/developers/applications và nhấn New Application để đặt tên ứng dụng (ví dụ: Bulk Image Uploader).",
        "Vào mục Bot ở cột trái → nhấn Reset Token (hoặc Copy Token) để lấy Bot Token, sau đó dán vào phần Cài đặt / Đổi Token trong ứng dụng và nhấn Xác minh & Lưu Token.",
        "Vào mục OAuth2 → URL Generator → tích chọn scope bot, sau đó tích 5 quyền tối thiểu bên dưới.",
        "Mở đường link mời (Generated URL) trên trình duyệt và chọn Server Discord bạn muốn tải ảnh vào.",
        "Quay lại Dashboard và nhấn nút biểu tượng Làm mới (Refresh) cạnh trạng thái Bot hoặc mục Kênh Discord đích.",
      ],
      permissionsHeading: "5 quyền tối thiểu cần cấp cho Bot",
      permissions: [
        "View Channels — Để liệt kê danh mục, kênh văn bản và thread đang hoạt động.",
        "Send Messages — Để gửi tin nhắn chứa batch ảnh vào kênh.",
        "Attach Files — Bắt buộc để đính kèm tệp ảnh (.png, .jpg, .jpeg, .gif, .webp).",
        "Send Messages in Threads — Cần thiết nếu bạn muốn upload vào Thread (luồng con).",
        "Read Message History — Giúp Discord xác thực quyền truy cập kênh ổn định.",
      ],
      channelIdHeading: "Cách lấy Channel ID thủ công (khi dùng tab Nhập ID)",
      channelIdSteps: [
        "Trong ứng dụng Discord → User Settings → Advanced → bật Developer Mode.",
        "Nhấp chuột phải vào kênh hoặc thread đích → chọn Copy Channel ID.",
        "Dán vào tab Nhập ID trên Dashboard và nhấn Kiểm tra để xác nhận Bot có quyền gửi vào kênh đó.",
      ],
      securityWarningTitle: "Lưu ý bảo mật quan trọng về Bot Token",
      securityWarningBody:
        "Tuyệt đối không chia sẻ Bot Token, không chụp ảnh màn hình lộ Token và không chia sẻ file bot-token.local trong thư mục dữ liệu ứng dụng. Nếu nghi ngờ Token bị lộ, hãy vào Discord Developer Portal nhấn Reset Token ngay lập tức.",
    },
    features: {
      heading: "3. Hướng dẫn chi tiết từng tính năng",
      intro:
        "Mỗi khu vực trên Dashboard được thiết kế để tối ưu thao tác với thư mục ảnh lớn và giúp bạn kiểm soát tiến trình realtime.",
      items: [
        {
          title: "Thư mục ảnh nguồn & Thư mục gần đây",
          summary:
            "Quét nhanh hàng nghìn ảnh theo thứ tự tự nhiên (img2 đứng trước img10) và quản lý danh sách thư mục đã dùng.",
          bullets: [
            "Nhấn Duyệt máy... để chọn ổ đĩa và thư mục trực quan hoặc dán đường dẫn trực tiếp rồi bấm Quét.",
            "Hệ thống tự động tách riêng ảnh hợp lệ chờ gửi, ảnh vượt quá giới hạn dung lượng (Quá dung lượng) và đếm số ảnh đã có trong uploaded/.",
            "Nhấn dấu × ở góc phải từng chip thư mục gần đây để xóa lẻ, hoặc bấm Xóa tất cả mà không làm mất thư mục đang xem.",
          ],
        },
        {
          title: "Thư viện ảnh linh hoạt (Số ảnh/trang, Mật độ & Phân trang 3 phần)",
          summary:
            "Tùy chỉnh độ gọn của lưới ảnh theo kích thước màn hình và nhảy đến bất kỳ trang nào trong tích tắc.",
          bullets: [
            "Chọn Số ảnh / trang theo bội số chuẩn 12 / 24 / 36 / 48 (mặc định 24) để chia đều hoàn hảo cho mọi màn hình 2, 3, 4 hoặc 6 cột mà không bị lẻ dòng cuối.",
            "Chuyển nhanh mật độ thẻ ảnh giữa Gọn / Chuẩn / Lớn (tự động ghi nhớ vào trình duyệt).",
            "Điều hướng linh hoạt bằng 3 cách: bấm dãy số trang ngang, chọn trực tiếp từ combobox dọc liệt kê mọi trang, hoặc gõ số trang để tự chuyển.",
            "Nhấn vào bất kỳ ảnh nào để mở Lightbox xem cỡ lớn; chuyển tab lọc (Tất cả / Chờ gửi / Đã gửi / Lỗi / Quá dung lượng) sẽ tự quay về Trang 1.",
          ],
        },
        {
          title: "Chọn kênh Discord 3 tầng & Nhập ID độc lập",
          summary:
            "Tránh gửi nhầm kênh nhờ tách riêng hoàn toàn hai chế độ và luôn xác thực kênh trước khi gửi.",
          bullets: [
            "Chế độ Dropdown lọc theo 3 tầng: Server (Guild) → Danh mục (Category) → Kênh / Thread đang hoạt động, kèm nút Làm mới để đồng bộ kênh mới tạo.",
            "Ứng dụng không tự chọn sẵn kênh mặc định để tránh thao tác nhầm.",
            "Chế độ Nhập ID hoạt động độc lập, luôn gọi Discord API kiểm tra kênh tồn tại và là kênh văn bản/thread hợp lệ trước khi cho phép Upload.",
          ],
        },
        {
          title: "Điều khiển Upload, Xem trước trực tiếp & Hẹn giờ nguồn",
          summary:
            "An toàn tuyệt đối với Dry-Run, tự xử lý Discord Rate Limit 429 và hỗ trợ chạy qua đêm.",
          bullets: [
            "Bật/tắt chế độ Dry-Run ngay trong Side Panel Cài đặt (⚙️) để mô phỏng toàn bộ quy trình mà không gửi lên Discord và không di chuyển file gốc.",
            "Trong lúc upload, bạn có thể Tạm dừng, Tiếp tục, Dừng hẳn hoặc bấm nút thu gọn phần Xem trước trực tiếp thành 1 thanh nhỏ để tiết kiệm GPU/băng thông.",
            "Nếu có batch thất bại (ví dụ lỗi mạng tạm thời), các batch khác vẫn tiếp tục chạy; sau đó bấm Thử lại các batch lỗi để gửi bổ sung riêng phần lỗi.",
            "Tùy chọn Sau khi hoàn thành upload hỗ trợ Sleep / Hibernate / Shutdown và có thể thay đổi ngay cả khi đang upload; thời gian đếm ngược an toàn (mặc định 60s, tối thiểu 10s) tùy chỉnh được trong Cài đặt (⚙️) kèm nút Hủy ngay.",
          ],
        },
        {
          title: "Nhật ký trực tiếp & Lịch sử chạy (Xem log không cần tải về)",
          summary:
            "Mọi phiên chạy đều được lưu tự động xuống ./logs/ và ./data/history.json.",
          bullets: [
            "Khi bạn tải lại trang (F5) sau khi một phiên đã kết thúc, các thông số tiến độ và Nhật ký trực tiếp sẽ tự động reset về trạng thái Sẵn sàng sạch sẽ (riêng phiên đang chạy hoặc đang tạm dừng vẫn được giữ nguyên).",
            "Chuyển sang tab Lịch sử chạy (phân trang mặc định 5 lịch sử/trang, đổi được 5 / 10 / 20) để tra cứu lại tất cả các phiên trước.",
            "Nhấn Xem log ngay trên từng dòng lịch sử để đọc nhật ký phân màu INFO/SUCCESS/WARN/ERROR kèm bộ lọc tìm kiếm trực tiếp, hoặc bấm .log để tải file về máy.",
          ],
        },
      ],
    },
    reference: {
      heading: "4. Bảng tham số cấu hình (Reference)",
      intro:
        "Các giá trị mặc định đã được tinh chỉnh an toàn cho máy chủ Discord thông thường (giới hạn 10 MB/ảnh và 10 tệp/tin nhắn).",
      columns: {
        param: "Tham số",
        defaultVal: "Mặc định",
        range: "Giới hạn",
        advice: "Khuyến nghị sử dụng",
      },
      rows: [
        {
          name: "Số ảnh / Batch",
          defaultValue: "10",
          range: "1 – 10",
          recommendation:
            "Giữ 10 để tối ưu số tin nhắn ít nhất; giảm còn 4–5 nếu ảnh dung lượng lớn gần 8–10 MB.",
        },
        {
          name: "Nghỉ giữa batch (ms)",
          defaultValue: "4000 ms",
          range: "0 – 600000 ms",
          recommendation:
            "3000–5000 ms là mức an toàn cho thư viện 8.000+ ảnh để hạn chế chạm Discord Rate Limit (429).",
        },
        {
          name: "Chờ retry (ms)",
          defaultValue: "10000 ms",
          range: "0 – 600000 ms",
          recommendation:
            "Thời gian nghỉ trước khi gửi lại khi gặp lỗi mạng tạm thời hoặc lỗi 5xx từ Discord.",
        },
        {
          name: "Số lần retry tối đa",
          defaultValue: "3",
          range: "1 – 10",
          recommendation:
            "3 lần là cân bằng tốt; nếu vượt quá sẽ đưa vào danh sách batch lỗi để bạn thử lại sau.",
        },
        {
          name: "Max / ảnh (MB)",
          defaultValue: "10 MB",
          range: "1 – 100 MB",
          recommendation:
            "Discord miễn phí giới hạn 10 MB/file. Chỉ tăng lên 25–50 MB nếu Server đạt Boost Level 2/3.",
        },
        {
          name: "Max / batch (MB)",
          defaultValue: "100 MB",
          range: "1 – 200 MB",
          recommendation:
            "Mặc định 100 MB (tương ứng tối đa 10 ảnh × 10 MB). Tự động tách nhỏ batch nếu tổng dung lượng vượt giới hạn để tránh lỗi HTTP 413.",
        },
      ],
    },
    troubleshooting: {
      heading: "5. Xử lý lỗi thường gặp & Câu hỏi (FAQ)",
      intro:
        "Tra nhanh nguyên nhân và cách khắc phục các lỗi phổ biến nhất khi upload lên Discord.",
      causeLabel: "Nguyên nhân:",
      fixLabel: "Cách khắc phục:",
      items: [
        {
          code: "HTTP 401",
          title: "Unauthorized — Bot Token không hợp lệ hoặc thiếu Token",
          cause:
            "Chưa cấu hình Bot Token trong ứng dụng, dán dư ký tự thừa hoặc Token đã bị Reset trên Discord Developer Portal.",
          fix: "Mở Cài đặt (⚙️) → Cài đặt / Đổi Token (hoặc bấm biểu tượng chìa khóa 🔑). Nếu đã có token cũ, bấm Xóa Token đã lưu → Xác nhận xóa, sau đó dán Bot Token mới và bấm Xác minh & Lưu Token.",
        },
        {
          code: "HTTP 403",
          title: "Missing Access / Missing Permissions",
          cause:
            "Bot chưa được mời vào Server, chưa được cấp quyền vào kênh riêng tư (Private Channel) hoặc thiếu quyền Attach Files / Send Messages in Threads.",
          fix: "Vào Edit Channel → Permissions trên Discord, thêm Bot vào kênh đó và bật đủ 4 quyền: View Channel, Send Messages, Attach Files, Send Messages in Threads.",
        },
        {
          code: "HTTP 404",
          title: "Unknown Channel — Không tìm thấy kênh",
          cause:
            "Channel ID nhập sai, bị dư khoảng trắng, kênh đã bị xóa hoặc bạn chọn nhầm Voice Channel thay vì Text Channel / Thread.",
          fix: "Sao chép lại đúng Channel ID của kênh văn bản hoặc dùng tab Dropdown + nhấn nút Làm mới để chọn trực tiếp.",
        },
        {
          code: "413 / 40005",
          title: "Request Entity Too Large — Vượt giới hạn dung lượng Discord",
          cause:
            "Một ảnh vượt giới hạn 10 MB của Discord (hoặc tổng payload cả batch vượt giới hạn của Server).",
          fix: "Đặt Max / ảnh = 10 MB (những ảnh lớn hơn sẽ được tự động tách vào mục Quá dung lượng) và giảm Max / batch xuống 15–20 MB hoặc giảm Số ảnh / Batch xuống 5.",
        },
        {
          code: "HTTP 429",
          title: "You are being rate limited",
          cause:
            "Gửi ảnh quá nhanh vượt ngưỡng tốc độ cho phép của Discord trên kênh đó.",
          fix: "Công cụ đã tự đọc header Retry-After và tự chờ rồi gửi tiếp. Để mượt hơn với hàng nghìn ảnh, hãy tăng Nghỉ giữa batch lên 4000–6000 ms.",
        },
        {
          code: "LOCALHOST",
          title: "Bảo mật & Phạm vi hoạt động của ứng dụng",
          cause:
            "Ứng dụng truy cập trực tiếp thư mục ảnh trên máy tính của bạn nên được khóa an toàn ở tầng mạng.",
          fix: "Server chỉ lắng nghe trên 127.0.0.1, kiểm tra Host header mọi API request và chặn mọi truy vấn đường dẫn (Path Traversal) ra ngoài thư mục bạn đã chọn.",
        },
      ],
    },
  },
  en: {
    pageTitle: "Documentation",
    pageBadge: "Official Guide",
    pageSubtitle:
      "Everything you need to configure your Discord Bot, bulk-upload thousands of images safely, and troubleshoot common API issues.",
    searchPlaceholder: "Quick filter docs (e.g., 429, token, batch, uploaded)...",
    tocHeading: "On this page",
    copyLabel: "Copy",
    copiedLabel: "Copied",
    noSearchResults: "No documentation sections match your search query.",
    clearSearchLabel: "Clear search filter",
    sections: [
      { id: "quick-start", label: "1. Quick Start (3 Steps)", badge: "Tutorial" },
      { id: "bot-setup", label: "2. Discord Bot & Permissions", badge: "How-To" },
      { id: "features", label: "3. Feature Walkthroughs", badge: "Guide" },
      { id: "reference", label: "4. Configuration Reference", badge: "Reference" },
      { id: "troubleshooting", label: "5. Troubleshooting & FAQ", badge: "FAQ" },
    ],
    quickStart: {
      heading: "1. Quick Start in 3 Steps",
      intro:
        "Discord Bulk Image Uploader runs strictly locally on 127.0.0.1. You can safely test your entire folder using Dry-Run before sending real messages.",
      steps: [
        {
          number: "01",
          title: "Configure your Discord Bot Token inside the app",
          description:
            "Click the key icon (🔑) in the top bar or open Settings (⚙️) → Configure / Change Token → paste your Bot Token from Discord Developer Portal and click Verify & Save Token. It is stored locally in your app data folder.",
        },
        {
          number: "02",
          title: "Choose Image Folder & Target Discord Channel",
          description:
            "Pick your source folder in Step 1 (Browse... or paste a path and click Scan) → Select Server / Category / Channel in Step 2 (or paste a Channel ID and click Verify).",
        },
        {
          number: "03",
          title: "Verify with Dry-Run in Settings, Then Upload Live",
          description:
            "Open Settings (⚙️) → enable Dry-Run Mode to simulate batch order safely → disable Dry-Run to upload live to Discord. Language, theme, Server/Category, window bounds, gallery, and batch settings are all remembered automatically.",
        },
      ],
      tipTitle: "Pro tip for 8,000+ image libraries",
      tipBody:
        "Keep Auto-move uploaded images to uploaded/ enabled. If you stop midway or lose internet, your next run scans only remaining images with zero duplicates.",
    },
    botSetup: {
      heading: "2. Discord Bot Setup & Minimal Permissions",
      intro:
        "To list channels and upload image batches directly through Discord REST API v10, create a free Bot in the Discord Developer Portal.",
      steps: [
        "Go to discord.com/developers/applications and click New Application (e.g., Bulk Image Uploader).",
        "Open the Bot tab on the left → click Reset Token (or Copy Token), then paste it into Settings (⚙️) → Configure / Change Token inside the app and click Verify & Save Token.",
        "Open OAuth2 → URL Generator → select the bot scope, then check the 5 minimal permissions listed below.",
        "Open the generated invite URL in your browser and add the bot to your target Discord Server.",
        "Return to the Dashboard and click the Refresh icon next to the Bot status pill or in the Target Channel panel.",
      ],
      permissionsHeading: "5 Minimal Bot Permissions Required",
      permissions: [
        "View Channels — Lists categories, text channels, and active threads.",
        "Send Messages — Posts messages carrying image attachments.",
        "Attach Files — Required to upload image files (.png, .jpg, .jpeg, .gif, .webp).",
        "Send Messages in Threads — Required when uploading into active threads.",
        "Read Message History — Ensures smooth channel permission validation.",
      ],
      channelIdHeading: "How to Copy a Channel ID (for Manual Channel ID Tab)",
      channelIdSteps: [
        "In Discord → User Settings → Advanced → turn on Developer Mode.",
        "Right-click the target text channel or thread → select Copy Channel ID.",
        "Paste it into the Channel ID tab on the Dashboard and click Verify to confirm bot access.",
      ],
      securityWarningTitle: "Important Bot Token Security Reminder",
      securityWarningBody:
        "Never share your Bot Token, post screenshots revealing it, or share the bot-token.local file from your app data folder. If your token is ever exposed, immediately click Reset Token in the Discord Developer Portal.",
    },
    features: {
      heading: "3. Feature Walkthroughs",
      intro:
        "Every dashboard panel is designed for smooth control over large local image folders with real-time observability.",
      items: [
        {
          title: "Source Folder Scanner & Recent Folders",
          summary:
            "Fast natural-sorted scanning (img2 before img10) for 8,000+ files with persistent recent-folder shortcuts.",
          bullets: [
            "Click Browse... to navigate Windows drives visually, or paste any path and click Scan.",
            "Automatically separates valid pending images, oversized images exceeding your MB limit, and existing files inside uploaded/.",
            "Remove individual recent folders with the × button or click Clear all without disrupting the currently scanned gallery.",
          ],
        },
        {
          title: "Configurable Image Gallery (Per-Page, Density & 3-Part Pagination)",
          summary:
            "Keep scrolling short by tailoring page size and card density to your screen.",
          bullets: [
            "Pick from grid-aligned presets of 12 / 24 / 36 / 48 images per page (default 24) — clean multiples of 2, 3, 4, and 6 columns with zero awkward trailing orphans.",
            "Switch thumbnail density between Compact / Standard / Large (persisted automatically in localStorage).",
            "Navigate via horizontal page buttons, an all-pages vertical combobox, or a debounced direct page-number input.",
            "Click any image to open the full-resolution Lightbox; switching status tabs always resets cleanly to Page 1.",
          ],
        },
        {
          title: "3-Level Discord Channel Picker & Isolated Manual ID",
          summary:
            "Prevents accidental uploads to the wrong channel with strict pre-upload verification.",
          bullets: [
            "Dropdown tab filters by Server (Guild) → Category → Channel / Active Thread, plus a Refresh button to fetch newly created channels.",
            "No channel is pre-selected by default so every target choice is explicit.",
            "Manual Channel ID state stays completely isolated and is always validated via Discord API before any upload begins.",
          ],
        },
        {
          title: "Upload Controls, Collapsible Live Preview & Power Actions",
          summary:
            "Built for unattended bulk runs with automatic HTTP 429 rate-limit handling.",
          bullets: [
            "Toggle Dry-Run Mode inside Settings (⚙️) to simulate batches end-to-end without calling Discord or moving local files.",
            "Pause, Resume, Stop, or collapse the Live Preview into a compact header bar (unmounting thumbnail images to save GPU/bandwidth).",
            "Failed batches never stall remaining images — click Retry failed batches afterward to resend only failures.",
            "Optional Post-Upload Power Action (Sleep / Hibernate / Shutdown) can be changed even while an upload is running, with a configurable safety countdown in Settings (⚙️) (default 60s, min 10s) and an instant Cancel button.",
          ],
        },
        {
          title: "Live Logs & Run History (Inline Log Viewer)",
          summary:
            "Every session is written atomically to ./logs/ and ./data/history.json.",
          bullets: [
            "Reloading the browser (F5) after a completed/stopped run cleanly resets Progress metrics and Live Logs back to Ready, while preserving actively running, paused, or power-countdown sessions.",
            "Browse past sessions in the paginated History tab (default 5 runs/page, switchable to 5 / 10 / 20).",
            "Click View log on any run to inspect color-coded INFO/SUCCESS/WARN/ERROR lines with live filtering right in the browser, or download the raw .log file.",
          ],
        },
      ],
    },
    reference: {
      heading: "4. Configuration Reference",
      intro:
        "Defaults are tuned for standard Discord servers (10 MB per-file limit, up to 10 attachments per message).",
      columns: {
        param: "Parameter",
        defaultVal: "Default",
        range: "Valid Range",
        advice: "Recommended Tuning",
      },
      rows: [
        {
          name: "Images / Batch",
          defaultValue: "10",
          range: "1 – 10",
          recommendation:
            "Use 10 to minimize message count; lower to 4–5 if individual files are near 8–10 MB.",
        },
        {
          name: "Batch Delay (ms)",
          defaultValue: "4000 ms",
          range: "0 – 600000 ms",
          recommendation:
            "3000–5000 ms keeps long 8,000+ image sessions smooth with minimal Discord 429 rate limits.",
        },
        {
          name: "Retry Delay (ms)",
          defaultValue: "10000 ms",
          range: "0 – 600000 ms",
          recommendation:
            "Wait duration before retrying transient network timeouts or Discord 5xx errors.",
        },
        {
          name: "Max Retries",
          defaultValue: "3",
          range: "1 – 10",
          recommendation:
            "3 attempts balances resilience and speed; remaining failures can be retried individually afterward.",
        },
        {
          name: "Max / Image (MB)",
          defaultValue: "10 MB",
          range: "1 – 100 MB",
          recommendation:
            "Standard Discord limit is 10 MB/file. Only raise to 25–50 MB on Boost Level 2/3 servers.",
        },
        {
          name: "Max / Batch (MB)",
          defaultValue: "100 MB",
          range: "1 – 200 MB",
          recommendation:
            "Defaults to 100 MB (up to 10 images × 10 MB). Automatically splits batches whose combined byte size exceeds this cap to prevent HTTP 413.",
        },
      ],
    },
    troubleshooting: {
      heading: "5. Troubleshooting & Security FAQ",
      intro:
        "Quick diagnosis and fixes for the most common Discord API and setup issues.",
      causeLabel: "Cause:",
      fixLabel: "Fix:",
      items: [
        {
          code: "HTTP 401",
          title: "Unauthorized — Invalid or Missing Bot Token",
          cause:
            "No Bot Token has been saved in Settings, extra characters were pasted, or the token was reset in the Discord Developer Portal.",
          fix: "Open Settings (⚙️) → Configure / Change Token (or click the key icon 🔑). If an older token is saved, click Remove saved token → Confirm remove, then paste the new token and click Verify & Save Token.",
        },
        {
          code: "HTTP 403",
          title: "Missing Access / Missing Permissions",
          cause:
            "The bot is not invited to the server, lacks access to a Private Channel, or is missing Attach Files / Send Messages in Threads.",
          fix: "In Discord, open Edit Channel → Permissions, add your bot role/user, and allow View Channel, Send Messages, Attach Files, and Send Messages in Threads.",
        },
        {
          code: "HTTP 404",
          title: "Unknown Channel — Channel Not Found",
          cause:
            "The Channel ID has a typo, the channel was deleted, or it points to a Voice Channel instead of a Text Channel / Thread.",
          fix: "Re-copy the Channel ID of a valid text channel/thread or use the Dropdown tab and click Refresh.",
        },
        {
          code: "413 / 40005",
          title: "Request Entity Too Large",
          cause:
            "An individual image exceeds Discord's 10 MB upload cap or the combined batch payload exceeds the server's request limit.",
          fix: "Keep Max / Image at 10 MB (larger files are automatically isolated as Oversized) and lower Max / Batch to 15–20 MB or Images / Batch to 5.",
        },
        {
          code: "HTTP 429",
          title: "You are being rate limited",
          cause:
            "Requests exceeded Discord's per-channel rate limit bucket.",
          fix: "The engine automatically reads Retry-After headers and pauses before resuming. For multi-thousand runs, set Batch Delay to 4000–6000 ms.",
        },
        {
          code: "LOCALHOST",
          title: "Localhost-Only Security Model",
          cause:
            "Because the app reads local image directories on your computer, network exposure is intentionally blocked.",
          fix: "The server binds strictly to 127.0.0.1, validates Host headers on every API route, and guards all file reads against path traversal.",
        },
      ],
    },
  },
};
