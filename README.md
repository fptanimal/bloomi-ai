# Bloomi

Ứng dụng hỗ trợ tự học cho học sinh (chọn việc ưu tiên mỗi ngày, Pomodoro, vườn lúa, phân tích học tập, mức độ trì hoãn) tích hợp Trợ lý Gemini AI gợi ý cách làm.

## Cấu trúc thư mục

- `index.html`: Toàn bộ giao diện web Bloomi tự chạy độc lập (Firebase Auth/Firestore, Pomodoro, Vườn lúa, Phân tích học tập, Quản trị viên, và Trợ lý Gemini AI gọi trực tiếp từ trình duyệt).

## Cách sử dụng & bật Trợ lý Gemini AI

1. Mở trực tiếp `index.html` trên trình duyệt hoặc bật **GitHub Pages** từ nhánh `main` (thư mục gốc `/`).
2. Lấy **Gemini API Key** miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey).
3. Dán API key vào ứng dụng (không dán trực tiếp key vào code GitHub để tránh bị Google thu hồi tự động):
   - **Cho Quản trị viên (`#admin`):** Đăng nhập tài khoản Admin → cuộn xuống mục **Trợ lý AI (Gemini API Key)** → dán key và bấm **Lưu API Key** để lưu trên máy và đồng bộ qua Firebase cho học sinh đã đăng nhập.
   - **Cho từng học sinh / khách:** Bấm **Bị kẹt** ở một bài tập → **Cài đặt Gemini API Key** để lưu key riêng trên trình duyệt.
4. *(Khuyến nghị bảo mật)* Trong **Google Cloud Console**, giới hạn **HTTP referrers** của Gemini API key chỉ cho phép `https://fptanimal.github.io/*`.
5. *(Để đồng bộ key cho mọi học sinh đã đăng nhập)* Thêm mục `bloomi_meta/ai` vào **Firestore Rules** (đã có sẵn trong mẫu Rules của trang Admin):
   ```
   match /bloomi_meta/ai {
     allow read: if request.auth != null;
     allow write: if isAdmin();
   }
   ```
