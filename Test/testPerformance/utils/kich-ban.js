// Danh sách mẫu và kỳ cần đo, đọc từ data/kich-ban.json.
// Mẫu ghi bằng mã ("1A") chỉ đổi kỳ báo cáo, cấp và đơn vị giữ mặc định của trang.
// PERF_MAU=1A,2C,11B để chỉ đo vài mẫu.
import { docJson } from './env.js';

export const kichBan = docJson('data/kich-ban.json');

const tatCa = ['82bieumau', 'bieumautonghop'].flatMap(phan =>
  kichBan[phan].map(b => ({ ...(typeof b === 'string' ? { ma: b } : b), phan })));
const chon = process.env.PERF_MAU?.split(',').map(s => s.trim()).filter(Boolean);
const la = chon?.filter(ma => !tatCa.some(b => b.ma === ma)) ?? [];
if (la.length) throw new Error(`PERF_MAU có mã không nằm trong data/kich-ban.json: ${la.join(', ')}`);

export const bieuMauCanDo = chon?.length ? tatCa.filter(b => chon.includes(b.ma)) : tatCa;
