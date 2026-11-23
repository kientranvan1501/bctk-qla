import { Locator, expect, test } from '@playwright/test';
import { Buoc } from '../../../common/buoc';
import { ManHinh, dungChu } from '../../../base.page';
import { DonNguon, TrangThai3A } from '../cau-hinh-3A';
import { hoTen, ngay } from '../../../../utils/fake-data';
import { ORIGIN } from '../../../../../playwright.config';

const ngauNhien = <T>(ds: T[]) => ds[Math.floor(Math.random() * ds.length)];
const soNgauNhien = (doDai: number) => Array.from({ length: doDai }, () => Math.floor(Math.random() * 10)).join('');

/**
 * Quan hệ pháp luật (Thống kê) theo thao tác ghi tay 10/11/2026. Các mục nhóm "Vụ án ly hôn" mở tab Yêu cầu
 * dạng ly hôn (con chung, tài sản chung) — lưu tab đó đang bị máy chủ STG trả 500 → dùng mục tranh chấp.
 */
const QUAN_HE_PHAP_LUAT = 'Tranh chấp về chia tài sản sau khi ly hôn';
/** Lý do không tiến hành hòa giải — người dùng chọn mục này khi thao tác */
const LY_DO_KHONG_HOA_GIAI = /^\s*Người bị kiện đã được mời/;

/** Ngày sinh dd/mm/yyyy, năm trong khoảng 1960–2006 (theo hướng dẫn) */
const ngaySinh = () =>
  `${String(1 + Math.floor(Math.random() * 28)).padStart(2, '0')}/${String(1 + Math.floor(Math.random() * 12)).padStart(2, '0')}/${1960 + Math.floor(Math.random() * 47)}`;

/**
 * BƯỚC 01 · Thêm mới đơn khởi kiện (hướng dẫn bước 1–6) — wizard 5 tab trên cùng một form:
 *
 *  Tab 1 "Thông tin đơn": Trực tiếp · ngày làm đơn ngẫu nhiên ≤ ngày nhận
 *        · số tiếp nhận tự sinh (hệ thống chưa sinh thì điền số ngẫu nhiên 5–7 chữ số) · người nhận đơn
 *        · Hôn nhân và gia đình · Đơn khởi kiện · quan hệ pháp luật (Thống kê) = "Tranh chấp về chia tài sản sau khi ly hôn"
 *        · "Không tiến hành hòa giải tại Tòa án" + lý do "Người bị kiện đã được mời…" → Tiếp theo
 *  Tab 2 "Đương sự": Thêm người tham gia → Cá nhân · Người khởi kiện (… → "Lưu & Thêm mới")
 *        → Cá nhân · Người bị kiện (… → "Lưu") → Tiếp theo
 *  Tab 3 "Yêu cầu": Nội dung yêu cầu · Người khởi kiện → "Thêm mới" → Tiếp theo
 *  Tab 4 "Tài liệu đính kèm" → Tiếp theo
 *  Tab 5 "Hoàn thành" → "Xử lý đơn" → sang trang chi tiết đơn (ghi lại link)
 *
 * Wizard là một form liền, đơn chỉ có link sau "Xử lý đơn" → 5 tab gộp thành một bước (mỗi tab một test.step).
 * Ghi chú so với hướng dẫn: checkbox cạnh "Số định danh" nghĩa là "Chưa xác định" (tích vào thì ô bị khóa) nên để KHÔNG tích rồi gõ số.
 */
export const buoc01: Buoc<DonNguon, TrangThai3A> = {
  so: 1,
  ten: 'Thêm mới đơn khởi kiện (Thông tin đơn → Đương sự → Yêu cầu → Tài liệu → Xử lý đơn)',
  huongDan: '1–6',
  chay: async ({ vuAn, tt, moPhien, tkToa }) => {
    // Ô đơn này đã tạo đơn ở lượt trước nhưng chưa chạy hết các bước → không tạo lại, để các bước sau làm tiếp
    if (tt.urlDon) return;

    const phien = await moPhien(tkToa(vuAn.toaAn));
    const m = new ManHinh(phien.page);
    const page = m.page;
    const main = page.locator('main');
    const tiepTheo = async (tabSau: string) => {
      await m.nut(main, 'Tiếp theo').click();
      await expect(page.locator('.ant-steps-item-process'), `Không sang được tab "${tabSau}"`).toContainText(tabSau, { timeout: 30_000 });
      await m.choTaiXong(1000);
    };

    // ── Tab 1 · Thông tin đơn ──
    let lyDoKhongHoaGiai = '';
    const quanHePhapLuat = await test.step('Tab 1 · Thông tin đơn', async () => {
      await phien.vao('quan-ly-don/don-khoi-kien-va-yeu-cau/them-moi');
      await m.oTheoNhan('Hình thức nhận đơn', main).waitFor({ timeout: 60_000 });
      await m.choTaiXong(1500);
      if ((await m.docGiaTri('Hình thức nhận đơn', main)) !== 'Trực tiếp') await m.chon(main, 'Hình thức nhận đơn', 'Trực tiếp');
      await m.ngay(main, 'Ngày làm đơn', ngay(-Math.floor(Math.random() * 10)));
      // HD 2.4: số tiếp nhận do hệ thống tự sinh (có khi điền chậm sau khi trang tải) — chờ tối đa 5s;
      // vẫn trống thì tự điền số ngẫu nhiên 5–7 chữ số
      const oSoTiepNhan = m.oTheoNhan('Số tiếp nhận', main).locator('input').first();
      const daSinh = await expect(oSoTiepNhan).not.toHaveValue('', { timeout: 5_000 }).then(() => true).catch(() => false);
      if (!daSinh) {
        const doDai = 5 + Math.floor(Math.random() * 3);
        await oSoTiepNhan.fill(String(1 + Math.floor(Math.random() * 9)) + soNgauNhien(doDai - 1));
        test.info().annotations.push({ type: 'Số tiếp nhận', description: `Hệ thống chưa sinh số — đã điền ${await oSoTiepNhan.inputValue()}` });
      }
      if (!/Hôn nhân/i.test(await m.docGiaTri('Loại đơn', main))) await m.chon(main, 'Loại đơn', /Hôn nhân/i);
      if ((await m.docGiaTri('Phân loại đơn', main)) !== 'Đơn khởi kiện') await m.chon(main, 'Phân loại đơn', 'Đơn khởi kiện');

      const qhpl = await chonQuanHePhapLuat(m, m.oTheoNhan('Quan hệ pháp luật (Thống kê)', main), QUAN_HE_PHAP_LUAT);
      // "Quan hệ pháp luật chi tiết" tự điền theo mục vừa chọn — giữ nguyên
      await expect(m.oTheoNhan('Quan hệ pháp luật chi tiết', main).locator('input')).not.toHaveValue('', { timeout: 10_000 });

      // "hòa"/"hoà" trên màn viết không thống nhất → khớp cả hai
      const khongHoaGiai = main.locator('.ant-radio-wrapper').filter({ hasText: /^\s*Không tiến hành h(?:òa|oà) giải tại Tòa án\s*$/ }).first();
      if (!(await khongHoaGiai.locator('input').isChecked())) await khongHoaGiai.click();
      await m.oTheoNhan(/Lý do không tiến hành h(?:òa|oà) giải/, main).waitFor({ timeout: 10_000 });
      // Chọn như thao tác tay: bấm ô → bấm dòng chữ lý do. m.chon() hay hụt ở ô này (dropdown vừa mở đã đóng,
      // 10/11/2026) → thử tối đa 3 lần, mỗi lần kiểm tra ô đã nhận giá trị
      const oLyDo = m.oTheoNhan(/Lý do không tiến hành h(?:òa|oà) giải/, main);
      const daChon = oLyDo.locator('.ant-select-selection-item').first();
      for (let lan = 1; !(await daChon.isVisible().catch(() => false)); lan++) {
        await m.page.waitForTimeout(800);
        await oLyDo.locator('.ant-select-selector').first().click();
        const muc = m.page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')
          .filter({ hasText: LY_DO_KHONG_HOA_GIAI }).first();
        const thay = await muc.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false);
        if (thay) await muc.click().catch(() => undefined);
        else await m.page.keyboard.press('Escape').catch(() => undefined);
        await m.page.waitForTimeout(500);
        if (lan >= 3 && !(await daChon.isVisible().catch(() => false))) throw new Error('Không chọn được "Lý do không tiến hành hòa giải"');
      }
      lyDoKhongHoaGiai = ((await daChon.getAttribute('title')) || (await daChon.innerText())).trim();
      await tiepTheo('Đương sự');
      return qhpl;
    });

    // ── Tab 2 · Đương sự ──
    const { nguoiKhoiKien, nguoiBiKien } = await test.step('Tab 2 · Đương sự', async () => {
      await m.nut(main, 'Thêm người tham gia').click();
      const d = m.popup('Thêm mới thành phần tham gia tố tụng');
      await d.waitFor({ timeout: 30_000 });
      await m.choTaiXong();
      const nkk = await themDuongSu(m, d, 'Người khởi kiện', 'Lưu & Thêm mới');
      const nbk = await themDuongSu(m, d, 'Người bị kiện', 'Lưu');
      await d.waitFor({ state: 'hidden', timeout: 30_000 });
      const bang = main.locator('.ant-table-tbody tr.ant-table-row');
      await expect(bang.filter({ hasText: nkk }).first()).toBeVisible({ timeout: 15_000 });
      await expect(bang.filter({ hasText: nbk }).first()).toBeVisible({ timeout: 15_000 });
      await tiepTheo('Yêu cầu');
      return { nguoiKhoiKien: nkk, nguoiBiKien: nbk };
    });

    // ── Tab 3 · Yêu cầu ──
    await test.step('Tab 3 · Yêu cầu (nội dung yêu cầu của người khởi kiện → Thêm mới)', async () => {
      await m.nhap(main, 'Nội dung yêu cầu', ngauNhien([
        'Yêu cầu Tòa án chia tài sản chung sau khi ly hôn theo quy định của pháp luật',
        'Yêu cầu chia quyền sử dụng đất và nhà ở là tài sản chung của vợ chồng sau khi ly hôn',
        'Yêu cầu chia khoản tiền tiết kiệm chung hình thành trong thời kỳ hôn nhân',
      ]));
      await m.chon(main, 'Người khởi kiện', nguoiKhoiKien);
      // "Thêm mới" đưa yêu cầu vừa nhập vào danh sách yêu cầu của đơn
      await m.nut(main, 'Thêm mới').first().click();
      await m.choTaiXong(1000);
      await tiepTheo('Tài liệu đính kèm');
    });

    // ── Tab 4 · Tài liệu đính kèm → Tab 5 · Hoàn thành → Xử lý đơn ──
    return test.step('Tab 4–5 · Tài liệu đính kèm → Hoàn thành → Xử lý đơn', async () => {
      await tiepTheo('Hoàn thành');
      const tomTat = await main.innerText();
      const soTiepNhan = tomTat.match(/Số tiếp nhận\s*\n\s*(\S+)/)?.[1] ?? '';
      const tenDon = tomTat.match(/Tên đơn\s*\n\s*([^\n]+)/)?.[1]?.trim() ?? '';
      await m.nut(main, 'Xử lý đơn').click();
      await page.waitForURL(/don-khoi-kien-va-yeu-cau\/chi-tiet\?id=/, { timeout: 60_000 });
      const id = new URL(page.url()).searchParams.get('id');
      return {
        urlDon: `${ORIGIN}/qla/quan-ly-don/don-khoi-kien-va-yeu-cau/chi-tiet?id=${id}`,
        soTiepNhan,
        tenDon,
        quanHePhapLuat,
        lyDoKhongHoaGiai,
        nguoiKhoiKien,
        nguoiBiKien,
      };
    });
  },
};

/**
 * Ô "Quan hệ pháp luật (Thống kê)" là TreeSelect: cấp 1 có mục lá và nhóm (có mục con).
 * Có `muon` thì gõ tìm đúng mục đó; không thì mở ngẫu nhiên một nhóm rồi chọn ngẫu nhiên một mục lá bên trong.
 */
async function chonQuanHePhapLuat(m: ManHinh, item: Locator, muon?: string): Promise<string> {
  await item.locator('.ant-select-selector').click();
  const dd = m.page.locator('.ant-tree-select-dropdown:not(.ant-select-dropdown-hidden)').last();
  await dd.locator('.ant-select-tree-treenode').nth(1).waitFor({ timeout: 15_000 });
  const nut = dd.locator('.ant-select-tree-treenode:not([aria-hidden])');
  const laNhom = (n: Locator) => n.locator('.ant-select-tree-switcher:not(.ant-select-tree-switcher-noop)');

  let la: Locator;
  if (muon) {
    await item.locator('input').first().fill(muon).catch(() => undefined);
    la = dd.locator('.ant-select-tree-treenode').filter({ hasText: dungChu(muon) }).first();
  } else {
    const cacNhom = nut.filter({ has: m.page.locator('.ant-select-tree-switcher_close') });
    const soNhom = await cacNhom.count();
    if (soNhom) {
      const nhom = cacNhom.nth(Math.floor(Math.random() * soNhom));
      const tenNhom = (await nhom.innerText()).trim();
      await laNhom(nhom).click();
      await m.page.waitForTimeout(800);
      // Mục lá ngay sau nhóm vừa mở (thụt lề sâu hơn nhóm)
      const cacLa = await dd.locator('.ant-select-tree-treenode').evaluateAll((es, ten) => {
        const i = es.findIndex(e => (e as HTMLElement).innerText.trim() === ten);
        const capNhom = es[i].querySelectorAll('.ant-select-tree-indent-unit').length;
        const kq: string[] = [];
        for (let j = i + 1; j < es.length; j++) {
          const cap = es[j].querySelectorAll('.ant-select-tree-indent-unit').length;
          if (cap <= capNhom) break;
          if (es[j].querySelector('.ant-select-tree-switcher-noop')) kq.push((es[j] as HTMLElement).innerText.trim());
        }
        return kq;
      }, tenNhom);
      const ten = cacLa.length ? ngauNhien(cacLa) : tenNhom;
      la = dd.locator('.ant-select-tree-treenode').filter({ hasText: dungChu(ten) }).first();
    } else {
      la = nut.filter({ has: m.page.locator('.ant-select-tree-switcher-noop') }).filter({ hasText: /\S/ }).first();
    }
  }
  const ten = (await la.innerText()).trim();
  await la.locator('.ant-select-tree-node-content-wrapper').click();
  await dd.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  await expect(item.locator('.ant-select-selection-item'), 'Chưa chọn được quan hệ pháp luật').toHaveText(ten, { timeout: 10_000 });
  return ten;
}

/**
 * Điền một đương sự cá nhân trong drawer "Thêm mới thành phần tham gia tố tụng" rồi bấm `nutLuu`.
 * @returns họ tên đã nhập
 */
async function themDuongSu(m: ManHinh, d: Locator, tuCach: string, nutLuu: 'Lưu & Thêm mới' | 'Lưu'): Promise<string> {
  const page = m.page;
  await d.locator('.ant-radio-wrapper').filter({ hasText: dungChu('Cá nhân') }).first().click();

  // "Tư cách tham gia tố tụng" là combobox tự viết: danh sách dòng checkbox + chữ
  const tuCachO = m.oTheoNhan('Tư cách tham gia tố tụng', d).locator('[role=combobox]').first();
  await tuCachO.click();
  const ds = page.locator('[role=listbox]:visible').last();
  await ds.locator('div').filter({ has: page.locator('label.ant-checkbox-wrapper') }).filter({ hasText: dungChu(tuCach) }).last().click();
  await tuCachO.click(); // đóng danh sách
  await expect(tuCachO).toContainText(tuCach, { timeout: 5_000 });

  const ten = hoTen();
  await m.nhap(d, 'Họ và tên', ten);
  await m.chon(d, 'Giới tính');
  await m.oTheoNhan('Ngày sinh', d).locator('input').first().fill(ngaySinh());

  // Số định danh: checkbox cạnh ô = "Chưa xác định" → bỏ tích rồi gõ 12 số
  const oDinhDanh = m.oTheoNhan(/Số định danh cá nhân/, d);
  const chuaXacDinh = oDinhDanh.locator('label.ant-checkbox-wrapper').first();
  if (await chuaXacDinh.locator('input').isChecked()) await chuaXacDinh.click();
  await oDinhDanh.locator('input[type=text]').first().fill('0' + soNgauNhien(11));

  // Nơi thường trú = khối địa chỉ diaChi_2 (tỉnh → phường/xã → địa chỉ chi tiết)
  const oId = (id: string) => d.locator('.ant-form-item').filter({ has: page.locator(`[id="${id}"]`) }).first();
  await m.chonTrong(oId('diaChi_2_maTinh'));
  await expect(page.locator('[id="diaChi_2_maXa"]')).toBeEnabled({ timeout: 15_000 });
  await m.chonTrong(oId('diaChi_2_maXa'));
  await d.locator('[id="diaChi_2_soNha"]').fill(`Số ${1 + Math.floor(Math.random() * 200)}, ngõ ${1 + Math.floor(Math.random() * 99)}`);
  // Nơi ở hiện tại: "Giống Nơi thường trú"
  const giong = d.locator('label.ant-checkbox-wrapper').filter({ hasText: 'Giống Nơi thường trú' }).first();
  if (!(await giong.locator('input').isChecked())) await giong.click();

  await m.nut(d, nutLuu).click();
  await m.choThongBao(/Thành công/);
  await m.choTaiXong();
  return ten;
}
