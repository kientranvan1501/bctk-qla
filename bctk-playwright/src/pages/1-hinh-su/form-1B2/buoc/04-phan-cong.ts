import { Locator } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { PhienDangNhap } from '../../../common/login.page';
import { TaiKhoan } from '../../../../utils/tai-khoan';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { batDauBang, dongCo, dungSo, kyLogicVaDong, moHoSo, moKhoi } from './chung';

/**
 * Lập một quyết định phân công ở tab "Phân công": "Phân công" › `mau` → (Dùng số) → (Vai trò) → chọn người
 * → mũi tên thêm vào bảng → "Lưu" → "Ký logic" → "Đóng". Bảng đã có dòng `daCo` thì chỉ đọc lại tên.
 * @param nguoi tên người muốn chọn (vd. chủ tài khoản để ký được); bỏ trống = ngẫu nhiên
 */
async function lapPhanCong(m: ManHinh, muc: Locator, mau: string, daCo: RegExp, vaiTro?: RegExp, nguoi?: string, nguoiKy?: string): Promise<string> {
  await m.choBang(muc);
  const cu = dongCo(muc, daCo).first();
  if (await cu.count()) {
    const trangThai = (await cu.innerText()).replace(/\s+/g, ' ');
    const tenCu = (await m.docCot(cu, 'Người được phân công').catch(() => '')).split('\n')[0];
    if (!/Chưa có hiệu lực|Dự thảo|Chưa ký/i.test(trangThai)) return tenCu;
    // Khiếu nại kiến nghị: QĐ lượt trước lưu mà chưa ký (người ký sai) → mở lại (nút xem), sửa người ký, trình ký, ký
    await cu.locator('button').first().click();
    const bmCu = m.page.locator('.ant-modal-wrap:visible .ant-modal').filter({ has: m.page.locator('button').filter({ hasText: /Trình ký|Ký logic/ }) }).last();
    await bmCu.waitFor({ timeout: 30_000 });
    await m.choTaiXong(1500);
    if (await doiNguoiKy(m, bmCu, nguoiKy)) {
      // Mở lại: ô "Vai trò" (dòng thêm người) trống mà vẫn bắt buộc khi lưu
      if (vaiTro && !(await m.docGiaTri('Vai trò', bmCu).catch(() => ''))) {
        await m.chon(bmCu, 'Vai trò', vaiTro);
        await m.page.waitForTimeout(800);
      }
      await m.nut(bmCu, 'Lưu').click();
      await m.choThongBao(/thành công/i);
      await m.choTaiXong(1500);
    }
    await trinhKyVaKy(m, bmCu);
    return tenCu;
  }

  // QĐ trước ký xong có khi vẫn để hộp thoại mở (che nút "Phân công") → đóng hết
  for (let i = 0; i < 3 && (await m.page.locator('.ant-modal-wrap:visible').count()); i++) {
    const dong = m.page.locator('.ant-modal-wrap:visible .ant-modal').last().locator('button').filter({ hasText: /^\s*Đóng\s*$/ }).last();
    if (await dong.isVisible().catch(() => false)) await dong.click();
    else await m.page.locator('.ant-modal-wrap:visible .ant-modal-close').last().click().catch(() => m.page.keyboard.press('Escape'));
    await m.page.waitForTimeout(800);
  }
  await m.nut(muc, 'Phân công').click();
  await m.page.locator('.ant-dropdown:visible').getByText(mau, { exact: true }).click();
  const bm = m.popup(mau);
  await bm.waitFor({ timeout: 30_000 });
  await m.choTaiXong();
  await dungSo(m, bm);
  await doiNguoiKy(m, bm, nguoiKy);
  if (vaiTro && !(await m.docGiaTri('Vai trò', bm).catch(() => ''))) {
    await m.chon(bm, 'Vai trò', vaiTro);
    await m.page.waitForTimeout(800);
  }
  const ten = (await m.chon(bm, 'Tên người được phân công', nguoi ? batDauBang(nguoi) : undefined)).split(' - ')[0].trim();
  await bm.locator('button:has(.anticon-arrow-down)').first().click();
  await bm.locator('.ant-table-row').filter({ hasText: ten }).first().waitFor({ timeout: 15_000 });
  await m.nut(bm, 'Lưu').click();
  await m.choThongBao(/Lưu quyết định thành công|thành công/i);
  await trinhKyVaKy(m, bm);
  return ten;
}

/** Ô "Người ký ban hành" (khiếu nại kiến nghị mặc định Phó Chánh án) → đổi sang chủ tài khoản để ký được */
async function doiNguoiKy(m: ManHinh, bm: Locator, nguoiKy?: string) {
  if (!nguoiKy) return false;
  // Form mở lại còn "Đang tải dữ liệu" → đổi lúc này bị dữ liệu cũ nạp đè
  await m.page.getByText('Đang tải dữ liệu').first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
  await m.page.waitForTimeout(1500);
  const o = m.oTheoNhan(/Người ký ban hành/, bm);
  if (!(await o.count())) return false;
  const hienTai = await o.locator('.ant-select-selection-item').first().innerText().catch(() => '');
  if (hienTai.trim().startsWith(nguoiKy)) return false;
  await m.chon(bm, /Người ký ban hành/, batDauBang(nguoiKy));
  await m.page.waitForTimeout(500);
  return true;
}

/** Đã lưu: có "Ký logic" thì ký luôn; chưa có thì "Trình ký" (lưu + cấp số) rồi "Ký logic" → "Đóng" */
async function trinhKyVaKy(m: ManHinh, bm: Locator) {
  const nutKy = m.nut(bm, /Ký logic/);
  if (!(await nutKy.isVisible().catch(() => false))) {
    const nutTrinh = m.nut(bm, 'Trình ký');
    if (await nutTrinh.isVisible().catch(() => false)) {
      await nutTrinh.click();
      await m.dongYTatCaXacNhan();
    }
    await nutKy.waitFor({ timeout: 60_000 });
  }
  await kyLogicVaDong(m, bm);
}

/**
 * [Bước 04 và 12] Tab "Phân công" › "Danh sách quyết định phân công":
 *  Phân công Thẩm phán (người ký = chủ tài khoản) → Phân công Thư ký (vai trò "Thư ký tòa án", người ngẫu nhiên)
 */
export async function phanCongThamPhanThuKy(phien: PhienDangNhap, url: string, tk: TaiKhoan) {
  const m = await moHoSo(phien, url);
  await m.moTab('phan-cong');
  const muc = await moKhoi(m, 'Danh sách quyết định phân công', /^\s*Phân công\s*$/);
  const thamPhan = await lapPhanCong(m, muc, 'Phân công Thẩm phán', /Thẩm phán/, /Thẩm phán chủ tọa|Thẩm phán/, tk.ten, tk.ten);
  await m.choTaiXong(1000);
  const thuKy = await lapPhanCong(m, muc, 'Phân công Thư ký', /Thư ký/, /Thư ký/, undefined, tk.ten);
  return { thamPhan, thuKy };
}

/** BƯỚC 04 · Tòa sơ thẩm · Phân công Thẩm phán, Thư ký, ký logic */
export const buoc04: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 4,
  ten: 'Tòa sơ thẩm · Phân công Thẩm phán, Thư ký, ký logic',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const tk = tkToa(vuAn.toaAn);
    return phanCongThamPhanThuKy(await moPhien(tk), can('urlVuAn', 2), tk);
  },
};
