// Luồng: mở dashboard → chuyển lần lượt các tab cấp tòa
import { test, doVaGhi } from '../../utils/fixtures.js';
import { doThaoTac } from '../../utils/metrics-collector.js';
import { DashboardPage } from '../../pages/dashboard.page.js';
import { kichBan } from '../../utils/kich-ban.js';
import { docJson } from '../../utils/env.js';

const { chuyenTab } = docJson('config/budgets.json').thaoTac;

test('Chuyển tab dashboard', async ({ page, ghi }) => {
  const trang = new DashboardPage(page);
  await trang.mo();
  for (const [i, tab] of kichBan.tabDashboard.entries()) {
    await doVaGhi(ghi, { phan: 'dashboard', ten: `chuyen-tab_${i + 1}`, nhan: `Chuyển sang tab ${tab}`, nguong: { ms: chuyenTab } }, () => doThaoTac(() => trang.chuyenTab(tab)));
  }
});
