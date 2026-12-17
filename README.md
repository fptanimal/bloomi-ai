# Bloomi

Ứng dụng hỗ trợ tự học cho học sinh (chọn việc ưu tiên mỗi ngày, Pomodoro, vườn lúa, phân tích học tập, mức độ trì hoãn) kèm trợ lý AI gợi ý cách làm.

## Cấu trúc thư mục

- `index.html`: Giao diện web Bloomi tự chạy độc lập (tích hợp Firebase Auth/Firestore, Pomodoro, Vườn lúa, Phân tích học tập, Mức độ trì hoãn, Quản trị viên).
- `src/worker.js`, `src/prompt.js`: Cloudflare Worker API (`POST /help`) gọi Claude API với xác thực Firebase token và giới hạn lượt dùng mỗi ngày.
- `schema.sql`, `wrangler.toml`: Cấu hình Cloudflare Worker và cơ sở dữ liệu D1.
- `test/check.mjs`: Bộ kiểm thử cho xác thực token và xử lý prompt (`node test/check.mjs`).

## Sử dụng và triển khai

### Giao diện web
- Mở trực tiếp `index.html` trên trình duyệt hoặc bật **GitHub Pages** từ nhánh `main` (thư mục gốc `/`).

### Cloudflare Worker (AI Backend)
1. Tạo D1 database và cập nhật `database_id` trong `wrangler.toml`:
   ```bash
   npx wrangler d1 create bloomi-ai
   npx wrangler d1 execute bloomi-ai --file=schema.sql
   ```
2. Thiết lập API key và triển khai Worker:
   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler deploy
   ```
3. Chạy kiểm thử cục bộ:
   ```bash
   node test/check.mjs
   ```
