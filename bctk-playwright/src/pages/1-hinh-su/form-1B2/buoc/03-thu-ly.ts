import { Locator, expect } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { PhienDangNhap } from '../../../common/login.page';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { ngay } from '../../../../utils/fake-data';
import { dienOTrong, dungSo, moHoSo } from './chung';

/** Đầu trang hồ sơ: "VA26-… • Số thụ lý: 74 • Ngày thụ lý: 30/11/2026" · Khiếu nại kiến nghị: "VVXL26-… Số thụ lý: 05/2026/TLKN-XLCH …" (tự thụ lý khi chuyển giải quyết) */
const MAU_THU_LY = /((?:VA|VVXL)\d{2}-\d+)[\s\S]{0,40}?Số thụ lý:\s*(\S+)[\s\S]{0,40}?Ngày thụ lý:\s*(\d{2}\/\d{2}\/\d{4})/;

/**
 * [Bước 03 và 11] Tab "Thụ lý" → nút "Thụ lý" → popup "Cấp số thụ lý…": (Dùng số nếu có) · Ngày thụ lý hôm nay
 * (trường hợp thụ lý để mặc định) → "Xác nhận thụ lý" → "Lưu thụ lý thành công". Đã thụ lý thì chỉ đọc lại.
 */
export async function thuLy(phien: PhienDangNhap, url: string) {
  const m = await moHoSo(phien, url);
  await m.moTab('thu-ly');
  const dau: Locator = m.page.locator('main').first();
  const nutThuLy = m.nut(m.page.locator('main'), 'Thụ lý');
  await expect(nutThuLy.or(dau.filter({ hasText: MAU_THU_LY })).first()).toBeVisible({ timeout: 30_000 });
  if (await nutThuLy.isVisible()) {
    await nutThuLy.click();
    const popup = m.popup(/Cấp số thụ lý/);
    await popup.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    await dungSo(m, popup);
    await m.ngay(popup, 'Ngày thụ lý', ngay(0));
    // Tòa trên có thêm ô bắt buộc (tổng số bút lục, ngày nhận hồ sơ, số / ngày công văn đề nghị…) → điền ô còn trống
    await dienOTrong(m, popup, { 'ngày': ngay(0), 'phân loại án đặc biệt': null, 'số thụ lý': null, 'số quyết định': null });
    await m.nut(popup, 'Xác nhận thụ lý').click();
    await m.choThongBao(/Lưu thụ lý thành công/);
    await m.choTaiXong(2000);
  }
  await expect(dau, 'Thụ lý xong nhưng đầu trang không hiện số thụ lý').toContainText(MAU_THU_LY, { timeout: 30_000 });
  const t = (await dau.innerText()).match(MAU_THU_LY)!;
  return { m, maVuAn: t[1], soThuLy: t[2], ngayThuLy: t[3] };
}

/** BƯỚC 03 · Tòa sơ thẩm · Thụ lý hồ sơ (ngày thụ lý hôm nay) */
export const buoc03: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 3,
  ten: 'Tòa sơ thẩm · Thụ lý hồ sơ (ngày thụ lý hôm nay)',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const { maVuAn, soThuLy, ngayThuLy } = await thuLy(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    return { maVuAnHeThong: maVuAn, soThuLy, ngayThuLy };
  },
};

export type { ManHinh };
