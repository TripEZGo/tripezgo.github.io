/* QR Code 的產生器接點。
 *
 * 官網的 repo 裡沒有任何 QR 工具，也不准加 npm 依賴（ticket S02），所以這裡**還沒有編碼器**：
 * qrSvg 是 null，頁面看到 null 就不畫 QR 區塊（電腦寬度的 QR 因此是空的）。
 * 要接上時，把 qrSvg 換成 (url) => '<svg …>…</svg>'（正方形 viewBox、shape-rendering="crispEdges"、
 * fill="currentColor"）；頁面不需要別的改動。測試用 mount({ qrSvg }) 注入替身。 */
export const qrSvg = null;
