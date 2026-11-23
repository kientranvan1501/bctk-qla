import { Locator } from '@playwright/test';
import { ManHinh } from '../../../base.page';
import { PhienDangNhap } from '../../../common/login.page';
import { dungSo as dungSo5A } from '../../../5-lao-dong/form-5A/buoc/chung';

/**
 * Thao tác màn hình DÙNG CHUNG cho nhiều bước của luồng 2B.
 * Màn chi tiết vụ án dân sự (sơ thẩm và phúc thẩm) giống luồng 5A → dùng lại các hàm của 5A.
 */
export {
  BAN_KY_MAU,
  chonNeuTrong,
  chonNguoiKy,
  daCoBieuMau,
  O_BIEU_MAU,
  gio,
  luuKyBieuMau,
  luuTaiBanKy,
  moVuAn,
  popup,
  themNguoiPhanCong,
} from '../../../5-lao-dong/form-5A/buoc/chung';

/**
 * "Dùng số" cho ô số `nhan`. Giao diện 11/11/2026: nhiều biểu mẫu khóa ô số ("Chưa được cấp số"), bỏ nút "Dùng số",
 * số cấp khi ký → ô khóa thì trả giá trị đang có (thường rỗng), không bấm gì.
 */
export async function dungSo(m: ManHinh, bm: Locator, nhan: string): Promise<string> {
  const ip = m.oTheoNhan(nhan, bm).locator('input').first();
  if (!(await ip.isEnabled().catch(() => true))) return ip.inputValue().catch(() => '');
  return dungSo5A(m, bm, nhan);
}

/**
 * Ô ngày theo nhãn: còn mở thì điền `giaTri`; giao diện 11/11/2026 khóa sẵn ô ngày nhiều biểu mẫu (ngày = ngày ký)
 * → để nguyên. Trả về giá trị trong ô.
 */
export async function ngayNeuMo(m: ManHinh, bm: Locator, nhan: string, giaTri: string): Promise<string> {
  const ip = m.oTheoNhan(nhan, bm).locator('.ant-picker input').first();
  await ip.waitFor({ timeout: 15_000 }).catch(() => undefined);
  if (await ip.isEnabled().catch(() => false)) return m.ngay(bm, nhan, giaTri);
  return ip.inputValue().catch(() => '');
}

/**
 * Ô chọn biểu mẫu `lop` → gõ `tuKhoa` → chọn mục khớp `ten` → bấm `nut` ("Thêm biểu mẫu" / "Thêm mới quyết định").
 * Giao diện 11/11/2026 bỏ mã trong tên mục (trước: "… (47-DS)", nay: "Quyết định đưa vụ án ra xét xử") → chọn theo tên.
 * @returns drawer của biểu mẫu (tiêu đề = tên mục đã chọn)
 */
export async function moBieuMau(m: ManHinh, lop: string, tuKhoa: string, ten: RegExp, nut: string): Promise<Locator> {
  const main = m.page.locator('main');
  const o = main.locator(`.ant-select.${lop}`).first();
  await o.waitFor({ timeout: 30_000 });
  await o.locator('.ant-select-selector').click();
  await o.locator('input').first().fill(tuKhoa).catch(() => undefined);
  const dd = m.page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)').last();
  const muc = dd.locator('.ant-select-item-option').filter({ hasText: ten }).first();
  await muc.waitFor({ timeout: 15_000 });
  const tenMuc = (await muc.innerText()).replace(/\s+/g, ' ').trim();
  await muc.click();
  await m.page.waitForTimeout(500);
  await m.nut(main, nut).click();
  const bm = popupTheoTen(m, tenMuc);
  await bm.waitFor({ timeout: 30_000 });
  await m.choTaiXong(1500);
  return bm;
}
const popupTheoTen = (m: ManHinh, ten: string) =>
  m.page.locator('.ant-modal-wrap:visible .ant-modal, .ant-drawer-open .ant-drawer-content').filter({ hasText: ten }).last();

/** Mở trang danh sách theo menu rồi chờ bảng tải xong */
export async function moDanhSach(phien: PhienDangNhap, ...duong: string[]): Promise<ManHinh> {
  const m = new ManHinh(phien.page);
  // Trang chủ hiện xong đôi khi tự nhảy sang 404 → chờ thấy sidebar, không thấy thì vào lại
  await phien.vaoCho('dashboard', m.page.locator('.sb-book a.nav-item').first());
  await m.moMenu(...duong);
  await m.choBang(m.page.locator('main'));
  return m;
}

export const ngauNhien = <T>(ds: T[]) => ds[Math.floor(Math.random() * ds.length)];
