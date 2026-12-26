// Profile thiết bị. Chọn bằng biến PERF_DEVICE (mặc định: desktop).
// Mọi profile đều chạy trên Chromium vì phần giả lập mạng/CPU dùng Chrome DevTools Protocol.
// iPhone ở đây chỉ giả lập màn hình, cảm ứng và user agent, không phải Safari thật.
import { devices } from '@playwright/test';

const boEngine = ({ defaultBrowserType, ...d }) => d;

export const THIET_BI = {
  desktop: { ...boEngine(devices['Desktop Chrome']), viewport: { width: 1920, height: 1080 } },
  // Cùng cỡ màn hình với các lần đo cũ bằng Test/_auto/perf_ui.mjs
  laptop: { ...boEngine(devices['Desktop Chrome']), viewport: { width: 1600, height: 900 } },
  iphone: boEngine(devices['iPhone 14']),
  pixel: boEngine(devices['Pixel 7']),
};

export const tenThietBi = process.env.PERF_DEVICE || 'desktop';
export const thietBi = THIET_BI[tenThietBi];
if (!thietBi) throw new Error(`PERF_DEVICE="${tenThietBi}" không có. Chọn: ${Object.keys(THIET_BI).join(', ')}`);
