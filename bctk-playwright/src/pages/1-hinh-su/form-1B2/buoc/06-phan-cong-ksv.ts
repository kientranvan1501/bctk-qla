import { test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { ngay } from '../../../../utils/fake-data';
import { dienOTrong, dongCo, moHoSo } from './chung';

/**
 * BƯỚC 06 · Tòa sơ thẩm · Phân công Kiểm sát viên tham gia phiên họp
 *
 *  1. Tab "Phân công" › "Thành phần thẩm phán chủ trì phiên họp" → "Thêm kiểm sát viên"
 *  2. Chọn kiểm sát viên (ngẫu nhiên) · Số quyết định (ngẫu nhiên) · Ngày quyết định hôm nay → lưu
 * Bảng đã có dòng "Kiểm sát viên" thì chỉ đọc lại.
 */
export const buoc06: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 6,
  ten: 'Tòa sơ thẩm · Phân công Kiểm sát viên tham gia phiên họp',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const m = await moHoSo(await moPhien(tkToa(vuAn.toaAn)), can('urlVuAn', 2));
    await m.moTab('phan-cong');
    const muc = await m.moMuc('Thành phần thẩm phán chủ trì phiên họp');
    await m.choBang(muc);
    const cu = dongCo(muc, /Kiểm sát viên/).first();
    if (await cu.count()) return { kiemSatVien: (await m.docCot(cu, 'Người được phân công').catch(() => '')).split('\n')[0] };

    await m.nut(muc, /Thêm kiểm sát viên/).click();
    const p = m.popup(/kiểm sát viên/i);
    await p.waitFor({ timeout: 30_000 });
    await m.choTaiXong();
    const daDien = await dienOTrong(m, p, { 'ngày': ngay(0) });
    test.info().annotations.push({ type: 'Phân công KSV', description: daDien.join(' · ') });
    await p.locator('button').filter({ hasText: /^\s*(Lưu|Thêm|Xác nhận|Phân công|Thêm mới)\s*$/ }).last().click();
    await m.choThongBao(/thành công/i);
    await p.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
    await m.choTaiXong(1500);
    const moi = dongCo(muc, /Kiểm sát viên/).first();
    await moi.waitFor({ timeout: 15_000 });
    return { kiemSatVien: (await m.docCot(moi, 'Người được phân công').catch(() => '')).split('\n')[0] };
  },
};
