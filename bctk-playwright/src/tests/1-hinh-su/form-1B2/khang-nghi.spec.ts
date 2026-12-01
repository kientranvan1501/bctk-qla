import { test } from '@playwright/test';
import { chayBuoc, tenBuoc } from '../../../pages/common/buoc';
import { luong1B2 } from '../../../pages/1-hinh-su/form-1B2/create-case-1B2.page';

// Form 1B2 · Luồng "Kháng nghị" — các bước nằm ở src/pages/1-hinh-su/form-1B2/buoc/.
// Số ô hồ sơ = BCTK_SO_DON_1B2 (.env.staging, mặc định 1). Chạy lần lượt: hết các bước của ô này mới sang ô sau.
const LUONG = luong1B2('khang-nghi');
for (const vuAn of LUONG.dsVuAn) {
  test.describe(`Kháng nghị · ${vuAn.maVuAn}`, () => {
    for (const buoc of LUONG.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG, buoc, vuAn, browser));
  });
}
