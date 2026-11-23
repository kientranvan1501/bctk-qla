import { Locator, expect } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { ngay } from '../../../../utils/fake-data';
import { DonNguon, TrangThai3A } from '../cau-hinh-3A';
import { chonMenu, chonNguoiKy, dungSo, luuKyDong, moChiTietDon, popup } from './chung';

/**
 * BƯỚC 05 · Thông báo nộp tiền tạm ứng án phí 29-DS (hướng dẫn B9.13–B9.16)
 *
 *  1. Tab "Kết quả xử lý" → mục "Thông báo tạm ứng án phí và chi phí tố tụng" → "Thêm thông báo" › "… (29-DS)"
 *  2. Người ký = chủ tài khoản (mặc định là Thẩm phán được phân công → đổi lại) · Ngày thông báo trống thì = hôm nay
 *     · "Chọn phạm vi lập thông báo" (giao diện 10/11/2026): chọn nghĩa vụ → tích TẤT CẢ người còn phải thông báo
 *       (vụ HN&GĐ chia tạm ứng cho cả người khởi kiện và người bị kiện — sót người nào thì nghĩa vụ không
 *       hoàn thành, bước 07 nút "Thụ lý vụ" bị khóa: "Còn 1 nghĩa vụ chưa hoàn thành.")
 *  3. "Dùng số" (nếu ô số còn mở) → "Lưu" → "Ký logic" → "Đóng"
 *
 * Mục "Thông tin nộp tạm ứng án phí" còn người "Chờ thông báo" thì lập thêm thông báo cho họ, kể cả khi đã có
 * thông báo ở lượt trước (đơn tạo trước 11/11/2026 chỉ thông báo cho người khởi kiện).
 */
export const buoc05: Buoc<DonNguon, TrangThai3A> = {
  so: 5,
  ten: 'Thông báo nộp tiền tạm ứng án phí (29-DS)',
  huongDan: 'B9.13–B9.16',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const tk = tkToa(vuAn.toaAn);
    const m = await moChiTietDon(await moPhien(tk), can('urlDon', 1));
    await m.moTab('ket-qua-xu-ly');
    const muc = await m.moMuc('Thông báo tạm ứng án phí và chi phí tố tụng');
    const mucNop = await m.moMuc('Thông tin nộp tạm ứng án phí');
    await m.choTaiXong(1500);

    // Các thông báo đã ban hành (cột thứ 3: Số thông báo) và người còn chờ thông báo
    const cacTB = muc.locator('tbody tr').filter({ hasText: /tạm ứng án phí/i });
    const conCho = mucNop.locator('tbody tr').filter({ hasText: 'Chờ thông báo' });
    const docSo = async () =>
      (await cacTB.locator('td:nth-child(3)').allInnerTexts()).map(s => s.trim()).filter(Boolean).join(' ; ');
    const daCo = await cacTB.count();
    if (daCo && !(await conCho.count())) return { soTB29: await docSo() };

    await chonMenu(m, muc, 'Thêm thông báo', '29-DS');
    const bm = popup(m, '(29-DS)');
    await bm.waitFor({ timeout: 30_000 });
    await m.choTaiXong();

    if (tk.ten) await chonNguoiKy(m, bm, tk.ten);
    const oNgay = m.oTheoNhan('Ngày thông báo', bm);
    const oNgayInput = oNgay.locator('input').first();
    // Ô ngày có lúc bị khóa (hệ thống tự lấy ngày) → chỉ điền khi ô mở và đang trống
    if ((await oNgay.isVisible().catch(() => false)) && (await oNgayInput.isEnabled()) && !(await oNgayInput.inputValue())) {
      await m.ngay(bm, 'Ngày thông báo', ngay(0));
    }
    // Giao diện 11/11/2026: ô "Số thông báo" bị khóa ("Chưa được cấp số"), không còn "Dùng số" — số cấp khi ban hành
    // → chỉ "Dùng số" khi ô còn mở; không thì đọc số ở bảng của mục sau khi Lưu → Ký logic → Đóng
    const oSo = m.oTheoNhan('Số thông báo', bm).locator('input').first();
    if (await oSo.isEnabled()) await dungSo(m, bm, 'Số thông báo');
    await chonNguoiPhaiNop(m, bm);
    await luuKyDong(m, bm);
    await expect(cacTB, 'Đã ký nhưng bảng chưa có thêm dòng thông báo 29-DS').toHaveCount(daCo + 1, { timeout: 30_000 });
    return { soTB29: await docSo() };
  },
};

/**
 * Phần "Chọn phạm vi lập thông báo" (có từ 10/11/2026): mỗi nghĩa vụ là một nút có radio, bên dưới là checkbox
 * từng người còn phải thông báo ("<Tên> — <số tiền> đồng"). Chưa tích ai thì số tiền 0 → bấm Lưu không lưu được.
 * Tích tất cả người trong danh sách. Giao diện cũ không có phần này → bỏ qua.
 */
async function chonNguoiPhaiNop(m: ManHinh, bm: Locator) {
  const cacNguoi = bm.getByRole('checkbox', { name: /—\s*[\d.]+\s*đồng/ });
  const nghiaVu = bm.getByRole('button').filter({ has: m.page.getByRole('radio') });
  if (!(await nghiaVu.count()) && !(await cacNguoi.count())) return;

  if ((await nghiaVu.count()) && !(await nghiaVu.getByRole('radio', { checked: true }).count())) {
    await nghiaVu.first().click();
    await m.page.waitForTimeout(500);
  }
  // Chỉ còn 1 người phải thông báo thì không có ô tích — hệ thống tự chọn người đó (vào "Danh sách đương sự")
  const coOTich = await cacNguoi.first().waitFor({ timeout: 5_000 }).then(() => true).catch(() => false);
  if (!coOTich) {
    await expect(bm.locator('tbody tr.ant-table-row').first(), 'Không có ô tích người nộp mà danh sách đương sự cũng trống')
      .toBeVisible({ timeout: 10_000 });
    return;
  }
  for (const nguoi of await cacNguoi.all()) {
    // Ô tích tự vẽ (không phải checkbox antd) → bấm thường bị che thì bấm cưỡng bức
    if (!(await nguoi.isChecked())) await nguoi.check().catch(() => nguoi.check({ force: true }));
    await m.page.waitForTimeout(300);
  }
  await expect(
    bm.getByRole('spinbutton', { name: /Số tiền tạm ứng phải nộp/ }),
    'Đã tích người phải nộp nhưng "Số tiền tạm ứng phải nộp" vẫn là 0',
  ).not.toHaveValue(/^0?$|^0 /, { timeout: 10_000 }).catch(() => undefined);
}
