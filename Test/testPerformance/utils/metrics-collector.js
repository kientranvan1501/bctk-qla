// Lấy chỉ số từ trình duyệt: Performance API, LCP, CLS và thời gian của từng thao tác.

// Chạy trước mọi script của trang
export async function ganBoDo(page) {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const m = (window.__perf = { lcp: null, cls: 0, tacDai: 0 });
    let dau = 0, cuoi = 0, phien = 0;
    const xem = (type, f) => { try { new PerformanceObserver(l => l.getEntries().forEach(f)).observe({ type, buffered: true }); } catch { /* trình duyệt không hỗ trợ */ } };
    xem('largest-contentful-paint', e => { m.lcp = e.startTime; });
    // CLS = cụm dịch chuyển lớn nhất: các lần cách nhau dưới 1 giây, cả cụm tối đa 5 giây
    xem('layout-shift', e => {
      if (e.hadRecentInput) return;
      if (e.startTime - cuoi > 1000 || e.startTime - dau > 5000) { dau = e.startTime; phien = 0; }
      cuoi = e.startTime; phien += e.value; m.cls = Math.max(m.cls, phien);
    });
    xem('longtask', e => { m.tacDai += Math.max(0, e.duration - 50); });
  });
}

// Chờ không còn vòng xoay nào đang hiện, rồi chờ trình duyệt vẽ xong 2 khung hình
export async function choHetXoay(page, timeout = 330_000) {
  await page.waitForFunction(() => ![...document.querySelectorAll('.ant-spin-spinning, .ant-skeleton-active, .ag-overlay-loading-wrapper')].some(e => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden';
  }), null, { timeout, polling: 100 });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const tron = v => (v == null ? null : Math.round(v));

// moTrang: hàm mở trang và chờ đến khi dùng được. "sanSang" là thời gian thật người dùng phải chờ.
export async function doTaiTrang(page, moTrang) {
  const t0 = performance.now();
  await moTrang();
  const sanSang = performance.now() - t0;
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const tai = performance.getEntriesByType('resource');
    return {
      ttfb: nav.responseStart,
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      lcp: window.__perf.lcp, cls: window.__perf.cls, tacDai: window.__perf.tacDai,
      soRequest: tai.length + 1,
      taiVe: nav.transferSize + tai.reduce((s, r) => s + r.transferSize, 0),
    };
  });
  return {
    ms: tron(sanSang), ttfb: tron(m.ttfb), fcp: tron(m.fcp), lcp: tron(m.lcp), cls: +m.cls.toFixed(4),
    tacDai: tron(m.tacDai), soRequest: m.soRequest, taiVeKB: tron(m.taiVe / 1024),
  };
}

// thaoTac: hàm bấm và chờ hiện xong, trả về Response của API chính
export async function doThaoTac(thaoTac) {
  const t0 = performance.now();
  const r = await thaoTac();
  const ms = tron(performance.now() - t0);
  const api = r?.request().timing().responseEnd;
  return { ms, apiMs: api > 0 ? tron(api) : null };
}
