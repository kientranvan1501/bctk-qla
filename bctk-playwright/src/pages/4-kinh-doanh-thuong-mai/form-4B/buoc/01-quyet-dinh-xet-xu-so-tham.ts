import { expect } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { TrangThai4B, VuAn4B } from '../cau-hinh-4B';
import { ngay } from '../../../../utils/fake-data';
import { O_BIEU_MAU, chonNguoiKy, daCoBieuMau, dungSo, luuKyBieuMau, moBieuMau, moVuAn, popup, ngayNeuMo } from './chung';

/** Tab "Xét xử" của vụ sơ thẩm đã có bản án sơ thẩm đã ký (vụ đầu vào đã chạy hết luồng sơ thẩm) */
export async function daCoBanAnSoTham(m: ManHinh): Promise<boolean> {
  await m.moTab('xet-xu');
  await m.choTaiXong(1000);
  return (await m.page.locator('main .ant-table-row').filter({ hasText: /DS-ST|KDTM-ST|HNGĐ-ST|Bản án/ }).filter({ hasText: /Đã ký|Đã có hiệu lực|Hoàn thành/ }).count()) > 0;
}

/**
 * BƯỚC 01 · Tòa sơ thẩm · Quyết định đưa vụ án ra xét xử sơ thẩm (47-DS) — chuẩn bị bản án sơ thẩm để kháng nghị
 * (vụ đầu vào mới thụ lý + phân công HĐXX, chưa xét xử; thao tác như bước B11 của 2A)
 *
 *  1. Tài khoản tòa sơ thẩm mở "Link vụ án" → đã có bản án sơ thẩm đã ký → bỏ qua (bước 01–02)
 *  2. Tab "Chuẩn bị xét xử" → ô chọn biểu mẫu gõ "47" → "Thêm biểu mẫu"
 *  3. Ngày quyết định = hôm nay · số (giao diện mới: cấp khi ký) · Người ký = chủ tài khoản
 *  4. "Chọn lịch xét xử" → ô hôm nay → "Cả ngày" · "Xét xử công khai" · địa điểm ngẫu nhiên → "Tạo mới"
 *  5. "Lưu" → "Ký logic" → "Đóng"
 */
export const buoc01: Buoc<VuAn4B, TrangThai4B> = {
  so: 1,
  ten: 'Tòa sơ thẩm · Quyết định đưa vụ án ra xét xử sơ thẩm (47-DS), ký logic',
  chay: async ({ vuAn, tt, moPhien, tkToa }) => {
    const tk = tkToa(vuAn.toaSoTham);
    const m = await moVuAn(await moPhien(tk), vuAn.linkVuAn);
    if (await daCoBanAnSoTham(m)) return { ngayXetXuST: tt.ngayXetXuST };
    await m.moTab('chuan-bi-xet-xu');
    if (await daCoBieuMau(m, /47A?-DS|Quyết định đưa vụ án ra xét xử/)) return { ngayXetXuST: tt.ngayXetXuST ?? ngay(0) };

    const bm = await moBieuMau(m, O_BIEU_MAU.chuanBi, 'ra xét xử', /^\s*Quyết định đưa vụ án ra xét xử(\s*sơ thẩm)?\s*(\(47-DS\))?\s*$/, 'Thêm biểu mẫu');
    await ngayNeuMo(m, bm, 'Ngày quyết định', ngay(0));
    await dungSo(m, bm, 'Số quyết định');
    // Mặc định là Thẩm phán chủ tọa → đổi sang chủ tài khoản (người khác ký thì chỉ có "Trình ký", không có "Ký logic")
    if (tk.ten) await chonNguoiKy(m, bm, tk.ten);

    const ngayXetXuST = ngay(0);
    await m.nut(bm, 'Chọn lịch xét xử').click();
    const lich = popup(m, /Chọn lịch xét xử/);
    await lich.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    // Ô hôm nay có thể đã có lịch của vụ khác → bấm sát đáy ô (phần nền trống)
    const oHomNay = lich.locator('.rbc-day-bg.rbc-today').first();
    await oHomNay.waitFor({ timeout: 30_000 });
    const khung = (await oHomNay.boundingBox())!;
    await m.page.mouse.click(khung.x + khung.width / 2, khung.y + khung.height - 4);
    const formLich = popup(m, 'Thêm lịch xét xử (mở phiên tòa)');
    if (await formLich.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false)) {
      await m.choTaiXong();
      const caNgay = formLich.locator('#caNgay');
      if ((await caNgay.count()) && !(await caNgay.isChecked())) await caNgay.check();
      await m.chon(formLich, 'Tính chất phiên tòa', /công khai/i);
      await m.chon(formLich, 'Địa điểm xét xử');
      const chiTiet = m.oTheoNhan('Địa điểm xét xử (chi tiết)', formLich);
      if (await chiTiet.isVisible().catch(() => false)) await chiTiet.locator('input').fill('Hội trường xét xử lưu động');
      await m.nut(formLich, 'Tạo mới').click();
      await m.dongYTatCaXacNhan();
      await formLich.waitFor({ state: 'hidden', timeout: 30_000 });
    }
    await expect(bm.getByText(ngayXetXuST).first(), `Chọn lịch xong nhưng chưa thấy ngày xét xử ${ngayXetXuST} trong quyết định`).toBeVisible({ timeout: 30_000 });

    await luuKyBieuMau(m, bm);
    return { ngayXetXuST };
  },
};
