import { expect } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { hoTen, ngay } from '../../../../utils/fake-data';
import { batUrl, soNgauNhien } from '../../form-1A/buoc/chung';

/**
 * BƯỚC 01 · Tòa sơ thẩm · Tạo hồ sơ đề nghị áp dụng BPXLCH, Lưu & tiếp nhận
 *
 *  1. Vụ việc › Hình sự › Đề nghị áp dụng BPXLCH › Quản lý án sơ thẩm › Hồ sơ tiếp nhận → "Tạo mới hồ sơ"
 *  2. Tên bị can (ngẫu nhiên) · Tội danh khởi tố (ngẫu nhiên) · Số / Ngày công văn đề nghị (hôm nay)
 *  3. Biện pháp bị đề nghị áp dụng "Khiển trách" · BPNC "Cấm đi khỏi nơi cư trú", ngày bắt đầu hôm nay, thời hạn (ngày)
 *  4. Tổng số bút lục → "Lưu & tiếp nhận" → "Tạo mới hồ sơ thành công!" → chi tiết hồ sơ (ghi link)
 */
export const buoc01: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 1,
  ten: 'Tòa sơ thẩm · Tạo hồ sơ đề nghị áp dụng BPXLCH, Lưu & tiếp nhận',
  chay: async ({ vuAn, tt, moPhien, tkToa }) => {
    if (tt.urlHoSo) return;
    const phien = await moPhien(tkToa(vuAn.toaAn));
    const m = new ManHinh(phien.page);
    const main = m.page.locator('main');
    await phien.vao('vu-an/de-nghi-bpxlch/so-tham/ho-so-tiep-nhan');
    await m.nut(main, 'Tạo mới hồ sơ').click();
    await m.page.waitForURL(/ho-so-tiep-nhan\/tao-ho-so/, { timeout: 60_000 });
    await main.locator('#tenBiCan').waitFor({ timeout: 60_000 });
    await m.choTaiXong(1000);

    const tenBiCan = hoTen();
    await main.locator('#tenBiCan').fill(tenBiCan);
    const toiDanh = await m.chonTrong(m.oTheoNhan('Tội danh khởi tố', main));
    await main.locator('#soCongVanDeNghi').fill(soNgauNhien(4));
    await m.ngay(main, 'Ngày công văn đề nghị', ngay(0));
    const bienPhap = await m.chon(main, 'Biện pháp bị đề nghị áp dụng', /Khiển trách/);
    await m.chon(main, /^\s*BPNC/, /Cấm đi khỏi nơi cư trú/);
    await m.ngay(main, 'Ngày bắt đầu', ngay(0));
    await main.locator('#thoiHan').fill(String(10 + Math.floor(Math.random() * 20)));
    await main.locator('#tongSoButLuc').fill(soNgauNhien(2));

    const urlHoSo = await batUrl(m.page, /ho-so-tiep-nhan\/chi-tiet\//, async () => {
      await m.nut(main, 'Lưu & tiếp nhận').click();
      await m.choThongBao(/Tạo mới hồ sơ thành công/);
    });
    if (!urlHoSo) throw new Error(`Đã báo tạo hồ sơ thành công nhưng không sang chi tiết hồ sơ (bị can "${tenBiCan}")`);
    if (m.page.url() !== urlHoSo) await phien.vao(urlHoSo);
    await m.choTaiXong(1500);
    await expect(main).toContainText(/TN\d{2}-\d+/, { timeout: 15_000 }).catch(() => undefined);
    const maHoSo = (await main.innerText()).match(/TN\d{2}-\d+/)?.[0] ?? '';
    return { urlHoSo, maHoSo, tenBiCan, toiDanh, bienPhap, loai: vuAn.loai };
  },
};
