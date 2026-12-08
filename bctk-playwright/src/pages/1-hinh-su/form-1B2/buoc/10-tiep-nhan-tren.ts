import { expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh, chuaChu, dungChu } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2, laPhucTham } from '../cau-hinh-1B2';
import { hoTen, ngay } from '../../../../utils/fake-data';
import { dienOTrong } from './chung';
import { TAI_LIEU_1B2 } from './02-tiep-nhan';
import { batUrl } from '../../form-1A/buoc/chung';

/**
 * BƯỚC 10 · Tòa trên (TP Hà Nội) · Tiếp nhận hồ sơ chuyển đến, mở hồ sơ để thụ lý
 *
 *  Kháng cáo / kháng nghị: Vụ việc › Hình sự › Đề nghị áp dụng BPXLCH › Quản lý án phúc thẩm › Hồ sơ chuyển đến
 *  Khiếu nại / kiến nghị:  … › Khiếu nại kiến nghị (thay cho Quản lý án phúc thẩm)
 *  1. Tìm theo mã hồ sơ sơ thẩm / tên bị can → mở hồ sơ
 *  2. Đối chiếu đầu mục: bấm mọi nút "Đủ" chưa xanh
 *  3. "Biên bản giao nhận" → họ tên bên giao → "Lưu" → "Đóng"
 *  4. Tài liệu: tệp mẫu · loại "… Biên bản giao nhận" → "Thêm mới"
 *  5. Nút mở hồ sơ để thụ lý → ghi link hồ sơ ở tòa trên
 */
export const buoc10: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 10,
  ten: 'Tòa trên · Tiếp nhận hồ sơ chuyển đến, mở hồ sơ để thụ lý',
  chay: async ({ vuAn, tt, moPhien, tkToa, can }) => {
    if (tt.urlVuAnTren) return;
    const phien = await moPhien(tkToa(vuAn.toaTren));
    const m = new ManHinh(phien.page);
    const ma = can('maVuAnHeThong', 2);
    const tenBiCan = can('tenBiCan', 1);
    if (laPhucTham(vuAn.loai)) await phien.vao('vu-an/de-nghi-bpxlch/phuc-tham/ho-so-chuyen-den');
    else {
      // Khiếu nại kiến nghị: đi qua menu (chưa biết URL vào thẳng)
      await phien.vao('dashboard');
      await m.moMenu('Vụ việc', 'Hình sự', 'Đề nghị áp dụng BPXLCH', 'Khiếu nại kiến nghị', 'Hồ sơ tiếp nhận');
      test.info().annotations.push({ type: 'URL hồ sơ tiếp nhận KNKN', description: m.page.url() });
    }
    await m.choTaiXong(2000);
    await m.timKiem(/Tìm kiếm|Nhập/, tenBiCan).catch(() => undefined);
    const hoSo = await m.dong(m.page, chuaChu(tenBiCan));
    const chuHoSo = (await hoSo.innerText()).replace(/\s+/g, ' ');
    test.info().annotations.push({ type: 'Hồ sơ chuyển đến', description: chuHoSo.slice(0, 300) });

    /** Khiếu nại kiến nghị: hồ sơ giải quyết nằm ở menu "Hồ sơ giải quyết" → tìm theo tên bị can, mở, lấy link */
    const moHoSoGiaiQuyet = async () => {
      await phien.vao('dashboard');
      await m.moMenu('Vụ việc', 'Hình sự', 'Đề nghị áp dụng BPXLCH', 'Khiếu nại kiến nghị', 'Hồ sơ giải quyết');
      await m.choTaiXong(2000);
      await m.timKiem(/Tìm kiếm|Nhập/, tenBiCan).catch(() => undefined);
      const dong = await m.dong(m.page, chuaChu(tenBiCan));
      // Dòng không có link/nút: cả dòng bấm được → bấm vào mã hồ sơ (VVXL26-…)
      const url = await batUrl(m.page, /chi-tiet\?id=/, async () => {
        await dong.getByText(/^\s*VVXL\d{2}-\d+\s*$/).first().click({ timeout: 5_000 })
          .catch(() => dong.locator('td').first().click());
      });
      if (!url) throw new Error(`Không mở được hồ sơ giải quyết của ${tenBiCan} (đang ở ${m.page.url()})`);
      return { urlVuAnTren: url.replace(/\?.*$/, `?id=${new URL(url).searchParams.get('id')}`) };
    };
    // Lượt trước đã "Chuyển giải quyết" (hồ sơ tiếp nhận "Đã thụ lý") → vào thẳng hồ sơ giải quyết
    if (!laPhucTham(vuAn.loai) && /Đã thụ lý/.test(chuHoSo)) return moHoSoGiaiQuyet();

    await hoSo.locator('strong, a, .ant-typography').filter({ hasText: new RegExp(`${ma}|${tenBiCan}`) }).first().click()
      .catch(() => hoSo.getByText(/Xem chi tiết/).first().click());
    // Phúc thẩm: …/ho-so-chuyen-den/chi-tiet/<id> · Khiếu nại kiến nghị: …/khieu-nai-xlch/tiep-nhan-ho-so/chi-tiet?id=…
    await m.page.waitForURL(/(ho-so-chuyen-den|tiep-nhan-ho-so)\/chi-tiet/, { timeout: 60_000 });
    await m.choTaiXong(2000);

    // Phúc thẩm: "Thụ lý phúc thẩm" · Khiếu nại kiến nghị: "Chuyển giải quyết" (sau khi ký biên bản giao nhận)
    const nutMo = m.page.locator('button').filter({ hasText: /Mở (vụ án|hồ sơ).*thụ lý|^\s*Thụ lý (phúc thẩm|giải quyết|hồ sơ)?\s*$|^\s*Chuyển giải quyết\s*$/ }).first();
    await expect(nutMo.or(m.nut(m.page, 'Tiếp nhận hồ sơ')).or(m.nut(m.page, 'Biên bản giao nhận')).first()).toBeVisible({ timeout: 30_000 });
    if (!(await nutMo.isVisible())) {
      const cacNutDu = m.page.locator('button:not([disabled])').filter({ hasText: dungChu('Đủ') });
      for (let i = 0; i < (await cacNutDu.count()); i++) {
        const nutDu = cacNutDu.nth(i);
        const daXanh = await nutDu.evaluate(e => {
          const [r, g, b] = (getComputedStyle(e).backgroundColor.match(/\d+/g) ?? []).map(Number);
          return g > 120 && r < 100 && b < 120;
        });
        if (!daXanh) {
          await nutDu.click();
          await m.page.waitForTimeout(400);
        }
      }
      const nutBienBan = m.nut(m.page, 'Biên bản giao nhận');
      if ((await nutBienBan.isVisible().catch(() => false)) && (await nutBienBan.isEnabled())) {
        await nutBienBan.click();
        const bb = m.popup(/Biên bản về việc giao, nhận/);
        await bb.waitFor({ timeout: 30_000 });
        await m.choTaiXong();
        const hoTenGiao = m.oTheoNhan(/Họ tên bên giao/, bb);
        if (await hoTenGiao.locator('.ant-select').count()) await m.chonTrong(hoTenGiao);
        else if (await hoTenGiao.locator('input').count()) await hoTenGiao.locator('input').first().fill(hoTen());
        // Khiếu nại kiến nghị: thêm số biên bản, chức vụ hai bên, nội dung bàn giao…
        await dienOTrong(m, bb, { 'giờ': null, 'ngày': ngay(0), 'chức vụ': 'Thư ký Tòa án', 'chức danh': 'Thẩm phán', 'họ tên': hoTen() });
        await m.nut(bb, 'Lưu').click();
        const daLuu = m.popup('Đã lưu biên bản giao nhận');
        if (await daLuu.waitFor({ timeout: 30_000 }).then(() => true).catch(() => false)) await m.nut(daLuu, 'Đóng').click();
        await m.choTaiXong();
      }
      const khung = m.page.locator('.ant-tabs-tabpane-active').filter({ has: m.page.locator('button').filter({ hasText: dungChu('Chọn tệp') }) }).last();
      if (await khung.count()) {
        const bangTep = m.page.locator('.ant-table-wrapper').filter({ hasText: 'Tên tệp' }).last();
        if (!(await bangTep.locator('tbody tr').filter({ hasText: /Biên bản giao nhận/ }).count())) {
          await khung.scrollIntoViewIfNeeded();
          await m.chonTrong(khung.locator('.ant-select').first(), /Biên bản giao nhận/);
          await khung.locator('input[type=file]').first().setInputFiles(TAI_LIEU_1B2);
          await m.choThongBao(/Tải lên tệp thành công/).catch(() => undefined);
          await m.nut(khung, 'Thêm mới').click();
          await m.choThongBao(/Đã (lưu|thêm) tài liệu/);
        }
      }
    }
    // Khiếu nại kiến nghị: biên bản lập xong phải "Ký biên bản giao nhận" thì hồ sơ mới hết "Đang xử lý"
    const nutKyBB = m.page.locator('button').filter({ hasText: /^\s*Ký biên bản giao nhận\s*$/ }).first();
    if (await nutKyBB.isVisible().catch(() => false)) {
      await nutKyBB.click();
      await m.dongYTatCaXacNhan();
      const hopKy = m.page.locator('.ant-modal-wrap:visible .ant-modal').filter({ has: m.page.locator('button').filter({ hasText: /Ký logic/ }) }).last();
      if (await hopKy.waitFor({ timeout: 8_000 }).then(() => true).catch(() => false)) {
        await hopKy.locator('button').filter({ hasText: /Ký logic/ }).first().click();
        await m.dongYTatCaXacNhan();
      }
      await m.choThongBao(/thành công/i, 60_000).catch(() => undefined);
      await m.page.keyboard.press('Escape').catch(() => undefined);
      await m.choTaiXong(2000);
      await m.page.reload();
      await m.choTaiXong(2500);
    }
    // Khiếu nại kiến nghị: "Danh sách tài liệu" → "Tải tài liệu" (tệp mẫu)
    const nutTaiTL = m.page.locator('button').filter({ hasText: /^\s*Tải tài liệu\s*$/ }).first();
    if ((await nutTaiTL.isVisible().catch(() => false)) && (await m.page.getByText(/Danh sách tài liệu \(0\)/).count())) {
      await nutTaiTL.click();
      const hopTL = m.page.locator('.ant-modal-wrap:visible .ant-modal, .ant-drawer-open .ant-drawer-content').last();
      await hopTL.waitFor({ timeout: 15_000 });
      await m.choTaiXong();
      await hopTL.locator('input[type=file]').first().setInputFiles(TAI_LIEU_1B2);
      await m.page.waitForTimeout(1500);
      const daDienTL = await dienOTrong(m, hopTL, { 'ngày': ngay(0), 'số trang': '12', 'bút lục': '12' });
      test.info().annotations.push({ type: 'Tải tài liệu', description: `${(await hopTL.innerText()).replace(/\s+/g, ' ').slice(0, 300)} — điền: ${daDienTL.join(' · ')}` });
      await hopTL.locator('button').filter({ hasText: /^\s*(Lưu|Tải lên|Thêm|Thêm mới|Xác nhận)\s*$/ }).last().click();
      await m.choThongBao(/thành công|Đã (lưu|thêm)/i).catch(() => undefined);
      await m.choTaiXong(1500);
    }
    const cacNut = (await m.page.locator('main button:visible').allInnerTexts()).map(s => s.trim()).filter(Boolean);
    test.info().annotations.push({ type: 'Nút trên hồ sơ', description: cacNut.join(' | ') });
    await nutMo.waitFor({ timeout: 30_000 });
    const url = await batUrl(m.page, /chi-tiet\?id=/, async () => {
      await nutMo.click();
      // "Chuyển giải quyết" hỏi lại: "Hệ thống sinh hồ sơ giải quyết… Hủy | Chuyển"
      const hoi = m.popup(/^\s*Chuyển giải quyết/);
      if (await hoi.waitFor({ timeout: 5_000 }).then(() => true).catch(() => false)) {
        await hoi.locator('button').filter({ hasText: /^\s*Chuyển\s*$/ }).first().click();
        await m.page.waitForTimeout(2500);
        const tb = (await m.page.locator('.ant-message-notice, .ant-notification-notice, .ant-modal-confirm').allInnerTexts()).join(' | ');
        test.info().annotations.push({ type: 'Sau "Chuyển giải quyết"', description: tb || '(không có thông báo)' });
      }
    });
    // Khiếu nại kiến nghị: "Chuyển" xong trang không tự sang hồ sơ giải quyết → mở qua danh sách
    if (!url && !laPhucTham(vuAn.loai)) {
      await m.choTaiXong(2000);
      return moHoSoGiaiQuyet();
    }
    if (!url) throw new Error(`Bấm "${await nutMo.innerText()}" nhưng không sang hồ sơ ở tòa trên (đang ở ${m.page.url()})`);
    const id = new URL(url).searchParams.get('id');
    const urlVuAnTren = url.replace(/\?.*$/, `?id=${id}`);
    return { urlVuAnTren };
  },
};
