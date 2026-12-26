import { defineConfig } from '@playwright/test';
import { thietBi } from './config/devices.js';

export default defineConfig({
  testDir: './tests',
  // Chạy lần lượt từng test: chạy song song thì các lượt đo tranh máy và máy chủ, số đo sai
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 15 * 60_000,
  outputDir: process.env.PERF_TRACES || './reports/traces',
  reporter: [['list'], ['./utils/report-generator.js']],
  use: { ...thietBi, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', actionTimeout: 30_000 },
  projects: [
    // Không ghi trace khi đăng nhập vì trace chứa mật khẩu
    { name: 'setup', testMatch: /auth\.setup\.js/, use: { trace: 'off' } },
    {
      name: 'perf',
      testMatch: /\.perf\.js$/,
      dependencies: ['setup'],
      // Giữ trace và ảnh khi test lỗi hoặc vượt ngưỡng
      use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
    },
  ],
});
