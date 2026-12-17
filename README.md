# Bloomi

Ứng dụng hỗ trợ tự học cho học sinh (chọn việc ưu tiên mỗi ngày, Pomodoro, vườn lúa, phân tích học tập, mức độ trì hoãn) tích hợp Trợ lý Gemini AI gợi ý cách làm.

## Cấu trúc thư mục

- `index.html`: Toàn bộ giao diện web Bloomi tự chạy độc lập (Firebase Auth/Firestore, Pomodoro, Vườn lúa, Phân tích học tập, Quản trị viên, và Trợ lý Gemini AI gọi trực tiếp từ trình duyệt bằng model `gemini-3.5-flash-lite`).

## Bật Trợ lý Gemini AI mặc định cho tất cả mọi người

Vì GitHub tự động chặn đẩy API key trực tiếp lên repository công khai, key mặc định được lưu qua **Cloud Firestore (`bloomi_meta/ai`)** để mọi học sinh và khách đều tự động tải về dùng:

1. Trong **Firebase Console → Firestore Database → Rules**, thêm mục sau rồi bấm **Publish** (đã có sẵn trong mẫu Rules trên web):
   ```
   match /bloomi_meta/ai {
     allow read: if true;
     allow write: if isAdmin();
   }
   ```
2. Mở trang Quản trị viên (`#admin`) → mục **Trợ lý AI (Gemini API Key)** → dán Gemini API Key (`AQ...` hoặc `AIza...` từ [Google AI Studio](https://aistudio.google.com/apikey)) → bấm **Lưu API Key**.
3. *(Khuyến nghị bảo mật)* Trong **Google Cloud Console**, giới hạn **HTTP referrers** của Gemini API key chỉ cho phép `https://fptanimal.github.io/*`.
