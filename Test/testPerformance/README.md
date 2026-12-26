# testPerformance: đo hiệu năng giao diện BCTK

Đo thời gian người dùng phải chờ trên dashboard, 82 biểu mẫu và biểu mẫu tổng hợp (11x). Bộ đo chỉ đọc dữ liệu.

## Cài đặt

Cần Node từ 22.19.

```
npm install
npx playwright install chromium
```

Địa chỉ và tài khoản lấy từ `Test/.env` (`URL`, `BCTK_USER`, `BCTK_PASS`).

## Chạy

| Lệnh | Đo gì |
|---|---|
| `npm test` | Tất cả |
| `npm run test:page-load` | Tải trang lần đầu và khi đã có cache |
| `npm run test:user-flows` | Mở báo cáo, xem chi tiết, chuyển tab dashboard |
| `npm run test:82bieumau` | Mở báo cáo và xem chi tiết: 82 biểu mẫu × các kỳ |
| `npm run test:tonghop` | Mở báo cáo và xem chi tiết: biểu mẫu tổng hợp × các kỳ |
| `npm run test:dashboard` | Riêng dashboard |
| `npm run lighthouse -- dashboard 1A 11A` | Điểm Lighthouse từng trang |

Tùy chọn bằng biến môi trường:

| Biến | Giá trị | Mặc định |
|---|---|---|
| `PERF_DEVICE` | `desktop`, `laptop`, `iphone`, `pixel` | `desktop` |
| `PERF_NETWORK` | `wifi` (mạng thật, không giới hạn), `4g`, `fast3g` | `wifi` |
| `PERF_MAU` | Mã mẫu, ví dụ `1A,2C,11B` | Các mẫu trong `data/kich-ban.json` |
| `PERF_OUT` | Thư mục lưu kết quả khác | `reports/` |

Ví dụ trong PowerShell: `$env:PERF_MAU='1A,2C'; npm run test:user-flows`. Biến giữ nguyên đến khi đóng cửa sổ; xóa bằng `Remove-Item Env:PERF_MAU`.

## Đổi kỳ báo cáo

Sửa mục `ky` trong `data/kich-ban.json`. Mỗi kỳ là một dòng: `Hằng tháng` (cần `nam`, `thang`), `Hằng năm` (cần `nam`) hoặc `Tùy chọn` (cần `tu`, `den`). Mọi mẫu đều đo với tất cả các kỳ. Khi đổi kỳ nên đổi cả `ma` để báo cáo không so với số của kỳ cũ.

Mẫu ghi bằng mã (`"1A"`) giữ cấp và đơn vị mặc định của trang. Muốn chọn riêng thì ghi `{ "ma": "2A", "cap": "Cấp tỉnh", "donVi": ["..."] }`; `"donVi": "TAT_CA"` là tích hết danh sách.

## Kết quả

- `reports/{82bieumau,dashboard,bieumautonghop}/<ngày>_lan<N>/`: `bao-cao.html`, `ket-qua.json` và ảnh. Mỗi lần chạy tạo thư mục mới và so từng phép đo với lần đo gần nhất cùng thiết bị, cùng mạng.
- `reports/lighthouse/`: báo cáo Lighthouse.
- `reports/traces/`: trace và ảnh của test lỗi hoặc vượt ngưỡng. Thư mục này bị xóa mỗi lần chạy.

Test báo **failed** khi vượt ngưỡng trong `config/budgets.json` hoặc khi thao tác lỗi; cột "Kết luận" trong báo cáo ghi rõ trường hợp nào.

Ảnh đã làm mờ cột dữ liệu cá nhân, nhưng **trace vẫn chứa dữ liệu gốc và phiên đăng nhập**. Không gửi trace ra ngoài.

## Cấu trúc

- `config/`: thiết bị, mạng, ngưỡng
- `pages/`: locator và thao tác của từng trang
- `data/`: tên biến tài khoản, danh sách mẫu và kỳ cần đo
- `utils/`: lấy chỉ số, chạy Lighthouse, tạo báo cáo
- `tests/page-load/`, `tests/user-flows/`: kịch bản đo
