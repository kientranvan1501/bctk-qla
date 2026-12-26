import { test, doVaGhi } from '../../utils/fixtures.js';
import { doTaiTrang } from '../../utils/metrics-collector.js';
import { BieuMauPage } from '../../pages/bieu-mau.page.js';
import { bieuMauCanDo } from '../../utils/kich-ban.js';
import { docJson } from '../../utils/env.js';

const nguong = docJson('config/budgets.json').taiTrang;

for (const { ma, phan } of bieuMauCanDo) {
  test(`Tải trang mẫu ${ma}`, { tag: `@${phan}` }, async ({ page, ghi }) => {
    const trang = new BieuMauPage(page, ma);
    for (const [c, nhan] of [['cold', 'lần đầu, chưa có cache'], ['warm', 'lần sau, đã có cache']]) {
      await doVaGhi(ghi, { phan, ten: `${ma}_tai-trang_${c}`, nhan: `Mẫu ${ma} · tải trang (${nhan})`, nguong }, () => doTaiTrang(page, () => trang.mo()));
    }
  });
}
