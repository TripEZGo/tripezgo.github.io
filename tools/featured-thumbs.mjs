/* 封面縮圖：每張 /@<發佈者>/<旅程>/cover.jpg 旁邊產一張寬 600 的 cover-600.jpg（首頁與 /featured/ 的卡片用；
 * 頁面載入失敗會退回 cover.jpg）。Pages workflow 在 Stage 之前跑：`node tools/featured-thumbs.mjs [根目錄]`。
 *
 *   - 先找 magick（ImageMagick 7），沒有再用 convert（6）；兩個都沒有 → 警告、exit 0（本機沒裝就是這樣）。
 *   - 只產缺的或比 cover.jpg 舊的。單張失敗也不擋部署。
 *   - 失敗與略過整批的警告：stderr 的 `::warning::`（Actions annotation），並附加到 $GITHUB_STEP_SUMMARY。 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const thumbPath = (cover) => cover.replace(/cover\.jpg$/, 'cover-600.jpg');

/** which(名稱) → 路徑或 null */
export function findTool(which) {
  for (const name of ['magick', 'convert']) if (which(name)) return name;
  return null;
}
export const defaultWhich = (name) => {
  for (const dir of (process.env.PATH || '').split(':')) if (dir && existsSync(join(dir, name))) return join(dir, name);
  return null;
};

/** 寬 600（只縮不放大）、JPEG、quality 80、去 metadata（先照 EXIF 轉正再去掉）。magick 與 convert 同一組參數。 */
export const thumbArgs = (_tool, src, dst) => [src, '-auto-orient', '-resize', '600x>', '-strip', '-quality', '80', `JPEG:${dst}`];

function covers(root) {
  const out = [];
  for (const shell of readdirSync(root, { withFileTypes: true })) {
    if (!shell.isDirectory() || !/^@[^/]+$/.test(shell.name)) continue;
    for (const trip of readdirSync(join(root, shell.name), { withFileTypes: true })) {
      const file = join(root, shell.name, trip.name, 'cover.jpg');
      if (trip.isDirectory() && existsSync(file)) out.push(file);
    }
  }
  return out.sort();
}

export function generateThumbs({ root, which = defaultWhich, run = (tool, args) => execFileSync(tool, args, { stdio: 'pipe' }), warn = (m) => console.warn(m), log = (m) => console.log(m) }) {
  const tool = findTool(which);
  if (!tool) {
    warn('featured-thumbs: 找不到 magick 或 convert（ImageMagick），不產縮圖；頁面會直接用 cover.jpg');
    return { made: 0, skipped: 0, failed: 0, tool: null, failures: [] };
  }
  const result = { made: 0, skipped: 0, failed: 0, tool, failures: [] };
  for (const cover of covers(root)) {
    const thumb = thumbPath(cover);
    if (existsSync(thumb) && statSync(thumb).mtimeMs >= statSync(cover).mtimeMs) { result.skipped++; continue; }
    try { run(tool, thumbArgs(tool, cover, thumb)); result.made++; } catch (error) {
      result.failed++;
      const name = cover.slice(root.length).replace(/^\/+/, '');
      const reason = String(error?.stderr || error?.message || error).trim().split('\n')[0];
      result.failures.push({ name, reason });
      warn(`featured-thumbs: ${name} 縮圖失敗（${reason}）；這一趟的卡片會退回 cover.jpg`);
    }
  }
  log(`featured-thumbs: 新做 ${result.made}、略過 ${result.skipped}、失敗 ${result.failed}（${tool}）`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] || fileURLToPath(new URL('../', import.meta.url));
  const failures = []; let noTool = false;
  // 在 Actions 裡用 annotation，部署記錄上看得到；本機就是一般的 stderr
  const warn = (m) => { if (process.env.GITHUB_ACTIONS) console.log(`::warning::${m}`); else console.warn(m); if (/找不到 magick/.test(m)) noTool = true; };
  const result = generateThumbs({ root, warn });
  failures.push(...result.failures);
  if (process.env.GITHUB_STEP_SUMMARY && (result.failed || noTool)) {
    const lines = ['### 封面縮圖沒有全部產出', ''];
    if (noTool) lines.push('找不到 ImageMagick（magick／convert），全部封面直接用原圖。');
    for (const f of failures) lines.push(`- \`${f.name}\`：${f.reason}`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n\n');
  }
}
