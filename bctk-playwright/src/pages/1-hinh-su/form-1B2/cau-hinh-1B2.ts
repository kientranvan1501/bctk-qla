import { LinhVuc } from '../../../utils/file-helper';
import { TrangThaiChung } from '../../../utils/trang-thai';
import { VuAnLuong } from '../../common/buoc';

/**
 * Phần dùng chung của luồng 1B2 — hồ sơ ĐỀ NGHỊ ÁP DỤNG BIỆN PHÁP XỬ LÝ CHUYỂN HƯỚNG (BPXLCH, người chưa thành niên)
 * bị kháng cáo / kháng nghị / khiếu nại / kiến nghị rồi chuyển lên tòa trên.
 * Form này KHÔNG có file đầu vào — dữ liệu sinh ngẫu nhiên.
 *
 * Bốn luồng, chung các bước ở tòa sơ thẩm (KV9 Hà Nội):
 *   hồ sơ tiếp nhận → tiếp nhận, chuyển thành hồ sơ → thụ lý → phân công TP, thư ký → QĐ mở phiên họp
 *   → phân công KSV → QĐ áp dụng BPXLCH → [kháng cáo | kháng nghị | khiếu nại | kiến nghị] → chuyển hồ sơ lên tòa trên
 * Tòa trên (TP Hà Nội): kháng cáo / kháng nghị vào "Quản lý án phúc thẩm";
 *   khiếu nại / kiến nghị vào menu "Khiếu nại kiến nghị".
 * Các bước nằm ở ./buoc/, ghép thành luồng ở create-case-1B2.page.ts.
 */

export const LINH_VUC_1B2: LinhVuc = '1-hinh-su';

export type Loai1B2 = 'khang-cao' | 'khang-nghi' | 'khieu-nai' | 'kien-nghi';
export const TEN_LOAI_1B2: Record<Loai1B2, string> = {
  'khang-cao': 'Kháng cáo',
  'khang-nghi': 'Kháng nghị',
  'khieu-nai': 'Khiếu nại',
  'kien-nghi': 'Kiến nghị',
};
/** Kháng cáo / kháng nghị → phúc thẩm; khiếu nại / kiến nghị → menu "Khiếu nại kiến nghị" ở tòa trên */
export const laPhucTham = (loai: Loai1B2) => loai === 'khang-cao' || loai === 'khang-nghi';

/** Tòa sơ thẩm (tạo hồ sơ, xét, ra QĐ áp dụng) và tòa trên (giải quyết kháng cáo/kháng nghị/khiếu nại/kiến nghị) */
export const TOA_SO_THAM_1B2 = process.env.BCTK_TOA_1B2 || 'Tòa án nhân dân khu vực 9 - Hà Nội';
export const TOA_TREN_1B2 = process.env.BCTK_TOA_TREN_1B2 || 'Tòa án nhân dân thành phố Hà Nội';

/** Một ô hồ sơ trong lần chạy: Vụ 01, Vụ 02… (ô chạy hết các bước thì lần sau tạo hồ sơ mới) */
export interface VuNguon1B2 extends VuAnLuong {
  loai: Loai1B2;
  toaAn: string;
  toaTren: string;
}

/** Dữ liệu các bước để lại, lưu ở state/1-hinh-su/form-1B2-<loại>/<Vụ NN>.json */
export interface TrangThai1B2 extends TrangThaiChung {
  loai?: Loai1B2;
  urlHoSo?: string;
  maHoSo?: string;
  tenBiCan?: string;
  toiDanh?: string;
  bienPhap?: string;
  /** Hồ sơ BPXLCH ở tòa sơ thẩm (…/vu-an/de-nghi-bpxlch/so-tham/chi-tiet?id=…) */
  urlVuAn?: string;
  maVuAnHeThong?: string;
  soThuLy?: string;
  ngayThuLy?: string;
  thamPhan?: string;
  thuKy?: string;
  soQDMoPhienHop?: string;
  kiemSatVien?: string;
  soQDApDung?: string;
  ngayQDApDung?: string;
  /** Đơn kháng cáo / QĐ kháng nghị / đơn khiếu nại / văn bản kiến nghị ở tòa sơ thẩm */
  soDon?: string;
  soThongBao?: string;
  daChuyen?: boolean;
  /** Hồ sơ ở tòa trên */
  urlVuAnTren?: string;
  maVuAnTren?: string;
  soThuLyTren?: string;
  ngayThuLyTren?: string;
  thamPhanTren?: string;
  thuKyTren?: string;
  soQDMoPhienHopTren?: string;
}

const soVu = () => Math.max(1, Number(process.env.BCTK_SO_DON_1B2) || 1);

/** Các ô của một luồng: Vụ 01 … Vụ N */
export const danhSachVu1B2 = (loai: Loai1B2): VuNguon1B2[] =>
  Array.from({ length: soVu() }, (_, i) => ({
    maVuAn: `Vụ ${String(i + 1).padStart(2, '0')}`,
    loai,
    toaAn: TOA_SO_THAM_1B2,
    toaTren: TOA_TREN_1B2,
  }));
