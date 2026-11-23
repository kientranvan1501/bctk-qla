import { test } from '@playwright/test';
import { chayBuoc, tenBuoc } from '../../../pages/common/buoc';
import { LUONG_4A } from '../../../pages/4-kinh-doanh-thuong-mai/form-4A/create-case-4A.page';

// Form 4A (không có file đầu vào) — các bước nằm ở src/pages/4-kinh-doanh-thuong-mai/form-4A/buoc/.
// Trên UI mỗi ô đơn (Đơn 01, Đơn 02…) là một nhóm, mỗi bước một test; số ô = "Số đơn tạo mỗi lần chạy" trong data-form-4A.xlsx.
// Chạy lần lượt từng vụ: hết các bước của vụ này mới sang vụ tiếp theo (1 worker, chạy theo thứ tự khai báo)
for (const vuAn of LUONG_4A.dsVuAn) {
  test.describe(vuAn.maVuAn, () => {
    for (const buoc of LUONG_4A.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG_4A, buoc, vuAn, browser));
  });
}
