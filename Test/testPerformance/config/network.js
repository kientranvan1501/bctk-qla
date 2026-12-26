// Giả lập mạng và CPU. Chọn bằng biến PERF_NETWORK (mặc định: wifi = mạng thật, không bóp).
// down/up tính bằng kbps, latency tính bằng ms, cpu là số lần làm chậm CPU.
export const MANG = {
  wifi: null,
  '4g': { down: 9000, up: 4500, latency: 60, cpu: 1 },
  fast3g: { down: 1600, up: 750, latency: 150, cpu: 4 },
};

export const tenMang = process.env.PERF_NETWORK || 'wifi';
if (!(tenMang in MANG)) throw new Error(`PERF_NETWORK="${tenMang}" không có. Chọn: ${Object.keys(MANG).join(', ')}`);
export const mang = MANG[tenMang];

export async function giaLapMang(page) {
  if (!mang) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: mang.latency,
    downloadThroughput: (mang.down * 1024) / 8,
    uploadThroughput: (mang.up * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: mang.cpu });
}
