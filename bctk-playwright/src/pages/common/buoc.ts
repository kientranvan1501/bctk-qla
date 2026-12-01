import { Browser, test } from '@playwright/test';
import { PhienDangNhap } from './login.page';
import { DongKetQua, LinhVuc, luuDongKetQua } from '../../utils/file-helper';
import { TaiKhoan, chuanHoa, taiKhoanCuaToa, taiKhoanTheoTen } from '../../utils/tai-khoan';
import { TrangThaiChung, catTrangThai, docTrangThai, ghiTrangThai, xoaTrangThai } from '../../utils/trang-thai';

/**
 * Khung chạy một LUỒNG tạo dữ liệu chia thành nhiều BƯỚC — dùng chung cho mọi biểu mẫu.
 *
 *   · Mỗi bước là một file trong pages/<lĩnh vực>/form-<mã>/buoc/, khai báo bằng `Buoc`.
 *   · Dữ liệu bước trước để lại cho bước sau nằm ở state/<lĩnh vực>/form-<mã>/<mã vụ án>.json →
 *     chạy riêng một bước được (debug trên Playwright UI) mà không phải chạy lại các bước trước.
 *   · Bước trước chưa xong thì bước sau tự bỏ qua (ghi rõ lý do).
 *   · Mỗi bước nên tự bỏ qua phần việc đã làm, để chạy lại không tạo dữ liệu trùng.
 *   · Bước cần làm nhiều lần (vd. thêm 3 pháp nhân) khai báo `soLan`: chạy `chay` lượt 1…N, lưu state sau
 *     từng lượt (lanXong) → lỗi giữa chừng thì lần sau chạy tiếp từ lượt hỏng, không làm lại lượt đã xong.
 *
 * File spec chỉ việc gọi luồng (test() phải nằm trong file spec thì UI mới hiện đúng):
 *
 *   // lần lượt từng vụ: hết các bước của vụ này mới sang vụ tiếp theo
 *   for (const vuAn of LUONG.dsVuAn)
 *     test.describe(vuAn.maVuAn, () => {
 *       for (const buoc of LUONG.cacBuoc) test(tenBuoc(buoc), ({ browser }) => chayBuoc(LUONG, buoc, vuAn, browser));
 *     });
 */

export interface VuAnLuong {
  maVuAn: string;
}

export interface NguCanh<V extends VuAnLuong, T extends TrangThaiChung> {
  browser: Browser;
  vuAn: V;
  /** Trạng thái các bước trước để lại (kể cả các lượt trước của chính bước này) */
  tt: T;
  /** Lượt hiện tại, đếm từ 1 (bước không lặp luôn là 1) */
  lan: number;
  /** Tổng số lượt của bước */
  soLan: number;
  /** Mở phiên đăng nhập (tự đóng khi bước kết thúc; cùng tài khoản thì dùng lại phiên đang mở) */
  moPhien: (tk: TaiKhoan) => Promise<PhienDangNhap>;
  /** Tài khoản thao tác của một tòa (dòng đầu của tòa trong Taikhoan.xlsx) */
  tkToa: (toaAn: string) => TaiKhoan;
  /** Tài khoản theo họ tên người dùng (người ký) */
  tkNguoi: (ten: string) => TaiKhoan;
  /** Họ tên những người có tài khoản thuộc một tòa */
  nguoiCoTaiKhoan: (toaAn: string) => string[];
  /** Lấy giá trị bước trước để lại; thiếu thì báo rõ phải chạy lại bước nào */
  can: <K extends keyof T>(khoa: K, buocTao: number) => NonNullable<T[K]>;
}

export interface Buoc<V extends VuAnLuong, T extends TrangThaiChung> {
  so: number;
  ten: string;
  /** Mục tương ứng trong file hướng dẫn, vd. "4.1–4.3" */
  huongDan?: string;
  /** Số lượt lặp bước này cho mỗi vụ án (mặc định 1); dạng hàm thì tính theo trạng thái các bước trước */
  soLan?: number | ((tt: T) => number);
  /** Làm bước (một lượt) cho một vụ án; trả về dữ liệu cần lưu cho các bước / lượt sau */
  chay: (nc: NguCanh<V, T>) => Promise<Partial<T> | void>;
}

export interface Luong<V extends VuAnLuong, T extends TrangThaiChung> {
  linhVuc: LinhVuc;
  bieuMau: string;
  /** Vụ án cần chạy — mỗi vụ là một test trong mỗi bước */
  dsVuAn: V[];
  dsTaiKhoan: TaiKhoan[];
  /** Các bước theo đúng thứ tự chạy */
  cacBuoc: Buoc<V, T>[];
  /** Tài khoản giải quyết vụ khi không phải tòa của vụ án (giám đốc thẩm, tái thẩm: Vụ trưởng) — dùng cho file output */
  tkKetQua?: TaiKhoan;
}

/**
 * Tên nhóm hiện trên UI, vd. "Buoc 05 · Tòa phúc thẩm · Tiếp nhận hồ sơ (HD 4.1–4.3)".
 * Chữ "Buoc" không dấu để lọc bằng --grep "Buoc 0[1-5] " không bị PowerShell làm hỏng ký tự.
 */
export const tenBuoc = (b: Buoc<any, any>) =>
  `Buoc ${String(b.so).padStart(2, '0')} · ${b.ten}${b.huongDan ? ` (HD ${b.huongDan})` : ''}`;

/**
 * Phiên đang mở trong worker. Test hết giờ thì Playwright bỏ ngang hàm test, khối finally đóng phiên có khi không kịp chạy
 * → phiên của bước trước nằm lại (Vụ 08 bước 09, 29/10: 5 context cũ còn mở, máy chậm, mỗi thao tác 3–5s)
 * → bước sau đóng nốt trước khi chạy.
 */
const phienConMo = new Set<PhienDangNhap>();

/**
 * Có bỏ qua state cũ không: BCTK_LAM_MOI_<mã> (riêng form) hoặc BCTK_LAM_MOI (chung) = 1.
 * Để trống / 0 → chạy tiếp từ state cũ (mặc định).
 */
const lamMoi = (bieuMau: string) =>
  /^(1|true|co|có)$/i.test((process.env[`BCTK_LAM_MOI_${bieuMau}`] || process.env.BCTK_LAM_MOI || '').trim());

/** Giá trị đầu tiên có dữ liệu */
const dau = (...ds: unknown[]) => String(ds.find(Boolean) ?? '');

/**
 * Dòng file output của một vụ, tính từ state — các biểu mẫu cùng tên khóa nên dùng chung một chỗ.
 * "Thẩm phán - Tài khoản": tài khoản của thẩm phán nếu có trong Taikhoan.xlsx, không có thì tài khoản thao tác của tòa.
 * Đơn hòa giải không có bản án → cột "Số bản án" ghi số quyết định.
 */
function dongKetQua<V extends VuAnLuong, T extends TrangThaiChung>(luong: Luong<V, T>, vuAn: V, tt: T, ghiChu: string): DongKetQua {
  const v = vuAn as unknown as Record<string, unknown>;
  const t = tt as unknown as Record<string, unknown>;
  const toa = luong.tkKetQua?.toaAn ?? dau(t.toaPhucTham, v.toaPhucTham, v.toaAn);
  const thamPhan = dau(t.thamPhanChuToa, t.chuToa, t.thamPhan, t.thamPhanHoaGiai, t.thamPhanXuLyDon);
  const tk =
    luong.dsTaiKhoan.find(k => thamPhan && k.ten && chuanHoa(k.ten) === chuanHoa(thamPhan)) ??
    luong.tkKetQua ??
    luong.dsTaiKhoan.find(k => chuanHoa(k.toaAn) === chuanHoa(toa));
  const coBanAn = t.soBanAnPT || t.soBanAn;
  const cuoi = luong.cacBuoc[luong.cacBuoc.length - 1].so;
  const xong = tt.buocXong ?? 0;
  const tenXong = luong.cacBuoc.find(b => b.so === xong)?.ten;
  return {
    maVuAn: dau(t.maVuAnHeThong, t.maVuAnPT, t.maVuAnPhucTham, t.soTiepNhan, v.soTiepNhan, vuAn.maVuAn),
    toaGiaiQuyet: toa,
    ngayBanAn: dau(t.ngayBanAnPT, t.ngayBanAn, coBanAn && t.ngayXetXu, v.ngayBanAn),
    soBanAn: dau(t.soBanAnPT, t.soBanAn, t.soQuyetDinh, t.soQDCongNhan, v.soBanAn),
    thamPhanTaiKhoan: [thamPhan, tk?.taiKhoan].filter(Boolean).join(' - '),
    ngayThuLy: dau(t.ngayThuLy, t.ngayThuLyPT),
    linkVuAn: dau(t.urlVuAnPT, t.urlVuAn, t.urlHoiDong, t.urlHoSo, t.urlDon, v.urlDon, v.urlVuAnSoTham, v.linkVuAn),
    buocDaChay: `Bước ${xong}/${cuoi}${tenXong ? `: ${tenXong}` : ''}${ghiChu ? ` · ${ghiChu}` : xong >= cuoi ? ' · Hoàn thành' : ''}`,
  };
}

/**
 * Cập nhật dòng của vụ trong file output. Lỗi ghi file (đang mở trong Excel…) không làm hỏng bước:
 * dòng là ảnh chụp state, lần ghi sau tự bù. Bước cuối chờ lâu hơn vì không còn lần ghi sau.
 */
async function ghiKetQua<V extends VuAnLuong, T extends TrangThaiChung>(luong: Luong<V, T>, vuAn: V, tt: T, ghiChu = '') {
  const cuoi = (tt.buocXong ?? 0) >= luong.cacBuoc[luong.cacBuoc.length - 1].so;
  await luuDongKetQua(luong.linhVuc, luong.bieuMau, dongKetQua(luong, vuAn, tt, ghiChu), vuAn.maVuAn, cuoi ? 24 : 6).catch(e =>
    console.warn(`⚠ Chưa ghi được output của ${vuAn.maVuAn}: ${(e as Error).message}`),
  );
}

/** Chạy một bước cho một vụ án — gọi trong test() ở file spec */
export async function chayBuoc<V extends VuAnLuong, T extends TrangThaiChung>(
  luong: Luong<V, T>,
  buoc: Buoc<V, T>,
  vuAn: V,
  browser: Browser,
) {
  for (const p of phienConMo) await p.dong();
  phienConMo.clear();
  let tt = docTrangThai<T>(luong.linhVuc, luong.bieuMau, vuAn.maVuAn);
  const viTri = luong.cacBuoc.indexOf(buoc);
  // Bước đầu của một mục đã chạy hết các bước (form không có đầu vào, mục là "ô" tạo lặp lại) → vòng mới
  const buocCuoi = luong.cacBuoc[luong.cacBuoc.length - 1].so;
  if (viTri === 0 && (tt.buocXong ?? 0) >= buocCuoi) {
    xoaTrangThai(luong.linhVuc, luong.bieuMau, vuAn.maVuAn);
    tt = {} as T;
  }
  // BCTK_LAM_MOI → bỏ qua state cũ (cả vụ đang dở): bước đầu cất state sang state/_cu/ rồi làm lại từ đầu
  if (viTri === 0 && lamMoi(luong.bieuMau)) {
    const daCat = catTrangThai(luong.linhVuc, luong.bieuMau, vuAn.maVuAn);
    if (daCat) test.info().annotations.push({ type: 'Làm mới', description: `State cũ đã cất: ${daCat}` });
    tt = {} as T;
  }
  const truoc = viTri > 0 ? luong.cacBuoc[viTri - 1].so : 0;
  test.skip((tt.buocXong ?? 0) < truoc, `Bước ${truoc} của ${vuAn.maVuAn} chưa xong — chạy bước đó trước`);
  // Bước đã xong ở lượt trước → không mở lại màn hình (mở lại màn cũ tốn thời gian, có khi lỗi: đơn đã thụ lý thì API đơn báo 500,
  // biểu mẫu đã ký mở ra chỉ xem…). Muốn làm lại thì sửa "buocXong" trong state.
  test.skip((tt.buocXong ?? 0) >= buoc.so, `Bước ${buoc.so} của ${vuAn.maVuAn} đã xong ở lượt trước`);
  if (!tt.batDau) {
    tt = ghiTrangThai<T>(luong.linhVuc, luong.bieuMau, vuAn.maVuAn, {
      batDau: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }),
    } as Partial<T>);
  }

  // Ghi trước khi chạy: bước hết giờ / bị dừng giữa chừng thì output vẫn cho biết vụ dừng ở đâu
  await ghiKetQua(luong, vuAn, tt, `đang chạy bước ${buoc.so}`);

  const soLan = Math.max(1, (typeof buoc.soLan === 'function' ? buoc.soLan(tt) : buoc.soLan) ?? 1);
  // Phiên theo tài khoản — các lượt dùng lại, không đăng nhập lại mỗi lượt
  const cacPhien = new Map<string, PhienDangNhap>();
  const nguCanh = (lan: number): NguCanh<V, T> => ({
    browser,
    vuAn,
    tt,
    lan,
    soLan,
    moPhien: async tk => {
      let p = cacPhien.get(tk.taiKhoan);
      if (!p) {
        p = await PhienDangNhap.mo(browser, tk.taiKhoan);
        cacPhien.set(tk.taiKhoan, p);
        phienConMo.add(p);
      }
      return p;
    },
    tkToa: toa => taiKhoanCuaToa(luong.dsTaiKhoan, toa),
    tkNguoi: ten => taiKhoanTheoTen(luong.dsTaiKhoan, ten),
    nguoiCoTaiKhoan: toa => luong.dsTaiKhoan.filter(t => t.ten && chuanHoa(t.toaAn) === chuanHoa(toa)).map(t => t.ten!),
    can: (khoa, buocTao) => {
      const gt = tt[khoa];
      if (gt === undefined || gt === null || gt === '') {
        throw new Error(`Thiếu "${String(khoa)}" — chạy lại Bước ${String(buocTao).padStart(2, '0')} trước`);
      }
      return gt as NonNullable<T[typeof khoa]>;
    },
  });
  try {
    // Bước lặp: bắt đầu từ lượt sau lượt cuối đã xong
    for (let lan = (tt.lanXong?.[buoc.so] ?? 0) + 1; lan <= soLan; lan++) {
      const chayLan = async () => {
        const thayDoi = await buoc.chay(nguCanh(lan));
        const lanXong = soLan > 1 ? { lanXong: { ...tt.lanXong, [buoc.so]: lan } } : {};
        tt = ghiTrangThai<T>(luong.linhVuc, luong.bieuMau, vuAn.maVuAn, { ...(thayDoi || {}), ...lanXong } as Partial<T>);
      };
      if (soLan > 1) await test.step(`Lượt ${lan}/${soLan}`, chayLan);
      else await chayLan();
    }
    const moi = ghiTrangThai<T>(luong.linhVuc, luong.bieuMau, vuAn.maVuAn, {
      buocXong: Math.max(tt.buocXong ?? 0, buoc.so),
    } as Partial<T>);
    await ghiKetQua(luong, vuAn, moi);
    await test.info().attach('trang-thai.json', { body: JSON.stringify(moi, null, 2), contentType: 'application/json' });
  } catch (e) {
    // Dò giao diện khi viết bước mới: BCTK_DUMP_DIR=<thư mục> → ghi chữ đang hiện (trang + popup) và ảnh chụp lúc lỗi
    if (process.env.BCTK_DUMP_DIR) {
      for (const p of cacPhien.values()) {
        const ten = `${process.env.BCTK_DUMP_DIR}/buoc${String(buoc.so).padStart(2, '0')}-${p.taiKhoan}`;
        const chu = await p.page
          .evaluate(() =>
            [document.body.innerText, ...Array.from(document.querySelectorAll('.ant-modal-wrap, .ant-drawer-open, .ant-dropdown:not(.ant-dropdown-hidden), .ant-select-dropdown:not(.ant-select-dropdown-hidden)')).map(x => '\n===== POPUP =====\n' + (x as HTMLElement).innerText)].join('\n'),
          )
          .catch(() => '');
        await import('fs').then(fs => fs.writeFileSync(`${ten}.txt`, `${p.page.url()}\n${chu}`)).catch(() => undefined);
        await p.page.screenshot({ path: `${ten}.png`, fullPage: true }).catch(() => undefined);
      }
    }
    await ghiKetQua(luong, vuAn, tt, `lỗi ở bước ${buoc.so}`);
    throw e;
  } finally {
    for (const p of cacPhien.values()) {
      await p.dong();
      phienConMo.delete(p);
    }
  }
}

