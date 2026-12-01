import { expect } from '@playwright/test';
import path from 'path';
import { Buoc } from '../../../common/buoc';
import { ManHinh, dungChu } from '../../../base.page';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { DATA_DIR } from '../../../../utils/file-helper';
import { hoTen } from '../../../../utils/fake-data';
import { ORIGIN } from '../../../../../playwright.config';
import { batUrl } from '../../form-1A/buoc/chung';
import { moHoSo } from './chung';

export const TAI_LIEU_1B2 = path.join(DATA_DIR, 'files', 'tai-lieu-mau.pdf');

/**
 * BƯỚC 02 · Tòa sơ thẩm · Tiếp nhận hồ sơ → chuyển thành hồ sơ BPXLCH
 *
 *  1. Mở chi tiết hồ sơ tiếp nhận → bấm "Đủ" ở mọi mục đối chiếu chưa xanh
 *  2. "Biên bản giao nhận" (mẫu 58-NCTN): Tại · Ông (Bà) · Chức vụ · Đại diện bên giao / bên nhận → "Lưu"
 *     → hộp "Đã lưu biên bản giao nhận" → "Đóng"
 *  3. Tài liệu: chọn tệp PDF mẫu · loại "Hồ sơ tiếp nhận - Biên bản giao nhận" → "Thêm mới"
 *  4. "Chuyển đến vụ án" → chi tiết hồ sơ BPXLCH sơ thẩm (ghi link, mã VA…)
 */
export const buoc02: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 2,
  ten: 'Tòa sơ thẩm · Tiếp nhận hồ sơ: đủ tài liệu, biên bản giao nhận, đính kèm, chuyển đến vụ án',
  chay: async ({ vuAn, tt, moPhien, tkToa, can }) => {
    if (tt.urlVuAn) return;
    const phien = await moPhien(tkToa(vuAn.toaAn));
    await phien.vao(can('urlHoSo', 1));
    const m = new ManHinh(phien.page);
    const main = m.page.locator('main');
    const nutBienBan = m.nut(main, 'Biên bản giao nhận');
    const nutChuyen = m.nut(main, /Chuyển đến vụ án/);
    await nutBienBan.or(nutChuyen).first().waitFor({ timeout: 60_000 });
    await m.choTaiXong(1500);

    // 1. "Đủ" — nút đã bấm có nền xanh lá → chỉ bấm nút chưa xanh
    const cacNutDu = main.locator('button:not([disabled])').filter({ hasText: dungChu('Đủ') });
    for (let i = 0; i < (await cacNutDu.count()); i++) {
      const nut = cacNutDu.nth(i);
      const xanh = await nut.evaluate(e => {
        const [r, g, b] = (getComputedStyle(e).backgroundColor.match(/\d+/g) || []).map(Number);
        return g > 120 && r < 100 && b < 120;
      });
      if (!xanh) {
        await nut.click();
        await m.page.waitForTimeout(400);
      }
    }

    // 2. Biên bản giao nhận
    if (await nutBienBan.isVisible().catch(() => false)) {
      await nutBienBan.click();
      const bb = m.popup(/Biên bản về việc giao, nhận hồ sơ/);
      await bb.waitFor({ timeout: 30_000 });
      await m.choTaiXong();
      const o = (khoa: string) => bb.locator(`input[id$="_noiDung_${khoa}"]`).first();
      const dien = async (khoa: string, giaTri: string) => {
        if (!(await o(khoa).count())) return;
        if (!(await o(khoa).inputValue())) await o(khoa).fill(giaTri);
      };
      await dien('NOI_LAP_BIEN_BAN', 'Trụ sở Tòa án');
      await dien('TEN_NGUOI_DAI_DIEN_BEN_GIAO', hoTen());
      await dien('CHUC_VU_CHUC_DANH', 'Điều tra viên');
      await dien('CHUC_VU_NGUOI_DAI_DIEN_BEN_GIAO', 'Cơ quan điều tra');
      await dien('CHUC_VU_NGUOI_DAI_DIEN_BEN_NHAN', 'Tòa án');
      await m.nut(bb, 'Lưu').click();
      await m.choThongBao(/Lưu.*thành công/);
      const daLuu = m.popup(/Đã lưu biên bản giao nhận/);
      if (await daLuu.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false)) {
        await m.nut(daLuu, 'Đóng').click();
        await daLuu.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => undefined);
      }
    }

    // 3. Tài liệu
    const tenTep = path.basename(TAI_LIEU_1B2);
    const dongTep = main.locator('tr').filter({ hasText: tenTep }).first();
    if (!(await dongTep.isVisible().catch(() => false))) {
      const khung = m.page.locator('.ant-tabs-tabpane-active').filter({ has: m.nut(m.page, 'Chọn tệp') }).last();
      await khung.scrollIntoViewIfNeeded();
      await m.chonTrong(khung.locator('.ant-select').first(), /Hồ sơ tiếp nhận - Biên bản giao nhận/);
      await khung.locator('input[type=file]').first().setInputFiles(TAI_LIEU_1B2);
      await m.choThongBao(/Tải lên tệp thành công/).catch(() => undefined);
      await m.nut(khung, 'Thêm mới').click();
      await expect(dongTep, 'Tài liệu chưa vào bảng').toBeVisible({ timeout: 15_000 });
    }

    // 4. Chuyển đến vụ án (bắt URL thoáng qua, app có lúc đẩy sang 404)
    let urlDen: string | null = null;
    for (let lan = 1; lan <= 3 && !urlDen; lan++) {
      const coNut = lan === 1 && (await nutChuyen.waitFor({ timeout: 30_000 }).then(() => true).catch(() => false));
      if (!coNut) {
        await phien.vao(can('urlHoSo', 1));
        await nutChuyen.waitFor({ timeout: 60_000 });
        await m.choTaiXong(1500);
      }
      await nutChuyen.scrollIntoViewIfNeeded();
      urlDen = await batUrl(m.page, /so-tham\/chi-tiet\?id=/, () => nutChuyen.click());
    }
    if (!urlDen) throw new Error(`Bấm "Chuyển đến vụ án" 3 lần vẫn không sang chi tiết hồ sơ (đang ở ${m.page.url()})`);
    const urlVuAn = `${ORIGIN}/qla/vu-an/de-nghi-bpxlch/so-tham/chi-tiet?id=${new URL(urlDen).searchParams.get('id')}`;
    await moHoSo(phien, urlVuAn);
    const maVuAnHeThong = (await main.innerText()).match(/VA\d{2}-\d+/)?.[0] ?? '';
    return { urlVuAn, maVuAnHeThong };
  },
};
