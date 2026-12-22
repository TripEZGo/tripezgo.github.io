/* QR Code：用內嵌的 qrcode-generator 2.0.4（vendor/，MIT，原檔）編碼，輸出 SVG 字串。
 * 正方形 viewBox、含 4 格安靜區、shape-rendering="crispEdges"、fill="currentColor"（外框給白底黑字）。
 * 容錯 M。網址只會是 ASCII（location 已編碼過）。 */
import qrcode from './vendor/qrcode-generator.mjs';

const QUIET = 4;

export function qrSvg(url) {
  const qr = qrcode(0, 'M');
  qr.addData(String(url));
  qr.make();
  const n = qr.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n;) {
      if (!qr.isDark(r, c)) { c++; continue; }
      const start = c;
      while (c < n && qr.isDark(r, c)) c++;
      path += `M${start + QUIET} ${r + QUIET}h${c - start}v1h-${c - start}z`;
    }
  }
  const size = n + 2 * QUIET;
  return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
}
