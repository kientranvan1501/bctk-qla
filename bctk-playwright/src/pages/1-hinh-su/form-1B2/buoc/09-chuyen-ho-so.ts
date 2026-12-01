import { test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2, laPhucTham } from '../cau-hinh-1B2';

/**
 * BƯỚC 09 · Tòa sơ thẩm · Chuyển hồ sơ lên tòa trên
 *
 *  1. Vụ việc › Hình sự › Đề nghị áp dụng BPXLCH › Quản lý án sơ thẩm › Hồ sơ chuyển đi
 *  2. Tab "Kháng cáo, kháng nghị" (luồng kháng cáo / kháng nghị) hoặc "Khiếu nại, kiến nghị" (luồng khiếu nại / kiến nghị)
 *  3. Tìm mã hồ sơ → dòng "Chưa chuyển": tích chọn → "Chuyển hồ sơ đi" (cảnh báo → "Vẫn chuyển")
 */
export const buoc09: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 9,
  ten: 'Tòa sơ thẩm · Chuyển hồ sơ lên tòa trên',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const phien = await moPhien(tkToa(vuAn.toaAn));
    const m = new ManHinh(phien.page);
    const ma = can('maVuAnHeThong', 2);
    await phien.vao('vu-an/de-nghi-bpxlch/so-tham/ho-so-chuyen-di');
    await m.choTaiXong(2000);
    const tenTab = laPhucTham(vuAn.loai) ? 'Kháng cáo, kháng nghị' : 'Khiếu nại, kiến nghị';
    const tab = m.page.locator('[role=tab], .ant-segmented-item, .ant-radio-button-wrapper').filter({ hasText: new RegExp(`^\\s*${tenTab}\\s*$`) }).first();
    if (await tab.count()) {
      await tab.click();
      await m.choTaiXong(1500);
    }
    await m.timKiem(/Nhập|Tìm/, ma).catch(() => undefined);
    const dong = await m.dong(m.page, ma);
    if (/Chưa chuyển/.test(await dong.innerText())) {
      const nutDong = dong.locator('button, a').filter({ hasText: /^\s*Chuyển( hồ sơ)?( đi)?\s*$/ }).first();
      if (await nutDong.count()) await nutDong.click();
      else {
        await dong.locator('input[type=checkbox]').first().check();
        await m.nut(m.page, /Chuyển hồ sơ đi|Chuyển hồ sơ/).click();
      }
      // Cảnh báo chưa hết thời hạn / xác nhận chuyển
      for (let i = 0; i < 3; i++) {
        const hop = m.page.locator('.ant-modal-wrap:visible .ant-modal, .ant-popover:visible').last();
        if (!(await hop.waitFor({ timeout: 5_000 }).then(() => true).catch(() => false))) break;
        const nut = hop.locator('button').filter({ hasText: /^\s*(Vẫn chuyển|Chuyển|Xác nhận|Đồng ý|OK|Chuyển hồ sơ)\s*$/ }).last();
        if (!(await nut.count())) break;
        await nut.click();
        await m.page.waitForTimeout(800);
      }
      // Khiếu nại, kiến nghị: chuyển xong không hiện thông báo → kiểm trạng thái dòng ở dưới
      await m.choThongBao(/thành công/i, 15_000).catch(() => undefined);
      await m.choTaiXong(1500);
    }
    const sau = await m.dong(m.page, ma);
    const chu = (await sau.innerText()).replace(/\s+/g, ' ');
    test.info().annotations.push({ type: 'Hồ sơ chuyển đi', description: chu.slice(0, 300) });
    if (/Chưa chuyển/.test(chu)) throw new Error(`Đã bấm chuyển nhưng ${ma} vẫn "Chưa chuyển"`);
    return { daChuyen: true };
  },
};
