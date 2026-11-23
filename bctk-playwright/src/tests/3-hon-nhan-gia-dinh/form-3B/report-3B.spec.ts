import { test } from '@playwright/test';
import { chayBuoc, tenBuoc } from '../../../pages/common/buoc';
import { LUONG_3B } from '../../../pages/3-hon-nhan-gia-dinh/form-3B/create-case-3B.page';

// Form 3B — đầu vào src/data/3-hon-nhan-gia-dinh/data-form-3B.xlsx (mỗi dòng một vụ sơ thẩm), các bước ở src/pages/3-hon-nhan-gia-dinh/form-3B/buoc/.
// Trên UI mỗi vụ án (theo Mã vụ án) là một nhóm, mỗi bước một test.
// Chạy lần lượt từng vụ: hết các bước của vụ này mới sang vụ tiếp theo (1 worker, chạy theo thứ tự khai báo)
for (const vuAn of LUONG_3B.dsVuAn) {
  test.describe(vuAn.maVuAn, () => {
    for (const buoc of LUONG_3B.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG_3B, buoc, vuAn, browser));
  });
}
