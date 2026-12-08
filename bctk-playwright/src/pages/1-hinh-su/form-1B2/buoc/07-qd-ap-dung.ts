import { Locator, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { ngay } from '../../../../utils/fake-data';
import { dienOTrong, dongCo, moHoSo } from './chung';

const TEN_QD = 'Quyết định về việc áp dụng biện pháp xử lý chuyển hướng';

/** Ô (form-item hoặc khối có nhãn) theo nhãn trong form QĐ — form trộn form-item antd và khối tự vẽ */
const khoiNhan = (m: ManHinh, bm: Locator, nhan: RegExp) =>
  bm.locator('.ant-form-item, div').filter({ has: m.page.getByText(nhan) }).filter({ has: m.page.locator('input, textarea, .ant-select') }).last();

/**
 * BƯỚC 07 · Tòa sơ thẩm · Quyết định về việc áp dụng biện pháp xử lý chuyển hướng (Mẫu 02-TPNCTN), trình ký
 *
 *  1. Tab "Xét xử" › "Quyết định giải quyết" → "Thêm biểu mẫu" › "Quyết định về việc áp dụng biện pháp xử lý chuyển hướng"
 *  2. Ngày quyết định hôm nay · Tại phiên họp (chọn) · VKS "Thống nhất với mức đề nghị" · Căn cứ điều "Điều 35"
 *  3. Dòng bị can → "Quyết định biện pháp" (giữ biện pháp đề nghị, điền thời hạn) · Cơ quan thi hành (UBND cấp xã)
 *  4. Nơi nhận · Nội dung → "Trình ký" → xác nhận, ký
 */
export const buoc07: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 7,
  ten: 'Tòa sơ thẩm · Quyết định áp dụng biện pháp xử lý chuyển hướng, ký',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const m = await moHoSo(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    await m.moTab('xet-xu');
    const muc = await m.moMuc('Quyết định giải quyết');
    await m.choBang(muc);
    const cu = dongCo(muc, TEN_QD).first();
    const bm = m.popup(TEN_QD);
    if (await cu.count()) {
      const trangThai = await m.docCot(cu, 'Trạng thái').catch(() => '');
      if (/Đã ký|hiệu lực|ban hành/i.test(trangThai)) return { soQDApDung: await m.docCot(cu, 'Số QĐ').catch(() => '') };
      // QĐ lượt trước lưu dở / đã cấp số mà chưa ký → mở lại, ký tiếp (không tạo QĐ thứ hai)
      await cu.getByText(TEN_QD).first().click();
      await bm.waitFor({ timeout: 30_000 });
      await m.choTaiXong(2000);
      const nutKyCu = m.nut(bm, 'Ký logic');
      if (await nutKyCu.isVisible().catch(() => false)) {
        const soCu = await m.oTheoNhan('Số quyết định', bm).locator('input').first().inputValue().catch(() => '');
        await nutKyCu.click();
        await m.dongYTatCaXacNhan();
        await m.choThongBao(/thành công/i, 60_000);
        await m.nut(bm, 'Đóng').click().catch(() => undefined);
        return { soQDApDung: soCu, ngayQDApDung: ngay(0) };
      }
    } else {
      await m.nut(muc, 'Thêm biểu mẫu').click();
      await m.page.locator('.ant-dropdown:visible').getByText(TEN_QD, { exact: true }).click();
      await bm.waitFor({ timeout: 30_000 });
      await m.choTaiXong(2000);
    }

    // VKS: thống nhất với mức đề nghị
    const thongNhat = bm.locator('.ant-radio-wrapper').filter({ hasText: /^\s*Thống nhất với mức đề nghị\s*$/ }).first();
    if (await thongNhat.count()) await thongNhat.click();
    // Căn cứ điều (gõ tay)
    const canCu = khoiNhan(m, bm, /^\s*Căn cứ điều\s*\*?\s*$/).locator('input, textarea').first();
    if ((await canCu.count()) && !(await canCu.inputValue())) await canCu.fill('Điều 35, Điều 40, Điều 56');

    // Dòng bị can → "Quyết định biện pháp": giữ biện pháp đề nghị, điền thời hạn
    const nutQDBP = bm.locator('button').filter({ hasText: /Quyết định biện pháp/ }).first();
    if (await nutQDBP.count()) {
      await nutQDBP.click();
      const p = m.page.locator('.ant-modal-wrap:visible .ant-modal').filter({ hasNotText: TEN_QD }).last();
      await p.waitFor({ timeout: 15_000 });
      await m.choTaiXong();
      // THỜI HẠN THỰC HIỆN NGHĨA VỤ (bắt buộc): khoảng ngày hôm nay → +30 ngày. Ô ngày là cặp picker "Từ ngày" / "đến ngày"
      const khoiNV = p.locator('div').filter({ has: m.page.getByText(/THỜI HẠN THỰC HIỆN NGHĨA VỤ/) }).filter({ has: m.page.locator('.ant-picker') }).last();
      const oNgayNV = khoiNV.locator('.ant-picker input');
      const giaTriNV = [ngay(0), ngay(30)];
      for (let i = 0; i < Math.min(2, await oNgayNV.count()); i++) {
        const o = oNgayNV.nth(i);
        if (await o.inputValue()) continue;
        await o.click();
        await o.fill(giaTriNV[i]);
        await o.press('Enter');
        await m.page.waitForTimeout(300);
      }
      await p.locator('button').filter({ hasText: /Xong/ }).last().click();
      await p.waitFor({ state: 'hidden', timeout: 15_000 });
    }

    // Cơ quan thi hành: ô tìm kiếm — gõ "Phường" rồi chọn mục đầu
    const coQuan = khoiNhan(m, bm, /Cơ quan, tổ chức có trách nhiệm thi hành/).locator('.ant-select').first();
    if ((await coQuan.count()) && !(await coQuan.locator('.ant-select-selection-item').count())) {
      await coQuan.locator('.ant-select-selector').click();
      await coQuan.locator('input').first().fill('Phường');
      await m.page.waitForTimeout(2000);
      const muc1 = m.page.locator('.ant-select-dropdown:visible .ant-select-item-option').first();
      if (await muc1.isVisible().catch(() => false)) await muc1.click();
    }

    // Nơi nhận: các dòng 1., 2., 3.
    const noiNhan = ['Viện kiểm sát nhân dân cùng cấp', 'Cơ quan đề nghị', 'Bị can và người đại diện'];
    const oNoiNhan = bm.locator('div').filter({ has: m.page.getByText(/^\s*\+ Thêm nơi nhận\s*$/) }).last().locator('input, textarea');
    for (let i = 0; i < Math.min(3, await oNoiNhan.count()); i++) if (!(await oNoiNhan.nth(i).inputValue())) await oNoiNhan.nth(i).fill(noiNhan[i]);

    // Các ô còn trống khác (ngày quyết định, tại phiên họp, nội dung…)
    const daDien = await dienOTrong(m, bm, { 'ngày': ngay(0), 'phiên họp': /Có mặt|có mặt/, 'số quyết định': null });
    test.info().annotations.push({ type: 'QĐ áp dụng — ô tự điền', description: daDien.join(' · ') });

    // Form mới (ngăn kéo, 02/12): chỉ có "Lưu | Đóng" → lưu xong hiện thẳng "Lấy số | Ký số | Ký logic" (không còn "Trình ký")
    const nutTrinh = m.nut(bm, 'Trình ký');
    const nutKy = m.nut(bm, 'Ký logic');
    if (!(await nutTrinh.isVisible().catch(() => false))) {
      await m.nut(bm, 'Lưu').click();
      await m.choThongBao(/thành công/i);
      await m.choTaiXong(1500);
      await nutTrinh.or(nutKy).first().waitFor({ timeout: 30_000 });
    }
    // Form cũ: "Trình ký" = lưu + cấp số → hiện "Ký số" / "Ký logic"
    if (await nutTrinh.isVisible().catch(() => false)) {
      await nutTrinh.click();
      await m.dongYTatCaXacNhan();
    }
    await nutKy.waitFor({ timeout: 60_000 });
    const soQD = await m.oTheoNhan('Số quyết định', bm).locator('input').first().inputValue().catch(() => '');
    await nutKy.click();
    await m.dongYTatCaXacNhan();
    await m.choThongBao(/thành công/i, 60_000);
    await m.nut(bm, 'Đóng').click().catch(() => undefined);
    await bm.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
    return { soQDApDung: soQD, ngayQDApDung: ngay(0) };
  },
};
