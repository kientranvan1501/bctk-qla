import { Locator, expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh, dungChu } from '../../../base.page';
import { TEN_LOAI_1B2, TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { hoTen, ngay, so8 } from '../../../../utils/fake-data';
import { dienOTrong, dungSo, moHoSo } from './chung';

const TIEU_DE_KHOI = { 'khang-cao': 'Đơn kháng cáo', 'khang-nghi': 'Quyết định kháng nghị' } as const;
const MAU_THONG_BAO = { 'khang-cao': 'Thông báo về việc kháng cáo', 'khang-nghi': 'Thông báo về việc kháng nghị' } as const;

/** Khối "Đơn kháng cáo" / "Quyết định kháng nghị" trong mục "Kháng cáo, kháng nghị" của tab Kết quả */
async function khoiKCKN(m: ManHinh, loai: 'khang-cao' | 'khang-nghi'): Promise<Locator> {
  await m.moTab('ket-qua-so-tham');
  const muc = await m.moMuc('Kháng cáo, kháng nghị');
  const khac = loai === 'khang-cao' ? 'khang-nghi' : 'khang-cao';
  const khoi = muc
    .locator('div')
    .filter({ has: m.page.getByText(TIEU_DE_KHOI[loai], { exact: true }) })
    .filter({ has: m.page.locator('button').filter({ hasText: dungChu('Thêm mới') }) })
    .filter({ hasNotText: TIEU_DE_KHOI[khac] })
    .last();
  await m.choBang(khoi);
  return khoi;
}

/** Kháng cáo (bị cáo) / kháng nghị (VKS cùng cấp): Thêm mới → Lưu mới → Hợp lệ/Duyệt → Thông báo, ký logic */
async function khangCaoKhangNghi(m: ManHinh, loai: 'khang-cao' | 'khang-nghi', toaAn: string) {
  let khoi = await khoiKCKN(m, loai);
  let soDon = '';
  if (!(await khoi.locator('.ant-table-row').count())) {
    await m.nut(khoi, 'Thêm mới').click();
    const d = m.popup(loai === 'khang-cao' ? /Thêm mới .*kháng cáo/ : /Thêm mới .*kháng nghị/);
    await d.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    soDon = so8();
    await m.ngay(d, 'Ngày tiếp nhận', ngay(0));
    await m.nhap(d, 'Số tiếp nhận', soDon);
    await m.chon(d, 'Hình thức tiếp nhận', /Trực tiếp/);
    if (loai === 'khang-cao') {
      await m.ngay(d, 'Ngày kháng cáo', ngay(0));
      const vaiTro = m.oTheoNhan('Vai trò tố tụng', d);
      if (await vaiTro.isVisible().catch(() => false)) {
        await m.chonTrong(vaiTro, /Bị cáo|Bị can/);
        await m.page.waitForTimeout(800);
      }
      await m.chon(d, 'Tên người kháng cáo');
      await m.page.waitForTimeout(800);
    } else {
      const vks = toaAn.replace(/^Tòa án/, 'Viện kiểm sát');
      const cacVks = await m.cacLuaChon(d, 'Đơn vị kháng nghị');
      await m.chon(d, 'Đơn vị kháng nghị', cacVks.includes(vks) ? vks : undefined);
      await m.nhap(d, 'Tên người kháng nghị', 'Viện trưởng');
      await m.nhap(d, 'Số kháng nghị', so8());
      await m.ngay(d, 'Ngày kháng nghị', ngay(0));
    }
    const daDien = await dienOTrong(m, d, { 'ngày': ngay(0), 'hình thức': /Trực tiếp/ });
    test.info().annotations.push({ type: `${TEN_LOAI_1B2[loai]} — ô tự điền`, description: daDien.join(' · ') });
    for (const chu of ['Toàn bộ bản án', 'Toàn bộ quyết định']) {
      const o = d.locator('label.ant-checkbox-wrapper').filter({ hasText: dungChu(chu) }).first();
      if ((await o.count()) && !(await o.locator('input').isChecked())) await o.click();
    }
    await m.nut(d, /Lưu mới|^\s*Lưu\s*$/).click();
    await m.choThongBao(/thành công/i);
    await d.waitFor({ state: 'hidden', timeout: 30_000 });
    await m.choTaiXong();
    khoi = await khoiKCKN(m, loai);
  }

  // Hợp lệ / Duyệt
  const choXuLy = khoi.locator('.ant-table-row').filter({ hasText: /Chờ xử lý/ }).first();
  if (await choXuLy.count()) {
    const nut = choXuLy.locator('button, a, span').filter({ hasText: /^\s*(Duyệt|Hợp lệ|Xử lý)\s*$/ }).first();
    await nut.click();
    const xacNhan = m.page.locator('.ant-popover:visible, .ant-modal-wrap:visible .ant-modal, .ant-dropdown:visible').last();
    await xacNhan.locator('button, li, span').filter({ hasText: /^\s*(Duyệt|Hợp lệ|Đơn hợp lệ|Xác nhận|Đồng ý)\s*$/ }).first().click();
    await m.choThongBao(/thành công/i);
    await m.choTaiXong();
    khoi = await khoiKCKN(m, loai);
  }

  // Thông báo về việc kháng cáo / kháng nghị
  const muc = await m.moMuc('Kháng cáo, kháng nghị');
  const daCoTB = muc.locator('.ant-table-row').filter({ hasText: MAU_THONG_BAO[loai] }).first();
  if (!(await daCoTB.count())) {
    const dong = khoi.locator('.ant-table-row').filter({ hasText: 'Lập biểu mẫu' }).first();
    await dong.getByText('Lập biểu mẫu', { exact: true }).click();
    await m.page.locator('.ant-dropdown:visible').getByText(/Thông báo về việc kháng/).first().click();
    const bm = m.popup(/Thông báo về việc kháng/);
    await bm.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    await dungSo(m, bm);
    await dienOTrong(m, bm, { 'ngày': ngay(0) });
    const hang = bm.locator('.ant-row').filter({ has: m.page.getByText(/Người liên quan đến kháng (cáo|nghị)/) }).last();
    if (await hang.count()) {
      await m.chonTrong(hang);
      await hang.locator('button:has(.anticon-arrow-down)').first().click();
    }
    await m.nut(bm, 'Lưu').click();
    await m.choThongBao(/Lưu quyết định thành công|thành công/i);
    await m.nut(bm, /Ký logic/).click();
    await m.dongYTatCaXacNhan();
    await m.choThongBao(/Ký logic thành công|thành công/i, 60_000);
    await m.nut(bm, 'Đóng').click().catch(() => undefined);
    await bm.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
  }
  return { soDon };
}

/** Khiếu nại (bị can NCTN) / kiến nghị (VKS cùng cấp): mục "Khiếu nại, kiến nghị áp dụng BPXLCH" → Thêm mới → Lưu → Duyệt */
async function khieuNaiKienNghi(m: ManHinh, loai: 'khieu-nai' | 'kien-nghi') {
  await m.moTab('ket-qua-so-tham');
  const muc = await m.moMuc('Khiếu nại, kiến nghị áp dụng BPXLCH');
  await m.choTaiXong(1500);
  const ten = TEN_LOAI_1B2[loai];
  // Đơn hiện dạng THẺ (không phải bảng): thẻ màu "Khiếu nại" / "Kiến nghị" + tên người + trạng thái + nút Duyệt / Từ chối / Xóa
  const theLoai = muc.locator('.ant-tag').filter({ hasText: dungChu(ten) });
  // Khối sâu nhất chứa cả thẻ loại lẫn phần thân ("Số đơn, văn bản") = cả thẻ đơn, gồm hàng nút Duyệt
  const theDon = () => muc.locator('div').filter({ has: m.page.locator('.ant-tag').filter({ hasText: dungChu(ten) }) }).filter({ hasText: /Số đơn/ }).last();
  let soDon = '';
  if (!(await theLoai.count())) {
    await muc.locator('button').filter({ hasText: loai === 'khieu-nai' ? /Thêm đơn khiếu nại/ : /Thêm .*kiến nghị/ }).first().click();
    const d = m.page.locator('.ant-modal-wrap:visible .ant-modal, .ant-drawer-open .ant-drawer-content').last();
    await d.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    // Loại đơn: Khiếu nại / Kiến nghị
    const loaiDon = d.locator('.ant-radio-wrapper').filter({ hasText: dungChu(ten) }).first();
    if (await loaiDon.count()) await loaiDon.click();
    else {
      const oLoai = m.oTheoNhan(/Loại (đơn|văn bản)/, d);
      if (await oLoai.isVisible().catch(() => false)) await m.chonTrong(oLoai, new RegExp(ten));
    }
    await m.page.waitForTimeout(800);
    soDon = so8().slice(0, 5);
    // Khóa khớp theo thứ tự → các ô bỏ qua / riêng phải đứng trước "ngày", "số"
    const daDien = await dienOTrong(m, d, {
      'từ ngày': null,
      'đến ngày': null,
      'lý do': null,
      'ngày sinh': null,
      'số điện thoại': `09${so8()}`,
      'số định danh': `0${so8()}${so8().slice(0, 3)}`,
      'ngày': ngay(0),
      'số': soDon,
      'tư cách': loai === 'khieu-nai' ? /Bị can|người chưa thành niên/i : /Viện kiểm sát cùng cấp/,
      'cấp': /cùng cấp/,
      'hình thức': /Trực tiếp/,
      'tên cơ quan': 'Viện kiểm sát nhân dân cùng cấp',
      'chức vụ': 'Viện trưởng Viện kiểm sát',
      'người dùng đơn': hoTen(),
      'nội dung': `Nội dung ${ten.toLowerCase()} quyết định áp dụng biện pháp xử lý chuyển hướng`,
    });
    test.info().annotations.push({ type: `${ten} — ô tự điền`, description: daDien.join(' · ') });
    await d.locator('button').filter({ hasText: /^\s*(Lưu|Lưu mới|Lưu thông tin|Thêm mới|Tạo mới)\s*$/ }).last().click();
    // Lưu xong popup đóng, thẻ đơn "Chờ xử lý" hiện (không phải lúc nào cũng có thông báo "thành công")
    await d.waitFor({ state: 'hidden', timeout: 30_000 });
    await expect(theLoai.first(), `Lưu ${ten} xong nhưng không thấy thẻ đơn`).toBeVisible({ timeout: 15_000 });
    await m.choTaiXong();
  }
  // Duyệt: thẻ "Chờ xử lý" → "Duyệt" (xác nhận nếu hỏi) → trạng thái đổi
  const the = theDon();
  if (/Chờ xử lý/.test(await the.innerText())) {
    await the.locator('button').filter({ hasText: /^\s*Duyệt\s*$/ }).first().click();
    const xacNhan = m.page.locator('.ant-popover:visible, .ant-modal-wrap:visible .ant-modal, .ant-popconfirm:visible').last();
    if (await xacNhan.waitFor({ timeout: 5_000 }).then(() => true).catch(() => false)) {
      const nut = xacNhan.locator('button').filter({ hasText: /^\s*(Duyệt|Xác nhận|Đồng ý|OK|Có)\s*$/ }).last();
      if (await nut.count()) await nut.click();
    }
    await expect(the, `${ten} vẫn "Chờ xử lý" sau khi Duyệt`).not.toContainText('Chờ xử lý', { timeout: 30_000 });
  }
  test.info().annotations.push({ type: `${ten} — thẻ đơn`, description: (await theDon().innerText()).replace(/\s+/g, ' ').slice(0, 200) });
  return { soDon };
}

/**
 * BƯỚC 08 · Tòa sơ thẩm · Kháng cáo / kháng nghị / khiếu nại / kiến nghị QĐ áp dụng BPXLCH (theo luồng)
 *
 *  Kháng cáo: tab Kết quả › "Kháng cáo, kháng nghị" › "Đơn kháng cáo" › Thêm mới (bị cáo) → Lưu mới → Hợp lệ
 *             → "Lập biểu mẫu" › Thông báo về việc kháng cáo → Lưu → Ký logic
 *  Kháng nghị: như trên với "Quyết định kháng nghị" (VKS cùng cấp, Viện trưởng)
 *  Khiếu nại / Kiến nghị: tab Kết quả › "Khiếu nại, kiến nghị áp dụng BPXLCH" › Thêm mới → Lưu → Duyệt
 */
export const buoc08: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 8,
  ten: 'Tòa sơ thẩm · Kháng cáo / kháng nghị / khiếu nại / kiến nghị (theo luồng), duyệt',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const m = await moHoSo(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    if (vuAn.loai === 'khang-cao' || vuAn.loai === 'khang-nghi') return khangCaoKhangNghi(m, vuAn.loai, vuAn.toaAn);
    return khieuNaiKienNghi(m, vuAn.loai);
  },
};
