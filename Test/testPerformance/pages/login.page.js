import { LOGIN_URL } from '../utils/env.js';

export class LoginPage {
  constructor(page) {
    this.page = page;
    this.user = page.locator('#username');
    this.pass = page.locator('#password');
    this.nutDangNhap = page.locator('button[type=submit]');
  }

  async dangNhap({ user, pass }) {
    await this.page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await this.user.waitFor({ timeout: 60_000 });
    await this.page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
    await this.user.fill(user);
    await this.pass.fill(pass);
    await this.nutDangNhap.click({ noWaitAfter: true });
    await this.page.waitForURL(u => !/\/sso\/login/.test(u.pathname), { timeout: 90_000, waitUntil: 'commit' });
    await this.page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
  }
}
