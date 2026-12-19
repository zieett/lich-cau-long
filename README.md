# Lịch dạy cầu lông: hướng dẫn

## Bản MVP (hiện tại)
- Đăng nhập giáo viên: tài khoản `giaovien`, mật khẩu `123456` (đổi trong `js/config.js`).
- Dữ liệu lưu trên trình duyệt của máy đang dùng. Vào **Cài đặt › Sao lưu dữ liệu** thường xuyên.
- Học viên bấm "Vào xem lịch với tư cách học viên". Ở bản MVP, học viên chỉ thấy lịch nếu dùng chung máy/trình duyệt với giáo viên. Muốn học viên xem từ điện thoại của họ thì cần chuyển sang bản online.

## Chuyển sang bản online (Supabase) sau này
1. Tạo project trên supabase.com (region Singapore).
2. SQL Editor › New query › dán toàn bộ `supabase/schema.sql` › Run.
3. Authentication › Users › Add user: email `giaovien@lich.app` (hoặc email thật), đặt mật khẩu, tick Auto confirm.
4. Authentication › Sign In / Providers: tắt "Allow new users to sign up".
5. Project Settings › API: copy Project URL và anon public key vào `js/config.js`.
6. Nhập dữ liệu từ file sao lưu MVP (Claude sẽ làm bước này).

## Cấu trúc
- `index.html`, `css/app.css`: giao diện
- `js/app.js`: màn hình và thao tác
- `js/store.js`: lưu dữ liệu (MVP: trình duyệt; online: Supabase). Chỉ cần đổi config, code giao diện giữ nguyên.
- `js/recur.js`: tính lịch lặp lại
- `supabase/schema.sql`: cơ sở dữ liệu và phân quyền (học viên chỉ đọc được giờ, tên lớp, sân)
