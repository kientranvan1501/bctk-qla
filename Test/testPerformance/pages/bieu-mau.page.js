// Trang một biểu mẫu: bộ lọc "Tiêu chí", lưới AG Grid và cửa sổ chi tiết (drilldown).
// Dùng chung cho 82 biểu mẫu và biểu mẫu tổng hợp (11x). Locator lấy từ Test/_auto/lib.mjs.
import { BCTK } from '../utils/env.js';
import { choHetXoay } from '../utils/metrics-collector.js';

const CHO_TOI_DA = 330_000; // máy chủ tự ngắt lệnh ở khoảng 300 giây
const DONG = '[role=row][row-index] [role=gridcell]';
const thoat = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class BieuMauPage {
  constructor(page, ma) {
    this.page = page;
    this.url = `${BCTK}/bieu-mau/${ma}`;
    this.nutTieuChi = page.locator('button[title="Tiêu chí"]').first();
    this.hop = page.locator('[role=dialog]').last();
    this.chiTiet = page.locator('.ant-modal-content').last();
  }

  async mo() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await this.choSanSang();
  }

  async choSanSang() {
    await this.nutTieuChi.waitFor({ timeout: 120_000 });
    await choHetXoay(this.page);
  }

  async #chon(id, chu) {
    const o = this.page.locator('.ant-select-dropdown:visible .ant-select-item-option', { hasText: new RegExp(`^\\s*${thoat(chu)}\\s*$`) }).first();
    // Bấm lại nếu danh sách không mở (ô chọn có thể còn đang dịch chuyển)
    for (let lan = 1; ; lan++) {
      await this.page.locator(`#${id}`).click({ force: true });
      if (await o.waitFor({ timeout: 5_000 }).then(() => true, () => false)) break;
      if (lan === 3) throw new Error(`Không chọn được "${chu}" ở ô ${id}`);
    }
    await this.page.waitForTimeout(400); // hiệu ứng mở danh sách
    await o.click();
    await this.page.waitForTimeout(600);
  }

  async #nhapNgay(id, v) {
    const o = this.page.locator(`#${id}`);
    await o.click();
    await o.fill(v);
    await this.page.keyboard.press('Enter');
    await this.page.waitForTimeout(400);
  }

  // Phần chuẩn bị, không tính vào thời gian đo
  async datBoLoc({ cap, donVi = [], ky, nam, thang, tu, den }) {
    await this.nutTieuChi.click();
    await this.hop.waitFor();
    await this.page.waitForTimeout(800);
    if (cap) { await this.#chon('courtLevel', cap); await this.page.waitForTimeout(1500); }
    if (donVi === 'TAT_CA') {
      const ds = this.hop.locator('[role=checkbox][aria-label^="Select "]');
      const n = await ds.count();
      if (!n) throw new Error('Không thấy danh sách đơn vị');
      for (let i = 0; i < n; i++) {
        if ((await ds.nth(i).getAttribute('aria-checked')) !== 'true') await ds.nth(i).click();
        await this.page.waitForTimeout(120);
      }
      await this.page.waitForTimeout(800);
    } else for (const d of donVi) {
      const cb = this.hop.locator(`[role=checkbox][aria-label="Select ${d}"]`).first();
      if ((await cb.getAttribute('aria-checked')) !== 'true') await cb.click();
      await this.page.waitForTimeout(800); // danh sách "Đã chọn" đẩy các ô bên dưới xuống
    }
    await this.#chon('period', ky);
    if (ky === 'Tùy chọn') {
      await this.#nhapNgay('fromDate', tu);
      await this.#nhapNgay('toDate', den);
      return;
    }
    const ids = await this.hop.locator('input[role=combobox]').evaluateAll(es => es.map(e => e.id));
    const oNam = ids.find(i => /year|nam/i.test(i)), oThang = ids.find(i => /month|thang/i.test(i));
    if (!oNam) throw new Error('Không thấy ô chọn năm');
    await this.#chon(oNam, nam);
    if (ky === 'Hằng tháng') {
      if (!oThang) throw new Error('Không thấy ô chọn tháng');
      await this.#chon(oThang, `Tháng ${thang}`);
    }
  }

  // Bấm "Áp dụng" và chờ đến khi lưới hiện số liệu
  async apDung() {
    const phanHoi = this.page.waitForResponse(r => /\/bieu-mau\/[^/]+\/du-lieu$/.test(r.url()) && r.request().method() === 'POST', { timeout: CHO_TOI_DA });
    phanHoi.catch(() => {});
    await this.hop.getByRole('button', { name: /Áp dụng/ }).click();
    const r = await phanHoi;
    await r.finished();
    if (r.status() >= 400) throw new Error(`API du-lieu trả HTTP ${r.status()}`);
    await this.page.waitForFunction(s => document.querySelectorAll(s).length > 3, DONG, { timeout: 60_000, polling: 100 });
    await choHetXoay(this.page);
    return r;
  }

  // Ô đầu tiên bấm được có số lớn hơn 0; luôn cùng một ô nếu số liệu không đổi nên so sánh được giữa các lần
  async timODrilldown() {
    const o = await this.page.evaluate(() => {
      for (const c of document.querySelectorAll('[role=row][row-index] [role=gridcell].ag-drilldown-cell')) {
        if (Number(c.innerText.trim().replace(/\./g, '')) > 0) {
          return { dong: c.closest('[role=row]').getAttribute('row-index'), cot: c.getAttribute('col-id'), so: c.innerText.trim() };
        }
      }
      return null;
    });
    if (!o) throw new Error('Không có ô nào bấm được có số lớn hơn 0');
    return o;
  }

  async drilldown({ dong, cot }) {
    const phanHoi = this.page.waitForResponse(r => /du-lieu-chi-tiet$/.test(r.url()), { timeout: CHO_TOI_DA });
    phanHoi.catch(() => {});
    const loiTrang = [];
    const nghe = m => { if (m.type() === 'error' && /(Type|Reference|Range)Error/.test(m.text())) loiTrang.push(m.text().split('\n')[0]); };
    this.page.on('console', nghe);
    await this.page.locator(`[role=row][row-index="${dong}"] [role=gridcell][col-id="${cot}"]`).first().click();
    await this.chiTiet.waitFor({ timeout: 30_000 })
      .catch(() => { throw new Error(`Bấm ô nhưng cửa sổ chi tiết không mở sau 30 giây${loiTrang.length ? ` (lỗi trang: ${loiTrang[0]})` : ''}`); })
      .finally(() => this.page.off('console', nghe));
    const r = await phanHoi;
    await r.finished();
    if (r.status() >= 400) throw new Error(`API du-lieu-chi-tiet trả HTTP ${r.status()}`);
    await this.chiTiet.locator('.ant-table-row, .ant-empty').first().waitFor({ timeout: 60_000 });
    await choHetXoay(this.page);
    return r;
  }

  async dongChiTiet() {
    await this.chiTiet.getByRole('button', { name: 'Đóng' }).click();
    await this.chiTiet.waitFor({ state: 'hidden', timeout: 10_000 });
  }
}
