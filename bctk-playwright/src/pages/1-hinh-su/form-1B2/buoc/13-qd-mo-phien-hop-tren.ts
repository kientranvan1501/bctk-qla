import { expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { ngay } from '../../../../utils/fake-data';
import { batDauBang, dienOTrong, dongCo, dungSo, kyLogicVaDong, moHoSo, moKhoi } from './chung';
import { chonLich } from './05-qd-mo-phien-hop';

/**
 * BƯỚC 13 · Tòa trên · Quyết định mở phiên họp giải quyết kháng cáo, kháng nghị / khiếu nại, kiến nghị, ký logic
 *
 *  1. Tab "Thủ tục xem xét" › "Quyết định tố tụng": Loại biểu mẫu "Quyết định mở phiên họp" → "Thêm biểu mẫu"
 *  2. (Dùng số) · Ngày quyết định hôm nay · Người ký = chủ tài khoản
 *  3. "Chọn lịch…" → ngày làm việc gần nhất, cả ngày, công khai, phòng xử → lưu
 *  4. "Lưu" → "Ký logic" → "Đóng"
 */
export const buoc13: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 13,
  ten: 'Tòa trên · Quyết định mở phiên họp giải quyết, ký logic',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const tk = tkToa(vuAn.toaTren);
    const m = await moHoSo(await moPhien(tk), can('urlVuAnTren', 10));
    await m.moTab('thu-tuc-xem-xet');
    const NUT_MO_PH = /^\s*\+?\s*Quyết định mở phiên họp\s*$/;
    const muc = await moKhoi(m, 'Quyết định tố tụng', NUT_MO_PH);
    await m.choBang(muc);
    const cu = dongCo(muc, /mở phiên họp/i).first();
    if (await cu.count()) return { soQDMoPhienHopTren: await m.docCot(cu, 'Số QĐ').catch(() => '') };

    // Nút riêng "Quyết định mở phiên họp" cạnh ô "Loại biểu mẫu" ("Thêm biểu mẫu" chỉ có các mẫu đình chỉ)
    await muc.locator('button').filter({ hasText: NUT_MO_PH }).first().click();
    const bm = m.popup(/Quyết định mở phiên họp/);
    await bm.waitFor({ timeout: 30_000 });
    await m.choTaiXong(1500);
    await dungSo(m, bm);
    const oNgay = m.oTheoNhan('Ngày quyết định', bm);
    if ((await oNgay.isVisible().catch(() => false)) && !(await oNgay.locator('input').first().inputValue().catch(() => ''))) await m.ngay(bm, 'Ngày quyết định', ngay(0));
    const oKy = m.oTheoNhan(/Người ký/, bm);
    if (tk.ten && (await oKy.locator('.ant-select').count()) && !(await oKy.innerText()).includes(tk.ten)) await m.chonTrong(oKy, batDauBang(tk.ten));

    const nutLich = bm.locator('button').filter({ hasText: /Chọn lịch/ }).first();
    if (await nutLich.count()) {
      await chonLich(m, nutLich, /Chọn lịch/, /Lưu lịch.*thành công|thành công/i);
      await expect(bm.locator('.ant-table').filter({ hasText: /Ngày mở phiên/ }).locator('.ant-table-row').first(), 'Chưa chọn được lịch').toBeVisible({ timeout: 15_000 });
    }
    // Khiếu nại kiến nghị: form không có "Chọn lịch" mà có ô giờ riêng (time picker hh:mm, bắt buộc)
    const oGio = m.oTheoNhan(/Giờ mở phiên họp/, bm).locator('.ant-picker input').first();
    if ((await oGio.isVisible().catch(() => false)) && !(await oGio.inputValue())) {
      await oGio.click();
      await oGio.fill('08:00');
      await oGio.press('Enter');
      await m.page.waitForTimeout(400);
    }
    const daDien = await dienOTrong(m, bm, { 'ngày': ngay(0), 'số quyết định': null });
    test.info().annotations.push({ type: 'QĐ mở phiên họp (tòa trên) — ô tự điền', description: daDien.join(' · ') });

    const nutLuuBH = m.nut(bm, /Lưu & Ban hành/);
    if (await nutLuuBH.isVisible().catch(() => false)) {
      await nutLuuBH.click();
      await m.dongYTatCaXacNhan();
      await m.choThongBao(/thành công/i, 60_000);
      await m.nut(bm, 'Đóng').click().catch(() => undefined);
    } else {
      await m.nut(bm, 'Lưu').click();
      await m.choThongBao(/Lưu quyết định thành công|thành công/i);
      await kyLogicVaDong(m, bm);
    }
    await m.choTaiXong(1500);
    // Hộp thoại còn mở thì đóng trước khi đọc bảng
    if (await m.page.locator('.ant-modal-wrap:visible').count()) await m.page.keyboard.press('Escape');
    const mucSau = await moKhoi(m, 'Quyết định tố tụng', NUT_MO_PH);
    await m.choBang(mucSau);
    const moi = dongCo(mucSau, /mở phiên họp/i).first();
    return { soQDMoPhienHopTren: (await moi.count()) ? await m.docCot(moi, 'Số QĐ').catch(() => '') : '' };
  },
};
