import { Buoc, Luong } from '../../common/buoc';
import { LINH_VUC_1B2, Loai1B2, TrangThai1B2, VuNguon1B2, danhSachVu1B2 } from './cau-hinh-1B2';
import { docTaiKhoanSync } from '../../../utils/tai-khoan';
import { buoc01 } from './buoc/01-tao-ho-so';
import { buoc02 } from './buoc/02-tiep-nhan';
import { buoc03 } from './buoc/03-thu-ly';
import { buoc04 } from './buoc/04-phan-cong';
import { buoc05 } from './buoc/05-qd-mo-phien-hop';
import { buoc06 } from './buoc/06-phan-cong-ksv';
import { buoc07 } from './buoc/07-qd-ap-dung';
import { buoc08 } from './buoc/08-don';
import { buoc09 } from './buoc/09-chuyen-ho-so';
import { buoc10 } from './buoc/10-tiep-nhan-tren';
import { buoc11, buoc12 } from './buoc/11-thu-ly-tren';
import { buoc13 } from './buoc/13-qd-mo-phien-hop-tren';

/**
 * Biểu mẫu 1B2 — hồ sơ đề nghị áp dụng BPXLCH bị kháng cáo / kháng nghị / khiếu nại / kiến nghị.
 * Bốn luồng, mỗi luồng một file spec, state riêng: state/1-hinh-su/form-1B2-<loại>/.
 * Mỗi bước một file trong ./buoc/. Thêm/bớt/đổi thứ tự bước: sửa `cacBuoc`.
 */
export function luong1B2(loai: Loai1B2): Luong<VuNguon1B2, TrangThai1B2> {
  const cacBuoc: Buoc<VuNguon1B2, TrangThai1B2>[] = [buoc01, buoc02, buoc03, buoc04, buoc05, buoc06, buoc07, buoc08, buoc09, buoc10, buoc11, buoc12, buoc13];
  return {
    linhVuc: LINH_VUC_1B2,
    bieuMau: `1B2-${loai}`,
    dsVuAn: danhSachVu1B2(loai),
    dsTaiKhoan: docTaiKhoanSync(),
    cacBuoc,
  };
}
