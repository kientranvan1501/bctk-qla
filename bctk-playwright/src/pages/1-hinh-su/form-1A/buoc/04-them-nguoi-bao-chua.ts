import { Locator, expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { BiHai, TrangThai1A, VuNguon, dsBaoChua, dsBiCan } from '../cau-hinh-1A';
import { hoTen, ngay } from '../../../../utils/fake-data';
import { moVuAn, ngauNhien, ngayNtg, ngaySinh, oNtg, soNgauNhien } from './chung';

/**
 * BƯỚC 04 · Thêm người tham gia tố tụng: MỘT Người bào chữa cho một bị can bất kỳ (hướng dẫn bước 4)
 *
 *  1. Mở lại chi tiết vụ án (BẮT BUỘC tải lại: bị can vừa thêm ở bước 03 chỉ hiện trong ô "Bào chữa cho"
 *     sau khi tải lại trang) → tab "Thụ lý" → mục "Người tham gia tố tụng" → "Thêm mới"
 *  2. Cá nhân · Tư cách tham gia tố tụng "Người bào chữa" → "+ Thêm tư cách"
 *     → Vai trò người bào chữa: Tư cách (ngẫu nhiên) · Bào chữa cho = một bị can ngẫu nhiên trong số bước 03 đã thêm
 *  3. Họ và tên, Ngày sinh, Số định danh, Ngày cấp, Nơi cấp, Giới tính — ngẫu nhiên
 *     (ô ngày ghi "mm/dd/yyyy" nhưng chỉ nhận dd/mm/yyyy)
 *  4. Thông tin địa chỉ, khối đầu tiên: số nhà · Thành phố Hà Nội · xã/phường ngẫu nhiên
 *  5. "Thêm vào danh sách" → "Đã lưu người tham gia tố tụng" → "Đóng"
 *
 * Vụ có bao nhiêu bị can cũng chỉ thêm một người bào chữa.
 *
 * BCTK_BI_HAI_DUOI_18_1A=1 → trước người bào chữa thêm MỘT Bị hại là người dưới 18 tuổi (themBiHaiDuoi18 bên dưới).
 */
const coBiHaiDuoi18 = () => process.env.BCTK_BI_HAI_DUOI_18_1A === '1';

export const buoc04: Buoc<VuNguon, TrangThai1A> = {
  so: 4,
  ten: 'Thêm một người bào chữa cho một bị can bất kỳ',
  huongDan: '4',
  chay: async ({ vuAn, tt, moPhien, tkToa, can }) => {
    const cacBiCan = dsBiCan(tt);
    if (!cacBiCan.length) throw new Error('Chưa có bị can nào — chạy lại Bước 03 trước');
    const m = await moVuAn(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    await m.moTab('thu-ly');
    const muc = await m.moMuc('Người tham gia tố tụng');
    const biHai = coBiHaiDuoi18() ? await themBiHaiDuoi18(m, muc, tt.biHai) : tt.biHai;
    // Lượt trước đã thêm người bào chữa → không thêm nữa (bảng HTML thường, không phải bảng antd)
    if (await muc.locator('tbody tr').filter({ hasText: 'Người bào chữa' }).count()) return { dsBaoChua: dsBaoChua(tt), biHai };
    const tenBiCan = ngauNhien(cacBiCan).ten;

    await m.nut(muc, 'Thêm mới').click();
    const d = m.popup('Thêm người tham gia tố tụng');
    await d.waitFor({ timeout: 30_000 });
    await m.choTaiXong();

    // ── Tư cách: "Người bào chữa" (select thường) → "+ Thêm tư cách" mở khối "Vai trò người bào chữa" ──
    await d.locator('select').first().selectOption({ label: 'Người bào chữa' });
    await m.nut(d, /Thêm tư cách/).click();
    const khungTuCach = d.locator('div').filter({ has: m.page.getByText(/^\s*Tư cách\s*\*?\s*$/) }).filter({ has: m.page.locator('.ant-select') }).last();
    await khungTuCach.waitFor({ timeout: 10_000 });
    const tuCachBaoChua = await m.chonTrong(khungTuCach);
    const khungBaoChua = d.locator('div').filter({ has: m.page.getByText(/^\s*Bào chữa cho\s*\*?\s*$/) }).filter({ has: m.page.locator('.ant-select') }).last();
    // Select nhiều lựa chọn, không gõ tìm được (readonly) → mở, bấm mục theo title, kiểm đã thành thẻ; chưa ăn thì thử lại
    const theBC = khungBaoChua.locator('.ant-select-selection-item').filter({ hasText: tenBiCan }).first();
    const idDs = await khungBaoChua.locator('input[aria-controls]').first().getAttribute('aria-controls');
    const dsBC = m.page.locator('.ant-select-dropdown').filter({ has: m.page.locator(`[id="${idDs}"]`) });
    for (let lan = 0; lan < 3 && !(await theBC.isVisible().catch(() => false)); lan++) {
      if (!(await dsBC.isVisible().catch(() => false))) await khungBaoChua.locator('.ant-select-selector').first().click();
      const mucBC = dsBC.locator(`.ant-select-item-option[title="${tenBiCan}"]`).first();
      await mucBC.waitFor({ timeout: 10_000 });
      await m.page.waitForTimeout(400);
      await mucBC.click({ timeout: 5_000 }).catch(() => undefined);
      await m.page.waitForTimeout(600);
    }
    await expect(theBC, `"Bào chữa cho" chưa chọn được ${tenBiCan}`).toBeVisible({ timeout: 5_000 });
    // Đóng danh sách bằng cách bấm vào nhãn (Escape sẽ đóng cả drawer)
    if (await dsBC.isVisible().catch(() => false)) await d.getByText(/^\s*Bào chữa cho\s*\*?\s*$/).first().click();

    // ── Thông tin cá nhân ──
    const nguoiBaoChua = hoTen();
    await oNtg(d, 'Họ và tên', 'input[placeholder="Họ và tên"]').fill(nguoiBaoChua);
    // Ô ngày: không lọc theo placeholder (Ngày sinh đã đổi sang "dd/mm/yyyy hoặc yyyy" → lọc cũ trúng ô Ngày cấp, ngày sinh bỏ trống)
    await ngayNtg(oNtg(d, 'Ngày tháng năm sinh', 'input'), ngaySinh());
    await oNtg(d, 'Số định danh cá nhân', 'input[placeholder="Nhập dữ liệu"]').fill('0' + soNgauNhien(11));
    await ngayNtg(oNtg(d, 'Ngày cấp', 'input'), ngay(-(365 + Math.floor(Math.random() * 1500))));
    await oNtg(d, 'Nơi cấp', 'input[placeholder="Nơi cấp"]').fill('Cục Cảnh sát QLHC về TTXH');
    await oNtg(d, 'Giới tính', 'select').selectOption(ngauNhien(['NAM', 'NU']));

    // ── Địa chỉ: khối đầu tiên ──
    const diaChi = d.locator('.addr-block-row').first();
    await d.locator('input[placeholder="Số nhà, tên đường, tổ/thôn..."]').first().fill(`Số ${1 + Math.floor(Math.random() * 200)} ${ngauNhien(['Lê Duẩn', 'Trần Phú', 'Kim Mã', 'Láng Hạ'])}`);
    // Tỉnh/TP, Xã/Phường là ô chọn có tìm kiếm (ant-select, từ 11/2026; trước là <select>), nằm trong khối .fld chứ không phải .ant-form-item
    const oDiaChi = (nhan: RegExp) => diaChi.locator('.fld').filter({ has: m.page.locator('label', { hasText: nhan }) }).first();
    await m.chonTrong(oDiaChi(/^\s*Tỉnh\/Thành phố/), 'Thành phố Hà Nội');
    await m.page.waitForTimeout(800);
    await m.chonTrong(oDiaChi(/^\s*(Xã|Phường)/));

    await m.nut(d, /Thêm vào danh sách/).click();
    await m.choThongBao(/Đã lưu người tham gia tố tụng/);
    await m.nut(d, 'Đóng').click();
    await d.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
    await expect(muc.locator('tbody tr').filter({ hasText: nguoiBaoChua }).first(), 'Người bào chữa chưa vào bảng').toBeVisible({ timeout: 15_000 });
    return { dsBaoChua: [{ ten: nguoiBaoChua, tuCach: tuCachBaoChua, biCan: tenBiCan }], biHai };
  },
};

/**
 * Thêm MỘT Bị hại là người dưới 18 tuổi (vụ mua bán người…):
 *  "Thêm mới" → Cá nhân · Tư cách "Bị hại" (chọn xong tự thành thẻ; chưa thành thẻ thì "+ Thêm tư cách")
 *  → Thông tin chung (Bị hại): "Độ tuổi bị tác động (theo BCTK-1G)" = mục dưới 18 tuổi (ưu tiên "từ đủ 16 đến dưới 18")
 *  → Họ tên, Ngày sinh (17 tuổi), Số định danh, Giới tính, địa chỉ khối đầu → "Thêm vào danh sách".
 * Đã có bị hại (state + bảng) thì không thêm lại.
 */
async function themBiHaiDuoi18(m: ManHinh, muc: Locator, cu?: BiHai): Promise<BiHai> {
  if (cu && (await muc.locator('tbody tr').filter({ hasText: cu.ten }).count())) return cu;
  await m.nut(muc, 'Thêm mới').click();
  const d = m.popup('Thêm người tham gia tố tụng');
  await d.waitFor({ timeout: 30_000 });
  await m.choTaiXong();

  await d.locator('select').first().selectOption({ label: 'Bị hại' });
  await m.page.waitForTimeout(800);
  const oDoTuoi = d.locator('div').filter({ has: m.page.getByText(/Độ tuổi bị tác động/) }).filter({ has: m.page.locator('.ant-select') }).last();
  if (!(await oDoTuoi.isVisible().catch(() => false))) await m.nut(d, /Thêm tư cách/).click();
  await oDoTuoi.waitFor({ timeout: 10_000 });

  // Độ tuổi bị tác động: đọc hết các mục rồi chọn mục dưới 18 tuổi
  await oDoTuoi.locator('.ant-select-selector').first().click();
  const idDs = await oDoTuoi.locator('input[aria-controls]').first().getAttribute('aria-controls');
  const dd = m.page.locator('.ant-select-dropdown').filter({ has: m.page.locator(`[id="${idDs}"]`) });
  const cacMuc = dd.locator('.ant-select-item-option');
  await cacMuc.first().waitFor({ timeout: 10_000 });
  await m.page.waitForTimeout(400);
  const ds = (await cacMuc.allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim());
  test.info().annotations.push({ type: 'Độ tuổi bị tác động (các mục)', description: ds.join(' | ') });
  const doTuoi =
    ds.find(x => /16/.test(x) && /18/.test(x)) ?? ds.find(x => /dưới\s*18|chưa thành niên/i.test(x)) ?? ds.find(x => /dưới\s*16/i.test(x));
  if (!doTuoi) throw new Error(`"Độ tuổi bị tác động" không có mục dưới 18 tuổi: ${ds.join(' | ')}`);
  await cacMuc.filter({ hasText: doTuoi }).first().click();
  await expect(oDoTuoi.locator('.ant-select-selection-item').first(), 'Chưa chọn được độ tuổi bị tác động').not.toBeEmpty();

  // 17 tuổi (14 nếu mục chỉ có "dưới 16") tính đến hôm nay, cách sinh nhật vài tháng
  const tuoi = /16/.test(doTuoi) && /18/.test(doTuoi) ? 17 : /dưới\s*16/i.test(doTuoi) ? 14 : 17;
  const sinh = new Date();
  sinh.setFullYear(sinh.getFullYear() - tuoi);
  sinh.setDate(sinh.getDate() - 60 - Math.floor(Math.random() * 120));
  const ngaySinhBiHai = `${String(sinh.getDate()).padStart(2, '0')}/${String(sinh.getMonth() + 1).padStart(2, '0')}/${sinh.getFullYear()}`;

  const gioiTinh = ngauNhien(['NAM', 'NU']);
  const ten = hoTen();
  await oNtg(d, 'Họ và tên', 'input').fill(ten);
  await ngayNtg(oNtg(d, 'Ngày tháng năm sinh', 'input'), ngaySinhBiHai);
  await oNtg(d, 'Số định danh cá nhân', 'input[placeholder="Nhập dữ liệu"]').fill('0' + soNgauNhien(11));
  await ngayNtg(oNtg(d, 'Ngày cấp', 'input'), ngay(-(30 + Math.floor(Math.random() * 300))));
  await oNtg(d, 'Nơi cấp', 'input[placeholder="Nơi cấp"]').fill('Cục Cảnh sát QLHC về TTXH');
  await oNtg(d, 'Giới tính', 'select').selectOption(gioiTinh).catch(() => undefined);
  const ngheNghiep = oNtg(d, 'Nghề nghiệp', 'select');
  if (await ngheNghiep.isVisible().catch(() => false)) await ngheNghiep.selectOption({ label: 'Học sinh' }).catch(() => undefined);

  const diaChi = d.locator('.addr-block-row').first();
  await d.locator('input[placeholder="Số nhà, tên đường, tổ/thôn..."]').first().fill(`Số ${1 + Math.floor(Math.random() * 200)} ${ngauNhien(['Lê Duẩn', 'Trần Phú', 'Kim Mã', 'Láng Hạ'])}`);
  const oDiaChi = (nhan: RegExp) => diaChi.locator('.fld').filter({ has: m.page.locator('label', { hasText: nhan }) }).first();
  await m.chonTrong(oDiaChi(/^\s*Tỉnh\/Thành phố/), 'Thành phố Hà Nội');
  await m.page.waitForTimeout(800);
  await m.chonTrong(oDiaChi(/^\s*(Xã|Phường)/));

  await m.nut(d, /Thêm vào danh sách/).click();
  await m.choThongBao(/Đã lưu người tham gia tố tụng/);
  await m.nut(d, 'Đóng').click();
  await d.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
  await expect(muc.locator('tbody tr').filter({ hasText: ten }).first(), 'Bị hại chưa vào bảng').toBeVisible({ timeout: 15_000 });
  return { ten, ngaySinh: ngaySinhBiHai, doTuoi, gioiTinh: gioiTinh === 'NAM' ? 'Nam' : 'Nữ' };
}
