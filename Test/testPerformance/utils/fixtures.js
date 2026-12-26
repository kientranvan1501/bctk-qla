// "test" dùng chung: gắn bộ đo, giả lập mạng, làm mờ dữ liệu cá nhân và ghi kết quả cho bộ tạo báo cáo.
import { test as goc, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_FILE, GOC } from './env.js';
import { giaLapMang } from '../config/network.js';
import { ganBoDo } from './metrics-collector.js';

export { expect };

// Chạy cả bộ mất vài giờ nên phiên cũ hơn 20 phút thì đăng nhập lại trước khi đo
const PHIEN_TOI_DA = 20 * 60_000;

const LAM_MO = '.ant-modal .ant-table-tbody td:nth-child(n+3){filter:blur(4px)}';

export const test = goc.extend({
  storageState: async ({}, use) => {
    if (!fs.existsSync(AUTH_FILE) || Date.now() - fs.statSync(AUTH_FILE).mtimeMs > PHIEN_TOI_DA) {
      execFileSync(process.execPath, [path.join(GOC, 'utils/dang-nhap.js')], { stdio: 'pipe', timeout: 240_000 });
    }
    await use(AUTH_FILE);
  },

  page: async ({ page }, use) => {
    await ganBoDo(page);
    await giaLapMang(page);
    await use(page);
  },

  // ghi({ phan, ten, nhan, chiSo, nguong }): chụp ảnh, lưu kết quả, đánh trượt nếu vượt ngưỡng
  ghi: async ({ page }, use, testInfo) => {
    await use(async ({ phan, ten, nhan, chiSo = {}, nguong = {}, loi = null }) => {
      await page.addStyleTag({ content: LAM_MO }).catch(() => {});
      const anh = await page.screenshot().catch(() => null);
      const vuot = Object.entries(nguong).filter(([k, max]) => chiSo[k] == null || chiSo[k] > max).map(([k]) => k);
      const banGhi = { phan, ten, nhan, luc: new Date().toISOString(), ...chiSo, nguong, vuot: loi ? [] : vuot, loi };
      await testInfo.attach('ket-qua-do', { body: JSON.stringify(banGhi), contentType: 'application/json' });
      if (anh) await testInfo.attach(`anh:${ten}`, { body: anh, contentType: 'image/png' });
      if (loi) return;
      for (const k of vuot) expect.soft(chiSo[k] ?? Infinity, `${nhan}: ${k} vượt ngưỡng`).toBeLessThanOrEqual(nguong[k]);
    });
  },
});

// Đo một bước; bước hỏng vẫn được ghi vào báo cáo rồi mới báo lỗi
export async function doVaGhi(ghi, thongTin, doBuoc) {
  let chiSo;
  try {
    chiSo = await doBuoc();
  } catch (e) {
    await ghi({ ...thongTin, loi: e.message.split('\n')[0] });
    throw e;
  }
  await ghi({ ...thongTin, chiSo });
  return chiSo;
}
