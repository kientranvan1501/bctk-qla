import { Locator } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { PhienDangNhap } from '../../../common/login.page';
import { TaiKhoan } from '../../../../utils/tai-khoan';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { batDauBang, dongCo, dungSo, kyLogicVaDong, moHoSo } from './chung';

/**
 * Lập một quyết định phân công ở tab "Phân công": "Phân công" › `mau` → (Dùng số) → (Vai trò) → chọn người
 * → mũi tên thêm vào bảng → "Lưu" → "Ký logic" → "Đóng". Bảng đã có dòng `daCo` thì chỉ đọc lại tên.
 * @param nguoi tên người muốn chọn (vd. chủ tài khoản để ký được); bỏ trống = ngẫu nhiên
 */
async function lapPhanCong(m: ManHinh, muc: Locator, mau: string, daCo: RegExp, vaiTro?: RegExp, nguoi?: string): Promise<string> {
  await m.choBang(muc);
  const cu = dongCo(muc, daCo).first();
  if (await cu.count()) return (await m.docCot(cu, 'Người được phân công').catch(() => '')).split('\n')[0];

  await m.nut(muc, 'Phân công').click();
  await m.page.locator('.ant-dropdown:visible').getByText(mau, { exact: true }).click();
  const bm = m.popup(mau);
  await bm.waitFor({ timeout: 30_000 });
  await m.choTaiXong();
  await dungSo(m, bm);
  if (vaiTro && !(await m.docGiaTri('Vai trò', bm).catch(() => ''))) {
    await m.chon(bm, 'Vai trò', vaiTro);
    await m.page.waitForTimeout(800);
  }
  const ten = (await m.chon(bm, 'Tên người được phân công', nguoi ? batDauBang(nguoi) : undefined)).split(' - ')[0].trim();
  await bm.locator('button:has(.anticon-arrow-down)').first().click();
  await bm.locator('.ant-table-row').filter({ hasText: ten }).first().waitFor({ timeout: 15_000 });
  await m.nut(bm, 'Lưu').click();
  await m.choThongBao(/Lưu quyết định thành công|thành công/i);
  await kyLogicVaDong(m, bm);
  return ten;
}

/**
 * [Bước 04 và 12] Tab "Phân công" › "Danh sách quyết định phân công":
 *  Phân công Thẩm phán (người ký = chủ tài khoản) → Phân công Thư ký (vai trò "Thư ký tòa án", người ngẫu nhiên)
 */
export async function phanCongThamPhanThuKy(phien: PhienDangNhap, url: string, tk: TaiKhoan) {
  const m = await moHoSo(phien, url);
  await m.moTab('phan-cong');
  const muc = await m.moMuc('Danh sách quyết định phân công');
  const thamPhan = await lapPhanCong(m, muc, 'Phân công Thẩm phán', /Thẩm phán/, /Thẩm phán chủ tọa|Thẩm phán/, tk.ten);
  await m.choTaiXong(1000);
  const thuKy = await lapPhanCong(m, muc, 'Phân công Thư ký', /Thư ký/, /Thư ký/);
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
