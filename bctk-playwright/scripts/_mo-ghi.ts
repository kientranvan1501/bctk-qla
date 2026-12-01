import { chromium, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../src/pages/common/login.page';
import { docTaiKhoanSync, taiKhoanCuaToa } from '../src/utils/tai-khoan';

/**
 * TẠM — mở trình duyệt (cửa sổ to hết màn hình, trang co giãn theo cửa sổ) bằng tài khoản Tòa KV9 Hà Nội
 * để người dùng tự thao tác; ghi mọi thao tác vào GHI_LOG. Đóng cửa sổ để kết thúc.
 * Chạy: npx tsx scripts/_mo-ghi.ts   (URL_MO=<link> để mở thẳng link)
 */
const GHI_LOG = process.env.GHI_LOG ?? path.resolve('ghi-thao-tac.log');
const TOA = process.env.TOA ?? 'Tòa án nhân dân khu vực 9 - Hà Nội';
const ghi = (loai: string, noiDung: unknown) => {
  const t = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  fs.appendFileSync(GHI_LOG, `[${t}] ${loai} ${typeof noiDung === 'string' ? noiDung : JSON.stringify(noiDung)}\n`);
};

// Chạy trong trang: mô tả phần tử bị tác động (chữ, nhãn ô, popup chứa nó…)
const SCRIPT_GHI = () => {
  const w = window as any;
  if (w.__ghiDaGan) return;
  w.__ghiDaGan = true;
  const gon = (s: string | null | undefined, n = 120) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const moTa = (el: Element | null) => {
    if (!el) return {};
    const e = el as HTMLElement;
    const nut = e.closest('button, a, [role=tab], [role=menuitem], .ant-select-item-option, .ant-radio-wrapper, .ant-checkbox-wrapper, li, label') as HTMLElement | null;
    const muc = e.closest('.ant-form-item, .fld') as HTMLElement | null;
    const nhan = muc?.querySelector('.ant-form-item-label, label');
    const popup = e.closest('.ant-modal, .ant-drawer-content') as HTMLElement | null;
    const tieuDePopup = popup?.querySelector('.ant-modal-title, .ant-drawer-title');
    const tab = document.querySelector('[role=tab][aria-selected=true]');
    const khoiCard = e.closest('.ant-card, section, .ant-collapse-item') as HTMLElement | null;
    const tdCard = khoiCard?.querySelector('.ant-card-head-title, .ant-collapse-header, h1, h2, h3, h4');
    return {
      the: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ((e as any).name ? `[name=${(e as any).name}]` : ''),
      chu: gon(nut?.innerText ?? e.innerText, 80),
      nhanO: gon(nhan?.textContent, 80) || undefined,
      placeholder: e.getAttribute('placeholder') || undefined,
      popup: gon(tieuDePopup?.textContent, 80) || undefined,
      tab: gon(tab?.textContent, 40) || undefined,
      khoi: gon(tdCard?.textContent, 60) || undefined,
    };
  };
  document.addEventListener('click', ev => w.__ghi?.('CLICK', moTa(ev.target as Element)), true);
  document.addEventListener('change', ev => {
    const e = ev.target as HTMLInputElement | HTMLSelectElement;
    let gt: string = (e as any).value;
    if (e instanceof HTMLSelectElement) gt = e.selectedOptions[0]?.text ?? gt;
    if ((e as HTMLInputElement).type === 'checkbox' || (e as HTMLInputElement).type === 'radio') gt = String((e as HTMLInputElement).checked);
    if ((e as HTMLInputElement).type === 'password') gt = '***';
    if ((e as HTMLInputElement).type === 'file') gt = Array.from((e as HTMLInputElement).files ?? []).map(f => f.name).join(', ');
    w.__ghi?.('NHAP', { ...moTa(e), giaTri: gon(gt, 300) });
  }, true);
  document.addEventListener('blur', ev => {
    const e = ev.target as HTMLInputElement;
    if (e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') && e.type !== 'checkbox' && e.type !== 'radio' && e.type !== 'password' && e.value)
      w.__ghi?.('O_CHU', { ...moTa(e), giaTri: gon(e.value, 300) });
  }, true);
  // Thông báo (toast antd) & hộp xác nhận
  new MutationObserver(ms => {
    for (const m of ms)
      for (const n of Array.from(m.addedNodes)) {
        if (!(n instanceof HTMLElement)) continue;
        const tb = n.matches('.ant-message-notice, .ant-notification-notice, .ant-modal-confirm') ? n : n.querySelector('.ant-message-notice, .ant-notification-notice, .ant-modal-confirm');
        if (tb) w.__ghi?.('THONG_BAO', gon((tb as HTMLElement).innerText, 300));
      }
  }).observe(document.documentElement, { childList: true, subtree: true });
};

(async () => {
  fs.appendFileSync(GHI_LOG, `# Ghi thao tác — ${new Date().toLocaleString('vi-VN')}\n`);
  const tk = taiKhoanCuaToa(docTaiKhoanSync(), TOA);
  ghi('TAI_KHOAN', `${tk.taiKhoan} · ${tk.toaAn} · ${tk.ten ?? ''}`);
  const trinhDuyet = await chromium.launch({ headless: false, args: ['--start-maximized'] });
  const ctx = await trinhDuyet.newContext({ viewport: null });
  await ctx.exposeBinding('__ghi', (_src, loai: string, noiDung: unknown) => ghi(loai, noiDung));
  // tsx chèn __name(...) vào hàm → trong trang không có __name, script chết → khai báo bù
  await ctx.addInitScript({ content: `var __name = (f) => f; (${SCRIPT_GHI.toString()})();` });
  const ganTrang = (p: Page) => {
    p.on('framenavigated', f => { if (f === p.mainFrame()) ghi('URL', f.url()); });
    p.on('request', r => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method()) && !/sso|token|log|tracking/i.test(r.url()))
        ghi('API', `${r.method()} ${r.url()} ${(r.postData() ?? '').slice(0, 600)}`);
    });
    p.on('response', async r => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.request().method()) && r.status() >= 400)
        ghi('API_LOI', `${r.status()} ${r.url()} ${(await r.text().catch(() => '')).slice(0, 300)}`);
    });
  };
  ctx.on('page', p => { ghi('TAB', p.url()); ganTrang(p); });
  const page = await ctx.newPage();
  await new LoginPage(page).dangNhap(tk.taiKhoan);
  if (process.env.URL_MO) await page.goto(process.env.URL_MO);
  ghi('SAN_SANG', page.url());
  await new Promise<void>(xong => {
    trinhDuyet.on('disconnected', () => xong());
    const kiem = () => { if (ctx.pages().length === 0) xong(); };
    page.on('close', kiem);
    ctx.on('page', p => p.on('close', kiem));
  });
  ghi('KET_THUC', '');
  await trinhDuyet.close().catch(() => undefined);
})();
