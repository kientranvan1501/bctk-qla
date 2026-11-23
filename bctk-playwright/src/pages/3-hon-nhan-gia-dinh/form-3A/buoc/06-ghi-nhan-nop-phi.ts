import { expect } from '@playwright/test';
import path from 'path';
import { Buoc } from '../../../common/buoc';
import { DonNguon, TrangThai3A } from '../cau-hinh-3A';
import { DATA_DIR } from '../../../../utils/file-helper';
import { so8 } from '../../../../utils/fake-data';
import { moChiTietDon, popup } from './chung';

const CHUNG_TU = path.join(DATA_DIR, 'files', 'tai-lieu-mau.pdf');

/**
 * BƯỚC 06 · Ghi nhận nộp tạm ứng án phí (hướng dẫn B9.18–B9.20)
 *
 *  1. Tab "Kết quả xử lý" → mục "Thông tin nộp tạm ứng án phí và chi phí tố tụng" → "Ghi nhận nộp phí"
 *  2. Popup "Xác minh biên lai": thông báo, người nộp, số tiền, ngày nộp hệ thống tự điền — giữ nguyên
 *     · Số biên lai (ngẫu nhiên) · Cơ quan thu · Tệp chứng từ (PDF mẫu)
 *  3. "Xác minh biên lai" → "Ghi nhận và xác minh biên lai thành công"
 */
export const buoc06: Buoc<DonNguon, TrangThai3A> = {
  so: 6,
  ten: 'Ghi nhận nộp phí, xác minh biên lai',
  huongDan: 'B9.18–B9.20',
  chay: async ({ vuAn, tt, moPhien, tkToa, can }) => {
    const m = await moChiTietDon(await moPhien(tkToa(vuAn.toaAn)), can('urlDon', 1));
    await m.moTab('ket-qua-xu-ly');
    const muc = await m.moMuc('Thông tin nộp tạm ứng án phí');

    // Vụ HN&GĐ chia tạm ứng cho nhiều người (mỗi người một dòng) → ghi nhận lần lượt đến khi mọi dòng "Hoàn thành".
    // Dòng "Chờ thông báo" thì bước 05 chưa lập thông báo cho người đó → báo lỗi, không ghi nhận được.
    const cacDong = muc.locator('tbody tr.ant-table-row');
    const chuaXong = cacDong.filter({ hasNotText: 'Hoàn thành' });
    await m.choTaiXong(1500);
    if (await cacDong.filter({ hasText: 'Chờ thông báo' }).count()) {
      throw new Error('Còn người "Chờ thông báo" tạm ứng án phí — chạy lại bước 05 để lập thông báo 29-DS cho họ');
    }
    const cacBienLai: string[] = [];
    for (let lan = 0; (await chuaXong.count()) && lan < 4; lan++) {
      const truoc = await chuaXong.count();
      await m.nut(muc, 'Ghi nhận nộp phí').click();
      const bm = popup(m, 'Xác minh biên lai');
      await bm.waitFor({ timeout: 30_000 });
      await m.choTaiXong();

      cacBienLai.push(await m.nhap(bm, 'Số biên lai', 'BL' + so8()));
      await m.nhap(bm, 'Cơ quan thu', 'Chi cục Thi hành án dân sự');
      await bm.locator('input[type=file]').first().setInputFiles(CHUNG_TU);
      await expect(bm.getByText(path.basename(CHUNG_TU)).first(), 'Tệp chứng từ chưa nhận').toBeVisible({ timeout: 15_000 });
      await m.nut(bm, 'Xác minh biên lai').click();
      await m.choThongBao(/Ghi nhận và xác minh biên lai thành công/);
      await bm.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
      await expect(chuaXong, 'Đã xác minh biên lai nhưng số người chưa hoàn thành không giảm').toHaveCount(truoc - 1, { timeout: 30_000 });
    }
    await expect(chuaXong, 'Vẫn còn người chưa hoàn thành nộp tạm ứng án phí').toHaveCount(0);
    return cacBienLai.length ? { soBienLai: [tt.soBienLai, ...cacBienLai].filter(Boolean).join(' ; ') } : undefined;
  },
};
