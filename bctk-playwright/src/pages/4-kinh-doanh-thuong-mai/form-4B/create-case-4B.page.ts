import { Luong } from '../../common/buoc';
import { BIEU_MAU_4B, LINH_VUC_4B, TrangThai4B, VuAn4B, docVuAn4B } from './cau-hinh-4B';
import { docTaiKhoanSync } from '../../../utils/tai-khoan';
import { buoc01 } from './buoc/01-quyet-dinh-xet-xu-so-tham';
import { buoc02 } from './buoc/02-ban-an-so-tham';
import { buoc03 } from './buoc/03-tiep-nhan-khang-nghi';
import { buoc04 } from './buoc/04-giay-xac-nhan-khang-nghi';
import { buoc05 } from './buoc/05-gui-ho-so';
import { buoc06 } from './buoc/06-tiep-nhan-ho-so-phuc-tham';
import { buoc07 } from './buoc/07-thu-ly-phuc-tham';
import { buoc08 } from './buoc/08-phan-cong-hdxx';
import { buoc09 } from './buoc/09-quyet-dinh-xet-xu-phuc-tham';
import { buoc10 } from './buoc/10-bien-ban-nghi-an';
import { buoc11 } from './buoc/11-bien-ban-phien-toa';
import { buoc12 } from './buoc/12-ban-an-phuc-tham';

/**
 * Biểu mẫu 4B — vụ án kinh doanh, thương mại phúc thẩm, luồng KHÁNG NGHỊ, nhân bản luồng 5B (HD 5B.docx).
 * Đầu vào: data-form-4B.xlsx (mỗi dòng một vụ sơ thẩm). Bước 01–02 (tòa sơ thẩm) lập QĐ xét xử + bản án sơ thẩm
 * khi vụ chưa có bản án; vụ đã có bản án đã ký thì bỏ qua. Bước 03–12 = bước 01–10 của 5B.
 *
 * Tài khoản mỗi bước lấy theo cột "Tòa sơ thẩm" / "Tòa phúc thẩm" của file đầu vào (tra Taikhoan.xlsx).
 * Mỗi bước một file trong ./buoc/. Thêm/bớt/đổi thứ tự bước: sửa danh sách `cacBuoc`.
 */
export const LUONG_4B: Luong<VuAn4B, TrangThai4B> = {
  linhVuc: LINH_VUC_4B,
  bieuMau: BIEU_MAU_4B,
  dsVuAn: docVuAn4B(),
  dsTaiKhoan: docTaiKhoanSync(),
  cacBuoc: [buoc01, buoc02, buoc03, buoc04, buoc05, buoc06, buoc07, buoc08, buoc09, buoc10, buoc11, buoc12],
};
