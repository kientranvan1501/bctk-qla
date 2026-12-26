// Reporter của Playwright: gom kết quả đo, so với lần chạy trước, ghi ket-qua.json và bao-cao.html
// vào Test/testPerformance/reports/<phần>/<ngày>_lan<N>. Không ghi đè lần trước.
import fs from 'node:fs';
import path from 'node:path';
import { THU_MUC_KET_QUA } from './env.js';
import { tenThietBi } from '../config/devices.js';
import { tenMang } from '../config/network.js';

const homNay = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const gioVN = iso => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const giay = ms => (ms == null ? '—' : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
// Cùng thang màu với các báo cáo hiệu năng trước: <10 s, 10–30 s, 30–60 s, >60 s
const mau = ms => (ms < 10_000 ? 'xanh' : ms <= 30_000 ? 'vang' : ms <= 60_000 ? 'tim' : 'do');

const docThuMuc = d => (fs.existsSync(d) ? fs.readdirSync(d) : []);

// Lần đo gần nhất của từng phép đo (lần chạy trước có thể chỉ đo một phần)
export function lanTruoc(goc) {
  const cu = new Map();
  const cacLan = docThuMuc(goc).map(t => path.join(goc, t, 'ket-qua.json')).filter(f => fs.existsSync(f))
    .map(f => JSON.parse(fs.readFileSync(f, 'utf8')))
    .filter(k => k.thietBi === tenThietBi && k.mang === tenMang)
    .sort((a, b) => a.batDau.localeCompare(b.batDau));
  for (const k of cacLan) for (const x of k.dong) if (x.ms != null) cu.set(x.ten, x);
  return cu;
}

function taoThuMuc(goc) {
  const so = docThuMuc(goc).map(t => +(t.match(/_lan(\d+)/)?.[1] ?? 0));
  const d = path.join(goc, `${homNay()}_lan${Math.max(0, ...so) + 1}`);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

// Chênh từ 20% và từ 0,5 giây trở lên mới coi là thay đổi, nhỏ hơn là dao động
function soSanh(a, b) {
  if (a == null || b == null) return '<td>—</td>';
  const d = a - b, pct = Math.round((d / b) * 100), doi = Math.abs(d) >= 500 && Math.abs(pct) >= 20;
  return `<td class="${doi ? (d > 0 ? 'cham' : 'nhanh') : ''}">${giay(b)} → ${giay(a)} (${pct > 0 ? '+' : ''}${pct}%)</td>`;
}

export function taoHtml(kq, cu) {
  const dong = kq.dong.map(x => {
    const kl = x.loi ? `Lỗi: ${esc(x.loi)}` : x.vuot.length ? `Vượt ngưỡng: ${x.vuot.map(k => (k === 'ms' ? 'thời gian chờ' : k.toUpperCase())).join(', ')}` : 'Đạt';
    const web = x.lcp !== undefined ? `LCP ${giay(x.lcp)} · CLS ${x.cls} · FCP ${giay(x.fcp)} · TTFB ${giay(x.ttfb)} · ${x.soRequest} request · ${x.taiVeKB} KB` : x.apiMs != null ? `API ${giay(x.apiMs)}` : '—';
    return `<tr><td>${esc(x.nhan)}</td><td>${gioVN(x.luc)}</td><td class="so ${x.ms == null ? '' : mau(x.ms)}">${giay(x.ms)}</td><td>${web}${x.o ? ` · ô ${esc(x.o)}` : ''}</td>${soSanh(x.ms, cu.get(x.ten)?.ms)}<td class="${kl === 'Đạt' ? 'nhanh' : 'cham'}">${kl}</td><td>${x.anh ? `<a href="${encodeURI(x.anh)}">Xem</a>` : '—'}</td></tr>`;
  }).join('\n');
  const hong = kq.dong.filter(x => x.loi || x.vuot.length).length;
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hiệu năng giao diện BCTK – ${esc(kq.phan)}</title>
<style>body{font:14px/1.5 "Segoe UI",Arial,sans-serif;margin:24px;color:#1f2937}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d1d5db;padding:6px 10px;text-align:left;vertical-align:top}th{background:#f3f4f6}.so{text-align:right;font-weight:700}.xanh{background:#dcfce7}.vang{background:#fef9c3}.tim{background:#f3e8ff}.do{background:#fee2e2}.cham{color:#b91c1c}.nhanh{color:#15803d}</style>
<h1>Hiệu năng giao diện BCTK – ${esc(kq.phan)}</h1>
<p>Bắt đầu ${gioVN(kq.batDau)} · thiết bị ${esc(kq.thietBi)} · mạng ${esc(kq.mang)}<br>${kq.dong.length} phép đo, ${kq.dong.length - hong} đạt, ${hong} vượt ngưỡng hoặc lỗi.<br>${cu.size ? 'Mỗi phép đo so với lần đo gần nhất cùng thiết bị và mạng.' : 'Chưa có lần đo trước cùng thiết bị và mạng để so sánh.'}</p>
<p>Thời gian chờ tính từ lúc mở trang hoặc bấm đến khi số liệu hiện xong. Màu: <span class="xanh">dưới 10 s</span> <span class="vang">10–30 s</span> <span class="tim">30–60 s</span> <span class="do">trên 60 s</span></p>
<table><thead><tr><th>Phép đo</th><th>Thời điểm</th><th>Thời gian chờ</th><th>Chi tiết</th><th>So với lần trước</th><th>Kết luận</th><th>Ảnh</th></tr></thead><tbody>
${dong}
</tbody></table></html>`;
}

export default class BaoCao {
  batDau = new Date().toISOString();
  dong = [];

  onTestEnd(test, result) {
    const anh = new Map(result.attachments.filter(a => a.name.startsWith('anh:')).map(a => [a.name.slice(4), a.body]));
    for (const a of result.attachments) {
      if (a.name !== 'ket-qua-do') continue;
      const x = JSON.parse(a.body.toString());
      this.dong.push({ x, anh: anh.get(x.ten) });
    }
  }

  onEnd() {
    for (const phan of new Set(this.dong.map(d => d.x.phan))) {
      const goc = path.join(THU_MUC_KET_QUA, phan), truoc = lanTruoc(goc), thuMuc = taoThuMuc(goc);
      const dong = this.dong.filter(d => d.x.phan === phan).map(({ x, anh }) => {
        if (anh) { x.anh = `anh/${x.ten}.png`; fs.mkdirSync(path.join(thuMuc, 'anh'), { recursive: true }); fs.writeFileSync(path.join(thuMuc, x.anh), anh); }
        return x;
      });
      const kq = { phan, batDau: this.batDau, thietBi: tenThietBi, mang: tenMang, dong };
      fs.writeFileSync(path.join(thuMuc, 'ket-qua.json'), JSON.stringify(kq, null, 1));
      fs.writeFileSync(path.join(thuMuc, 'bao-cao.html'), taoHtml(kq, truoc));
      console.log(`Báo cáo: ${path.join(thuMuc, 'bao-cao.html')}`);
    }
  }

  printsToStdio() { return false; }
}
