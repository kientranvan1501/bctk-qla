import { Locator, expect } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { ngayLamViec } from '../../../../utils/fake-data';
import { dongCo, dungSo, moHoSo } from './chung';

/**
 * Popup "Chọn lịch …" (lịch tháng): bấm ô ngày làm việc gần nhất → form thêm lịch: Cả ngày · địa điểm → lưu.
 * Ngày đã có lịch của vụ thì bấm chỉ CHỌN lịch đó.
 */
export async function chonLich(m: ManHinh, nut: Locator, tieuDeLich: RegExp, thongBao: RegExp) {
  await nut.click();
  const lich = m.popup(tieuDeLich);
  await lich.waitFor({ timeout: 30_000 });
  await m.choTaiXong();
  const soNgay = Number(ngayLamViec().slice(0, 2));
  const mauNgay = new RegExp(`^\\s*0?${soNgay}\\s*$`);
  let oNgay = lich.locator('.rbc-date-cell:not(.rbc-off-range)').filter({ hasText: mauNgay }).first();
  if (!(await oNgay.count())) oNgay = lich.locator('.rbc-date-cell.rbc-off-range').filter({ hasText: mauNgay }).last();
  await oNgay.click();

  const form = m.page
    .locator('.ant-modal-wrap:visible .ant-modal')
    .filter({ hasText: /Thêm lịch|Tạo lịch|Lịch phiên/ })
    .filter({ has: m.page.locator('button').filter({ hasText: /^\s*(Tạo mới|Lưu|Thêm mới)\s*$/ }) })
    .last();
  if (await form.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false)) {
    await m.choTaiXong();
    const caNgay = form.locator('#caNgay');
    if ((await caNgay.count()) && !(await caNgay.isChecked())) await caNgay.check();
    // "Tính chất phiên tòa" (sơ thẩm) / "Tính chất phiên họp" (tòa trên) — bắt buộc
    const tinhChat = m.oTheoNhan(/^\s*Tính chất phiên/, form);
    if ((await tinhChat.isVisible().catch(() => false)) && !(await tinhChat.locator('.ant-select-selection-item').count())) {
      await m.chonTrong(tinhChat, /công khai/i).catch(() => m.chonTrong(tinhChat));
    }
    const diaDiem = m.oTheoNhan(/^\s*Địa điểm( xét xử| họp)?\s*\*?\s*$/, form);
    if ((await diaDiem.locator('.ant-select').count()) && (await diaDiem.isVisible())) await m.chonTrong(diaDiem);
    for (const o of await form.locator('.ant-form-item').filter({ hasText: /Địa điểm.*chi tiết/i }).locator('input, textarea').all()) {
      if ((await o.isVisible()) && !(await o.inputValue())) await o.fill('Trụ sở Tòa án');
    }
    await form.locator('button').filter({ hasText: /^\s*(Tạo mới|Lưu|Thêm mới)\s*$/ }).last().click();
    await m.dongYTatCaXacNhan();
    await m.choThongBao(thongBao).catch(() => undefined);
    await form.waitFor({ state: 'hidden', timeout: 30_000 });
  }
  await lich.waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => undefined);
}

/**
 * BƯỚC 05 · Tòa sơ thẩm · Quyết định mở phiên họp xem xét áp dụng BPXLCH, ký logic
 *
 *  1. Tab "Xem xét, giải quyết" › "Quyết định tố tụng" → "Quyết định mở phiên họp"
 *  2. Căn cứ pháp lý (Luật tư pháp NCTN): điều theo biện pháp (Khiển trách → Điều 40) · Khoản 1 → "Thêm căn cứ"
 *  3. "Chọn lịch mở phiên họp" → ngày làm việc gần nhất, cả ngày → lưu lịch
 *  4. "Lưu" → "Ký logic" → "Đóng"
 */
export const buoc05: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 5,
  ten: 'Tòa sơ thẩm · Quyết định mở phiên họp (căn cứ, lịch phiên họp), ký logic',
  chay: async ({ vuAn, tt, moPhien, tkToa, can }) => {
    const m = await moHoSo(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    await m.moTab('chuan-bi-xet-xu');
    const muc = await m.moMuc('Quyết định tố tụng');
    await m.choBang(muc);
    const cu = dongCo(muc, /Quyết định mở phiên họp/).first();
    if (await cu.count()) return { soQDMoPhienHop: await m.docCot(cu, 'Số').catch(() => '') };

    await m.nut(m.page.locator('main'), 'Quyết định mở phiên họp').click();
    const bm = m.popup(/Quyết định mở phiên họp xem xét/);
    await bm.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    await dungSo(m, bm);

    // Căn cứ pháp lý: hệ thống tự thêm dòng điều theo biện pháp (Khiển trách → "Điều 40. Khiển trách"), ô Khoản trong dòng còn trống
    const bangCC = bm.locator('.ant-table').filter({ hasText: 'Khoản' }).filter({ hasText: 'Điểm' }).first();
    const dongCC = bangCC.locator('.ant-table-row').filter({ hasText: /Điều \d+/ }).first();
    if (await dongCC.count()) {
      const oKhoan = dongCC.locator('.ant-select').first();
      if ((await oKhoan.count()) && /Chọn Khoản/.test(await oKhoan.innerText())) {
        await m.chonTrong(oKhoan, /Khoản 1\b/i).catch(() => m.chonTrong(oKhoan));
      }
    } else {
      // Chưa có dòng nào → chọn Điều, Khoản ở hàng trên rồi "Thêm căn cứ"
      const dieu = /Khiển trách/i.test(tt.bienPhap ?? '') ? /Điều 40\b/ : undefined;
      await bm.getByText('Chọn Điều...').first().click();
      await m.chonTrong(bm.locator('.ant-select').filter({ hasText: 'Chọn Điều...' }).first(), dieu);
      await m.chonTrong(bm.locator('.ant-select').filter({ hasText: 'Chọn Khoản...' }).first(), /Khoản 1\b/i);
      await m.nut(bm, /Thêm căn cứ/).click();
      await m.choThongBao(/Đã thêm căn cứ/);
    }

    await chonLich(m, m.nut(bm, /Chọn lịch mở phiên họp/), /Chọn lịch phiên họp/, /Lưu lịch phiên họp thành công/);
    await expect(bm.locator('.ant-table').filter({ hasText: 'Ngày mở phiên họp' }).locator('.ant-table-row').first(), 'Chưa chọn được lịch phiên họp').toBeVisible({ timeout: 15_000 });

    // "Lưu & Ban hành" = lưu + lấy số + ký logic một lần
    await m.nut(bm, /Lưu & Ban hành/).click();
    await m.dongYTatCaXacNhan();
    await m.choThongBao(/thành công/i, 60_000);
    await m.nut(bm, 'Đóng').click().catch(() => undefined);
    await bm.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
    await m.choTaiXong(1500);
    await m.moTab('chuan-bi-xet-xu');
    const mucSau = await m.moMuc('Quyết định tố tụng');
    await m.choBang(mucSau);
    const moi = dongCo(mucSau, /Quyết định mở phiên họp/).first();
    return { soQDMoPhienHop: (await moi.count()) ? await m.docCot(moi, 'Số').catch(() => '') : '' };
  },
};
