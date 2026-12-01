import { Buoc } from '../../../common/buoc';
import { TrangThai1B2, VuNguon1B2 } from '../cau-hinh-1B2';
import { thuLy } from './03-thu-ly';
import { phanCongThamPhanThuKy } from './04-phan-cong';

/** BƯỚC 11 · Tòa trên · Thụ lý (ngày thụ lý hôm nay, trường hợp thụ lý để mặc định) */
export const buoc11: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 11,
  ten: 'Tòa trên · Thụ lý (ngày thụ lý hôm nay)',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const { maVuAn, soThuLy, ngayThuLy } = await thuLy(await moPhien(tkToa(vuAn.toaTren)), can('urlVuAnTren', 10));
    return { maVuAnTren: maVuAn, soThuLyTren: soThuLy, ngayThuLyTren: ngayThuLy };
  },
};

/** BƯỚC 12 · Tòa trên · Phân công Thẩm phán (chủ tài khoản), Thư ký, ký logic */
export const buoc12: Buoc<VuNguon1B2, TrangThai1B2> = {
  so: 12,
  ten: 'Tòa trên · Phân công Thẩm phán, Thư ký, ký logic',
  chay: async ({ vuAn, moPhien, tkToa, can }) => {
    const tk = tkToa(vuAn.toaTren);
    const { thamPhan, thuKy } = await phanCongThamPhanThuKy(await moPhien(tk), can('urlVuAnTren', 10), tk);
    return { thamPhanTren: thamPhan, thuKyTren: thuKy };
  },
};
