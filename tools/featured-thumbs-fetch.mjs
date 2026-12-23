/* 語言站的封面縮圖（stage-pages.mjs 在語言站模式呼叫）。
 *
 * 為什麼：縮圖 cover-600.jpg 是主站的 Pages workflow 用 ImageMagick 產的（tools/featured-thumbs.mjs）。六個語言站各自的 repo
 * （TripEZGo/tripezgo-<lang>）有自己複製來的 pages.yml，沒有那一步；它 checkout 主 repo 原始碼再跑 stage-pages，所以語言站拿不到縮圖，
 * 每張卡都先 404 再退回原圖。這裡讓語言站在 stage 時直接從已部署的主站下載同一張縮圖：
 *
 *   - 本機（_site 裡）已經有 cover-600.jpg 就直接用，不下載。
 *   - 沒有就抓 https://tripezgo.com/@<發佈者>/<旅程>/cover-600.jpg，逾時 15 秒；失敗只警告、不擋部署。
 *   - 下載後驗證：HTTP 200、JPEG（FF D8 FF 開頭）、大小在 1 KB～2 MB、寬度（讀 SOF 標記）。產生器只縮不放大，所以預期寬度＝min(600, 本機 cover.jpg 的寬)；
 *     原圖讀不出寬度才退回「寬度 ≤ 600」。不符就丟掉並警告。
 *   - 新鮮度：不能用檔案修改時間比——CI 的 checkout 會把 cover.jpg 的 mtime 設成現在，主站的縮圖永遠「比較舊」。
 *     改比主站自己的兩個檔：(1) HEAD 主站的 cover.jpg，Content-Length 跟本機這張不同 → 主站還是舊封面（或這次封面剛改、主站還沒部署），
 *     縮圖對不上，丟掉；(2) 縮圖與封面的 Last-Modified 都有且縮圖早了一分鐘以上 → 縮圖是舊的，丟掉。
 *     HEAD 失敗或沒有這些標頭就無法驗證新鮮度：照收（其餘驗證都過了），不報警，只算進 log。
 *
 * 缺圖警告（主站與語言站都用）：reportMissingThumbs 在 stage 結束時列出沒有 cover-600.jpg 的封面，
 * 輸出 `::warning::`（Actions annotation）並寫進 $GITHUB_STEP_SUMMARY。 */
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const MAIN_SITE = 'https://tripezgo.com';
export const LIMITS = { timeoutMs: 15_000, minBytes: 1024, maxBytes: 2 * 1024 * 1024, width: 600 };

/** root 底下的 @發佈者/旅程/cover.jpg → [{ name: '@p/t', cover, thumb }] */
export function coverList(root) {
  const out = [];
  for (const shell of readdirSync(root, { withFileTypes: true })) {
    if (!shell.isDirectory() || !/^@[^/]+$/.test(shell.name)) continue;
    for (const trip of readdirSync(join(root, shell.name), { withFileTypes: true })) {
      const cover = join(root, shell.name, trip.name, 'cover.jpg');
      if (trip.isDirectory() && existsSync(cover)) out.push({ name: `${shell.name}/${trip.name}`, cover, thumb: join(root, shell.name, trip.name, 'cover-600.jpg') });
    }
  }
  return out.sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** JPEG 的寬度（讀第一個 SOF 標記）；不是 JPEG 或讀不到回 null。 */
export function jpegWidth(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) { i++; continue; }
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return (bytes[i + 7] << 8) | bytes[i + 8];
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { i += 2; continue; }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
  }
  return null;
}

/** 回 null 表示通過；否則回丟掉的原因。sourceWidth：原圖（cover.jpg）的寬，讀得到時縮圖寬度必須等於 min(限制, 原圖寬)；
 *  讀不到才退回「寬度 ≤ 限制」。 */
export function validateThumb(bytes, limits = LIMITS, sourceWidth = null) {
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) return '不是 JPEG（開頭不是 FF D8 FF）';
  if (bytes.length < limits.minBytes || bytes.length > limits.maxBytes) return `大小不合理（${bytes.length} 位元組）`;
  const width = jpegWidth(bytes);
  if (width === null) return '讀不出寬度';
  if (sourceWidth) { const expected = Math.min(limits.width, sourceWidth); if (width !== expected) return `寬度是 ${width}，不是 ${expected}（原圖寬 ${sourceWidth}、上限 ${limits.width}）`; }
  else if (width < 1 || width > limits.width) return `寬度是 ${width}，不在 1～${limits.width}`;
  return null;
}

const timeOf = (header) => { const t = Date.parse(header ?? ''); return Number.isNaN(t) ? null : t; };

export async function fetchShellThumbs({ root, base = MAIN_SITE, fetchImpl = globalThis.fetch, limits = LIMITS, warn = (m) => console.warn(m), log = (m) => console.log(m) }) {
  const result = { local: 0, fetched: 0, failed: 0, rejected: 0, unverified: 0 };
  const jobs = coverList(root).filter((c) => { if (existsSync(c.thumb)) { result.local++; return false; } return true; });
  await Promise.all(jobs.map(async ({ name, cover, thumb }) => {
    const url = `${base}/${name.split('/').map((p, i) => (i === 0 ? '@' + encodeURIComponent(p.slice(1)) : encodeURIComponent(p))).join('/')}/`;
    const get = (target, init = {}) => fetchImpl(target, { ...init, signal: AbortSignal.timeout(limits.timeoutMs) });
    try {
      const response = await get(url + 'cover-600.jpg');
      if (!response.ok) { result.failed++; warn(`featured-thumbs: 主站沒有 ${name}/cover-600.jpg（HTTP ${response.status}）；這一趟的卡片會退回 cover.jpg`); return; }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const bad = validateThumb(bytes, limits, jpegWidth(readFileSync(cover)));
      if (bad) { result.rejected++; warn(`featured-thumbs: 主站的 ${name}/cover-600.jpg 不用：${bad}`); return; }
      // 新鮮度：比主站自己的 cover.jpg（CI 的 checkout 會把本機 mtime 設成現在，不能用）
      let head = null;
      try { head = await get(url + 'cover.jpg', { method: 'HEAD' }); } catch { head = null; }
      const remoteSize = head?.ok ? Number(head.headers.get('content-length')) : NaN;
      if (Number.isFinite(remoteSize) && remoteSize > 0 && remoteSize !== statSync(cover).size) {
        result.rejected++; warn(`featured-thumbs: 主站的 ${name}/cover.jpg（${remoteSize} 位元組）跟這次部署的封面（${statSync(cover).size}）不同，主站縮圖對不上，不用`); return;
      }
      const thumbTime = timeOf(response.headers.get('last-modified')); const coverTime = timeOf(head?.headers.get('last-modified'));
      if (thumbTime !== null && coverTime !== null && thumbTime < coverTime - 60_000) { result.rejected++; warn(`featured-thumbs: 主站的 ${name}/cover-600.jpg 比它的封面舊，不用`); return; }
      if (!Number.isFinite(remoteSize) && (thumbTime === null || coverTime === null)) result.unverified++;
      writeFileSync(thumb, bytes);
      result.fetched++;
    } catch (error) {
      result.failed++;
      warn(`featured-thumbs: 從主站下載 ${name}/cover-600.jpg 失敗（${error?.name === 'TimeoutError' ? `逾時 ${limits.timeoutMs / 1000} 秒` : error?.message ?? error}）；這一趟的卡片會退回 cover.jpg`);
    }
  }));
  log(`featured-thumbs: 語言站縮圖 本機已有 ${result.local}、從主站下載 ${result.fetched}、失敗 ${result.failed}、驗證不過 ${result.rejected}、無法驗證新鮮度 ${result.unverified}`);
  return result;
}

/** 沒有對應 cover-600.jpg 的封面（@發佈者/旅程）。 */
export const missingThumbs = (root) => coverList(root).filter((c) => !existsSync(c.thumb)).map((c) => c.name);

/** stage 結束時呼叫：有缺就 ::warning:: 並寫進 job summary；不擋部署。回傳缺的清單。 */
export function reportMissingThumbs({ root, env = process.env, warn = (m) => console.log(m), append = appendFileSync }) {
  const missing = missingThumbs(root);
  if (!missing.length) return missing;
  const text = `featured: ${missing.length} 張封面沒有縮圖 cover-600.jpg，卡片會退回原圖：${missing.join('、')}`;
  warn(env.GITHUB_ACTIONS ? `::warning::${text}` : text);
  if (env.GITHUB_STEP_SUMMARY) append(env.GITHUB_STEP_SUMMARY, `### 封面縮圖缺少\n\n${missing.length} 張封面沒有 \`cover-600.jpg\`，卡片會退回原圖：\n\n${missing.map((n) => `- \`${n}\``).join('\n')}\n\n`);
  return missing;
}
