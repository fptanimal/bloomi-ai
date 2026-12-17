# Bloomi

Ứng dụng hỗ trợ tự học cho học sinh (chọn việc ưu tiên mỗi ngày, Pomodoro, vườn lúa, phân tích học tập, mức độ trì hoãn) kèm trợ lý AI gợi ý cách làm.

## Cấu trúc thư mục

- `index.html`: Giao diện web Bloomi tự chạy độc lập (Firebase Auth/Firestore, Pomodoro, Vườn lúa, Phân tích học tập, Quản trị viên, và Trợ lý AI gỡ kẹt + hỏi tiếp).
- `src/worker.js`, `src/prompt.js`: Cloudflare Worker API (`GET /health`, `POST /help`) hỗ trợ **Gemini** và **Claude (Anthropic)** với xác thực Firebase token và giới hạn lượt dùng mỗi ngày.
- `schema.sql`, `wrangler.toml`: Cấu hình Cloudflare Worker và cơ sở dữ liệu D1.
- `test/check.mjs`: Bộ kiểm thử (`node test/check.mjs`).

## Triển khai Trợ lý AI (Cloudflare Workers — giữ API key bí mật)

> Không bao giờ dán API key AI vào `index.html`. API key chỉ nạp bằng `wrangler secret put` lên Cloudflare.

1. Đăng nhập Cloudflare và tạo D1 database:
   ```bash
   npx wrangler login
   npx wrangler d1 create bloomi-ai
   ```
   Copy `database_id` vừa tạo vào `wrangler.toml`, sau đó tạo bảng:
   ```bash
   npx wrangler d1 execute bloomi-ai --remote --file=schema.sql
   ```
2. Nạp **1 trong 2** loại API key (hệ thống tự nhận diện, ưu tiên Gemini nếu có cả hai):
   - **Gemini (miễn phí tại Google AI Studio):**
     ```bash
     npx wrangler secret put GEMINI_API_KEY
     ```
   - **Hoặc Claude (Anthropic):**
     ```bash
     npx wrangler secret put ANTHROPIC_API_KEY
     ```
3. Deploy Worker:
   ```bash
   npx wrangler deploy
   ```
4. Nối giao diện với Worker:
   - Để dùng thử nhanh: mở trang `#admin` → mục **Trợ lý AI (Cloudflare Worker)** → dán link `https://bloomi-ai.<tai-khoan>.workers.dev` → bấm **Lưu link thử nghiệm**.
   - Để bật cho mọi học sinh: dán link Worker đó vào hằng số `AI_WORKER_URL` trong `index.html` rồi commit/push lại lên GitHub.

## Kiểm thử cục bộ

```bash
node test/check.mjs
```
