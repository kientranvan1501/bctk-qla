import { test } from '@playwright/test';
import { chayBuoc, tenBuoc } from '../../../pages/common/buoc';
import { LUONG_2B } from '../../../pages/2-dan-su/form-2B/create-case-2B.page';

// Form 2B — đầu vào src/data/2-dan-su/data-form-2B.xlsx (mỗi dòng một vụ sơ thẩm), các bước ở src/pages/2-dan-su/form-2B/buoc/.
// Trên UI mỗi vụ án (theo Mã vụ án) là một nhóm, mỗi bước một test.
// Chạy lần lượt từng vụ: hết các bước của vụ này mới sang vụ tiếp theo (1 worker, chạy theo thứ tự khai báo)
for (const vuAn of LUONG_2B.dsVuAn) {
  test.describe(vuAn.maVuAn, () => {
    for (const buoc of LUONG_2B.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG_2B, buoc, vuAn, browser));
  });
}
