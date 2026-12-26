// Nạp Test/.env (dùng chung với _auto) và các đường dẫn của bộ đo.
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

export const GOC = path.resolve(import.meta.dirname, '..');
dotenv.config({ path: path.resolve(GOC, '../.env'), quiet: true });

export const docJson = f => JSON.parse(fs.readFileSync(path.resolve(GOC, f), 'utf8'));

if (!process.env.URL) throw new Error('Thiếu biến URL trong Test/.env');
export const LOGIN_URL = process.env.URL;
export const BCTK = `${new URL(LOGIN_URL).origin}/bctk`;
export const AUTH_FILE = path.join(GOC, '.auth/user.json');
// Kết quả lưu theo phần: Test/testPerformance/reports/{82bieumau,dashboard,bieumautonghop}
export const THU_MUC_KET_QUA = path.resolve(process.env.PERF_OUT || path.join(GOC, 'reports'));

export function taiKhoan(ten = 'macDinh') {
  const tk = docJson('data/test-accounts.json')[ten];
  const user = process.env[tk.bienUser], pass = process.env[tk.bienPass];
  if (!user || !pass) throw new Error(`Thiếu ${tk.bienUser} hoặc ${tk.bienPass} trong Test/.env`);
  return { user, pass };
}
