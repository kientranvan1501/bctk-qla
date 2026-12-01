import { Buoc } from '../../../common/buoc';
import { DonNguon, TrangThai6A } from '../cau-hinh-6A';
import { ngay } from '../../../../utils/fake-data';
import { chonMenu, chonNguoiKy, dungSo, kyTiepNeuChuaKy, luuKyDong, moChiTietDon, popup, themNguoiPhanCong } from './chung';

/**
 * BƯỚC 02 · Phân công Thẩm phán giải quyết đơn (hướng dẫn B7–B8)
 *
 *  1. Mở chi tiết đơn → tab "Phân công" → "Phân công" › "Phân công Thẩm phán giải quyết đơn"
 *  2. Popup "Quyết định phân công Thẩm phán xem xét đơn khởi kiện": "Dùng số" dưới ô Số quyết định
 *     · Ngày quyết định = hôm nay · Vai trò "Thẩm phán xử lý đơn" · người được phân công ngẫu nhiên → mũi tên
 *  3. "Lưu" → "Ký logic" → "Đóng" (sau đó tab "Kết quả xử lý" mới mở)
 */
export const buoc02: Buoc<DonNguon, TrangThai6A> = {
  so: 2,
  ten: 'Phân công Thẩm phán giải quyết đơn, dùng số, ký logic',
  huongDan: 'B7–B8',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const tk = tkToa(vuAn.toaAn);
    const m = await moChiTietDon(await moPhien(tk), can('urlDon', 1));
    await m.moTab('phan-cong');
    const main = m.page.locator('main');

    // Lượt trước đã phân công → đọc lại số quyết định và thẩm phán
    const bang = main.locator('.ant-table-row');
    await bang.first().or(main.locator('.ant-table-placeholder').first()).first().waitFor({ timeout: 30_000 });
    const dongQD = bang.filter({ hasText: /Quyết định phân công thẩm phán (giải quyết|xem xét) đơn/i }).first();
    if (await dongQD.count()) {
      if (/Đang tạo/.test(await dongQD.innerText())) {
        // Bản nháp lượt trước (STG 24/11: người ký mặc định là Chánh án khác → chỉ có "Trình ký", không ký được)
        // → mở lại, đổi người ký = chủ tài khoản, đủ Thẩm phán xử lý đơn → Lưu → Lấy số → Ký logic
        await dongQD.locator('button:has(.anticon-eye)').first().click();
        const bm = popup(m, 'Quyết định phân công Thẩm phán');
        await bm.waitFor({ timeout: 30_000 });
        await m.choTaiXong(1500);
        if (tk.ten) await chonNguoiKy(m, bm, tk.ten);
        if (!(await bm.locator('tbody tr').filter({ hasText: 'Thẩm phán xử lý đơn' }).count())) await themNguoiPhanCong(m, bm, 'Thẩm phán xử lý đơn');
        await luuKyDong(m, bm);
        await m.page.reload();
        await m.choTaiXong(3000);
        await m.moTab('phan-cong');
      } else {
        // Lượt trước lưu được mà chưa ký (không thấy thông báo lưu → bước báo lỗi giữa chừng) → ký nốt
        await kyTiepNeuChuaKy(m, dongQD, 'Quyết định phân công Thẩm phán');
      }
      const dongTP = (await bang.filter({ hasText: 'Thẩm phán xử lý đơn' }).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      return {
        soQDPhanCongDon: (await dongQD.innerText()).match(/\S+\/QĐ-\S+/)?.[0] ?? '',
        thamPhanXuLyDon: dongTP.match(/Thẩm phán xử lý đơn\s+(.+?)\s*\(/)?.[1] ?? '',
      };
    }

    await chonMenu(m, main, 'Phân công', 'Phân công Thẩm phán giải quyết đơn');
    const bm = popup(m, 'Quyết định phân công Thẩm phán');
    await bm.waitFor({ timeout: 30_000 });
    await m.choTaiXong();

    const soQDPhanCongDon = await dungSo(m, bm, 'Số quyết định');
    await m.ngay(bm, 'Ngày quyết định', ngay(0));
    const thamPhanXuLyDon = await themNguoiPhanCong(m, bm, 'Thẩm phán xử lý đơn');
    // STG 24/11: người ký mặc định là Chánh án khác → chỉ "Trình ký"; đổi thành chủ tài khoản để "Ký logic" được
    if (tk.ten) await chonNguoiKy(m, bm, tk.ten);
    await luuKyDong(m, bm);
    return { soQDPhanCongDon, thamPhanXuLyDon };
  },
};
