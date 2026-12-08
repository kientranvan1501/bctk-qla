import { Locator } from '@playwright/test';
import { ManHinh } from '../../../base.page';
import { PhienDangNhap } from '../../../common/login.page';

/**
 * Thao tác màn hình DÙNG CHUNG cho nhiều bước của luồng 1B2.
 * Thao tác riêng của bước nào nằm ngay trong file bước đó. Giao diện đổi → chỉ sửa trong thư mục buoc/.
 */

export { batDauBang, dungSo, kyLogicVaDong } from '../../form-1B/buoc/chung';

/** Mở chi tiết hồ sơ BPXLCH (sơ thẩm hoặc tòa trên) theo link và chờ thanh tab vẽ xong */
export async function moHoSo(phien: PhienDangNhap, url: string): Promise<ManHinh> {
  const m = new ManHinh(phien.page);
  // STG: "Quyền của bạn vừa được thay đổi … buộc đăng xuất sau …" hiện đè lên form, che nút → bấm "Để sau" mỗi lần hiện
  await m.page.addLocatorHandler(m.page.getByText('Quyền của bạn vừa được thay đổi'), async () => {
    await m.page.locator('button').filter({ hasText: /^\s*Để sau\s*$/ }).last().click().catch(() => undefined);
  }, { noWaitAfter: true }).catch(() => undefined);
  await phien.vaoCho(url, m.page.locator('[role=tab][id$="-tab-thu-ly"]'));
  await m.choTaiXong(1500);
  return m;
}

/**
 * Điền mọi ô CÒN TRỐNG đang hiện trong `khung` (form antd): ô chọn → mục ngẫu nhiên (hoặc theo `uuTien` theo nhãn),
 * ô ngày → hôm nay, ô số → số ngẫu nhiên, ô chữ / textarea → chữ mẫu. Bỏ qua ô khóa.
 * Dùng cho các form ít ràng buộc (QĐ, đơn) — ô nào cần giá trị cụ thể thì điền trước khi gọi.
 * @returns danh sách "nhãn = giá trị" đã điền
 */
export async function dienOTrong(m: ManHinh, khung: Locator, uuTien: Record<string, string | RegExp | null> = {}): Promise<string[]> {
  const { ngay } = await import('../../../../utils/fake-data');
  const daDien: string[] = [];
  const cacO = await khung.locator('.ant-form-item:visible').all();
  for (const o of cacO) {
    const nhan = ((await o.locator('.ant-form-item-label').first().innerText().catch(() => '')) || '').replace(/[*:]/g, '').trim();
    const theoNhan = Object.entries(uuTien).find(([k]) => nhan.toLowerCase().includes(k.toLowerCase()))?.[1];
    // null = bỏ qua ô này (vd. "Phân loại án đặc biệt": không có mục "Không", để trống)
    if (theoNhan === null) continue;
    const sel = o.locator('.ant-select:not(.ant-select-disabled)').first();
    if (await sel.count()) {
      if (await sel.locator('.ant-select-selection-item').count()) continue;
      const gt = await m.chonTrong(sel, theoNhan).catch(async () => {
        // Không chọn được → đóng dropdown đang mở (bấm lại ô; không Escape vì Escape đóng cả drawer)
        if (await m.page.locator('.ant-select-dropdown:visible').count()) await sel.locator('.ant-select-selector').click().catch(() => undefined);
        return '';
      });
      if (gt) daDien.push(`${nhan} = ${gt}`);
      continue;
    }
    const picker = o.locator('.ant-picker:not(.ant-picker-disabled) input').first();
    if (await picker.count()) {
      if (await picker.inputValue()) continue;
      await picker.click();
      await picker.fill(typeof theoNhan === 'string' ? theoNhan : ngay(0));
      await picker.press('Enter');
      daDien.push(`${nhan} = ngày`);
      continue;
    }
    const chu = o.locator('input:not([disabled]):not([readonly]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea:not([disabled])').first();
    if (await chu.count()) {
      if (!(await chu.isEditable().catch(() => false)) || (await chu.inputValue())) continue;
      const laSo = (await chu.getAttribute('type')) === 'number' || /^(số|tổng số|thời hạn)/i.test(nhan) || (await chu.evaluate(e => !!e.closest('.ant-input-number')));
      const gt = typeof theoNhan === 'string' ? theoNhan : laSo ? String(1 + Math.floor(Math.random() * 900)) : `${nhan || 'Nội dung'} mẫu`;
      await chu.fill(gt);
      daDien.push(`${nhan} = ${gt}`);
    }
  }
  return daDien;
}

/** Dòng trong bảng (antd) của `khung` có chứa `chu` — không chờ, trả locator (đếm bằng .count()) */
export const dongCo = (khung: Locator, chu: string | RegExp) => khung.locator('.ant-table-row').filter({ hasText: chu });

/**
 * Mục có tiêu đề trong tab hồ sơ: hồ sơ vụ án dùng khối gập (antd collapse) → moMuc;
 * hồ sơ giải quyết khiếu nại kiến nghị dùng khối thường (tiêu đề kèm số đếm + nút + bảng) → khối div nhỏ nhất chứa cả ba.
 * Phải gọi sau khi đã mở đúng tab.
 */
export async function moKhoi(m: ManHinh, tieuDe: string, nut: RegExp): Promise<Locator> {
  await m.choTaiXong(1500);
  const mau = new RegExp(`^\s*${tieuDe}`);
  if (await m.page.locator('.ant-collapse-header:visible').filter({ hasText: mau }).count()) return m.moMuc(tieuDe);
  return m.page.locator('main div:visible')
    // tiêu đề kèm số đếm ("Quyết định tố tụng 0") → không neo cuối
    .filter({ has: m.page.getByText(mau) })
    .filter({ has: m.page.locator('button').filter({ hasText: nut }) })
    .filter({ has: m.page.locator('.ant-table') })
    .last();
}
