import { test as setup } from '@playwright/test';
import { LoginPage } from '../pages/login.page.js';
import { AUTH_FILE, taiKhoan } from '../utils/env.js';

setup('đăng nhập', async ({ page }) => {
  await new LoginPage(page).dangNhap(taiKhoan());
  await page.context().storageState({ path: AUTH_FILE });
});
