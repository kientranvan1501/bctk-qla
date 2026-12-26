// Luồng: mở biểu mẫu → chọn tiêu chí → áp dụng → bấm một ô xem chi tiết
import { test, doVaGhi } from '../../utils/fixtures.js';
import { doThaoTac } from '../../utils/metrics-collector.js';
import { BieuMauPage } from '../../pages/bieu-mau.page.js';
import { bieuMauCanDo, kichBan } from '../../utils/kich-ban.js';
import { docJson } from '../../utils/env.js';

const { moBaoCao, drilldown } = docJson('config/budgets.json').thaoTac;

for (const { ma, phan, cap, donVi } of bieuMauCanDo) {
  for (const ky of kichBan.ky) {
    test(`Xem báo cáo mẫu ${ma} - ${ky.ma}`, { tag: `@${phan}` }, async ({ page, ghi }) => {
      const trang = new BieuMauPage(page, ma);
      const chung = { phan }, nhan = `Mẫu ${ma} · ${ky.nhan}`;
      await trang.mo();
      await trang.datBoLoc({ cap, donVi, ...ky });
      await doVaGhi(ghi, { ...chung, ten: `${ma}_${ky.ma}_mo-bao-cao`, nhan: `${nhan} · mở báo cáo`, nguong: { ms: moBaoCao } }, () => doThaoTac(() => trang.apDung()));
      await doVaGhi(ghi, { ...chung, ten: `${ma}_${ky.ma}_drilldown`, nhan: `${nhan} · xem chi tiết`, nguong: { ms: drilldown } }, async () => {
        const o = await trang.timODrilldown();
        return { ...(await doThaoTac(() => trang.drilldown(o))), o: `dòng ${o.dong}, ${o.cot}, số ${o.so}` };
      });
      await trang.dongChiTiet();
    });
  }
}
