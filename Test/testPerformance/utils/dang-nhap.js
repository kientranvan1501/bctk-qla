// Đăng nhập và lưu phiên vào .auth/user.json. Chạy ở tiến trình riêng để mật khẩu không lọt vào trace của test.
import { chromium } from '@playwright/test';
import { LoginPage } from '../pages/login.page.js';
import { AUTH_FILE, taiKhoan } from './env.js';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  await new LoginPage(page).dangNhap(taiKhoan());
  await page.context().storageState({ path: AUTH_FILE });
} finally {
  await browser.close();
}
