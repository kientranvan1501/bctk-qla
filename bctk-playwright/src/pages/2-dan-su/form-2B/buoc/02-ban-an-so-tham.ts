import { expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { TrangThai2B, VuAn2B, TEN_LOAI_AN_2B } from '../cau-hinh-2B';
import { ngay } from '../../../../utils/fake-data';
import { oChonTheoGoiY } from '../../../5-lao-dong/form-5A/buoc/13-tao-ban-an';
import { moVuAn, popup } from './chung';
import { daCoBanAnSoTham } from './01-quyet-dinh-xet-xu-so-tham';

/**
 * BƯỚC 02 · Tòa sơ thẩm · Bản án sơ thẩm, ký logic (thao tác như bước B12 của 2A)
 *
 *  1. Tab "Xét xử" → đã có bản án sơ thẩm đã ký → bỏ qua
 *  2. "Tạo bản án" → ngày bản án = hôm nay · số ngẫu nhiên · Người ký = chủ tài khoản · Tóm tắt
 *  3. "Chấp nhận toàn bộ yêu cầu" · Căn cứ pháp lý: Điều ngẫu nhiên → mũi tên
 *  4. "Thêm mới bản án" → "Ký logic" → "Đóng"
 */
export const buoc02: Buoc<VuAn2B, TrangThai2B> = {
  so: 2,
  ten: 'Tòa sơ thẩm · Bản án sơ thẩm, ký logic',
  chay: async ({ vuAn, tt, moPhien, tkToa }) => {
    const tk = tkToa(vuAn.toaSoTham);
    const m = await moVuAn(await moPhien(tk), vuAn.linkVuAn);
    if (await daCoBanAnSoTham(m)) return { soBanAnST: tt.soBanAnST };
    const main = m.page.locator('main');

    await m.nut(main, 'Tạo bản án').click();
    const d = popup(m, /Bản án sơ thẩm/);
    await d.waitFor({ timeout: 30_000 });
    await m.choTaiXong(1500);

    const oNgay = d.locator('.ant-picker-input input').first();
    if (!(await oNgay.inputValue())) {
      await oNgay.click();
      await oNgay.fill(ngay(0));
      await oNgay.press('Enter');
    }
    const ngayBanAnST = await oNgay.inputValue();
    // Ô theo nhãn "Số bản án" là ô ẩn bị khóa — ô nhập thật có placeholder "Nhập số bản án"
    const soBanAnST = String(10000 + Math.floor(Math.random() * 90000));
    const oSo = d.getByPlaceholder('Nhập số bản án').first();
    if (await oSo.isEditable().catch(() => false)) await oSo.fill(soBanAnST);
    if (tk.ten && !(await m.docGiaTri('Người ký', d)).startsWith(tk.ten)) await m.chonTrong(m.oTheoNhan('Người ký', d), new RegExp(`^\\s*${tk.ten}`));
    await m.nhap(d, 'Tóm tắt nội dung bản án', `${TEN_LOAI_AN_2B}: Tòa án chấp nhận toàn bộ yêu cầu khởi kiện của nguyên đơn.`);

    await m.nut(d, /Chấp nhận toàn bộ yêu cầu/).click();
    await m.page.waitForTimeout(500);

    // Căn cứ pháp lý: Điều ngẫu nhiên → mũi tên (nút mũi tên thứ 2 của drawer; thứ 1 là người tiến hành tố tụng)
    const oDieu = await oChonTheoGoiY(m, d, 'Chọn điều luật');
    await oDieu.scrollIntoViewIfNeeded();
    const dieu = await m.chonTrong(oDieu);
    await d.locator('button:has(.anticon-arrow-down)').nth(1).click();
    await expect(d.getByText('Chưa có căn cứ pháp lý'), 'Điều luật chưa vào bảng căn cứ pháp lý').toBeHidden({ timeout: 10_000 });

    await m.nut(d, 'Thêm mới bản án').click();
    const daLuu = await m.choThongBao(/thành công|Đã lưu/i, 20_000).then(() => true).catch(() => false);
    if (!daLuu) {
      const loi = await m.page.locator('.ant-form-item-explain-error, .ant-message-notice, .ant-notification-notice, .ant-modal-confirm:visible').allInnerTexts();
      throw new Error(`"Thêm mới bản án" sơ thẩm không lưu được: ${loi.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ') || 'không có thông báo'}`);
    }
    const khung = m.page.locator('.ant-drawer-open, .ant-modal-wrap:visible').last();
    const nutKy = m.nut(khung, /Ký logic/);
    await nutKy.waitFor({ timeout: 30_000 });
    await nutKy.click();
    await m.dongYTatCaXacNhan();
    await expect(
      m.page.locator('.ant-message-notice, .ant-notification-notice').filter({ hasText: /Ký logic thành công/ }).or(m.nut(khung, /Hủy ký số/)).first(),
      'Bấm "Ký logic" nhưng chưa thấy ký xong',
    ).toBeVisible({ timeout: 60_000 });
    // Số bản án cấp khi ký (giao diện mới) → đọc lại trước khi đóng
    const soDaCap = await oSo.inputValue().catch(() => '');
    await m.page.locator('.ant-drawer-open button, .ant-modal-wrap:visible button').filter({ hasText: /^\s*Đóng\s*$/ }).last().click();
    await m.choTaiXong(1500);
    test.info().annotations.push({ type: 'Bản án sơ thẩm', description: `số ${soDaCap || soBanAnST} · ${dieu}` });
    return { soBanAnST: soDaCap || soBanAnST, ngayBanAnST };
  },
};
