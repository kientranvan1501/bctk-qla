import { test } from '@playwright/test';
import { chayBuoc, tenBuoc } from '../../../pages/common/buoc';
import { LUONG_4B } from '../../../pages/4-kinh-doanh-thuong-mai/form-4B/create-case-4B.page';

// Form 4B — đầu vào src/data/4-kinh-doanh-thuong-mai/data-form-4B.xlsx (mỗi dòng một vụ sơ thẩm), các bước ở src/pages/4-kinh-doanh-thuong-mai/form-4B/buoc/.
// Trên UI mỗi vụ án (theo Mã vụ án) là một nhóm, mỗi bước một test.
// Chạy lần lượt từng vụ: hết các bước của vụ này mới sang vụ tiếp theo (1 worker, chạy theo thứ tự khai báo)
for (const vuAn of LUONG_4B.dsVuAn) {
  test.describe(vuAn.maVuAn, () => {
    for (const buoc of LUONG_4B.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG_4B, buoc, vuAn, browser));
  });
}
