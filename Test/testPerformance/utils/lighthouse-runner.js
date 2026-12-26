// Đo Lighthouse cho dashboard và trang biểu mẫu sau khi đăng nhập.
// node utils/lighthouse-runner.js [dashboard] [1A] [11A] ...   (mặc định: dashboard 1A)
import { chromium } from '@playwright/test';
import lighthouse, { desktopConfig } from 'lighthouse';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { BCTK, GOC, docJson, taiKhoan } from './env.js';
import { LoginPage } from '../pages/login.page.js';
import { mang, tenMang } from '../config/network.js';
import { tenThietBi, thietBi } from '../config/devices.js';

const congTrong = () => new Promise((ok, loi) => {
  const s = net.createServer().once('error', loi).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

const trang = process.argv.slice(2);
const nguong = docJson('config/budgets.json').lighthouse;
const RA = path.join(GOC, 'reports/lighthouse');
const luc = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).replace(' ', '_').replace(/:/g, '-');
const hoSo = fs.mkdtempSync(path.join(os.tmpdir(), 'bctk-lh-'));
const port = await congTrong();
const ctx = await chromium.launchPersistentContext(hoSo, { args: [`--remote-debugging-port=${port}`], locale: 'vi-VN' });

try {
  await new LoginPage(ctx.pages()[0]).dangNhap(taiKhoan());
  const { width, height } = thietBi.viewport;
  const settings = {
    onlyCategories: ['performance'], disableStorageReset: true, // giữ phiên đăng nhập
    formFactor: thietBi.isMobile ? 'mobile' : 'desktop',
    screenEmulation: { mobile: !!thietBi.isMobile, width, height, deviceScaleFactor: thietBi.deviceScaleFactor ?? 1, disabled: false },
    emulatedUserAgent: thietBi.userAgent,
    ...(mang
      ? { throttlingMethod: 'devtools', throttling: { requestLatencyMs: mang.latency, downloadThroughputKbps: mang.down, uploadThroughputKbps: mang.up, cpuSlowdownMultiplier: mang.cpu } }
      : { throttlingMethod: 'provided' }),
  };
  const tong = [];
  for (const t of trang.length ? trang : ['dashboard', '1A']) {
    const url = t === 'dashboard' ? `${BCTK}/dashboard` : `${BCTK}/bieu-mau/${t}`;
    const kq = await lighthouse(url, { port, output: 'html', logLevel: 'error' }, { ...desktopConfig, settings: { ...desktopConfig.settings, ...settings } });
    const { lhr } = kq;
    if (lhr.runtimeError) throw new Error(`${t}: ${lhr.runtimeError.message}`);
    if (new URL(lhr.finalDisplayedUrl).pathname !== new URL(url).pathname) throw new Error(`${t}: bị chuyển sang ${lhr.finalDisplayedUrl}, có thể mất phiên đăng nhập`);
    const so = id => lhr.audits[id]?.numericValue ?? null;
    const x = { trang: t, diem: Math.round(lhr.categories.performance.score * 100), lcp: so('largest-contentful-paint'), cls: so('cumulative-layout-shift'), tti: so('interactive'), tbt: so('total-blocking-time') };
    x.vuot = Object.keys(nguong).filter(k => x[k] == null || x[k] > nguong[k]);
    fs.writeFileSync(path.join(RA, `${luc}_${t}_${tenThietBi}_${tenMang}.html`), kq.report);
    tong.push(x);
    console.log(`${t}: ${x.diem} điểm · LCP ${Math.round(x.lcp)} ms · CLS ${x.cls?.toFixed(3)} · TTI ${Math.round(x.tti)} ms · TBT ${Math.round(x.tbt)} ms · ${x.vuot.length ? 'vượt ngưỡng: ' + x.vuot.join(', ') : 'đạt'}`);
  }
  fs.writeFileSync(path.join(RA, `${luc}_tong-hop.json`), JSON.stringify({ thietBi: tenThietBi, mang: tenMang, trang: tong }, null, 1));
  if (tong.some(x => x.vuot.length)) process.exitCode = 1;
} finally {
  await ctx.close();
  fs.rmSync(hoSo, { recursive: true, force: true, maxRetries: 5 });
}
