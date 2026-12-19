/* Điền 2 giá trị lấy từ Supabase > Project Settings > API.
   Để trống thì web chạy bản MVP: dữ liệu lưu trên trình duyệt của máy đang dùng. */
window.APP_CONFIG = {
  SUPABASE_URL: 'https://qglyuupdnwlxbzhsstda.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_6O7TscjrBGG5OCnOcbtosw_BzwuhZD7',
  // Giáo viên gõ tên đăng nhập không có @ thì web tự thêm đuôi này (vd: thu -> thu@lich.app)
  LOGIN_DOMAIN: 'lich.app',

  // Bản MVP (chưa nối Supabase): tài khoản giáo viên cố định. Đổi ở đây nếu muốn.
  MVP_USER: 'giaovien',
  MVP_PASS: '123456'
};
