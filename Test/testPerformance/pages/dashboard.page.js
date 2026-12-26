import { BCTK } from '../utils/env.js';
import { choHetXoay } from '../utils/metrics-collector.js';

export class DashboardPage {
  constructor(page) {
    this.page = page;
    this.url = `${BCTK}/dashboard`;
    this.tongCong = page.getByText('TỔNG CỘNG').first();
  }

  async mo() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await this.choSanSang();
  }

  async choSanSang() {
    await this.tongCong.waitFor({ timeout: 120_000 });
    await choHetXoay(this.page);
  }

  // Bấm tab cấp tòa, chờ dòng "Phạm vi" đổi sang tab đó và mọi request dashboard trả về xong.
  // Trả về Response của request chậm nhất.
  async chuyenTab(ten) {
    const dangCho = new Set(), xong = [];
    const laApi = r => /\/dashboard\//.test(r.url()) && ['fetch', 'xhr'].includes(r.resourceType());
    const gui = r => { if (laApi(r)) dangCho.add(r); };
    const het = r => { if (dangCho.delete(r)) xong.push(r); };
    this.page.on('request', gui).on('requestfinished', het).on('requestfailed', het);
    try {
      await this.page.getByText(ten, { exact: true }).first().click();
      await this.page.getByText(`Phạm vi theo tài khoản: ${ten}`).first().waitFor({ timeout: 120_000 });
      const han = Date.now() + 120_000;
      do {
        while (dangCho.size) {
          if (Date.now() > han) throw new Error(`Tab ${ten}: còn ${dangCho.size} request chưa trả về sau 120 giây`);
          await new Promise(r => setTimeout(r, 50));
        }
        await choHetXoay(this.page);
      } while (dangCho.size);
    } finally {
      this.page.off('request', gui).off('requestfinished', het).off('requestfailed', het);
    }
    const cham = xong.sort((a, b) => b.timing().responseEnd - a.timing().responseEnd)[0];
    return cham?.response();
  }
}
