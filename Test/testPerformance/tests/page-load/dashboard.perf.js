import { test, doVaGhi } from '../../utils/fixtures.js';
import { doTaiTrang } from '../../utils/metrics-collector.js';
import { DashboardPage } from '../../pages/dashboard.page.js';
import { docJson } from '../../utils/env.js';

const nguong = docJson('config/budgets.json').taiTrang;

test('Tải trang dashboard', async ({ page, ghi }) => {
  const trang = new DashboardPage(page);
  for (const [ma, nhan] of [['cold', 'lần đầu, chưa có cache'], ['warm', 'lần sau, đã có cache']]) {
    await doVaGhi(ghi, { phan: 'dashboard', ten: `tai-trang_${ma}`, nhan: `Tải dashboard (${nhan})`, nguong }, () => doTaiTrang(page, () => trang.mo()));
  }
});
