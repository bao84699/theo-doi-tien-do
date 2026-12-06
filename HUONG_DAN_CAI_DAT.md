# Hướng dẫn Cài đặt & Triển khai — Quản lý Nhật ký Dự án Nhóm 5

Ứng dụng gồm 2 phần tách biệt hoàn toàn:
- **Frontend (HTML/CSS/JavaScript thuần):** `index.html`, `styles.css`, thư mục `js/` (sử dụng `Chart.js` và `docx.js`). Không lưu cứng danh sách Passcode thật ở mã nguồn.
- **Backend (`Code.gs`):** Google Apps Script kết nối trực tiếp với file Google Sheets gồm 3 tab cố định: `Users`, `NhatKy_Mentee`, `DanhGia_Mentor`.

---

## Bước 1 — Tạo Google Sheets & Cài đặt `Code.gs`

1. Truy cập [sheets.new](https://sheets.new) để tạo bảng tính mới (ví dụ: `Nhom5_NhatKy_DuAn`).
2. Trên thanh menu, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa mã mặc định, mở file [`Code.gs`](./Code.gs), sao chép toàn bộ nội dung dán vào trình soạn thảo Apps Script và nhấn **Ctrl + S**.
4. Chọn hàm **`setupDatabase`** trên thanh công cụ và bấm **Run (Chạy)** (cấp quyền cho script nếu Google hỏi):
   - Hệ thống sẽ tự động tạo đủ **3 tab**: `Users`, `NhatKy_Mentee`, `DanhGia_Mentor`.
   - Tab `Users` sẽ tự điền sẵn 5 thành viên (**Nguyễn Văn Bảo**, **Lê Việt Hoàng**, **Nguyễn Chí Thanh**, **Bùi Đăng Khôi**, **Trương Trọng Hoàng Tú**) kèm 5 mã **Passcode 6 chữ số ngẫu nhiên** (định dạng Text `@` để giữ nguyên số `0` ở đầu).
5. Mở lại Google Sheet → tab **`Users`** để xem hoặc đổi lại Passcode 6 số theo ý bạn rồi gửi riêng từng mã cho các Mentee.

---

## Bước 2 — Triển khai Google Apps Script thành Web App

1. Trong trình soạn thảo Apps Script, bấm **Triển khai (Deploy)** → **Triển khai mới (New deployment)**.
2. Bấm biểu tượng bánh răng ⚙ bên cạnh *Chọn loại* → chọn **Ứng dụng web (Web app)**:
   - **Thực thi dưới dạng (Execute as):** `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)` *(bắt buộc để Mentee và Mentor gọi API từ trình duyệt không bị chặn)*
3. Bấm **Triển khai (Deploy)** → sao chép **URL ứng dụng web** (`https://script.google.com/macros/s/AKfycb.../exec`).

---

## Bước 3 — Gắn URL Backend vào Frontend (chọn 1 trong 3 cách)

- **Cách A (Gắn cố định trước khi đẩy lên GitHub Pages / Vercel):**
  Mở [`js/config.js`](./js/config.js), dán URL vào biến `DEFAULT_APPS_SCRIPT_URL`:
  ```js
  var DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycb.../exec';
  ```
- **Cách B (Dán ngay trên giao diện web):**
  Bấm nút **Chế độ Demo** (hoặc biểu tượng bánh răng trên thanh dock) → dán URL Web App → bấm **Kiểm tra kết nối** → bấm **Lưu cấu hình**.
- **Cách C (Gửi link kèm tham số cho Mentee):**
  ```text
  https://<ten-mien-cua-ban>/?api=<URL_WEB_APP>
  ```
  Trang web tự lưu URL vào trình duyệt người mở và ẩn tham số khỏi thanh địa chỉ.

---

## Bảo mật Passcode
Passcode chỉ nằm trong tab `Users` của Google Sheet. Mã nguồn web không chứa bất kỳ Passcode nào; mọi lần đăng nhập đều được đối chiếu qua Apps Script.

